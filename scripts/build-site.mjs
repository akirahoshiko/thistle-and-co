// Builds the multi-page Thistle & Co. site into public/: one shared header, footer and stylesheet (site.css).
// Usage: node scripts/build-site.mjs        (run from the project folder)
// Edit the content here, then rebuild. The booking panel, assistant showcase and menus live in public/site.js.
import { writeFileSync } from 'node:fs';

const OUT = new URL('../public/', import.meta.url);

/* ---------- Icons ---------- */
const svg = (d, size = 18, sw = 1.7) => `<svg width="${size}" height="${size}" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  arrow: svg('<path d="M6 14 14 6M7.5 6H14v6.5"/>', 16, 1.9),
  right: svg('<path d="M4 10h12M11 5l5 5-5 5"/>', 16, 1.8),
  chev: '<svg class="cv" width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5.5 8 4.5 4.5L14.5 8"/></svg>',
  chat: svg('<path d="M4 4.5h12v8.5H9l-4 3.5v-3.5H4z"/>'),
  pin: svg('<path d="M10 17.5s5.5-5 5.5-9.5a5.5 5.5 0 0 0-11 0c0 4.5 5.5 9.5 5.5 9.5z"/><circle cx="10" cy="8" r="2"/>', 14),
  car: svg('<path d="M4 13V9.5L5.8 5h8.4L16 9.5V13zM4 9.5h12"/><circle cx="7" cy="13.5" r="1.3"/><circle cx="13" cy="13.5" r="1.3"/>', 14),
  burger: svg('<path d="M4 7h12M4 13h12"/>'),
  home: svg('<path d="M3.5 9 10 3.5 16.5 9v7.5h-4.5v-5H8v5H3.5z"/>', 20, 1.6),
  tag: svg('<path d="M3 9.8V3h6.8l7.2 7.2-6.8 6.8z"/><circle cx="6.6" cy="6.6" r="1.2"/>', 18, 1.6),
  cal: svg('<rect x="3" y="4" width="14" height="13" rx="2.5"/><path d="M3 8.5h14M7 2.5v3M13 2.5v3"/>', 18, 1.6),
  send: svg('<path d="M10 16V4M5 9l5-5 5 5"/>', 16, 2),
  star: '<svg width="15" height="15" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="m10 1.8 2.5 5.2 5.7.8-4.1 4 1 5.7L10 14.8l-5.1 2.7 1-5.7-4.1-4 5.7-.8z"/></svg>',
  aid: svg('<path d="M10 17.5s-6-3.7-7.8-7.5A4.4 4.4 0 0 1 10 5a4.4 4.4 0 0 1 7.8 5c-1.8 3.8-7.8 7.5-7.8 7.5z"/><path d="M10 8.3v4.2M7.9 10.4h4.2"/>'),
  shield: svg('<path d="M10 2.5l6.5 2.5v5c0 3.8-2.8 6.9-6.5 7.5-3.7-.6-6.5-3.7-6.5-7.5V5z"/><path d="m7 10 2 2 4-4"/>'),
  group: svg('<circle cx="7.5" cy="6.5" r="2.5"/><path d="M3 16a4.5 4.5 0 0 1 9 0"/><circle cx="14" cy="7.5" r="2"/><path d="M12.8 11.8A3.8 3.8 0 0 1 17.5 15.5"/>'),
  camera: svg('<path d="M3 6.5h2.5l1.7-2.5h5.6l1.7 2.5H17v9.5H3z"/><circle cx="10" cy="11" r="3"/>'),
  check: svg('<path d="M7.5 2.5h5v2.5h-5z"/><path d="M6 4H4v13.5h12V4h-2"/><path d="m7.5 11 1.8 1.8 3.4-3.4"/>'),
};
const MARK = '<svg width="20" height="20" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 30V17"/><path d="M16 25c-3-.4-5.6-2.3-6.6-5.4 3 .1 5.4 1.8 6.6 4.2M16 22.5c2.6-.6 4.9-2.6 5.6-5.4-2.8.3-4.9 2-5.6 4.3"/><path d="M11.6 17h8.8c0-3.4-2-5.6-4.4-5.6s-4.4 2.2-4.4 5.6z"/><path d="M12.2 13.2 10 9.6M14.4 11.8 13.6 7.4M16 11.4V6.6M17.6 11.8l.8-4.4M19.8 13.2 22 9.6"/></svg>';
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/* ---------- Shared parts ---------- */
const PAGES = [['/', 'Home'], ['/prices', 'Prices'], ['/about', 'About'], ['/reviews', 'Reviews'], ['/contact', 'Contact']];
const SERVICES = [
  ['daycare', 'dog-play.jpg', 'Daycare', 'Small groups, two walks a day', 'From £28'],
  ['grooming', 'dog-bath.jpg', 'Grooming', 'Bath, brush, trim and nails', 'From £38'],
  ['boarding', 'dog-bed.jpg', 'Boarding', 'Overnight, with a carer on site', 'From £45'],
  ['trial', 'dog-puppy.jpg', 'Free trial day', 'A half day to get to know us', 'Free'],
];
const cur = (href, page) => (href === page ? ' aria-current="page"' : '');

function header(page) {
  const link = ([h, t]) => `<a href="${h}"${cur(h, page)}>${t}</a>`;
  const dd = `<div class="dd"><a class="dd-t" href="/services"${cur('/services', page)} aria-haspopup="true">Services${I.chev}</a><div class="dd-panel">${SERVICES.map(([k, img, t, d, p]) => `<a class="dd-row" href="/services#${k}"><span class="dd-ph" style="background-image:url(${img})"></span><span class="dd-tx"><b>${t}</b><small>${d}</small></span><span class="dd-p">${p}</span></a>`).join('')}<div class="dd-foot"><span>Not sure what your dog needs?</span><a data-open-chat role="button" tabindex="0">Ask our assistant</a></div></div></div>`;
  return `<a class="skip" href="#main">Skip to content</a>
<div class="navbar"><div class="wrap">
<header class="nav"><a class="logo" href="/" aria-label="Thistle &amp; Co. home"><span class="mark">${MARK}</span><span class="lg"><b>Thistle &amp; Co.</b><small>Daycare, grooming, boarding</small></span></a>
<nav class="menu" aria-label="Main">${link(PAGES[0])}${dd}${PAGES.slice(1).map(link).join('')}</nav>
<div class="navr"><a class="ask-btn" data-open-chat role="button" tabindex="0" aria-label="Ask our assistant"><span class="ask-ic">${I.chat}</span><span class="ask-tx">Ask us</span></a><a class="btn sm primary navbook" data-book="trial" role="button" tabindex="0">Book a visit<span class="go">${I.arrow}</span></a><span class="burger" id="burger" role="button" tabindex="0" aria-label="Menu">${I.burger}</span></div></header>
</div></div>`;
}

function footer(page) {
  return `<footer class="wrap"><div class="foot">
<div class="fl"><a class="logo" href="/"><span class="mark">${MARK}</span><span class="lg"><b>Thistle &amp; Co.</b><small>Daycare, grooming, boarding</small></span></a><p>Dog daycare, boarding and grooming in Cotham, Bristol. Small groups and the same faces every visit.</p></div>
<div class="fc"><b>Services</b>${SERVICES.map(([k, , t]) => `<a href="/services#${k}">${t}</a>`).join('')}</div>
<div class="fc"><b>Visit</b><a href="/prices">Prices</a><a href="/about">About us</a><a href="/reviews">Reviews</a><a href="/contact">Contact</a></div>
<div class="fc"><b>Help</b><a data-open-chat role="button" tabindex="0">Ask our assistant</a><a data-info="policies" role="button" tabindex="0">Policies</a><a href="/privacy">Privacy</a></div>
<div class="fc"><b>Hours</b><span>Mon to Fri, 7.30 to 6.30</span><span>Sat, grooming only</span><span>Sun, closed</span></div>
<p class="copy">&copy; 2026 Thistle &amp; Co. &middot; Website by Peace Ejiga</p>
<div class="bigmark" aria-hidden="true">Thistle &amp; Co.</div>
</div></footer>
<nav class="dock" aria-label="Quick links"><a href="/"${cur('/', page)}>${I.home}Home</a><a href="/prices"${cur('/prices', page)}>${I.tag}Prices</a><span class="fab" role="button" tabindex="0" aria-label="Ask us">${svg('<path d="M4 4.5h12v8.5H9l-4 3.5v-3.5H4z"/>', 22, 1.6)}</span><a data-book="trial" role="button" tabindex="0">${I.cal}Book</a><a href="/contact"${cur('/contact', page)}>${I.pin.replace(/14/g, '20')}Contact</a></nav>`;
}

function doc(page, title, desc, body, bodyClass = '') {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${title}</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="noindex"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500&display=swap"><link rel="stylesheet" href="/site.css"></head>
<body${bodyClass ? ` class="${bodyClass}"` : ''}>
${header(page)}
<main id="main" class="wrap">
${body}
</main>
${footer(page)}
<script src="/site.js" defer></script><script src="/widget.js" data-business="thistle" data-launcher="desktop" defer></script>
</body></html>
`;
}

const phead = (chip, h1, lead, extra = '') => `<section class="phead"><span class="chip">${chip}</span><h1 class="h1">${h1}</h1><p class="lead">${lead}</p>${extra}</section>`;
const secHead = (chip, h2, right = '') => `<div class="sec-head" data-rv><div class="l"><span class="chip">${chip}</span><h2 class="h2">${h2}</h2></div>${right}</div>`;
const more = (href, text) => `<a class="more" href="${href}">${text}${I.right}</a>`;

/* ---------- Reviews ---------- */
const REVIEWS = [
  ['Hannah R.', 'Pip, cockapoo', 'daycare', 'Daycare', 'var(--mist)', 'Pip used to come home from her old daycare wired and exhausted. Here she comes home tired in the good way, and the lunchtime photo makes my afternoon.'],
  ['Marcus T.', 'Bruno, Labrador', 'boarding', 'Boarding', 'var(--sky)', 'We were nervous about leaving Bruno for a week over half term. We had a photo and a short update every day, and he came home calm and clearly well walked. Already booked again for Easter.'],
  ['Aisha K.', 'Miso, shih tzu', 'grooming', 'Grooming', 'var(--peach)', 'Priya is so patient. Miso hates the dryer, so she took it slowly with breaks instead of rushing. Best groom she has had, and she came out relaxed.'],
  ['Owen D.', 'Juno, rescue lurcher', 'trial', 'Trial day', 'var(--sand)', 'Juno is a nervous rescue, so the free trial day made all the difference. They put her in a quiet group and told us honestly how she got on. Three months later she pulls me to the door.'],
  ['Ellie M.', 'Biscuit, beagle', 'daycare', 'Daycare', 'var(--mist)', 'I asked the assistant on the website about late pickup at 10pm and got a straight answer with the price. It matched exactly what I paid. Small thing, but it says a lot about how they run things.'],
  ['Daniel P.', 'Otto, Bernese', 'grooming', 'Grooming', 'var(--peach)', 'Otto is huge and sheds everywhere. The full groom took about two hours, as they said, and the price was exactly what was quoted. No surprises.'],
  ['Ruth A.', 'Mabel, westie', 'boarding', 'Boarding', 'var(--sky)', 'Mabel is thirteen and needs tablets at set times. They wrote it all down at check-in and every dose was ticked off when we collected her. I could actually relax on holiday.'],
  ['Grace N.', 'Luna, puppy', 'daycare', 'Daycare', 'var(--mist)', 'Luna started as a puppy and spent part of each day in the smaller, quieter group with extra rest. She now naps properly after daycare instead of bouncing off the walls.'],
  ['Sophie L.', 'Ted, springer spaniel', 'trial', 'Trial day', 'var(--sand)', 'Small groups really means small. After the trial day they told us which group suited Ted and why. Pickup is always a real update, not just "he was fine".'],
];
const stars = `<div class="stars" aria-label="5 out of 5 stars">${I.star.repeat(5)}</div>`;
const review = ([n, dog, kind, tag, bg, q]) => `<article class="rv" data-kind="${kind}" data-rv>${stars}<blockquote>${q}</blockquote><div class="who"><span class="mono" style="background:${bg}">${n[0]}</span><div><b>${n}</b><small>${dog}</small></div><span class="rv-tag">${tag}</span></div></article>`;
const rvNote = '';

/* ---------- Home ---------- */
const chips = ['How much is boarding?', 'What time is drop-off?', 'Do you take puppies?', 'Can I pick up late?'];
const home = `<section class="hero canvas" id="top">
 <div class="hero-copy">
  <span class="chip"><span class="dot"></span>Dog daycare, grooming and boarding in Bristol</span>
  <h1 class="h1">Calm days, proper grooms <span class="accent">and happy dogs.</span></h1>
  <p class="lead">Small groups, two walks a day and a quiet afternoon rest, with the same faces at the door every visit.</p>
  <a class="btn primary" data-book="trial" role="button" tabindex="0">Book a free trial day<span class="go">${I.arrow}</span></a>
 </div>
 <div class="hero-art"><span class="hero-glow"></span><img src="/dog-hero.webp" alt="A happy golden retriever lying down" width="1100" height="943" fetchpriority="high">
 </div>
</section>

<section class="sec">
${secHead('What we do', 'Everything your dog needs, under one roof.', more('/services', 'See all services'))}
<div class="cards3">${SERVICES.slice(0, 3).map(([k, img, t, d, p]) => `<a class="card" href="/services#${k}" data-rv><div class="ph" style="background-image:url(${img})"><span class="pill">${p}${k === 'daycare' ? ' a day' : k === 'boarding' ? ' a night' : ''}</span></div><div class="tx"><h3 class="h3">${t}</h3><p>${{ daycare: 'Play in small groups matched by size and energy, two walks and a proper rest.', grooming: 'Bath, brush, trim and nails, done calmly and never rushed.', boarding: 'Overnight stays in a calm, home-style room, with a carer on site.' }[k]}</p><div class="row"><span class="price">See ${t.toLowerCase()}</span><span class="arrow">${I.right}</span></div></div></a>`).join('')}</div>
</section>

<section class="sec" id="ask"><div class="assist" data-rv>
 <div class="copy">
  <span class="chip mist">Our assistant</span>
  <h2 class="h2">Ask us anything, <span class="accent">even at 11pm.</span></h2>
  <p class="lead">It answers from our own price list and policies and never guesses. If it doesn't know, it passes your question to the team, who reply by email.</p>
  <ul class="ticks"><li>Answers only from our own information</li><li>A person takes over when needed</li><li>Chats deleted after 30 days</li></ul>
  <p class="hint">Try it: tap a question on the phone, or type your own.</p>
 </div>
 <div class="phone-wrap"><div class="phone" aria-label="Our assistant on a phone"><div class="screen">
  <div class="ph-status"><span>9:41</span><span class="ph-island"></span><span class="ph-icons"><svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor" aria-hidden="true"><rect x="0" y="7" width="3" height="4" rx="1"/><rect x="4.5" y="5" width="3" height="6" rx="1"/><rect x="9" y="2.5" width="3" height="8.5" rx="1"/><rect x="13.5" y="0" width="3" height="11" rx="1"/></svg><svg width="25" height="12" viewBox="0 0 25 12" fill="none" aria-hidden="true"><rect x=".5" y=".5" width="21" height="11" rx="3.5" stroke="currentColor" opacity=".4"/><rect x="2" y="2" width="16" height="8" rx="2" fill="currentColor"/><rect x="23" y="4" width="1.5" height="4" rx=".75" fill="currentColor" opacity=".4"/></svg></span></div>
  <div class="sc-head"><span class="sc-av">${MARK}</span><div><b>Thistle &amp; Co.</b><small>Automated assistant</small></div></div>
  <div class="sc-thread" id="sc-thread" aria-live="polite">
   <div class="me">How much is a full day for a large dog?</div>
   <div class="bot"><div class="bub">A full day for a large dog is £34. This price includes VAT.<div class="src"><span>Prices</span></div></div></div>
  </div>
  <div class="sc-chips">${chips.map(c => `<button type="button" data-ask="${c}">${c}</button>`).join('')}</div>
  <form class="sc-input" id="sc-form"><input id="sc-q" maxlength="500" autocomplete="off" placeholder="Ask a question..." aria-label="Ask a question"><button type="submit" aria-label="Send">${I.send}</button></form>
  <div class="ph-home"></div>
 </div></div></div>
</div></section>

<section class="sec">
${secHead('Reviews', 'What owners say.', more('/reviews', 'Read all reviews'))}
<div class="reviews">${[REVIEWS[0], REVIEWS[1], REVIEWS[2]].map(review).join('')}</div>
${rvNote}
</section>`;

/* ---------- Services ---------- */
const svc = (id, img, pos, chip, h2, lead, ticks, book, label, flip) => `<section class="sec" id="${id}"><div class="svc${flip ? ' flip' : ''}" data-rv>
 <div class="ph" style="background-image:url(${img});background-position:${pos}" role="img" aria-label="${label}"></div>
 <div class="tx"><span class="chip">${chip}</span><h2 class="h2">${h2}</h2><p class="lead">${lead}</p><ul class="ticks">${ticks.map(t => `<li>${t}</li>`).join('')}</ul><a class="btn ghost" data-book="${book}" role="button" tabindex="0">Book ${book === 'groom' ? 'a groom' : book === 'board' ? 'a stay' : 'daycare'}</a></div>
</div></section>`;
const DAY = [['7.30am', 'Drop-off', 'A hello at the door and a quick check of their bag and lead.'], ['10am', 'Morning walk', 'An hour in small groups on the Downs, matched by pace.'], ['1pm', 'Quiet hour', 'Lunch, then a proper rest in a calm, dim room.'], ['3pm', 'Play and walk', 'Garden games, then a shorter walk to wind down.'], ['4 to 6.30pm', 'Home time', 'Pick up any time, with a short note on their day.']];
const services = `${phead('Our services', 'Daycare, grooming and boarding, all in one place.', 'Every new dog starts with a free trial day. After that, book by the day, by the groom or by the night.', `<nav class="subnav" aria-label="On this page">${SERVICES.map(([k, , t]) => `<a href="#${k}">${t}</a>`).join('')}</nav>`)}
${svc('daycare', 'dog-beagle.jpg', 'center 45%', 'From £28 a day', 'Daycare', 'Full or half days in groups of up to 12, matched by size and energy, never mixed at random.', ['Two group walks a day on the Downs', 'A quiet rest after lunch', 'A photo by email every lunchtime', 'A short note on their day at pickup'], 'daycare', 'A beagle running on grass')}
<section class="sec" id="day">
${secHead('A day at daycare', 'What your dog&#8217;s day looks like.', '<p class="r p">Every day follows the same calm rhythm, so dogs know what&#8217;s coming next.</p>')}
<div class="days">${DAY.map(([t, h, p]) => `<div class="dstep" data-rv><span class="t">${t}</span><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>
</section>
${svc('grooming', 'dog-bichon.jpg', 'center 35%', 'From £38', 'Grooming', 'Calm, unhurried grooms with Priya, our head groomer. Daycare dogs get £5 off a groom on the same day.', ['Bath and brush, about an hour', 'Full groom: bath, brush, trim, nails and ears', 'Walk-in nail trims, no appointment needed', 'Saturdays 9am to 3pm, grooming only'], 'groom', 'A freshly groomed bichon', true)}
${svc('boarding', 'dog-room.jpg', 'center 75%', 'From £45 a night', 'Boarding', 'Overnight stays in a calm, home-style room, with Tom on site through the night and no more than 6 dogs boarding at once.', ['Daycare included on the days in between', 'A photo and short update every day', 'Stays of 1 to 21 nights', 'Check-in 4 to 6.30pm, check-out 7.30 to 10am'], 'board', 'A dog resting in its bed at home')}
<section class="sec" id="trial"><div class="trial" data-rv>
 <div class="tx"><span class="chip mist">Free</span><h2 class="h2">Start with a free trial day.</h2><p class="lead">A half day, 9am to 1.30pm, so your dog can meet the team and the group. We&#8217;ll tell you honestly how they got on, and which group suits them.</p></div>
 <div class="side"><small>Next trial days</small><b id="trial-row">Tue, Wed and Fri</b><a class="btn primary" data-book="trial" role="button" tabindex="0">Book a free trial day<span class="go">${I.arrow}</span></a></div>
</div></section>`;

/* ---------- Prices ---------- */
const row = (b, s, a) => `<div class="prow"><div><b>${b}</b><small>${s}</small></div><div class="amt">${a}</div></div>`;
const prices = `${phead('Prices', 'Clear prices, no surprises.', 'Book by the day or save with a pack. All prices include VAT, and the price you see is the price you pay.')}
<section class="sec" style="margin-top:40px"><div class="prices" data-rv><div class="tabs">
 <div class="ptop"><div class="seg" role="tablist"><span class="on" data-tab="day" role="tab" tabindex="0" aria-selected="true">Daycare</span><span data-tab="groom" role="tab" tabindex="0" aria-selected="false">Grooming</span><span data-tab="board" role="tab" tabindex="0" aria-selected="false">Boarding</span><span data-tab="extra" role="tab" tabindex="0" aria-selected="false">Extras</span></div><span class="pnote">All prices include VAT</span></div>
 <div class="plist" data-list="day">${row('Full day, small or medium dog', 'Up to 25kg, 7.30am to 6.30pm', '£28 <span>/ day</span>')}${row('Full day, large dog', 'Over 25kg', '£34 <span>/ day</span>')}${row('Half day', 'Morning or afternoon, up to 5 hours', '£18 <span>/ visit</span>')}${row('Trial day', 'Required before the first booking', 'Free')}</div>
 <div class="plist" data-list="groom" hidden>${row('Bath and brush, small or medium dog', 'Shampoo, dry and a full brush-out', '£38')}${row('Bath and brush, large dog', 'Over 25kg', '£48')}${row('Full groom, small or medium dog', 'Bath, brush, trim, nails and ears', '£45')}${row('Full groom, large dog', 'Over 25kg, allow about two hours', '£60')}${row('Nail trim', 'Walk-in, no appointment needed', '£10')}</div>
 <div class="plist" data-list="board" hidden>${row('Boarding, small or medium dog', 'Per night, includes daycare on the days in between', '£45 <span>/ night</span>')}${row('Boarding, large dog', 'Over 25kg, per night', '£55 <span>/ night</span>')}${row('Christmas and school holidays', 'Peak supplement on top of the nightly price', '+£5 <span>/ night</span>')}${row('Length of stay', 'Check-in 4 to 6.30pm, check-out 7.30 to 10am, Monday to Friday', '1 to 21 <span>nights</span>')}</div>
 <div class="plist" data-list="extra" hidden>${row('Home pickup and drop-off', 'Within two miles of Cotham', '£8 <span>/ trip</span>')}${row('One-to-one walk', '30 minutes, added to a daycare day', '£12')}${row('Late pickup', 'Until 7pm, booked the day before', '£6')}${row('Same-day groom for daycare dogs', 'Off any groom on a daycare day', '£5 off')}</div>
</div>
<div class="pack"><div class="pk-top"><span class="chip">Best value</span><span class="pk-save">Save £20</span></div><h3>Pack of ten full days</h3><div class="pk-price"><span class="big">£260</span><span class="per">£26 a day for small<br>and medium dogs</span></div><ul class="pk-list"><li>£320 for large dogs</li><li>Use within three months</li><li>Any weekday, no fixed days</li><li>First pick of school holiday places</li></ul><a class="btn" data-book="pack" role="button" tabindex="0">Buy a pack<span class="go">${I.arrow}</span></a></div>
</div></section>
<section class="sec">
${secHead('Good to know', 'Before you book.')}
<div class="notes3"><div class="note" data-rv><h3>Cancelling</h3><p>Cancel daycare by 6pm the day before at no charge. For grooming, please give 24 hours&#8217; notice. Boarding is free to cancel up to 7 days before.</p></div><div class="note" data-rv><h3>Late pickup</h3><p>Until 7pm for £6 if you book it the day before, or £15 if not. We can&#8217;t keep dogs after 7pm.</p></div><div class="note" data-rv><h3>Vaccinations</h3><p>Dogs need up-to-date vaccinations, including kennel cough, and flea treatment. Puppies are welcome from 16 weeks.</p></div></div>
</section>`;

/* ---------- About ---------- */
const STD = [[I.aid, 'Pet first aid trained', 'Every carer, refreshed every year.'], [I.shield, 'Fully insured', 'For daycare, grooming and boarding.'], [I.group, '1 carer for every 6 dogs', 'All day, including walks.'], [I.camera, 'A photo every lunchtime', 'Sent to you by email.'], [I.check, 'Vaccinations checked', 'For every dog, before day one.']];
const about = `${phead('About us', 'A small daycare, <span class="accent">run properly.</span>', 'We keep groups small and the team the same, so your dog settles quickly and you always know who&#8217;s looking after them.')}
<section class="sec"><div class="story" data-rv><div class="ph" role="img" aria-label="People walking their dogs in a park"></div><div class="tx"><span class="chip">Our story</span><h2 class="h2" style="margin-top:16px">Started by a dog owner who wanted better.</h2><p class="lead" style="margin-top:16px">Emma opened Thistle &amp; Co. in Cotham after years of collecting her own dog from busy daycares where nobody could tell her how the day had gone.</p><p class="lead">So we do it differently: small groups matched by size and energy, a proper rest after lunch, and a real update at pickup.</p></div></div></section>
<section class="sec">
${secHead('Our standards', 'What you can count on, every visit.')}
<div class="standards">${STD.map(([i, b, p]) => `<div class="std" data-rv><i>${i}</i><b>${b}</b><p>${p}</p></div>`).join('')}</div>
</section>
<section class="sec">
${secHead('Meet the team', 'The same faces at the door.')}
<div class="team"><div class="mate" data-rv><span class="mono" style="background:var(--mist)">E</span><div><b>Emma</b><small>Founder, runs daycare</small><p>Matches every dog to the right group and does most drop-offs.</p></div></div><div class="mate" data-rv><span class="mono" style="background:var(--peach)">P</span><div><b>Priya</b><small>Head groomer</small><p>Calm, unhurried grooms, with breaks for dogs who need them.</p></div></div><div class="mate" data-rv><span class="mono" style="background:var(--sky)">T</span><div><b>Tom</b><small>Boarding lead</small><p>Stays overnight with the boarders and sends the daily updates.</p></div></div></div>
</section>
<section class="sec"><div class="stats" data-rv><div><b>12</b><span>dogs at most per group</span></div><div><b>1:6</b><span>carers to dogs, all day</span></div><div><b>2</b><span>group walks every day</span></div><div><b>30</b><span>days, then chats are deleted</span></div></div></section>`;

/* ---------- Reviews ---------- */
const reviews = `${phead('Reviews', 'What owners say about us.', 'From first trial days to week-long stays. Here is how dogs and their owners get on with us.')}
<section class="sec" style="margin-top:40px">
<div class="filters" role="group" aria-label="Show reviews for"><button type="button" class="on" data-filter="all">All</button><button type="button" data-filter="daycare">Daycare</button><button type="button" data-filter="grooming">Grooming</button><button type="button" data-filter="boarding">Boarding</button><button type="button" data-filter="trial">Trial day</button></div>
<div class="reviews">${REVIEWS.map(review).join('')}</div>
${rvNote}
</section>`;

/* ---------- Contact ---------- */
const MAP = '<svg viewBox="0 0 700 380" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Map of Cotham, near Durdham Downs"><rect width="700" height="380" fill="#E4EADF"/><path d="M0 250 C 180 220 260 300 420 260 S 640 200 700 220 L700 380 L0 380Z" fill="#D3E2C8"/><g stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round"><path d="M-10 120 L 720 170"/><path d="M220 -10 L 300 400"/><path d="M480 -10 L 430 400"/></g><g stroke="#fff" stroke-width="6" fill="none"><path d="M-10 60 L 720 90"/><path d="M100 -10 L 160 400"/><path d="M600 -10 L 590 400"/><path d="M0 330 L 700 300"/></g><text x="150" y="300" font-family="Plus Jakarta Sans" font-size="15" fill="#5E7A55">Durdham Downs</text><circle cx="372" cy="150" r="34" fill="#2F4A35" opacity=".12"/><path d="M372 160s16-14 16-27a16 16 0 0 0-32 0c0 13 16 27 16 27z" fill="#2F4A35"/><circle cx="372" cy="133" r="6" fill="#B7E07A"/></svg>';
const qs = ['Is there parking?', 'Do you take puppies?', 'What should I pack for boarding?', 'Can you give my dog medication?', 'Do you take nervous dogs?'];
const contact = `${phead('Contact', 'Come and say hello.', 'Ten minutes from the Downs, with free parking for drop-off and pickup right outside the door.')}
<section class="sec" style="margin-top:40px"><div class="find" data-rv><div class="map">${MAP}</div>
<div class="info"><span class="chip mist">Opening hours</span><h2 class="h3">Cotham, Bristol</h2><p class="u-open now"><span class="live"></span><span id="open-now">Mon to Fri, 7.30 to 6.30</span></p><p class="addr">Free parking for drop-off and pickup.</p><div class="hours"><div><span>Monday to Friday</span><b>7.30am to 6.30pm</b></div><div><span>Saturday</span><b>Grooming, 9am to 3pm</b></div><div><span>Sunday</span><b>Closed</b></div></div><a class="btn primary" href="https://www.google.com/maps/search/Cotham,+Bristol" target="_blank" rel="noopener">Get directions<span class="go">${I.arrow}</span></a></div></div></section>
<section class="sec"><div class="askbox" data-rv><div class="tx"><span class="chip mist">Questions</span><h2 class="h2">Ask our assistant, any time.</h2><p class="lead">It answers straight away from our own information. If it can&#8217;t, it passes your question to the team, who reply by email.</p></div>
<div class="qchips">${qs.map(q => `<button type="button" data-ask="${q}">${q}</button>`).join('')}<button type="button" class="all" data-open-chat>Ask your own question</button></div></div></section>`;

/* ---------- Privacy ---------- */
const privacy = `<article class="doc">
 <span class="chip mist">Privacy</span>
 <h1 class="h1">How we use your information</h1>
 <p class="lead">We only collect what we need to answer your questions and look after your booking requests. Here is exactly what that is.</p>
 <p class="small" style="margin-top:8px">Last updated 4 December 2026</p>
 <h2>What we collect</h2>
 <ul><li><b>Chat messages.</b> What you type into our assistant and its replies.</li><li><b>Contact details you give us.</b> Your name and email when you ask to talk to a person or send a booking request.</li><li><b>Your dog&#8217;s details.</b> Name and size, when you send a booking request.</li><li><b>A short-lived spam check.</b> A scrambled version of your network address, used only to stop the assistant being flooded. It can&#8217;t be turned back into your address.</li></ul>
 <p>We don&#8217;t use advertising trackers, and we don&#8217;t sell or share your information for marketing.</p>
 <h2>How the assistant works</h2>
 <p>The assistant is an automated system, not a person. It answers from our own price list and policies, and when it doesn&#8217;t know something it offers to pass your question to the team.</p>
 <p>It runs on Cloudflare, which hosts this website. Your messages are only used to answer you and to help us add missing answers. Please don&#8217;t share health details, payment details or anything else sensitive in the chat.</p>
 <h2>How long we keep it</h2>
 <div class="tbl"><table><tr><th>What</th><th>How long</th></tr><tr><td>Chat messages</td><td>Deleted automatically after 30 days</td></tr><tr><td>Contact and booking requests</td><td>Up to 12 months, then deleted</td></tr><tr><td>Spam check</td><td>Cleared every day</td></tr></table></div>
 <h2>Who can see it</h2>
 <p>When you send a request, it reaches us by email. Cloudflare stores this website&#8217;s data on our behalf, and our email provider delivers the messages.</p>
 <h2>Your choices</h2>
 <p>You can ask to see what we hold about you, correct it or delete it at any time. Email the address below and we&#8217;ll reply within a few days.</p>
 <p class="note">This website is run by Peace Ejiga, who receives and handles any details you send. Questions about your data: peaceomachunyiejiga@gmail.com</p>
</article>`;

/* ---------- Page not found ---------- */
const notFound = `<section class="phead nf"><span class="chip">Page not found</span><h1 class="h1">We can&#8217;t find that page.</h1><p class="lead">It may have moved. Try one of these instead.</p><nav class="subnav"><a href="/">Home</a><a href="/services">Services</a><a href="/prices">Prices</a><a href="/contact">Contact</a></nav></section>`;

/* ---------- Write ---------- */
const files = {
  'index.html': doc('/', 'Thistle &amp; Co. | Dog daycare, grooming and boarding in Bristol', 'Dog daycare, boarding and grooming in Cotham, Bristol. Small groups, two walks a day and a quiet afternoon rest.', home, 'home'),
  'services.html': doc('/services', 'Services | Thistle &amp; Co.', 'Daycare, grooming, boarding and a free trial day at Thistle & Co. in Cotham, Bristol.', services),
  'prices.html': doc('/prices', 'Prices | Thistle &amp; Co.', 'Daycare from £28, grooming from £38 and boarding from £45 a night. All prices include VAT.', prices),
  'about.html': doc('/about', 'About us | Thistle &amp; Co.', 'A small dog daycare in Cotham, Bristol, run by Emma, Priya and Tom.', about),
  'reviews.html': doc('/reviews', 'Reviews | Thistle &amp; Co.', 'What owners say about Thistle & Co. daycare, grooming and boarding.', reviews),
  'privacy.html': doc('/privacy', 'Privacy | Thistle &amp; Co.', 'How Thistle & Co. uses your information.', privacy),
  '404.html': doc('/404', 'Page not found | Thistle &amp; Co.', 'Page not found.', notFound),
  'contact.html': doc('/contact', 'Contact | Thistle &amp; Co.', 'Find Thistle & Co. in Cotham, Bristol. Opening hours, parking and questions.', contact),
};
for (const [name, html] of Object.entries(files)) writeFileSync(new URL(name, OUT), html);
console.log('built', Object.keys(files).join(', '));
