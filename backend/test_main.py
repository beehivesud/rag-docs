"""Check offline dell'endpoint /ingest: il limite di upload deve valere sui byte letti,
non sull'header Content-Length del client. Niente DB: il 413 scatta prima dell'ingest.
"""

import os

os.environ.setdefault("MISTRAL_API_KEY", "test")
os.environ.setdefault("LLAMA_CLOUD_API_KEY", "test")

from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402


def main_() -> None:
    main.MAX_UPLOAD = 1024  # non serve scrivere 50 MB per esercitare il limite
    client = TestClient(main.app)  # senza `with`: il lifespan (e il DB) non parte

    oversize = client.post(
        "/ingest", files={"files": ("grande.pdf", b"%PDF" + b"x" * 2048, "application/pdf")}
    )
    assert oversize.status_code == 413, f"atteso 413, avuto {oversize.status_code}"

    non_pdf = client.post("/ingest", files={"files": ("nota.txt", b"ciao", "text/plain")})
    assert non_pdf.status_code == 400, f"atteso 400, avuto {non_pdf.status_code}"

    print("OK - limite di upload sui byte reali, non-PDF rifiutati")


if __name__ == "__main__":
    main_()
