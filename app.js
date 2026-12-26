const $ = s => document.querySelector(s);
const svg = (d, box = 24, extra = '') => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const ICON = {
  now: svg('<path d="M12 3 5 20l7-4 7 4z"/>'), list: svg('<path d="M9 3 6 21M15 3l3 18M12 4v3M12 11v3M12 18v2"/>'), map: svg('<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>'),
  arrow: svg('<path d="M24 4 9 21h9v23h12V21h9z" fill="currentColor" stroke="none"/>', 48), close: svg('<path d="M6 6l12 12M18 6 6 18"/>'), info: svg('<path d="M5 7h14M5 12h14M5 17h9"/>'),
  log: svg('<path d="M6 3h13v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 3v18M11.5 8h4M11.5 12h4"/>'),
  voice: svg('<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'),
  phone: svg('<path d="M6 3h3l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>'), check: svg('<path d="m5 13 4 4L19 7" stroke-width="3"/>'), gps: svg('<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'),
  road: svg('<path d="M4 15h16l-2 4H6zM7 15V9h9l2 6M10 9V5h3v4"/>'), sight: svg('<path d="m3 19 6-11 4 6 2-3 6 8z"/>'), food: svg('<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 2-4 6-3 10h3"/>'), hotel: svg('<path d="M3 5v14M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6"/>'), service: svg('<path d="M14 6a5 5 0 0 1 6-1l-3 3 2 2 3-3a5 5 0 0 1-7 6l-8 8-3-3 8-8a5 5 0 0 1 2-4z"/>'), mall: svg('<path d="M5 8h14l1 13H4zM9 11V6a3 3 0 0 1 6 0v5"/>'),
};
// ---------- Состояние
const KEY = 'java-trip-app-2';
const st = Object.assign({ add: {}, off: {}, swap: {}, done: {}, runs: {}, hist: [] }, read(KEY));
let tab = 'now', view = null, changes = [], gps = null, watch = null, map = null, install = null;
function read(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }
function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
const save = () => { st.u = Date.now(); write(KEY, st); later(20000); };
const snap = () => JSON.stringify({ done: st.done, runs: st.runs, off: st.off, swap: st.swap, add: st.add });
const remember = () => { st.hist = [...st.hist, snap()].slice(-12); };
const undo = () => { const x = st.hist.pop(); if (x) Object.assign(st, JSON.parse(x)); changes = []; save(); render(); };

const tzDay = now => { const d = new Date(now); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY; };
const phoneDay = ms => tzDay(ms);
// после полуночи день поездки продолжается, пока не отмечена его последняя точка
const today = () => {
  const t = tzDay(Date.now()) - FIRST_DAY, y = t - 1, r = st.runs[y]; if (!r || !DAYS[y] || st.done[y + DAYS[y].list.at(-1)]) return t;
  const next = DAYS[t] ? (FIRST_DAY + t) * DAY + (DAYS[t].go - DAYS[t].off * 60 - 120) * MIN : 0, age = Date.now() - r.at;
  return age < 72e6 && ((r.on && age < 324e5) || Date.now() < next) ? y : t;
};
const cur = () => view ?? Math.min(LAST, Math.max(0, today()));
// Отметки пробного запуска до поездки на следующий день не действуют
const fresh = i => { const t = tzDay(Date.now()), keep = {}; for (const [k, at] of Object.entries(st.done)) if (phoneDay(at) === t || phoneDay(at) >= FIRST_DAY + Number(k[0])) keep[k] = at; return { ...st, done: keep }; };
const runOf = i => { const r = st.runs[i]; return r && (phoneDay(r.at) === tzDay(Date.now()) || (i === today() && Date.now() - r.at < 72e6)) ? r : null; };
const dayOf = i => runOf(i)?.d ?? tzDay(Date.now());
const leftByGps = i => { const r = runOf(i); if (!gps || !r?.on || Date.now() - gps.t > 180000) return null; const s = S[st.swap[i + r.id] ? S[r.id].alt : r.id], d = leftKm(s); return Math.round((Math.min(d, 25) / 30 + Math.max(0, d - 25) / 50) * 60); };
const see = (i = cur()) => { const run = runOf(i), list = plan(i, fresh(i), run, Date.now(), leftByGps(i)), n = list.findIndex(p => !p.passed && p.state !== 'skip'); return { i, run, list, n, p: list[n], here: run && !run.on ? list.find(p => p.was.id === run.id && p.passed) : null }; };

// ---------- Текст
const date = i => new Date((FIRST_DAY + i) * DAY);
const say = (i, o) => date(i).toLocaleDateString('ru-RU', { timeZone: 'UTC', ...o });
const span = m => { m = Math.max(0, Math.round(m)); const a = Math.floor(m / 60), b = m % 60; return a ? a + ' ч' + (b ? ' ' + b + ' мин' : '') : b + ' мин'; };
const dist = d => d < 1 ? 'рядом' : (d < 10 ? Math.round(d) : Math.round(d / 5) * 5) + ' км';
// прямые адреса миниатюр; размеры только стандартные (330, 960, 960)
const photo = (k, w = 960) => { const [h, n] = PHOTOS[k], f = encodeURIComponent(n.replace(/ /g, '_')); return `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h}/${f}/${w}px-${f}`; };
const img = (k, w, alt = '') => `<img src="${photo(k, w)}" alt="${alt}" crossorigin="anonymous" decoding="async">`;
// фото не пришло: ещё три попытки, пока их нет, виден ровный фон
document.addEventListener('error', e => {
  const t = e.target; if (t.tagName !== 'IMG') return;
  const n = +(t.dataset.n || 0); t.style.visibility = 'hidden';
  if (n < 3) setTimeout(() => { t.dataset.n = n + 1; const u = t.src; t.src = ''; t.src = u; }, 1500 * 3 ** n);
}, true);
document.addEventListener('load', e => { if (e.target.tagName === 'IMG') e.target.style.visibility = ''; }, true);
const nav = s => `https://www.google.com/maps/dir/?api=1&travelmode=driving&dir_action=navigate&destination=${s.at[0]},${s.at[1]}`;
// остаток дня одним маршрутом: Google Maps на телефоне берёт до трёх промежуточных точек
const navDay = a => { const q = a.slice(0, 4).map(p => p.s.at.join(',')), end = q.pop(); return `https://www.google.com/maps/dir/?api=1&travelmode=driving&dir_action=navigate&destination=${end}&waypoints=${encodeURIComponent(q.join('|'))}`; };
const wa = t => 'https://wa.me/' + t.replace(/\D/g, '');
const toast = (() => { let t; return s => { const e = $('#toast'); e.textContent = s; e.classList.add('on'); clearTimeout(t); t = setTimeout(() => e.classList.remove('on'), 4200); }; })();

// ---------- Погода (Open-Meteo)
let sky = read('java-trip-sky');
async function loadSky() {
  if (sky.t && Date.now() - sky.t < 2 * 36e5 && sky.d) return;
  const ids = Object.keys(S), url = `https://api.open-meteo.com/v1/forecast?latitude=${ids.map(i => S[i].at[0])}&longitude=${ids.map(i => S[i].at[1])}&hourly=temperature_2m,precipitation_probability&timeformat=unixtime&timezone=UTC&forecast_days=9`;
  try { const r = await fetch(url); if (!r.ok) return; const d = {}; (await r.json()).forEach((x, k) => { d[ids[k]] = { t: x.hourly.time[0], c: x.hourly.temperature_2m, p: x.hourly.precipitation_probability }; }); sky = { t: Date.now(), d }; write('java-trip-sky', sky); render(); } catch {}
}
const weather = (s, at) => { const w = sky.d?.[s.id]; if (!w) return null; const k = Math.round((at / 1000 - w.t) / 3600); if (w.c[k] == null) return null; return { c: Math.round(w.c[k]), p: w.p[k] ?? 0 }; };
const skyText = (s, at) => { const w = weather(s, at); return w ? `${w.c}°, дождь ${w.p}%` : ''; };

// ---------- Действия
function diff(before, after) {
  const out = [];
  after.forEach(p => { const b = before.find(x => x.key === p.key); if (!b || p.passed) return;
    if (p.state === 'swap' && b.state !== 'swap') out.push(`${p.was.short}: не успеваем к ${clock(limit(p.was, p), p.was.off)}. Вместо этого ${p.s.name}`);
    if (p.state === 'skip' && b.state !== 'skip' && p.why === 'late') out.push(`${p.was.short}: не успеваем, пропускаем`);
    if (p.state !== 'skip' && b.state === 'skip') out.push(`${p.s.short}: снова успеваем`); });
  return out;
}
const limit = (s, p) => { const d = localDay(p.at, s.off); return d * DAY + (s.last - s.off * 60) * MIN; };
const change = fn => { const before = see(); remember(); fn(before); changes = diff(before.list, see().list); save(); render(); };
const go = () => { change(v => { st.runs[v.i] = { id: v.p.was.id, at: Date.now(), on: true, d: dayOf(v.i) }; }); track(true); };
const arrive = key => change(v => { const i = Number(key[0]), id = key.slice(1); st.done[key] = Date.now(); if (i === today() || st.runs[i]) st.runs[i] = { id, at: Date.now(), on: false, d: dayOf(i) }; });
const unmark = key => change(() => { const i = Number(key[0]); delete st.done[key]; if (st.runs[i]?.id === key.slice(1)) delete st.runs[i]; });
function track(ask) {
  if (watch != null || !navigator.geolocation) return;
  if (!ask && !read('java-trip-gps').on) return;
  watch = navigator.geolocation.watchPosition(p => { gps = { at: [p.coords.latitude, p.coords.longitude], t: Date.now() }; write('java-trip-gps', { on: 1 }); record(p.coords, Date.now()); lookAround(); if (tab === 'map') me(); else if (!inDrive()) soft(); }, () => { navigator.geolocation.clearWatch(watch); watch = null; }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 30000 });
}
let softAt = 0;
const soft = () => { if (Date.now() - softAt > 20000 && !$('#sheet').open) { softAt = Date.now(); render(true); } };

// ---------- Экраны
const NOW = () => {
  const v = see(), { p, run, here } = v, i = v.i, moving = !!(p && run?.on), left = p ? (p.at - Date.now()) / MIN : 0;
  const ph = p ? p.s.ph : DAYS[i].ph, isToday = i === today(), before = today() < 0 && !run;
  let state = '';
  if (moving) state = left > 1 ? `<b>В пути.</b> Выехал в ${clock(run.at, DAYS[i].off)}, осталось ${span(left)}` : '<b>По расчёту ты уже на месте.</b>';
  else if (here && p) state = `<b>${here.s.short}.</b> Приехал в ${clock(run.at, here.s.off)}, по плану до ${clock(here.until, here.s.off)}`;
  else if (before) state = `<b>${today() === -1 ? 'Завтра выезд.' : 'Скоро выезд.'}</b> По плану в ${clock(v.list[0].leave, DAYS[i].off)}`;
  else if (p && !run && v.n === 0) state = `По плану выезд в ${clock(p.leave, DAYS[i].off)}`;
  const limitNote = p && !moving && p.latest != null && (run || isToday || before) ? `<p class="mut">Крайний выезд ${clock(p.latest, here ? here.s.off : DAYS[i].off)}, иначе план изменится</p>` : '';
  const w = p && weather(p.s, p.at);
  const sign = p ? `<button class="sign ${p.s.kind}" data-open="${p.key}"><div><div class="name ${p.s.short.length > 9 ? 'long' : ''}"><h1 class="big">${p.s.short}</h1>${ICON.arrow}</div>
    <dl><div><dt>${gps && moving ? 'Осталось' : 'Путь'}</dt><dd class="big">${dist(gps && moving ? roadKm(gps.at, p.s.at) : p.dist)}</dd></div><div><dt>Прибытие</dt><dd class="big">${clock(p.at, p.s.off)}</dd></div>${w ? `<div><dt>Дождь</dt><dd class="big">${w.p}%</dd></div>` : ''}</dl></div></button>`
    : `<div class="sign road"><div><div class="name long"><h1 class="big">${i === LAST ? 'Ты дома' : 'День пройден'}</h1></div></div></div>`;
  const act = !p ? (i < LAST ? `<button class="btn" data-day="${i + 1}">Посмотреть день ${i + 2}</button>` : '')
    : moving ? `<button class="btn go big" data-arrive="${p.key}">${ICON.check}Я на месте</button><div class="two"><a class="btn" href="${nav(p.s)}" target="_blank" rel="noopener">Навигатор</a><button class="btn" data-undo>Отменить выезд</button></div>`
    : `<button class="btn go big" data-go>Едем</button>${st.hist.length ? '<button class="btn" data-undo>Отменить последнее</button>' : ''}`;
  const ahead = v.list.filter((x, k) => k >= v.n && v.n >= 0 && x.state !== 'skip');
  const all = ahead.length > 1 ? `<a class="btn" href="${navDay(ahead)}" target="_blank" rel="noopener" ${moving ? '' : 'data-go'}>${ahead.length > 4 ? 'Ближайшие 4 точки' : 'Весь день'} в навигатор</a>` : '';
  const rest = v.list.filter((x, k) => k > v.n && v.n >= 0);
  return `<section class="hero">${img(ph, 960)}<header><div><p class="big">День ${i + 1} из ${DAYS.length}</p><p>${say(i, { weekday: 'long', day: 'numeric', month: 'long' })}</p></div><button class="round" data-info aria-label="О поездке">${ICON.info}</button></header><small>${PHOTOS[ph][4]}</small></section>
  <div class="wrap">${sign}${state ? `<p class="state">${state}</p>` : ''}${limitNote}
  <div class="act">${act}<div class="two"><button class="btn" data-tell>${ICON.voice}Расскажи</button><button class="btn" data-auto aria-pressed="${auto}">Сам: ${auto ? 'вкл' : 'выкл'}</button></div>${all}</div>
  ${changes.length ? `<div class="change"><b>План изменился</b><ul>${changes.map(c => `<li>${c}</li>`).join('')}</ul></div>` : ''}
  ${install ? '<div class="act"><button class="btn" data-install>Установить на главный экран</button></div>' : ''}
  ${rest.length ? `<section class="next"><h2 class="big">Дальше</h2><div class="rail">${rest.map(x => `<button class="card ${x.state}" data-open="${x.key}"><div class="ph">${img(x.s.ph, 330)}</div><div class="big">${x.state === 'skip' ? '–' : clock(x.at, x.s.off)}</div><p>${x.s.name}</p></button>`).join('')}</div></section>` : '<div style="height:28px"></div>'}</div>`;
};
const dayStrip = i => `<div class="days">${DAYS.map((d, k) => `<button class="day" data-day="${k}" aria-pressed="${k === i}" aria-label="${say(k, { weekday: 'long', day: 'numeric', month: 'long' })}">${img(d.ph, 330)}<span><b class="big">${date(k).getUTCDate()}</b>${say(k, { weekday: 'short' })}</span></button>`).join('')}</div>`;
const LIST = () => {
  const v = see(), i = v.i, real = v.list.filter(p => p.state !== 'skip'), end = real.at(-1);
  return `<div class="wrap top"><h1 class="big">Маршрут</h1>${dayStrip(i)}
  <div class="dayhead"><h2 class="big">${DAYS[i].title}</h2><p class="mut">${say(i, { weekday: 'long', day: 'numeric', month: 'long' })}${v.run || v.list[0].passed ? '' : `, выезд в ${clock(v.list[0].leave, DAYS[i].off)}`}${end ? `, финиш в ${clock(end.at, end.s.off)}` : ''}</p></div>
  <ol class="stops">${v.list.map((p, k) => `<li class="${p.passed ? 'passed' : ''} ${p.state} ${k === v.n ? 'isnow' : ''}"><button class="stop" data-open="${p.key}"><span class="t big">${p.state === 'skip' ? '' : clock(p.at, p.s.off)}</span><span class="lane"><span class="dotk ${p.s.kind}">${p.passed ? ICON.check : ICON[p.s.kind]}</span></span>
    <span><h3>${p.s.name}</h3><p>${p.state === 'skip' ? `<span class="bad">${p.why === 'user' ? 'Пропускаем' : p.why === 'late' ? 'Не успеть' : 'Проехали мимо'}</span>` : [p.leg ? 'Дорога ' + span(p.leg) : '', p.s.stay ? 'на месте ' + span(p.s.stay) : ''].filter(Boolean).join(', ')}</p>${p.state === 'swap' ? `<p class="note">Вместо: ${p.was.short}</p>` : ''}${p.state !== 'skip' && skyText(p.s, p.at) ? `<p>${skyText(p.s, p.at)}</p>` : ''}</span><span class="ph">${img(p.s.ph, 330)}</span></button></li>`).join('')}</ol>
  <div class="tools">${DAYS[i].more.map(([id]) => `<button class="btn" data-add="${id + i}">${st.add[id + i] ? 'Убрать' : 'Добавить'}: ${S[id].short}</button>`).join('')}${Object.keys(st.done).some(k => k[0] == i) || st.runs[i] ? `<button class="btn" data-reset="${i}">Начать день заново</button>` : ''}</div></div>`;
};
const MAP = () => `<div class="mapv"><div id="map"></div><div class="days">${DAYS.map((d, k) => `<button class="chip" data-day="${k}" aria-pressed="${k === cur()}"><b class="big">${date(k).getUTCDate()}</b>${say(k, { weekday: 'short' })}</button>`).join('')}</div><button class="round locate" data-locate aria-label="Где я">${ICON.gps}</button></div>`;

function render(quiet) {
  document.querySelectorAll('#nav button').forEach(b => b.toggleAttribute('aria-current', b.dataset.tab === tab));
  if (tab === 'map') { dropDrive(); if (!$('#map')) { map = null; $('#view').innerHTML = MAP(); startMap(); } else { document.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', +b.dataset.day === cur())); paintMap(!quiet); } return; }
  if (map) { map.remove(); map = null; }
  if (inDrive()) { drive(); return; }
  dropDrive();
  const keep = [...document.querySelectorAll('.days,.rail')].map(e => e.scrollLeft);
  $('#view').innerHTML = tab === 'now' ? NOW() : tab === 'log' ? LOG() : LIST();
  document.querySelectorAll('.days,.rail').forEach((e, k) => { if (keep[k]) e.scrollLeft = keep[k]; });
}

// ---------- Карточка точки
function openStop(key) {
  const i = Number(key[0]), v = see(i), p = v.list.find(x => x.key === key); if (!p) return;
  const s = p.s, off = st.off[key], w = skyText(s, p.at), swapTo = p.was.alt && !p.passed && (st.swap[key] ? p.was : p.state === 'swap' ? null : S[p.was.alt]);
  $('#sheet').innerHTML = `<div class="shot">${img(s.ph, 960)}<small>${PHOTOS[s.ph][4]}</small><button class="round" data-close aria-label="Закрыть">${ICON.close}</button></div><div class="sheet"><h2 class="big">${s.name}</h2>
  <dl class="facts">${p.state === 'skip' ? '' : `<dt>${p.passed ? 'Был' : 'Прибытие'}</dt><dd>${clock(p.at, s.off)}</dd>`}${s.last != null && !p.passed ? `<dt>Не позже</dt><dd>${clock(limit(s, p), s.off)}</dd>` : ''}${s.stay ? `<dt>На месте</dt><dd>${span(s.stay)}</dd>` : ''}${s.hours ? `<dt>Открыто</dt><dd>${s.hours}</dd>` : ''}${w ? `<dt>Погода</dt><dd>${w}</dd>` : ''}</dl>
  <p>${s.text}</p>${s.wet && (weather(s, p.at)?.p ?? 0) >= 70 ? '<p class="bad">К твоему приезду вероятен дождь. Проверь дорогу и возьми дождевик.</p>' : ''}
  <div class="act"><a class="btn go big" href="${nav(s)}" target="_blank" rel="noopener">Навигатор</a>
  <div class="two">${s.tel ? `<a class="btn" href="tel:${s.tel.replace(/[^+\d]/g, '')}">${ICON.phone}Позвонить</a>` : ''}${p.passed ? `<button class="btn" data-unmark="${key}">Снять отметку</button>` : `<button class="btn" data-arrive="${key}">${ICON.check}Я на месте</button>`}</div>
  ${(k => k ? `<button class="btn" data-tale="${TALES.indexOf(k.t)}">${ICON.voice}История места</button>` : '')(TALES.map(t => ({ t, d: km(s.at, t.at) })).filter(x => x.d < Math.min(x.t.r, 4)).sort((a, b) => a.d - b.d)[0])}
  ${s.url ? `<a class="btn" href="${s.url[1]}" target="_blank" rel="noopener">${s.url[0]}</a>` : ''}
  ${swapTo ? `<button class="btn" data-swap="${key}">Заменить на ${swapTo.name}</button>` : ''}
  ${p.passed ? '' : `<button class="btn" data-off="${key}">${off ? 'Вернуть в маршрут' : 'Пропустить'}</button>`}</div>
  ${s.jeep ? `<p><b>Джип на 29 декабря.</b> Обычно 700–750 тысяч рупий за машину, на праздник может быть дороже. Сообщение уже готово.</p><div class="jeep">${JEEPS.map(j => `<a class="btn" href="${wa(j[1])}?text=${encodeURIComponent(JEEP_MSG)}" target="_blank" rel="noopener">${j[0]}</a>`).join('')}</div>` : ''}</div>`;
  if (!$('#sheet').open) $('#sheet').showModal(); $('#sheet').scrollTop = 0;
}
function openInfo() {
  if (!cloud.user) auth().catch(() => {});
  $('#sheet').innerHTML = `<div class="sheet"><div style="display:flex;justify-content:space-between;gap:12px"><h2 class="big">О поездке</h2><button class="round" data-close aria-label="Закрыть">${ICON.close}</button></div>
  <h3>Аккаунт</h3>${ACC()}
  <p>Нажми «Едем», когда трогаешься: приложение запомнит время и покажет карту, скорость и остаток пути. На месте нажми «Я на месте». Если опаздываешь, точка заменится запасной или выпадет, а время остальных сдвинется.</p>
  <p><b>На экране машины.</b> Подключи телефон к Android Auto, потом нажми «Навигатор» или «Весь день в навигатор»: маршрут поведёт Google Maps. Вернись в приложение на телефоне, чтобы видеть приборы и слушать гида. Само приложение остаётся на телефоне, отмечайся в нём на стоянке. Если план изменился, запусти навигатор заново.</p>
  <p><b>Голосовой гид.</b> «Расскажи» назовёт время до точки, места впереди и историю того, что рядом. Возле интересного места в углу появится подсказка. С режимом «Сам» он начнёт говорить без нажатия. Держи приложение открытым на экране телефона: свёрнутое не видит, где ты, и не считает поездку.</p>
  <p>Время в пути: оценка с запасом на праздники. С включённой геопозицией прибытие уточняется, пока приложение открыто.</p>
  <p>Ява на час позади Бали. У каждой точки показано её местное время.</p>
  <p>Без интернета работают план, пересчёт и загруженные фото. Карте и погоде нужна сеть.</p>
  <p><b>Вулкан Семеру</b> на третьем уровне опасности: дорогу Маланг – Лумаджанг через Пикет-Нол не бери.</p>
  <p class="mut">Фото: Wikimedia Commons, кадры обрезаны</p><div class="credits">${Object.values(PHOTOS).map(p => `<span>${p[4]}: ${p[2]}, ${p[3]}</span>`).join('')}</div>
  <p class="mut">Погода: Open-Meteo. Маршруты: OSRM. Карта: OpenFreeMap, © OpenStreetMap</p></div>`;
  $('#sheet').showModal();
}

// ---------- Карта
let lines = read('java-trip-roads'), pins = [], mine = null;
const lib = () => window.maplibregl ? Promise.resolve() : new Promise((ok, no) => { const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'lib/maplibre-gl.css'; document.head.prepend(c); const s = document.createElement('script'); s.src = 'lib/maplibre-gl.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
async function startMap() {
  try { await lib(); } catch { $('#map').textContent = 'Карта не загрузилась. Проверь интернет.'; return; }
  if (tab !== 'map') return;
  const m = map = new maplibregl.Map({ container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty', center: [113.6, -7.9], zoom: 7, attributionControl: { compact: true } });
  m.on('load', () => { if (map !== m) return;
    m.addSource('all', { type: 'geojson', data: none() }); m.addSource('day', { type: 'geojson', data: none() });
    const L = { type: 'line', layout: { 'line-cap': 'round', 'line-join': 'round' } };
    m.addLayer({ id: 'all', source: 'all', ...L, paint: { 'line-color': '#1e2326', 'line-width': 3, 'line-opacity': .45 } });
    m.addLayer({ id: 'case', source: 'day', ...L, paint: { 'line-color': '#1e2326', 'line-width': 10 } });
    m.addLayer({ id: 'day', source: 'day', ...L, paint: { 'line-color': '#ffc800', 'line-width': 5 } });
    paintMap(true); me(); });
}
const none = () => ({ type: 'FeatureCollection', features: [] });
const points = i => { const v = see(i), a = [i ? S[DAYS[i - 1].list.at(-1)].at : START_AT, ...v.list.filter(p => p.state !== 'skip').map(p => p.s.at)]; return a; };
const roadKey = a => a.map(p => p[0].toFixed(3) + ',' + p[1].toFixed(3)).join(';');
async function road(a) {
  const k = roadKey(a); if (lines[k]) return lines[k];
  const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${a.map(p => p[1] + ',' + p[0]).join(';')}?overview=simplified&geometries=geojson`), j = await r.json();
  if (j.code !== 'Ok') throw 0; lines[k] = j.routes[0].geometry.coordinates.map(c => [+c[0].toFixed(4), +c[1].toFixed(4)]); write('java-trip-roads', lines); return lines[k];
}
const feat = c => ({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: c } });
async function paintMap(fit) {
  const m = map; if (!m?.getSource('day')) return; const i = cur(), v = see(i), a = points(i);
  pins.forEach(p => p.remove()); pins = v.list.filter(p => p.state !== 'skip').map(p => { const e = document.createElement('button'); e.className = `pin ${p.s.kind} ${p.passed ? 'gone' : ''} ${p === v.p ? 'isnow' : ''}`; e.textContent = clock(p.at, p.s.off) + ' ' + p.s.short; e.dataset.open = p.key; return new maplibregl.Marker({ element: e, anchor: 'bottom' }).setLngLat([p.s.at[1], p.s.at[0]]).addTo(m); });
  if (fit) { const b = new maplibregl.LngLatBounds(); a.forEach(p => b.extend([p[1], p[0]])); m.fitBounds(b, { padding: { top: 130, bottom: 70, left: 60, right: 60 }, maxZoom: 13, duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 700 }); }
  const straight = a.map(p => [p[1], p[0]]);
  m.getSource('day').setData(feat(lines[roadKey(a)] || straight));
  m.getSource('all').setData({ type: 'FeatureCollection', features: DAYS.map((d, k) => feat(lines[roadKey(points(k))] || points(k).map(p => [p[1], p[0]]))) });
  for (const k of [i, ...DAYS.keys()]) { const q = points(k); if (lines[roadKey(q)]) continue; try { const c = await road(q); if (map !== m) return; if (k === cur()) m.getSource('day').setData(feat(c)); m.getSource('all').setData({ type: 'FeatureCollection', features: DAYS.map((d, n) => feat(lines[roadKey(points(n))] || points(n).map(p => [p[1], p[0]]))) }); } catch { break; } }
}
function me() { if (!map || !gps || !window.maplibregl) return; if (!mine || mine._map !== map) { const e = document.createElement('div'); e.style.cssText = 'width:22px;height:22px;border-radius:50%;background:#1a73e8;border:4px solid #fff;box-shadow:0 0 0 2px #1a73e8'; mine = new maplibregl.Marker({ element: e }).setLngLat([gps.at[1], gps.at[0]]).addTo(map); } else mine.setLngLat([gps.at[1], gps.at[0]]); }

// ---------- События
document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) { if (e.target.id === 'sheet') $('#sheet').close(); return; }
  const d = b.dataset, shut = () => $('#sheet').open && $('#sheet').close();
  if (d.tab) { tab = d.tab; if (tab === 'now') view = null; render(); scrollTo(0, 0); }
  else if ('go' in d) setTimeout(go, 60);
  else if (d.arrive) { shut(); arrive(d.arrive); toast('Отметил. Время дальше пересчитано'); }
  else if (d.unmark) { shut(); unmark(d.unmark); }
  else if ('tell' in d) tell();
  else if ('more' in d) tell(true);
  else if ('stop' in d) stopTalk();
  else if (d.tale) { shut(); tellTale(TALES[+d.tale]); }
  else if ('hush' in d) { if (hint) hush.add(hint.n); hint = null; paintHint(); }
  else if ('auto' in d) { auto = !auto; write('java-trip-auto', { on: auto }); render(); if (auto) { track(true); lookAround(); } toast(auto ? 'Буду сам рассказывать рядом с интересными местами' : 'Рассказываю только по нажатию'); }
  else if ('note' in d) openNote(d.note);
  else if (d.delnote) { log.notes = log.notes.filter(n => n.id !== d.delnote); (log.gone ||= {})[d.delnote] = Date.now(); saveLog(); $('#sheet').close(); render(); toast('Запись удалена'); }
  else if ('login' in d) login();
  else if ('logout' in d) logout();
  else if ('backup' in d) backup();
  else if ('gpx' in d) gpx();
  else if ('whole' in d) whole();
  else if ('follow' in d) { follow = true; if (freshGps()) drive(); else { track(true); toast('Жду GPS'); } }
  else if ('video' in d) { if (freshGps() && fix?.v > 5) { e.preventDefault(); toast('Видео только на стоянке'); } }
  else if ('undo' in d) undo();
  else if (d.open) openStop(d.open);
  else if ('close' in d) $('#sheet').close();
  else if ('info' in d) openInfo();
  else if (d.day) { view = +d.day; changes = []; render(); if (tab !== 'map') scrollTo(0, 0); }
  else if (d.off) { change(() => { if (st.off[d.off]) delete st.off[d.off]; else st.off[d.off] = 1; }); shut(); }
  else if (d.swap) { change(() => { if (st.swap[d.swap]) delete st.swap[d.swap]; else st.swap[d.swap] = 1; }); shut(); }
  else if (d.add) change(() => { if (st.add[d.add]) delete st.add[d.add]; else st.add[d.add] = 1; });
  else if (d.reset) { change(() => { delete st.runs[d.reset]; for (const k in st.done) if (k[0] === d.reset) delete st.done[k]; }); toast('День начат заново'); }
  else if ('locate' in d) { track(true); if (gps) map?.flyTo({ center: [gps.at[1], gps.at[0]], zoom: 12 }); else toast('Ищу геопозицию. Разреши доступ, если телефон спросит'); }
  else if ('install' in d) { install.prompt(); install = null; render(); }
});
addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; if (tab === 'now') render(); });
addEventListener('appinstalled', () => { install = null; render(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (!$('#sheet').open) render(true); loadSky(); } });
setInterval(() => { if (!document.hidden && !$('#sheet').open && tab !== 'map' && tab !== 'log') render(true); }, 60000);
$('#nav').innerHTML = [['now', 'Сейчас'], ['list', 'Маршрут'], ['map', 'Карта'], ['log', 'Журнал']].map(([k, n]) => `<button data-tab="${k}">${ICON[k]}${n}</button>`).join('');
addEventListener('DOMContentLoaded', () => { render(); loadSky(); track(false); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
  if (read('java-trip-photos').v === 2) return;   // по одному кадру, чтобы сервер не отсекал запросы
  const all = [...new Set(Object.values(S).map(x => x.ph))].flatMap(k => [photo(k, 330), photo(k, 960)]);
  setTimeout(async () => {
    for (const u of all) { if (!(await fetch(u)).ok) return; await new Promise(r => setTimeout(r, 700)); }
    write('java-trip-photos', { v: 2 });
  }, 6000);
}).catch(() => {});
