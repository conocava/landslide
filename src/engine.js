/* ============================================================
   LANDSLIDE — engine v2 (realistic campaign model)
   ------------------------------------------------------------
   Systems:
   · 120 constituencies with incumbent holder, last-election
     shares, marginality and turnout.
   · Support modelled per voter bloc; campaign movement is applied
     as a swing from the last election, not an absolute reset.
   · Published polls with sample error, house effects and a
     poll-of-polls average — you never see the true number.
   · Statutory weekly spending limit, party unity, newspaper
     endorsements, incumbency, ground-game turnout effects.
   · Election night: declaration by declaration, seats changing
     hands, swing and turnout.
   ============================================================ */

const WEEKS = 30;
const TOTAL_SEATS = 120;
const MAJORITY = 61;
let ANCHOR_COST = 0.11;    // cost of drifting from your members' instincts
let WARM_SCALE = 0.45;     // persuasion sensitivity (events are authored in these units)
let WARM_CAP = 0.135;      // ceiling on bloc-level persuasion
const SPEND_LIMIT = 45;      // £k reported in any single week
const SPEND_TOTAL = 340;     // £k permitted across the regulated campaign period
const OVERSPEND_FINE = 60;   // £k, plus the reputation
const STAFF_COST = 5;        // £k per week overheads

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function gauss(rng, sd) {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) * sd;
}

const BLOCS_BY_ID = {};
BLOCS.forEach(b => BLOCS_BY_ID[b.id] = b);

/* ---------------- last election ---------------- */
const LAST_NATIONAL = { you: 35.4, granger: 36.8, vale: 21.6, other: 6.2 };

const SEAT_PLAN = {
  foundry: [['granger', 13], ['you', 7], ['vale', 2], ['other', 2]],
  fen:     [['granger', 13], ['you', 5], ['vale', 2], ['other', 2]],
  lawn:    [['granger', 10], ['you', 13], ['vale', 4], ['other', 1]],
  harbour: [['you', 10], ['vale', 7], ['granger', 1]],
  campus:  [['vale', 5], ['you', 4], ['other', 1]],
  glass:   [['vale', 10], ['you', 6], ['granger', 2]]
};

const SEAT_TYPE_BY_ID = {};
SEAT_TYPES.forEach(t => SEAT_TYPE_BY_ID[t.id] = t);

const SEATS = (() => {
  const out = [];
  const rng = mulberry32(20261128);
  const SUFFIX = ['', ' North', ' South', ' East', ' West', ' Central', ' Upper', ' Lower'];
  const parties = ['you', 'granger', 'vale', 'other'];
  let n = 0;

  for (const t of SEAT_TYPES) {
    const plan = [];
    for (const [p, c] of SEAT_PLAN[t.id]) for (let i = 0; i < c; i++) plan.push(p);
    // shuffle deterministically so holders are spread across the type
    for (let i = plan.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [plan[i], plan[j]] = [plan[j], plan[i]];
    }

    for (let i = 0; i < t.count; i++) {
      const holder = plan[i];
      // preliminary strength: national prior shaped by the seat's bloc mix
      const raw = {};
      let tot = 0;
      for (const p of parties) {
        const a = LAST_NATIONAL[p];
        let mixAffinity = 0;
        for (const b of BLOCIDS) mixAffinity += (t.mix[b] || 0) * (BLOCS_BY_ID[b].base[p] || 0);
        raw[p] = a * (0.55 + 0.9 * mixAffinity) * (0.9 + rng() * 0.2);
        tot += raw[p];
      }
      for (const p of parties) raw[p] = 100 * raw[p] / tot;

      // order, then force the holder into first place by a realistic margin
      const order = parties.slice().sort((x, y) => raw[y] - raw[x]);
      const margin = 0.4 + Math.pow(rng(), 1.7) * 11;   // 0.4 – 11.4 pts
      const shares = {};
      const win = raw[holder];
      const rest = parties.filter(p => p !== holder);
      const restTotal = rest.reduce((s, p) => s + raw[p], 0);
      const second = Math.max(...rest.map(p => raw[p]));
      const winnerShare = Math.min(62, Math.max(win, second) + margin);
      shares[holder] = winnerShare;
      const left = 100 - winnerShare;
      for (const p of rest) shares[p] = left * (raw[p] / restTotal);

      const runnerUp = rest.sort((x, y) => shares[y] - shares[x])[0];
      const place = t.places[i % t.places.length];
      const suf = SUFFIX[Math.floor(i / t.places.length) % SUFFIX.length];

      out.push({
        id: n++, type: t.id, name: place + suf, mix: t.mix,
        holder, shares, runnerUp,
        margin: shares[holder] - shares[runnerUp],
        turnout: 0.58 + 0.16 * (t.mix.suburb || 0) + 0.12 * (t.mix.business || 0) + rng() * 0.05,
        jitter: (rng() - 0.5) * 2.4
      });
    }
  }
  out.sort((a, b) => a.margin - b.margin);
  return out;
})();

const SEAT_COUNTS_BASE = SEATS.reduce((a, s) => (a[s.holder]++, a), { you: 0, granger: 0, vale: 0, other: 0 });

/* ---------------- support model ---------------- */
function blocPropensity(G, party, blocId) {
  const b = BLOCS_BY_ID[blocId];
  const pos = party === 'you' ? G.pos : RIVALS[party].pos;
  let num = 0, den = 0;
  for (const ax of AXES) { num += b.sal[ax] * Math.abs(pos[ax] - b.ideal[ax]); den += b.sal[ax]; }
  const appeal = clamp(1 - num / (4 * den), 0, 1);
  let s = 0.055 + 0.62 * Math.pow(appeal, 1.75);
  if (party === 'you') {
    s += (G.warm[blocId] || 0);
    const drift = platformDistance(G.pos, G.memberPos);
    s *= (0.97 + G.trust / 1200) * (1 + G.momentum * 0.010) * (1 - ANCHOR_COST * drift);
    s *= (1 - 0.05 * (G.posMoves || 0) / 12);   // no fixed beliefs is a cost
  } else {
    s *= G.rivals[party].aura;
  }
  return Math.max(0.005, s);
}

function blocShares(G) {
  // shares of each bloc between the three parties (plus other), all summing to 1
  const out = {};
  for (const b of BLOCIDS) {
    const raw = {
      you: blocPropensity(G, 'you', b),
      granger: blocPropensity(G, 'granger', b),
      vale: blocPropensity(G, 'vale', b)
    };
    const other = 0.07 * (raw.you + raw.granger + raw.vale);
    const tot = raw.you + raw.granger + raw.vale + other;
    out[b] = {};
    for (const p of ['you', 'granger', 'vale']) out[b][p] = raw[p] / tot;
    out[b].other = other / tot;
  }
  return out;
}

function nationalModel(G) {
  const cur = blocShares(G);
  const shares = { you: 0, granger: 0, vale: 0, other: 0 };
  let tw = 0;
  for (const b of BLOCS) {
    const w = b.weight * (b.turnout + (G.turnout[b.id] || 0) * 0.5);
    tw += w;
    for (const p of ['you', 'granger', 'vale', 'other']) shares[p] += w * cur[b.id][p];
  }
  for (const p in shares) shares[p] = 100 * shares[p] / tw;
  return shares;
}

function nationalTrue(G) {
  const cur = nationalModel(G);
  const base = G.baseModel;
  const shares = {};
  let tot = 0;
  for (const p of ['you', 'granger', 'vale', 'other']) {
    shares[p] = Math.max(0.4, LAST_NATIONAL[p] + (cur[p] - base[p]));
    tot += shares[p];
  }
  for (const p in shares) shares[p] = 100 * shares[p] / tot;
  return shares;
}

function seatSwing(G) {
  const cur = blocShares(G), ref = G.ref;
  const seatSwingByType = {};
  for (const t of SEAT_TYPES) {
    const s = { you: 0, granger: 0, vale: 0, other: 0 };
    for (const b of BLOCIDS) {
      const mix = t.mix[b] || 0;
      if (!mix) continue;
      for (const p of ['you', 'granger', 'vale', 'other']) {
        s[p] += 100 * mix * (cur[b][p] - ref[b][p]);
      }
    }
    seatSwingByType[t.id] = s;
  }
  return seatSwingByType;
}

/* ---------------- seats ---------------- */
function seatVotes(G, typeSwing) {
  return SEATS.map(s => {
    const sw = typeSwing[s.type];
    const v = {};
    for (const p of ['you', 'granger', 'vale', 'other']) {
      v[p] = s.shares[p] + sw[p] + (p === s.holder ? 1.1 : 0) + (p === 'you' ? (G.local[s.type] || 0) : 0);
      v[p] = Math.max(0.4, v[p]);
    }
    const tot = v.you + v.granger + v.vale + v.other;
    for (const p in v) v[p] = 100 * v[p] / tot;
    let win = 'other', best = -1;
    for (const p of ['you', 'granger', 'vale', 'other']) if (v[p] > best) { best = v[p]; win = p; }
    return { seat: s, v, winner: win };
  });
}

function seatProjection(G) {
  const typeSwing = seatSwing(G);
  const rows = seatVotes(G, typeSwing);
  const counts = { you: 0, granger: 0, vale: 0, other: 0 };
  let gains = 0, holds = 0, losses = 0;
  const flips = [];
  for (const r of rows) {
    counts[r.winner]++;
    if (r.winner === r.seat.holder) { if (r.seat.holder === 'you') holds++; }
    else if (r.winner === 'you') { gains++; flips.push(r); }
    else if (r.seat.holder === 'you') { losses++; flips.push(r); }
  }
  const targets = {};
  for (const r of rows) {
    const needs = Math.abs(r.v.you - Math.max(r.v.granger, r.v.vale));
    if (r.winner !== 'you' && needs < 7) {
      targets[r.seat.type] = (targets[r.seat.type] || 0) + 1;
    }
  }
  return { counts, gains, holds, losses, rows, flips, targets };
}

/* ---------------- polling ---------------- */
const POLLSTERS = [
  { name: 'Verity Research', n: 1800, house: { you: 0.4, granger: -0.3, vale: 0.2 } },
  { name: 'Kesteven Polling', n: 1500, house: { you: -0.6, granger: 0.5, vale: 0.1 } },
  { name: 'Bramwell & Co', n: 2200, house: { you: 0.1, granger: 0.2, vale: -0.4 } },
  { name: 'Sentinel Panel', n: 1250, house: { you: -0.2, granger: -0.6, vale: 0.7 } }
];

function makePoll(G) {
  const t = nationalTrue(G);
  const pl = POLLSTERS[Math.floor(G.rng() * POLLSTERS.length)];
  const sd = Math.sqrt(0.25 / pl.n) * 100 * 0.8;
  const p = {};
  for (const k of ['you', 'granger', 'vale', 'other']) {
    p[k] = clamp(t[k] + (pl.house[k] || 0) + (G.pollBias[k] || 0) + gauss(G.rng, sd), 0.5, 70);
  }
  const tot = p.you + p.granger + p.vale + p.other;
  for (const k in p) p[k] = 100 * p[k] / tot;
  return {
    week: G.week, firm: pl.name, n: pl.n,
    moe: +(100 * 1.96 * Math.sqrt(0.25 / pl.n)).toFixed(1),
    fieldwork: `W${Math.max(1, G.week - 1)}–W${G.week}`,
    ...p
  };
}

function pollAverage(G) {
  const recent = G.polls.filter(p => p.week >= G.week - 2);
  if (!recent.length) return null;
  const out = { you: 0, granger: 0, vale: 0, other: 0 };
  let wsum = 0;
  for (const p of recent) {
    const w = p.n * (1 - 0.25 * (G.week - p.week));
    wsum += w;
    for (const k in out) out[k] += p[k] * w;
  }
  for (const k in out) out[k] = out[k] / wsum;
  out.moe = +(Math.sqrt(recent.reduce((s, p) => s + Math.pow(p.moe, 2), 0)) / recent.length).toFixed(1);
  out.count = recent.length;
  return out;
}

/* ---------------- effects ---------------- */
function applyFx(G, fx) {
  const d = [];
  const push = (label, delta, good, bloc) => { if (delta) d.push({ label, delta, good, bloc }); };

  if (fx.trust) { const b = G.trust; G.trust = clamp(G.trust + fx.trust, 0, 100); push('Trust', Math.round(G.trust - b), fx.trust > 0); }
  if (fx.unity) { const b = G.unity; G.unity = clamp(G.unity + fx.unity, 0, 100); push('Unity', Math.round(G.unity - b), fx.unity > 0); }
  if (fx.funds) { G.funds = Math.max(0, G.funds + fx.funds); push('Cash', fx.funds, fx.funds > 0); }
  if (fx.momentum) { G.momentum = clamp(G.momentum + fx.momentum, -6, 6); push('Momentum', +fx.momentum.toFixed(1), fx.momentum > 0); }

  if (fx.warm) {
    for (const k in fx.warm) {
      const raw = fx.warm[k] * WARM_SCALE;      // share points within the bloc
      const cur = G.warm[k] || 0;
      // diminishing returns: the nearer a bloc is to its ceiling, the less each push is worth
      const room = cur > 0 ? Math.max(0, 1 - cur / WARM_CAP) : 1;
      const v = raw > 0 ? raw * Math.pow(room, 0.85) : raw;
      G.warm[k] = clamp(cur + v, -WARM_CAP * 0.8, WARM_CAP);
      push(BLOCS_BY_ID[k].short, +(v * 100).toFixed(1), v > 0, true);
    }
  }
  if (fx.pos) {
    for (const k in fx.pos) {
      const before = G.pos[k];
      G.pos[k] = clamp(G.pos[k] + fx.pos[k], -2, 2);
      // party unity reacts to distance from the membership's instincts
      const away = Math.abs(G.pos[k] - G.memberPos[k]) - Math.abs(before - G.memberPos[k]);
      if (away > 0.05) G.unity = clamp(G.unity - 2.5 * away, 0, 100);
      else if (away < -0.05) G.unity = clamp(G.unity - 1.2 * away, 0, 100);
    }
  }
  if (fx.turnout) {
    for (const k in fx.turnout) {
      G.turnout[k] = clamp((G.turnout[k] || 0) + fx.turnout[k], 0, 0.12);
      push('Turnout · ' + BLOCS_BY_ID[k].short, '+1', true, true);
    }
  }
  if (fx.flag) G.flags[fx.flag] = true;
  return d;
}

/* ---------------- actions ---------------- */
const ACTIONS = [
  { id: 'tour', name: 'National tour', icon: '🚌', desc: 'Six cities, four days, one message.', funds: 14, energy: 15,
    detail: 'Broad but shallow. Touches every bloc a little.' },
  { id: 'target', name: 'Target-seat tour', icon: '🎯', desc: 'Spend the day where the seats actually are.', funds: 9, energy: 12, pick: 'type',
    detail: 'Concentrates your vote in one kind of constituency. The single most efficient thing in a first-past-the-post system.' },
  { id: 'ads', name: 'Advertising blitz', icon: '📺', desc: 'Buy the airwaves for a week.', funds: 26, energy: 4,
    detail: 'Big reach, no depth. Also the fastest way to hit the spending cap.' },
  { id: 'fund', name: 'Fundraising', icon: '💷', desc: 'Phones, dining rooms, awkward photographs.', funds: 0, energy: 10,
    detail: 'Raises cash in proportion to how much business trusts you.' },
  { id: 'canvass', name: 'Ground game', icon: '🚪', desc: 'Doors, doorsteps, and remembered names.', funds: 5, energy: 16, pick: 'bloc',
    detail: 'Turnout operation. Worth more than advertising in marginal seats.' },
  { id: 'policy', name: 'Policy launch', icon: '📜', desc: 'Move the platform. On camera.', funds: 0, energy: 6, pick: 'axis',
    detail: 'Changes what you stand for — and what your own members think of you.' },
  { id: 'media', name: 'Media round', icon: '🎙️', desc: 'Breakfast TV, local radio, one podcast.', funds: 0, energy: 8,
    detail: 'Builds trust if you have the energy for it. Gaffes if you don\'t.' },
  { id: 'prep', name: 'Debate prep', icon: '🧠', desc: 'Rehearse until the answers are boring.', funds: 0, energy: 9,
    detail: 'Every session makes week 22 safer.' },
  { id: 'oppo', name: 'Opposition research', icon: '🔍', desc: 'Dig. Then leak, selectively.', funds: 7, energy: 5,
    detail: 'Damages whichever rival is currently ahead.' },
  { id: 'party', name: 'Party management', icon: '🤝', desc: 'Whips, factions, and a very long dinner.', funds: 2, energy: 8,
    detail: 'Repairs unity. Unity keeps the campaign from leaking.' },
  { id: 'poll', name: 'Private polling', icon: '📊', desc: 'Find out what is actually happening.', funds: 8, energy: 3,
    detail: 'Published polls have error. Yours has less.' },
  { id: 'rest', name: 'Regroup', icon: '☕', desc: 'Sleep, eat, see your family. Radical.', funds: 0, energy: 0,
    detail: 'Restores energy. Nothing else.' }
];
const ACTION_BY_ID = {};
ACTIONS.forEach(a => ACTION_BY_ID[a.id] = a);

function canRun(G, a) {
  return G.funds >= a.funds;
}

function overspent(G) {
  return G.spendTotal > SPEND_TOTAL;
}

function doAction(G, id, opts = {}) {
  const a = ACTION_BY_ID[id];
  let text = '';
  let deltas = [];

  G.funds -= a.funds;
  G.spendWeek += a.funds;
  G.spendTotal += a.funds;
  G.energy = clamp(G.energy - a.energy, 0, 100);
  const rnd = G.rng;

  switch (id) {
    case 'tour': {
      deltas = applyFx(G, {
        warm: Object.fromEntries(BLOCIDS.map(b => [b, 0.092])),
        momentum: 0.45, trust: 0.6
      });
      text = `<p>Six cities in four days: a warehouse in Ashby North, a community hall in Marsh End, a half-empty conference centre in Vintry. The message never changes, which is the point. Local reporters ask local questions and you give national answers.</p>`;
      if (G.energy < 25 && rnd() < 0.4) {
        deltas = deltas.concat(applyFx(G, { trust: -4, momentum: -0.5 }));
        text += `<p class="bad">By the fourth city you call the wrong town by the wrong name, twice, on camera. The clip is captioned "out of touch" and does not need the rest of the sentence.</p>`;
      }
      break;
    }
    case 'target': {
      const t = SEAT_TYPE_BY_ID[opts.type];
      G.local[opts.type] = Math.min(4.0, (G.local[opts.type] || 0) + 1.35);
      deltas = applyFx(G, { momentum: 0.25, trust: 0.4 });
      deltas.push({ label: 'Local swing · ' + t.name.split(' ')[0], delta: '+1.1', good: true });
      text = `<p>A day in ${t.places[0]} with a borrowed megaphone and eleven activists who know every third doorstep. Targeting is unglamorous: the national picture barely moves, and forty constituencies do.</p>`;
      break;
    }
    case 'ads': {
      deltas = applyFx(G, {
        warm: Object.fromEntries(BLOCIDS.map(b => [b, 0.110])),
        momentum: 0.55
      });
      text = `<p>£260,000 of airtime: thirty seconds, your face, four numbers and one flag. Focus groups call it "not annoying", which is the highest compliment advertising has ever received. The return is real, and so is the invoice.</p>`;
      break;
    }
    case 'fund': {
      const biz = blocShares(G).business.you;
      const take = Math.round(12 + biz * 95 + rnd() * 10);
      G.funds += take;
      deltas = [{ label: 'Cash', delta: take, good: true }];
      deltas = deltas.concat(applyFx(G, { trust: -1.2 }));
      text = `<p>Three hours of phone calls and a drinks reception in a hotel basement that smells of canapés and leverage. You leave with <b>£${take}k</b> and a small residue of shame.</p>`;
      break;
    }
    case 'canvass': {
      const b = BLOCS_BY_ID[opts.bloc];
      deltas = applyFx(G, { turnout: { [opts.bloc]: 0.05 }, warm: { [opts.bloc]: 0.060 }, trust: 1 });
      text = `<p>Nine hundred doors, four blisters, one dog. The data team says the ${b.name.toLowerCase()} are now measurably more likely to actually turn up — which, on the night, is worth more than any advertisement.</p>`;
      break;
    }
    case 'policy': {
      const axis = opts.axis, dir = opts.dir;
      const reverse = G.stanceHistory.find(h => h.axis === axis && h.week >= G.week - 5 && Math.sign(h.to - h.from) !== Math.sign(dir));
      const before = G.pos[axis];
      G.pos[axis] = clamp(G.pos[axis] + dir, -2, 2);
      const meta = AXIS_META[axis];
      const reaction = {};
      for (const b of BLOCS) {
        const wants = Math.sign(b.ideal[axis] - before);
        reaction[b.id] = (wants === dir ? 1 : -1) * 0.090 * b.sal[axis];
      }
      G.posMoves = (G.posMoves || 0) + 1;
      deltas = applyFx(G, { warm: reaction, momentum: 0.35, trust: reverse ? -6.5 : -2.2 });
      text = `<p>You announce a shift on <b>${meta.name.toLowerCase()}</b>: <em>"${dir > 0 ? meta.hi : meta.lo}."</em> The room applauds. The spinners immediately fight over whether it is a clarification or a conversion.</p>`;
      if (reverse) {
        text += `<p class="bad">It is the exact opposite of what you said five weeks ago. The archive clip has 1.2 million views by midnight and "U-turn" on every front page.</p>`;
      }
      if (G.unity < 40) {
        text += `<p class="bad">Two of your own MPs are on the record by 9pm saying they "didn't join the party for this".</p>`;
      }
      G.stanceHistory.push({ week: G.week, axis, from: before, to: G.pos[axis] });
      break;
    }
    case 'media': {
      deltas = applyFx(G, { trust: 3, momentum: 0.2, warm: Object.fromEntries(BLOCIDS.map(b => [b, 0.040])) });
      text = `<p>Six interviews, one hostile phone-in, and a podcast host who asks about your favourite biscuit for eleven minutes. You are competent, human and slightly over-rehearsed.</p>`;
      if (G.energy < 35 && rnd() < 0.4) {
        deltas = deltas.concat(applyFx(G, { trust: -5, momentum: -0.6 }));
        text += `<p class="bad">On the third interview you forget the name of your own policy. The presenter helps you out. It is worse than being attacked.</p>`;
      }
      break;
    }
    case 'prep': {
      G.prep = Math.min(3, G.prep + 1);
      deltas = applyFx(G, { trust: 1.5, momentum: -0.15 });
      deltas.push({ label: 'Debate prep', delta: '+' + G.prep, good: true });
      text = `<p>A former broadcaster puts you through ninety minutes of mock hostility. You are told, twice, that you say "look" when you are losing. You keep saying "look".</p>`;
      break;
    }
    case 'oppo': {
      const lead = G.rivals.granger.aura >= G.rivals.vale.aura ? 'granger' : 'vale';
      G.rivals[lead].aura = Math.max(0.88, G.rivals[lead].aura - 0.028);
      deltas = [{ label: RIVALS[lead].short + ' damage', delta: '-3', good: true }];
      text = `<p>Two researchers, one archive and a photocopier. What comes back is a decade-old vote ${RIVALS[lead].name} would rather forget, and you have the receipt.</p>`;
      if (rnd() < 0.28) {
        deltas = deltas.concat(applyFx(G, { trust: -4 }));
        text += `<p class="bad">The story is true but the timing is foul: it lands while their spouse is in hospital. Even your own side winces.</p>`;
      }
      break;
    }
    case 'party': {
      deltas = applyFx(G, { unity: 11, momentum: -0.2 });
      text = `<p>A dinner with the parliamentary party: two factions, one long table, three hours of grievances and a promise you will not keep about the manifesto. Everyone leaves feeling listened to, which is the job.</p>`;
      break;
    }
    case 'poll': {
      const t = nationalTrue(G);
      const noisy = {};
      for (const k of ['you', 'granger', 'vale', 'other']) noisy[k] = clamp(t[k] + gauss(rnd, 0.6), 0.5, 70);
      G.lastInternal = { week: G.week, ...noisy };
      deltas = [{ label: 'Internal poll', delta: '±0.6', good: true }];
      text = `<p>Your own fieldwork, unpublished, unspun, and the only numbers in this campaign that are not designed to flatter you. It costs money because knowing things always does.</p>
        <p style="margin-top:10px;font-family:var(--mono);font-size:12px;color:#cfd5df">
        YOU ${noisy.you.toFixed(1)}% · GRANGER ${noisy.granger.toFixed(1)}% · VALE ${noisy.vale.toFixed(1)}% · OTHERS ${noisy.other.toFixed(1)}%</p>`;
      break;
    }
    case 'rest': {
      G.energy = clamp(G.energy + 34, 0, 100);
      deltas = applyFx(G, { momentum: -0.35, unity: 2 });
      text = `<p>One day off. You sleep for eleven hours, take a walk, and are reminded that the country exists outside the bubble of a campaign bus. The staff are quietly relieved.</p>`;
      break;
    }
  }
  return { text, deltas };
}

/* ---------------- events ---------------- */
function drawEvent(G) {
  const pool = G.eventPool.filter(e => !e.when || e.when(G));
  if (!pool.length) return null;
  const total = pool.reduce((s, e) => s + e.w, 0);
  let r = G.rng() * total;
  for (const e of pool) { r -= e.w; if (r <= 0) return e; }
  return pool[0];
}

function resolveEvent(G, i) {
  const ev = G.currentEvent;
  const opt = ev.opts[i];
  G.eventPool = G.eventPool.filter(e => e.id !== ev.id);
  const deltas = applyFx(G, opt.fx);
  G.log.unshift({ week: G.week, text: `<b>${ev.title}.</b> ${opt.label}.` });
  return { text: opt.out, deltas };
}

/* ---------------- debate ---------------- */
function debateAnswer(G, i) {
  const q = DEBATE[G.debateIndex];
  const opt = q.opts[i];
  let score = opt.score + (opt.score === 2 ? G.prep * 0.5 : 0);
  if (G.energy < 25) score -= 0.5;
  if (G.unity < 35) score -= 0.3;
  G.debateScore += score;
  const deltas = applyFx(G, opt.fx);
  return { text: opt.line, deltas, score };
}

/* ---------------- week ---------------- */
function advanceWeek(G) {
  G.week++;
  if (G.week > WEEKS) { G.phase = 'results'; return; }

  // statutory spending limit enforcement
  if (G.spendTotal > SPEND_TOTAL && !G.flags.overspent) {
    G.flags.overspent = true;
    G.funds = Math.max(0, G.funds - OVERSPEND_FINE);
    G.trust = clamp(G.trust - 9, 0, 100);
    G.unity = clamp(G.unity - 4, 0, 100);
    G.log.unshift({ week: G.week, text: `<b>The Electoral Commission writes.</b> You have exceeded the campaign spending limit by £${Math.round(G.spendTotal - SPEND_TOTAL)}k. Fine issued, investigation opened.` });
  }

  // upkeep, small-donor income, recovery, decay
  const donors = blocShares(G);
  const grassroots = 2 + 15 * (donors.youth.you + donors.public.you + donors.suburb.you * 0.4);
  G.funds = Math.max(0, G.funds - STAFF_COST + grassroots);
  G.income = Math.round(grassroots);
  G.energy = clamp(G.energy + 7, 0, 100);
  G.momentum *= 0.62;
  G.spendWeek = 0;
  for (const b of BLOCIDS) G.warm[b] *= 0.955;
  for (const t of SEAT_TYPES) G.local[t.id] = (G.local[t.id] || 0) * 0.82;
  for (const p of ['granger', 'vale']) {
    G.rivals[p].aura = clamp(G.rivals[p].aura + gauss(G.rng, 0.018), 0.90, 1.10);
  }
  // polling fieldwork
  const n = G.week % 2 === 0 ? 2 : 1;
  for (let i = 0; i < n; i++) G.polls.push(makePoll(G));
  G.polls = G.polls.slice(-24);
  const pav = pollAverage(G);
  G.popHistory.push({ week: G.week, you: pav.you, granger: pav.granger, vale: pav.vale });

  G.unity = clamp(G.unity + (G.unity < 50 ? 0.6 : 0), 0, 100); // drift back toward calm

  if (G.week === 22) { G.phase = 'debate'; G.debateIndex = 0; G.debateScore = 0; return; }
  if (G.week === 26) { endorsePapers(G); }

  G.currentEvent = G.rng() < 0.8 ? drawEvent(G) : null;
  G.phase = 'action';
}

/* ---------------- newspapers ---------------- */
const PAPERS = [
  { name: 'The Daily Comet', pos: { econ: -1.4, climate: -0.8, social: -1.6, immig: -1.8, world: -1.2 }, reach: 20, lean: 'populist' },
  { name: 'The Sentinel', pos: { econ: 0.6, climate: 1.4, social: 1.4, immig: 1, world: 1.4 }, reach: 17, lean: 'liberal' },
  { name: 'The Clarion', pos: { econ: -0.4, climate: 0.8, social: 0.4, immig: 0.2, world: 0.6 }, reach: 13, lean: 'centre-left' },
  { name: 'Financial Ledger', pos: { econ: 1.8, climate: 0.2, social: 0.2, immig: 0.8, world: 1.2 }, reach: 11, lean: 'market' },
  { name: 'The Sunday Post', pos: { econ: 0.2, climate: -0.6, social: -1.2, immig: -1, world: -0.6 }, reach: 9, lean: 'traditional' }
];

function platformDistance(posA, posB) {
  let s = 0;
  for (const ax of AXES) s += Math.abs(posA[ax] - posB[ax]);
  return s / AXES.length;
}

function endorsePapers(G) {
  const endorsements = [];
  for (const paper of PAPERS) {
    const d = {
      you: platformDistance(G.pos, paper.pos),
      granger: platformDistance(RIVALS.granger.pos, paper.pos),
      vale: platformDistance(RIVALS.vale.pos, paper.pos)
    };
    const best = Object.keys(d).sort((a, b) => d[a] - d[b])[0];
    endorsements.push({ paper: paper.name, party: best, reach: paper.reach });
    if (best === 'you') {
      G.warm.suburb = clamp((G.warm.suburb || 0) + 0.02, -0.1, 0.3);
      G.warm.heartland = clamp((G.warm.heartland || 0) + 0.015, -0.1, 0.3);
      G.momentum += 0.35;
    }
  }
  G.endorsements = endorsements;
  const mine = endorsements.filter(e => e.party === 'you');
  G.log.unshift({
    week: G.week,
    text: `<b>Endorsements.</b> ${mine.length ? mine.map(e => e.paper).join(', ') + ' back you.' : 'No national paper backs you.'} The Comet goes to Granger, the Sentinel to Vale.`
  });
}

/* ---------------- new game ---------------- */
function newGame(cfg) {
  const preset = PRESETS[cfg.preset] || PRESETS.centre;
  const diff = cfg.difficulty || 'normal';
  const mod = {
    easy: { aura: 0.90, funds: 1.5, energy: 1.15 },
    normal: { aura: 1, funds: 1, energy: 1 },
    brutal: { aura: 1.10, funds: 0.72, energy: 0.85 }
  }[diff];

  const seed = cfg.seed || Math.floor(Math.random() * 1e9);
  const G = {
    seed, rng: mulberry32(seed),
    party: cfg.party || 'The Lighthouse Party',
    candidate: cfg.candidate || 'A. Candidate',
    preset: preset.id, difficulty: diff,
    pos: { ...preset.pos },
    memberPos: { ...preset.pos },
    trust: preset.trust,
    unity: 64,
    funds: Math.round(preset.funds * mod.funds),
    spendWeek: 0, spendTotal: 0,
    energy: 100,
    momentum: 0.35,
    warm: Object.fromEntries(BLOCIDS.map(b => [b, 0])),
    turnout: Object.fromEntries(BLOCIDS.map(b => [b, 0])),
    local: Object.fromEntries(SEAT_TYPES.map(t => [t.id, 0])),
    rivals: {
      granger: { aura: 0.98 * mod.aura },
      vale: { aura: 1.0 * mod.aura }
    },
    prep: 0, debateScore: 0, debateIndex: 0, posMoves: 0,
    flags: {}, stanceHistory: [],
    polls: [], popHistory: [], log: [],
    eventPool: EVENTS.slice(),
    currentEvent: null,
    week: 1, phase: 'action',
    endorsements: null, lastInternal: null
  };

  // a fixed, unknown polling bias for this campaign (polls are not truth)
  const b1 = gauss(G.rng, 0.9), b2 = gauss(G.rng, 0.9);
  G.pollBias = { you: b1, granger: b2, vale: -(b1 + b2) / 2, other: -(b1 + b2) / 2 };

  // reference support = the state of the country at the start of the campaign,
  // i.e. the last election. All movement is measured as a swing from here.
  G.ref = blocShares(G);
  G.baseModel = nationalModel(G);

  // first polls are published on day one
  G.polls.push(makePoll(G));
  G.polls.push(makePoll(G));
  const pav = pollAverage(G);
  G.popHistory.push({ week: 1, you: pav.you, granger: pav.granger, vale: pav.vale });

  G.log.unshift({
    week: 1,
    text: `<b>The campaign opens.</b> ${G.party} holds ${SEAT_COUNTS_BASE.you} of 120 seats. ${MAJORITY - SEAT_COUNTS_BASE.you} more for a majority.`
  });
  G.energy = clamp(G.energy * mod.energy, 0, 100);
  return G;
}

/* ---------------- coalition ---------------- */
function coalitionState(G, res) {
  const c = res.counts;
  const need = MAJORITY - c.you;
  if (need <= 0) return null;
  const options = [];
  for (const p of ['granger', 'vale', 'other']) {
    if (c[p] >= need) options.push(p);
  }
  if (!options.length) return { partner: null, need, counts: c, impossible: true };

  options.sort((a, b) => {
    const pa = a === 'other' ? { econ: 0, climate: 0.2, social: 0.2, immig: 0.2, world: 0.4 } : RIVALS[a].pos;
    const pb = b === 'other' ? { econ: 0, climate: 0.2, social: 0.2, immig: 0.2, world: 0.4 } : RIVALS[b].pos;
    return platformDistance(G.pos, pa) - platformDistance(G.pos, pb);
  });
  const partner = options[0];
  return { partner, need, seats: c[partner], counts: c, impossible: false, score: 0 };
}

function coalitionDemands(G, partner) {
  const p = RIVALS[partner];
  // demands are drawn from the partner's own platform, furthest from yours
  const ranked = AXES.map(ax => ({ ax, gap: Math.abs(G.pos[ax] - p.pos[ax]) * (G.pos[ax] !== p.pos[ax] ? 1 : 0.4) }))
    .sort((a, b) => b.gap - a.gap);
  const picks = ranked.slice(0, 2).map(r => r.ax);
  const demands = [];
  for (const ax of picks) {
    const dir = Math.sign(p.pos[ax] - G.pos[ax]) || 1;
    demands.push({
      kind: 'policy', axis: ax, dir,
      text: `${p.party} wants a public commitment on ${AXIS_META[ax].name.toLowerCase()} — ${(dir > 0 ? AXIS_META[ax].hi : AXIS_META[ax].lo).toLowerCase()}.`,
      detail: 'Accepting binds your platform and your party. Refusing may end the talks.'
    });
  }
  demands.push({
    kind: 'spend',
    text: `${p.party} demands three cabinet seats and a £14bn capital programme in their regions.`,
    detail: 'Costs you credibility with the markets and your own right flank.'
  });
  return demands;
}

/* ---------------- election night ---------------- */
function runElection(G) {
  const typeSwing = seatSwing(G);
  const rows = seatVotes(G, typeSwing);
  const result = rows.map(r => {
    const v = { ...r.v };
    for (const p in v) v[p] = Math.max(0.3, v[p] + (G.rng() - 0.5) * 1.9);
    const tot = v.you + v.granger + v.vale + v.other;
    for (const p in v) v[p] = 100 * v[p] / tot;
    let win = 'other', best = -1, second = 'other', sb = -1;
    for (const p of ['you', 'granger', 'vale', 'other']) {
      if (v[p] > best) { second = win; sb = best; win = p; best = v[p]; }
      else if (v[p] > sb) { second = p; sb = v[p]; }
    }
    const margin = best - sb;
    // declarations: safe seats first, marginals late
    return {
      seat: r.seat, v, winner: win, second, margin,
      turnout: clamp(r.seat.turnout + (G.turnout[dominantBloc(r.seat)] || 0) * 0.4 + (G.rng() - 0.5) * 0.03, 0.45, 0.88),
      declared: false
    };
  });

  // declaration order: safe → marginal, with a little randomness
  const order = result.slice().sort((a, b) => (b.margin + G.rng() * 3) - (a.margin + G.rng() * 3));
  const counts = { you: 0, granger: 0, vale: 0, other: 0 };
  const decls = [];
  for (const r of order) {
    counts[r.winner]++;
    decls.push({ id: r.seat.id, name: r.seat.name, type: r.seat.type, winner: r.winner, holder: r.seat.holder, margin: +r.margin.toFixed(1), turnout: +(r.turnout * 100).toFixed(1), counts: { ...counts } });
  }

  // national result
  const nat = { you: 0, granger: 0, vale: 0, other: 0 };
  let tv = 0;
  for (const r of result) {
    tv += r.turnout;
    for (const p in nat) nat[p] += r.turnout * r.v[p] / 100;
  }
  for (const p in nat) nat[p] = 100 * nat[p] / tv;
  const turnout = 100 * tv / result.length;

  const final = { you: 0, granger: 0, vale: 0, other: 0 };
  for (const r of result) final[r.winner]++;

  const gains = result.filter(r => r.winner === 'you' && r.seat.holder !== 'you');
  const losses = result.filter(r => r.winner !== 'you' && r.seat.holder === 'you');
  const bestType = (() => {
    const byType = {};
    for (const r of result) {
      byType[r.seat.type] = byType[r.seat.type] || { won: 0, total: 0 };
      byType[r.seat.type].total++;
      if (r.winner === 'you') byType[r.seat.type].won++;
    }
    return Object.entries(byType).sort((a, b) => (b[1].won / b[1].total) - (a[1].won / a[1].total))[0];
  })();

  return { rows: result, counts: final, decls, national: nat, turnout, gains, losses, bestType, seatsTotal: TOTAL_SEATS };
}

function dominantBloc(seat) {
  let best = null, bv = -1;
  for (const b of BLOCIDS) { const v = seat.mix[b] || 0; if (v > bv) { bv = v; best = b; } }
  return best;
}

/* ---------------- verdict ---------------- */
function leadsHouse(counts) {
  return counts.you >= counts.granger && counts.you >= counts.vale;
}

function verdictFor(G, res) {
  const c = res.counts.you;
  let tag, headline, body;

  if (c >= MAJORITY) {
    headline = 'Majority government';
    tag = c >= 92 ? 'Landslide' : c >= 76 ? 'A working majority' : 'A majority, barely';
    body = c >= 92
      ? `You have not just won, you have redrawn the map. ${c} of 120 seats, a swing nobody in the party's research department thought possible, and two rival leaders preparing statements about "listening".`
      : c >= 76
        ? `${c} seats. A real majority, the kind you can govern with on a wet Tuesday — though the whips are already counting who might rebel on the finance bill.`
        : `${c} seats, a majority of ${c - MAJORITY}. Enough to govern, not enough to relax. Two by-elections from chaos, and your backbenchers know it.`;
  } else if (leadsHouse({ you: c, granger: res.counts.granger, vale: res.counts.vale })) {
    headline = 'Hung parliament';
    tag = 'You have the first attempt';
    body = `${c} seats — the largest party, but ${MAJORITY - c} short of the line. Nothing is decided yet: the next nine days are spent in hotel function rooms, and the arithmetic belongs to whoever is willing to pay for it.`;
  } else if (c >= 34) {
    headline = 'No majority';
    tag = 'Someone else gets the first attempt';
    body = `${c} seats. You are not large enough to lead. The negotiations happen in a hotel you are not invited to, and you spend the next parliament as the party that nearly did it.`;
  } else {
    headline = 'Defeat';
    tag = 'A leadership contest by Friday';
    body = `${c} seats. Your campaign becomes a case study: the platform nobody could describe, the scandal nobody quite remembers, the debate answer that is still on the internet.`;
  }

  const nat = res.national;
  const pl = n => n === 1 ? '' : 's';
  const extra = `You finished on ${nat.you.toFixed(1)}% of the vote with ${res.gains.length} gain${pl(res.gains.length)} and ${res.losses.length} loss${pl(res.losses.length)}, ` +
    `strongest in ${SEAT_TYPE_BY_ID[res.bestType[0]].name.toLowerCase()} (${res.bestType[1].won} of ${res.bestType[1].total}). ` +
    `Turnout was ${res.turnout.toFixed(1)}%. Final trust rating: ${Math.round(G.trust)}/100 — ` +
    (G.trust > 70 ? 'unusually well regarded for someone in politics.'
      : G.trust > 45 ? 'respected by the sort of people who read the whole article.'
        : 'a figure of suspicion, which at least is a form of attention.');

  return { headline, tag, body: body + ' ' + extra };
}
