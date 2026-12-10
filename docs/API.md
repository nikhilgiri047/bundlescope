# API

- `GET /api/health` -> `{ status, version }`
- `GET /api/demo?format=webpack|esbuild` -> `{ format, stats }`
- `POST /api/analyze` body `{ text }` or `{ stats }` -> normalized snapshot
- `POST /api/diff` body `{ baseText|baseStats, currentText|currentStats }` -> diff
- `POST /api/removal` body `{ stats|text, target }` -> removal impact
- `POST /api/budget` body `{ stats|text, budget }` -> budget status