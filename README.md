## bitspace status

A tiny, read‑only status board for Bitspace projects and tools.

- Data comes from `public/status.json` (for now).
- Shows: Type, Project, Subproject, Status, Priority, OpenProject link, Repo link, Matrix link, Maintainers, Latest release.
- Public feed: `GET /api/public` returns only records with `"isPublic": true`.
