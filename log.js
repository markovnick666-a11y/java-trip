// Журнал: дни по GPS, расходы и одометр. Всё хранится в телефоне
let log = Object.assign({ days: {}, notes: [] }, read('java-trip-log'));
const saveLog = () => { write('java-trip-log', log); later(); };
const KINDS = ['Топливо', 'Еда', 'Отель', 'Билеты', 'Машина', 'Другое'];
const rub = n => Number(n || 0).toLocaleString('ru-RU') + ' Rp', k1 = n => n < 10 ? n.toFixed(1).replace('.', ',') : Math.round(n).toLocaleString('ru-RU');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const dayName = (d, o) => new Date(d * DAY).toLocaleDateString('ru-RU', { timeZone: 'UTC', ...o });
const dayTitle = d => DAYS[d - FIRST_DAY]?.title || 'Поездка вне плана';
const odoKm = () => { const o = log.notes.map(n => n.odo).filter(Boolean); return o.length > 1 ? Math.max(...o) - Math.min(...o) : null; };
function logDay(day) { return log.days[day] ||= { km: 0, move: 0, max: 0, top: null, alts: [], pts: [], from: null, to: null }; }
function trackPic(p) {
  if (p.length < 5) return '';
  const w = Math.cos(p[0][0] * Math.PI / 180), X = p.map(q => q[1] * w), Y = p.map(q => -q[0]), x0 = Math.min(...X), y0 = Math.min(...Y), s = 88 / Math.max(Math.max(...X) - x0, Math.max(...Y) - y0, .002), n = Math.ceil(p.length / 300);
  return `<svg class="tr" viewBox="0 0 100 100" aria-hidden="true"><path d="M${p.map((q, k) => k % n && k < p.length - 1 ? '' : `${((X[k] - x0) * s + 6).toFixed(1)} ${((Y[k] - y0) * s + 6).toFixed(1)}`).filter(Boolean).join('L')}"/></svg>`;
}
const LOG = () => {
  if (!cloud.user) auth().catch(() => {});   // окно входа должно открыться сразу по нажатию
  const ds = Object.entries(log.days).filter(([d, x]) => x.km >= .1 || log.notes.some(n => tzDay(n.t) === +d)).map(([d]) => +d);
  for (const n of log.notes) if (!ds.includes(tzDay(n.t))) ds.push(tzDay(n.t));
  for (const [k, t] of Object.entries(st.done)) if (!ds.includes(tzDay(t))) ds.push(tzDay(t));
  ds.sort((a, b) => b - a);
  const all = Object.values(log.days), sum = f => all.reduce((a, x) => a + (f(x) || 0), 0), odo = odoKm(), money = log.notes.reduce((a, n) => a + (n.sum || 0), 0), top = Math.max(-1, ...all.map(x => x.top ?? -1));
  return `<div class="wrap top"><h1 class="big">Журнал</h1>
  ${ACC()}
  <div class="sum">${tile('Проехал', k1(sum(x => x.km)), ' км', odo ? `<small>по одометру ${odo.toLocaleString('ru-RU')} км</small>` : '')}${tile('В движении', span(sum(x => x.move) / 60))}${tile('Потратил', money >= 1e6 ? (money / 1e6).toFixed(1).replace('.', ',') : Math.round(money / 1e3), money >= 1e6 ? ' млн' : ' тыс.', '<small>рупий</small>')}${tile('Выше всего', top >= 0 ? Math.round(top).toLocaleString('ru-RU') : '–', ' м')}</div>
  <button class="btn go" data-note>Добавить запись</button>
  ${ds.map(d => { const x = log.days[d] || { km: 0, move: 0, max: 0, pts: [] }, ns = log.notes.filter(n => tzDay(n.t) === d), dn = Object.entries(st.done).filter(([k, t]) => tzDay(t) === d).sort((a, b) => a[1] - b[1]);
    return `<section class="ld"><div class="lh"><div><h2 class="big">${dayName(d, { day: 'numeric', month: 'long' })}</h2><p class="mut">${dayTitle(d)}</p></div>${trackPic(x.pts || [])}</div>
    ${x.km >= .1 ? `<p><b>${k1(x.km)} км</b> за ${span(x.move / 60)}${x.move > 60 ? `, в среднем ${Math.round(x.km / x.move * 3600)} км/ч` : ''}, максимум ${Math.round(x.max)} км/ч${x.top != null ? `, высота до ${Math.round(x.top)} м` : ''}</p>` : ''}
    ${dn.length ? `<ul>${dn.map(([k, t]) => { const s = S[st.swap[k] ? S[k.slice(1)].alt : k.slice(1)]; return `<li><b>${clock(t, s.off)}</b> ${s.name}</li>`; }).join('')}</ul>` : ''}
    ${ns.map(n => `<button class="nt" data-note="${n.id}"><span><b>${n.k}</b>${n.txt ? ' ' + esc(n.txt) : ''}${n.odo ? `<small>одометр ${n.odo.toLocaleString('ru-RU')} км</small>` : ''}</span><b>${n.sum ? rub(n.sum) : ''}</b></button>`).join('')}</section>`; }).join('') || '<p class="state">Журнал пока пуст. Нажми «Едем» перед выездом, и километры начнут записываться сами. Расходы и показания одометра можно добавить уже сейчас.</p>'}
  <div class="tools"><button class="btn" data-backup>Сохранить копию журнала</button><button class="btn" data-gpx>Выгрузить трек GPX</button><label class="btn">Восстановить из копии<input type="file" accept=".json,application/json" id="restore" hidden></label></div>
  <p class="mut fine">${cloud.user ? 'Журнал хранится в телефоне и в твоём облаке.' : 'Сейчас журнал хранится только в этом телефоне. Войди через Google, и он сохранится в облаке.'} Километры считаются по GPS, пока приложение открыто. Чтобы знать точный пробег, запиши одометр в начале и в конце.</p></div>`;
};
function openNote(id) {
  const n = log.notes.find(x => x.id === id) || { k: 'Топливо' };
  $('#sheet').innerHTML = `<form class="sheet" id="nf" data-id="${n.id || ''}"><div class="lh"><h2 class="big">${n.id ? 'Запись' : 'Новая запись'}</h2><button type="button" class="round" data-close aria-label="Закрыть">${ICON.close}</button></div>
  <div class="kinds">${KINDS.map(k => `<label><input type="radio" name="k" value="${k}" ${k === n.k ? 'checked' : ''}><span>${k}</span></label>`).join('')}</div>
  <label class="f">Сумма, рупий<input name="sum" inputmode="numeric" autocomplete="off" value="${n.sum || ''}"></label>
  <label class="f">Одометр, км<input name="odo" inputmode="numeric" autocomplete="off" value="${n.odo || ''}"></label>
  <label class="f">Заметка<input name="txt" autocomplete="off" maxlength="140" value="${esc(n.txt || '')}"></label>
  <div class="act"><button class="btn go">Сохранить</button>${n.id ? `<button type="button" class="btn" data-delnote="${n.id}">Удалить запись</button>` : ''}</div></form>`;
  if (!$('#sheet').open) $('#sheet').showModal();
}
document.addEventListener('submit', e => {
  if (e.target.id !== 'nf') return; e.preventDefault();
  const f = new FormData(e.target), num = k => Number(String(f.get(k)).replace(/\D/g, '')) || 0, id = e.target.dataset.id;
  const n = { k: f.get('k'), sum: num('sum'), odo: num('odo'), txt: String(f.get('txt')).trim() };
  if (!n.sum && !n.odo && !n.txt) { toast('Впиши сумму, одометр или заметку'); return; }
  const old = log.notes.find(x => x.id === id);
  if (old) Object.assign(old, n, { m: Date.now() }); else log.notes.push({ id: Date.now().toString(36), t: Date.now(), ...n });
  log.notes.sort((a, b) => a.t - b.t); saveLog(); $('#sheet').close(); render(); toast('Записал');
});
async function give(name, type, text) {   // «Поделиться» на телефоне, иначе обычная загрузка
  const f = new File([text], name, { type });
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
const backup = () => give('java-trip-journal.json', 'application/json', JSON.stringify({ app: 'java-trip', v: 1, log, done: st.done }));
function gpx() {
  const d = Object.entries(log.days).filter(([, x]) => x.pts?.length > 1); if (!d.length) { toast('Трека пока нет. Он появится после первой поездки'); return; }
  give('java-trip.gpx', 'application/gpx+xml', `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="java-trip" xmlns="http://www.topografix.com/GPX/1/1">${d.map(([k, x]) => `<trk><name>${dayName(+k, { day: 'numeric', month: 'long' })}, ${dayTitle(+k)}</name>${cut(x.pts).map(g => `<trkseg>${g.map(p => `<trkpt lat="${p[0]}" lon="${p[1]}">${p[3] != null ? `<ele>${p[3]}</ele>` : ''}<time>${new Date(p[2] * 1000).toISOString()}</time></trkpt>`).join('')}</trkseg>`).join('')}</trk>`).join('')}</gpx>`);
}
const cut = p => { const o = [[]]; p.forEach((q, k) => { if (k && q[2] - p[k - 1][2] > 600) o.push([]); o.at(-1).push(q); }); return o; };   // разрыв больше 10 минут начинает новый кусок
document.addEventListener('change', async e => {
  if (e.target.id !== 'restore' || !e.target.files[0]) return;
  try {
    const j = JSON.parse(await e.target.files[0].text()); if (j.app !== 'java-trip' || !j.log?.days || !Array.isArray(j.log.notes)) throw 0;
    for (const [d, x] of Object.entries(j.log.days)) if (/^\d+$/.test(d) && typeof x.km === 'number' && x.km > (log.days[d]?.km ?? -1)) log.days[d] = { km: x.km, move: +x.move || 0, max: +x.max || 0, top: x.top == null ? null : +x.top, alts: [], pts: (x.pts || []).map(p => p.map(q => q == null ? null : +q)) };
    for (const n of j.log.notes) if (n.id && KINDS.includes(n.k) && !log.notes.some(o => o.id === n.id)) log.notes.push({ id: String(n.id).replace(/\W/g, ''), t: +n.t, k: n.k, sum: +n.sum || 0, odo: +n.odo || 0, txt: String(n.txt || '') });
    for (const [k, t] of Object.entries(j.done || {})) if (S[k.slice(1)] && !st.done[k]) st.done[k] = +t;
    log.notes.sort((a, b) => a.t - b.t); saveLog(); save(); render(); toast('Журнал восстановлен');
  } catch { toast('Это не копия журнала'); }
});
