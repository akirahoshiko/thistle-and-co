# Thistle & Co. assistant

An AI chat assistant that a small business adds to its website with one line of code. It answers visitors from the business's own prices and policies, says so when it doesn't know, and passes those questions to the team by email.

Demo site: https://thistle-and-co.peaceomachunyiejiga.workers.dev (Thistle & Co., an invented dog daycare and grooming business in Bristol). Self-initiated project.

## Add it to a website
Paste one line before `</body>`:

```html
<script src="https://thistle-and-co.peaceomachunyiejiga.workers.dev/widget.js" data-business="thistle" defer></script>
```

The site's address must be in the business's `allowed_origins`. Greeting, suggested questions, colours and avatar come from the business's `settings`. Optional: `data-launcher="desktop"` hides the floating button on phones; pages can call `SiteAssistant.open()`.

## Stack
- Cloudflare Workers (site, API, widget), D1 (FAQ, chats, leads, outbox), Vectorize + Workers AI (FAQ search), Gemini (answers)
- Local n8n reads the outbox and sends lead emails and a Monday summary

## Commands
- `npx wrangler deploy` - deploy
- `npx wrangler d1 migrations apply thistle-and-co-db --remote` - apply database changes

Secrets live in Cloudflare settings only, never in this repo.
