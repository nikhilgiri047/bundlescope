# API

Base URL: `http://127.0.0.1:8150` (change with `--port` or `BUNDLESCOPE_PORT`).

- `GET /api/health` -> `{ status, version }`
- `GET /api/demo?format=webpack|esbuild|next` -> `{ format, stats }`
- `POST /api/analyze` body `{ text }` or `{ stats }` -> normalized snapshot with `modules`, `packages`, `duplicates`, `entropy`, and treemap `layout`
- `POST /api/diff` body `{ baseText|baseStats, currentText|currentStats }` -> ranked module diff
- `POST /api/removal` body `{ stats|text, target }` -> removal impact (bytes saved and cascade)
- `POST /api/budget` body `{ stats|text, budget }` -> budget status (`ok`, `warning`, `over`)

Errors return HTTP 400 with `{ "error": "message" }`. Request bodies are limited to 10 MB.
