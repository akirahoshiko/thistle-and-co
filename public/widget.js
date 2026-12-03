/*! Website assistant widget. Add to any page:
 *  <script src="https://thistle-and-co.peaceomachunyiejiga.workers.dev/widget.js" data-business="thistle" defer></script>
 *  Optional: data-launcher="desktop" hides the floating button on phones (when the site has its own button).
 *  Page API: window.SiteAssistant.open(), .close(), .setLauncherHidden(true|false)
 */
(function () {
  'use strict';
  if (window.SiteAssistant) return;
  var script = document.currentScript || document.querySelector('script[src*="widget.js"][data-business]');
  if (!script) return;
  var BUSINESS = script.getAttribute('data-business');
  var BASE = new URL(script.src, location.href).origin;
  var LAUNCHER = script.getAttribute('data-launcher') || 'always';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var S = { open: false, cfg: null, thread: [], conv: null, view: 'home', busy: false, launcherHidden: false };
  var KEY = 'sa:' + BUSINESS;
  try { var saved = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (saved) { S.thread = saved.thread || []; S.conv = saved.conv || null; } } catch (e) {}
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify({ thread: S.thread.slice(-30), conv: S.conv })); } catch (e) {} }

  var ic = function (p, w) { return '<svg aria-hidden="true" width="' + (w || 16) + '" height="' + (w || 16) + '" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>'; };
  var IC = {
    chat: ic('<path d="M4 4.5h12v8.5H9l-4 3.5v-3.5H4z"/>', 20),
    x: ic('<path d="M5 5l10 10M15 5 5 15"/>'),
    send: ic('<path d="M10 16V4M5 9l5-5 5 5"/>'),
    back: ic('<path d="M12 5l-5 5 5 5"/>'),
    person: ic('<circle cx="10" cy="6.5" r="3"/><path d="M4 17c.8-3.2 3.1-5 6-5s5.2 1.8 6 5"/>'),
    q: ic('<circle cx="10" cy="10" r="7"/><path d="M8 8a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.2v.5M10 14.2v.1"/>'),
    tick: ic('<path d="M5 10.5l3.2 3L15 7"/>', 26)
  };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function abs(u) { try { return new URL(u, BASE).href; } catch (e) { return ''; } }

  var CSS = [
    ':host{all:initial;--a:#2F4A35;--a-text:#fff;--bg:#fff;--soft:#F3F5F1;--line:#E4E9E1;--ink:#17211A;--muted:#5E6A60;--err:#B4472E;--bub:color-mix(in srgb,var(--a) 8%,#fff);--shadow:0 24px 60px -24px rgba(23,33,26,.35),0 0 0 1px rgba(23,33,26,.08);font-family:inherit;color:var(--ink);font-size:14.5px;line-height:1.5}',
    '@media (prefers-color-scheme:dark){:host{--bg:#1B211D;--soft:#262E28;--bub:#262E28;--line:#344037;--ink:#ECF0EA;--muted:#A9B4AA;--err:#F08F72;--shadow:0 24px 60px -24px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.08)}}',
    '*{box-sizing:border-box;margin:0;padding:0;font:inherit;color:inherit}',
    'button{cursor:pointer;background:none;border:0}',
    ':focus-visible{outline:2px solid var(--a);outline-offset:2px}',
    '.launch{position:fixed;right:max(24px,env(safe-area-inset-right));bottom:max(24px,env(safe-area-inset-bottom));z-index:2147483000;display:flex;align-items:center;gap:10px;height:52px;padding:0 18px 0 6px;border-radius:999px;background:var(--a);color:var(--a-text);font-weight:500;box-shadow:0 18px 36px -16px rgba(23,33,26,.6);transition:opacity .2s ease,transform .2s ease}',
    '.launch.hidden{opacity:0;pointer-events:none;transform:translateY(8px)}',
    '.av{width:40px;height:40px;border-radius:50%;background:var(--soft) center/cover no-repeat;flex:none;position:relative;border:2px solid var(--a-text)}',
    '.av.dot::after{content:"";position:absolute;right:-1px;bottom:-1px;width:10px;height:10px;border-radius:50%;background:#7CC452;border:2px solid var(--bg)}',
    '.panel{position:fixed;right:max(24px,env(safe-area-inset-right));bottom:max(24px,env(safe-area-inset-bottom));z-index:2147483001;width:380px;max-height:min(640px,calc(100vh - 48px));display:none;flex-direction:column;background:var(--bg);border-radius:20px;box-shadow:var(--shadow);overflow:hidden}',
    '.panel.open{display:flex;animation:in .32s cubic-bezier(.2,.9,.3,1.15);transform-origin:bottom right}',
    '.panel.tall{height:min(600px,calc(100vh - 48px))}',
    '@keyframes in{from{opacity:0;transform:translateY(14px) scale(.97)}}.chips{display:flex;flex-wrap:wrap;gap:8px}.chip{height:34px;padding:0 13px;border-radius:999px;border:1px solid var(--line);background:var(--bg);color:var(--a);font:inherit;font-size:13px;font-weight:500;cursor:pointer;transition:background .2s,border-color .2s}.chip:hover{background:var(--soft);border-color:var(--soft)}.trained{display:inline-flex;align-items:center;gap:6px;margin-top:10px;font-size:12px;color:var(--muted)}.trained i{width:6px;height:6px;border-radius:50%;background:#5FA845}',
    '.head{display:flex;align-items:center;gap:10px;padding:12px 12px 12px 16px;border-bottom:1px solid var(--line)}',
    '.head .av{width:32px;height:32px;border:0}',
    '.id{display:flex;flex-direction:column;line-height:1.25;min-width:0}.id b{font-weight:500}.id small{font-size:12px;color:var(--muted)}',
    '.icon{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;color:var(--muted);flex:none}.icon:hover{background:var(--soft)}',
    '.sp{margin-left:auto}',
    '.body{flex:1;min-height:0;overflow-y:auto;padding:18px 14px 10px;display:flex;flex-direction:column;gap:12px}',
    '.hello h2{font-size:19px;font-weight:400;letter-spacing:-.015em;line-height:1.3}.hello p{font-size:14px;color:var(--muted);margin-top:4px}',
    '.list{border:1px solid var(--line);border-radius:14px;overflow:hidden}',
    '.row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:11px 14px;font-size:14px}',
    '.row+.row{border-top:1px solid var(--line)}.row:hover{background:var(--soft)}',
    '.row span.t{flex:1;min-width:0}.row small{display:block;font-size:12.5px;color:var(--muted);margin-top:1px}',
    '.ri{width:28px;height:28px;border-radius:8px;background:var(--soft);color:var(--a);display:grid;place-items:center;flex:none}',
    '.chev{color:var(--muted);font-size:20px;line-height:1}',
    '.person{border:1px solid var(--line);border-radius:14px}',
    '.thread{justify-content:flex-start}.thread>:first-child{margin-top:auto}',
    '.when{align-self:center;font-size:11.5px;color:var(--muted)}',
    '.me{align-self:flex-end;max-width:82%;background:var(--a);color:var(--a-text);padding:9px 13px;border-radius:16px 16px 4px 16px;white-space:pre-wrap;word-wrap:break-word}',
    '.bot{display:flex;gap:8px;align-items:flex-end}.bot .av{width:24px;height:24px;border:0}',
    '.bub{max-width:86%;background:var(--bub,var(--soft));padding:10px 13px;border-radius:16px 16px 16px 4px;white-space:pre-wrap;word-wrap:break-word}',
    '.src{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}.src span{font-size:11px;padding:2px 8px;border-radius:999px;border:1px solid var(--line);background:var(--bg);color:var(--muted)}',
    '.typing{display:inline-flex;gap:4px;padding:13px 15px}.typing i{width:6px;height:6px;border-radius:50%;background:var(--muted);opacity:.4;animation:b 1s infinite}.typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}',
    '@keyframes b{50%{opacity:1;transform:translateY(-2px)}}',
    '.form{display:flex;flex-direction:column;gap:8px;margin-left:32px;padding:12px;border:1px solid var(--line);border-radius:14px;background:var(--bg)}',
    '.form.full{margin-left:0;border:0;padding:0}',
    'label.f{display:block;border:1px solid var(--line);border-radius:12px;padding:7px 12px;background:var(--bg)}',
    'label.f small{display:block;font-size:12px;color:var(--muted)}label.f em{font-style:normal;color:var(--err);margin-left:6px}',
    'label.f input,label.f textarea{display:block;width:100%;border:0;outline:0;background:transparent;font-size:15px;color:var(--ink)}',
    'label.f textarea{resize:vertical;min-height:64px}',
    '.go{height:44px;border-radius:12px;background:var(--a);color:var(--a-text);font-weight:500;display:flex;align-items:center;justify-content:center;gap:8px}',
    '.go[disabled]{opacity:.6;cursor:default}',
    '.note{font-size:11.5px;color:var(--muted)}',
    '.err{font-size:13px;color:var(--err)}',
    '.okay{text-align:center;padding:24px 8px 8px}.okay .tk{width:52px;height:52px;border-radius:50%;background:var(--soft);color:var(--a);display:grid;place-items:center;margin:0 auto 14px}.okay h2{font-size:19px;font-weight:400}.okay p{color:var(--muted);margin-top:6px}',
    '.input{display:flex;align-items:center;gap:8px;margin:8px 12px 0;border:1px solid var(--line);border-radius:12px;padding:5px 5px 5px 14px;background:var(--bg)}',
    '.input:focus-within{border-color:var(--a)}',
    '.input input{flex:1;min-width:0;border:0;outline:0;background:transparent;height:34px;font-size:15px;color:var(--ink)}',
    '.input button{width:34px;height:34px;border-radius:9px;background:var(--a);color:var(--a-text);display:grid;place-items:center}',
    '.legal{font-size:11.5px;color:var(--muted);text-align:center;padding:8px 16px 12px}.legal a{text-decoration:underline}',
    '.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}',
    '@media (max-width:640px){.panel{left:0;right:0;bottom:0;width:auto;max-height:88vh;border-radius:20px 20px 0 0;padding-bottom:env(safe-area-inset-bottom)}.panel.tall{height:88vh}.launch{right:16px;bottom:16px}.input input,label.f input,label.f textarea{font-size:16px}' + (LAUNCHER === 'desktop' ? '.launch{display:none}' : '') + '}',
    '@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}'
  ].join('\n');

  var host = document.createElement('div');
  host.setAttribute('data-site-assistant', '');
  var root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<style>' + CSS + '</style><button class="launch" type="button" aria-haspopup="dialog" aria-expanded="false"></button><section class="panel" role="dialog" aria-modal="false"></section><div class="sr" aria-live="polite"></div>';
  var launch = root.querySelector('.launch'), panel = root.querySelector('.panel'), live = root.querySelector('.sr');
  document.body.appendChild(host);

  function cfg(k, d) { return S.cfg && S.cfg[k] != null ? S.cfg[k] : d; }
  function avatar(cls) { var u = cfg('avatar'); return '<span class="av ' + (cls || '') + '"' + (u ? ' style="background-image:url(\'' + esc(abs(u)) + '\')"' : '') + '></span>'; }
  function applyCfg() {
    var a = cfg('accent'); if (a) host.style.setProperty('--a', a);
    var at = cfg('accentText'); if (at) host.style.setProperty('--a-text', at);
    launch.innerHTML = avatar('dot') + '<span>' + esc(cfg('launcherLabel', 'Ask us')) + '</span>';
    panel.setAttribute('aria-label', cfg('name', 'Assistant') + ' assistant');
  }

  function head(back) {
    return '<div class="head">' + (back ? '<button class="icon" type="button" data-a="home" aria-label="Back">' + IC.back + '</button>' : '') + avatar('dot') +
      '<div class="id"><b>' + esc(cfg('name', '')) + '</b><small>Automated assistant</small></div><button class="icon sp" type="button" data-a="close" aria-label="Close">' + IC.x + '</button></div>';
  }
  function inputBar() {
    return '<form class="input" data-f="ask"><label class="sr" for="sa-q">Ask a question</label><input id="sa-q" autocomplete="off" maxlength="500" placeholder="' + esc(cfg('placeholder', 'Ask a question...')) + '"><button type="submit" aria-label="Send">' + IC.send + '</button></form>' +
      '<p class="legal">Answers come from ' + esc(cfg('name', 'our')) + '\'s own information. ' + (cfg('privacyUrl') ? '<a href="' + esc(abs(cfg('privacyUrl'))) + '" target="_top">Privacy</a>' : '') + '</p>';
  }
  function replyForm(full, err, vals) {
    vals = vals || {};
    return '<form class="form' + (full ? ' full' : '') + '" data-f="' + (full ? 'handoff' : 'inline') + '" novalidate>' +
      (full ? '<label class="f"><small>Your question' + (err && err.q ? '<em>Add your question</em>' : '') + '</small><textarea name="q" maxlength="1000">' + esc(vals.q || '') + '</textarea></label>' : '') +
      '<label class="f"><small>Your name</small><input name="name" autocomplete="name" maxlength="80" value="' + esc(vals.name || '') + '"></label>' +
      '<label class="f"><small>Email' + (err && err.email ? '<em>Enter a valid email</em>' : '') + '</small><input name="email" type="email" autocomplete="email" maxlength="120" value="' + esc(vals.email || '') + '"></label>' +
      (err && err.msg ? '<p class="err">' + esc(err.msg) + '</p>' : '') +
      '<button class="go" type="submit"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'Sending...' : 'Send to the team') + '</button><p class="note">Only used to reply to you. Chats are deleted after 30 days.</p></form>';
  }

  function render() {
    applyCfg();
    panel.classList.toggle('tall', S.view === 'chat');
    var h = '';
    if (S.view === 'home') {
      var sug = cfg('suggestions', []);
      h = head(false) + '<div class="body"><div class="hello"><h2>' + esc(cfg('greeting', 'Hi, how can we help?')) + '</h2><p>' + esc(cfg('intro', '')) + '</p><span class="trained"><i></i>Instant answers, or a person by email</span></div>' +
        (sug.length ? '<div class="chips">' + sug.map(function (q) { return '<button class="chip" type="button" data-q="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div>' : '') +
        '<button class="row person" type="button" data-a="person"><span class="ri">' + IC.person + '</span><span class="t">Talk to a person<small>By email, usually the same day</small></span><span class="chev">&rsaquo;</span></button>' +
        (S.thread.length ? '<button class="row person" type="button" data-a="chat"><span class="ri">' + IC.chat + '</span><span class="t">Back to your conversation</span><span class="chev">&rsaquo;</span></button>' : '') +
        '</div>' + inputBar();
    } else if (S.view === 'chat') {
      h = head(true) + '<div class="body thread" aria-label="Conversation"><span class="when">Today</span>' + S.thread.map(function (m, i) {
        if (m.role === 'me') return '<div class="me">' + esc(m.text) + '</div>';
        if (m.typing) return '<div class="bot">' + avatar() + '<div class="bub typing" aria-label="Typing"><i></i><i></i><i></i></div></div>';
        var out = '<div class="bot">' + avatar() + '<div class="bub">' + esc(m.shown != null ? m.shown : m.text) + (m.sources && m.sources.length && m.shown == null ? '<div class="src">' + m.sources.map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>' : '') + '</div></div>';
        if (m.form && m.shown == null && i === S.thread.length - 1) out += replyForm(false, m.err, m.vals);
        return out;
      }).join('') + '</div>' + inputBar();
    } else if (S.view === 'person') {
      h = head(true) + '<div class="body"><div class="hello"><h2>Talk to a person</h2><p>The team will reply by email, usually the same day.</p></div>' + replyForm(true, S.personErr, S.personVals) + '</div>';
    } else if (S.view === 'sent') {
      h = head(true) + '<div class="body"><div class="okay"><div class="tk">' + IC.tick + '</div><h2>Sent to the team</h2><p>' + esc(S.sentText) + '</p></div><button class="go" type="button" data-a="home">Back</button></div>';
    }
    var hadFocus = root.activeElement && root.activeElement.id === 'sa-q';
    panel.innerHTML = h;
    var body = panel.querySelector('.thread'); if (body) body.scrollTop = body.scrollHeight;
    if (hadFocus) { var q = root.getElementById('sa-q'); if (q) q.focus(); }
  }

  function api(path, data) {
    return fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); });
  }

  function reveal(m) {
    if (reduce) { m.shown = null; render(); return; }
    var words = m.text.split(' '), i = 0; m.shown = '';
    (function step() {
      i += 2; m.shown = words.slice(0, i).join(' ');
      if (i >= words.length) m.shown = null;
      render(); if (m.shown != null) setTimeout(step, 35);
    })();
  }

  function ask(text) {
    text = String(text || '').trim();
    if (!text || S.busy) return;
    S.view = 'chat'; S.busy = true;
    S.thread.push({ role: 'me', text: text });
    var typing = { role: 'bot', typing: true }; S.thread.push(typing);
    render();
    api('/api/chat', { business: BUSINESS, conversationId: S.conv, message: text, page: location.pathname })
      .then(function (r) {
        var j = r.j || {};
        S.thread.splice(S.thread.indexOf(typing), 1);
        if (j.conversationId) S.conv = j.conversationId;
        var m = { role: 'bot', text: j.text || j.error || 'Sorry, something went wrong. Please try again.', sources: j.sources || [], form: !!j.form, q: text };
        S.thread.push(m); live.textContent = m.text;
        S.busy = false; save(); reveal(m);
      })
      .catch(function () {
        S.thread.splice(S.thread.indexOf(typing), 1);
        S.thread.push({ role: 'bot', text: 'I could not connect just now. Please check your connection and try again.' });
        S.busy = false; render();
      });
  }

  function sendLead(name, email, question, onError) {
    S.busy = true; render();
    api('/api/handoff', { business: BUSINESS, conversationId: S.conv, name: name, email: email, question: question }).then(function (r) {
      S.busy = false;
      if (!r.ok) return onError(r.j && r.j.error || 'That did not send. Please try again.');
      var first = name ? name.split(' ')[0] : '';
      return true && (S.lastSent = (first ? 'Thanks, ' + first + '. ' : '') + cfg('teamName', 'The team') + ' will reply to ' + email + ' by email, usually the same day.');
    }).then(function (text) {
      if (typeof text !== 'string') return;
      if (S.view === 'chat') {
        var last = S.thread[S.thread.length - 1]; if (last) last.form = false;
        S.thread.push({ role: 'bot', text: 'Sent. ' + text + ' Anything else I can help with?' });
        save(); render();
      } else { S.sentText = text; S.view = 'sent'; S.personVals = {}; render(); }
      live.textContent = 'Sent to the team.';
    }).catch(function () { S.busy = false; onError('That did not send. Please check your connection and try again.'); });
  }

  function onSubmit(e) {
    var f = e.target; if (!f.getAttribute) return;
    var kind = f.getAttribute('data-f'); if (!kind) return;
    e.preventDefault();
    if (kind === 'ask') { var q = root.getElementById('sa-q'); var v = q.value; q.value = ''; ask(v); return; }
    var name = (f.elements.name.value || '').trim(), email = (f.elements.email.value || '').trim();
    var okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    if (kind === 'inline') {
      var m = S.thread[S.thread.length - 1];
      m.vals = { name: name, email: email };
      if (!okEmail) { m.err = { email: 1 }; render(); return; }
      m.err = null;
      sendLead(name, email, m.q, function (msg) { m.err = { msg: msg }; render(); });
    } else {
      var question = (f.elements.q.value || '').trim();
      S.personVals = { name: name, email: email, q: question };
      if (!okEmail || !question) { S.personErr = { email: !okEmail, q: !question }; render(); return; }
      S.personErr = null;
      sendLead(name, email, question, function (msg) { S.personErr = { msg: msg }; render(); });
    }
  }

  function onClick(e) {
    var t = e.target.closest && e.target.closest('[data-q],[data-a]'); if (!t) return;
    if (t.hasAttribute('data-q')) return ask(t.getAttribute('data-q'));
    var a = t.getAttribute('data-a');
    if (a === 'close') return api_close();
    if (a === 'home') { S.view = 'home'; return render(); }
    if (a === 'chat') { S.view = 'chat'; return render(); }
    if (a === 'person') { S.view = 'person'; S.personErr = null; render(); var ta = panel.querySelector('textarea'); if (ta) ta.focus(); }
  }

  function api_open() {
    if (S.open) return;
    S.open = true; panel.classList.add('open'); launch.classList.add('hidden'); launch.setAttribute('aria-expanded', 'true');
    if (S.view === 'sent') S.view = 'home';
    render();
    var q = root.getElementById('sa-q'); if (q && window.innerWidth > 640) q.focus();
  }
  function api_close() {
    S.open = false; panel.classList.remove('open'); launch.setAttribute('aria-expanded', 'false');
    launch.classList.toggle('hidden', S.launcherHidden); if (!S.launcherHidden) launch.focus();
  }

  launch.addEventListener('click', api_open);
  panel.addEventListener('click', onClick);
  panel.addEventListener('submit', onSubmit);
  root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.open) api_close(); });

  window.SiteAssistant = {
    open: api_open,
    close: api_close,
    ask: function (q) { api_open(); ask(q); },
    setLauncherHidden: function (v) { S.launcherHidden = !!v; if (!S.open) launch.classList.toggle('hidden', S.launcherHidden); }
  };

  applyCfg();
  fetch(BASE + '/api/widget-config?business=' + encodeURIComponent(BUSINESS)).then(function (r) { return r.json(); }).then(function (c) {
    if (c && !c.error) { S.cfg = c; render(); }
  }).catch(function () {});
  render();
})();
