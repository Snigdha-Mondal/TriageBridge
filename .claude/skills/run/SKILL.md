---
name: run
description: Start TriageBridge locally and verify /api/health and the primary workspace load cleanly.
---

# Run Skill

1. Verify `.env.local` exists (never print its contents) and `node_modules` is installed.
2. Run `npm run dev` in the background or test build with `npm run build`.
3. Probe `GET http://localhost:3000/api/health` and confirm `200 OK` with `{ "status": "ok" }`.
4. Read only error lines if a startup fails—never dump full build logs.
