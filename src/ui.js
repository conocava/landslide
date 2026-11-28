/* ============================================================
   LANDSLIDE — interface v2
   ============================================================ */
(function () {
  'use strict';

  const $ = s => document.querySelector(s);
  const setup = { preset: 'centre', difficulty: 'normal' };
  let G = null;
  let ELECTION = null;
  let elTimer = null;
  let NEG = null;

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const stripTags = s => String(s).replace(/<[^>]*>/g, '');
  const SEAT_TYPE_BY = SEAT_TYPE_BY_ID;

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 1900);
  }

  /* ================= intro ================= */
  function renderIntro() {
    $('#f-preset').innerHTML = Object.values(PRESETS).map(p => `
      <button class="choice ${p.id === setup.preset ? 'on' : ''}" data-preset="${p.id}">
        <span class="dot"></span>
        <span><span class="t">${p.name}</span><span class="d">${p.blurb}</span></span>
      </button>`).join('');

    const diffs = [
      ['easy', 'Easy', 'Kind press, deeper pockets.'],
      ['normal', 'Normal', 'A fair fight. Roughly.'],
      ['brutal', 'Brutal', 'Well-funded rivals, unforgiving country.']
    ];
    $('#f-diff').innerHTML = diffs.map(([id, t, d]) => `
      <button class="choice ${id === setup.difficulty ? 'on' : ''}" data-diff="${id}">
        <span class="dot"></span>
        <span><span class="t">${t}</span><span class="d">${d}</span></span>
      </button>`).join('');
  }

  /* ================= game ================= */
  function startGame() {
    const party = ($('#f-party').value || 'The Lighthouse Party').trim();
    const cand = ($('#f-cand').value || 'A. Candidate').trim();
    G = newGame({ party, candidate: cand, preset: setup.preset, difficulty: setup.difficulty });
    $('#intro').classList.add('hide');
    $('#results').classList.add('hide');
    $('#game').classList.remove('hide');
    renderGame();
    window.scrollTo(0, 0);
  }

  function renderGame() {
    if (G.phase === 'results') return showElection();
    const pav = pollAverage(G) || { you: 0, granger: 0, vale: 0, other: 0, moe: 3 };
    const proj = seatProjection(G);
    G.lastProj = proj;

    $('#game').innerHTML = `
      ${topbar()}
      <div class="grid">
        <div class="col col-left">${leftCol(pav, proj)}</div>
        <div class="col col-main">${stage(pav)}</div>
        <div class="col col-right">${rightCol(pav, proj)}</div>
      </div>`;
  }

  function topbar() {
    const pips = Array.from({ length: WEEKS }, (_, i) => {
      const w = i + 1;
      return `<i class="${w < G.week ? 'done' : w === G.week ? 'now' : ''}"></i>`;
    }).join('');
    const label = {
      action: 'Your move', sub: 'Your move', actionout: 'Reaction',
      event: 'Incoming', eventout: 'Reaction', debate: 'Leaders\' debate', debateout: 'Reaction'
    }[G.phase] || '';
    return `<div class="topbar">
      <div class="brand">Land<span>slide</span></div>
      <div class="weekbadge"><span>Week <b>${G.week}</b>/30</span><span style="opacity:.5">·</span><span>${label}</span></div>
      <div class="countdown">${pips}</div>
      <div class="spacer"></div>
      <div class="weekbadge"><span style="max-width:230px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(G.party)}</span></div>
    </div>`;
  }

  function statRow(label, value, pct, cls) {
    return `<div class="stat">
      <div class="lbl"><span>${label}</span><b>${value}</b></div>
      <div class="bar"><i class="${cls}" style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>
    </div>`;
  }

  function leftCol(pav, proj) {
    const shares = blocShares(G);
    const spent = G.spendWeek;
    const spendPct = 100 * spent / SPEND_LIMIT;
    return `
      <div class="panel">
        <div class="cand">
          <div class="face">${esc((G.candidate || 'Y').slice(0, 1).toUpperCase())}</div>
          <div class="who"><b>${esc(G.candidate || 'Your candidate')}</b><span>${esc(G.party)}</span></div>
        </div>
        <div style="display:flex;gap:6px;margin-top:11px;flex-wrap:wrap">
          <span class="pill">${proj.counts.you} seats held</span>
          <span class="pill down">${MAJORITY - proj.counts.you > 0 ? (MAJORITY - proj.counts.you) + ' to win' : 'majority'}</span>
        </div>
      </div>

      <div class="panel">
        <h4>Campaign health</h4>
        <div class="stat">
          <div class="lbl"><span>Polling average</span><b>${pav.you.toFixed(1)}% <span style="color:#5f6879;font-size:10px">±${(pav.moe || 3).toFixed(1)}</span></b></div>
          <div class="bar"><i class="amber" style="width:${pav.you}%"></i></div>
        </div>
        ${statRow('Trust', Math.round(G.trust), G.trust, 'teal')}
        ${statRow('Party unity', Math.round(G.unity), G.unity, G.unity < 35 ? 'red' : 'blue')}
        ${statRow('Cash', '£' + Math.round(G.funds) + 'k', G.funds / 1.4, 'blue')}
        ${statRow('Energy', Math.round(G.energy), G.energy, G.energy < 30 ? 'red' : 'teal')}
        <div class="stat">
          <div class="lbl"><span>Week's spending</span><b>£${spent}k / £${SPEND_LIMIT}k</b></div>
          <div class="bar"><i class="${spent > SPEND_LIMIT * 0.85 ? 'red' : 'amber'}" style="width:${Math.min(100, spendPct)}%"></i></div>
        </div>
        <div class="stat">
          <div class="lbl"><span>Momentum</span>
            <b class="pill ${G.momentum > .1 ? 'up' : G.momentum < -.1 ? 'down' : ''}">${G.momentum > 0 ? '+' : ''}${G.momentum.toFixed(1)}</b>
          </div>
        </div>
      </div>

      <div class="panel">
        <h4>The six blocs</h4>
        ${BLOCS.map(b => {
          const s = shares[b.id];
          const rival = Math.max(s.granger, s.vale);
          const lead = s.you - rival;
          return `<div class="bloc">
            <span class="n">${b.name}</span>
            <span class="p" style="color:${lead >= 0 ? 'var(--green)' : 'var(--muted)'}">${(s.you * 100).toFixed(0)}%</span>
            <div class="track"><i style="width:${s.you * 100}%;background:${b.colour};opacity:.85"></i><em style="left:${rival * 100}%"></em></div>
          </div>`;
        }).join('')}
        <div style="font-size:10.5px;color:#5f6879;margin-top:9px;line-height:1.3">Bar: your share within the bloc. Tick: the leading rival.</div>
      </div>

      <div class="panel">
        <h4>Your platform</h4>
        ${AXES.map(a => `<div class="ax"><span class="axn">${AXIS_META[a].name}</span><span class="axv">${posLabel(a)}</span></div>`).join('')}
        <div style="font-size:10.5px;color:#5f6879;margin-top:9px;line-height:1.3">Members' instincts: ${PRESETS[G.preset].name}. Moving away from them costs unity.</div>
      </div>`;
  }

  function posLabel(axis) {
    const v = G.pos[axis], m = AXIS_META[axis];
    if (Math.abs(v) < 0.35) return 'centrist';
    const hard = Math.abs(v) >= 1.6 ? 'hardline ' : Math.abs(v) >= 1 ? 'strongly ' : '';
    return hard + (v > 0 ? m.hi : m.lo).toLowerCase();
  }

  /* ================= stage ================= */
  function stage(pav) {
    switch (G.phase) {
      case 'action': return stageAction();
      case 'sub': return G._sub.kind === 'bloc' ? stagePickBloc(pav)
        : G._sub.kind === 'type' ? stagePickType()
          : stagePolicy();
      case 'actionout': return stageOutcome('The week that was', G.currentEvent ? 'The news catches up' : 'End the week');
      case 'event': return stageEvent();
      case 'eventout': return stageOutcome('How it played', 'End the week');
      case 'debate': return stageDebate();
      case 'debateout': return stageOutcome('In the studio', G.debateIndex < DEBATE.length - 1 ? 'Next question' : 'End the night');
      default: return '';
    }
  }

  function stageAction() {
    const cards = ACTIONS.map(a => {
      const ok = canRun(G, a);
      let why = '';
      if (G.funds < a.funds) why = 'no cash';
      else if (G.spendWeek + a.funds > SPEND_LIMIT) why = 'spending cap';
      return `<button class="act" data-act="${a.id}" ${ok ? '' : 'disabled'} title="${esc(a.detail)}">
        <div class="h"><span class="ico">${a.icon}</span><span class="nm">${a.name}</span></div>
        <div class="ds">${a.desc}</div>
        <div class="cost">
          ${a.funds ? `<span class="chip m">£${a.funds}k</span>` : ''}
          ${a.energy ? `<span class="chip e">−${a.energy} energy</span>` : ''}
          ${a.pick === 'bloc' ? '<span class="chip">pick a bloc</span>' : ''}
          ${a.pick === 'type' ? '<span class="chip">pick seats</span>' : ''}
          ${a.id === 'policy' ? '<span class="chip">pick an issue</span>' : ''}
          ${why ? `<span class="chip" style="color:var(--red)">${why}</span>` : ''}
        </div>
      </button>`;
    }).join('');

    const warn = G.energy < 30
      ? `<span style="color:var(--red)">You are running on fumes — a gaffe is likely.</span>`
      : G.spendWeek > SPEND_LIMIT * 0.8 ? `<span style="color:var(--amber)">You are close to the statutory spending cap.</span>`
        : G.unity < 40 ? `<span style="color:var(--red)">Your own MPs are briefing against you.</span>`
          : `One move. Then the news cycle does what it does.`;

    return `<div class="stage">
      <div class="ticker"><span class="live">WEEK ${G.week}</span><span class="txt">${tickerText()}</span></div>
      <div class="stagebody">
        <span class="kicker">${G.week >= 28 ? 'The final stretch' : 'The campaign trail'}</span>
        <h2>What do you do with this week?</h2>
        <p class="lede">${warn}</p>
        <div class="actions">${cards}</div>
      </div>
    </div>`;
  }

  function stagePickBloc(pav) {
    const shares = blocShares(G);
    const isRally = G._sub.id === 'canvass';
    return `<div class="stage">
      <div class="ticker"><span class="live">WEEK ${G.week}</span><span class="txt">${tickerText()}</span></div>
      <div class="stagebody">
        <span class="kicker">Ground game</span>
        <h2>Whose streets are you walking?</h2>
        <p class="lede">A turnout operation does not change many minds. It changes who is in the queue at 10pm, which is worth more in the marginals than any advertisement.</p>
        <div class="opts">
          ${BLOCS.map(b => {
            const s = shares[b.id];
            return `<button class="opt" data-bloc="${b.id}">
              <b>${b.name} <span style="color:${b.colour};font-family:var(--mono);font-size:12px">${(s.you * 100).toFixed(0)}%</span></b>
              <span>${b.note} Turnout operation so far: +${Math.round((G.turnout[b.id] || 0) * 100)}pts.</span>
            </button>`;
          }).join('')}
        </div>
        <p style="margin:16px 0 0"><button class="btn ghost" data-back="1">&larr; Not this week</button></p>
      </div>
    </div>`;
  }

  function stagePickType() {
    const proj = seatProjection(G);
    return `<div class="stage">
      <div class="ticker"><span class="live">WEEK ${G.week}</span><span class="txt">${tickerText()}</span></div>
      <div class="stagebody">
        <span class="kicker">Target-seat tour</span>
        <h2>Which seats are you fighting for?</h2>
        <p class="lede">First past the post rewards concentration. A day in the right constituency type moves forty seats a little; a national tour moves the country hardly at all.</p>
        <div class="opts">
          ${SEAT_TYPES.map(t => {
            const rows = proj.rows.filter(r => r.seat.type === t.id);
            const won = rows.filter(r => r.winner === 'you').length;
            const close = rows.filter(r => r.winner !== 'you' && (r.v.you - Math.max(r.v.granger, r.v.vale)) > -6).length;
            const local = (G.local[t.id] || 0);
            return `<button class="opt" data-type="${t.id}">
              <b>${t.name} <span style="font-family:var(--mono);font-size:12px;color:var(--muted)">${won}/${t.count}${local > 0.2 ? ' · +' + local.toFixed(1) + 'pt local swing' : ''}</span></b>
              <span>${t.count} seats · ${close} within reach${close ? ' · ' + t.places.slice(0, 2).join(', ') : ''}</span>
            </button>`;
          }).join('')}
        </div>
        <p style="margin:16px 0 0"><button class="btn ghost" data-back="1">&larr; Not this week</button></p>
      </div>
    </div>`;
  }

  function stagePolicy() {
    const rows = AXES.map(a => {
      const m = AXIS_META[a], v = G.pos[a];
      return `<div class="polrow">
        <div class="polhead"><b>${m.name}</b><span>${posLabel(a)}</span></div>
        <div class="polbtns">
          <button data-axis="${a}" data-dir="-1" ${v <= -2 ? 'disabled' : ''}>&larr; ${m.lo}</button>
          <button data-axis="${a}" data-dir="1" ${v >= 2 ? 'disabled' : ''}>${m.hi} &rarr;</button>
        </div>
      </div>`;
    }).join('');
    return `<div class="stage">
      <div class="ticker"><span class="live">WEEK ${G.week}</span><span class="txt">${tickerText()}</span></div>
      <div class="stagebody">
        <span class="kicker">Policy launch</span>
        <h2>Which position do you shift?</h2>
        <p class="lede">One step per launch. Blocs that wanted the move warm to you, the rest go cold, and your permanent appeal with everyone shifts. Reverse a recent move and the archive clips will find you. Move away from your members and they will find you too.</p>
        ${rows}
        <p style="margin:16px 0 0"><button class="btn ghost" data-back="1">&larr; Not this week</button></p>
      </div>
    </div>`;
  }

  function stageEvent() {
    const ev = G.currentEvent;
    return `<div class="stage event">
      <div class="ticker"><span class="live">INCOMING</span><span class="txt">${esc(ev.title)} — you have to say something</span></div>
      <div class="stagebody">
        <span class="kicker">${ev.tag}</span>
        <h2>${esc(ev.title)}</h2>
        <div class="body">${ev.text}</div>
        <div class="opts">
          ${ev.opts.map((o, i) => `<button class="opt" data-ev="${i}">
            <b>${esc(o.label)}</b><span>${esc(o.sub)}</span>
          </button>`).join('')}
        </div>
      </div>
    </div>`;
  }

  function stageOutcome(kicker, nextLabel) {
    const pd = G.pending;
    return `<div class="stage">
      <div class="ticker"><span class="live">WEEK ${G.week}</span><span class="txt">${tickerText()}</span></div>
      <div class="stagebody">
        <span class="kicker">${esc(kicker)}</span>
        <div class="flash">
          ${pd.text}
          ${pd.deltas && pd.deltas.length ? `<div class="deltas">${pd.deltas.map(d =>
            `<span class="delta ${d.good ? 'g' : d.bloc ? 'n' : 'b'}">${esc(d.label)} ${d.delta > 0 ? '+' : ''}${d.delta}${d.bloc ? 'pts' : ''}</span>`).join('')}</div>` : ''}
        </div>
        <p style="margin:20px 0 0"><button class="btn" data-next="1">${esc(nextLabel)} &rarr;</button></p>
      </div>
    </div>`;
  }

  function stageDebate() {
    const q = DEBATE[G.debateIndex];
    return `<div class="stage event">
      <div class="ticker"><span class="live">LIVE</span><span class="txt">Leaders' debate · question ${G.debateIndex + 1} of ${DEBATE.length}${G.prep ? ' · ' + G.prep + ' prep session' + (G.prep > 1 ? 's' : '') + ' behind you' : ' · no prep done'}</span></div>
      <div class="stagebody">
        <span class="kicker">The debate</span>
        <h2>${esc(q.q)}</h2>
        <div class="opts">
          ${q.opts.map((o, i) => `<button class="opt" data-deb="${i}">
            <b>${esc(o.label)}</b><span>${esc(o.sub)}</span>
          </button>`).join('')}
        </div>
      </div>
    </div>`;
  }

  function tickerText() {
    const last = G.log[0];
    return last ? 'LATEST: ' + stripTags(last.text) : 'The campaign continues.';
  }

  /* ================= right column ================= */
  function rightCol(pav, proj) {
    const base = { you: 45, granger: 39, vale: 30, other: 6 };
    const delta = proj.counts.you - 45;
    return `
      <div class="panel">
        <h4>Poll of polls</h4>
        ${chartSVG()}
        <div class="legend">
          <span><i style="background:var(--amber)"></i>You</span>
          <span><i style="background:${RIVALS.granger.colour}"></i>Granger</span>
          <span><i style="background:${RIVALS.vale.colour}"></i>Vale</span>
        </div>
        ${pollTable()}
      </div>

      <div class="panel">
        <h4>Projection · 120 seats</h4>
        <div class="seatbar">
          <i style="width:${proj.counts.you / 1.2}%;background:var(--amber)"></i>
          <i style="width:${proj.counts.granger / 1.2}%;background:${RIVALS.granger.colour}"></i>
          <i style="width:${proj.counts.vale / 1.2}%;background:${RIVALS.vale.colour}"></i>
          <i style="width:${proj.counts.other / 1.2}%;background:#4b5466"></i>
        </div>
        <div class="seatlegend">
          <span style="color:var(--amber)">${proj.counts.you}</span>
          <span style="color:${RIVALS.granger.colour}">${proj.counts.granger}</span>
          <span style="color:${RIVALS.vale.colour}">${proj.counts.vale}</span>
          <span>${proj.counts.other}</span>
        </div>
        <div class="majority">${proj.counts.you >= MAJORITY
          ? `<b>Majority</b> — ${proj.counts.you - MAJORITY} above the line`
          : `${MAJORITY - proj.counts.you} short of a majority · ${delta >= 0 ? '+' : ''}${delta} on last time`}</div>
        <div style="display:flex;gap:6px;margin-top:9px;flex-wrap:wrap">
          <span class="pill up">+${proj.gains} gains</span>
          <span class="pill down">−${proj.losses} losses</span>
          <span class="pill">${proj.holds} held</span>
        </div>
      </div>

      <div class="panel">
        <h4>Campaign diary</h4>
        <div class="log">
          ${G.log.slice(0, 16).map(l => `<div class="li"><i>W${l.week}</i>${l.text}</div>`).join('')}
        </div>
      </div>`;
  }

  function pollTable() {
    const rows = G.polls.slice(-3).reverse();
    return `<table class="ptab">
      <thead><tr><th>Firm</th><th>Fieldwork</th><th>n</th><th>You</th><th>Gr</th><th>Va</th></tr></thead>
      <tbody>${rows.map(p => `<tr>
        <td>${esc(p.firm.split(' ')[0])}</td>
        <td style="color:#5f6879">${p.fieldwork}</td>
        <td style="color:#5f6879">${p.n}</td>
        <td style="color:var(--amber);font-weight:600">${p.you.toFixed(1)}</td>
        <td>${p.granger.toFixed(1)}</td>
        <td>${p.vale.toFixed(1)}</td>
      </tr>`).join('')}</tbody>
    </table>
    <div style="font-family:var(--mono);font-size:9.5px;color:#5f6879;margin-top:6px">MoE ±${(G.polls[G.polls.length - 1].moe || 2.5)} · published polls carry error. Yours does not.</div>`;
  }

  function chartSVG() {
    const W = 300, H = 132, L = 25, Rr = 7, T = 10, B = 16;
    const h = G.popHistory;
    const all = h.flatMap(d => [d.you, d.granger, d.vale]);
    let lo = Math.max(0, Math.floor((Math.min(...all) - 4) / 5) * 5);
    let hi = Math.min(100, Math.ceil((Math.max(...all) + 4) / 5) * 5);
    if (hi - lo < 10) hi = lo + 10;
    const X = i => h.length < 2 ? L + (W - L - Rr) / 2 : L + (W - L - Rr) * (i / (h.length - 1));
    const Y = v => H - B - (H - B - T) * (v - lo) / (hi - lo);
    const moe = (pollAverage(G) || { moe: 2.5 }).moe || 2.5;

    const grid = [lo, (lo + hi) / 2, hi].map(v =>
      `<line x1="${L}" y1="${Y(v)}" x2="${W - Rr}" y2="${Y(v)}" stroke="rgba(255,255,255,.07)"/>
       <text x="0" y="${Y(v) + 3}" fill="#5f6879" font-size="8" font-family="monospace">${Math.round(v)}</text>`).join('');

    let band = '';
    if (h.length > 1) {
      const up = h.map((d, i) => `${X(i).toFixed(1)},${Y(d.you + moe).toFixed(1)}`);
      const dn = h.map((d, i) => `${X(i).toFixed(1)},${Y(d.you - moe).toFixed(1)}`).reverse();
      band = `<polygon points="${up.join(' ')} ${dn.join(' ')}" fill="rgba(242,177,52,.10)" stroke="none"/>`;
    }

    const series = (key, colour) => {
      if (h.length === 1) return `<circle cx="${X(0)}" cy="${Y(h[0][key])}" r="2.6" fill="${colour}"/>`;
      const pts = h.map((d, i) => `${X(i).toFixed(1)},${Y(d[key]).toFixed(1)}`).join(' ');
      const last = h[h.length - 1];
      return `<polyline points="${pts}" fill="none" stroke="${colour}" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/>
              <circle cx="${X(h.length - 1)}" cy="${Y(last[key])}" r="2.7" fill="${colour}"/>`;
    };

    return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="height:132px">
      ${grid}
      <text x="${L}" y="${H - 4}" fill="#5f6879" font-size="8" font-family="monospace">W1</text>
      <text x="${W - Rr}" y="${H - 4}" fill="#5f6879" font-size="8" font-family="monospace" text-anchor="end">W${G.week}</text>
      ${band}
      ${series('vale', RIVALS.vale.colour)}
      ${series('granger', RIVALS.granger.colour)}
      ${series('you', 'var(--amber)')}
    </svg>`;
  }

  /* ================= interaction ================= */
  document.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;

    if (t.dataset.preset) { setup.preset = t.dataset.preset; renderIntro(); return; }
    if (t.dataset.diff) { setup.difficulty = t.dataset.diff; renderIntro(); return; }
    if (t.id === 'start') { startGame(); return; }
    if (t.dataset.restart) { restart(); return; }
    if (t.dataset.same) { $('#intro').classList.remove('hide'); $('#results').classList.add('hide'); startGame(); return; }
    if (t.dataset.skip) { skipElection(); return; }
    if (t.dataset.neg) { answerNegotiation(t.dataset.neg === 'yes'); return; }

    if (!G) return;

    if (t.dataset.act) {
      const a = ACTION_BY_ID[t.dataset.act];
      if (!canRun(G, a)) { toast(G.funds < a.funds ? 'Not enough cash.' : 'That breaks the spending limit.'); return; }
      if (a.pick === 'bloc') { G._sub = { id: a.id, kind: 'bloc' }; G.phase = 'sub'; renderGame(); return; }
      if (a.pick === 'type') { G._sub = { id: a.id, kind: 'type' }; G.phase = 'sub'; renderGame(); return; }
      if (a.pick === 'axis') { G._sub = { id: 'policy', kind: 'axis' }; G.phase = 'sub'; renderGame(); return; }
      G.pending = doAction(G, a.id);
      G.phase = 'actionout'; renderGame(); return;
    }

    if (t.dataset.bloc) { G.pending = doAction(G, 'canvass', { bloc: t.dataset.bloc }); G.phase = 'actionout'; renderGame(); return; }
    if (t.dataset.type) { G.pending = doAction(G, 'target', { type: t.dataset.type }); G.phase = 'actionout'; renderGame(); return; }
    if (t.dataset.axis) { G.pending = doAction(G, 'policy', { axis: t.dataset.axis, dir: +t.dataset.dir }); G.phase = 'actionout'; renderGame(); return; }
    if (t.dataset.back) { G.phase = 'action'; G._sub = null; renderGame(); return; }

    if (t.dataset.next !== undefined) {
      if (G.phase === 'actionout') {
        if (G.currentEvent) { G.phase = 'event'; renderGame(); } else endWeek();
        return;
      }
      if (G.phase === 'eventout') { endWeek(); return; }
      if (G.phase === 'debateout') {
        if (G.debateIndex < DEBATE.length - 1) { G.debateIndex++; G.phase = 'debate'; renderGame(); }
        else finishDebate();
        return;
      }
    }

    if (t.dataset.ev) { G.pending = resolveEvent(G, +t.dataset.ev); G.phase = 'eventout'; renderGame(); return; }
    if (t.dataset.deb) { G.pending = debateAnswer(G, +t.dataset.deb); G.phase = 'debateout'; renderGame(); return; }
  });

  function endWeek() {
    advanceWeek(G);
    if (G.phase === 'results') return showElection();
    renderGame();
  }

  function finishDebate() {
    const s = G.debateScore;
    const bonus = s >= 7 ? 1.8 : s >= 5 ? 1.0 : s >= 3 ? 0.2 : -0.9;
    const verdict = s >= 7 ? 'You win on points and on clips. Three days of momentum follow you around.'
      : s >= 5 ? 'Broadly a draw, which against two opponents is a win.'
        : s >= 3 ? 'You survive it. Nobody remembers a single answer, including you.'
          : 'It is a bad night. Two answers will be replayed for a decade.';
    applyFx(G, { momentum: bonus, trust: s >= 7 ? 3 : s >= 5 ? 1 : -2 });
    G.log.unshift({ week: G.week, text: `<b>The leaders' debate.</b> ${verdict}` });
    advanceWeek(G);
    if (G.phase === 'results') return showElection();
    renderGame();
  }

  /* ================= election night ================= */
  function showElection() {
    ELECTION = runElection(G);
    $('#game').classList.add('hide');
    $('#results').classList.remove('hide');
    const R = ELECTION;

    $('#results').innerHTML = `
      <div class="res-head">
        <span class="kicker">Election night · 120 seats · ${esc(G.party)}</span>
        <h2 id="el-head">The count</h2>
        <p id="el-sub">Declarations coming in. Safe seats first; the marginals will decide it.</p>
      </div>

      <div class="tally" id="el-tally">
        ${['you', 'granger', 'vale', 'other'].map(p => `
          <div class="tcell" data-p="${p}">
            <span class="tsw" style="background:${p === 'you' ? 'var(--amber)' : p === 'other' ? '#4b5466' : RIVALS[p].colour}"></span>
            <span class="tname">${p === 'you' ? esc(G.party) : p === 'other' ? 'Others' : RIVALS[p].short}</span>
            <b class="tnum" id="tn-${p}">0</b>
          </div>`).join('')}
        <div class="tcell"><span class="tsw" style="background:#2a3242"></span><span class="tname">Declared</span><b class="tnum" id="tn-declared">0</b></div>
      </div>

      <div class="map" id="el-map">${R.rows.map(r => `<i data-seat="${r.seat.id}" title="${esc(r.seat.name)}"></i>`).join('')}</div>
      <div class="mapcap">Each square is a constituency · ${MAJORITY} for a majority</div>

      <div class="ticker" style="border-radius:10px" id="el-ticker"><span class="live">DECLARING</span><span class="txt" id="el-last">Waiting for the first declaration…</span></div>

      <p style="margin-top:18px"><button class="btn ghost" data-skip="1" id="el-skip">Skip to the result &rarr;</button></p>

      <div id="verdict"></div>`;

    window.scrollTo(0, 0);
    runDeclarations();
  }

  function runDeclarations() {
    const R = ELECTION;
    const cells = [...document.querySelectorAll('#el-map i')];
    let i = 0;
    const step = 3;
    const speed = 75;
    clearInterval(elTimer);
    elTimer = setInterval(() => {
      if (i >= R.decls.length) { clearInterval(elTimer); finishCount(); return; }
      for (let k = 0; k < step && i < R.decls.length; k++, i++) {
        const d = R.decls[i];
        const c = cells.find(x => +x.dataset.seat === d.id);
        if (c) c.className = d.winner;
        if (k === step - 1 || i === R.decls.length - 1) {
          $('#el-last').textContent = declText(d);
        }
        for (const p of ['you', 'granger', 'vale', 'other']) {
          const el = $('#tn-' + p);
          if (el) el.textContent = d.counts[p];
        }
        const dt = $('#tn-declared');
        if (dt) dt.textContent = i + 1;
      }
    }, speed);
  }

  function declText(d) {
    const w = d.winner === 'you' ? 'YOU HOLD' : d.winner === 'granger' ? 'GRANGER' : d.winner === 'vale' ? 'VALE' : 'OTHER';
    const verb = d.winner === d.holder ? 'hold' : 'GAIN';
    return `${d.name.toUpperCase()} — ${d.winner === 'you' ? 'YOU' : w} ${verb}, majority ${d.margin.toFixed(0)} pts, turnout ${d.turnout}%.`;
  }

  function skipElection() {
    clearInterval(elTimer);
    const R = ELECTION;
    const cells = [...document.querySelectorAll('#el-map i')];
    R.decls.forEach((d, i) => {
      const c = cells.find(x => +x.dataset.seat === d.id);
      if (c) c.className = d.winner;
      for (const p of ['you', 'granger', 'vale', 'other']) {
        const el = $('#tn-' + p);
        if (el) el.textContent = d.counts[p];
      }
    });
    const dt = $('#tn-declared');
    if (dt) dt.textContent = R.decls.length;
    $('#el-last').textContent = 'All 120 constituencies declared.';
    finishCount();
  }

  function finishCount() {
    const R = ELECTION;
    const c = R.counts;
    const won = c.you >= MAJORITY;
    const head = $('#el-head'), sub = $('#el-sub');
    head.innerHTML = `${c.you} seats <em style="color:var(--muted);font-size:.5em;font-style:normal">/ 120</em>`;
    sub.textContent = `${R.national.you.toFixed(1)}% of the vote · turnout ${R.turnout.toFixed(1)}% · ${R.gains.length} gains, ${R.losses.length} losses`;

    const skip = $('#el-skip');
    if (skip) skip.style.display = 'none';

    const V = verdictFor(G, { counts: c, national: R.national, turnout: R.turnout, gains: R.gains, losses: R.losses, bestType: R.bestType });
    const cs = coalitionState(G, { counts: c });
    const canNegotiate = cs && !cs.impossible && c.you < MAJORITY;

    $('#verdict').innerHTML = `
      <div class="verdict">
        <span class="kicker">The result</span>
        <h3>${esc(V.headline)} — <em style="font-family:var(--serif);color:var(--amber)">${esc(V.tag)}</em></h3>
        <p>${esc(V.body)}</p>
        <div class="statsgrid">
          <div class="sg"><b style="color:var(--amber)">${c.you}</b><span>Your seats</span></div>
          <div class="sg"><b style="color:${RIVALS.granger.colour}">${c.granger}</b><span>Granger</span></div>
          <div class="sg"><b style="color:${RIVALS.vale.colour}">${c.vale}</b><span>Vale</span></div>
          <div class="sg"><b>${c.other}</b><span>Others</span></div>
          <div class="sg"><b>${R.national.you.toFixed(1)}%</b><span>Your vote</span></div>
          <div class="sg"><b>${G.debateScore.toFixed(1)}</b><span>Debate score</span></div>
        </div>
        <div class="resbtns">
          ${canNegotiate ? '<button class="btn" data-neg-open="1" id="negopen">Enter coalition talks &rarr;</button>' : ''}
          <button class="btn ${canNegotiate ? 'ghost' : ''}" data-restart="1">Run again &rarr;</button>
        </div>
      </div>`;

    if (canNegotiate) {
      document.getElementById('negopen').addEventListener('click', () => startNegotiation(cs));
    }
  }

  /* ---------------- coalition ---------------- */
  function startNegotiation(cs) {
    const demands = coalitionDemands(G, cs.partner);
    NEG = { cs, demands, i: 0, score: 0, log: [] };
    renderNegotiation();
  }

  function renderNegotiation() {
    const { cs, demands, i, score, log } = NEG;
    const done = i >= demands.length;
    const partnerName = cs.partner === 'other' ? 'the independents and small parties' : RIVALS[cs.partner].name;

    if (done) return renderNegotiationOutcome();

    const d = demands[i];
    $('#verdict').innerHTML = `
      <div class="verdict">
        <span class="kicker">Coalition talks · round ${i + 1} of ${demands.length}</span>
        <h3>${cs.partner === 'other' ? 'The crossbench' : RIVALS[cs.partner].party} wants something</h3>
        <p style="color:var(--muted);font-size:13px">You hold ${cs.counts ? cs.counts.you : ''}${cs.counts ? ' seats' : ''}. You need ${cs.need} more to govern. ${partnerName} has ${cs.seats}. Their price:</p>
        <div class="flash" style="border-left-color:${cs.partner === 'other' ? '#4b5466' : RIVALS[cs.partner].colour}">
          <b>${esc(d.text)}</b>
          <div style="color:var(--muted);font-size:12px;margin-top:6px">${esc(d.detail)}</div>
        </div>
        <div class="resbtns" style="margin-top:18px">
          <button class="btn" data-neg="yes">Accept the demand</button>
          <button class="btn ghost" data-neg="no">Refuse</button>
        </div>
        <p style="color:#5f6879;font-size:11.5px;margin-top:14px">Goodwill: ${score > 0 ? '+' : ''}${score}${log.length ? ' · ' + log.join(' · ') : ''}</p>
      </div>`;
  }

  function answerNegotiation(yes) {
    const { demands, i, cs } = NEG;
    const d = demands[i];
    if (yes) {
      NEG.score += d.kind === 'spend' ? 0.5 : 1;
      NEG.log.push('conceded');
      if (d.kind === 'policy') {
        G.pos[d.axis] = clamp(G.pos[d.axis] + d.dir, -2, 2);
        G.unity = clamp(G.unity - 3, 0, 100);
      } else {
        G.trust = clamp(G.trust - 3, 0, 100);
      }
    } else {
      NEG.score -= d.kind === 'spend' ? 0.3 : 0.8;
      NEG.log.push('refused');
    }
    NEG.i++;
    renderNegotiation();
  }

  function renderNegotiationOutcome() {
    const { cs, score } = NEG;
    const deal = score >= 1;
    const partnerName = cs.partner === 'other' ? 'the crossbench' : RIVALS[cs.partner].party;
    const text = deal
      ? `At 2:40am, on the fourth draft of a document that will be broken within eighteen months, ${partnerName} agrees to support your government. You are Prime Minister — of a coalition that disagrees about almost everything, on a timetable nobody believes.`
      : `The talks collapse on a Tuesday. ${partnerName} walk out citing "a lack of seriousness", and by the weekend they are in a confidence arrangement with your rival. You are the largest party in opposition, which is a very specific sort of hell.`;

    $('#verdict').innerHTML = `
      <div class="verdict">
        <span class="kicker">The outcome</span>
        <h3>${deal ? 'You form a government' : 'The talks collapse'}</h3>
        <p>${esc(text)}</p>
        <div class="statsgrid">
          <div class="sg"><b style="color:var(--amber)">${cs.counts ? cs.counts.you : ''}</b><span>Your seats</span></div>
          <div class="sg"><b>${cs.seats}</b><span>Partner seats</span></div>
          <div class="sg"><b>${score > 0 ? '+' : ''}${score.toFixed(1)}</b><span>Goodwill</span></div>
          <div class="sg"><b>${Math.round(G.unity)}</b><span>Party unity</span></div>
        </div>
        <div class="resbtns"><button class="btn" data-restart="1">Run it again &rarr;</button></div>
      </div>`;
  }

  function restart() {
    clearInterval(elTimer);
    $('#results').classList.add('hide');
    $('#intro').classList.remove('hide');
    G = null; ELECTION = null; NEG = null;
    renderIntro();
    window.scrollTo(0, 0);
  }

  renderIntro();
  $('#f-cand').addEventListener('keydown', e => { if (e.key === 'Enter') startGame(); });
})();
