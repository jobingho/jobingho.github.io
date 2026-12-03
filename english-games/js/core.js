/* Core: storage, state, speech, routing, shared game helpers */
(function () {
  'use strict';

  var KEY = 'gte_v1';
  var MEMBERS_DEFAULT = ['我', '家人'];

  function defaults() {
    return {
      members: MEMBERS_DEFAULT.slice(),
      member: MEMBERS_DEFAULT[0],
      cats: [],            // [] = all categories
      count: 8,            // questions per round
      history: {},         // member -> [{game,score,total,correct,at}]
      wrong: {},           // member -> [{w,z,em,c,game,at}]
      fav: {},             // member -> [word]
      newwords: {},        // member -> [{w,z,em,c,ex,exz,at}] 生词库
      settings: { speed: 'fast', sound: true, listenOpts: 4 }
    };
  }

  var state;
  try {
    var raw = localStorage.getItem(KEY);
    state = raw ? Object.assign(defaults(), JSON.parse(raw)) : defaults();
  } catch (e) { state = defaults(); }
  if (!state.settings) state.settings = {};
  if (state.settings.listenOpts == null) state.settings.listenOpts = 4;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function arr(obj, k) { if (!obj[k]) obj[k] = []; return obj[k]; }
  function history() { return arr(state.history, state.member); }
  function wrong() { return arr(state.wrong, state.member); }
  function fav() { return arr(state.fav, state.member); }
  function newwords() { return arr(state.newwords, state.member); }

  function addNewWord(item) {
    if (!item || !item.w) return false;
    var nw = newwords();
    if (nw.some(function (x) { return x.w === item.w; })) return false;
    nw.unshift({ w: item.w, z: item.z, em: item.em, c: item.c, ex: item.ex, exz: item.exz, at: Date.now() });
    if (nw.length > 500) nw.length = 500;
    save();
    return true;
  }

  function recordResult(gameName, score, total, correct, wrongItems) {
    history().unshift({ game: gameName, score: score, total: total, correct: correct, at: Date.now() });
    if (state.history[state.member].length > 300) state.history[state.member].length = 300;
    var w = wrong();
    (wrongItems || []).forEach(function (it) {
      w.unshift({ w: it.w, z: it.z, em: it.em, c: it.c, game: gameName, at: Date.now() });
    });
    if (w.length > 400) w.length = 400;
    save();
  }

  function toggleFav(word) {
    var f = fav(), i = f.indexOf(word);
    if (i >= 0) f.splice(i, 1); else f.push(word);
    save();
    return i < 0;
  }

  function addMember(name) {
    name = (name || '').trim();
    if (!name || state.members.indexOf(name) >= 0) return false;
    state.members.push(name); state.member = name; save(); return true;
  }
  function removeMember(name) {
    if (state.members.length <= 1) return false;
    var i = state.members.indexOf(name);
    if (i < 0) return false;
    state.members.splice(i, 1);
    if (state.member === name) state.member = state.members[0];
    save(); return true;
  }

  /* ---------- vocabulary ---------- */
  function allWords() { return window.VOCAB || []; }
  function pool() {
    var cats = state.cats;
    var list = allWords();
    if (!cats || !cats.length) return list.slice();
    return list.filter(function (x) { return cats.indexOf(x.c) >= 0; });
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  // Emoji that are abstract symbols cannot serve as "pictures" in image-choice games
  var ABSTRACT_EMOJI = {
    '✅':1,'❌':1,'✔️':1,'❗':1,'❓':1,'❔':1,'⁉️':1,'〰️':1,'➖':1,'➕':1,'✖️':1,'➗':1,
    '⚖️':1,'⚡':1,'🔥':1,'✨':1,'🌟':1,'💫':1,'🔄':1,'🔁':1,'⏰':1,'⏱️':1,'⏳':1,'⌚':1,
    '📈':1,'📉':1,'💹':1,'💰':1,'💸':1,'💵':1,'💳':1,'🧮':1,'📊':1,'📋':1,'📌':1,'📍':1,
    '🔒':1,'🔓':1,'🔑':1,'🛡️':1,'🚫':1,'⚠️':1,'🚨':1,'🔔':1,'🔍':1,'🔎':1,'👁️':1,'🧠':1,
    '💭':1,'💬':1,'🗣️':1,'🤝':1,'🙏':1,'❤️':1,'💔':1,'💕':1,'💗':1,'⭐':1,'🥇':1,'🏆':1,
    '🔢':1,'💯':1,'♾️':1,'⚪':1,'⚫':1,'🟦':1,'🟩':1,'🟫':1,'🟥':1,'🟪':1,'⬆️':1,'⬇️':1,
    '⬅️':1,'➡️':1,'🔼':1,'🔽':1,'↔️':1,'🔙':1,'🔜':1,'🎯':1,'🎲':1,'🌀':1,'♻️':1,'🔗':1,
    '🧩':1,'💡':1,'📖':1,'📚':1,'📝':1,'✏️':1,'🖊️':1,'✍️':1,'🔤':1,'🔠':1,'🔡':1
  };
  function isVisual(x) { return x && x.em && !ABSTRACT_EMOJI[x.em]; }
  function pickWords(n, opts) {
    opts = opts || {};
    var source = opts.favOnly
      ? pool().filter(function (x) { return fav().indexOf(x.w) >= 0; })
      : (opts.wrongOnly ? pool().filter(function (x) { return wrong().some(function (y) { return y.w === x.w; }); }) : pool());
    if (opts.visual) {
      var vis = source.filter(isVisual);
      if (vis.length >= 4) source = vis;   // keep fallback if too few visual words
    }
    if (source.length < 2) source = pool();
    return shuffle(source).slice(0, Math.min(n || 8, source.length));
  }
  function distractors(correct, words, n, mustDifferByEmoji) {
    // mustDifferByEmoji: avoid options sharing the same emoji as the answer (image-choice games)
    function ok(x) {
      if (!x || x.w === correct.w) return false;
      if (mustDifferByEmoji && x.em === correct.em) return false;
      return true;
    }
    var pool = words.filter(ok);
    var same = pool.filter(function (x) { return x.c === correct.c; });
    var other = pool.filter(function (x) { return x.c !== correct.c; });
    var out = shuffle(same).slice(0, n);
    if (out.length < n) out = out.concat(shuffle(other).slice(0, n - out.length));
    var guard = 0;
    while (out.length < n && guard < 60) {
      var cand = pool[Math.floor(Math.random() * pool.length)];
      if (cand && out.indexOf(cand) < 0) out.push(cand);
      guard++;
    }
    // ensure distinct emoji among options when required
    if (mustDifferByEmoji) {
      var unique = [], seenEm = {};
      for (var i = 0; i < out.length; i++) {
        if (!seenEm[out[i].em]) { seenEm[out[i].em] = 1; unique.push(out[i]); }
      }
      var need = n - unique.length;
      if (need > 0) {
        var extras = pool.filter(function (x) { return !seenEm[x.em] && unique.indexOf(x) < 0; });
        unique = unique.concat(shuffle(extras).slice(0, need));
      }
      out = unique;
    }
    return out;
  }
  function optionsFor(correct, words, n, byEmoji) {
    n = n || 4;
    return shuffle([correct].concat(distractors(correct, words, n - 1, byEmoji)));
  }

  /* ---------- speech ---------- */
  var voices = [];
  function loadVoices() { try { voices = speechSynthesis.getVoices().filter(function (v) { return /^en/i.test(v.lang); }); } catch (e) {} }
  if (typeof speechSynthesis !== 'undefined') {
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
  }
  function speak(text, rate) {
    if (!state.settings.sound || typeof speechSynthesis === 'undefined') return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US'; u.rate = rate || (state.settings.speed === 'slow' ? 0.72 : 0.95);
      if (voices.length) u.voice = voices[0];
      speechSynthesis.speak(u);
    } catch (e) {}
  }

  /* ---------- router ---------- */
  var routes = {};
  var root = null;
  function register(name, fn) { routes[name] = fn; }
  function navigate(hash) { location.hash = hash; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function render() {
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('/');
    var name = parts[0] || 'home';
    var fn = routes[name] || routes.home;
    root.innerHTML = '';
    fn(root, parts.slice(1));
    window.scrollTo(0, 0);
  }
  function start(mount) {
    root = mount;
    window.addEventListener('hashchange', render);
    render();
  }

  /* ---------- shared UI ---------- */
  function headerHTML(active) {
    var opts = state.members.map(function (m) {
      return '<option value="' + esc(m) + '"' + (m === state.member ? ' selected' : '') + '>' + esc(m) + '</option>';
    }).join('');
    return '<header><div class="hd">' +
      '<a class="logo" href="#/"><span class="mark">E</span> English Games</a>' +
      '<a class="btn" href="#/record" style="border:0">学习记录</a>' +
      '<div class="hd-spacer"></div>' +
      '<span class="member-chip">👤 <select id="memberSel">' + opts + '</select></span>' +
      '<button class="btn" id="addMemberBtn" title="添加成员">＋成员</button>' +
      '</div></header>';
  }
  function bindHeader() {
    var sel = document.getElementById('memberSel');
    if (sel) sel.addEventListener('change', function () { state.member = sel.value; save(); render(); });
    var add = document.getElementById('addMemberBtn');
    if (add) add.addEventListener('click', function () {
      var n = prompt('输入新成员名字（家人/孩子）：');
      if (n && addMember(n)) render();
    });
  }

  function gameHeader(game, stats) {
    return '<div class="game-top">' +
      '<button class="btn" id="backBtn">← 返回</button>' +
      '<h2>' + esc(game.icon) + ' ' + esc(game.name) + '</h2>' +
      '<div class="stat" id="statBox">' + (stats || game.extra || '') + '</div>' +
      '<button class="btn primary" id="restartBtn">重开一局</button>' +
      '</div><div class="progress"><i id="pbar"></i></div>';
  }
  function bindGameHeader(onRestart) {
    var b = document.getElementById('backBtn');
    if (b) b.addEventListener('click', function () { navigate('#/'); });
    var r = document.getElementById('restartBtn');
    if (r) r.addEventListener('click', onRestart);
  }
  function statHTML(score, idx, total, extra) {
    return '<span>得分 <b>' + score + '</b></span><span>第 <b>' + Math.min(idx + 1, total) + '</b>/' + total + ' 题</span>' + (extra || '');
  }
  function setProgress(idx, total) {
    var p = document.getElementById('pbar');
    if (p) p.style.width = (total ? (idx / total * 100) : 0) + '%';
  }

  window.Core = {
    state: state, save: save, defaults: defaults,
    history: history, wrong: wrong, fav: fav, newwords: newwords, addNewWord: addNewWord,
    recordResult: recordResult, toggleFav: toggleFav,
    addMember: addMember, removeMember: removeMember,
    allWords: allWords, pool: pool, pickWords: pickWords, optionsFor: optionsFor, shuffle: shuffle,
    speak: speak, register: register, start: start, render: render, navigate: navigate, esc: esc,
    headerHTML: headerHTML, bindHeader: bindHeader,
    gameHeader: gameHeader, bindGameHeader: bindGameHeader, statHTML: statHTML, setProgress: setProgress
  };
})();
