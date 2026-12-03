/* Home page, record page, routing */
(function () {
  'use strict';
  var C = window.Core, E = C.esc;

  function home(mount) {
    var cats = window.CATEGORIES || [], st = C.state;
    var curCat = st.cats.length ? st.cats[0] : '';
    var catOpts = '<option value=""' + (curCat === '' ? ' selected' : '') + '>全部主题</option>' + cats.map(function (c) {
      return '<option value="' + E(c.key) + '"' + (curCat === c.key ? ' selected' : '') + '>' + E(c.name) + '</option>';
    }).join('');
    mount.innerHTML = C.headerHTML('home') +
      '<div class="wrap">' +
      '<div class="page-head"><h1>🎮 英语学习游戏</h1><p>听音、看图、拼写、猜词——把背单词变成游戏。全部离线可用，题库持续扩充中。</p></div>' +
      '<div class="toolbar">' +
      '<label>主题</label><select id="catSel">' + catOpts + '</select>' +
      '<label>每局题数</label><select id="cntSel">' + [5, 8, 12, 16, 20].map(function (n) { return '<option' + (st.count === n ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>' +
      '<label>语速</label><select id="speedSel"><option value="fast"' + (st.settings.speed === 'fast' ? ' selected' : '') + '>正常</option><option value="slow"' + (st.settings.speed === 'slow' ? ' selected' : '') + '>慢速</option></select>' +
      '<label>发音</label><select id="soundSel"><option value="1"' + (st.settings.sound ? ' selected' : '') + '>开</option><option value="0"' + (!st.settings.sound ? ' selected' : '') + '>关</option></select>' +
      '<span class="chip">📚 词库 <b id="poolN">' + C.pool().length + '</b> 词</span>' +
      '<button class="btn" id="clearSel">全部主题</button>' +
      '</div>' +
      '<div class="grid" id="grid"></div>' +
      '<div class="pager" id="pager"></div>' +
      '</div>';
    C.bindHeader();

    var catSel = document.getElementById('catSel');
    function sync() {
      st.cats = catSel.value ? [catSel.value] : [];
      st.count = +document.getElementById('cntSel').value;
      st.settings.speed = document.getElementById('speedSel').value;
      st.settings.sound = document.getElementById('soundSel').value === '1';
      C.save();
      document.getElementById('poolN').textContent = C.pool().length;
    }
    catSel.onchange = sync; document.getElementById('cntSel').onchange = sync;
    document.getElementById('speedSel').onchange = sync; document.getElementById('soundSel').onchange = sync;
    document.getElementById('clearSel').onclick = function () {
      catSel.value = ''; sync();
    };

    var grid = document.getElementById('grid');
    var PAGE_SIZE = 6, page = 1;
    var pages = Math.max(1, Math.ceil(window.GAMES.length / PAGE_SIZE));
    function paintGrid() {
      grid.innerHTML = '';
      window.GAMES.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).forEach(function (g) {
        var b = document.createElement('button'); b.className = 'game-card';
        b.innerHTML = '<div class="ic">' + E(g.icon) + '</div><h3>' + E(g.name) + '</h3><p>' + E(g.desc) + '</p>' +
          '<div class="meta"><span class="badge">' + E(g.tag) + '</span><span>点击开始 →</span></div>';
        b.onclick = function () { C.navigate('#/game/' + g.id); };
        grid.appendChild(b);
      });
      var pager = document.getElementById('pager');
      pager.innerHTML = '<button class="btn" id="prevPage"' + (page <= 1 ? ' disabled' : '') + '>← 上一页</button>' +
        '<span class="page-info">第 <b>' + page + '</b> / ' + pages + ' 页</span>' +
        '<button class="btn" id="nextPage"' + (page >= pages ? ' disabled' : '') + '>下一页 →</button>';
      document.getElementById('prevPage').onclick = function () { if (page > 1) { page--; paintGrid(); } };
      document.getElementById('nextPage').onclick = function () { if (page < pages) { page++; paintGrid(); } };
    }
    paintGrid();
  }

  function record(mount) {
    var st = C.state, tab = 'history';
    mount.innerHTML = C.headerHTML('record') + '<div class="wrap">' +
      '<div class="page-head"><h1>📊 学习记录</h1><p>记录每一局的成绩、错词与收藏，按成员分别保存。</p></div>' +
      '<div class="tabs"><button class="tab on" data-t="history">最近成绩</button><button class="tab" data-t="newword">生词库</button><button class="tab" data-t="wrong">错题本</button><button class="tab" data-t="fav">收藏词</button><button class="tab" data-t="member">成员管理</button></div>' +
      '<div id="panel"></div></div>';
    C.bindHeader();
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      t.onclick = function () { tab = t.dataset.t;
        Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (x) { x.classList.toggle('on', x === t); }); paint();
      };
    });
    function paint() {
      var p = document.getElementById('panel'), h = C.history(), w = C.wrong(), f = C.fav(), nw = C.newwords();
      if (tab === 'newword') {
        if (!nw.length) { p.innerHTML = '<div class="panel empty">生词库是空的。在游戏卡片下方点「🌐 中英文双译」即可查看释义并自动收入生词库。</div>'; return; }
        p.innerHTML = '<div class="panel"><h3>生词库（' + nw.length + '）</h3><p style="color:var(--muted);font-size:13px">点击「中英文双译」查看释义时自动收录。点 🔊 听发音。</p>' +
          '<table><thead><tr><th>单词</th><th>释义</th><th>例句</th><th>主题</th><th></th></tr></thead><tbody>' +
          nw.map(function (x, i) { return '<tr><td>' + E(x.em || '') + ' <b>' + E(x.w) + '</b></td><td>' + E(x.z || '') + '</td><td>' + E(x.ex || '') + '<br><span style="color:var(--muted)">' + E(x.exz || '') + '</span></td><td>' + E(x.c || '') + '</td><td><button class="btn" data-i="' + i + '" style="padding:4px 8px">🔊</button></td></tr>'; }).join('') +
          '</tbody></table></div>';
        Array.prototype.forEach.call(p.querySelectorAll('tbody button'), function (b) { b.onclick = function () { C.speak(nw[+b.dataset.i].w); }; });
      } else if (tab === 'history') {
        if (!h.length) { p.innerHTML = '<div class="panel empty">还没有成绩，去玩一局吧！</div>'; return; }
        var totalC = 0, totalQ = 0;
        h.slice(0, 100).forEach(function (x) { totalC += x.correct || 0; totalQ += x.total || 0; });
        p.innerHTML = '<div class="panel"><h3>累计概览</h3><div class="row" style="display:flex;gap:30px"><div>总局数 <b>' + h.length + '</b></div><div>总正确率 <b>' + (totalQ ? Math.round(totalC / totalQ * 100) : 0) + '%</b></div><div>累计答对 <b>' + totalC + '</b> 题</div></div></div>' +
          '<div class="panel"><h3>最近 100 局</h3><table><thead><tr><th>时间</th><th>游戏</th><th>得分</th><th>正确</th></tr></thead><tbody>' +
          h.slice(0, 100).map(function (x) { return '<tr><td>' + new Date(x.at).toLocaleString('zh-CN') + '</td><td>' + E(x.game) + '</td><td><b>' + x.score + '</b></td><td>' + x.correct + '/' + x.total + '</td></tr>'; }).join('') +
          '</tbody></table></div>';
      } else if (tab === 'wrong') {
        if (!w.length) { p.innerHTML = '<div class="panel empty">错题本是空的，继续保持！</div>'; return; }
        p.innerHTML = '<div class="panel"><h3>错题本（' + w.length + '）</h3><button class="btn primary" id="practiceWrong">只练错题</button><table><thead><tr><th>单词</th><th>释义</th><th>主题</th><th>来源</th><th></th></tr></thead><tbody>' +
          w.slice(0, 200).map(function (x, i) { return '<tr><td>' + E(x.em) + ' <b>' + E(x.w) + '</b></td><td>' + E(x.z) + '</td><td>' + E(x.c) + '</td><td>' + E(x.game) + '</td><td><button class="btn" data-i="' + i + '" style="padding:4px 8px">🔊</button></td></tr>'; }).join('') +
          '</tbody></table></div>';
        document.getElementById('practiceWrong').onclick = function () { C.navigate('#/game/fast-vocab'); };
        Array.prototype.forEach.call(p.querySelectorAll('tbody button'), function (b) { b.onclick = function () { C.speak(w[+b.dataset.i].w); }; });
      } else if (tab === 'fav') {
        if (!f.length) { p.innerHTML = '<div class="panel empty">还没有收藏词。游戏中把词加入收藏后会显示在这里。</div>'; return; }
        var list = C.allWords().filter(function (x) { return f.indexOf(x.w) >= 0; });
        p.innerHTML = '<div class="panel"><h3>收藏词（' + f.length + '）</h3><table><thead><tr><th>单词</th><th>释义</th><th>例句</th><th></th></tr></thead><tbody>' +
          list.map(function (x) { return '<tr><td>' + E(x.em) + ' <b>' + E(x.w) + '</b></td><td>' + E(x.z) + '</td><td>' + E(x.ex) + '</td><td><button class="btn" data-w="' + E(x.w) + '" style="padding:4px 8px">🔊</button></td></tr>'; }).join('') +
          '</tbody></table></div>';
        Array.prototype.forEach.call(p.querySelectorAll('tbody button'), function (b) { b.onclick = function () { C.speak(b.dataset.w); }; });
      } else {
        p.innerHTML = '<div class="panel"><h3>成员管理</h3><p style="color:var(--muted)">当前成员：<b>' + E(st.member) + '</b></p>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' + st.members.map(function (m) { return '<span class="chip">' + E(m) + (m === st.member ? ' ✓' : '') + '</span>'; }).join('') + '</div>' +
          '<div style="margin-top:18px;display:flex;gap:8px"><input id="newM" class="btn" placeholder="新成员名字" style="border:1px solid var(--line)"><button class="btn primary" id="addM">添加</button></div></div>';
        document.getElementById('addM').onclick = function () { var n = document.getElementById('newM').value; if (C.addMember(n)) C.render(); };
      }
    }
    paint();
  }

  function game(mount, parts) {
    var id = parts[0];
    mount.innerHTML = C.headerHTML('game') + '<div class="wrap"><div id="gameMount"></div></div>';
    C.bindHeader();
    window.runGame(id, document.getElementById('gameMount'));
  }

  C.register('home', home);
  C.register('record', record);
  C.register('game', game);
  document.addEventListener('DOMContentLoaded', function () {
    C.start(document.getElementById('app'));
  });
})();
