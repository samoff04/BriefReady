# BriefReady

**Know what to ask before you build.** Paste a client's project request and get an editable brief
that separates what the client said from what is still unclear or missing.

**Live demo:** https://briefready-v1.vercel.app/

## Overview

![alt text](docs/image.png)
![alt text](docs/image-1.png)
![alt text](docs/image-2.png)

## The problem

Client requests are often short and vague: "a modern website, quickly". Work that starts on guesses
leads to rework and scope disputes. BriefReady shows the gaps before work begins.

## Features

- **Three clear labels.** Confirmed, Unclear or Missing across 12 project decisions.
- **Traceable findings.** Each finding quotes the client's words and highlights them in the request.
- **Vague wording flagged**, such as "modern", "ASAP" or "maybe".
- **Editable brief and checklist.** Unsettled points read "To be confirmed".
- **Questions to send back**, ordered by their effect on the work and copied in one click.
- **You stay in control.** Change any label, edit any line, delete the saved review.
- **Works without the model.** If it is unavailable, a rule-based partial review is shown.

## How it works

```
Request ─> Rule checks ─> Mask emails and phones ─> Model suggests items with quotes
                                                              │
Brief, checklist, questions <─ Templates <─ Code verifies every quote
```
1. Fixed rules find vague words, dates, amounts and "no ..." statements.
2. A serverless function sends the masked text to gpt-oss-120b on Groq with a strict JSON schema.
3. The browser validates the reply and **discards any quote that is not in the request**.
4. Vague, hedged or unsupported items are marked Unclear.
5. The output is built from fixed templates and the client's own words.

## Design decisions

| Decision | Reason |
|---|---|
| Quotes are checked by code | A quote the client never wrote cannot enter the findings |
| Rules run first | Results appear at once and survive a model failure |
| No database or accounts | One request is handled at a time, and less data is kept |
| API key stays on the server | It is never sent to the browser |

## Tech stack

React, TypeScript, Vite, Zod, Vercel serverless functions, Groq, Vitest, Playwright

## Run locally

Requires Node.js 22 or newer.

```bash
git clone https://github.com/samoff04/BriefReady.git
cd BriefReady
npm install
npm run dev
```

`npm run dev` shows the rule-based review only. To use the model, create `.env.local` with
`GROQ_API_KEY=your_key`, then run `npx vercel dev`. On Vercel, add the variable in the project
settings and redeploy.

## Tests

```bash
npm test
npx playwright install chromium
npm run test:e2e
```
The tests cover the rules, quote checks, server function and main user path. They use fixed model
replies, so they do not measure the live model's accuracy.

## Privacy

Request text is sent to Groq for review, with common email and phone formats masked. Names and other
details are not masked, so leave out confidential information. Reviews are saved only in the open browser tab.

## Limitations

- English website and app requests, up to 4,000 characters.
- The rules and the model can miss or misread points. Check results against the request.
- The request limit is held per server instance and is only basic protection.

## Roadmap

- Merge the client's reply into the brief
- Warn about contradictions, such as two different dates
- Understand common Hinglish expressions

## Author

Samarth Varshney