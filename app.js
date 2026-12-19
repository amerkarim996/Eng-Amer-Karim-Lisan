/* لسان — محرّك التطبيق */
(function () {
  'use strict';
  var C = window.LISAN_CONTENT;
  var KEY = 'lisan.v1';
  var MAX_HEARTS = 5;
  var HEART_MS = 8 * 60 * 1000;      // قلب كل ٨ دقايق
  var XP_PER_CORRECT = 2;
  var XP_LESSON_BONUS = 10;

  /* ---------- أدوات ---------- */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function yesterdayKey() { var d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function byId(id) { for (var i = 0; i < C.lessons.length; i++) if (C.lessons[i].id === id) return C.lessons[i]; return null; }

  /* ---------- الحالة ---------- */
  var DEFAULT = {
    xp: 0, hearts: MAX_HEARTS, heartsAt: Date.now(),
    streak: 0, lastDay: null,
    todayDate: dayKey(), todayXp: 0, goal: 20,
    done: {},            // lessonId -> {best, at}
    mistakes: {},        // key -> {en, ar, type, lessonId, count}
    stats: { answers: 0, correct: 0, lessons: 0, perfect: 0, minutes: 0 },
    days: {},            // dayKey -> xp
    sound: true, speech: true, seeded: false
  };

  var state = load();

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    var s = {};
    for (var k in DEFAULT) if (DEFAULT.hasOwnProperty(k)) s[k] = DEFAULT[k];
    if (raw) {
      try {
        var p = JSON.parse(raw);
        for (var k2 in s) if (p.hasOwnProperty(k2)) s[k2] = p[k2];
      } catch (e) {}
    }
    return s;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  /* يحسب القلوب اللي رجعت مع الوقت، ويحفظ لو اتغيّر حاجة */
  function refreshHearts() {
    var now = Date.now();
    if (state.hearts >= MAX_HEARTS) { state.hearts = MAX_HEARTS; state.heartsAt = now; return; }
    var elapsed = now - (state.heartsAt || now);
    if (elapsed < 0) { state.heartsAt = now; return; }
    var gained = Math.floor(elapsed / HEART_MS);
    if (gained > 0) {
      state.hearts = Math.min(MAX_HEARTS, state.hearts + gained);
      state.heartsAt = state.hearts >= MAX_HEARTS ? now : state.heartsAt + gained * HEART_MS;
      save();
    }
  }

  function msToNextHeart() {
    if (state.hearts >= MAX_HEARTS) return 0;
    var left = HEART_MS - (Date.now() - state.heartsAt);
    return Math.max(0, left);
  }

  function fmtDur(ms) {
    var total = Math.ceil(ms / 1000);
    var m = Math.floor(total / 60), s = total % 60;
    return m + ':' + pad(s);
  }

  function refreshDay() {
    var today = dayKey();
    if (state.todayDate !== today) { state.todayDate = today; state.todayXp = 0; save(); }
  }

  function currentStreak() {
    if (!state.lastDay) return 0;
    if (state.lastDay === dayKey() || state.lastDay === yesterdayKey()) return state.streak;
    return 0;
  }

  function addXp(n) {
    refreshDay();
    state.xp += n;
    state.todayXp += n;
    state.days[state.todayDate] = (state.days[state.todayDate] || 0) + n;
    save();
  }

  function noteDay() {
    var today = dayKey();
    if (state.lastDay === today) return;
    state.streak = (state.lastDay === yesterdayKey()) ? state.streak + 1 : 1;
    state.lastDay = today;
    save();
  }

  function lessonsDone() { return Object.keys(state.done).length; }
  function totalLessons() { return C.lessons.length; }
  function accuracy() {
    if (!state.stats.answers) return 0;
    return Math.round(state.stats.correct / state.stats.answers * 100);
  }
  function wordsLearned() {
    var seen = {}, n = 0;
    Object.keys(state.done).forEach(function (id) {
      var l = byId(id); if (!l) return;
      l.words.forEach(function (w) { if (!seen[w.en]) { seen[w.en] = 1; n++; } });
    });
    return n;
  }
  function mistakeList() {
    return Object.keys(state.mistakes).map(function (k) { return state.mistakes[k]; });
  }
  function lessonUnlocked(lesson) {
    var idx = C.lessons.indexOf(lesson);
    if (idx <= 0) return true;
    return !!state.done[C.lessons[idx - 1].id];
  }
  function nextLesson() {
    for (var i = 0; i < C.lessons.length; i++) {
      if (!state.done[C.lessons[i].id] && lessonUnlocked(C.lessons[i])) return C.lessons[i];
    }
    return C.lessons[C.lessons.length - 1];
  }
  window.LISAN_STATE = state;   // للاختبار والقراءة فقط

  /* ---------- الصوت ---------- */
  var actx = null;
  function ac() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
    if (actx && actx.state === 'suspended') { try { actx.resume(); } catch (e) {} }
    return actx;
  }
  function beep(freq, dur, when, type, gainVal) {
    var c = ac(); if (!c || !state.sound) return;
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.value = 0;
    var t = c.currentTime + (when || 0);
    g.gain.linearRampToValueAtTime(gainVal || 0.12, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  var SFX = {
    correct: function () { beep(660, 0.12, 0, 'triangle'); beep(880, 0.16, 0.09, 'triangle'); },
    wrong: function () { beep(200, 0.18, 0, 'sawtooth', 0.08); beep(150, 0.22, 0.1, 'sawtooth', 0.08); },
    tap: function () { beep(520, 0.05, 0, 'sine', 0.05); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { beep(f, 0.22, i * 0.11, 'triangle', 0.1); }); },
    heart: function () { beep(320, 0.25, 0, 'sine', 0.09); }
  };

  var voice = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return null;
    var vs = window.speechSynthesis.getVoices() || [];
    var en = vs.filter(function (v) { return /^en(-|_)?/i.test(v.lang); });
    var us = en.filter(function (v) { return /US/i.test(v.lang); });
    voice = us[0] || en[0] || null;
    return voice;
  }
  if ('speechSynthesis' in window) {
    pickVoice();
    window.speechSynthesis.onvoiceschanged = pickVoice;
  }
  function speak(text, rate) {
    if (!state.speech || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US'; u.rate = rate || 0.95; u.pitch = 1;
      if (!voice) pickVoice();
      if (voice) u.voice = voice;
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  /* ---------- توليد التمارين ---------- */
  var EN_STOP = { the: 1, a: 1, an: 1, is: 1, are: 1, am: 1, to: 1, of: 1, and: 1, in: 1, on: 1, at: 1, my: 1, your: 1, it: 1, i: 1, you: 1, he: 1, she: 1, we: 1, they: 1 };

  function unitPool(lesson) {
    var unit = null;
    C.units.forEach(function (u) { if (u.id === lesson.unitId) unit = u; });
    var words = [];
    if (unit) unit.lessons.forEach(function (l) { words = words.concat(l.words); });
    return words;
  }

  function distractors(pool, right, n, field) {
    var out = [], used = {};
    used[right[field]] = 1;
    var cands = shuffle(pool.filter(function (w) { return !used[w[field]] && w[field] !== right[field]; }));
    for (var i = 0; i < cands.length && out.length < n; i++) {
      if (out.some(function (o) { return o[field] === cands[i][field]; })) continue;
      out.push(cands[i]);
    }
    return out;
  }

  function exChooseWord(lesson, word, dir) {
    var pool = unitPool(lesson);
    var others = distractors(pool, word, 3, dir === 'ar2en' ? 'en' : 'ar');
    var opts = shuffle(others.concat([word]));
    return {
      type: 'choose', kind: 'word', dir: dir, word: word,
      prompt: dir === 'ar2en' ? word.ar : word.en,
      speak: dir === 'en2ar' ? word.en : null,
      title: dir === 'ar2en' ? 'اختار الترجمة الإنجليزية' : 'اختار معنى الكلمة',
      options: opts.map(function (w) { return { text: dir === 'ar2en' ? w.en : w.ar, correct: w[dir === 'ar2en' ? 'en' : 'ar'] === word[dir === 'ar2en' ? 'en' : 'ar'] }; }),
      answer: dir === 'ar2en' ? word.en : word.ar,
      item: word
    };
  }

  function exListen(lesson, word) {
    var pool = unitPool(lesson);
    var others = distractors(pool, word, 3, 'en');
    var opts = shuffle(others.concat([word]));
    return {
      type: 'listen', kind: 'word', word: word,
      prompt: word.en, speak: word.en,
      title: 'اسمع واختار الكلمة اللي سمعتها',
      options: opts.map(function (w) { return { text: w.en, correct: w.en === word.en }; }),
      answer: word.en, item: word
    };
  }

  function exMatch(lesson) {
    var ws = shuffle(lesson.words).slice(0, 4);
    if (ws.length < 3) ws = shuffle(lesson.words).slice(0, 3);
    return { type: 'match', title: 'وصّل كل كلمة بمعناها', pairs: ws, answer: ws.map(function (w) { return w.en + ' = ' + w.ar; }).join(' / ') };
  }

  function exGap(lesson, sent) {
    var pool = unitPool(lesson);
    var gap = sent.gap || (sent.en.split(' ').filter(function (w) { return !EN_STOP[w.toLowerCase().replace(/[^a-z']/g, '')]; })[0] || sent.en.split(' ')[0]);
    var clean = gap.replace(/[.,!?]/g, '');
    var shown = sent.en.replace(clean, '____');
    var cands = [];
    var poolWords = pool.map(function (w) { return w.en; }).filter(function (e) { return e.toLowerCase() !== clean.toLowerCase() && e.split(' ').length === 1; });
    shuffle(poolWords).slice(0, 3).forEach(function (w) { cands.push({ text: w, correct: false }); });
    cands.push({ text: clean, correct: true });
    return {
      type: 'gap', kind: 'word', sent: sent,
      prompt: shown, title: 'أكمل الفراغ', hint: sent.ar,
      options: shuffle(cands), answer: clean, item: { en: clean, ar: sent.ar }
    };
  }

  function exArrange(lesson, sent) {
    var words = sent.en.replace(/[.,!?]/g, '').split(/\s+/);
    return {
      type: 'arrange', kind: 'sentence', sent: sent,
      prompt: sent.ar, title: 'رتّب الكلمات تكوّن جملة إنجليزية',
      tokens: shuffle(words), answer: words.join(' '), item: { en: sent.en, ar: sent.ar }
    };
  }

  function exTranslate(lesson, sent) {
    var others = [];
    C.lessons.forEach(function (l) {
      l.sentences.forEach(function (s) { if (s.en !== sent.en) others.push(s); });
    });
    var opts = shuffle(others).slice(0, 3).concat([sent]);
    return {
      type: 'translate', kind: 'sentence', sent: sent,
      prompt: sent.ar, title: 'اختار الترجمة الصحيحة',
      options: shuffle(opts).map(function (s) { return { text: s.en, correct: s.en === sent.en }; }),
      answer: sent.en, item: { en: sent.en, ar: sent.ar }
    };
  }

  function buildExercises(lesson) {
    var ws = shuffle(lesson.words);
    var ss = shuffle(lesson.sentences);
    var list = [];
    list.push(exChooseWord(lesson, ws[0], 'ar2en'));
    list.push(exListen(lesson, ws[1]));
    if (ss[0]) list.push(exGap(lesson, ss[0]));
    list.push(exChooseWord(lesson, ws[2], 'en2ar'));
    if (ss[1]) list.push(exArrange(lesson, ss[1]));
    list.push(exMatch(lesson));
    if (ss[2]) list.push(exTranslate(lesson, ss[2]));
    list.push(exChooseWord(lesson, ws[3] || ws[0], 'ar2en'));
    list.push(exListen(lesson, ws[4] || ws[1]));
    if (ss[0]) list.push(exGap(lesson, ss[0]));
    return list.filter(Boolean);
  }

  function buildReviewExercises() {
    var items = mistakeList().slice(0, 10);
    var exs = [];
    items.forEach(function (m) {
      if (m.type === 'sentence' || / /.test(m.en)) {
        exs.push({ type: 'arrange', kind: 'sentence', prompt: m.ar, title: 'رتّب الجملة الصح', tokens: shuffle(m.en.replace(/[.,!?]/g, '').split(/\s+/)), answer: m.en.replace(/[.,!?]/g, '').split(/\s+/).join(' '), item: m, review: true });
      } else {
        var fake = { words: [m, { en: m.en, ar: m.ar }], sentences: [], unitId: 'u1', id: 'review' };
        var others = [];
        C.lessons.forEach(function (l) { l.words.forEach(function (w) { if (w.en !== m.en) others.push(w); }); });
        var opts = shuffle(others).slice(0, 3).concat([m]);
        exs.push({
          type: 'choose', kind: 'word', dir: 'ar2en', word: m,
          prompt: m.ar, title: 'اختار الترجمة الإنجليزية',
          options: shuffle(opts).map(function (w) { return { text: w.en, correct: w.en === m.en }; }),
          answer: m.en, item: m, review: true
        });
      }
    });
    return exs;
  }

  /* ---------- الرسم ---------- */
  var app = document.getElementById('app');
  var session = null;

  function chip(icon, value, cls, id) {
    return '<span class="chip ' + (cls || '') + '"' + (id ? ' id="' + id + '"' : '') + '><span class="ci">' + icon + '</span><b>' + value + '</b></span>';
  }

  function topStats() {
    return '<div class="stats">' +
      chip('🔥', currentStreak(), 'streak', 'chip-streak') +
      chip('⚡', state.xp, 'xp', 'chip-xp') +
      chip('💚', state.hearts, 'hearts', 'chip-hearts') +
      '</div>';
  }

  function navBtn(view, icon, label) {
    return '<button class="nav" data-nav="' + view + '"><span class="ni">' + icon + '</span><span>' + label + '</span></button>';
  }

  function shell(view, inner) {
    var mCount = mistakeList().length;
    return '<div class="shell">' +
      '<aside class="side">' +
        '<div class="brand"><span class="logo">لسان</span><small>تعلّم الإنجليزية بالعربي</small></div>' +
        '<nav class="navs">' +
          navBtn('home', '🏠', 'التعلّم') +
          navBtn('review', '🔁', 'مراجعة الأخطاء' + (mCount ? ' <i class="badge">' + mCount + '</i>' : '')) +
          navBtn('stats', '📊', 'إحصائياتي') +
          navBtn('ach', '🏅', 'إنجازاتي') +
          navBtn('settings', '⚙️', 'الإعدادات') +
        '</nav>' +
        '<div class="owner">Eng Amer Karim<small>صاحب التطبيق</small></div>' +
      '</aside>' +
      '<main class="main" id="main">' + topStats() + '<div class="view view-' + view + '">' + inner + '</div></main>' +
    '</div>';
  }

  function goalRing() {
    var pct = Math.min(100, Math.round(state.todayXp / state.goal * 100));
    return '<div class="ring" style="--p:' + pct + '"><div class="ring-in"><b>' + state.todayXp + '</b><small>من ' + state.goal + ' XP</small></div></div>';
  }

  function renderHome() {
    var done = lessonsDone();
    var nx = nextLesson();
    var unitHtml = C.units.map(function (u, ui) {
      var total = u.lessons.length;
      var finished = u.lessons.filter(function (l) { return !!state.done[l.id]; }).length;
      var bubbles = u.lessons.map(function (l, li) {
        var isDone = !!state.done[l.id];
        var unlocked = lessonUnlocked(l);
        var isNext = nx && nx.id === l.id && !isDone;
        var cls = 'bubble' + (isDone ? ' done' : '') + (unlocked ? '' : ' locked') + (isNext ? ' next' : '');
        return '<div class="bwrap ' + (li % 2 ? 'right' : 'left') + '">' +
          '<button class="' + cls + '" style="--c:' + u.color + '" data-lesson="' + l.id + '" ' + (unlocked ? '' : 'disabled') + '>' +
            '<span class="bi">' + (isDone ? '✓' : (unlocked ? l.icon : '🔒')) + '</span>' +
          '</button>' +
          '<span class="blabel">' + esc(l.title) + '</span>' +
          (isNext ? '<span class="start-here">ابدأ من هنا</span>' : '') +
        '</div>';
      }).join('');
      return '<section class="unit">' +
        '<header class="uhead" style="--c:' + u.color + '">' +
          '<span class="uicon">' + u.icon + '</span>' +
          '<div><h3>' + esc(u.title) + '</h3><p>' + esc(u.subtitle) + '</p></div>' +
          '<span class="uprog">' + finished + ' من ' + total + '</span>' +
        '</header>' +
        '<div class="path">' + bubbles + '</div>' +
      '</section>';
    }).join('');

    return shell('home',
      '<div class="hero">' +
        '<div class="hero-txt">' +
          '<h1>أهلاً يا بشمهندس</h1>' +
          '<p>هدفك النهاردة ' + state.goal + ' نقطة. خلّص درس واحد تبدأ سلسلتك.</p>' +
          '<div class="hero-actions">' +
            '<button class="btn primary" data-lesson="' + nx.id + '">' + (lessonsDone() ? 'كمّل الدرس الجاي' : 'ابدأ أول درس') + '</button>' +
            (mistakeList().length ? '<button class="btn ghost" data-nav="review">راجع ' + mistakeList().length + ' غلطة</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="hero-side">' + goalRing() +
          '<div class="hero-nums"><span><b>' + done + '</b> من ' + totalLessons() + ' درس خلصت</span><span><b>' + wordsLearned() + '</b> كلمة اتعلمتها</span></div>' +
        '</div>' +
      '</div>' + unitHtml);
  }

  /* ---------- الدرس ---------- */
  function startLesson(lessonId, reviewMode) {
    var exs, title, color, sub;
    if (reviewMode) {
      exs = buildReviewExercises();
      if (!exs.length) { alert('مفيش أخطاء محفوظة تراجعها. كمّل درس الأول.'); return; }
      title = 'مراجعة الأخطاء'; color = '#e0562f'; sub = exs.length + ' سؤال';
    } else {
      var lesson = byId(lessonId);
      if (!lesson) return;
      if (!lessonUnlocked(lesson)) return;
      if (state.hearts <= 0) { showNoHearts(); return; }
      exs = buildExercises(lesson);
      title = lesson.title; color = lesson.color; sub = lesson.unitTitle;
      lessonId = lesson.id;
    }
    session = {
      lessonId: lessonId, review: !!reviewMode, exs: exs, i: 0,
      correct: 0, answers: 0, wrongItems: [], startedAt: Date.now(),
      sel: null, built: [], used: [], match: null, checked: false, lastOk: null
    };
    renderLessonShell(title, sub, color);
    renderExercise();
  }

  function renderLessonShell(title, sub, color) {
    app.innerHTML = '<div class="lesson" style="--c:' + color + '">' +
      '<div class="lbar">' +
        '<button class="close" data-act="quit" title="خروج">✕</button>' +
        '<div class="lmeta"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></div>' +
        '<div class="pbar"><i id="pbar-i" style="width:0%"></i></div>' +
        '<span class="hcount" id="hcount">💚 ' + state.hearts + '</span>' +
      '</div>' +
      '<div class="lbody" id="lbody"></div>' +
      '<div class="fb" id="fb"></div>' +
      '<div class="lfoot"><button class="btn primary wide" id="check" disabled>تحقق</button></div>' +
    '</div>';
  }

  function exHead(ex) {
    return '<div class="extitle">' + esc(ex.title) + '</div>';
  }

  function speakBtn(text) {
    return '<button class="spk" data-say="' + esc(text) + '" title="اسمع">🔊</button>';
  }

  function renderExercise() {
    var ex = session.exs[session.i];
    session.sel = null; session.built = []; session.used = []; session.match = null; session.checked = false;
    var pct = Math.round(session.i / session.exs.length * 100);
    var pbar = document.getElementById('pbar-i'); if (pbar) pbar.style.width = pct + '%';
    var hc = document.getElementById('hcount'); if (hc) hc.textContent = '💚 ' + state.hearts;
    var fb = document.getElementById('fb'); if (fb) { fb.className = 'fb'; fb.innerHTML = ''; }
    var body = document.getElementById('lbody');
    var html = '';

    if (ex.type === 'choose' || ex.type === 'translate' || ex.type === 'gap') {
      html += exHead(ex);
      if (ex.type === 'gap') {
        html += '<div class="gapcard"><div class="gapen">' + esc(ex.prompt) + '</div>' +
          '<div class="gapar">' + esc(ex.hint || '') + '</div></div>';
      } else if (ex.type === 'translate') {
        html += '<div class="qcard"><div class="qar">' + esc(ex.prompt) + '</div></div>';
      } else if (ex.dir === 'ar2en') {
        html += '<div class="qcard"><div class="qar">' + esc(ex.prompt) + '</div><div class="qhint">إيه الترجمة الإنجليزية؟</div></div>';
      } else {
        html += '<div class="qcard"><div class="qen">' + esc(ex.prompt) + ' ' + speakBtn(ex.speak || ex.prompt) + '</div><div class="qhint">إيه معناها بالعربي؟</div></div>';
      }
      html += '<div class="opts">' + ex.options.map(function (o, idx) {
        return '<button class="opt" data-opt="' + idx + '">' + esc(o.text) + '</button>';
      }).join('') + '</div>';
    }

    if (ex.type === 'listen') {
      html += exHead(ex);
      html += '<div class="listen"><button class="bigspk" data-say="' + esc(ex.prompt) + '">🔊</button>' +
        '<button class="slow" data-say-slow="' + esc(ex.prompt) + '">بالراحة 🐢</button></div>';
      html += '<div class="opts">' + ex.options.map(function (o, idx) {
        return '<button class="opt" data-opt="' + idx + '">' + esc(o.text) + '</button>';
      }).join('') + '</div>';
      setTimeout(function () { speak(ex.prompt); }, 350);
    }

    if (ex.type === 'arrange') {
      html += exHead(ex);
      html += '<div class="qcard"><div class="qar">' + esc(ex.prompt) + '</div></div>';
      html += '<div class="slot" id="slot"></div>';
      html += '<div class="tokens" id="tokens">' + ex.tokens.map(function (t, idx) {
        return '<button class="tok" data-tok="' + idx + '">' + esc(t) + '</button>';
      }).join('') + '</div>';
    }

    if (ex.type === 'match') {
      html += exHead(ex);
      var left = ex.pairs.map(function (p) { return { k: p.en, t: p.en, side: 'en' }; });
      var right = shuffle(ex.pairs.map(function (p) { return { k: p.en, t: p.ar, side: 'ar' }; }));
      session.match = { left: left, right: right, done: {}, sel: { en: null, ar: null }, errors: 0 };
      html += '<div class="match">' +
        '<div class="mcol">' + left.map(function (o) {
          return '<button class="mtile" data-side="en" data-key="' + esc(o.k) + '">' + esc(o.t) + '</button>';
        }).join('') + '</div>' +
        '<div class="mcol">' + right.map(function (o) {
          return '<button class="mtile" data-side="ar" data-key="' + esc(o.k) + '">' + esc(o.t) + '</button>';
        }).join('') + '</div>' +
      '</div>';
    }

    body.innerHTML = html;
    if (/[?&]test=1/.test(location.search)) {
      window.LISAN_CURRENT = {
        type: ex.type, answer: ex.answer,
        options: (ex.options || []).map(function (o) { return o.text; }),
        tokens: ex.tokens || [], pairs: ex.pairs || []
      };
    }
    if (ex.type === 'match') {
      // المطابقة بتتحل بالكامل، زرار التحقق بيتفعّل بعد ما تخلص
    }
    updateCheck();
  }

  function updateCheck() {
    var ex = session.exs[session.i];
    var btn = document.getElementById('check');
    if (!btn) return;
    var ready = false;
    if (ex.type === 'choose' || ex.type === 'translate' || ex.type === 'listen' || ex.type === 'gap') ready = session.sel !== null;
    if (ex.type === 'arrange') ready = session.built.length > 0;
    if (ex.type === 'match') ready = session.match && Object.keys(session.match.done).length === session.match.left.length;
    btn.disabled = !ready || session.checked;
  }

  function renderSlot() {
    var ex = session.exs[session.i];
    var slot = document.getElementById('slot'); if (!slot) return;
    slot.innerHTML = session.built.map(function (t, idx) {
      return '<button class="tok in" data-untok="' + idx + '">' + esc(t) + '</button>';
    }).join('') + '<span class="caret"></span>';
    $$('#tokens .tok').forEach(function (b) {
      b.classList.toggle('off', session.used.indexOf(+b.getAttribute('data-tok')) >= 0);
    });
    updateCheck();
  }

  function onOption(idx) {
    if (session.checked) return;
    session.sel = idx;
    $$('.opt').forEach(function (b, i) { b.classList.toggle('on', i === idx); });
    SFX.tap();
    updateCheck();
  }

  function onToken(idx) {
    if (session.checked || session.used.indexOf(idx) >= 0) return;
    var ex = session.exs[session.i];
    session.used.push(idx); session.built.push(ex.tokens[idx]);
    SFX.tap(); renderSlot();
  }
  function onUntoken(i) {
    if (session.checked) return;
    session.built.splice(i, 1); session.used.splice(i, 1);
    renderSlot();
  }

  function onMatch(side, key) {
    if (session.checked) return;
    var m = session.match; if (!m || m.done[key]) return;
    m.sel[side] = key;
    $$('.mtile').forEach(function (b) {
      var s = b.getAttribute('data-side'), k = b.getAttribute('data-key');
      b.classList.toggle('on', m.sel[s] === k && !m.done[k]);
    });
    SFX.tap();
    if (m.sel.en && m.sel.ar) {
      if (m.sel.en === m.sel.ar) {
        m.done[m.sel.en] = true;
        SFX.correct();
        $$('.mtile').forEach(function (b) {
          var k = b.getAttribute('data-key');
          if (k === m.sel.en) { b.classList.add('ok'); b.disabled = true; }
        });
      } else {
        m.errors++;
        SFX.wrong();
        var a = m.sel.en, b2 = m.sel.ar;
        var pr = (session.exs[session.i].pairs || []).filter(function (p) { return p.en === a; })[0];
        state.stats.answers++;
        state.hearts = Math.max(0, state.hearts - 1);
        addMistake({ en: a, ar: pr ? pr.ar : '', type: 'word', lessonId: session.lessonId });
        save();
        $$('.mtile').forEach(function (el) {
          var k = el.getAttribute('data-key');
          if (k === a || k === b2) { el.classList.add('bad'); setTimeout(function () { el.classList.remove('bad'); }, 500); }
        });
        var hc = document.getElementById('hcount'); if (hc) hc.textContent = '💚 ' + state.hearts;
        if (state.hearts <= 0) { setTimeout(showNoHearts, 500); return; }
      }
      m.sel = { en: null, ar: null };
      $$('.mtile').forEach(function (b3) { if (!b3.classList.contains('ok')) b3.classList.remove('on'); });
    }
    updateCheck();
  }

  function addMistake(item) {
    var key = (item.en || '') + '|' + (item.type || 'word');
    var m = state.mistakes[key];
    if (!m) state.mistakes[key] = { en: item.en, ar: item.ar, type: item.type || 'word', lessonId: item.lessonId || '', count: 1, at: Date.now() };
    else { m.count++; m.at = Date.now(); }
    save();
  }
  function clearMistake(item) {
    var key = (item.en || '') + '|' + (item.type || 'word');
    if (state.mistakes[key]) { delete state.mistakes[key]; save(); }
  }

  function check() {
    if (session.checked) return;
    var ex = session.exs[session.i];
    var ok = false, shown = ex.answer;
    if (ex.type === 'choose' || ex.type === 'translate' || ex.type === 'listen' || ex.type === 'gap') {
      ok = !!(ex.options[session.sel] && ex.options[session.sel].correct);
      if (!ok) shown = ex.answer;
    } else if (ex.type === 'arrange') {
      ok = session.built.join(' ').toLowerCase() === ex.answer.toLowerCase();
    } else if (ex.type === 'match') {
      ok = session.match && Object.keys(session.match.done).length === session.match.left.length && session.match.errors === 0;
      if (session.match && session.match.errors > 0) shown = ex.answer;
    }
    session.checked = true;
    state.stats.answers++;
    if (ok) {
      session.correct++;
      state.stats.correct++;
      addXp(XP_PER_CORRECT);
      SFX.correct();
      if (session.review && ex.item) clearMistake(ex.item);
    } else {
      if (!session.review) { state.hearts = Math.max(0, state.hearts - 1); SFX.heart(); }
      SFX.wrong();
      if (ex.item) addMistake({ en: ex.item.en, ar: ex.item.ar, type: ex.kind || 'word', lessonId: session.lessonId });
      session.wrongItems.push(ex);
    }
    save();
    var hc = document.getElementById('hcount'); if (hc) hc.textContent = '💚 ' + state.hearts;
    showFeedback(ok, shown);
    if (state.hearts <= 0 && !session.review) { setTimeout(showNoHearts, 900); }
  }

  function showFeedback(ok, answer) {
    var fb = document.getElementById('fb');
    var foot = document.querySelector('.lfoot');
    if (foot) foot.style.display = 'none';
    fb.className = 'fb show ' + (ok ? 'ok' : 'bad');
    fb.innerHTML = '<div class="fbin">' +
      '<div class="fbicon">' + (ok ? '✓' : '✕') + '</div>' +
      '<div class="fbtxt"><b>' + (ok ? 'صح كده' : 'الإجابة الصح') + '</b>' +
        (ok ? '<small>+' + XP_PER_CORRECT + ' XP</small>' : '<small>' + esc(answer) + '</small>') +
      '</div>' +
      '<button class="btn ' + (ok ? 'primary' : 'danger') + '" data-act="next">كمّل</button>' +
    '</div>';
    if (ok && session.exs[session.i].type === 'arrange') speak(session.exs[session.i].answer, 0.9);
  }

  function next() {
    var ex = session.exs[session.i];
    if (ex.type === 'arrange' && session.checked) speak(ex.answer, 0.9);
    session.i++;
    if (session.i >= session.exs.length) return finishLesson();
    var foot = document.querySelector('.lfoot'); if (foot) foot.style.display = '';
    renderExercise();
  }

  function finishLesson() {
    var total = session.exs.length;
    var acc = Math.round(session.correct / total * 100);
    var bonus = XP_LESSON_BONUS;
    addXp(bonus);
    state.stats.lessons++;
    if (session.review) state.stats.reviews = (state.stats.reviews || 0) + 1;
    if (acc === 100) state.stats.perfect++;
    var mins = Math.max(1, Math.round((Date.now() - session.startedAt) / 60000));
    state.stats.minutes += mins;
    if (!session.review) {
      var prev = state.done[session.lessonId];
      if (!prev || acc > prev.best) state.done[session.lessonId] = { best: acc, at: Date.now() };
      else prev.at = Date.now();
      noteDay();
    }
    save();
    SFX.win();
    var earned = session.correct * XP_PER_CORRECT + bonus;
    var st = currentStreak();
    app.innerHTML = '<div class="lesson done-view" style="--c:#2fb26b">' +
      '<div class="donecard">' +
        '<div class="doneicon">🎉</div>' +
        '<h2>' + (session.review ? 'خلصت المراجعة' : 'خلصت الدرس') + '</h2>' +
        '<div class="donenums">' +
          '<div><b dir="ltr">+' + earned + '</b><small>XP</small></div>' +
          '<div><b>' + acc + '%</b><small>دقة</small></div>' +
          '<div><b>' + st + '</b><small>سلسلة أيام</small></div>' +
        '</div>' +
        '<div class="donebar"><i style="width:' + acc + '%"></i></div>' +
        '<p class="donenote">' + (session.review ? 'الأخطاء اللي عرفتها اتشالت من قائمة المراجعة.' : 'إجمالي نقاطك بقى ' + state.xp + ' XP، والنهاردة ' + state.todayXp + ' من ' + state.goal + '.') + '</p>' +
        '<button class="btn primary wide" data-nav="home">رجوع للطريق</button>' +
      '</div>' +
    '</div>';
    session = null;
  }

  function showNoHearts() {
    if (!session) { renderHome2(); return; }
    var left = msToNextHeart();
    app.innerHTML = '<div class="lesson noheart">' +
      '<div class="donecard">' +
        '<div class="doneicon">💔</div>' +
        '<h2>خلصت القلوب</h2>' +
        '<p class="donenote">القلب بيرجع لوحده كل ٨ دقايق. اللي بعده في <b id="hleft">' + fmtDur(left) + '</b>.</p>' +
        '<div class="hrs">' + heartsRow() + '</div>' +
        '<button class="btn primary wide" data-act="review-now">راجع أخطاءك (مجاناً)</button>' +
        '<button class="btn ghost wide" data-nav="home">رجوع للطريق</button>' +
      '</div>' +
    '</div>';
    session = null;
    var t = setInterval(function () {
      var el = document.getElementById('hleft'); if (!el) { clearInterval(t); return; }
      refreshHearts();
      el.textContent = fmtDur(msToNextHeart());
      if (state.hearts > 0) { clearInterval(t); }
    }, 1000);
  }

  function heartsRow() {
    var out = '';
    for (var i = 0; i < MAX_HEARTS; i++) out += '<span class="h' + (i < state.hearts ? ' full' : '') + '">♥</span>';
    return out;
  }

  /* ---------- المراجعة والإحصائيات ---------- */
  function renderReview() {
    var ms = mistakeList().sort(function (a, b) { return b.at - a.at; });
    var body;
    if (!ms.length) {
      body = '<div class="empty"><div class="emptyicon">✨</div><h2>مفيش أخطاء محفوظة</h2><p>أي غلطة بتحصل في درس بتتحفظ هنا، وتراجعها لما تحب.</p><button class="btn primary" data-nav="home">روح للدروس</button></div>';
    } else {
      body = '<header class="phead"><h1>مراجعة الأخطاء</h1><p>' + ms.length + ' عنصر محتاج مراجعة. المراجعة مجانية ومش بتاخد قلوب.</p>' +
        '<button class="btn primary" data-act="review-now">ابدأ المراجعة (' + Math.min(ms.length, 10) + ' سؤال)</button></header>' +
        '<div class="mlist">' + ms.map(function (m) {
          return '<div class="mrow"><div class="men">' + esc(m.en) + '</div><div class="mar">' + esc(m.ar) + '</div>' +
            '<div class="mcount">غلطتها ' + m.count + ' مرة</div></div>';
        }).join('') + '</div>';
    }
    return shell('review', body);
  }

  function renderStats() {
    var days = [];
    for (var i = 6; i >= 0; i--) {
      var d = new Date(); d.setDate(d.getDate() - i);
      var k = dayKey(d);
      days.push({ k: k, xp: state.days[k] || 0, label: ['حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'][d.getDay()] });
    }
    var maxXp = Math.max.apply(null, days.map(function (d) { return d.xp; }).concat([state.goal, 1]));
    var bars = days.map(function (d) {
      var h = Math.round(d.xp / maxXp * 100);
      return '<div class="barwrap"><div class="barv">' + (d.xp || '') + '</div><div class="bar"><i style="height:' + h + '%"></i></div><small>' + d.label + '</small></div>';
    }).join('');
    var weekXp = days.reduce(function (a, b) { return a + b.xp; }, 0);
    return shell('stats',
      '<header class="phead"><h1>إحصائياتي</h1><p>كل رقم هنا محسوب من تقدمك المحفوظ فعلاً.</p></header>' +
      '<div class="cards">' +
        '<div class="card"><b>' + state.xp + '</b><small>إجمالي XP</small></div>' +
        '<div class="card"><b>' + currentStreak() + '</b><small>سلسلة أيام</small></div>' +
        '<div class="card"><b>' + lessonsDone() + ' من ' + totalLessons() + '</b><small>دروس خلصتها</small></div>' +
        '<div class="card"><b>' + wordsLearned() + '</b><small>كلمة اتعلمتها</small></div>' +
        '<div class="card"><b>' + accuracy() + '%</b><small>دقة الإجابات</small></div>' +
        '<div class="card"><b>' + state.stats.answers + '</b><small>سؤال جاوبته</small></div>' +
        '<div class="card"><b>' + state.hearts + ' من ' + MAX_HEARTS + '</b><small>قلوب دلوقتي</small></div>' +
        '<div class="card"><b>' + mistakeList().length + '</b><small>في قائمة المراجعة</small></div>' +
      '</div>' +
      '<section class="chartcard"><h3>آخر ٧ أيام (' + weekXp + ' XP)</h3><div class="bars">' + bars + '</div></section>');
  }

  function renderAch() {
    var list = [
      { id: 'first', icon: '🌱', title: 'أول خطوة', desc: 'خلّص أول درس', ok: lessonsDone() >= 1, prog: lessonsDone() + '/1' },
      { id: 'five', icon: '📚', title: 'خمسة دروس', desc: 'خلّص ٥ دروس', ok: lessonsDone() >= 5, prog: lessonsDone() + '/5' },
      { id: 'unit', icon: '🏁', title: 'وحدة كاملة', desc: 'خلّص كل دروس وحدة', ok: C.units.some(function (u) { return u.lessons.every(function (l) { return !!state.done[l.id]; }); }), prog: '' },
      { id: 'streak3', icon: '🔥', title: '٣ أيام ورا بعض', desc: 'حافظ على السلسلة ٣ أيام', ok: currentStreak() >= 3, prog: currentStreak() + '/3' },
      { id: 'streak7', icon: '🏆', title: 'أسبوع كامل', desc: 'سلسلة ٧ أيام', ok: currentStreak() >= 7, prog: currentStreak() + '/7' },
      { id: 'xp100', icon: '⚡', title: '١٠٠ XP', desc: 'اجمع ١٠٠ نقطة', ok: state.xp >= 100, prog: state.xp + '/100' },
      { id: 'xp500', icon: '🚀', title: '٥٠٠ XP', desc: 'اجمع ٥٠٠ نقطة', ok: state.xp >= 500, prog: state.xp + '/500' },
      { id: 'perfect', icon: '🎯', title: 'درس كامل بدون غلطة', desc: 'دقة ١٠٠٪ في درس', ok: state.stats.perfect >= 1, prog: state.stats.perfect + '' },
      { id: 'review', icon: '🔁', title: 'راجع أخطاءك', desc: 'خلّص مراجعة أخطاء', ok: state.stats.reviews >= 1, prog: (state.stats.reviews || 0) + '/1' },
      { id: 'goal', icon: '🎯', title: 'هدف اليوم', desc: 'وصلت لهدفك اليومي', ok: state.todayXp >= state.goal, prog: state.todayXp + '/' + state.goal }
    ];
    return shell('ach', '<header class="phead"><h1>إنجازاتي</h1><p>بتتفتح لوحدها لما تعمل اللي مكتوب.</p></header>' +
      '<div class="achgrid">' + list.map(function (a) {
        return '<div class="ach ' + (a.ok ? 'on' : '') + '"><div class="aicon">' + (a.ok ? a.icon : '🔒') + '</div>' +
          '<b>' + a.title + '</b><small>' + a.desc + '</small>' +
          (a.prog && !a.ok ? '<span class="aprog">' + a.prog + '</span>' : '') + '</div>';
      }).join('') + '</div>');
  }

  function renderSettings() {
    return shell('settings',
      '<header class="phead"><h1>الإعدادات</h1><p>كل حاجة بتتطبق على طول وبتتحفظ.</p></header>' +
      '<div class="setcard"><h3>هدفك اليومي</h3><div class="goalopts">' +
        [10, 20, 30, 50].map(function (g) {
          return '<button class="gopt ' + (state.goal === g ? 'on' : '') + '" data-goal="' + g + '">' + g + ' XP</button>';
        }).join('') + '</div><small>النهاردة جمعت ' + state.todayXp + ' من ' + state.goal + '.</small></div>' +
      '<div class="setcard"><h3>الصوت</h3>' +
        '<button class="toggle ' + (state.sound ? 'on' : '') + '" data-toggle="sound">أصوات التطبيق: ' + (state.sound ? 'شغالة' : 'مقفولة') + '</button>' +
        '<button class="toggle ' + (state.speech ? 'on' : '') + '" data-toggle="speech">نطق الكلمات بالإنجليزي: ' + (state.speech ? 'شغال' : 'مقفول') + '</button>' +
        '<button class="btn ghost" data-act="test-voice">جرّب الصوت 🔊</button></div>' +
      '<div class="setcard"><h3>قواعد الحساب</h3><ul class="rules">' +
        '<li>كل إجابة صح = ' + XP_PER_CORRECT + ' XP، وخلاص الدرس = ' + XP_LESSON_BONUS + ' XP زيادة.</li>' +
        '<li>القلوب ' + MAX_HEARTS + '، والغلطة بتاخد قلب، والقلب بيرجع كل ٨ دقايق.</li>' +
        '<li>السلسلة بتزيد لو خلّصت درس في يوم جديد ورا يومك السابق.</li>' +
        '</ul></div>' +
      '<div class="setcard danger"><h3>تصفير التقدم</h3><p>بيمسح النقاط والسلسلة والدروس والأخطاء من المتصفح ده.</p>' +
        '<button class="btn danger" data-act="reset">امسح كل تقدمي</button></div>');
  }

  function renderHome2() { app.innerHTML = renderHome(); }

  /* ---------- التنقل ---------- */
  var view = 'home';
  function go(v) {
    view = v;
    if (v === 'home') app.innerHTML = renderHome();
    else if (v === 'review') app.innerHTML = renderReview();
    else if (v === 'stats') app.innerHTML = renderStats();
    else if (v === 'ach') app.innerHTML = renderAch();
    else if (v === 'settings') app.innerHTML = renderSettings();
    window.scrollTo(0, 0);
  }

  function askReset() {
    if (!window.confirm('متأكد؟ كل تقدمك هيتمسح.')) return;
    state = {};
    for (var k in DEFAULT) if (DEFAULT.hasOwnProperty(k)) state[k] = DEFAULT[k];
    state.heartsAt = Date.now(); state.todayDate = dayKey();
    window.LISAN_STATE = state;
    save(); go('settings');
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-nav],[data-lesson],[data-opt],[data-tok],[data-untok],[data-side],[data-say],[data-say-slow],[data-act],[data-goal],[data-toggle],#check') : null;
    if (!el) return;
    var nav = el.getAttribute('data-nav');
    var les = el.getAttribute('data-lesson');
    var opt = el.getAttribute('data-opt');
    var tok = el.getAttribute('data-tok');
    var untok = el.getAttribute('data-untok');
    var side = el.getAttribute('data-side');
    var say = el.getAttribute('data-say');
    var slow = el.getAttribute('data-say-slow');
    var act = el.getAttribute('data-act');
    var goal = el.getAttribute('data-goal');
    var toggle = el.getAttribute('data-toggle');

    if (el.id === 'check') { check(); return; }
    if (say) { speak(say, 0.95); return; }
    if (slow) { speak(slow, 0.55); return; }
    if (nav) { go(nav); return; }
    if (les) { startLesson(les, false); return; }
    if (opt !== null) { onOption(+opt); return; }
    if (tok !== null) { onToken(+tok); return; }
    if (untok !== null) { onUntoken(+untok); return; }
    if (side) { onMatch(side, el.getAttribute('data-key')); return; }
    if (goal) { state.goal = +goal; save(); go('settings'); return; }
    if (toggle) {
      state[toggle] = !state[toggle];
      save();
      if (toggle === 'speech' && state.speech) speak('Hello, this is English.');
      go('settings'); return;
    }
    if (act === 'next') { next(); return; }
    if (act === 'review-now') { startLesson(null, true); return; }
    if (act === 'quit') {
      if (session && !window.confirm('تسيب الدرس؟ التقدم اللي جوه الدرس مش هيتحفظ كامل.')) return;
      session = null; go('home'); return;
    }
    if (act === 'reset') { askReset(); return; }
    if (act === 'test-voice') { speak('Hello Amer, this is your English voice.'); return; }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && session) {
      if (session.checked) next();
      else if (!$('#check').disabled) check();
    }
  });

  /* ---------- البداية ---------- */
  refreshHearts();
  refreshDay();
  save();
  go('home');
  setInterval(function () {
    refreshHearts();
    var c = document.getElementById('chip-hearts');
    if (c) c.querySelector('b').textContent = state.hearts;
    var s = document.getElementById('chip-streak');
    if (s) s.querySelector('b').textContent = currentStreak();
  }, 30000);
})();
