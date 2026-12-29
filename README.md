# VibeTune — Music Player & Playlist Prototype

A React/TypeScript music-player portfolio project with browser-based procedural demo tones, local-file playback, queue management and a playlist/focus-session interface.

The app is a client-side prototype, not a licensed streaming catalogue. Demo artists, tracks, genres, mood metadata, rooms and insights are fictional/sample data. Playlist suggestions are deterministic keyword rules, not generative AI or an external recommendation service.

## Features

- Play, pause, seek, previous/next, volume and mute controls.
- Queue management: shuffle upcoming tracks, repeat one/all/off and sort by example BPM.
- Procedural Web Audio preview for the original fictional catalogue; optional tone fade-in.
- Local Vault: browser-supported audio with real duration metadata, up to 100 MiB per file, drag/drop and removal. Files are never uploaded by this app; the session is not encrypted storage or persistent.
- Keyword-based playlist suggestions, search, library, focus timer and keyboard shortcuts.
- Sample listening room/chat and analytics views; no network synchronization, real listening analysis or actual people inferred.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS · Web Audio API · HTML Audio · Oxlint · Docker · Nginx · Jenkins

## Run locally

Node.js 24 LTS is recommended (the Docker build uses Node 24).

```bash
git clone https://github.com/Veena2708/vibe-tune.git
cd vibe-tune
npm ci
npm run dev
```

Open the local Vite URL printed in the terminal.

```bash
npm test
npm run lint
npm run build
npm run preview
```

Tests cover repeat/queue boundaries, shuffle ordering, seek bounds, source restrictions and mocked local playback lifecycle. The catalogue uses existing generic demo tone patterns; no third-party music files are downloaded. Use only authorized local media. The fictional labels and textual notes are not actual recordings or synchronized lyrics. Images/fonts may use existing external URLs; locally imported audio does not.

## Architecture

```mermaid
flowchart LR
    A[React views] --> B[Context and queue policy]
    B --> C[Audio engine]
    C --> D[Existing procedural demo tones]
    C --> E[Local browser object URLs]
    B --> F[Rule-based playlist selector]
    G[Docker build] --> H[Nginx static frontend]
    I[Jenkins] --> G
```

## Docker

```bash
docker build -t vibetune:local .
docker run --rm -p 8080:80 vibetune:local
```

Open http://localhost:8080 and use `/healthz` for the HTTP health check. The multi-stage Dockerfile runs unit tests and builds the static bundle, then copies only build output into Nginx.

## Jenkins and AWS EC2

The proposed Jenkins pipeline builds an isolated image, starts a temporary container, checks its health endpoint and frontend, then removes the temporary container/image. It requires a Linux Jenkins worker with Docker access and curl. It does **not** deploy to production.

To host manually on an authorized EC2 instance with Docker, clone the repository, build the image and expose an approved HTTP/HTTPS endpoint using your own security-group and reverse-proxy configuration. Avoid exposing the Jenkins service or Docker daemon publicly. No AWS services, credentials or live infrastructure are changed by this repository.

Docker/Jenkins/EC2 execution is not verified by the current review environment; the local TypeScript build and unit tests were verified.

## Structure

| Path | Purpose |
|---|---|
| `src/views/` | Application screens |
| `src/context/` | Queue, library, player and session state |
| `src/services/audioEngine.ts` | Playback and lifecycle |
| `src/services/playbackPolicy.ts` | Repeat, shuffle and seek rules |
| `src/services/localAudio.ts` | Local audio import validation |
| `src/data/mockData.ts` | Fictional catalogue and sample views |
| `tests/` | Automated playback regression tests |
| `Dockerfile`, `nginx.conf`, `Jenkinsfile` | Proposed build and container checks |

Original project presentation remains available in Git history and the repository; it has not been edited or verified against this revision.

**Author:** Veena Sahithi Gummidelli · [GitHub](https://github.com/Veena2708)
