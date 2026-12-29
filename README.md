# BriefReady

Turns a pasted project request into an editable brief that separates confirmed
points from unclear wording and missing decisions.

## Status

Phase 2: review with a language model. Every model quote is checked against the request.
The brief, checklist, questions and editing are not built yet.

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

React, TypeScript, Vite, Zod, one Vercel serverless function, gpt-oss-120b on Groq.

## Model access

Set `GROQ_API_KEY` in Vercel (or in `.env.local` for `npx vercel dev`). Without it, and with
`npm run dev`, the app shows the rule-based review only.