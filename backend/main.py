"""API di query e ingest. Le fonti arrivano già citate come [1], [2] nel testo."""

import json
import logging
import os
import shutil
import tempfile
import time
from collections.abc import Iterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from llama_index.core import Settings, VectorStoreIndex
from llama_index.core.llms import ChatMessage, MessageRole
from llama_index.core.query_engine.citation_query_engine import CITATION_QA_TEMPLATE
from llama_index.core.retrievers import QueryFusionRetriever
from pydantic import BaseModel
from sqlalchemy import text

from ingest import DATA, ingest
from rag import DATA_TABLE, vector_store

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("rag")

MAX_UPLOAD = 50 * 1024 * 1024  # 50 MB per file
# CITATION_QA_TEMPLATE arriva dal core ed è in inglese, few-shot compresi: da solo non dice
# al modello né che lingua parlare né cosa fare quando la risposta non c'è. Il ruolo lo
# diamo qui. Il dominio ("documenti aziendali") è la riga da tarare sul corpus reale.
SYSTEM = (
    "Sei un assistente che risponde su documenti aziendali italiani. "
    "Rispondi sempre in italiano, anche quando le fonti sono in un'altra lingua. "
    "Usa esclusivamente le fonti fornite: se non contengono la risposta, dillo "
    "esplicitamente invece di dedurla o inventarla."
)

retriever: QueryFusionRetriever | None = None


def build_retriever() -> QueryFusionRetriever:
    index = VectorStoreIndex.from_vector_store(vector_store())
    return QueryFusionRetriever(
        [
            index.as_retriever(similarity_top_k=10),
            index.as_retriever(similarity_top_k=10, vector_store_query_mode="text_search"),
        ],
        # RRF: fonde i due ranking per posizione. PGVectorStore da solo si limita a
        # concatenare denso + sparso, e i punteggi coseno e ts_rank non sono confrontabili.
        mode="reciprocal_rerank",
        similarity_top_k=5,
        num_queries=1,  # niente espansione della query: sarebbe una chiamata LLM in più
        # I due retriever condividono lo stesso PGVectorStore (e quindi la stessa
        # connessione asyncpg): in parallelo si pestano i piedi con "another operation is
        # in progress". Sequenziali sono due round-trip locali, costo trascurabile.
        use_async=False,
        llm=Settings.llm,
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Costruito a boot, non alla prima domanda: una chiave sbagliata o un DB irraggiungibile
    # devono far fallire l'avvio, non la query di un utente.
    global retriever
    # from_vector_store non apre la connessione: senza questa chiamata il DB verrebbe
    # contattato solo alla prima domanda, che è esattamente ciò che il lifespan evita.
    vector_store().get_nodes(node_ids=["__boot__"])
    retriever = build_retriever()
    log.info("indice pronto")
    yield


app = FastAPI(
    title="rag-poc",
    description="RAG su PDF con risposte citate. Contratto completo su /docs e /openapi.json.",
    lifespan=lifespan,
)

# Il client di riferimento in frontend/ passa dal rewrite di Next, stessa origine: non gli
# serve CORS. Serve a chi monta una propria UI su un'altra origine. Lista esplicita e non
# "*": l'API non ha autenticazione, aprirla a chiunque la espone a qualsiasi pagina web.
if origini := [o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()]:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origini,
        allow_methods=["GET", "POST"],
        allow_headers=["content-type"],
    )
    log.info("CORS abilitato per: %s", ", ".join(origini))


class Query(BaseModel):
    question: str


@app.get("/documents")
def documents() -> list[dict]:
    """Cosa c'è in archivio. Senza, il frontend sa solo cosa è stato caricato nella
    sessione corrente e a ogni ricarica di pagina l'archivio sembra vuoto.
    """
    # Aggregazione lato DB: la lista serve i conteggi, non i testi, e i nodi pesano.
    # store.client è l'Engine SQLAlchemy, esposto pubblicamente una volta inizializzato.
    with vector_store().client.connect() as conn:
        rows = conn.execute(text(f"""
            select metadata_->>'file_name'                  as file,
                   count(distinct metadata_->>'page_label') as pagine,
                   count(*)                                 as chunk
            from {DATA_TABLE}
            where metadata_->>'file_name' is not null
            group by 1 order by 1
        """)).all()
    return [{"file": f, "pagine": p, "chunk": c} for f, p, c in rows]


@app.get("/health")
def health() -> dict:
    return {"ok": True}


# ponytail: ingest sincrono, il client resta appeso per tutta la durata. Regge finché
# sono pochi PDF per volta; oltre, serve BackgroundTasks + un endpoint di stato.
@app.post("/ingest")
def ingest_upload(files: list[UploadFile]) -> dict:
    if not files:
        raise HTTPException(400, "Nessun file caricato")

    # I PDF entrano in data/ solo a ingest riuscito: scriverli subito significava
    # sovrascrivere un omonimo già indicizzato e poi cancellarlo nel path d'errore.
    with tempfile.TemporaryDirectory() as tmp:
        staged: list[Path] = []
        for f in files:
            if not f.filename or not f.filename.lower().endswith(".pdf"):
                raise HTTPException(400, f"Sono ammessi solo PDF: {f.filename!r}")
            # solo il basename: il nome arriva dal client e potrebbe contenere ../
            dest = Path(tmp) / Path(f.filename).name
            # Limite contato sui byte letti, non su f.size: quello arriva dall'header del
            # client, che può ometterlo o mentire. A blocchi: il PDF non passa dalla RAM.
            size = 0
            with dest.open("wb") as out:
                while chunk := f.file.read(1024 * 1024):
                    size += len(chunk)
                    if size > MAX_UPLOAD:
                        raise HTTPException(
                            413, f"{f.filename}: oltre {MAX_UPLOAD // 1024**2} MB"
                        )
                    out.write(chunk)
            staged.append(dest)

        start = time.monotonic()
        try:
            documents, chunks, saltati = ingest(staged)
        except Exception as e:  # errori di parsing e di indicizzazione arrivano qui
            log.warning("ingest fallito: %s", e)
            raise HTTPException(502, f"Ingest fallito: {e}") from e
        log.info("ingest: %d pagine, %d chunk, %d già in archivio, in %.1fs",
                 documents, chunks, len(saltati), time.monotonic() - start)

        for p in staged:
            shutil.move(str(p), DATA / p.name)

    return {
        "files": [p.name for p in staged],
        "documents": documents,
        "chunks": chunks,
        # già indicizzati con lo stesso contenuto: non riparsati, quindi non rifatturati
        "skipped": saltati,
    }


def _sources(nodes) -> list[dict]:
    """I passaggi che hanno prodotto la risposta, nell'ordine delle citazioni [1], [2]."""
    return [
        {
            "n": n,
            "file": node.node.metadata.get("file_name", "documento"),
            "page": node.node.metadata.get("page_label"),
            "score": round(node.score, 3) if node.score is not None else None,
            # Testo integrale, non troncato: i chunk arrivano a ~3500 caratteri e con un
            # taglio fisso il fatto citato finiva spesso nella parte non mostrata, che su
            # un prodotto costruito sulla verificabilità è il difetto peggiore possibile.
            # Con top_k=5 sono ~8 KB per risposta.
            "text": node.node.get_content(),
        }
        for n, node in enumerate(nodes, start=1)
    ]


def _answer(question: str) -> Iterator[str]:
    """NDJSON: prima le fonti, poi i token.

    Le fonti arrivano per prime perché il retrieval precede la generazione: il lettore vede
    su cosa si sta basando la risposta mentre questa scorre.
    """
    # Niente soglia di similarità: dopo la fusione i punteggi sono ranghi RRF (~0.03), non
    # coseni, e qualunque soglia tarata sul coseno scarterebbe anche i passaggi ottimi.
    # A dire "non lo so" quando le fonti non bastano ci pensa SYSTEM.
    try:
        nodes = retriever.retrieve(question)
    except Exception as e:
        # Fuori dal try sotto: un guasto qui chiudeva lo stream senza emettere nulla, e il
        # browser mostrava una risposta vuota come se fosse legittima.
        log.exception("retrieval fallito")
        yield json.dumps({"error": str(e)}, ensure_ascii=False) + "\n"
        return

    if not nodes:
        yield json.dumps({"sources": []}, ensure_ascii=False) + "\n"
        yield json.dumps({"t": "Non trovo nulla di pertinente nei documenti caricati."},
                         ensure_ascii=False) + "\n"
        return

    # Due versioni dello stesso testo: numerata per l'LLM, pulita per il frontend. Leggere
    # il testo dai nodi di CitationQueryEngine avrebbe portato con sé il prefisso "Source N:".
    context = "\n\n".join(
        f"Source {n}:\n{node.node.get_content()}" for n, node in enumerate(nodes, start=1)
    )
    yield json.dumps({"sources": _sources(nodes)}, ensure_ascii=False) + "\n"

    try:
        for chunk in Settings.llm.stream_chat([
            ChatMessage(role=MessageRole.SYSTEM, content=SYSTEM),
            ChatMessage(
                role=MessageRole.USER,
                content=CITATION_QA_TEMPLATE.format(context_str=context, query_str=question),
            ),
        ]):
            yield json.dumps({"t": chunk.delta}, ensure_ascii=False) + "\n"
    except Exception as e:
        # Lo status 200 è già partito: l'unico modo di dirlo al client è dentro lo stream,
        # altrimenti vede una risposta troncata e la prende per completa.
        log.exception("generazione interrotta")
        yield json.dumps({"error": str(e)}, ensure_ascii=False) + "\n"


@app.post("/query")
def query(q: Query) -> StreamingResponse:
    if not q.question.strip():
        raise HTTPException(400, "La domanda è vuota")
    return StreamingResponse(_answer(q.question), media_type="application/x-ndjson")
