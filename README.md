# BriefReady

Turns a pasted project request into an editable brief that separates confirmed
points from unclear wording and missing decisions.

## Status
Phase 1: rule-based review. It shows the original request, flags vague words and lists
missing decisions. The language model, brief and editing are not built yet.

## Run locally
Needs Node.js 22 or newer.

    npm install
    npm run dev

## Scripts
| Command | Purpose |
|---|---|
| `npm run dev` | Local server |
| `npm test` | Unit tests |
| `npm run build` | Type check and production build |

## Stack
React, TypeScript, Vite.