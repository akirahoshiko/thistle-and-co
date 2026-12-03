(function () {
  'use strict';
  var KEY = 'thistle-admin-key';
  var key = ''; try { key = sessionStorage.getItem(KEY) || ''; } catch (e) {}
  var main = document.getElementById('main');
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var ago = function (s) {
    if (!s) return '';
    var d = (Date.now() - Date.parse(s.replace(' ', 'T') + 'Z')) / 1000;
    if (d < 60) return 'just now'; if (d < 3600) return Math.round(d / 60) + ' min ago'; if (d < 86400) return Math.round(d / 3600) + ' hr ago';
    var n = Math.round(d / 86400); return n === 1 ? 'yesterday' : n + ' days ago';
  };
  var today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  var days = 7;

  function api(path, opts) {
    opts = opts || {};
    var h = { 'content-type': 'application/json' }; if (key) h['x-admin-token'] = key;
    return fetch(path, { method: opts.method || 'GET', headers: h, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'same-origin' })
      .then(function (r) { return r.json().then(function (j) { if (r.status === 401) { showGate(); throw new Error('signin'); } if (!r.ok) throw new Error(j.error || 'Something went wrong.'); return j; }); });
  }
  function showGate() { document.getElementById('app').hidden = true; document.getElementById('gate').hidden = false; document.getElementById('key').focus(); }
  document.getElementById('keyform').addEventListener('submit', function (e) {
    e.preventDefault(); key = document.getElementById('key').value.trim();
    api('/api/me').then(function () { try { sessionStorage.setItem(KEY, key); } catch (x) {} start(); })
      .catch(function () { var m = document.getElementById('keymsg'); m.hidden = false; m.textContent = 'That key did not work. Check PRIVATE-secrets.txt and try again.'; });
  });

  function counts() {
    api('/api/overview?days=' + days).then(function (o) {
      var a = document.getElementById('n-leads'), b = document.getElementById('n-un');
      a.hidden = !o.newLeads; a.textContent = o.newLeads + ' new'; b.hidden = !o.unanswered; b.textContent = o.unanswered;
    }).catch(function () {});
  }
  function title(h, p, right) { return '<div class="top"><div><h1>' + h + '</h1><p>' + p + '</p></div>' + (right || '') + '</div>'; }
  function loading() { main.innerHTML = '<div class="card"><p class="empty">Loading...</p></div>'; }
  function fail(e) { if (e.message !== 'signin') main.innerHTML = '<div class="card"><p class="msg err">' + esc(e.message) + '</p></div>'; }

  /* ---------- Overview ---------- */
  function overview() {
    loading();
    api('/api/overview?days=' + days).then(function (o) {
      var total = o.answered + o.forwarded, rate = total ? Math.round(o.answered / total * 100) + '%' : 'No chats yet';
      var max = Math.max.apply(null, [1].concat(o.topics.map(function (t) { return t.n; })));
      var icon = { lead: ['&#8599;', 'var(--sage, #DCE8D6)'], unanswered: ['?', 'var(--peach)'], answered: ['&#10003;', 'var(--sky)'], faq: ['&#9998;', 'var(--sand)'] };
      var att = o.attention.unanswered.map(function (u) {
        return '<div class="q" style="background:var(--peach)"><div class="k">Unanswered<span>' + (u.times_asked > 1 ? 'asked ' + u.times_asked + ' times' : 'asked once') + '</span></div><p>&ldquo;' + esc(u.question) + '&rdquo;</p><small>Last asked ' + ago(u.last_asked) + '</small><a class="btn sm" href="#unanswered">Add an answer</a></div>';
      }).concat(o.attention.leads.map(function (l) {
        return '<div class="q" style="background:var(--mist)"><div class="k">' + (l.kind === 'booking' ? 'Booking request' : 'Question') + '<span>not contacted</span></div><p>' + esc(l.name) + ': ' + esc(l.summary) + '</p><small>' + ago(l.created_at) + '</small><a class="btn sm" href="#leads">Open leads</a></div>';
      })).slice(0, 3);
      main.innerHTML = title('Overview', today) +
        '<section class="banner"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap"><div><h2>Hello</h2><p>Here is how the assistant did over the last ' + days + ' days.</p></div>' +
        '<div class="seg">' + [7, 30].map(function (d) { return '<button data-days="' + d + '" class="' + (d === days ? 'on' : '') + '">' + d + ' days</button>'; }).join('') + '</div></div>' +
        '<div class="stats"><div class="stat"><small>Conversations</small><b>' + o.conversations + '</b><em>' + o.today + ' today</em></div>' +
        '<div class="stat"><small>Answered without help</small><b>' + rate + '</b><em>' + o.answered + ' of ' + total + ' replies</em></div>' +
        '<div class="stat"><small>Leads and requests</small><b>' + o.leads + '</b><em>' + o.newLeads + ' not contacted yet</em></div>' +
        '<div class="stat"><small>Unanswered questions</small><b>' + o.unanswered + '</b><em>' + (o.unanswered ? 'waiting for you' : 'all caught up') + '</em></div></div></section>' +
        '<div class="grid"><section class="card"><div class="ch"><div><h2>What people ask about</h2><p>Questions by topic, last ' + days + ' days</p></div></div>' +
        (o.topics.length ? o.topics.map(function (t) { return '<div class="bar"><span>' + esc(t.topic) + '</span><div class="tr"><div class="t" style="width:' + Math.max(4, t.n / max * 100) + '%"></div></div><b>' + t.n + '</b></div>'; }).join('') : '<p class="empty">No answered questions yet. Topics appear here as visitors use the chat.</p>') +
        '</section><section class="card"><div class="ch"><div><h2>Recent activity</h2><p>Newest first</p></div></div>' +
        (o.activity.length ? o.activity.map(function (a) { var i = icon[a.kind] || ['&middot;', '#eee']; return '<div class="act"><span class="d" style="background:' + i[1] + '">' + i[0] + '</span><div>' + esc(a.text) + '<small>' + esc(a.detail || '') + ' &middot; ' + ago(a.at) + '</small></div></div>'; }).join('') : '<p class="empty">Nothing yet.</p>') +
        '</section></div>' +
        '<div class="grid"><section class="card"><div class="ch"><div><h2>Needs your attention</h2><p>Answer once and the assistant will know next time</p></div></div>' +
        (att.length ? '<div class="need">' + att.join('') + '</div>' : '<p class="empty">Nothing waiting. New leads and unanswered questions will show here.</p>') +
        '</section><section class="card"><div class="ch"><div><h2>Quick actions</h2></div></div><div class="quick">' +
        '<a class="qa" href="#knowledge"><span style="background:var(--mist)">+</span>Add an answer<small>New FAQ entry</small></a>' +
        '<a class="qa" href="#knowledge"><span style="background:var(--sand)">&pound;</span>Edit prices<small>Change any answer</small></a>' +
        '<a class="qa" href="#try"><span style="background:var(--sky)">&#9654;</span>Try the assistant<small>Ask it like a visitor</small></a>' +
        '<a class="qa" href="#leads"><span style="background:var(--peach)">&#8599;</span>Leads<small>Requests and questions</small></a></div></section></div>';
    }).catch(fail);
  }

  /* ---------- Conversations ---------- */
  function conversations() {
    loading();
    api('/api/conversations').then(function (r) {
      main.innerHTML = title('Conversations', 'Every chat from the last 30 days. Older chats are deleted automatically.') + '<section class="card"><div class="rows">' +
        (r.conversations.length ? r.conversations.map(function (c) {
          return '<div class="row" data-conv="' + esc(c.id) + '"><div class="txt"><b>&ldquo;' + esc(c.first || '(no messages)') + '&rdquo;</b><div class="meta">' + c.questions + (c.questions === 1 ? ' question' : ' questions') + ' &middot; ' + (c.forwarded ? c.forwarded + ' passed to the team' : 'all answered') + (c.leads ? ' &middot; left contact details' : '') + ' &middot; ' + ago(c.last_at) + '</div><div class="slot"></div></div><button class="btn sm ghost" data-open="' + esc(c.id) + '">Read</button></div>';
        }).join('') : '<p class="empty">No conversations yet. They appear here as soon as someone uses the chat.</p>') + '</div></section>';
    }).catch(fail);
  }
  function openConv(id, btn) {
    var row = main.querySelector('[data-conv="' + id + '"] .slot');
    if (row.innerHTML) { row.innerHTML = ''; btn.textContent = 'Read'; return; }
    api('/api/conversations/' + encodeURIComponent(id)).then(function (r) {
      btn.textContent = 'Hide';
      row.innerHTML = '<div class="thread">' + r.messages.map(function (m) {
        return m.role === 'visitor' ? '<div class="me-b">' + esc(m.content) + '</div>' : '<div class="bot-b">' + esc(m.content) + '<small>' + (m.answered ? 'Answered from: ' + esc(m.topics || 'FAQ') : 'Passed to the team') + '</small></div>';
      }).join('') + '</div>';
    }).catch(fail);
  }

  /* ---------- Leads ---------- */
  function leads() {
    loading();
    api('/api/leads').then(function (r) {
      main.innerHTML = title('Leads', 'Booking requests and questions passed to the team. Each one was also emailed to you.') + '<section class="card"><div class="rows">' +
        (r.leads.length ? r.leads.map(function (l) {
          return '<div class="row"><div class="txt"><span class="pill ' + l.kind + '">' + (l.kind === 'booking' ? 'Booking request' : 'Question') + '</span> <span class="pill ' + l.status + '">' + l.status + '</span><div style="margin-top:6px"><b>' + esc(l.name) + '</b> &middot; <a href="mailto:' + esc(l.email) + '">' + esc(l.email) + '</a></div><div class="meta">' + esc(l.summary) + ' &middot; ' + ago(l.created_at) + '</div></div>' +
            '<select data-lead="' + l.id + '" aria-label="Status">' + ['new', 'contacted', 'closed'].map(function (s) { return '<option' + (s === l.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>';
        }).join('') : '<p class="empty">No leads yet. Booking requests and questions for the team will appear here.</p>') + '</div></section>';
    }).catch(fail);
  }

  /* ---------- Unanswered ---------- */
  var TOPICS = ['Prices', 'Opening times', 'Trial days', 'Booking', 'Boarding', 'Daycare', 'Grooming', 'Puppies', 'Requirements', 'Extras', 'Find us'];
  function topicSelect(val) { return '<select name="topic">' + TOPICS.map(function (t) { return '<option' + (t === val ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>'; }
  function unanswered() {
    loading();
    api('/api/unanswered').then(function (r) {
      main.innerHTML = title('Unanswered questions', 'Questions the assistant passed to the team. Add an answer and it will handle them next time.') + '<section class="card"><div class="rows">' +
        (r.unanswered.length ? r.unanswered.map(function (u) {
          return '<div class="row" data-un="' + u.id + '"><div class="txt"><b>&ldquo;' + esc(u.question) + '&rdquo;</b><div class="meta">Asked ' + u.times_asked + (u.times_asked === 1 ? ' time' : ' times') + ' &middot; last ' + ago(u.last_asked) + '</div>' +
            '<form class="form" data-answer="' + u.id + '" hidden><label>Topic' + topicSelect('Daycare') + '</label><label>Question, as visitors would ask it<input name="question" value="' + esc(u.question) + '"></label><label>Answer<textarea name="answer" placeholder="Write the answer the assistant should give. Include prices and times exactly."></textarea></label><div class="acts"><button class="btn" type="submit">Save and teach the assistant</button><button class="btn ghost" type="button" data-cancel>Cancel</button></div><p class="msg" hidden></p></form></div>' +
            '<div class="toolbar"><button class="btn sm" data-add="' + u.id + '">Add an answer</button><button class="btn sm ghost" data-dismiss="' + u.id + '">Dismiss</button></div></div>';
        }).join('') : '<p class="empty">Nothing waiting. The assistant has answered everything it was asked.</p>') + '</div></section>';
    }).catch(fail);
  }

  /* ---------- Knowledge ---------- */
  var faqCache = [];
  function knowledge() {
    loading();
    api('/api/faq').then(function (r) {
      faqCache = r.faq;
      main.innerHTML = title('Knowledge', r.faq.length + ' answers. The assistant only answers from these. Changes take effect within a few minutes.', '<button class="btn" data-new>+ Add an answer</button>') +
        '<section class="card"><div class="toolbar"><input class="search" id="find" placeholder="Search answers, e.g. boarding or £34" aria-label="Search answers"></div><div id="newslot"></div><div id="faqlist"></div></section>';
      drawFaq('');
    }).catch(fail);
  }
  function drawFaq(q) {
    q = q.toLowerCase(); var last = '', h = '';
    faqCache.filter(function (f) { return !q || (f.question + ' ' + f.answer + ' ' + f.topic).toLowerCase().indexOf(q) >= 0; }).forEach(function (f) {
      if (f.topic !== last) { h += '<div class="topic">' + esc(f.topic) + '</div>'; last = f.topic; }
      h += '<div class="row" data-faq="' + f.id + '"><div class="txt"><b>' + esc(f.question) + '</b><div class="meta" style="font-size:14px;color:var(--body)">' + esc(f.answer) + '</div><div class="slot"></div></div><div class="toolbar"><button class="btn sm ghost" data-edit="' + f.id + '">Edit</button></div></div>';
    });
    document.getElementById('faqlist').innerHTML = h || '<p class="empty">No answers match that search.</p>';
  }
  function faqForm(f) {
    return '<form class="form" data-faqform="' + (f ? f.id : 'new') + '"><label>Topic' + topicSelect(f ? f.topic : 'Prices') + '</label><label>Question<input name="question" value="' + esc(f ? f.question : '') + '" required></label><label>Answer<textarea name="answer" required>' + esc(f ? f.answer : '') + '</textarea></label>' +
      '<div class="acts"><button class="btn" type="submit">' + (f ? 'Save changes' : 'Add answer') + '</button><button class="btn ghost" type="button" data-cancel>Cancel</button>' + (f ? '<button class="btn red" type="button" data-del="' + f.id + '">Remove</button>' : '') + '</div><p class="msg" hidden></p></form>';
  }

  /* ---------- Try ---------- */
  function tryIt() {
    main.innerHTML = title('Try the assistant', 'Ask it anything a visitor might. Nothing you ask here is saved.') +
      '<section class="card"><form class="form" id="tryform" style="margin-top:0"><label>Question<input id="tryq" placeholder="e.g. How much is boarding for a large dog?" maxlength="500" required></label><div class="acts"><button class="btn" type="submit">Ask</button></div></form><div class="thread" id="tryout" hidden></div></section>';
    document.getElementById('tryq').focus();
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-days],[data-open],[data-add],[data-dismiss],[data-cancel],[data-new],[data-edit],[data-del]'); if (!t) return;
    if (t.dataset.days) { days = Number(t.dataset.days); overview(); return; }
    if (t.dataset.open) return openConv(t.dataset.open, t);
    if (t.dataset.add) { var f = main.querySelector('[data-answer="' + t.dataset.add + '"]'); f.hidden = false; t.parentNode.hidden = true; f.querySelector('textarea').focus(); return; }
    if (t.dataset.dismiss) { t.disabled = true; api('/api/unanswered/' + t.dataset.dismiss + '/dismiss', { method: 'POST' }).then(function () { unanswered(); counts(); }).catch(fail); return; }
    if (t.hasAttribute('data-cancel')) { var fm = t.closest('form'); if (fm.dataset.answer) { fm.hidden = true; fm.closest('.row').querySelector('.toolbar').hidden = false; } else if (fm.dataset.faqform === 'new') fm.remove(); else drawFaq(document.getElementById('find').value); return; }
    if (t.hasAttribute('data-new')) { var slot = document.getElementById('newslot'); slot.innerHTML = '<div class="card" style="margin-top:12px;background:#FAFBF8">' + faqForm(null) + '</div>'; slot.querySelector('input').focus(); return; }
    if (t.dataset.edit) { var item = faqCache.filter(function (x) { return String(x.id) === t.dataset.edit; })[0]; main.querySelector('[data-faq="' + item.id + '"] .slot').innerHTML = faqForm(item); return; }
    if (t.dataset.del) { if (t.dataset.sure !== '1') { t.dataset.sure = '1'; t.textContent = 'Tap again to remove'; return; } api('/api/faq/' + t.dataset.del, { method: 'DELETE' }).then(knowledge).catch(fail); }
  });
  document.addEventListener('change', function (e) {
    var s = e.target.closest('[data-lead]'); if (!s) return;
    s.disabled = true; api('/api/leads/' + s.dataset.lead, { method: 'POST', body: { status: s.value } }).then(function () { leads(); counts(); }).catch(fail);
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'find') drawFaq(e.target.value); });
  document.addEventListener('submit', function (e) {
    var f = e.target;
    var say = function (text, ok) { var m = f.querySelector('.msg'); m.hidden = false; m.className = 'msg ' + (ok ? 'ok' : 'err'); m.textContent = text; };
    if (f.dataset.answer) {
      e.preventDefault(); var b = f.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Saving...';
      api('/api/unanswered/' + f.dataset.answer + '/answer', { method: 'POST', body: { topic: f.topic.value, question: f.question.value, answer: f.answer.value } })
        .then(function () { say('Saved. The assistant will use this answer within a few minutes.', true); setTimeout(function () { unanswered(); counts(); }, 900); })
        .catch(function (x) { b.disabled = false; b.textContent = 'Save and teach the assistant'; say(x.message); });
    } else if (f.dataset.faqform) {
      e.preventDefault(); var isNew = f.dataset.faqform === 'new'; var bb = f.querySelector('[type=submit]'); bb.disabled = true; bb.textContent = 'Saving...';
      api(isNew ? '/api/faq' : '/api/faq/' + f.dataset.faqform, { method: isNew ? 'POST' : 'PUT', body: { topic: f.topic.value, question: f.question.value, answer: f.answer.value } })
        .then(function () { say('Saved. The assistant will use this within a few minutes.', true); setTimeout(knowledge, 900); })
        .catch(function (x) { bb.disabled = false; bb.textContent = isNew ? 'Add answer' : 'Save changes'; say(x.message); });
    } else if (f.id === 'tryform') {
      e.preventDefault(); var q = document.getElementById('tryq').value.trim(); if (!q) return; var out = document.getElementById('tryout');
      out.hidden = false; out.innerHTML += '<div class="me-b">' + esc(q) + '</div><div class="bot-b" data-pending>Thinking...</div>';
      document.getElementById('tryq').value = '';
      api('/api/try', { method: 'POST', body: { message: q } }).then(function (r) {
        var p = out.querySelector('[data-pending]'); p.removeAttribute('data-pending');
        p.innerHTML = esc(r.text) + '<small>' + (r.kind === 'answer' ? 'Answered from: ' + esc((r.sources || []).join(', ')) : 'Would be passed to the team (' + esc(r.reason || 'no answer') + ')') + '</small>';
      }).catch(function (x) { var p = out.querySelector('[data-pending]'); if (p) { p.removeAttribute('data-pending'); p.textContent = x.message; } });
    }
  });

  var VIEWS = { overview: overview, conversations: conversations, leads: leads, unanswered: unanswered, knowledge: knowledge, try: tryIt };
  function route() {
    var v = (location.hash || '#overview').slice(1); if (!VIEWS[v]) v = 'overview';
    document.querySelectorAll('#nav a').forEach(function (a) { a.classList.toggle('on', a.dataset.v === v); a.setAttribute('aria-current', a.dataset.v === v ? 'page' : 'false'); });
    VIEWS[v]();
  }
  function start() {
    api('/api/me').then(function (m) {
      document.getElementById('gate').hidden = true; document.getElementById('app').hidden = false;
      document.getElementById('me').innerHTML = 'Signed in<small>' + esc(m.user) + '</small>';
      route(); counts();
    }).catch(function () {});
  }
  window.addEventListener('hashchange', route);
  start();
})();
