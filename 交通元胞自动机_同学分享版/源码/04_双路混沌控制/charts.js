'use strict';
const RouteCharts = (() => {
  const T = TwoRoute;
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

  return {colors, surface, segment, point, write, natural};
})();
