/* Headless balance harness — runs the real engine in a VM */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const src = path.join(__dirname, '..', 'src');
const code = ['data.js', 'engine.js'].map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('\n');

const harness = `
const R = (n) => Math.floor(Math.random() * n);
const pickBloc = () => BLOCIDS[R(BLOCIDS.length)];
const pickType = () => SEAT_TYPES[R(SEAT_TYPES.length)].id;
const pickAxis = () => AXES[R(AXES.length)];
const sign = () => Math.random() < 0.5 ? -1 : 1;

function playOne(preset, difficulty, choose) {
  const G = newGame({ preset, difficulty, party: 'Test', candidate: 'T' });
  let guard = 0;
  while (G.phase !== 'results' && guard++ < 400) {
    if (G.phase === 'action') {
      const opts = ACTIONS.filter(a => canRun(G, a));
      const a = choose(G, opts);
      if (a.pick === 'bloc') doAction(G, a.id, { bloc: pickBloc() });
      else if (a.pick === 'type') doAction(G, a.id, { type: pickType() });
      else if (a.pick === 'axis') doAction(G, a.id, { axis: pickAxis(), dir: sign() });
      else doAction(G, a.id);
      G.phase = 'actionout';
    } else if (G.phase === 'actionout') {
      if (G.currentEvent) G.phase = 'event';
      else advanceWeek(G);
    } else if (G.phase === 'event') {
      resolveEvent(G, R(G.currentEvent.opts.length));
      G.phase = 'eventout';
    } else if (G.phase === 'eventout') {
      advanceWeek(G);
    } else if (G.phase === 'debate') {
      debateAnswer(G, R(3));
      G.phase = 'debateout';
    } else if (G.phase === 'debateout') {
      if (G.debateIndex < DEBATE.length - 1) { G.debateIndex++; G.phase = 'debate'; }
      else advanceWeek(G);
    } else break;
  }
  if (G.phase !== 'results') throw new Error('stuck in phase ' + G.phase + ' week ' + G.week);
  const res = runElection(G);
  return { counts: res.counts, nat: res.national, turnout: res.turnout, gains: res.gains.length, losses: res.losses.length, trust: G.trust, unity: G.unity };
}

function report(name, results) {
  const seats = results.map(r => r.counts.you).sort((a, b) => a - b);
  const mean = seats.reduce((a, b) => a + b, 0) / seats.length;
  const maj = results.filter(r => r.counts.you >= MAJORITY).length / results.length;
  const vote = results.reduce((a, r) => a + r.nat.you, 0) / results.length;
  const pct = (p) => seats[Math.floor(p * (seats.length - 1))];
  console.log(
    name.padEnd(26),
    'mean', mean.toFixed(1).padStart(5),
    '| p10', String(pct(.1)).padStart(3),
    '| med', String(pct(.5)).padStart(3),
    '| p90', String(pct(.9)).padStart(3),
    '| max', String(seats[seats.length - 1]).padStart(3),
    '| majority', (maj * 100).toFixed(0).padStart(2) + '%',
    '| vote', vote.toFixed(1) + '%'
  );
}

const randomChoose = (G, opts) => opts[R(opts.length)];
const balancedChoose = (G, opts) => {
  const pri = { target: 5, tour: 3, media: 3, fund: 4, canvass: 3, ads: 2, policy: 1, prep: 2, oppo: 1, party: 2, poll: 1, rest: 2 };
  if (G.energy < 25) { const r = opts.find(a => a.id === 'rest'); if (r) return r; }
  if (G.funds < 25) { const f = opts.find(a => a.id === 'fund'); if (f) return f; }
  let best = opts[0], bs = -1;
  for (const a of opts) { const s = (pri[a.id] || 1) * (0.6 + Math.random() * 0.8); if (s > bs) { bs = s; best = a; } }
  return best;
};

for (const preset of ['centre', 'left', 'right', 'market']) {
  const res = [];
  for (let i = 0; i < 120; i++) res.push(playOne(preset, 'normal', balancedChoose));
  report('balanced/' + preset, res);
}
console.log('');
for (const preset of Object.keys(PRESETS)) {
  const res = [];
  for (let i = 0; i < 120; i++) res.push(playOne(preset, 'normal', randomChoose));
  report('random/' + preset, res);
}
console.log('');
{
  const res = [];
  for (let i = 0; i < 120; i++) res.push(playOne('centre', 'brutal', balancedChoose));
  report('balanced/brutal', res);
}
{
  const res = [];
  for (let i = 0; i < 120; i++) res.push(playOne('centre', 'easy', balancedChoose));
  report('balanced/easy', res);
}
console.log('\\nbase seats', JSON.stringify(SEAT_COUNTS_BASE));
const g = newGame({ preset: 'centre', difficulty: 'normal', party: 'X', candidate: 'Y' });
console.log('start poll-of-polls', JSON.stringify(pollAverage(g)));
console.log('start true', JSON.stringify(nationalTrue(g)));
console.log('start projection', JSON.stringify(seatProjection(g).counts));
`;

const ctx = vm.createContext({ console, Math, JSON });
vm.runInContext(code + harness, ctx, { filename: 'landslide.js' });
