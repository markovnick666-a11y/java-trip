// Экран в пути: живая карта, приборы, музыка
let ride = {}, fix = null, dmap = null, dpin = null, leg = null, legAt = 0, legBusy = false, follow = true, seen = {}, here = read('java-trip-here');
const put = (q, html) => { const e = $(q); if (e && e._h !== html) { e._h = html; e.innerHTML = html; } };
const inDrive = () => { const i = Math.min(6, Math.max(0, today())); return tab === 'now' && (view == null || view === i) && !!runOf(i)?.on && !!see(i).p; };

// ---------- Поездка по GPS
function record(c, t) {
  const i = Math.min(6, Math.max(0, today())), at = [c.latitude, c.longitude]; ride = logDay(tzDay(t));
  const good = c.accuracy == null || c.accuracy < 60, dt = fix ? (t - fix.t) / 1000 : 0, d = fix ? km(fix.at, at) : 0;
  let v = c.speed != null && c.speed >= 0 ? c.speed * 3.6 : dt > 0 && dt < 30 ? d / dt * 3600 : 0;
  if (v < 2.5) v = 0;
  let head = fix?.head ?? 0;
  if (v > 6) head = c.heading != null && !isNaN(c.heading) ? c.heading : d > .02 ? bearing(fix.at, at) : head;
  const alt = c.altitude != null ? c.altitude - (here.geoid ?? 35) : null;   // высота GPS завышена, поправка сверяется с рельефом
  if (good && fix && runOf(i)?.on && dt > 0 && d / dt * 3600 < 180) {
    if (v || d > .15) { ride.km += d; if (dt < 60 || d / dt * 3600 > 10) ride.move += dt; }
    if (v < 180) ride.max = Math.max(ride.max, v);
    const l = ride.pts.at(-1); if (!l || km(l, at) > .1) ride.pts.push([+at[0].toFixed(5), +at[1].toFixed(5), Math.round(t / 1000), alt == null ? null : Math.round(alt)]);
  }
  if (good && alt != null && runOf(i)?.on) { ride.top = Math.max(ride.top ?? -99, alt); const a = ride.alts, l = a.at(-1); if (!l || t - l[0] > 30000) { a.push([t, Math.round(alt)]); if (a.length > 90) ride.alts = a.filter((x, k) => k % 2 || k === a.length - 1); } }
  if (good || !fix) fix = { at, t, v, head, alt, raw: c.altitude };
  if (!record.s || t - record.s > 10000) { record.s = t; if (ride.km) saveLog(); }
  loadHere(at); if (inDrive()) { route(); drive(); }
}
const bearing = (a, b) => { const r = Math.PI / 180, y = (b[1] - a[1]) * Math.cos(a[0] * r), x = b[0] - a[0]; return (Math.atan2(y, x) / r + 360) % 360; };
async function loadHere(at) {   // погода и высота рельефа в точке, где машина
  if (loadHere.b || (here.t && Date.now() - here.t < 12e5 && km(here.at, at) < 15)) return;
  loadHere.b = 1;
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${at[0].toFixed(3)}&longitude=${at[1].toFixed(3)}&current=temperature_2m,wind_speed_10m,wind_direction_10m&hourly=precipitation_probability&timeformat=unixtime&timezone=UTC&forecast_days=2`);
    if (r.ok) { const j = await r.json(), g = fix?.raw != null && km(fix.at, at) < .3 ? fix.raw - j.elevation : null;
      here = { ...here, t: Date.now(), at, c: Math.round(j.current.temperature_2m), w: Math.round(j.current.wind_speed_10m), dir: j.current.wind_direction_10m, h0: j.hourly.time[0], p: j.hourly.precipitation_probability };
      if (g != null && g > 0 && g < 80) here.geoid = here.geoid ? here.geoid * .6 + g * .4 : g;
      write('java-trip-here', here); }
  } catch {}
  setTimeout(() => { loadHere.b = 0; }, 60000);
}
function sunset(at, ms) {   // закат по формуле, сеть не нужна
  const r = Math.PI / 180, n = Math.floor(ms / DAY + .5) + .0008 - 10957 - at[1] / 360, M = (357.5291 + .98560028 * n) % 360;
  const C = 1.9148 * Math.sin(M * r) + .02 * Math.sin(2 * M * r), L = (M + C + 282.9372) % 360, T = 10957.5 + n - .5 + .5 + .0053 * Math.sin(M * r) - .0069 * Math.sin(2 * L * r);
  const D = Math.asin(Math.sin(L * r) * Math.sin(23.44 * r)), H = Math.acos((Math.sin(-.833 * r) - Math.sin(at[0] * r) * Math.sin(D)) / (Math.cos(at[0] * r) * Math.cos(D))) / r;
  return (T + H / 360) * DAY;
}

// ---------- Дорога до точки
const target = () => see().p?.s;
function leftKm(s) {
  if (leg?.id === s.id && gps) { const k = nearest(gps.at); if (k.d < 1.5) return leg.cum.at(-1) - leg.cum[k.i]; }
  return roadKm(gps.at, s.at);
}
function nearest(at) { let i = 0, d = 1e9; leg.line.forEach((p, k) => { const x = km(at, [p[1], p[0]]); if (x < d) { d = x; i = k; } }); return { i, d }; }
async function route() {
  const s = target(); if (!s || legBusy) return;
  if (leg?.id === s.id && (!gps || nearest(gps.at).d < .4)) return;
  if (Date.now() - legAt < 45000 && (leg?.id === s.id || route.last === s.id)) return;
  legAt = Date.now(); route.last = s.id; legBusy = true;
  try {
    const v = see(), k = v.list.indexOf(v.p), a = freshGps() ? gps.at : k > 0 ? v.list[k - 1].s.at : origin(v.i);
    const j = await (await fetch(`https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${s.at[1]},${s.at[0]}?overview=full&geometries=geojson`)).json();
    if (j.code === 'Ok') {
      let c = j.routes[0].geometry.coordinates; if (c.length > 4000) c = c.filter((x, n) => n % 2 === 0 || n === c.length - 1);
      const cum = [0]; for (let n = 1; n < c.length; n++) cum.push(cum[n - 1] + km([c[n - 1][1], c[n - 1][0]], [c[n][1], c[n][0]]));
      leg = { id: s.id, line: c, cum }; const run = runOf(v.i); if (run && !run.total) { run.total = cum.at(-1); save(); }
    }
  } catch {} finally { legBusy = false; }
  if (inDrive()) { drive(); paintLeg(); if (!freshGps()) whole(); }
}
const DR = v => { const s = v.p.s, k = freshGps() ? leftKm(s) : null, left = Math.max(0, (v.p.at - Date.now()) / MIN), total = v.run.total || v.p.dist; return { s, k, left, part: k != null ? Math.min(1, Math.max(0, 1 - k / Math.max(total, k))) : null }; };

// ---------- Экран
const DRIVE = () => `<div id="drive"><div class="dm"><div id="dmap"></div><div class="spd"><b class="big" id="dv"></b><span>км/ч</span></div><div class="mb"><button class="round" data-whole aria-label="Весь путь">${ICON.map}</button><button class="round" data-follow aria-label="Следить за машиной">${ICON.now}</button></div></div>
  <div class="dash"><div id="dsign"></div><div id="dnote"></div><div class="two"><a class="btn gold" id="dnav" target="_blank" rel="noopener">${ICON.now}Навигатор</a><button class="btn" id="darr">${ICON.check}Я на месте</button></div>
  <div class="two"><button class="btn" data-tell>${ICON.voice}Расскажи</button><button class="btn" data-auto id="dauto"></button></div>
  <div id="tiles"></div>
  <div class="media"><a class="btn" href="https://open.spotify.com/" target="_blank" rel="noopener">Spotify</a><a class="btn" href="https://music.youtube.com/" target="_blank" rel="noopener">YT Music</a><a class="btn" href="https://www.youtube.com/" target="_blank" rel="noopener" data-video>YouTube</a></div>
  <button class="btn" data-undo>Отменить выезд</button></div></div>`;
const tile = (n, v, u = '', x = '') => `<div class="tl"><small>${n}</small><b class="big">${v}<i>${u}</i></b>${x}</div>`;
function spark(a) { if (a.length < 3) return ''; const y = a.map(p => p[1]), lo = Math.min(...y), hi = Math.max(lo + 20, ...y); return `<svg class="sp" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><path d="M${y.map((q, k) => `${(k / (y.length - 1) * 100).toFixed(1)} ${(22 - (q - lo) / (hi - lo) * 20).toFixed(1)}`).join('L')}"/></svg>`; }
const sides = ['север', 'северо-восток', 'восток', 'юго-восток', 'юг', 'юго-запад', 'запад', 'северо-запад'];
function drive() {
  if (!$('#drive')) { dropDrive(); $('#view').innerHTML = DRIVE(); follow = true; startDrive(); route(); }
  const v = see(), { s, k, left, part } = DR(v), f = fix && freshGps() ? fix : null, off = s.off, sun = sunset(f?.at || s.at, Date.now());
  put('#dv', f ? Math.round(f.v) : '–');
  put('#dsign', `<button class="sign ${s.kind}" data-open="${v.p.key}"><div><div class="nm"><h1 class="big">${s.short}</h1>${ICON.arrow}</div><dl><div><dt>Осталось</dt><dd class="big">${dist(k ?? v.p.dist)}</dd></div><div><dt>Ехать</dt><dd class="big">${left > 1 ? span(left) : 'на месте'}</dd></div><div><dt>Прибытие</dt><dd class="big">${clock(v.p.at, off)}</dd></div></dl>${part != null ? `<div class="prog"><i style="width:${(part * 100).toFixed(1)}%"></i></div>` : ''}</div></button>`);
  if (drive.c !== changes) { drive.c = changes; drive.ct = Date.now(); }
  put('#dnote', (changes.length && Date.now() - drive.ct < 180000 ? `<div class="change"><b>План изменился</b><ul>${changes.map(c => `<li>${c}</li>`).join('')}</ul></div>` : '') + (f ? '' : '<p class="state">Жду GPS. Если телефон спросит, разреши геопозицию: без неё нет скорости и высоты.</p>'));
  $('#darr').dataset.arrive = v.p.key; $('#dnav').href = nav(s);
  const au = $('#dauto'); au.setAttribute('aria-pressed', auto); put('#dauto', 'Сам: ' + (auto ? 'вкл' : 'выкл'));
  const R = log.days[tzDay(Date.now())] || { km: 0, move: 0, max: 0, alts: [], top: null };
  const h = here.t && Date.now() - here.t < 108e5 ? Math.floor((Date.now() / 1000 - here.h0) / 3600) : -1, p0 = here.p?.[h], p1 = here.p?.[h + 2], up = p1 - p0;
  const light = Math.round((sun - Date.now()) / MIN);
  put('#tiles', tile('Высота', f?.alt != null ? Math.round(f.alt) : '–', ' м', spark(R.alts)) + tile('Курс', f ? Math.round(f.head) % 360 : '–', '°', f ? `<small>${sides[Math.round(f.head / 45) % 8]}</small>` : '') + tile('Проехал', R.km < 10 ? R.km.toFixed(1).replace('.', ',') : Math.round(R.km), ' км')
    + tile('Средняя', R.move > 60 ? Math.round(R.km / R.move * 3600) : '–', ' км/ч') + tile('Максимум', R.max ? Math.round(R.max) : '–', ' км/ч') + tile('В движении', span(R.move / 60))
    + tile('Дождь', p0 != null ? p0 : '–', '%', p0 != null && p1 != null ? `<small>${up > 9 ? '↗ усилится' : up < -9 ? '↘ стихнет' : '→ без перемен'}</small>` : '') + tile('Снаружи', h >= 0 ? here.c : '–', '°', h >= 0 ? `<small>ветер ${here.w} км/ч</small>` : '') + tile('Закат', clock(sun, off), '', light > 0 && light < 600 ? `<small>через ${span(light)}</small>` : ''));
  if (f && dmap) {
    if (dpin) dpin.setLngLat([f.at[1], f.at[0]]).setRotation(f.head);
    if (follow) dmap.easeTo({ center: [f.at[1], f.at[0]], bearing: f.head, pitch: 50, zoom: f.v > 70 ? 13.4 : f.v > 35 ? 14.3 : 15.3, duration: 900, easing: x => x, padding: { top: Math.round($('#dmap').clientHeight * .35), bottom: 0, left: 0, right: 0 } });
    if (Date.now() - (drive.l || 0) > 4000) { drive.l = Date.now(); paintLeg(); }
  }
}
async function startDrive() {
  try { await lib(); } catch { return; }
  if (!$('#dmap') || dmap) return;
  const at = freshGps() ? gps.at : target()?.at; if (!at) return;
  const m = dmap = new maplibregl.Map({ container: 'dmap', style: 'https://tiles.openfreemap.org/styles/liberty', center: [at[1], at[0]], zoom: 11, attributionControl: { compact: true } });
  m.on('dragstart', () => { follow = false; });
  m.on('load', () => {
    if (dmap !== m) return;
    m.addSource('leg', { type: 'geojson', data: none() });
    m.addSource('tales', { type: 'geojson', data: { type: 'FeatureCollection', features: TALES.map((t, k) => ({ type: 'Feature', properties: { k }, geometry: { type: 'Point', coordinates: [t.at[1], t.at[0]] } })) } });
    const L = { type: 'line', source: 'leg', layout: { 'line-cap': 'round', 'line-join': 'round' } };
    m.addLayer({ id: 'legc', ...L, paint: { 'line-color': '#1e2326', 'line-width': 13 } }); m.addLayer({ id: 'legl', ...L, paint: { 'line-color': '#ffc800', 'line-width': 7 } });
    m.addLayer({ id: 'tales', type: 'circle', source: 'tales', paint: { 'circle-radius': 11, 'circle-color': '#7a4317', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
    m.on('click', 'tales', e => tellTale(TALES[e.features[0].properties.k]));
    const goal = target(); if (goal) { const e = document.createElement('div'); e.className = 'pin isnow'; e.textContent = goal.short; new maplibregl.Marker({ element: e, anchor: 'bottom' }).setLngLat([goal.at[1], goal.at[0]]).addTo(m); }
    const a = document.createElement('div'); a.className = 'car'; a.innerHTML = '<svg viewBox="0 0 48 48"><path d="M24 4 42 43 24 34 6 43z" fill="#ffc800" stroke="#1e2326" stroke-width="4" stroke-linejoin="round"/></svg>';
    dpin = new maplibregl.Marker({ element: a, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat([at[1], at[0]]); if (freshGps()) dpin.addTo(m);
    paintLeg(); freshGps() ? drive() : whole();
  });
}
function paintLeg() {
  const src = dmap?.getSource?.('leg'); if (!src) return;
  if (freshGps() && dpin && !dpin._map) dpin.setLngLat([gps.at[1], gps.at[0]]).addTo(dmap);
  if (!leg || leg.id !== target()?.id) { src.setData(none()); return; }
  const k = freshGps() ? nearest(gps.at) : { i: 0, d: 9 };
  src.setData(feat(k.d < .4 ? [[gps.at[1], gps.at[0]], ...leg.line.slice(k.i + 1)] : leg.line));
}
function whole() {
  const s = target(); if (!dmap || !s) return; follow = false;
  const b = new maplibregl.LngLatBounds(); b.extend([s.at[1], s.at[0]]); if (freshGps()) b.extend([gps.at[1], gps.at[0]]);
  if (leg?.id === s.id) leg.line.forEach((p, k) => { if (k % 20 === 0 && (!freshGps() || k >= nearest.w)) b.extend(p); });
  dmap.fitBounds(b, { padding: { top: 70, bottom: 60, left: 50, right: 50 }, bearing: 0, pitch: 0, maxZoom: 14, duration: 600 });
}
nearest.w = 0;
function dropDrive() { if (dmap) { dmap.remove(); dmap = null; dpin = null; } }
setInterval(() => { if (!document.hidden && inDrive() && $('#drive')) drive(); }, 5000);
