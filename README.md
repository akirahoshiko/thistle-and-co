# Thistle & Co. assistant

An AI chat assistant that a small business adds to its website with one line of code. It answers visitors from the business's own prices and policies, says so when it doesn't know, and passes those questions to the team by email.

Demo site: https://thistle-and-co.peaceomachunyiejiga.workers.dev (Thistle & Co., an invented dog daycare and grooming business in Bristol). Self-initiated project.

## Stack
- Cloudflare Workers (site, API, widget), D1 (FAQ, chats, leads, outbox), Vectorize + Workers AI (FAQ search), Gemini (answers)
- Local n8n reads the outbox and sends lead emails and a Monday summary

## Commands
- `npx wrangler deploy` - deploy
- `npx wrangler d1 migrations apply thistle-and-co-db --remote` - apply database changes

Secrets live in Cloudflare settings only, never in this repo.
