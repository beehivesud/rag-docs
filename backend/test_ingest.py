"""Check offline della costruzione dei Document: niente rete, niente DB, niente crediti.

Fallisce se gli id smettono di essere stabili (era il bug che duplicava tutti i chunk a
ogni ricaricamento) o se una pagina non parsata passa per buona.
"""

import os
import tempfile
from dataclasses import dataclass
from pathlib import Path

os.environ.setdefault("MISTRAL_API_KEY", "test")  # i client si costruiscono, non chiamano
os.environ.setdefault("LLAMA_CLOUD_API_KEY", "test")

from ingest import _docs, _file_hash  # noqa: E402


@dataclass
class Page:
    page_number: int
    markdown: str = "testo"
    success: bool = True
    error: str = ""


def main() -> None:
    docs = _docs("capitolato.pdf", [Page(1), Page(2)])

    assert [d.id_ for d in docs] == ["capitolato.pdf:1", "capitolato.pdf:2"], (
        f"id non stabili: {[d.id_ for d in docs]}"
    )
    # stesso input -> stessi id: è ciò che permette a UPSERTS di deduplicare
    assert [d.id_ for d in _docs("capitolato.pdf", [Page(1), Page(2)])] == [
        d.id_ for d in docs
    ], "gli id cambiano fra due letture identiche"

    assert docs[1].metadata == {"file_name": "capitolato.pdf", "page_label": "2"}, (
        f"metadata inattesi: {docs[1].metadata}"
    )
    assert docs[0].excluded_embed_metadata_keys == ["page_label"], (
        "page_label finisce nell'embedding"
    )

    try:
        _docs("rotto.pdf", [Page(1), Page(2, success=False, error="illeggibile")])
    except RuntimeError as e:
        assert "pag. 2" in str(e), f"l'errore non dice quale pagina: {e}"
    else:
        raise AssertionError("una pagina non parsata è passata per buona")

    # Scansioni: una pagina bianca è legittima e si salta, ma se l'OCR non legge NIENTE
    # l'ingest deve fallire invece di riportare zero documenti come successo.
    saltate = _docs("scansione.pdf", [Page(1), Page(2, markdown="   "), Page(3)])
    assert [d.id_ for d in saltate] == ["scansione.pdf:1", "scansione.pdf:3"], (
        f"le pagine vuote non sono state saltate: {[d.id_ for d in saltate]}"
    )

    try:
        _docs("solo_immagini.pdf", [Page(1, markdown=""), Page(2, markdown="\n ")])
    except RuntimeError as e:
        assert "nessun testo" in str(e), f"errore inatteso: {e}"
    else:
        raise AssertionError("un PDF senza testo estratto è passato per buono")

    # L'hash decide se ripagare LlamaParse: deve dipendere dal contenuto, non dal nome.
    with tempfile.TemporaryDirectory() as d:
        a, b, diverso = Path(d) / "a.pdf", Path(d) / "b.pdf", Path(d) / "c.pdf"
        a.write_bytes(b"%PDF-1.4 contenuto")
        b.write_bytes(b"%PDF-1.4 contenuto")
        diverso.write_bytes(b"%PDF-1.4 altro")
        assert _file_hash(a) == _file_hash(b), "stesso contenuto, hash diversi"
        assert _file_hash(a) != _file_hash(diverso), "contenuti diversi, stesso hash"

    print("OK - id stabili, metadata puliti, pagine rotte e scansioni vuote intercettate, "
          "hash sul contenuto")


if __name__ == "__main__":
    main()
