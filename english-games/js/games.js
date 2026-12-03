/* 12 vocabulary games sharing Core's word pool & record system */
(function () {
  'use strict';
  var C = window.Core, E = C.esc;
  var GAMES = [];

  function qCount() { return Math.max(3, Math.min(30, C.state.count || 8)); }

  /* generic round runner: render(ctx, item, options, onAnswer) */
  function run(name, mount, cfg) {
    var pickCfg = cfg.pick || {};
    if (cfg.visual) pickCfg.visual = true;
    var words = C.pickWords(qCount(), pickCfg);
    if (!words.length) { mount.innerHTML = '<div class="empty">当前筛选下没有词条，请在主页选择更多主题。</div>'; return; }
    var idx = 0, score = 0, correct = 0, wrongItems = [], locked = false;
    var body, stat, pbar;

    function layout() {
      mount.innerHTML = C.gameHeader({ name: cfg.title, icon: cfg.icon }) + '<div class="game-body" id="gbody"></div>';
      body = document.getElementById('gbody'); stat = document.getElementById('statBox'); pbar = document.getElementById('pbar');
      C.bindGameHeader(start);
      next();
    }
    function next() {
      if (body && body._cleanup) { body._cleanup(); body._cleanup = null; }
      if (idx >= words.length) return finish();
      locked = false;
      var item = words[idx];
      stat.innerHTML = C.statHTML(score, idx, words.length, cfg.extraStat ? cfg.extraStat() : '');
      C.setProgress(idx, words.length);
      body.innerHTML = '';
      cfg.render(body, item, words, function (ok) { answer(ok, item); });
    }
    function answer(ok, item) {
      if (locked) return; locked = true;
      if (ok) { score += 10; correct++; } else { wrongItems.push(item); }
      stat.innerHTML = C.statHTML(score, idx, words.length, cfg.extraStat ? cfg.extraStat() : '');
      if (cfg.feedback) cfg.feedback(body, item, ok);
      setTimeout(function () { idx++; next(); }, cfg.delay == null ? 750 : cfg.delay);
    }
    function finish() {
      C.recordResult(name, score, words.length, correct, wrongItems);
      var acc = Math.round(correct / words.length * 100);
      body.innerHTML = '<div class="summary"><h2>🎉 本局完成</h2>' +
        '<div class="score-big">' + score + '</div>' +
        '<div class="row"><span>正确率</span><b>' + acc + '%（' + correct + '/' + words.length + '）</b></div>' +
        '<div class="row"><span>累计答题</span><b>' + C.history().length + ' 局</b></div>' +
        (wrongItems.length ? '<div class="wrong-list"><b>需要复习：</b>' + wrongItems.slice(0, 10).map(function (w) {
          return '<div>' + E(w.em) + ' ' + E(w.w) + ' — ' + E(w.z) + '</div>';
        }).join('') + '</div>' : '<p style="color:var(--green)">全部答对，太棒了！</p>') +
        '<div style="margin-top:20px;display:flex;gap:10px;justify-content:center">' +
        '<button class="btn primary" id="againBtn">再来一局</button><button class="btn" id="homeBtn">返回主页</button></div></div>';
      document.getElementById('againBtn').onclick = start;
      document.getElementById('homeBtn').onclick = function () { C.navigate('#/'); };
      stat.innerHTML = C.statHTML(score, words.length, words.length);
      C.setProgress(words.length, words.length);
    }
    function start() { layout(); }
    start();
  }

  function choiceFeedback(body, item, ok) {
    var f = document.createElement('div');
    f.className = 'feedback ' + (ok ? 'ok' : 'no');
    f.textContent = ok ? '✓ Correct! ' + item.w : '✗ 正确答案：' + item.w + ' — ' + item.z;
    body.appendChild(f);
    var all = body.querySelectorAll('.opt');
    for (var i = 0; i < all.length; i++) {
      if (all[i].getAttribute('data-w') === item.w) all[i].classList.add('correct');
    }
  }
  function markWrong(btn) { btn.classList.add('wrong'); var p = btn.parentElement; if (p) p.classList.add('wrong'); }

  /* unified option card: main answer button + "中英文双译" button that reveals translation
     and auto-adds the word to the personal vocabulary (生词库) */
  function optCard(o, mainHTML, onPick) {
    var wrap = document.createElement('div');
    wrap.className = 'opt-card';
    var b = document.createElement('button');
    b.className = 'opt'; b.setAttribute('data-w', o.w); b.innerHTML = mainHTML;
    b.onclick = onPick(b);
    var tr = document.createElement('button');
    tr.className = 'tr-btn'; tr.type = 'button'; tr.textContent = '🌐 中英文双译';
    var info = document.createElement('div');
    info.className = 'tr-info';
    info.style.display = 'none';
    info.innerHTML = '<div class="tr-word">' + E(o.w) + ' <span>' + E(o.z) + '</span></div>' +
      '<div class="tr-ex">' + E(o.ex) + '</div><div class="tr-exz">' + E(o.exz) + '</div>';
    var expanded = false;
    tr.onclick = function (e) {
      e.stopPropagation();
      expanded = !expanded;
      info.style.display = expanded ? 'block' : 'none';
      tr.classList.toggle('on', expanded);
      if (expanded) C.addNewWord(o);
    };
    wrap.appendChild(b); wrap.appendChild(tr); wrap.appendChild(info);
    return wrap;
  }

  /* 1. Fast English - hear word, click emoji image (4/6 difficulty) */
  GAMES.push({ id: 'fast-english', icon: '⚡', name: 'Fast English 听音选图', tag: '听力', desc: '听单词发音点出对应图片。可切换 4 图入门 / 6 图挑战，训练词汇反应速度。',
    play: function (mount) {
      var n = C.state.settings.listenOpts || 4;
      run('Fast English', mount, { title: 'Fast English 听音选图', icon: '⚡', visual: true,
        extraStat: function () {
          return '<span class="diff" title="切换难度">' +
            '<button class="diff-btn' + (n === 4 ? ' on' : '') + '" data-n="4">4 图</button>' +
            '<button class="diff-btn' + (n === 6 ? ' on' : '') + '" data-n="6">6 图</button></span>';
        },
        render: function (body, item, words, done) {
          bindDiff();
          var opts = C.optionsFor(item, words, n, true);
          body.innerHTML = '<p class="prompt">听发音，选出正确的图片</p><p class="subprompt">点击喇叭重复播放 · 顶部可切换 4/6 图难度</p>' +
            '<button class="audio-btn" id="au">🔊</button><div class="opts" id="opts"></div><div class="feedback" id="fb"></div>';
          document.getElementById('au').onclick = function () { C.speak(item.w); };
          var box = document.getElementById('opts');
          opts.forEach(function (o) {
            box.appendChild(optCard(o, '<span class="em">' + E(o.em) + '</span>', function (b) {
              return function () { var ok = o.w === item.w; if (!ok) { markWrong(b); C.speak(item.w); } done(ok); };
            }));
          });
          setTimeout(function () { C.speak(item.w); }, 180);
        }, feedback: choiceFeedback });
      function bindDiff() {
        Array.prototype.forEach.call(document.querySelectorAll('.diff-btn'), function (b) {
          b.onclick = function () {
            var v = +b.dataset.n;
            if (v === (C.state.settings.listenOpts || 4)) return;
            C.state.settings.listenOpts = v; C.save();
            n = v;
            window.runGame('fast-english', mount);
          };
        });
      }
    }});

  /* 2. Fast Vocab - see emoji, click word */
  GAMES.push({ id: 'fast-vocab', icon: '🔤', name: 'Fast Vocab 看图选词', tag: '词汇', desc: '看图片，从四个单词中选出正确的英文拼写。',
    play: function (mount) {
      run('Fast Vocab', mount, { title: 'Fast Vocab 看图选词', icon: '🔤', visual: true,
        render: function (body, item, words, done) {
          var opts = C.optionsFor(item, words, 4);
          body.innerHTML = '<p class="prompt">' + E(item.em) + ' 这是什么？</p><p class="subprompt">选出正确的英文单词</p><div class="opts" id="opts"></div><div class="feedback" id="fb"></div>';
          var box = document.getElementById('opts');
          opts.forEach(function (o) {
            box.appendChild(optCard(o, '<span style="font-size:18px;font-weight:600">' + E(o.w) + '</span>', function (b) {
              return function () { var ok = o.w === item.w; if (!ok) markWrong(b); done(ok); };
            }));
          });
        }, feedback: choiceFeedback });
    }});

  /* 3. Vocab Game - reveal image, click word */
  GAMES.push({ id: 'vocab-game', icon: '🃏', name: 'Vocab Game 翻牌识词', tag: '词汇', desc: '图片逐渐揭开，边看边猜，点击对应单词。',
    play: function (mount) {
      run('Vocab Game', mount, { title: 'Vocab Game 翻牌识词', icon: '🃏', delay: 900, visual: true,
        render: function (body, item, words, done) {
          var opts = C.optionsFor(item, words, 4);
          body.innerHTML = '<div class="reveal-box" id="rv">' + E(item.em) + '</div><div class="opts" id="opts"></div><div class="feedback" id="fb"></div>';
          var rv = document.getElementById('rv'), blur = 16;
          rv.style.setProperty('--blur', blur + 'px');
          var timer = setInterval(function () { blur -= 2; if (blur <= 0) { blur = 0; clearInterval(timer); } rv.style.setProperty('--blur', blur + 'px'); }, 130);
          var box = document.getElementById('opts');
          opts.forEach(function (o) {
            box.appendChild(optCard(o, '<span style="font-size:17px;font-weight:600">' + E(o.w) + '</span>', function (b) {
              return function () { clearInterval(timer); var ok = o.w === item.w; if (!ok) markWrong(b); done(ok); };
            }));
          });
        }, feedback: choiceFeedback });
    }});

  /* 5. Word Search - find word in letter grid */
  GAMES.push({ id: 'wordsearch', icon: '🔍', name: 'Word Search 单词搜索', tag: '拼写', desc: '在字母表中找出与图片对应的单词，横竖斜均可。',
    play: function (mount) {
      var words = C.pickWords(Math.min(6, qCount()), {});
      if (!words.length) { mount.innerHTML = '<div class="empty">没有可用词条</div>'; return; }
      var idx = 0, score = 0, correct = 0, wrongItems = [];
      function layout() {
        mount.innerHTML = C.gameHeader({ name: 'Word Search 单词搜索', icon: '🔍' }) + '<div class="game-body" id="gbody"></div>';
        C.bindGameHeader(layout); draw();
      }
      function draw() {
        if (idx >= words.length) return finish();
        var item = words[idx], size = 10;
        document.getElementById('statBox').innerHTML = C.statHTML(score, idx, words.length);
        C.setProgress(idx, words.length);
        var grid = [], i, j;
        for (i = 0; i < size; i++) { grid[i] = []; for (j = 0; j < size; j++) grid[i][j] = String.fromCharCode(65 + Math.floor(Math.random() * 26)); }
        var letters = item.w.replace(/[^a-zA-Z]/g, '').toLowerCase();
        if (letters.length > size) letters = letters.slice(0, size);
        var dirs = [[0,1],[1,0],[1,1],[0,-1],[-1,1]];
        var d = dirs[Math.floor(Math.random() * dirs.length)];
        var span = letters.length - 1;
        // compute safe start range for this direction so all letters stay inside grid
        var minR = d[0] > 0 ? 0 : (d[0] < 0 ? span : 0);
        var maxR = d[0] > 0 ? size - 1 - span : (d[0] < 0 ? size - 1 : size - 1);
        var minC = d[1] > 0 ? 0 : (d[1] < 0 ? span : 0);
        var maxC = d[1] > 0 ? size - 1 - span : (d[1] < 0 ? size - 1 : size - 1);
        if (minR > maxR) minR = maxR = 0;
        if (minC > maxC) minC = maxC = 0;
        var rr = minR + Math.floor(Math.random() * (maxR - minR + 1));
        var cc = minC + Math.floor(Math.random() * (maxC - minC + 1));
        for (i = 0; i < letters.length; i++) grid[rr + d[0] * i][cc + d[1] * i] = letters[i].toUpperCase();
        var html = '<p class="prompt">' + E(item.em) + ' 找到并点击字母，拼出单词</p><p class="subprompt">提示：' + letters.length + ' 个字母 · ' + E(item.z) + '</p>';
        html += '<div class="ws-grid" id="ws" style="grid-template-columns:repeat(' + size + ',30px)">';
        for (i = 0; i < size; i++) for (j = 0; j < size; j++) html += '<span data-r="' + i + '" data-c="' + j + '">' + grid[i][j] + '</span>';
        html += '</div><div class="feedback" id="fb"></div><div class="word-input" id="picked"></div>' +
          '<div style="text-align:center;margin-top:10px"><button class="btn" id="undoPick">↩ 撤销上一步</button> <span style="font-size:12px;color:var(--muted)">点已选字母也可取消</span></div>';
        document.getElementById('gbody').innerHTML = html;
        var picked = [], locked = false;
        function showPicked() {
          document.getElementById('picked').textContent = picked.map(function (x) { return x.textContent; }).join('').toUpperCase();
        }
        function unhit(sp) {
          sp.classList.remove('hit');
          var k = picked.indexOf(sp);
          if (k >= 0) picked.splice(k, 1);
          showPicked();
        }
        Array.prototype.forEach.call(document.querySelectorAll('#ws span'), function (sp) {
          sp.onclick = function () {
            if (locked) return;
            if (sp.classList.contains('hit')) { unhit(sp); return; }
            if (picked.length >= letters.length) return;
            sp.classList.add('hit'); picked.push(sp); showPicked();
            if (picked.length === letters.length) {
              locked = true;
              var ok = picked.map(function (x) { return x.textContent; }).join('') === letters;
              if (ok) { score += 10; correct++; } else { wrongItems.push(item); }
              document.getElementById('fb').className = 'feedback ' + (ok ? 'ok' : 'no');
              document.getElementById('fb').textContent = ok ? '✓ ' + item.w : '✗ 正确：' + item.w;
              C.speak(item.w);
              setTimeout(function () { idx++; draw(); }, 1000);
            }
          };
        });
        document.getElementById('undoPick').onclick = function () {
          if (locked || !picked.length) return;
          unhit(picked[picked.length - 1]);
        };
      }
      function finish() {
        C.recordResult('Word Search', score, words.length, correct, wrongItems);
        document.getElementById('gbody').innerHTML = '<div class="summary"><h2>🎉 完成</h2><div class="score-big">' + score + '</div><p>正确 ' + correct + '/' + words.length + '</p><button class="btn primary" id="againBtn">再来一局</button> <button class="btn" id="homeBtn">返回主页</button></div>';
        document.getElementById('againBtn').onclick = layout; document.getElementById('homeBtn').onclick = function () { C.navigate('#/'); };
      }
      layout();
    }});

  /* 6. Spelling Bee - type the word from emoji */
  GAMES.push({ id: 'spelling-bee', icon: '🐝', name: 'Spelling Bee 拼写蜜蜂', tag: '拼写', desc: '看图片，用键盘逐个字母拼出单词。',
    play: function (mount) {
      run('Spelling Bee', mount, { title: 'Spelling Bee 拼写蜜蜂', icon: '🐝', delay: 900,
        render: function (body, item, words, done) {
          var target = item.w.toLowerCase().replace(/[^a-z]/g, ''), typed = '';
          body.innerHTML = '<p class="prompt">' + E(item.em) + ' ' + E(item.z) + '</p><p class="subprompt">用键盘拼出英文单词</p>' +
            '<div class="letter-cells" id="cells"></div><div class="feedback" id="fb"></div>';
          function cells() {
            var h = '';
            for (var i = 0; i < target.length; i++) h += '<div class="cell ' + (i === typed.length ? 'blank' : '') + '">' + (typed[i] ? E(typed[i].toUpperCase()) : '') + '</div>';
            document.getElementById('cells').innerHTML = h;
          }
          cells();
          function key(e) {
            if (e.key === 'Backspace') { typed = typed.slice(0, -1); cells(); return; }
            if (/^[a-zA-Z]$/.test(e.key)) {
              typed += e.key.toLowerCase(); cells();
              if (typed.length === target.length) {
                document.removeEventListener('keydown', key);
                var ok = typed === target;
                document.getElementById('fb').className = 'feedback ' + (ok ? 'ok' : 'no');
                document.getElementById('fb').textContent = ok ? '✓ Correct!' : '✗ 正确：' + item.w;
                done(ok);
              }
            }
          }
          document.addEventListener('keydown', key);
          body._cleanup = function () { document.removeEventListener('keydown', key); };
        }, feedback: function () {} });
    }});

  /* 7. Hangman - guess letters */
  GAMES.push({ id: 'hangman', icon: '💀', name: 'Hangman 吊死鬼', tag: '拼写', desc: '猜字母拼单词，最多错 6 次，经典拼字游戏。',
    play: function (mount) {
      var words = C.pickWords(qCount(), {});
      if (!words.length) { mount.innerHTML = '<div class="empty">没有可用词条</div>'; return; }
      var idx = 0, score = 0, correct = 0, wrongItems = [];
      function layout() {
        mount.innerHTML = C.gameHeader({ name: 'Hangman 吊死鬼', icon: '💀' }) + '<div class="game-body" id="gbody"></div>';
        C.bindGameHeader(layout); draw();
      }
      function draw() {
        if (idx >= words.length) return finish();
        var item = words[idx], target = item.w.toLowerCase().replace(/[^a-z]/g, '');
        var guessed = [], mistakes = 0, maxMiss = 6;
        document.getElementById('statBox').innerHTML = C.statHTML(score, idx, words.length);
        C.setProgress(idx, words.length);
        var alpha = 'abcdefghijklmnopqrstuvwxyz'.split('');
        var html = '<p class="prompt">' + E(item.em) + ' ' + E(item.z) + '</p><p class="subprompt">猜出英文单词 · 错误 <span id="miss">0</span>/' + maxMiss + '</p>' +
          '<div style="font-size:44px" id="gallow">' + '🕸️' + '</div><div class="letter-cells" id="cells"></div><div class="keyboard" id="kb"></div><div class="feedback" id="fb"></div>';
        document.getElementById('gbody').innerHTML = html;
        function paint() {
          var h = '';
          for (var i = 0; i < target.length; i++) h += '<div class="cell">' + (guessed.indexOf(target[i]) >= 0 || !/[a-z]/.test(target[i]) ? E(target[i].toUpperCase()) : '') + '</div>';
          document.getElementById('cells').innerHTML = h;
          var kb = document.getElementById('kb'); kb.innerHTML = '';
          alpha.forEach(function (l) {
            var k = document.createElement('button'); k.className = 'key' + (guessed.indexOf(l) >= 0 ? ' used' : ''); k.textContent = l.toUpperCase();
            k.onclick = function () {
              if (guessed.indexOf(l) >= 0) return; guessed.push(l);
              if (target.indexOf(l) < 0) { mistakes++; document.getElementById('miss').textContent = mistakes; }
              paint();
              var solved = target.split('').every(function (c) { return guessed.indexOf(c) >= 0 || !/[a-z]/.test(c); });
              if (solved) end(true);
              else if (mistakes >= maxMiss) end(false);
            };
            kb.appendChild(k);
          });
        }
        function end(ok) {
          if (ok) { score += 10; correct++; } else { wrongItems.push(item); }
          document.getElementById('fb').className = 'feedback ' + (ok ? 'ok' : 'no');
          document.getElementById('fb').textContent = ok ? '✓ ' + item.w : '✗ 正确：' + item.w;
          document.getElementById('gallow').textContent = ok ? '🎉' : '💀';
          C.speak(item.w);
          setTimeout(function () { idx++; draw(); }, 1100);
        }
        paint();
      }
      function finish() {
        C.recordResult('Hangman', score, words.length, correct, wrongItems);
        document.getElementById('gbody').innerHTML = '<div class="summary"><h2>🎉 完成</h2><div class="score-big">' + score + '</div><p>正确 ' + correct + '/' + words.length + '</p><button class="btn primary" id="againBtn">再来一局</button> <button class="btn" id="homeBtn">返回主页</button></div>';
        document.getElementById('againBtn').onclick = layout; document.getElementById('homeBtn').onclick = function () { C.navigate('#/'); };
      }
      layout();
    }});

  /* 8. Anagrams - click letters to rebuild word */
  GAMES.push({ id: 'anagrams', icon: '🔀', name: 'Anagrams 字母重组', tag: '拼写', desc: '打乱的字母，按顺序点回正确的单词。',
    play: function (mount) {
      run('Anagrams', mount, { title: 'Anagrams 字母重组', icon: '🔀', delay: 850,
        render: function (body, item, words, done) {
          var target = item.w.toLowerCase().replace(/[^a-z]/g, ''), letters = C.shuffle(target.split(''));
          var picks = []; // { ch, bankIdx } —— 按填入顺序
          body.innerHTML = '<p class="prompt">' + E(item.em) + ' ' + E(item.z) + '</p><p class="subprompt">点击字母拼出单词，点已填字母可撤回</p>' +
            '<div class="letter-cells" id="cells"></div><div class="letter-bank" id="bank"></div>' +
            '<div style="text-align:center;margin-top:10px"><button class="btn" id="undoPick">↩ 撤销上一步</button></div><div class="feedback" id="fb"></div>';
          function paint() {
            var cells = '';
            for (var i = 0; i < target.length; i++) {
              var p = picks[i];
              cells += '<div class="cell' + (p ? ' picked' : '') + '" data-i="' + i + '">' + (p ? E(p.ch.toUpperCase()) : '') + '</div>';
            }
            var box = document.getElementById('cells'); box.innerHTML = cells;
            Array.prototype.forEach.call(box.querySelectorAll('.cell'), function (c) {
              c.onclick = function () { undoAt(+c.dataset.i); };
            });
            var bank = document.getElementById('bank'); bank.innerHTML = '';
            letters.forEach(function (l, i) {
              var b = document.createElement('button'); b.className = 'letter'; b.textContent = l.toUpperCase();
              var used = picks.some(function (p) { return p.bankIdx === i; });
              if (used) { b.dataset.used = '1'; b.style.opacity = '.3'; }
              b.onclick = function () {
                if (b.dataset.used) return;
                b.dataset.used = '1'; b.style.opacity = '.3';
                picks.push({ ch: l, bankIdx: i }); paint();
                if (picks.length === target.length) {
                  var ok = picks.map(function (x) { return x.ch; }).join('') === target;
                  document.getElementById('fb').className = 'feedback ' + (ok ? 'ok' : 'no');
                  document.getElementById('fb').textContent = ok ? '✓ Correct!' : '✗ 正确：' + item.w;
                  done(ok);
                }
              };
              bank.appendChild(b);
            });
          }
          function undoAt(i) {
            if (!picks[i]) return;
            var p = picks.splice(i, 1)[0];
            var bank = document.getElementById('bank');
            var b = bank.querySelectorAll('.letter')[p.bankIdx];
            if (b) { delete b.dataset.used; b.style.opacity = '1'; }
            document.getElementById('fb').textContent = '';
            paint();
          }
          document.getElementById('undoPick').onclick = function () { undoAt(picks.length - 1); };
          paint();
        }, feedback: function () {} });
    }});

  /* 9. Concentration - match emoji and word cards */
  GAMES.push({ id: 'concentration', icon: '🧠', name: 'Concentration 记忆配对', tag: '记忆', desc: '翻开卡片，把图片和英文单词配成一对。看不懂可点「译」查意思（不会自动记生词）。',
    play: function (mount) {
      var words = C.pickWords(Math.min(5, qCount()), { visual: true });
      if (words.length < 2) { mount.innerHTML = '<div class="empty">词条不足</div>'; return; }
      var byKey = {}; words.forEach(function (w) { byKey[w.w] = w; });
      var cards = [], first = null, lock = false, matched = 0, moves = 0, missed = {};
      words.forEach(function (w) { cards.push({ t: 'em', v: w.em, key: w.w }); cards.push({ t: 'w', v: w.w, key: w.w }); });
      cards = C.shuffle(cards);
      function layout() {
        mount.innerHTML = C.gameHeader({ name: 'Concentration 记忆配对', icon: '🧠', extra: '<span>步数 <b id="moves">0</b></span>' }) + '<div class="game-body" id="gbody"></div>';
        C.bindGameHeader(layout); draw();
      }
      // 卡片正面：内容 + 独立的「译」按钮（只查看，不写入生词库）
      function face(c) {
        return '<span class="cv">' + E(c.v) + '</span>' +
          '<button class="mem-tr" title="仅查看中文，不加入生词库">译</button>';
      }
      function bindTr(btn, key) {
        var tr = btn.querySelector('.mem-tr');
        if (!tr) return;
        tr.onclick = function (e) {
          e.stopPropagation();
          if (!btn.classList.contains('flipped') && !btn.classList.contains('matched')) return;
          var item = byKey[key], fb = document.getElementById('fb');
          if (item && fb) {
            fb.className = 'feedback';
            fb.innerHTML = '<b>' + E(item.w) + '</b> ' + E(item.z) + ' · ' + E(item.ex) +
              ' <span class="dim">' + E(item.exz) + '</span> <span class="tag-hint">仅查看 · 结束后可手动加入生词库</span>';
          }
        };
      }
      function draw() {
        var html = '<p class="prompt">翻开卡片，配对图片与单词 · 点「译」只看意思，不会自动记生词</p><div class="mem-grid" id="mem">';
        cards.forEach(function (c, i) { html += '<button class="mem-card" data-i="' + i + '">?</button>'; });
        html += '</div><div class="feedback" id="fb"></div>';
        document.getElementById('gbody').innerHTML = html;
        Array.prototype.forEach.call(document.querySelectorAll('.mem-card'), function (btn) {
          var i = +btn.dataset.i, c = cards[i];
          btn.innerHTML = '?';
          bindTr(btn, c.key);
          btn.onclick = function () {
            if (lock || btn.classList.contains('flipped') || btn.classList.contains('matched')) return;
            btn.classList.add('flipped');
            btn.innerHTML = face(c);
            bindTr(btn, c.key);
            C.speak(c.key);
            if (!first) { first = { i: i, key: c.key, btn: btn }; return; }
            moves++; document.getElementById('moves').textContent = moves;
            if (first.key === c.key) {
              first.btn.classList.add('matched'); btn.classList.add('matched'); first = null; matched++;
              if (matched === words.length) finish();
            } else {
              // 配错只标记待复习，不写入生词库
              missed[first.key] = true; missed[c.key] = true;
              var fb = document.getElementById('fb');
              if (fb) {
                fb.className = 'feedback no';
                fb.innerHTML = '✗ 不匹配：' + E(first.key) + ' / ' + E(c.key) + ' · 结束后可在词表里手动加入生词库';
              }
              lock = true;
              var a = first.btn, b = btn; first = null;
              setTimeout(function () {
                a.classList.remove('flipped'); a.innerHTML = '?'; b.classList.remove('flipped'); b.innerHTML = '?';
                bindTr(a, cards[+a.dataset.i].key); bindTr(b, cards[+b.dataset.i].key);
                lock = false;
              }, 900);
            }
          };
        });
        document.getElementById('moves').textContent = moves;
      }
      function finish() {
        var missKeys = Object.keys(missed), correct = words.length - missKeys.length;
        var score = Math.max(10, words.length * 20 - Math.max(0, moves - words.length) * 2 - missKeys.length * 3);
        var wrongItems = missKeys.map(function (k) { return byKey[k]; }).filter(Boolean);
        // 错题本照常记录（生词库完全由用户手动决定）
        C.recordResult('Concentration', score, words.length, correct, wrongItems);
        var PAGE_SIZE = 3, page = 0, pages = Math.max(1, Math.ceil(words.length / PAGE_SIZE));
        document.getElementById('gbody').innerHTML =
          '<div class="summary"><h2>🎉 全部配对成功</h2><div class="score-big">' + score + '</div>' +
          '<p>用了 ' + moves + ' 步 · 点英文旁的「译」看中文，觉得不会的点右侧加入生词库</p>' +
          '<div class="review-head">本局词表</div><div class="review-list" id="reviewList"></div>' +
          '<div class="review-pager" id="reviewPager"></div>' +
          '<div style="margin-top:18px"><button class="btn primary" id="againBtn">再来一局</button> <button class="btn" id="homeBtn">返回主页</button></div></div>';
        function bindReview() {
          var box = document.getElementById('reviewList');
          var inLib = {};
          C.newwords().forEach(function (x) { inLib[x.w] = true; });
          box.innerHTML = words.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(function (w, i) {
            var bad = !!missed[w.w], added = !!inLib[w.w];
            return '<div class="review-row' + (bad ? ' bad' : '') + '" data-i="' + (page * PAGE_SIZE + i) + '">' +
              '<div class="review-line">' +
              '<button class="mini-speak" data-w="' + E(w.w) + '">🔊</button>' +
              '<b>' + E(w.w) + '</b>' + (bad ? '<span class="need">配错过</span>' : '') +
              '<button class="tr-toggle" type="button">译</button>' +
              '<button class="add-nw' + (added ? ' added' : '') + '" data-w="' + E(w.w) + '">' +
              (added ? '✓ 已加入' : '＋ 加入生词库') + '</button>' +
              '</div>' +
              '<div class="review-detail" style="display:none">' +
              '<div class="rw-cn">' + E(w.z) + '</div>' +
              '<div class="rw-ex">' + E(w.ex || '') + '</div><div class="rw-exz">' + E(w.exz || '') + '</div>' +
              '</div></div>';
          }).join('');
          Array.prototype.forEach.call(box.querySelectorAll('.review-row'), function (row) {
            var tg = row.querySelector('.tr-toggle'), d = row.querySelector('.review-detail');
            tg.onclick = function (e) {
              e.stopPropagation();
              var open = d.style.display !== 'none';
              d.style.display = open ? 'none' : 'block';
              tg.textContent = open ? '译' : '收起';
              tg.classList.toggle('on', !open);
              row.classList.toggle('open', !open);
            };
            var sp = row.querySelector('.mini-speak');
            sp.onclick = function (e) { e.stopPropagation(); C.speak(sp.dataset.w); };
            var add = row.querySelector('.add-nw');
            if (!add.classList.contains('added')) {
              add.onclick = function (e) {
                e.stopPropagation();
                if (C.addNewWord(byKey[add.dataset.w])) {
                  add.textContent = '✓ 已在生词库'; add.classList.add('added');
                }
              };
            }
          });
          var pager = document.getElementById('reviewPager');
          pager.innerHTML = pages > 1
            ? '<button class="page-btn" id="prevReview"' + (page === 0 ? ' disabled' : '') + '>← 上一页</button>' +
              '<span class="page-num">' + (page + 1) + ' / ' + pages + '</span>' +
              '<button class="page-btn" id="nextReview"' + (page === pages - 1 ? ' disabled' : '') + '>下一页 →</button>'
            : '';
          var prev = document.getElementById('prevReview'), next = document.getElementById('nextReview');
          if (prev) prev.onclick = function () { if (page > 0) { page--; bindReview(); } };
          if (next) next.onclick = function () { if (page < pages - 1) { page++; bindReview(); } };
        }
        bindReview();
        document.getElementById('againBtn').onclick = layout; document.getElementById('homeBtn').onclick = function () { C.navigate('#/'); };
      }
      layout();
    }});

  /* 10. Reveal - blurred image clears, guess word */
  GAMES.push({ id: 'reveal', icon: '🪄', name: 'Reveal 渐进猜词', tag: '猜词', desc: '图片从模糊逐渐清晰，越早猜对得分越高。',
    play: function (mount) {
      run('Reveal', mount, { title: 'Reveal 渐进猜词', icon: '🪄', delay: 800, visual: true,
        extraStat: function () { return '<span class="timer">+奖励</span>'; },
        render: function (body, item, words, done) {
          var opts = C.optionsFor(item, words, 4), blur = 20;
          body.innerHTML = '<div class="reveal-box" id="rv">' + E(item.em) + '</div><div class="opts" id="opts"></div><div class="feedback" id="fb"></div>';
          var rv = document.getElementById('rv');
          rv.style.setProperty('--blur', blur + 'px');
          var timer = setInterval(function () { blur -= 1.2; if (blur <= 0) { blur = 0; clearInterval(timer); } rv.style.setProperty('--blur', blur + 'px'); }, 120);
          var box = document.getElementById('opts');
          opts.forEach(function (o) {
            box.appendChild(optCard(o, '<span style="font-size:17px;font-weight:600">' + E(o.w) + '</span>', function () {
              return function () { clearInterval(timer); done(o.w === item.w); };
            }));
          });
        }, feedback: choiceFeedback });
    }});

  /* 11. Reveal Friends - look at image, click matching word */
  GAMES.push({ id: 'reveal-friends', icon: '👫', name: 'Reveal Friends 看图识友', tag: '词汇', desc: '看图片提示，快速点出匹配的单词，适合双人比拼。',
    play: function (mount) {
      run('Reveal Friends', mount, { title: 'Reveal Friends 看图识友', icon: '👫', visual: true,
        render: function (body, item, words, done) {
          var opts = C.optionsFor(item, words, 5);
          body.innerHTML = '<div class="reveal-box" style="filter:none;cursor:pointer" id="big">' + E(item.em) + '</div><p class="subprompt">点击对应单词</p><div class="opts" id="opts"></div><div class="feedback" id="fb"></div>';
          document.getElementById('big').onclick = function () { C.speak(item.w); };
          var box = document.getElementById('opts');
          opts.forEach(function (o) {
            box.appendChild(optCard(o, '<span style="font-size:17px;font-weight:600">' + E(o.w) + '</span>', function (b) {
              return function () { var ok = o.w === item.w; if (!ok) markWrong(b); done(ok); };
            }));
          });
        }, feedback: choiceFeedback });
    }});

  /* 12. Describer - read sentence, pick image */
  GAMES.push({ id: 'describer', icon: '📖', name: 'Describer 读句选图', tag: '理解', desc: '读英文句子，选出句子描述的图片，训练阅读理解。',
    play: function (mount) {
      run('Describer', mount, { title: 'Describer 读句选图', icon: '📖', visual: true,
        render: function (body, item, words, done) {
          var opts = C.optionsFor(item, words, 4, true);
          body.innerHTML = '<p class="prompt" style="font-size:20px">' + E(item.ex) + '</p><p class="subprompt">选出句子对应的图片</p>' +
            '<div style="text-align:center;margin-bottom:16px"><button class="btn" id="au">🔊 听句子</button> <button class="btn" id="trSent">🌐 中英文双译</button>' +
            '<div class="tr-info" id="sentInfo" style="display:none;max-width:620px;margin:12px auto 0;text-align:left">' +
            '<div class="tr-ex">' + E(item.ex) + '</div><div class="tr-exz">' + E(item.exz) + '</div>' +
            '<div class="tr-word" style="margin-top:8px">' + E(item.w) + ' <span>' + E(item.z) + '</span></div></div></div>' +
            '<div class="opts" id="opts"></div><div class="feedback" id="fb"></div>';
          document.getElementById('au').onclick = function () { C.speak(item.ex); };
          var sentOn = false;
          document.getElementById('trSent').onclick = function () {
            sentOn = !sentOn;
            document.getElementById('sentInfo').style.display = sentOn ? 'block' : 'none';
            if (sentOn) C.addNewWord(item);
          };
          var box = document.getElementById('opts');
          opts.forEach(function (o) {
            box.appendChild(optCard(o, '<span class="em">' + E(o.em) + '</span>', function (b) {
              return function () { var ok = o.w === item.w; if (!ok) markWrong(b); done(ok); };
            }));
          });
        }, feedback: choiceFeedback });
    }});

  window.GAMES = GAMES;
  window.runGame = function (id, mount) {
    var g = GAMES.filter(function (x) { return x.id === id; })[0];
    if (g) g.play(mount); else mount.innerHTML = '<div class="empty">游戏不存在</div>';
  };
})();
