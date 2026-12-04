# Thistle & Co. AI chat assistant (portfolio project 04)

Workspace-wide rules (secrets, pushing, checking, design taste) are in ../CLAUDE.md. Read them first.

## What it is
A reusable chat widget (one script tag, Shadow DOM) that answers only from a business's own FAQ and passes
anything else to a person by email. The demo business is Thistle & Co., an invented dog daycare, boarding and
grooming business in Cotham, Bristol. The assistant is the product; the site is its host.

## Decisions (agreed with the owner)
- Workers AI only, no Gemini. Main model Gemma 4 (`@cf/google/gemma-4-26b-a4b-it`), backup Llama 3.3 70B.
  Embeddings `@cf/baai/bge-base-en-v1.5`, Vectorize index `thistle-faq`, match threshold 0.62.
- No Telegram anywhere. Hand-off is email only (name + email form).
- The assistant must never say "I won't guess". Unknown questions get: "I'll pass this to the team so they can
  answer it properly. Where should they reply?" and are logged as unanswered.
- Every number in an answer must appear in the matched FAQ entries (number check).
- Booking is a short request through the lead pipeline (D1 + n8n email), not a calendar system.
  Prices are worked out on the server (src/leads.ts), never trusted from the page.
- Admin is a separate Worker (thistle-and-co-admin), meant to sit behind Cloudflare Access; key fallback until then.
- Step 7 (embedding the widget in Linden Studio) is ON HOLD until the owner asks.
- Design refresh v6: no review marquee (reviews would be fake); a marquee of real questions instead.
  Team shown as initials (Emma founder/daycare, Priya head groomer, Tom boarding), not stock photos.

## Where things are
- Public Worker `thistle-and-co`: src/index.ts, chat.ts, leads.ts, automation.ts, retention.ts, lib.ts; site in public/.
- Admin Worker: src/admin-worker.ts, admin-public/, deploy with `-c admin.wrangler.jsonc`.
- D1 `thistle-and-co-db`. FAQ source: data/thistle-faq.json (54 entries; id 54 = the team answer).
- n8n workflows: automation/ (lead emails every minute, Monday 8am summary, error alerts).
- Wrangler: `../linden-studio/site/node_modules/.bin/wrangler` (no local install, no tsconfig;
  check builds with `wrangler deploy --dry-run`).
- Tests: scripts/eval.mjs (52 questions), scripts/injection.mjs (14 prompt-injection tests),
  scripts/security-check.mjs (27 attack checks; reads the key from PRIVATE-secrets.txt and never prints it).
- Previews without touching live: `wrangler versions upload --preview-alias v6`
  gives https://v6-thistle-and-co.peaceomachunyiejiga.workers.dev
- Live: https://thistle-and-co.peaceomachunyiejiga.workers.dev
  Admin: https://thistle-and-co-admin.peaceomachunyiejiga.workers.dev
  Portfolio page: https://peace-ejiga.vercel.app/work/thistle-and-co-ai-assistant

## Status (2026-12-03)
- Security pass (commit 9741f9a) is live on both Workers; all security checks and injection tests pass.
- Design refresh v6 (commit 6e83b40) is a PREVIEW only, waiting for the owner's approval. When approved:
  `wrangler deploy` and the admin deploy (favicon + admin.js), check the live site at many widths, then
  (with the owner's OK) refresh the portfolio screenshots.
- 2026-12-04 owner feedback on v6: "everything is so bold", header "too basic", images "laying so heavy".
  v7 (uncommitted, preview https://v7-thistle-and-co.peaceomachunyiejiga.workers.dev): headings weight 300 at
  about 54px max, header like their Nuvica reference (open-now line, location, parking, logo with sub-line,
  Services dropdown with photos and prices, About link, "Ask us" button; Book appears after the hero), arch hero
  photo with floating cards, lighter service tiles, light assistant panel. Their references are saved in
  ../thistle-and-co-design/references (ref-2 = Nuvica header/hero, ref-3 = mobile docks).
- 2026-12-04: top info bar (open/closed, location, parking) REMOVED at owner request ("is that supposed to be there?"); open-now status moved to the Contact page hours card. No bold text anywhere (b/strong = 500).
- 2026-12-04 v8 = MULTI-PAGE site (owner: "should be a multiple page website", home had "too much information",
  timeline line crossed the times, images "too heavy", wanted reviews + phone chat back). Pages: / (hero with ONE
  button, 3 service cards, phone chat, 3 reviews), /services (+ "A day" as 5 cards, no lines), /prices, /about
  (story, standards, team, the only stats), /reviews (9 with filter), /contact (map, hours, question chips).
  Built by scripts/build-site.mjs into public/*.html + public/site.css (clean stylesheet). EDIT CONTENT IN THE
  BUILD SCRIPT, then run `node scripts/build-site.mjs`. Photos recompressed. Preview:
  https://v8-thistle-and-co.peaceomachunyiejiga.workers.dev (uncommitted, not live).
- 2026-12-04 hero: framed photo looked "outdated" to owner; now a frameless cut-out golden retriever (public/dog-hero.webp, background removed with finest-fossil/tools/bg/portrait-cut.mjs) lying on the panel edge with a soft glow. Owner likes frameless cut-outs.
- 2026-12-04 photos: owner wanted other breeds, no repeated images. 9 Unsplash photos (dog-*.jpg, credits in data/photo-credits.md), one per spot, different breed each. Phone chat avatar = logo. TODO at go-live: widget launcher avatar (D1 settings) still the old spaniel photo.
- Reviews: owner asked for generated original reviews. Agreed approach: 9 written reviews consistent with the FAQ,
  NO label (owner rejected "Example reviews…" and "demo business" on 2026-12-04: "I need my client seeing something real"). Footer: "© 2026 Thistle & Co. · Website by Peace Ejiga". Privacy page still names who runs the site.
- 2026-12-04 v9 "Figma-style" look (owner asked "can it look like a figma website", answered "recommend"):
  dotted canvas grid in the hero, floating chat sticker, two named live cursors (Emma green, Priya coral, they
  drift; still under reduced motion), 1px outlined cards with price pills on photos, big soft gradient
  "Thistle & Co." wordmark in the footer. All in the "v9 design-tool look" block at the end of public/site.css.
  Same preview URL (v8 alias). Waiting for "go live".
  Same day: owner questioned the "How much is a full day?" bubble and the Emma/Priya cursors; REMOVED both
  (confusing to dog owners, price repeated the phone chat). Keep hero to headline, one button, the dog.
- 2026-12-04 LIVE: owner said "go live". Both Workers deployed; widget avatar in D1 settings set to /favicon.svg
  (logo). Live site checked at 1440/1024/768/390/360, all 6 pages, no overflow or errors. Committed b56bff5
  (owner to push). Post screenshots (2x) in ../thistle-and-co-design/screenshots-2026-12-04. Portfolio
  thistle.jpg + thistle-handoff.jpg replaced in porfolio/public/work (not yet committed/pushed, waiting for owner).
- Decisions on extras: NO dog products shop (not needed). Client accounts (sign up, log in, my dogs, my bookings)
  with Supabase free plan is the next feature, after the design is approved; owner must create the Supabase
  project. Shopify skipped for now (could add pack/voucher checkout later). Keep Cloudflare as the main platform.
- Waiting on the owner: push the repo; turn on Cloudflare Access and send the team domain + AUD
  (then set ACCESS_TEAM_DOMAIN / ACCESS_AUD in admin.wrangler.jsonc and redeploy); start n8n
  (`cd C:\Users\user\n8n-local && ./node_modules/.bin/n8n start`); reconnect the "Sheets . Lindin" credential.
- Vectorize lag: new FAQ entries can take a few minutes to show up in answers.
