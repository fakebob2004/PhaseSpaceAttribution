'use strict';
(() => {
  const W = Commute, T = TwoRoute, $ = id => document.getElementById(id);
  const {colors, surface, segment, point, write, natural} = RouteCharts;
  const form = $('settings'), fields = form.elements;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const set = (id, text) => { $(id).textContent = text; };
  const clock = s => Math.floor(s/60) + '分' + String(s%60).padStart(2,'0') + '秒';
  const delta = s => s === 0 ? '相同' : (s > 0 ? '省 ' : '多用 ') + (Math.abs(s) < 60 ? Math.abs(s)+'秒' : clock(Math.abs(s)));
  const ride = c => c.extra ? '第 ' + c.when + ' 轮打车走 ' + c.extra : '不打车';
  const percent = x => (100*x).toFixed(1) + '%';
  let experiment, cfg, decision, chosen, rows, turn, background, offset;
  let playing = false, elapsed = 0, stopAt = T.ROUNDS, last = 0;

  function drawPhase() {
    const {ctx,w,h,d} = surface($('phase'));
    const X = z => 35 + (w-45)*(z+15)/30;
    const Y = z => 9 + (h-33)*(15-z)/30;
    if (!background || background.width !== ctx.canvas.width || background.height !== ctx.canvas.height)
      background = natural(w,h,d,X,Y,15);
    ctx.drawImage(background,0,0,w,h);
    const trail = rows.slice(Math.max(0,turn-8),turn);
    for (const base of [true,false]) {
      const color = base ? colors.gold : colors.mint;
      const pos = r => base ? [X(r.basePrevZ), Y(r.baseZ)] : [X(r.prevZ),Y(r.z)];
      ctx.setLineDash(base ? [5,5] : []);
      trail.forEach((row,i) => {
        ctx.globalAlpha = (i+1)/trail.length;
        if (i) segment(ctx,pos(trail[i-1]),pos(row),color,base ? 1.5 : 2);
        point(ctx,pos(row),base ? 3.6 : 2.6,color);
      });
      ctx.setLineDash([]);
      const p = pos(trail.at(-1));
      point(ctx,p,base ? 9 : 5.5,color);
      point(ctx,p,base ? 7 : 2.5,'#101d2c');
    }
  }

  function drawHistory() {
    const {ctx,w,h} = surface($('history'));
    const n = w < 520 ? 13 : 25;
    offset = Math.max(1,Math.min(T.ROUNDS-n+1,turn-Math.floor(n/2)));
    const dx = (w-68)/(n-1);
    const X = t => 48+(t-offset)*dx;
    const Y = seconds => 12+(h-33)*(1740-seconds)/1200;
    ctx.save();
    ctx.beginPath(); ctx.rect(36,0,w-36,h); ctx.clip();
    ctx.fillStyle = '#8e81ff32';
    ctx.fillRect(X(cfg.departure)-dx*.45,0,dx*(decision.end-cfg.departure+.9),h-17);
    if (chosen.when) {
      write(ctx,'打车',X(chosen.when),7,'center',colors.gold);
      segment(ctx,[X(chosen.when),15],[X(chosen.when),h-20],'#ffbc755a');
    }
    segment(ctx,[X(chosen.t),11],[X(chosen.t),h-20],colors.mint);
    write(ctx,'出发',X(chosen.t),7,'center',colors.mint);
    ctx.restore();
    for (const min of [10,19,28]) {
      segment(ctx,[36,Y(60*min)],[w-8,Y(60*min)],colors.grid);
      write(ctx,min+'分',31,Y(60*min),'right');
    }
    const slice = rows.slice(offset-1,offset+n-1);
    for (const key of ['baseline','duration']) {
      const base = key === 'baseline', color = base ? colors.gold : colors.mint;
      ctx.setLineDash(base ? [4,4] : []);
      const pos = row => [X(row.t),Y(row[key])];
      slice.forEach((row,i) => {
        if (i) segment(ctx,pos(slice[i-1]),pos(row),color,base ? 1.7 : 2);
        point(ctx,pos(row),base ? 3.6 : 2.6,color);
      });
      ctx.setLineDash([]);
    }
    slice.forEach((row,i) => {
      if (i%2 === 0 || w > 1020) write(ctx,row.t,X(row.t),h-6);
    });
    segment(ctx,[X(turn),0],[X(turn),h-18],'#e4f7ff99');
    point(ctx,[X(turn),Y(rows[turn-1].duration)],5,'#fff');
  }

  const paths = ['upper','lower'].map((id,i) => {
    const path = $(id), length = path.getTotalLength();
    const points = Array.from({length:360},(_,j) => path.getPointAtLength(j*length/360));
    const dots = Array.from({length:20}, () => {
      const dot = document.createElementNS('http://www.w3.org/2000/svg','circle');
      dot.setAttribute('r',3);
      dot.setAttribute('fill',i ? '#b6a7ff' : colors.mint);
      $('cars').append(dot);
      return dot;
    });
    return {points,dots};
  });

  function drawRoad(progress) {
    const r = rows[turn-1];
    for (const [i, {points,dots}] of paths.entries()) {
      const route = i ? 'B' : 'A';
      const n = Math.round(20*(i ? 1-r.x : r.x));
      const seconds = W.time(route,r.x,r.extra,cfg.demand);
      dots.forEach((dot,j) => {
        dot.style.display = j<n ? '' : 'none';
        if (j>=n) return;
        const p = points[Math.floor(24+310*((j/n+progress*600/seconds)%1))];
        dot.setAttribute('cx',p.x); dot.setAttribute('cy',p.y);
      });
    }
    const extra = r.extra && turn!==chosen.t;
    const route = extra ? r.extra : chosen.route;
    $('me').style.display = turn===chosen.t || extra ? '' : 'none';
    $('me').querySelector('text').textContent = extra ? '+1' : '我';
    const p = paths[route==='A'?0:1].points[Math.floor(32+296*progress)];
    $('me').setAttribute('transform','translate('+p.x+' '+p.y+')');
  }

  function drawMatrix() {
    const table = $('matrix');
    table.replaceChildren();
    $('ranking').open = false;
    $('ranking').hidden = !decision.candidates.length;
    if (!decision.candidates.length) { set('matrixKey',''); return; }
    const top = table.insertRow();
    const headers = ['打车 ↓　出发 →'];
    for (let t = cfg.departure; t <= decision.end; t++) headers.push('第 '+t+' 轮');
    for (const name of headers) {
      const cell = document.createElement('th');
      cell.textContent=name;
      top.append(cell);
    }
    const calls = [null];
    if (decision.firstCall!==null) {
      for (let t=decision.firstCall;t<=decision.lastCall;t++) calls.push(t);
    }
    for (const when of calls) {
      const tr=table.insertRow();
      tr.insertCell().textContent = when === null ? '不打车' : '第 '+when+' 轮';
      for (let t=cfg.departure;t<=decision.end;t++) {
        const cell=tr.insertCell();
        const options=decision.candidates.filter(c=>c.t===t && c.when===when);
        if (!options.length) { cell.textContent='—'; continue; }
        const best=options.reduce((a,b)=>a.seconds<=b.seconds ? a : b);
        const minutes=Math.floor(best.seconds/60);
        cell.textContent=minutes+':'+String(best.seconds%60).padStart(2,'0');
        cell.title=ride(best)+'，我走 '+best.route+' 路';
        cell.style.backgroundColor='hsl('+Math.round(167-140*(best.seconds-600)/1080)+' 45% 22%)';
        if (best===chosen) cell.className='picked';
      }
    }
    set('matrixKey','青色较快，橙色较慢，亮框为当前方案。横线表示打车太晚。'+
      (cfg.mode==='manual' ? '指定打车时，不打车一行只作对照。' : ''));
  }

  function summary() {
    const {at, usual, saved, passiveTime} = experiment;
    const start = rows[decision.start-1];
    const improvement = cfg.mode === 'passive' ? usual - at.duration : saved;
    set('planTitle', '第 '+decision.start+' 轮决定 · '+ride(chosen));
    set('choice','第 '+chosen.t+' 轮出发，走 '+chosen.route+' 路');
    set('usual',clock(usual)); set('baseline',clock(at.baseline)); set('actual',clock(at.duration));
    set('savingTitle',cfg.mode==='passive' ? '相比平时' : '只算打车的影响');
    set('saving',delta(improvement)); $('saving').classList.toggle('loss',improvement<0);
    set('period',decision.end===cfg.departure ? '固定第 '+cfg.departure+' 轮' : '第 '+cfg.departure+'–'+decision.end+' 轮可走');
    set('navTitle','第 '+start.t+' 轮导航');
    set('advice',cfg.source==='trip' ? '未接入' : '推荐 '+start.advice);
    set('lastTrip',cfg.source==='nav' ? '未接入' : !start.lastRoute ? '暂无记录' : start.lastRoute+' · '+clock(start.lastSeconds));
    set('prediction',chosen.seconds===null ? '观测不足，采用最早可行时刻' : '决策时预计用时 '+clock(chosen.seconds));
    set('timeTitle','走 '+chosen.route+' 路的耗时 · 事后回看');
    const labels = [fields.source,fields.personal,fields.precision].filter(f=>!f.disabled).map(f=>f.selectedOptions[0].textContent);
    set('observations',labels.join(' / ')+'　·　种子 '+cfg.seed+'　·　第 '+decision.start+' 轮规划');
    $('order').disabled = !chosen.extra;
    set('tripTitle',usual===at.duration ? '与平时用时相同' : '相比平时'+delta(usual-at.duration));
    const speed = 100*(at.baseline/at.duration-1);
    const speedText = saved ? '同路平均速度'+(speed>0?'提高':'降低')+Math.abs(speed).toFixed(1)+'%' : '同轮同路速度不变';
    set('result',speedText+'　·　只挑时机和路线需 '+clock(passiveTime));
    set('explanation',chosen.seconds===null ? '观测不足，没有可用的耗时预测。' :
      '依据第 '+start.t+' 轮可见的信息预测。行是打车时刻，列是我的出发时刻。每格显示该组合下最短的预计用时（分、秒）。');
    drawMatrix();
    const body=$('choices'); body.replaceChildren();
    for (const c of [...decision.candidates].sort((a,b)=>a.seconds-b.seconds)) {
      const tr=body.insertRow();
      if (c===chosen) tr.className='chosen';
      for (const value of [ride(c),'第 '+c.t+' 轮',c.route,clock(c.seconds)]) tr.insertCell().textContent=value;
    }
  }

  function render() {
    const r = rows[turn-1];
    set('turn','第 '+turn+' 轮');
    set('phaseNo',turn===chosen.t ? '我出发' : (turn>chosen.t?'出发后 ':'出发前 ')+Math.abs(turn-chosen.t)+' 轮');
    set('splitA','A 路　'+percent(r.x));
    set('splitB','B 路　'+percent(1-r.x));
    set('action',turn===chosen.t ? '我走 '+chosen.route+' · '+clock(r.duration) : r.extra ?
      '打车走 '+r.extra+' 路' : turn===decision.start ? '确定出行计划' : '车流自然演化');
    set('pulseCount','第 '+turn+' 轮　·　导航推荐 '+r.advice);
    set('round',String(turn).padStart(3,'0')+' / '+T.ROUNDS);
    $('step').disabled=turn===T.ROUNDS;
    $('scrub').value=turn;
    drawPhase(); drawHistory(); drawRoad(.5);
  }

  function pause() {
    playing=false; elapsed=0; set('play','播放');
  }
  function seek(t) {
    pause(); turn=Math.min(T.ROUNDS,Math.max(1,t)); render();
  }
  function play(until=T.ROUNDS) {
    if (turn===T.ROUNDS) seek(1);
    stopAt=until; playing=true; set('play','暂停');
  }
  function showIssue(message) {
    set('issue',message);
    $('issue').hidden=!message;
    $('settings').classList.toggle('invalid',!!message);
    $('export').disabled=!!message;
  }
  function calculate() {
    pause();
    const passive = fields.mode.value==='passive';
    for (const control of $('taxiBox').querySelectorAll('input,select,button')) control.disabled=passive;
    fields.precision.disabled=fields.source.value==='nav';
    fields.demand.disabled=passive;
    for (const button of form.querySelectorAll('[data-step]')) {
      const field=fields[button.dataset.field], value=Number(field.value)+Number(button.dataset.step);
      button.disabled=field.disabled || value<Number(field.min) || value>Number(field.max);
    }
    if (!form.checkValidity()) {
      const field = form.querySelector(':invalid');
      showIssue(field.validationMessage);
      return;
    }
    const options={};
    for (const f of fields) if (f.name)
      options[f.name]=f.type==='number' || typeof W.defaults[f.name]==='number' ? Number(f.value) : f.value;
    if (passive) options.taxi=null;
    try {
      experiment=W.run(options);
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
      showIssue(e.message);
      return;
    }
    showIssue('');
    ({cfg,decision,rows}=experiment); chosen=decision.chosen;
    if (cfg.mode==='once' && decision.firstCall===null) {
      set('issue','这个范围内打车太晚，本次只比较不打车的方案。');
      $('issue').hidden=false;
    }
    summary(); seek(chosen.t);
  }
  function preset(options) {
    const manual={mode:'manual',taxi:356,taxiRoute:'B'};
    for (const [key,value] of Object.entries({...W.defaults,...manual,...options})) fields[key].value=value;
    calculate();
  }
  $('history').onclick = e => {
    const w=$('history').clientWidth;
    const i = Math.round((e.offsetX-48)*(w<520?12:24)/(w-68));
    seek(offset+i);
  };
  $('reset').onclick=()=>preset({});
  $('joint').onclick=()=>preset({mode:'once',taxi:354,taxiFlex:6,taxiRoute:'auto',flex:3});
  $('wait').onclick=()=>preset({mode:'passive',flex:2});
  $('miss').onclick=()=>preset({mode:'once',taxi:354,taxiFlex:5,taxiRoute:'auto',seed:114});
  $('start').onclick=()=>seek(decision.start);
  $('order').onclick=()=>seek(chosen.when);
  $('toTrip').onclick=()=>seek(chosen.t);
  $('replay').onclick=()=>{seek(decision.start);play(Math.min(chosen.t+3,T.ROUNDS));};
  $('scrub').oninput=e=>seek(Number(e.target.value));
  $('play').onclick=()=>playing ? pause() : play();
  $('step').onclick=()=>seek(turn+1);
  $('help').onclick=()=>{pause();$('about').showModal();};
  $('alternatives').onclick=()=>{pause();$('compare').showModal();};
  form.oninput=calculate;
  form.onclick=e=>{
    const button=e.target.closest('button[data-step]');
    if(!button) return;
    const field=fields[button.dataset.field];
    field.stepUp(Number(button.dataset.step)); calculate();
  };
  form.onsubmit=e=>e.preventDefault();
  document.addEventListener('keydown',e=>{
    if(form.classList.contains('invalid') || e.target.closest('input,select,button,dialog,summary') || document.querySelector('dialog[open]'))return;
    if(e.code==='Space'){e.preventDefault();$('play').click();}
    if(e.code==='ArrowRight')seek(turn+1);
    if(e.code==='ArrowLeft')seek(turn-1);
  });
  $('export').onclick=()=>{
    const data=rows.map(r=>({...cfg, decisionRound:decision.start, chosenTime:chosen.t, chosenRoute:chosen.route,
      predicted:chosen.seconds, chosenExtra:chosen.extra, extraRound:chosen.when, ...r}));
    const csv=[Object.keys(data[0]).join(','),...data.map(r=>Object.values(r).join(','))].join('\n');
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
    link.download='通勤窗口-'+cfg.seed+'.csv'; link.click(); setTimeout(()=>URL.revokeObjectURL(link.href),1500);
  };
  // The race has its own elapsed-time clock. Rounds in the return map
  // have no physical duration, so a route replay never advances the map.
  let raceFrame;
  function race() {
    pause();
    cancelAnimationFrame(raceFrame);
    const passive = cfg.mode==='passive';
    const a = passive ? experiment.usual : experiment.at.baseline;
    const b = experiment.at.duration;
    const usualRoad = cfg.personal==='alternate' ? (cfg.departure%2 ? 'A' : 'B') : cfg.personal;
    set('raceDetail',passive ? '比较按习惯出发与自己挑选的时机和路线。' : '固定同一轮、同一路，比较提前打车的影响。');
    set('reference',passive ? '平时 · 第 '+cfg.departure+' 轮走 '+usualRoad : '不打车 · 第 '+chosen.t+' 轮走 '+chosen.route);
    set('selected','本次 · 第 '+chosen.t+' 轮走 '+chosen.route);
    set('raceResult','行程时间'+delta(a-b));
    const start = performance.now();
    function animate(now) {
      const seconds = reduced ? Math.max(a,b) : Math.max(0,(now-start)*.18);
      for (const [id,duration] of [['base',a],['my',b]]) {
        $(id+'Marker').style.left = 100*Math.min(1,seconds/duration)+'%';
        set(id+'Clock',(seconds>=duration ? '已到达　' : '')+clock(Math.min(duration,Math.floor(seconds))));
      }
      if (seconds<Math.max(a,b)) raceFrame=requestAnimationFrame(animate);
    }
    if (!$('raceView').open) $('raceView').showModal();
    animate(start);
  }
  $('again').onclick=$('race').onclick=race;
  $('raceView').onclose=()=>cancelAnimationFrame(raceFrame);

  function tick(now) {
    const dt=Math.min(160,now-last);
    if (playing && !document.hidden) {
      elapsed+=dt*Number($('speed').value)/1000;
      if(elapsed>=1) {
        elapsed%=1; turn++; render();
        if(turn>=stopAt)pause();
      }
      if (!reduced) drawRoad(elapsed);
    }
    last=now; requestAnimationFrame(tick);
  }
  preset({});
  const resize=new ResizeObserver(()=>{drawPhase();drawHistory();});
  resize.observe($('phase')); resize.observe($('history'));
  requestAnimationFrame(tick);
})();
