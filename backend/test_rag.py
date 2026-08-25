"""Check end-to-end su una tabella usa-e-getta. Non tocca LlamaParse: non consuma crediti.

Fallisce se embed_dim non combacia con mistral-embed, se la connection string async è
malformata, o se il retrieval non restituisce nulla.
"""

from llama_index.core import Document, StorageContext, VectorStoreIndex

from rag import EMBED_DIM, Settings, vector_store

TABLE = "rag_poc_test"
FACT = "XK-4417"
DOC = f"Il codice interno del magazzino di Bari e' {FACT}. Quello di Lecce e' PQ-9002."


def main() -> None:
    assert len(Settings.embed_model.get_text_embedding("prova")) == EMBED_DIM, (
        f"mistral-embed non restituisce {EMBED_DIM} dimensioni"
    )

    store = vector_store(TABLE)
    try:
        index = VectorStoreIndex.from_documents(
            [Document(text=DOC)],
            storage_context=StorageContext.from_defaults(vector_store=store),
        )

        nodes = index.as_retriever(similarity_top_k=1).retrieve(
            "codice del magazzino di Bari"
        )
        assert nodes, "il retrieval non ha restituito nodi"

        answer = str(index.as_query_engine().query("Qual e' il codice del magazzino di Bari?"))
        assert FACT in answer, f"risposta senza il fatto atteso: {answer!r}"
        print(f"OK - {answer.strip()}")
    finally:
        store.clear()


if __name__ == "__main__":
    main()
