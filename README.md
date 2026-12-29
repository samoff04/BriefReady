# BriefReady

Paste a client's project request and get an editable brief that keeps confirmed points apart from
unclear wording and missing decisions. It quotes the client's own words and lists the questions to
send back.

## Features
- Original request shown beside the review, with the quoted words highlighted
- Confirmed, Unclear and Missing across 12 project decisions
- Vague and uncertain words flagged
- Editable brief and deliverables checklist; unsettled fields read "To be confirmed"
- Client questions ordered by effect on the work, copied as plain text
- Rule-based partial review when the model is unavailable
- Saved in the browser only, with a delete button

## How it works
1. Fixed rules find vague words, dates, amounts and "no ..." statements.
2. Emails and phone numbers are masked, and the text goes to `/api/extract`.
3. The model (gpt-oss-120b on Groq, strict JSON schema) suggests items, each with a quote.
4. The browser validates the reply and drops any quote that is not in the request. Vague, hedged or
   unsupported items are marked Unclear.
5. The brief, checklist and questions come from fixed templates and the client's quoted words.

## Main decisions
- **Quotes are checked by code**, so an invented quote cannot reach the brief.
- **No database or accounts.** One request is handled at a time.
- **The API key stays on the server**, in one Vercel function.

## Run locally
Needs Node.js 22 or newer.

    npm install
    npm run dev

`npm run dev` shows the rule-based review only. For the model, put `GROQ_API_KEY=...` in
`.env.local` and run `npx vercel dev`. On Vercel, set the variable in Project Settings and redeploy.

## Tests
    npm test
    npx playwright install chromium
    npm run test:e2e

The tests use fixed model replies, so they do not measure the accuracy of the live model.

## Limits
- English website and app requests, up to 4,000 characters.
- The rules and the model can miss or misread points. Check the result against the request.
- The per-visitor request limit is held per server instance, so it is only a basic protection.
- Masking covers common email and phone formats, not names or other private details.

## Stack
React, TypeScript, Vite, Zod, Vercel serverless function, Groq, Vitest, Playwright.