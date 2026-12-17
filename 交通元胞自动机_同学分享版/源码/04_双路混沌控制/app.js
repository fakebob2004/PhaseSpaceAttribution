'use strict';
(() => {
  const T = TwoRoute, $ = id => document.getElementById(id), form = $('settings');
  const fields = form.elements, end = T.ROUNDS;
  const percent = x => x > 0 && x < .0005 ? '<0.05%' : x < 1 && x > .9995 ? '>99.95%' : (100 * x).toFixed(1) + '%';
  let cfg, rows, turn, playing = false, progress = 0, first = null, background = null;
  const fixed = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const colors = {mint: '#64f6d6', gold: '#ffc275', grid: '#223548', sub: '#96acc0'};

  function surface(canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w*d) || canvas.height !== Math.round(h*d)) {
      canvas.width = Math.round(w*d);
      canvas.height = Math.round(h*d);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.font = '12px -apple-system, sans-serif';
    ctx.textBaseline = 'middle';
    return {ctx, w, h, d};
  }
  function segment(ctx, a, b, color, width = 1) {
    ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  }
  function point(ctx, [x, y], radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, radius, 0, 2*Math.PI); ctx.fill();
  }
  function write(ctx, text, x, y, align = 'center', color = colors.sub) {
    ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(text, x, y);
  }

  // This layer is a separate long, uncontrolled orbit. The marker and tail
  // below always come from the selected replay.
  function natural(w, h, d, X, Y, span) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w*d);
    canvas.height = Math.round(h*d);
    const ctx = canvas.getContext('2d');
    ctx.scale(d, d); ctx.textBaseline = 'middle'; ctx.font = '11px ui-monospace, monospace';
    canvas.span = span;
    for (let i = -3; i <= 3; i++) {
      const value = i * Math.round(span / 3.75);
      const c = i ? colors.grid : '#385168';
      segment(ctx, [X(value), 10], [X(value), h - 24], c);
      segment(ctx, [36, Y(value)], [w - 9, Y(value)], c);
      write(ctx, value, X(value), h - 10);
      write(ctx, value, 25, Y(value), 'right');
    }
    write(ctx, 'zₙ', 3, 7, 'left');
    write(ctx, 'zₙ₋₁', w - 2, h - 10, 'right');
    const palette = ['#857af8','#9485ff','#a495ff','#8fafff','#61ccff','#4db2ea','#458bef','#5574ce'];
    let state = T.initial(913), lag = 0;
    ctx.globalAlpha = .38;
    for (let i = 0; i < 70000; i++) {
      const next = T.step(state);
      ctx.fillStyle = palette[Math.max(0, Math.min(7, Math.floor((lag+16)/4)))];
      ctx.fillRect(X(state.z) - .58, Y(next.z) - .58, 1.16, 1.16);
      lag = state.z; state = next;
    }
    return canvas;
  }

  function drawPhase() {
    const {ctx, w, h, d} = surface($('phase'));
    const start = Math.max(0, turn - 10);
    const peak = Math.max(...rows.slice(start, turn).map(r => Math.max(Math.abs(r.prevZ), Math.abs(r.z))));
    const span = peak <= 14.6 ? 15 : 15 * Math.ceil((peak + 1)/15);
    const X = z => 35 + (w - 45) * (z + span)/(2*span);
    const Y = z => 9 + (h - 33) * (span - z)/(2*span);
    const pos = s => [X(s.prevZ), Y(s.z)];
    if (!background || background.span !== span || background.width !== ctx.canvas.width || background.height !== ctx.canvas.height)
      background = natural(w, h, d, X, Y, span);
    ctx.drawImage(background, 0, 0, w, h);
    const targets = T.orbit.map((s,i) => [X(T.orbit[(i+3)%4].z), Y(s.z)]);
    ctx.setLineDash([4, 6]);
    targets.forEach((p, i) => segment(ctx, p, targets[(i+1)%4], '#ffc27599', 1.2));
    ctx.setLineDash([]);
    for (let i = start; i < turn; i++) {
      const p = pos(rows[i]);
      const alpha = (i - start + 1)/(turn - start);
      ctx.globalAlpha = alpha * .85;
      if (i > start) segment(ctx, pos(rows[i-1]), p, colors.mint, 1.6);
      point(ctx, p, 2.8, colors.mint);
    }
    ctx.globalAlpha = 1;
    targets.forEach(([x,y], i) => {
      point(ctx, [x,y], 6.5, colors.gold);
      point(ctx, [x,y], 3.8, '#192535');
      const side = i === 2 || i === 3 ? 1 : -1;
      const label = [x + side*17, y + (i === 3 || i === 0 ? 12 : -12)];
      point(ctx, label, 9, '#533d27');
      write(ctx, i + 1, ...label, 'center', colors.gold);
    });
    const p = pos(rows[turn - 1]);
    point(ctx, p, 15, '#64f6d62e');
    ctx.strokeStyle = colors.mint; ctx.lineWidth = 1.4; ctx.stroke();
    point(ctx, p, 4, colors.mint);
    point(ctx, p, 1.8, '#ecfffc');
  }

  function drawHistory() {
    const {ctx, w, h} = surface($('history'));
    const n = w < 520 ? 26 : 56, start = Math.max(1, turn - n + 1);
    const X = t => 42 + (w - 55)*(t - start)/(n - 1);
    const Y = v => 11 + (h - 32)*(1 - v);
    for (const v of [0, .5, 1]) {
      segment(ctx, [42, Y(v)], [w-8, Y(v)], colors.grid);
      write(ctx, 100*v + '%', 33, Y(v), 'right');
    }
    for (let t = start; t < start+n; t++) {
      if (t % (w < 520 ? 5 : 8) === 0 || t === 1) write(ctx, t, X(t), h - 7);
      if (t === cfg.release || t === cfg.departure) {
        ctx.setLineDash([2, 3]);
        segment(ctx, [X(t), 1], [X(t), Y(0)], '#bdb6ff');
        ctx.setLineDash([]);
      }
      if (t <= turn && rows[t-1].u) point(ctx, [X(t), 4], 3, colors.gold);
    }
    for (const field of ['base', 'y']) {
      const baseline = field === 'base';
      ctx.setLineDash(baseline ? [4,3] : []);
      ctx.lineJoin = 'round'; ctx.lineWidth = baseline ? 1.4 : 2.2;
      ctx.strokeStyle = baseline ? '#96a5be' : colors.mint;
      ctx.beginPath();
      for (let t = start; t <= turn; t++) ctx.lineTo(X(t), Y(rows[t-1][field]));
      ctx.stroke();
    }
    point(ctx, [X(turn), Y(rows[turn-1].y)], 4, colors.mint);
  }

  // Moving marks illustrate shares only. Pre-sample both paths, so animation
  // never has to recompute SVG geometry or re-run a simulation.
  const cars = ['upper', 'lower'].map((id, route) => {
    const path = $(id), length = path.getTotalLength();
    const points = Array.from({length: 360}, (_, i) => path.getPointAtLength(i * length / 360));
    const dots = Array.from({length: 22}, () => {
      const node = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      node.setAttribute('r', 3.6);
      node.setAttribute('fill', route ? '#b4a5ff' : colors.mint);
      $('cars').append(node);
      return node;
    });
    return {dots, points};
  });

  function drawCars(time) {
    const x = rows[turn-1].y;
    cars.forEach(({dots, points}, route) => {
      const count = Math.round(22 * (route ? 1-x : x));
      dots.forEach((dot, i) => {
        if (i >= count) { dot.style.display = 'none'; return; }
        const index = Math.floor(24 + 310 * ((i/count + time/4200) % 1));
        dot.style.display = '';
        dot.setAttribute('cx', points[index].x);
        dot.setAttribute('cy', points[index].y);
      });
    });
  }

  const set = (id, text) => { $(id).textContent = text; };
  function render() {
    const r = rows[turn-1], trip = rows[cfg.departure-1];
    set('lock', r.laps ? '连续跟踪 ' + r.laps + ' 圈' : turn >= cfg.release || !cfg.limit ? '自由演化' : '等待连续命中');
    set('phaseNo', r.phase < 0 ? '目标范围外' : '第 ' + (r.phase+1) + ' 点附近');
    set('splitA', 'A 路　' + percent(r.y));
    set('splitB', 'B 路　' + percent(1-r.y));
    set('action', r.u ? (r.u > 0 ? 'B → A　' : 'A → B　') + percent(Math.abs(r.u)) : r.reason);
    set('pulseCount', '已干预 ' + r.pulses + ' 次　·　第 ' + turn + ' 轮');
    set('advice', cfg.source === 'trip' ? '未接入' : (r.t === cfg.reverse ? '已反转 · ' : '推荐 ') + r.advice);
    const elapsed = seconds => Math.floor(seconds/60) + '分' + String(seconds % 60).padStart(2,'0') + '秒';
    set('lastTrip', cfg.source === 'nav' ? '未接入' : !r.lastRoute ? '暂无记录' :
      r.lastRoute + ' · ' + elapsed(r.lastSeconds));
    set('reverse', cfg.reverse ? '还原第 ' + cfg.reverse + ' 轮推荐' : '反转本轮推荐');
    set('estimate', r.estimate == null ? '样本不足' : percent(r.estimate));
    const route = trip.route;
    set('tripTitle', '第 ' + cfg.departure + ' 轮回看 · ' + route + ' 路行程');
    const duration = v => elapsed(T.trip(route, v, 1).seconds);
    $('result').innerHTML = '无改道 <b>' + duration(trip.base) + '</b>　当前方案 <b>' + duration(trip.y) + '</b>';
    set('round', String(turn).padStart(3,'0') + ' / ' + end);
    $('scrub').value = turn;
    $('step').disabled = turn === end;
    $('first').disabled = !first;
    $('release').disabled = cfg.release > end || !cfg.limit;
    $('cut').disabled = !cfg.limit || (turn === T.defaults.release && cfg.release === T.defaults.release);
    set('cut', cfg.release === T.defaults.release ? '从此轮撤控' : '恢复撤控时间');
    drawPhase(); drawHistory(); drawCars(0);
  }

  function play(active) {
    playing = active; progress = 0;
    set('play', playing ? '暂停' : '播放');
  }
  function seek(t) {
    play(false); turn = Math.max(1, Math.min(t, end)); render();
  }
  function restart(t = turn) {
    if (!form.reportValidity()) return;
    cfg = {...T.defaults, release: cfg.release, reverse: cfg.reverse};
    for (const field of fields) cfg[field.name] = ['source','target','personal'].includes(field.name) ? field.value : Number(field.value);
    fields.precision.disabled = fields.personal.disabled = cfg.source === 'nav';
    rows = T.run(cfg);
    first = rows.find(r => r.u);
    seek(t);
  }
  function reset() {
    cfg = {...T.defaults};
    for (const field of fields) field.value = cfg[field.name];
    $('speed').value = '3';
    restart(1);
    if (first) seek(first.t);
    play(!fixed);
  }
  function toggle() {
    if (turn === end) seek(1);
    play(!playing);
  }
  $('play').onclick = toggle;
  $('step').onclick = () => seek(turn+1);
  $('first').onclick = () => seek(first.t);
  $('toTrip').onclick = () => seek(cfg.departure);
  $('release').onclick = () => seek(cfg.release - 4);
  $('reverse').onclick = () => {
    cfg.reverse = cfg.reverse ? 0 : turn;
    restart();
  };
  $('cut').onclick = () => {
    cfg.release = cfg.release === T.defaults.release ? turn : T.defaults.release;
    restart();
  };
  $('scrub').oninput = event => seek(Number(event.target.value));
  $('reset').onclick = reset;
  $('help').onclick = () => { play(false); $('about').showModal(); };
  form.onchange = () => restart();
  form.onsubmit = event => event.preventDefault();
  document.addEventListener('keydown', e => {
    if (e.target.closest('input, select, dialog') || $('about').open) return;
    if (e.code === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); toggle(); }
    if (e.code === 'ArrowRight') seek(turn+1);
    if (e.code === 'ArrowLeft') seek(turn-1);
  });
  $('export').onclick = () => {
    const keys = Object.keys(rows[0]);
    const out = [[...Object.keys(cfg), ...keys].join(',')];
    for (const r of rows) out.push([...Object.values(cfg), ...keys.map(k => r[k])].join(','));
    const url = URL.createObjectURL(new Blob(['\ufeff'+out.join('\n')], {type:'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url; link.download = '双路控制-' + cfg.source + '-' + cfg.seed + '.csv';
    link.click(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  };
  let last = 0;
  function tick(time) {
    if (playing && !document.hidden) {
      progress += Math.min(160, time-last)*Number($('speed').value)/1000;
      if (progress >= 1) {
        turn = Math.min(end, turn + Math.floor(progress));
        progress %= 1; render();
        if (turn === end) play(false);
      }
      if (!fixed) drawCars(time);
    }
    last = time; requestAnimationFrame(tick);
  }
  reset();
  const resize = new ResizeObserver(() => { drawPhase(); drawHistory(); });
  resize.observe($('phase'));
  resize.observe($('history'));
  requestAnimationFrame(tick);
})();
