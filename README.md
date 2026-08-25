# rag-poc

API di question answering su archivi di PDF. Rispondi a domande in linguaggio naturale
**citando il passaggio esatto da cui viene la risposta**, con file e numero di pagina.

Nato per capitolati, contratti e atti: documenti lunghi in cui l'informazione esiste ma
trovarla costa tempo, e in cui una risposta che non puoi verificare non serve a niente.

Non è un chatbot generalista: risponde **solo** da quello che è stato caricato e, quando
l'informazione non c'è, lo dice invece di inventarla.

```
PDF ──► LlamaParse ──► chunk ──► mistral-embed ──► pgvector
 (OCR incluso)         markdown                       │
                                                      ▼
domanda ──► retrieval ibrido (denso + full-text, fusi con RRF)
                          │
                          ▼
             mistral-small ──► risposta con citazioni [1] [2]
```

Il backend è costruito su **LlamaIndex** (`llama-index-core` 0.14): come e fin dove è
spiegato in [LlamaIndex nel backend](#llamaindex-nel-backend).

Questo repo contiene **solo il servizio**. L'interfaccia la porti tu: vedi
[Montare la tua UI](#montare-la-tua-ui).

## Cosa lo distingue da un RAG naive

| | |
|---|---|
| **Citazioni verificabili** | ogni `[n]` è agganciato al passaggio originale, con file e pagina |
| **Retrieval ibrido** | ricerca semantica **e** full-text, fuse con Reciprocal Rank Fusion: la semantica da sola sbaglia su codici, nomi propri e riferimenti normativi |
| **Ingest idempotente** | ricaricare lo stesso PDF non duplica l'indice **e non ripaga il parsing** |
| **Scansioni** | i PDF scansionati vengono letti via OCR, italiano incluso |
| **Errori che si vedono** | pagina illeggibile, parsing fallito o guasto a metà risposta producono un errore esplicito, mai un risultato parziale silenzioso |

## Avvio

```bash
cp .env.example .env       # MISTRAL_API_KEY e LLAMA_CLOUD_API_KEY
docker compose up -d       # database + API su :8000
curl localhost:8000/health
```

Fuori da Docker:

```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
cd backend && .venv/bin/uvicorn main:app --reload
```

Da riga di comando, senza passare dall'API: metti i PDF in `backend/data/` e lancia
`.venv/bin/python ingest.py`.

## API

Contratto completo e navigabile su `http://localhost:8000/docs`, schema su `/openapi.json`.

### `POST /ingest`

Multipart di uno o più PDF. Sincrono: la risposta arriva a indicizzazione conclusa.

```bash
curl -X POST localhost:8000/ingest -F "files=@capitolato.pdf"
```
```json
{"files": ["capitolato.pdf"], "documents": 34, "chunks": 76, "skipped": []}
```

`skipped` elenca i file già in archivio con contenuto identico: **non sono stati riletti**,
quindi non li hai ripagati. Un `documents: 0` con `skipped` non vuoto significa "già tutto
indicizzato", non un errore.

Errori: `400` file non PDF, `413` oltre 50 MB, `502` parsing o indicizzazione falliti.

### `POST /query`

```bash
curl -N -X POST localhost:8000/query \
  -H 'content-type: application/json' \
  -d '{"question":"Entro quanti giorni vanno pagate le fatture?"}'
```

Risponde in **NDJSON**: un oggetto JSON per riga, in streaming.

```
{"sources": [{"n": 1, "file": "capitolato.pdf", "page": "23", "score": 0.033, "text": "..."}]}
{"t": "Le fatture"}
{"t": " vanno pagate entro"}
{"t": " 60 giorni [1]."}
```

Il contratto per chi integra:

- **`sources` arriva sempre per prima**, una sola volta, prima di qualunque token: il
  retrieval precede la generazione, così puoi mostrare le fonti mentre la risposta scorre.
- **`text`** di ogni fonte è il chunk **integrale** (~3500 caratteri, ~8 KB per risposta con
  5 fonti), non un'anteprima: con un taglio fisso il fatto citato finiva spesso nella parte
  non mostrata, che su un prodotto costruito sulla verificabilità è il difetto peggiore.
  Se ti serve un'anteprima, tronchi tu lato UI tenendo il testo pieno per l'espansione.
- **`t`** è un frammento di testo da concatenare in ordine. I numeri `[1]`, `[2]` nel testo
  corrispondono al campo `n` di `sources`.
- **`error`** può comparire in qualsiasi momento. Lo status HTTP è già `200` quando lo
  stream si apre, quindi un guasto successivo **può arrivare solo qui**: se lo ignori,
  mostrerai una risposta troncata come se fosse completa.

### `GET /documents`

Cosa c'è in archivio. Serve a non far sembrare vuota un'interfaccia appena ricaricata.

```json
[{"file": "capitolato.pdf", "pagine": 34, "chunk": 76}]
```

### `GET /health`

```json
{"ok": true}
```

## Montare la tua UI

L'API non ha stato di sessione: qualunque client che sappia fare una POST e leggere righe
va bene.

**CORS è disattivato di default.** Se la tua UI sta su un'altra origine, dichiarala:

```bash
CORS_ORIGINS=https://app.tuodominio.it,http://localhost:5173
```

Lista esplicita, mai `*`: **questa API non ha autenticazione**, e aprirla a qualsiasi
origine significa esporla a qualsiasi pagina web che il tuo utente abbia aperto. Se il tuo
frontend gira dietro un proxy che inoltra alla stessa origine (un rewrite di Next, un
`location` di nginx), CORS non serve: lascialo vuoto.

Consumare lo stream NDJSON dal browser:

```js
const res = await fetch("/api/query", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ question }),
});

const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
let buffer = "";
for (;;) {
  const { done, value } = await reader.read();
  if (done) break;
  buffer += value;
  const lines = buffer.split("\n");
  buffer = lines.pop() ?? "";
  for (const line of lines) {
    if (!line.trim()) continue;
    const msg = JSON.parse(line);
    if (msg.error) throw new Error(msg.error);   // non ignorarlo: vedi sopra
    if (msg.sources) mostraFonti(msg.sources);
    else if (msg.t) aggiungiTesto(msg.t);
  }
}
```

## Struttura

```
backend/
  rag.py          modelli Mistral, connessione pgvector, docstore
  ingest.py       parsing PDF, deduplica, chunking, indicizzazione
  main.py         API FastAPI: retriever, /query in streaming, /ingest
  eval.py         hit-rate del retrieval sul golden set
  test_ingest.py  check offline: né rete né DB né crediti
  test_rag.py     check end-to-end su tabella usa-e-getta
  Dockerfile      immagine del servizio
compose.yml       pgvector + API
```

## LlamaIndex nel backend

LlamaIndex è usato come **libreria di componenti**, non come framework: prendiamo storage,
pipeline di ingest e retriever, e ci fermiamo prima dei query engine. Il pezzo che genera
la risposta è codice nostro (~30 righe in `main.py`), perché il contratto NDJSON di
`/query` — fonti prima dei token, errori dentro lo stream — non è quello che un
`QueryEngine` produce.

### I componenti in uso

| Componente | Dove | Ruolo |
|---|---|---|
| `Settings` | `rag.py` | singleton globale di LLM ed embedding: ingest e API usano gli stessi modelli senza passarseli |
| `PGVectorStore` | `rag.py` | tabella `data_rag_poc` su pgvector: vettori, metadata JSONB, colonna `tsvector` |
| `PostgresDocumentStore` | `rag.py` | hash dei nodi già ingeriti — è ciò che rende l'ingest idempotente |
| `Document` | `ingest.py` | una pagina di PDF, con id stabile e metadata di citazione |
| `IngestionPipeline` | `ingest.py` | chunking + embedding + scrittura, con deduplica sul docstore |
| `MarkdownNodeParser` + `SentenceSplitter` | `ingest.py` | dal markdown di LlamaParse ai chunk |
| `VectorStoreIndex.from_vector_store` | `main.py` | aggancia l'indice alla tabella già scritta, senza ricostruire nulla |
| `QueryFusionRetriever` | `main.py` | fonde con RRF il ranking denso e quello full-text |
| `CITATION_QA_TEMPLATE` | `main.py` | il prompt few-shot del core che insegna al modello a scrivere `[1]`, `[2]` |
| `Settings.llm.stream_chat` | `main.py` | generazione token per token, sotto il nostro controllo |

### Il flusso di ingest

`ingest()` in `backend/ingest.py`:

1. **Hash del file** — SHA-256 confrontato con il marker `parsed:<nomefile>` nel docstore.
   Se coincide il PDF non viene nemmeno aperto. Questo stadio è nostro, non di LlamaIndex,
   e serve perché la deduplica della pipeline avviene *dopo* il parsing (vedi sotto).
2. **LlamaParse** (client `llama-cloud`, non l'integrazione reader) restituisce markdown per
   pagina. Una pagina non parsata o un PDF interamente vuoto sollevano: mai indicizzare a metà.
3. **Un `Document` per pagina**, con `id_ = "nomefile.pdf:pagina"` — l'id stabile è il
   perno della deduplica — e metadata `file_name` / `page_label`. `page_label` è in
   `excluded_embed_metadata_keys`: serve a citare, non a cercare, e dentro l'embedding
   sarebbe solo rumore.
4. **`IngestionPipeline`** con `transformations=[MarkdownNodeParser(), SentenceSplitter(1024/128),
   Settings.embed_model]`. Il markdown parser taglia sulle intestazioni e tiene insieme le
   tabelle, ma sulle sezioni lunghe produce nodi enormi: lo splitter a valle ne limita la taglia.
   L'embedding è l'ultima trasformazione, così i nodi arrivano al vector store già vettorizzati.
5. **`DocstoreStrategy.UPSERTS`** confronta l'hash di ogni nodo con quello nel docstore:
   pagine invariate saltate, pagine cambiate aggiornate. Funziona *solo* grazie agli id
   stabili del punto 3 — con id casuali il confronto non trova mai nulla e ogni ricaricamento
   duplica tutto l'indice.
6. **Marker scritto per ultimo**, solo a indicizzazione riuscita: scritto prima, un crash a
   metà renderebbe quel file non più ingeribile.

Da CLI la pipeline gira con `num_workers=4` (Pool multiprocessing "spawn"); dentro il
server resta sequenziale, dove un pool di processi non ha senso.

### Il flusso di query

`build_retriever()` e `_answer()` in `backend/main.py`:

1. **A boot**, non alla prima domanda: `VectorStoreIndex.from_vector_store(vector_store())`.
   Non ricostruisce l'indice, ci si attacca — ma non apre nemmeno la connessione, per questo
   il lifespan fa una `get_nodes()` a vuoto: una chiave sbagliata o un DB irraggiungibile
   devono far fallire l'avvio, non la query di un utente.
2. **Due retriever dallo stesso indice**: quello di default (ricerca densa sui vettori) e uno
   con `vector_store_query_mode="text_search"` (full-text sul `tsvector`), `similarity_top_k=10`
   ciascuno.
3. **`QueryFusionRetriever(mode="reciprocal_rerank", similarity_top_k=5)`** fonde i due
   ranking per posizione e tiene i 5 migliori. `num_queries=1` disattiva l'espansione della
   query, che sarebbe una chiamata LLM in più prima di ogni risposta.
4. **`retriever.retrieve()`**, e da qui in poi è codice nostro: i nodi diventano `sources`
   per il client e, in parallelo, un contesto numerato `Source N:` per il modello.
5. **`Settings.llm.stream_chat`** con il nostro `SYSTEM` (lingua e rifiuto di inventare) più
   `CITATION_QA_TEMPLATE` formattato sul contesto. Ogni delta esce come una riga `{"t": ...}`.

### Perché non `CitationQueryEngine`

`CitationQueryEngine` fa esattamente questo lavoro e in una riga. Non è usato per due motivi
concreti:

- **L'ordine.** Il contratto di `/query` vuole `sources` *prima* del primo token. Un query
  engine ti dà lo streaming della risposta e i `source_nodes` sull'oggetto response: le fonti
  arrivano insieme al testo, non prima.
- **Il testo dei nodi.** I nodi che restituisce hanno il prefisso `"Source N: "` incollato nel
  contenuto, perché è così che li passa al modello. Rimandarli al frontend significava o
  mostrare quel prefisso, o strapparlo con una regex. Teniamo due versioni dello stesso testo:
  numerata per l'LLM, pulita per il client.

Non sono usati nemmeno chat engine, agenti, response synthesizer e reranker LLM: nessuno
serve a un Q&A a turno singolo, e ognuno aggiungerebbe latenza o una chiamata a pagamento.

### Le scelte di configurazione che non si vedono

- **`EMBED_DIM = 1024`**, perché `mistral-embed` non produce vettori a 1536, che è il default
  di `PGVectorStore`. Col default la tabella nasce `vector(1536)` e ogni insert fallisce.
  Cambiando modello di embedding va aggiornato lì **e ricreata la tabella**: `PGVectorStore`
  crea se manca ma non migra, quindi il cambio passa silenzioso e poi rompe agli insert.
- **`hybrid_search=True` non fonde niente.** Serve a creare la colonna `tsvector` e ad
  abilitare `vector_store_query_mode="text_search"`. Da solo, `PGVectorStore` concatena i due
  ranking e deduplica, senza normalizzare i punteggi — che non sono confrontabili: sullo stesso
  passaggio, misurati, coseno `0.84` contro ts_rank `0.05`. La fusione la fa RRF nel retriever.
- **`text_search_config="italian"`** dà a Postgres lo stemmer giusto per la parte full-text.
- **`initialization_fail_on_error = True`**, impostato dopo `from_params` perché non è un suo
  parametro. Col default `False` un errore nel creare estensione, tabella o indice HNSW passa
  come warning e l'app parte lo stesso: te ne accorgeresti dalle query lente, settimane dopo.
- **`@cache` su `vector_store()` e `docstore()`**: ogni istanza apre un engine sync e uno async,
  ciascuno col suo pool, e nessuno li chiude. Senza cache, ogni `POST /ingest` ne lasciava
  dietro due fino a esaurire `max_connections`.
- **HNSW `ef_construction=200`, `ef_search=40`**: l'indice si costruisce una volta offline,
  quindi più recall a pari costo di query.
- **`use_async=False` nel retriever.** I due retriever condividono lo stesso `PGVectorStore`,
  e quindi la stessa connessione asyncpg: in parallelo si pestano i piedi con "another
  operation is in progress". Sequenziali sono due round-trip locali, costo trascurabile.
- **Nessuna soglia di similarità.** Dopo la fusione i punteggi sono ranghi RRF (~0.03), non
  coseni: qualunque soglia tarata sul coseno scarterebbe anche i passaggi migliori. A dire
  "non lo so" ci pensa il system prompt (`SYSTEM` in `main.py`).
- **Il docstore fa doppio lavoro.** Oltre agli hash dei nodi, che gestisce la pipeline, ci
  teniamo i marker `parsed:<nomefile>` per la cache di parsing. Uso non ortodosso di
  `set_document_hash`/`get_document_hash`, ma sono una chiave e un hash: una tabella in più
  per due colonne non si giustifica.

### Sostituire un pezzo

- **Altro LLM o altro embedding**: cambia `Settings.llm` / `Settings.embed_model` in `rag.py`
  (i pacchetti `llama-index-llms-*` e `-embeddings-*` sono intercambiabili). Sull'embedding,
  aggiorna `EMBED_DIM` e **ricrea la tabella**: i vecchi vettori non vivono nello stesso spazio.
- **Altro vector store**: `vector_store()` è l'unico punto che lo conosce, ma il retrieval
  full-text e `/documents` (SQL diretto su `data_rag_poc`) sono legati a Postgres.
- **Un reranker**: `node_postprocessors` su `retriever.retrieve()` — costa una chiamata in più
  per domanda, misurala con `eval.py` prima di tenerla.

## Verifica

```bash
cd backend
.venv/bin/python test_ingest.py   # offline
.venv/bin/python test_rag.py      # end-to-end, non tocca LlamaParse
.venv/bin/python eval.py          # hit-rate del retrieval
```

`eval.py` legge `golden.json` (domanda + stringhe che devono comparire nei passaggi
recuperati) e stampa una hit-rate: serve a dire se un cambio al retrieval migliora o
peggiora invece di deciderlo a sensazione. **Il golden set attuale è un segnaposto da due
domande**: allargalo sul tuo corpus prima di toccare chunking, modelli o tier.

## Scelte non ovvie

- **Modelli pinnati a snapshot datati** (`mistral-small-2603`, `mistral-embed-2312`), non
  alias `-latest`. Un alias che si sposta cambia le risposte senza un commit; sull'embedding
  cambierebbe i vettori, e le domande smetterebbero di vivere nello stesso spazio
  dell'indice già scritto — un degrado silenzioso che scopri settimane dopo.
- **Deduplica in due stadi.** Prima del parsing si confronta lo SHA-256 del file col marker
  `parsed:<nomefile>` nel docstore: se coincide il PDF non viene riletto, quindi non si
  ripaga LlamaParse, che è la voce di costo dominante. A valle, gli id documento sono
  `nomefile.pdf:pagina`, stabili fra un run e l'altro, e `DocstoreStrategy.UPSERTS` confronta
  gli hash per pagina. Il primo stadio esiste perché il secondo deduplica *dopo* il parsing.
- **Tier di parsing**: `LLAMA_PARSE_TIER`, default `agentic`, che gestisce esplicitamente
  scansioni e layout complessi. `cost_effective` costa meno e legge comunque le scansioni:
  confrontalo con `eval.py` prima di fissarlo. **`fast` è rifiutato all'avvio** — è
  rule-based, non fa OCR e non restituisce markdown, quindi produrrebbe zero documenti in
  silenzio.
- **Lingua OCR**: `LLAMA_PARSE_OCR_LANGS`, default `it,en`, primaria per prima. Dichiararla
  evita accenti sbagliati e parole tronche sulle scansioni italiane.
- **I PDF entrano in `data/` solo a ingest riuscito.** Scriverli subito significava
  sovrascrivere un omonimo già indicizzato e poi doverlo cancellare nel path d'errore.

## Limiti noti

- **L'ingest è sincrono**: il client resta in attesa. Con molti PDF servono
  `BackgroundTasks` e un endpoint di stato.
- **Nessuna autenticazione e nessun rate limit**: pensato per una rete interna. Se lo esponi,
  mettici davanti un gateway.
- **Archivio unico**, senza separazione per cliente o collezione.
- **Q&A a turno singolo**: nessuna memoria conversazionale.
- **Revisioni più corte**: ricaricando una versione con meno pagine, le pagine in eccesso
  della precedente restano orfane nell'indice.
- **`Settings` è globale**: un secondo modello nello stesso processo richiede di passarlo
  esplicitamente ai componenti invece di ereditarlo.
