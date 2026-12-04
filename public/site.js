document.documentElement.classList.add('js');
(function () {
  // Site-only behaviour. The chat itself is the widget loaded at the end of the page.
  function openAssistant() { if (window.SiteAssistant) window.SiteAssistant.open(); }
  function act(e) {
    var t = e.target.closest('[data-open-chat],.dock .fab,#burger,.seg span');
    if (!t) return;
    if (t.matches('[data-open-chat],.dock .fab')) { e.preventDefault(); openAssistant(); return; }
    if (t.id === 'burger') {
      var m = document.querySelector('.mobmenu');
      if (m) m.remove(); else { m = document.createElement('nav'); m.className = 'mobmenu'; m.innerHTML = [['/', 'Home'], ['/services', 'Services'], ['/prices', 'Prices'], ['/about', 'About'], ['/reviews', 'Reviews'], ['/contact', 'Contact']].map(function (p) { return '<a href="' + p[0] + '"' + (location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/') === p[0] ? ' aria-current="page"' : '') + '>' + p[1] + '</a>'; }).join(''); m.onclick = function () { m.remove(); }; document.body.appendChild(m); }
      return;
    }
    if (t.matches('.seg span') && t.closest('.ptop')) {
      t.parentNode.querySelectorAll('span').forEach(function (s) { s.classList.remove('on'); s.setAttribute('aria-selected', 'false'); });
      t.classList.add('on'); t.setAttribute('aria-selected', 'true');
      var k = t.getAttribute('data-tab');
      document.querySelectorAll('[data-list]').forEach(function (l) { l.hidden = l.getAttribute('data-list') !== k; });
    }
  }
  document.addEventListener('click', act);
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role=button],[role=tab]')) { e.preventDefault(); act(e); }
  });
})();
;
(function () {
  // Upcoming days, counted from tomorrow in UK time, so the panel never offers a date that has passed.
  var NOW = new Date(new Date().toLocaleString('en-US', { timeZone: 'Europe/London' }));
  function dayFrom(i) { return new Date(Date.UTC(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + i)); }
  function upcoming(n, ok) {
    var out = [], i = 1;
    while (out.length < n && i < 60) { var d = dayFrom(i++); if (ok(d.getUTCDay())) out.push([d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }), d.getUTCDate() + ' ' + d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })]); }
    return out;
  }
  var DAYS = {
    trial: upcoming(4, function (w) { return w === 2 || w === 3 || w === 5; }), // Tue, Wed, Fri
    daycare: upcoming(8, function (w) { return w > 0 && w < 6; }),             // Mon to Fri
    groom: upcoming(8, function (w) { return w > 0; })                          // Mon to Sat
  };
  DAYS.daycare[1].push(1); DAYS.groom[6].push(1); // one day already full, as a real diary would have
  var nextTrial = document.getElementById('next-trial');
  if (nextTrial) nextTrial.textContent = DAYS.trial[0][0] + ' ' + DAYS.trial[0][1] + ', 9am';
  // The same dates on the trial tile and the "Coming up" card.
  var trialList = DAYS.trial.slice(0, 3).map(function (d) { return d[0] + ' ' + d[1].split(' ')[0]; }).join(', ') + ' ' + DAYS.trial[2][1].split(' ')[1];
  ['trial-row', 'trial-days'].forEach(function (id) { var el = document.getElementById(id); if (el) el.textContent = trialList; });
  var OPTS = {
    daycare: [['full', 'Full day', '7.30am to 6.30pm'], ['am', 'Half day, morning', '7.30am to 12.30pm'], ['pm', 'Half day, afternoon', '1.30pm to 6.30pm'], ['pack', 'Pack of ten full days', 'First day on the date you pick']],
    groom: [['bath', 'Bath and brush', 'About an hour'], ['full', 'Full groom', 'Bath, brush, trim, nails and ears']]
  };
  var TIMES = [['9am'], ['11am', 1], ['1.30pm'], ['3pm']];
  // Boarding: weekday check-ins and check-outs from tomorrow, up to 21 nights.
  var BOARD = (function () { var out = [], d = dayFrom(1); while (out.length < 20) { var w = d.getUTCDay(); if (w > 0 && w < 6) out.push({ iso: d.toISOString().slice(0, 10), wd: d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }), day: d.getUTCDate(), mon: d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }) }); d = new Date(d.getTime() + 864e5); } return out; })();
  function nights() { return st.inDay && st.outDay ? Math.round((Date.parse(st.outDay) - Date.parse(st.inDay)) / 864e5) : 0; }
  function nice(iso) { var b = BOARD.filter(function (x) { return x.iso === iso; })[0]; return b ? b.wd + ' ' + b.day + ' ' + b.mon : ''; }
  var st = {};
  var modal, shade;
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function price() {
    var big = st.size === 'large';
    if (st.type === 'trial') return 'Free';
    if (st.type === 'board') { var n = nights(); return n ? '£' + n * (big ? 55 : 45) : (big ? '£55' : '£45') + '<span style="font-size:14px;color:var(--muted)"> / night</span>'; }
    if (st.type === 'daycare') return { full: big ? '£34' : '£28', am: '£18', pm: '£18', pack: big ? '£320' : '£260' }[st.opt];
    return { bath: big ? '£48' : '£38', full: big ? '£60' : '£45' }[st.opt];
  }
  function label() {
    if (st.type === 'trial') return 'Free trial day';
    if (st.type === 'board') { var n = nights(); return 'Boarding' + (n ? ', ' + n + (n === 1 ? ' night' : ' nights') : ''); }
    var o = OPTS[st.type].filter(function (x) { return x[0] === st.opt; })[0];
    return (st.type === 'groom' ? 'Groom: ' : '') + o[1];
  }
  function when() {
    if (st.type === 'board') return st.inDay ? 'In ' + nice(st.inDay) + (st.outDay ? ', out ' + nice(st.outDay) : ', pick a check-out day') : 'Pick check-in and check-out days';
    if (!st.day) return 'Pick a day';
    var t = st.type === 'trial' ? '9am to 1.30pm' : st.type === 'groom' ? (st.time || 'pick a time') : OPTS.daycare.filter(function (x) { return x[0] === st.opt; })[0][2];
    return st.day + ', ' + t;
  }
  function seg() {
    var t = [['trial', 'Free trial day'], ['daycare', 'Daycare'], ['board', 'Boarding'], ['groom', 'Grooming']];
    return '<div class="seg bk-seg" role="tablist">' + t.map(function (x) { return '<span role="tab" tabindex="0" data-bk-type="' + x[0] + '" class="' + (st.type === x[0] ? 'on' : '') + '" aria-selected="' + (st.type === x[0]) + '">' + x[1] + '</span>'; }).join('') + '</div>';
  }
  function render(errors) {
    errors = errors || {};
    var h = '<div class="bk-head"><div><span class="chip leaf">Book a visit</span><h3>' + (st.type === 'trial' ? 'Start with a free trial day' : st.type === 'daycare' ? 'Book daycare' : st.type === 'board' ? 'Book a boarding stay' : 'Book a groom') + '</h3></div><span class="c-btn" data-bk-close role="button" tabindex="0" aria-label="Close">&times;</span></div><div class="bk-body">' + seg();
    if (st.type === 'board') {
      var chip = function (b, attr, sel, disabled) { return '<div class="bk-day' + (disabled ? ' full' : '') + (sel ? ' on' : '') + '" ' + (disabled ? 'aria-disabled="true"' : attr + '="' + b.iso + '" role="button" tabindex="0"') + '><small>' + b.wd + '</small><b>' + b.day + '</b><small>' + b.mon + '</small></div>'; };
      h += '<p class="bk-note">£45 a night for small and medium dogs, £55 for large, including daycare on the days in between. A carer stays overnight, with up to 6 dogs boarding at a time. New dogs have a free trial day first.</p>';
      h += '<div class="bk-lab">Check-in, 4 to 6.30pm' + (errors.inDay ? ' <em>Please pick a day</em>' : '') + '</div><div class="bk-days">' + BOARD.slice(0, 8).map(function (b) { return chip(b, 'data-bk-in', st.inDay === b.iso, false); }).join('') + '</div>';
      if (st.inDay) h += '<div class="bk-lab">Check-out, 7.30 to 10am' + (errors.outDay ? ' <em>Please pick a day</em>' : '') + '</div><div class="bk-days">' + BOARD.filter(function (b) { return b.iso > st.inDay && (Date.parse(b.iso) - Date.parse(st.inDay)) / 864e5 <= 21; }).slice(0, 8).map(function (b) { return chip(b, 'data-bk-out', st.outDay === b.iso, false); }).join('') + '</div>';
    }
    if (st.type === 'trial') h += '<p class="bk-note">A half day, 9am to 1.30pm, so your dog can meet the team and the group. Every new dog starts here.</p>';
    if (st.type === 'daycare') h += '<p class="bk-note">New to Thistle &amp; Co.? <a data-bk-type="trial" role="button" tabindex="0">Book a free trial day first</a>.</p>';
    if (OPTS[st.type]) h += '<div class="bk-lab">Choose an option</div><div class="bk-opts">' + OPTS[st.type].map(function (o) { return '<div class="bk-opt ' + (st.opt === o[0] ? 'on' : '') + '" data-bk-opt="' + o[0] + '" role="button" tabindex="0"><b>' + o[1] + '</b><small>' + o[2] + '</small></div>'; }).join('') + '</div>';
    if (st.type !== 'board') h += '<div class="bk-lab">Choose a day' + (errors.day ? ' <em>Please pick a day</em>' : '') + '</div><div class="bk-days">' + DAYS[st.type].map(function (d) { var v = d[0] + ' ' + d[1]; return '<div class="bk-day ' + (d[2] ? 'full' : '') + (st.day === v ? ' on' : '') + '" ' + (d[2] ? 'aria-disabled="true"' : 'data-bk-day="' + v + '" role="button" tabindex="0"') + '><small>' + d[0] + '</small><b>' + d[1].split(' ')[0] + '</b><small>' + (d[2] ? 'Full' : d[1].split(' ')[1]) + '</small></div>'; }).join('') + '</div>';
    if (st.type === 'groom') h += '<div class="bk-lab">Choose a time' + (errors.time ? ' <em>Please pick a time</em>' : '') + '</div><div class="bk-times">' + TIMES.map(function (t) { return '<span class="bk-time ' + (t[1] ? 'full' : '') + (st.time === t[0] ? ' on' : '') + '" ' + (t[1] ? 'aria-disabled="true"' : 'data-bk-time="' + t[0] + '" role="button" tabindex="0"') + '>' + t[0] + (t[1] ? ' · full' : '') + '</span>'; }).join('') + '</div>';
    h += '<div class="bk-lab">Your dog</div><div class="bk-opts two"><div class="bk-opt ' + (st.size === 'small' ? 'on' : '') + '" data-bk-size="small" role="button" tabindex="0"><b>Small or medium</b><small>Up to 25kg</small></div><div class="bk-opt ' + (st.size === 'large' ? 'on' : '') + '" data-bk-size="large" role="button" tabindex="0"><b>Large</b><small>Over 25kg</small></div></div>';
    h += '<div class="bk-fields"><label class="fld" for="bk-dog"><small>Dog\'s name' + (errors.dog ? ' <em>Required</em>' : '') + '</small><input id="bk-dog" value="' + esc(st.dog || '') + '" placeholder="Biscuit"></label><label class="fld" for="bk-name"><small>Your name' + (errors.name ? ' <em>Required</em>' : '') + '</small><input id="bk-name" value="' + esc(st.name || '') + '" placeholder="Jo Smith"></label><label class="fld" for="bk-email"><small>Email' + (errors.email ? ' <em>Enter a valid email</em>' : '') + '</small><input id="bk-email" type="email" value="' + esc(st.email || '') + '" placeholder="you@example.com"></label></div>';
    h += '</div><div class="bk-foot"><div class="bk-sum"><b>' + esc(label()) + '</b><span>' + esc(when()) + '</span></div><div class="bk-price">' + price() + '</div><a class="cta-full" data-bk-send role="button" tabindex="0">Request booking<span class="go">&#8599;</span></a></div>';
    modal.innerHTML = h;
  }
  function keep() { ['dog', 'name', 'email'].forEach(function (k) { var el = document.getElementById('bk-' + k); if (el) st[k] = el.value.trim(); }); }
  function open(type) {
    if (!modal) { shade = document.createElement('div'); shade.className = 'bk-shade'; modal = document.createElement('div'); modal.className = 'bk'; modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-label', 'Book a visit'); document.body.appendChild(shade); document.body.appendChild(modal); shade.addEventListener('click', close); }
    var pack = type === 'pack';
    st = { type: pack ? 'daycare' : (type || 'trial'), opt: pack ? 'pack' : (type === 'groom' ? 'full' : 'full'), size: 'small', day: '', time: '', dog: st.dog, name: st.name, email: st.email };
    render(); shade.classList.add('open'); modal.classList.add('open'); document.documentElement.style.overflow = 'hidden';
    var x = modal.querySelector('[data-bk-close]'); if (x) x.focus();
  }
  function close() { if (!modal) return; modal.classList.remove('open'); shade.classList.remove('open'); document.documentElement.style.overflow = ''; }
  function send() {
    keep(); var e = {};
    if (st.type === 'board') { if (!st.inDay) e.inDay = 1; else if (!st.outDay) e.outDay = 1; } else if (!st.day) e.day = 1;
    if (st.type === 'groom' && !st.time) e.time = 1; if (!st.dog) e.dog = 1; if (!st.name) e.name = 1;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(st.email || '')) e.email = 1;
    if (Object.keys(e).length) { render(e); var first = modal.querySelector('em'); if (first) first.scrollIntoView({ block: 'center' }); return; }
    var btn = modal.querySelector('[data-bk-send]'); if (btn) { btn.textContent = 'Sending...'; btn.style.pointerEvents = 'none'; }
    fetch('/api/booking', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ business: 'thistle', service: label(), when: when(), size: st.size === 'large' ? 'Large dog' : 'Small or medium dog', dog: st.dog, name: st.name, email: st.email, price: price().replace(/<[^>]+>/g, '') }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (r) {
        if (!r.ok) { render(); var f = modal.querySelector('.bk-foot'); if (f) f.insertAdjacentHTML('afterbegin', '<p class="bk-err" style="grid-column:1/-1;color:#B4472E;font-size:14px">' + esc(r.j.error || 'That did not send. Please try again.') + '</p>'); return; }
    modal.innerHTML = '<div class="bk-head"><div></div><span class="c-btn" data-bk-close role="button" tabindex="0" aria-label="Close">&times;</span></div><div class="bk-done"><div class="tick"><svg width="28" height="28" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 10.5l3.2 3L15 7"/></svg></div><h3>Request sent</h3><p>Thanks, ' + esc(st.name.split(' ')[0]) + '. We\'ll confirm ' + esc(st.dog) + '\'s booking by email at ' + esc(st.email) + ', usually within a few hours.</p><div class="sum"><span class="lab">Your request</span><p>' + esc(label()) + '<br>' + esc(when()) + '<br>' + (st.size === 'large' ? 'Large dog' : 'Small or medium dog') + ' · ' + price() + '</p></div><a class="cta-full" data-bk-close role="button" tabindex="0">Back to the site<span class="go">&#8599;</span></a></div>';
      })
      .catch(function () { render(); var f = modal.querySelector('.bk-foot'); if (f) f.insertAdjacentHTML('afterbegin', '<p class="bk-err" style="grid-column:1/-1;color:#B4472E;font-size:14px">That did not send. Please check your connection and try again.</p>'); });
  }
  var INFO = {
    privacy: ['Privacy', 'We only collect what we need to book your dog in and reply to you: your name, email and your dog\'s details. Chats with our assistant are deleted after 30 days. Our assistant runs on Cloudflare and only uses your messages to answer you, so please don\'t share health or payment details in the chat. <a href="/privacy" style="text-decoration:underline">Read the full privacy notice</a>.'],
    policies: ['Policies', 'Every new dog starts with a free trial day. Dogs need up-to-date vaccinations, including kennel cough, and flea treatment. Cancel by 6pm the day before at no charge. Late pickup until 7pm is £6 if booked by the day before, or £15 if not booked. Boarding can be cancelled free up to 7 days before; after that the first night is charged.']
  };
  function info(k) {
    open('trial');
    modal.innerHTML = '<div class="bk-head"><div><span class="chip leaf">Thistle &amp; Co.</span><h3>' + INFO[k][0] + '</h3></div><span class="c-btn" data-bk-close role="button" tabindex="0" aria-label="Close">&times;</span></div><div class="bk-body"><p class="bk-note" style="font-size:15px;line-height:1.65">' + INFO[k][1] + '</p></div>';
  }
  function act(e) {
    var t = e.target.closest('[data-book],[data-info],[data-bk-close],[data-bk-type],[data-bk-opt],[data-bk-day],[data-bk-in],[data-bk-out],[data-bk-time],[data-bk-size],[data-bk-send]');
    if (!t) return;
    if (t.hasAttribute('data-book')) { e.preventDefault(); open(t.getAttribute('data-book') || 'trial'); return; }
    if (t.hasAttribute('data-info')) { e.preventDefault(); info(t.getAttribute('data-info')); return; }
    if (t.hasAttribute('data-bk-close')) { close(); return; }
    keep();
    if (t.hasAttribute('data-bk-type')) { var ty = t.getAttribute('data-bk-type'); st.type = ty; st.opt = 'full'; st.day = ''; st.time = ''; st.inDay = ''; st.outDay = ''; render(); return; }
    if (t.hasAttribute('data-bk-opt')) { st.opt = t.getAttribute('data-bk-opt'); render(); return; }
    if (t.hasAttribute('data-bk-day')) { st.day = t.getAttribute('data-bk-day'); render(); return; }
    if (t.hasAttribute('data-bk-in')) { st.inDay = t.getAttribute('data-bk-in'); if (st.outDay && st.outDay <= st.inDay) st.outDay = ''; render(); return; }
    if (t.hasAttribute('data-bk-out')) { st.outDay = t.getAttribute('data-bk-out'); render(); return; }
    if (t.hasAttribute('data-bk-time')) { st.time = t.getAttribute('data-bk-time'); render(); return; }
    if (t.hasAttribute('data-bk-size')) { st.size = t.getAttribute('data-bk-size'); render(); return; }
    if (t.hasAttribute('data-bk-send')) { send(); return; }
  }
  document.addEventListener('click', act);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') close();
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('.bk [role=button],.bk [role=tab],[data-book],[data-info]')) { e.preventDefault(); act(e); }
  });
  // Show the nav booking button only once the hero (which has its own) has scrolled away.
  var hero = document.querySelector('.hero');
  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { document.body.classList.toggle('past-hero', !en[0].isIntersecting); }, { rootMargin: '-80px 0px 0px 0px' }).observe(hero);
  } else document.body.classList.add('past-hero');
})();
;(function () {
  var a = document.querySelector('.assist');
  if (a && 'IntersectionObserver' in window) new IntersectionObserver(function (en) { document.body.classList.toggle('in-assist', en[0].isIntersecting); if (window.SiteAssistant) window.SiteAssistant.setLauncherHidden(en[0].isIntersecting); }, { threshold: 0.25 }).observe(a);
})();
;
/* Menu highlight follows the section on screen; clicking a link highlights it straight away. */(function(){var links=[].slice.call(document.querySelectorAll(".menu a[href^='#']"));if(!links.length)return;var hold=0,t;function set(id){links.forEach(function(a){var on=a.getAttribute("href")==="#"+id;a.classList.toggle("on",on);if(on)a.setAttribute("aria-current","location");else a.removeAttribute("aria-current")})}function spy(){if(hold)return;var line=innerHeight*0.35,best="top",bestTop=-1e9;links.forEach(function(a){var el=document.getElementById(a.getAttribute("href").slice(1));if(!el)return;var top=el.getBoundingClientRect().top;if(top<=line&&top>bestTop){bestTop=top;best=el.id}});if(innerHeight+scrollY>=document.documentElement.scrollHeight-4){var last=links[links.length-1].getAttribute("href").slice(1);best=last}set(best)}addEventListener("scroll",function(){if(hold){clearTimeout(t);t=setTimeout(function(){hold=0;spy()},150)}else spy()},{passive:true});document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href^='#']");if(!a)return;var id=a.getAttribute("href").slice(1);if(!document.getElementById(id))return;hold=1;set(id);clearTimeout(t);t=setTimeout(function(){hold=0;spy()},1200)});spy()})();

;
(function () {
  // Gentle motion: fade sections in, count the stats up, fill the day timeline as you scroll.
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var rv = [].slice.call(document.querySelectorAll('[data-rv]'));
  if (!('IntersectionObserver' in window) || reduce) { rv.forEach(function (el) { el.classList.add('in'); }); }
  else {
    var io = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -10% 0px' });
    rv.forEach(function (el) { io.observe(el); });
  }
  var stats = document.querySelector('.stats');
  if (stats && 'IntersectionObserver' in window && !reduce) {
    var nums = [].slice.call(stats.querySelectorAll('b')).filter(function (b) { return /^\d+(:\d+)?$/.test(b.textContent.trim()); });
    var finals = nums.map(function (b) { return b.textContent.trim(); });
    var so = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return; so.disconnect();
      var t0 = performance.now();
      (function tick(t) {
        var k = Math.min(1, (t - t0) / 1100), ease = 1 - Math.pow(1 - k, 3);
        nums.forEach(function (b, i) { b.textContent = finals[i].replace(/\d+$/, function (n) { return String(Math.round(+n * ease)); }); });
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    }, { threshold: .5 });
    so.observe(stats);
  }
  var day = document.querySelector('.day'), steps = day ? [].slice.call(day.querySelectorAll('.step')) : [];
  function fill() {
    if (!day || innerWidth <= 640) return;
    var r = day.getBoundingClientRect(), k = Math.max(0, Math.min(1, (innerHeight * 0.8 - r.top) / (innerHeight * 0.55)));
    day.style.setProperty('--fill', (k * 100).toFixed(1) + '%');
    steps.forEach(function (st, i) { st.classList.toggle('on', k >= i / Math.max(1, steps.length - 1) - 0.001); });
  }
  if (day && !reduce) { addEventListener('scroll', fill, { passive: true }); addEventListener('resize', fill); fill(); }
})();
;
(function () {
  // The assistant showcase: real answers from the same assistant as the chat button.
  var thread = document.getElementById('sc-thread'), form = document.getElementById('sc-form'), input = document.getElementById('sc-q');
  if (!thread || !form) { document.addEventListener('click', function (e) { var c = e.target.closest && e.target.closest('[data-ask]'); if (c && window.SiteAssistant) window.SiteAssistant.ask(c.getAttribute('data-ask')); }); return; }
  var conv = null, busy = false;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function add(cls, html) { var d = document.createElement('div'); d.className = cls; d.innerHTML = html; thread.appendChild(d); thread.scrollTop = thread.scrollHeight; return d; }
  function ask(text) {
    text = String(text || '').trim().slice(0, 500);
    if (!text || busy) return; busy = true;
    add('me', esc(text));
    var row = add('bot', '<div class="bub typing" aria-label="Typing"><i></i><i></i><i></i></div>');
    fetch('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ business: 'thistle', message: text, conversationId: conv, page: location.pathname }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        conv = j.conversationId || conv;
        var b = row.querySelector('.bub'); b.classList.remove('typing'); b.removeAttribute('aria-label');
        if (j.kind === 'answer') b.innerHTML = esc(j.text) + (j.sources && j.sources.length ? '<div class="src">' + j.sources.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>' : '');
        else {
          b.innerHTML = esc(j.text || j.error || 'Something went wrong. Please try again.') + (j.form ? '<br><button type="button" class="sc-hand">Leave your email</button>' : '');
          var h = b.querySelector('.sc-hand'); if (h) h.addEventListener('click', function () { if (window.SiteAssistant) window.SiteAssistant.ask(text); });
        }
      })
      .catch(function () { var b = row.querySelector('.bub'); b.classList.remove('typing'); b.textContent = 'Something went wrong. Please try again.'; })
      .then(function () { busy = false; thread.scrollTop = thread.scrollHeight; });
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); ask(input.value); input.value = ''; });
  document.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('[data-ask]'); if (!c) return;
    ask(c.getAttribute('data-ask'));
    
  });
})();

/* Header: "open now" line from London time, and a slimmer header once you scroll. */
(function () {
  var el = document.getElementById('open-now');
  if (el) {
    var p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    var m = (+p.hour) * 60 + (+p.minute), wk = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].indexOf(p.weekday) >= 0;
    if (wk && m >= 450 && m < 1110) el.textContent = 'Open now, until 6.30pm';
    else if (p.weekday === 'Sat' && m >= 540 && m < 900) el.textContent = 'Grooming open now, until 3pm';
    else { el.textContent = 'Closed now, opens ' + (wk && m < 450 ? 'today' : p.weekday === 'Fri' || p.weekday === 'Sat' || p.weekday === 'Sun' ? 'Monday' : 'tomorrow') + ' at 7.30am'; el.parentNode.classList.add('shut'); }
  }
  function onScroll() { document.body.classList.toggle('scrolled', scrollY > 40); }
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
})();

/* Reviews page: filter by service. */
(function () {
  var f = document.querySelector('.filters'); if (!f) return;
  f.addEventListener('click', function (e) {
    var b = e.target.closest('[data-filter]'); if (!b) return;
    var k = b.getAttribute('data-filter');
    f.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    document.querySelectorAll('.rv[data-kind]').forEach(function (r) { r.hidden = k !== 'all' && r.getAttribute('data-kind') !== k; r.classList.add('in'); });
  });
})();
