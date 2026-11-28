/* Strategy experiments: how much does skill buy you? */
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = path.join(__dirname, '..', 'src');
const code = ['data.js', 'engine.js'].map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('\n');

const harness = `
const R = n => Math.floor(Math.random() * n);

function run(strategy, preset, difficulty, n) {
  const seats = [], votes = [], maj = [];
  for (let i = 0; i < n; i++) {
    const G = newGame({ preset, difficulty, party: 'T', candidate: 'T' });
    let guard = 0;
    while (G.phase !== 'results' && guard++ < 500) {
      if (G.phase === 'action') {
        const a = strategy(G, ACTIONS.filter(x => canRun(G, x)));
        if (!a) { G.phase = 'actionout'; continue; }
        if (a.pick === 'bloc') doAction(G, a.id, { bloc: bestBloc(G) });
        else if (a.pick === 'type') doAction(G, a.id, { type: bestType(G) });
        else if (a.pick === 'axis') { const m = bestMove(G); doAction(G, a.id, m); }
        else doAction(G, a.id);
        G.phase = 'actionout';
      } else if (G.phase === 'actionout') { if (G.currentEvent) G.phase = 'event'; else advanceWeek(G); }
      else if (G.phase === 'event') { resolveEvent(G, pickBestEvent(G)); G.phase = 'eventout'; }
      else if (G.phase === 'eventout') advanceWeek(G);
      else if (G.phase === 'debate') { debateAnswer(G, 0); G.phase = 'debateout'; }
      else if (G.phase === 'debateout') { if (G.debateIndex < DEBATE.length - 1) { G.debateIndex++; G.phase = 'debate'; } else advanceWeek(G); }
      else break;
    }
    const res = runElection(G);
    seats.push(res.counts.you); votes.push(res.national.you);
    maj.push(res.counts.you >= MAJORITY ? 1 : 0);
  }
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  const sorted = seats.slice().sort((a, b) => a - b);
  return { mean: mean(seats), med: sorted[Math.floor(n / 2)], p90: sorted[Math.floor(n * 0.9)], vote: mean(votes), maj: 100 * mean(maj) };
}

function proj(G) { return seatProjection(G); }

function bestType(G) {
  const p = proj(G);
  const score = {};
  for (const r of p.rows) {
    if (r.winner === 'you') continue;
    const gap = Math.max(r.v.granger, r.v.vale) - r.v.you;
    if (gap < 9) score[r.seat.type] = (score[r.seat.type] || 0) + (9 - gap);
  }
  const e = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
  return e ? e[0] : 'lawn';
}
function bestBloc(G) {
  const t = bestType(G);
  const mix = SEAT_TYPE_BY_ID[t].mix;
  return Object.entries(mix).sort((a, b) => b[1] - a[1])[0][0];
}
function bestMove(G) {
  // greedy: try each axis/direction, score by projected seats + polling
  let best = { axis: 'econ', dir: 1 }, bestScore = -1e9;
  for (const ax of AXES) for (const dir of [-1, 1]) {
    const old = G.pos[ax];
    G.pos[ax] = Math.max(-2, Math.min(2, old + dir));
    if (G.pos[ax] === old) { G.pos[ax] = old; continue; }
    const p = seatProjection(G).counts.you;
    const v = nationalTrue(G).you;
    G.pos[ax] = old;
    const sc = p * 2 + v;
    if (sc > bestScore) { bestScore = sc; best = { axis: ax, dir }; }
  }
  return best;
}
function pickBestEvent(G) {
  const ev = G.currentEvent;
  let best = 0, bs = -1e9;
  ev.opts.forEach((o, i) => {
    const f = o.fx || {};
    let sc = (f.trust || 0) * 0.4 + (f.unity || 0) * 0.35 + (f.momentum || 0) * 2.5 + (f.funds || 0) * 0.25 + (f.energy || 0) * 0.2;
    if (f.warm) for (const k in f.warm) sc += f.warm[k] * 9;
    if (sc > bs) { bs = sc; best = i; }
  });
  return best;
}

const strategies = {
  doNothing: (G, opts) => opts.find(a => a.id === 'rest'),
  allAds: (G, opts) => opts.find(a => a.id === 'ads') || opts.find(a => a.id === 'fund') || opts.find(a => a.id === 'rest'),
  allTarget: (G, opts) => opts.find(a => a.id === 'target') || opts.find(a => a.id === 'rest'),
  allPolicy: (G, opts) => opts.find(a => a.id === 'policy') || opts.find(a => a.id === 'rest'),
  humanish: (G, opts) => {
    if (G.energy < 30) return opts.find(a => a.id === 'rest');
    if (G.funds < 20) return opts.find(a => a.id === 'fund');
    if (G.week % 5 === 0 && G.trust < 55) return opts.find(a => a.id === 'media');
    if (G.unity < 40) return opts.find(a => a.id === 'party');
    if (G.week === 20 && G.prep < 2) return opts.find(a => a.id === 'prep');
    if (G.week % 3 === 0) return opts.find(a => a.id === 'target') || opts.find(a => a.id === 'tour');
    return opts.find(a => a.id === 'tour') || opts.find(a => a.id === 'ads');
  },
  smart: (G, opts) => {
    if (G.energy < 28) return opts.find(a => a.id === 'rest');
    if (G.funds < 22) return opts.find(a => a.id === 'fund');
    if (G.week === 21 && G.prep < 1) return opts.find(a => a.id === 'prep');
    if (G.trust < 42) return opts.find(a => a.id === 'media');
    if (G.unity < 40) return opts.find(a => a.id === 'party');
    const m = bestMove(G);
    const gain = (() => { const o = G.pos[m.axis]; G.pos[m.axis] = Math.max(-2, Math.min(2, o + m.dir)); const g = seatProjection(G).counts.you; G.pos[m.axis] = o; return g; })();
    if (gain > proj(G).counts.you) return opts.find(a => a.id === 'policy');
    if (G.spendWeek < 20) return opts.find(a => a.id === 'ads') || opts.find(a => a.id === 'target');
    return opts.find(a => a.id === 'target') || opts.find(a => a.id === 'media');
  }
};

for (const [name, fn] of Object.entries(strategies)) {
  for (const preset of ['centre', 'left']) {
    const r = run(fn, preset, 'normal', 80);
    console.log(name.padEnd(11), preset.padEnd(7), 'mean', r.mean.toFixed(1).padStart(5), 'med', String(r.med).padStart(3), 'p90', String(r.p90).padStart(3), 'vote', r.vote.toFixed(1) + '%', 'maj', r.maj.toFixed(0) + '%');
  }
}
`;

const ctx = vm.createContext({ console, Math, JSON });
vm.runInContext(code + harness, ctx, { filename: 'landslide.js' });
