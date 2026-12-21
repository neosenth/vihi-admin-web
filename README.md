# vihi-admin-web

React admin panel for ViHi operations: catalog, content moderation, media, and home banners.

## Stack

- React + Vite, Radix UI primitives
- Served by nginx (see `nginx.conf`), containerized via `Dockerfile`
- Talks to `vihi-admin-service` for all data operations

## Local Run

```bash
npm install
npm run dev
```

## Production

Built and shipped as a static bundle behind nginx in the ViHi platform composition (see `vihi-platform`).