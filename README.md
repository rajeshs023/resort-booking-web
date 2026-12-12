# Rysen Stays web app

Angular 18 (standalone components, signals, lazy routes). Part of the
[Rysen Stays](../README.md) repository.

```bash
npm install
npm start          # http://localhost:4200, /api is proxied to the gateway on :8080 (see proxy.conf.json)
npm run build      # production build in dist/
```

Behaviour switches (demo guide, payment sandbox notice, test mailbox link) are in `src/app/core/brand.ts`.
Room, hero and sign-in photos live in `public/images`.
