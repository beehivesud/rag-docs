"""Indicizzazione dei PDF. Usato dalla CLI e dall'endpoint /ingest.

Rilanciarlo su documenti già visti non li reindicizza: gli id sono derivati da nome file e
numero di pagina, quindi stabili fra un run e l'altro, e DocstoreStrategy.UPSERTS confronta
gli hash nel docstore. Con gli id casuali del vecchio SDK il confronto non trovava mai
nulla e ogni ricaricamento duplicava tutti i chunk.
"""

import hashlib
import os
import sys
from pathlib import Path

from llama_cloud import LlamaCloud
from llama_index.core import Document
from llama_index.core.ingestion import DocstoreStrategy, IngestionPipeline
from llama_index.core.node_parser import MarkdownNodeParser, SentenceSplitter

from rag import Settings, docstore, vector_store

DATA = Path(__file__).parent / "data"

# fast | cost_effective | agentic | agentic_plus. L'ingest è la voce di costo dominante:
# ponytail: `agentic` è il default consigliato upstream, ma su un corpus di testo lineare
# `cost_effective` rende uguale per molto meno. Confrontarli con eval.py prima di fissarlo.
TIER = os.environ.get("LLAMA_PARSE_TIER", "agentic")

# Il tier `fast` è rule-based: non fa OCR e non restituisce markdown, quindi su questa
# pipeline produrrebbe zero documenti in silenzio. Le scansioni le legge da `cost_effective`
# in su; `agentic` è quello che gestisce esplicitamente pagine scansionate e layout complessi.
if TIER == "fast":
    raise SystemExit(
        "LLAMA_PARSE_TIER=fast non restituisce markdown e non fa OCR: "
        "usa cost_effective, agentic o agentic_plus."
    )

# Ordine significativo, la primaria per prima. Su scansioni italiane dichiararla evita che
# l'OCR sbagli accenti e parole tronche.
OCR_LANGS = os.environ.get("LLAMA_PARSE_OCR_LANGS", "it,en").split(",")

# LLAMA_CLOUD_API_KEY e LLAMA_CLOUD_BASE_URL (l'opzione UE) le legge il client dall'ambiente.
client = LlamaCloud()


def _docs(file_name: str, pages) -> list[Document]:
    """Un Document per pagina, con id stabile e numero di pagina reale.

    Separata da _load perché è la logica che vale la pena verificare senza rete.
    """
    # Il fallimento è per pagina: senza questo controllo un PDF mezzo illeggibile passava
    # per buono e finiva indicizzato a metà.
    if failed := [p for p in pages if not p.success]:
        raise RuntimeError(
            f"{file_name}: {len(failed)} pagine non parsate "
            f"(pag. {failed[0].page_number}: {failed[0].error})"
        )

    # Una scansione illeggibile torna success=True con testo vuoto: pagine bianche e
    # retro-copertine sono legittime e si saltano, ma se è vuoto TUTTO allora l'OCR non ha
    # letto niente (tier sbagliato, scansione pessima) e indicizzare zero non va segnalato
    # come successo.
    piene = [p for p in pages if p.markdown.strip()]
    if not piene:
        raise RuntimeError(f"{file_name}: nessun testo estratto da {len(pages)} pagine")

    return [
        Document(
            text=page.markdown,
            id_=f"{file_name}:{page.page_number}",
            metadata={"file_name": file_name, "page_label": str(page.page_number)},
            # page_label serve a citare, non a cercare: dentro l'embedding è solo rumore.
            excluded_embed_metadata_keys=["page_label"],
        )
        for page in piene
    ]


def _load(path: Path) -> list[Document]:
    result = client.parsing.parse(
        upload_file=path,  # niente files.create separato: parse carica e attende
        tier=TIER,
        version="latest",
        expand=["markdown"],
        processing_options={"ocr_parameters": {"languages": OCR_LANGS}},
    )
    if not result.markdown or not result.markdown.pages:
        raise RuntimeError(f"{path.name}: nessuna pagina restituita (tier={TIER})")
    return _docs(path.name, result.markdown.pages)


def _file_hash(path: Path) -> str:
    """SHA-256 del contenuto, letto a blocchi: un PDF da 50 MB non passa dalla RAM."""
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def ingest(paths: list[Path], num_workers: int | None = None) -> tuple[int, int, list[str]]:
    """Indicizza i PDF indicati. Ritorna (pagine lette, chunk scritti, file saltati).

    num_workers>1 fa partire un Pool multiprocessing "spawn": va bene da CLI, non
    dentro il server, dove resta None (sequenziale).
    """
    store = docstore()

    # DocstoreStrategy.UPSERTS deduplica DOPO il parsing: ricaricare lo stesso PDF non
    # sporcava l'indice ma ripagava LlamaParse ogni volta, che è la voce di costo
    # dominante. Il confronto sull'hash del file taglia la chiamata a monte.
    # Chiave per nome file: stesso nome + stesso contenuto -> salta; stesso nome +
    # contenuto nuovo -> l'hash cambia, si riparsa e UPSERTS aggiorna le pagine.
    da_parsare: list[tuple[Path, str]] = []
    saltati: list[str] = []
    for p in paths:
        digest = _file_hash(p)
        if store.get_document_hash(f"parsed:{p.name}") == digest:
            saltati.append(p.name)
        else:
            da_parsare.append((p, digest))

    if not da_parsare:
        return 0, 0, saltati

    documents = [d for p, _ in da_parsare for d in _load(p)]

    pipeline = IngestionPipeline(
        # LlamaParse restituisce markdown: MarkdownNodeParser taglia sulle intestazioni e
        # tiene insieme le tabelle. Da solo però produce nodi enormi sulle sezioni lunghe,
        # quindi SentenceSplitter resta a valle a limitarne la taglia.
        transformations=[
            MarkdownNodeParser(),
            SentenceSplitter(chunk_size=1024, chunk_overlap=128),
            Settings.embed_model,
        ],
        vector_store=vector_store(),
        docstore=docstore(),
        docstore_strategy=DocstoreStrategy.UPSERTS,
    )
    nodes = pipeline.run(documents=documents, num_workers=num_workers, show_progress=True)

    # Solo dopo un'indicizzazione riuscita: un marker scritto prima, su un crash a metà,
    # renderebbe quel file non più ingeribile.
    for path, digest in da_parsare:
        store.set_document_hash(f"parsed:{path.name}", digest)

    return len(documents), len(nodes), saltati


def main() -> int:
    pdfs = sorted(DATA.glob("*.pdf"))
    if not pdfs:
        print(f"Nessun PDF in {DATA}", file=sys.stderr)
        return 1
    documents, chunks, saltati = ingest(pdfs, num_workers=4)
    print(f"{documents} pagine -> {chunks} chunk indicizzati")
    if saltati:
        print(f"{len(saltati)} già in archivio, non riparsati: {', '.join(saltati)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
