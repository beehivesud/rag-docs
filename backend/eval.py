"""Hit-rate del retrieval su un golden set: dice se un cambio al retrieval migliora o
peggiora, invece di deciderlo a sensazione.

golden.json: [{"q": "domanda", "expect": ["stringa che deve comparire nei passaggi"]}]
Ogni domanda è un colpo: passa se ogni stringa attesa compare in almeno un passaggio
recuperato. Confronto su sottostringa, minuscolo: è una hit-rate, non serve altro.
"""

import json
import sys
from pathlib import Path

GOLDEN = Path(__file__).parent / "golden.json"


def main() -> int:
    cases = json.loads(GOLDEN.read_text(encoding="utf-8"))
    if not cases:
        print(f"{GOLDEN.name} è vuoto", file=sys.stderr)
        return 1

    from main import build_retriever  # import tardivo: apre la connessione

    retriever = build_retriever()
    hits = 0
    for case in cases:
        nodes = retriever.retrieve(case["q"])
        blob = " ".join(n.node.get_content() for n in nodes).lower()
        missing = [e for e in case["expect"] if e.lower() not in blob]
        top = max((n.score for n in nodes if n.score is not None), default=0.0)
        hits += not missing
        print(f"{'ok ' if not missing else 'NO '} score_top={top:.3f}  {case['q']}")
        if missing:
            print(f"     mancano: {missing}")

    print(f"\nhit-rate {hits}/{len(cases)} ({hits / len(cases):.0%})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
