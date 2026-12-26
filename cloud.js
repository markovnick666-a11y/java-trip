// Вход через Google и копия журнала в облаке. Каждый видит только свои записи (правила Firestore)
const FB = { apiKey: 'AIzaSyDouATaYnu9qiJXFaUSoj5DVBafYxn2TWA', authDomain: 'java-trip-e866d.firebaseapp.com', projectId: 'java-trip-e866d', appId: '1:816555503159:web:5bd1a2c16682da6c9219b2' };
const cloud = { user: null, state: '', at: 0, busy: false, sent: {} };
let authP = null, syncT = null;
const addJs = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('net')); }; document.head.append(s); });
const auth = () => authP ||= (async () => {
  await addJs('lib/firebase-app-compat.js'); await addJs('lib/firebase-auth-compat.js');
  const a = firebase.initializeApp(FB, 'java-trip').auth();   // отдельное имя: вход в мото-приложение не затрагивается
  a.useDeviceLanguage();
  await new Promise(ok => { let first = true; a.onAuthStateChanged(u => { const was = cloud.user?.uid; cloud.user = u; write('java-trip-auth', { on: !!u }); if (u && u.uid !== was) { cloud.sent = {}; sync(); } if (first) { first = false; ok(); } showLog(); }); });
  return a;
})().catch(e => { authP = null; throw e; });
const showLog = () => { if (tab === 'log' && !$('#sheet').open) render(true); };

async function login() {
  try {
    const a = await auth(), g = new firebase.auth.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' });
    await a.signInWithPopup(g); if ($('#sheet').open) $('#sheet').close(); render(); toast('Вошёл. Журнал сохраняется в облако');
  } catch (e) {
    const c = e.code || e.message || '';
    if (/closed-by-user|cancelled-popup/.test(c)) return;
    toast(/popup-blocked/.test(c) ? 'Браузер закрыл окно входа. Нажми кнопку ещё раз' : /net/.test(c) ? 'Для входа нужен интернет' : 'Войти не получилось: ' + c);
  }
}
async function logout() { await sync(); (await auth()).signOut(); if ($('#sheet').open) $('#sheet').close(); toast('Вышел. Журнал остался в этом телефоне'); }

async function api(path, data) {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${FB.projectId}/databases/(default)/documents/users/${cloud.user.uid}/${path}`, {
    method: data ? 'PATCH' : 'GET', headers: { Authorization: 'Bearer ' + await cloud.user.getIdToken(), 'Content-Type': 'application/json' },
    body: data ? JSON.stringify({ fields: { d: { stringValue: data } } }) : undefined });
  if (r.status === 404) return null; if (!r.ok) throw new Error('http ' + r.status); return r.json();
}
const body = doc => JSON.parse(doc.fields.d.stringValue);
function merge(notes, days) {
  let touched = false;
  if (notes) {
    log.gone = { ...notes.gone, ...log.gone };
    for (const n of notes.notes || []) { const o = log.notes.find(x => x.id === n.id); if (!o) { if (!log.gone[n.id]) { log.notes.push(n); touched = true; } } else if ((n.m || n.t) > (o.m || o.t)) { Object.assign(o, n); touched = true; } }
    const k = log.notes.length; log.notes = log.notes.filter(n => !log.gone[n.id]).sort((a, b) => a.t - b.t); if (k !== log.notes.length) touched = true;
    if ((notes.planU || 0) > (st.u || 0)) { for (const x of ['done', 'off', 'swap', 'add', 'runs']) st[x] = notes.plan?.[x] || {}; st.u = notes.planU; write(KEY, st); touched = true; }
  }
  for (const [d, x] of days) if (x.km > (log.days[d]?.km ?? -1)) { log.days[d] = x; touched = true; }   // у кого больше километров, тот и прав
  if (touched) saveLog(); return touched;
}
async function sync() {
  if (!cloud.user || cloud.busy) return; if (!navigator.onLine) { cloud.state = 'wait'; return; }
  cloud.busy = true; let changed = false;
  try {
    const [n, l] = [await api('trip/notes'), await api('days?pageSize=100')];
    changed = merge(n && body(n), (l?.documents || []).map(x => { const s = x.fields.d.stringValue, d = x.name.split('/').pop(); cloud.sent[d] = s; return [d, JSON.parse(s)]; })); if (n) cloud.sent.notes = n.fields.d.stringValue;
    const mine = JSON.stringify({ notes: log.notes, gone: log.gone || {}, plan: { done: st.done, off: st.off, swap: st.swap, add: st.add, runs: st.runs }, planU: st.u || 0 });
    if (mine !== cloud.sent.notes) { await api('trip/notes', mine); cloud.sent.notes = mine; }
    for (const [d, x] of Object.entries(log.days)) { if (!x.km) continue; const s = JSON.stringify(x); if (s !== cloud.sent[d]) { await api('days/' + d, s); cloud.sent[d] = s; } }
    cloud.state = 'ok'; cloud.at = Date.now();
  } catch (e) { cloud.state = navigator.onLine ? 'err' : 'wait'; cloud.err = e.message; }
  cloud.busy = false; if (changed && tab !== 'map' && !$('#sheet').open) render(true); else showLog();
}
const later = (ms = 90000) => { if (cloud.user && !syncT) syncT = setTimeout(() => { syncT = null; sync(); }, ms); };
const ACC = () => cloud.user ? `<div class="acc"><span><b>${esc(cloud.user.email || 'Google')}</b><small>${cloud.busy && !cloud.at ? 'Сохраняю…' : cloud.state === 'ok' ? 'В облаке, обновлено в ' + new Date(cloud.at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : cloud.state === 'err' ? 'Облако не ответило, повторю позже' : 'Нет сети, сохраню позже'}</small></span><button class="btn" data-logout>Выйти</button></div>`
  : `<button class="btn goog" data-login><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M14 4h5v16h-5M4 12h10M10 8l4 4-4 4"/></svg>Войти через Google</button>`;
addEventListener('online', () => later(3000));
document.addEventListener('visibilitychange', () => { if (document.hidden && cloud.user) sync(); else if (cloud.user && Date.now() - cloud.at > 120000) later(1500); });
if (read('java-trip-auth').on) setTimeout(() => auth().catch(() => {}), 2500);
