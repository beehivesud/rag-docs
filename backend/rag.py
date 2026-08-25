"""Wiring condiviso fra ingest e API: modelli Mistral, pgvector, docstore."""

import os
from functools import cache

from dotenv import load_dotenv
from llama_index.core import Settings
from llama_index.embeddings.mistralai import MistralAIEmbedding
from llama_index.llms.mistralai import MistralAI
from llama_index.storage.docstore.postgres import PostgresDocumentStore
from llama_index.vector_stores.postgres import PGVectorStore

load_dotenv()

# mistral-embed produce vettori a 1024 dimensioni, PGVectorStore ne assume 1536:
# col default la tabella nasce vector(1536) e ogni insert fallisce.
EMBED_DIM = 1024
TABLE = "rag_poc"
# PGVectorStore prefissa le tabelle con "data_": serve per interrogarle direttamente.
DATA_TABLE = f"data_{TABLE}"

# Snapshot datati, non alias `-latest`: un alias che si sposta cambia le risposte senza un
# commit, e per l'embedding cambierebbe i vettori invalidando l'indice già scritto.
EMBED_MODEL = "mistral-embed-2312"
LLM_MODEL = os.environ.get("MISTRAL_MODEL", "mistral-small-2603")

PG = {
    "host": os.environ.get("POSTGRES_HOST", "localhost"),
    "port": os.environ.get("POSTGRES_PORT", "5432"),
    "user": os.environ.get("POSTGRES_USER", "postgres"),
    "password": os.environ.get("POSTGRES_PASSWORD", "postgres"),
    "database": os.environ.get("POSTGRES_DB", "rag"),
}

Settings.llm = MistralAI(model=LLM_MODEL)
Settings.embed_model = MistralAIEmbedding(model_name=EMBED_MODEL)  # key da MISTRAL_API_KEY


# @cache: ogni istanza apre un engine sync + uno async, ciascuno col suo pool, e nessuno li
# chiude. Senza, ogni POST /ingest ne lasciava dietro due fino a esaurire max_connections.
@cache
def vector_store(table_name: str = TABLE) -> PGVectorStore:
    # I parametri vanno passati singolarmente: from_params costruisce la stringa asyncpg
    # a parte, e con la sola connection_string diventerebbe
    # postgresql+asyncpg://None:None@None:None/None
    store = PGVectorStore.from_params(
        **PG,
        table_name=table_name,
        embed_dim=EMBED_DIM,
        # Crea la colonna tsvector accanto ai vettori. La fusione dei due ranking NON la fa
        # PGVectorStore (concatena denso + sparso e deduplica, senza confrontare i
        # punteggi): la fa QueryFusionRetriever in main.py.
        hybrid_search=True,
        text_search_config="italian",
        hnsw_kwargs={
            "hnsw_m": 16,
            "hnsw_ef_construction": 200,  # ingest offline: più recall a pari costo di query
            "hnsw_ef_search": 40,
            "hnsw_dist_method": "vector_cosine_ops",
        },
    )
    # Non è un parametro di from_params, va messo dopo. Col default False un errore nel
    # creare estensione, tabella o indice HNSW passa come warning e l'app parte lo stesso:
    # te ne accorgeresti dalle query lente, settimane dopo.
    store.initialization_fail_on_error = True
    return store


@cache
def docstore() -> PostgresDocumentStore:
    """Serve alla IngestionPipeline per riconoscere i documenti già ingeriti."""
    return PostgresDocumentStore.from_params(**PG, table_name=f"{TABLE}_docstore")
