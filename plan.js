// Пересчёт дня. run: последнее событие дня {id, at, on}: on=true выехал к id, on=false приехал в id.
const MIN = 60000, DAY = 864e5;
const localDay = (ms, off) => Math.floor((ms + off * 60 * MIN) / DAY);
const clock = (ms, off) => { const m = ((Math.round(ms / MIN) + off * 60) % 1440 + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const km = (a, b) => { const r = Math.PI / 180, x = (b[1] - a[1]) * r * Math.cos((a[0] + b[0]) / 2 * r), y = (b[0] - a[0]) * r; return Math.hypot(x, y) * 6371; };
const roadKm = (a, b) => km(a, b) * 1.4;
const guess = (a, b) => { const d = roadKm(a, b); return Math.round(5 + d / (d > 60 ? 55 : 32) * 60); };
const dayList = (i, st) => { const out = [...DAYS[i].list]; for (const [id, before] of DAYS[i].more) if (st.add[id + i]) out.splice(out.indexOf(before), 0, id); return out; };
const origin = i => i ? S[DAYS[i - 1].list.at(-1)].at : START_AT;
// st: {add, off, swap, done, runs}. live: осталось минут до цели по GPS или null
function plan(i, st, run, now, live) {
  const day = DAYS[i], list = dayList(i, st), ref = run ? run.d ?? localDay(run.at, day.off) : FIRST_DAY + i;
  const ms = (m, off) => ref * DAY + (m - off * 60) * MIN;
  const cut = run ? list.indexOf(run.id) : -1;
  let t = ms(day.go, day.off), from = { id: null, at: origin(i) }, first = true;
  return list.map((id, j) => {
    const was = S[id], key = i + id, passed = !!st.done[key];
    const target = !!run && run.on && first && !passed && j >= cut, leave = run && run.on && j === cut ? run.at : t;
    const legOf = s => s.drive != null && s.after === from.id && (from.id || from.start !== false) ? s.drive : guess(from.at, s.at);
    const reach = s => { const by = target && live != null ? now + live * MIN : leave + legOf(s) * MIN; return Math.max(target ? Math.max(by, now) : by, s.open != null ? ms(s.open, s.off) : 0); };
    const late = (s, at) => s.last != null && at > ms(s.last, s.off);
    const skip = why => ({ s: was, was, key, passed, state: 'skip', why, at: reach(was), leave });
    if (!passed) {
      if (st.off[key]) return skip('user');
      if (run && j < cut) return skip('passed');
    }
    let s = was, state = '';
    if (st.swap[key] && was.alt) { s = S[was.alt]; state = 'swap'; }
    let at = reach(s);
    if (run && !passed && late(s, at)) {
      const other = state ? null : was.alt && S[was.alt], a = other && reach(other);
      if (other && !late(other, a)) { s = other; at = a; state = 'swap'; } else return skip('late');
    }
    const leg = legOf(s), dist = roadKm(from.at, s.at);
    if (!passed) first = false;
    from = { id: state ? '~' : id, at: s.at };
    t = passed && run && !run.on && j === cut ? Math.max(run.at + s.stay * MIN, now) : at + s.stay * MIN;
    const base = { s, was, key, passed, state, at, leave, leg, dist, until: at + s.stay * MIN };
    if (passed && run && !run.on && j === cut) { base.at = run.at; base.until = run.at + s.stay * MIN; }
    if (s.last != null) base.latest = ms(s.last, s.off) - leg * MIN;
    return base;
  });
}
if (typeof module !== 'undefined') module.exports = { plan, clock };
