'use strict';
/* =====================================================================
   Läuft. – Laufen, Bauch, Rücken & Nacken
   Web-App (PWA) fürs iPhone. Alle Trainingsdaten bleiben lokal auf dem Gerät, von außen kommen nur die Kartenbilder.
   ===================================================================== */

const APP_VERSION = '1.6.0';

/* ------------------------------------------------------------------ */
/* Helfer                                                              */
/* ------------------------------------------------------------------ */
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = n => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const WD_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
const MON_FULL = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

const day0 = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const ymd = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const parseYmd = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const wdMon = d => (d.getDay() + 6) % 7; // 0 = Montag
const mondayOf = d => addDays(day0(d), -wdMon(d));
const sameDay = (a, b) => ymd(a) === ymd(b);
const fmtDate = d => `${WD[wdMon(d)]}, ${d.getDate()}. ${MON[d.getMonth()]}`;
const fmtDay = d => `${d.getDate()}. ${MON[d.getMonth()]}`;
const fmtDateShort = d => `${d.getDate()}.${d.getMonth() + 1}.`;
const fmtRange = (a, b) => a.getMonth() === b.getMonth() ? `${a.getDate()}.–${b.getDate()}. ${MON[b.getMonth()]}` : `${fmtDay(a)} – ${fmtDay(b)}`;
const fmtClock = d => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
const nextMonday = () => { const t = day0(); return addDays(t, 7 - wdMon(t)); };

function fmtDur(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return h ? `${h}:${pad2(m)}:${pad2(s)}` : `${m}:${pad2(s)}`;
}
function fmtMin(sec) {
  const m = Math.round((sec || 0) / 60);
  if (m < 60) return `${m}\u00a0Min.`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h}\u00a0Std. ${r}\u00a0Min.` : `${h}\u00a0Std.`;
}
// geschützte Leerzeichen, damit „8 × 1 Min.“ nicht auseinanderbricht
const nb = v => String(v).replace(/(\d) (Min\.|Std\.|Sek\.|km)/g, '$1\u00a0$2').replace(/ × /g, '\u00a0×\u00a0').replace(/(\d\.) (?=Jan|Feb|März|Apr|Mai|Juni|Juli|Aug|Sep|Okt|Nov|Dez)/g, '$1\u00a0');
const fmtNum = (n, dec = 0) => Number(n || 0).toLocaleString('de-DE', { minimumFractionDigits: dec, maximumFractionDigits: dec });
const fmtKm = (m, dec = 2) => fmtNum((m || 0) / 1000, dec);
function fmtPace(spk) {
  if (!isFinite(spk) || spk <= 0 || spk >= 3600) return '–:–';
  let m = Math.floor(spk / 60), s = Math.round(spk % 60);
  if (s === 60) { m++; s = 0; }
  return `${m}:${pad2(s)}`;
}
function segMin(sec) { // 90 -> "1:30 Min.", 15 -> "15 Sek."
  if (sec < 60) return `${sec} Sek.`;
  return sec % 60 ? `${Math.floor(sec / 60)}:${pad2(sec % 60)} Min.` : `${sec / 60} Min.`;
}
function sayDur(sec) { // gesprochene Dauer
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60, out = [];
  if (h) out.push(h === 1 ? 'eine Stunde' : `${h} Stunden`);
  if (m) out.push(m === 1 ? 'eine Minute' : `${m} Minuten`);
  if (s && !h) out.push(s === 1 ? 'eine Sekunde' : `${s} Sekunden`);
  return out.join(' ') || 'null Sekunden';
}
function sayPace(spk) {
  let m = Math.floor(spk / 60), s = Math.round(spk % 60);
  if (s === 60) { m++; s = 0; }
  return `${m} Minuten${s ? ' ' + s : ''} pro Kilometer`;
}
function isoWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - y0) / 86400000 + 1) / 7);
}
function dist(a, b) { // Haversine in Metern
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
function setText(id, v) { const el = document.getElementById(id); if (el && el.textContent !== String(v)) el.textContent = v; }
function setHtml(id, v) { const el = document.getElementById(id); if (el) el.innerHTML = v; }
function setWidth(id, pct) { const el = document.getElementById(id); if (el) el.style.width = clamp(pct, 0, 100) + '%'; }
const needsInstall = () => 'standalone' in window.navigator && !isStandalone(); // iPhone-Safari statt installierter App
const isStandalone = () => window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);

/* ------------------------------------------------------------------ */
/* Speicher: IndexedDB (Fallback: localStorage)                        */
/* ------------------------------------------------------------------ */
const Store = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise(res => {
    try {
      const r = indexedDB.open('dranbleiben', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result);
      r.onerror = () => res(null);
    } catch (e) { res(null); }
  }));
  const req = (db, mode, make) => new Promise((res, rej) => {
    const tx = db.transaction('kv', mode), r = make(tx.objectStore('kv'));
    tx.oncomplete = () => res(r ? r.result : undefined);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  });
  const P = 'dranbleiben:';
  return {
    async get(k) { const db = await open(); if (!db) { const v = localStorage.getItem(P + k); return v ? JSON.parse(v) : undefined; } return req(db, 'readonly', s => s.get(k)); },
    async set(k, v) { const db = await open(); if (!db) { localStorage.setItem(P + k, JSON.stringify(v)); return; } return req(db, 'readwrite', s => s.put(v, k)); },
    async del(k) { const db = await open(); if (!db) { localStorage.removeItem(P + k); return; } return req(db, 'readwrite', s => s.delete(k)); },
    async keys() { const db = await open(); if (!db) return Object.keys(localStorage).filter(x => x.startsWith(P)).map(x => x.slice(P.length)); return req(db, 'readonly', s => s.getAllKeys()); },
    // Alles ersetzen, in einem Zug: Scheitert ein Schritt, bleibt der alte Stand
    async replace(entries) {
      const db = await open();
      if (!db) {
        const own = () => Object.keys(localStorage).filter(x => x.startsWith(P)), old = own().map(x => [x, localStorage.getItem(x)]);
        try { own().forEach(x => localStorage.removeItem(x)); entries.forEach(([k, v]) => localStorage.setItem(P + k, JSON.stringify(v))); }
        catch (e) { own().forEach(x => localStorage.removeItem(x)); old.forEach(([x, v]) => localStorage.setItem(x, v)); throw e; }
        return;
      }
      await new Promise((res, rej) => {
        const tx = db.transaction('kv', 'readwrite'), s = tx.objectStore('kv');
        tx.oncomplete = () => res(); tx.onabort = () => rej(tx.error || new Error('abgebrochen'));
        try { s.clear(); entries.forEach(([k, v]) => s.put(v, k)); } catch (e) { tx.abort(); }
      });
    },
    async clear() { const db = await open(); if (!db) { Object.keys(localStorage).filter(x => x.startsWith(P)).forEach(x => localStorage.removeItem(x)); return; } return req(db, 'readwrite', s => s.clear()); },
  };
})();

const PROFILE0 = { voice: true, beeps: true, kmVoice: true, remind: '18:00', adapt: true, hrAdapt: true, hrMax: 0, birthYear: 0, buzz: false, map: true };
let S = null; // gesamter App-Zustand
const freshState = () => ({
  v: 1, profile: null, plan: null, items: {}, logs: [], badges: {},
  adj: {}, changes: [], tests: [], assess: null, ob: null, // persönliche Stufen, Anpassungen, Testwerte, Einstufung
  watch: { on: false, last: null, until: 0, days: {}, open: [], skip: {}, maxSeen: 0 }, // Uhr: Nächte (Ruhepuls r, Schlaf s), noch nicht eingetragene Einheiten
  meta: { created: new Date().toISOString(), lastBackup: null, streakCarry: 0, bestStreak: 0, dismissed: {}, installHidden: false, pushMiss: 0, pushUps: 0, runHard: 0, runEasy: 0, lastSkip: 0, levelDown: null },
});
function migrate(s) {
  const f = freshState();
  for (const k of Object.keys(f)) if (s[k] == null) s[k] = f[k];
  for (const part of ['meta', 'watch']) for (const k of Object.keys(f[part])) if (s[part][k] == null) s[part][k] = f[part][k];
  if (s.profile) s.profile = { ...PROFILE0, ...s.profile };
  return s;
}
let saveT = 0;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { saveT = 0; Store.set('state', S).catch(() => toast('Speichern fehlgeschlagen')); }, 200); }
function saveNow() { clearTimeout(saveT); saveT = 0; return Store.set('state', S).catch(() => toast('Speichern fehlgeschlagen')); }

/* ------------------------------------------------------------------ */
/* Trainingsinhalte                                                    */
/* ------------------------------------------------------------------ */
// Lauf-Codes: w = gehen, r = laufen, j = locker laufen, f = zügig; Zahl = Minuten; 8x(r1,w2) = Wiederholung
const EASY = m => ({ c: `j${m}`, n: `Lockerer Lauf ${m} Min.` });
const LONG = m => ({ c: `j${m}`, n: `Langer Lauf ${m} Min.` });
const FARTLEK = (n, f) => ({ c: `j10|${n}x(f${f},j2)|j5`, n: `Fahrtspiel ${n} × ${f} Min. zügig` });

const LEVELS = {
  einstieg: {
    name: 'Einstieg', desc: 'Ich kann noch keine 10 Minuten am Stück laufen.', goal: '30 Minuten am Stück laufen', short: '30 Minuten am Stück',
    factor: 1, rounds: [2, 2, 2], rest: 25,
    weeks: [
      { runs: ['w5|8x(r1,w2)|w5'], phase: 0, note: 'Gewöhnung: kurze Laufabschnitte, viel Gehen. Lauf so langsam, dass du dich noch unterhalten könntest.' },
      { runs: ['w5|6x(r2,w2)|w5'], phase: 0, note: 'Die Laufabschnitte werden etwas länger. Das Tempo bleibt ganz locker.' },
      { runs: ['w5|5x(r3,w2)|w5'], phase: 0, note: 'Drei Minuten am Stück – die Gehpausen zum Durchatmen nutzen.' },
      { runs: ['w5|4x(r4,w2)|w5'], phase: 0, deload: true, note: 'Festigungswoche: Die Kraft-Einheiten sind etwas leichter, damit sich dein Körper anpassen kann.' },
      { runs: ['w5|3x(r6,w2)|w5'], phase: 1, note: 'Neue Phase: längere Laufabschnitte und etwas mehr Umfang bei den Kraftübungen.' },
      { runs: ['w5|3x(r8,w2)|w5'], phase: 1, note: 'Acht Minuten am Stück. Langsam ist erlaubt – Hauptsache gleichmäßig.' },
      { runs: ['w5|2x(r12,w2)|w5'], phase: 1, note: 'Zwei lange Blöcke mit einer Gehpause dazwischen.' },
      { runs: ['w5|2x(r15,w2)|w5'], phase: 1, deload: true, note: 'Festigungswoche bei der Kraft – beim Laufen zweimal 15 Minuten.' },
      { runs: ['w5|r20|w2|r10|w5'], phase: 2, note: 'Endspurt: 20 Minuten am Stück.' },
      { runs: ['w5|r25|w5', 'w5|r28|w5', 'w5|r30|w5'], phase: 2, final: true, note: 'Zielwoche: Am Ende stehen 30 Minuten am Stück!' },
    ],
  },
  wieder: {
    name: 'Wiedereinstieg', desc: 'Ich schaffe etwa 10–15 Minuten am Stück.', goal: '45 Minuten am Stück laufen', short: '45 Minuten am Stück',
    factor: 1.15, rounds: [2, 2, 3], rest: 20,
    weeks: [
      { runs: ['w5|3x(r8,w2)|w5'], phase: 0, note: 'Locker reinkommen: drei Blöcke à 8 Minuten.' },
      { runs: ['w5|3x(r10,w2)|w5'], phase: 0, note: 'Drei Blöcke à 10 Minuten.' },
      { runs: ['w5|2x(r15,w2)|w5'], phase: 0, note: 'Zweimal 15 Minuten.' },
      { runs: ['w5|2x(r12,w2)|w5'], phase: 0, deload: true, note: 'Entlastungswoche: etwas weniger Umfang – jetzt baut der Körper auf.' },
      { runs: ['w5|r20|w2|r12|w5'], phase: 1, note: '20 Minuten am Stück, danach ein kürzerer Block.' },
      { runs: ['w5|r25|w2|r10|w5'], phase: 1, note: '25 Minuten am Stück.' },
      { runs: ['w3|r30|w3', 'w3|r30|w3', 'w3|r35|w3'], phase: 1, note: 'Ab jetzt durchgehend – 30 Minuten und mehr.' },
      { runs: ['w3|r25|w3'], phase: 1, deload: true, note: 'Entlastungswoche: kürzer und locker.' },
      { runs: ['w3|r35|w3', 'w3|r35|w3', 'w3|r40|w3'], phase: 2, note: 'Längere Läufe – das Tempo bewusst ruhig halten.' },
      { runs: ['w3|r35|w3', 'w3|r40|w3', 'w3|r45|w3'], phase: 2, final: true, note: 'Zielwoche: 45 Minuten am Stück!' },
    ],
  },
  fort: {
    name: 'Fortgeschritten', desc: '30 Minuten am Stück klappen schon.', goal: '60 Minuten oder 10 km laufen', short: '60 Minuten oder 10 km',
    factor: 1.3, rounds: [2, 3, 3], rest: 15, qualityFirst: true,
    weeks: [
      { runs: [EASY(30), FARTLEK(6, 1), LONG(40)], phase: 0, note: 'Locker heißt: Du kannst dich noch unterhalten. Zügig heißt: deutlich schneller, aber kein Sprint.' },
      { runs: [EASY(30), FARTLEK(8, 1), LONG(45)], phase: 0 },
      { runs: [EASY(35), FARTLEK(5, 2), LONG(50)], phase: 0 },
      { runs: [EASY(30), EASY(30), LONG(40)], phase: 0, deload: true, note: 'Entlastungswoche: nur lockere Läufe.' },
      { runs: [EASY(35), FARTLEK(6, 2), LONG(55)], phase: 1 },
      { runs: [EASY(40), FARTLEK(4, 3), LONG(60)], phase: 1 },
      { runs: [EASY(40), FARTLEK(5, 3), LONG(65)], phase: 1 },
      { runs: [EASY(30), EASY(35), LONG(45)], phase: 1, deload: true, note: 'Entlastungswoche: kürzer und locker.' },
      { runs: [EASY(40), FARTLEK(4, 4), LONG(70)], phase: 2 },
      { runs: [EASY(35), { c: 'j25|4x(f0.25,j1.25)', n: 'Locker mit Steigerungen' }, { c: 'j60', n: 'Ziellauf: 60 Min. oder 10 km' }], phase: 2, final: true, note: 'Zielwoche: 60 Minuten oder 10 Kilometer!' },
    ],
  },
};

// Übungen: reps/time je Phase [1, 2, 3]; hold = Sekunden halten pro Wiederholung
const EX = {
  katzekuh: { name: 'Katze-Kuh', area: 'Mobilisation', reps: [8, 8, 10], fixed: true,
    how: 'Vierfüßlerstand: Hände unter den Schultern, Knie unter der Hüfte. Beim Ausatmen den Rücken rund machen und das Kinn zur Brust nehmen. Beim Einatmen das Brustbein nach vorn schieben und den Rücken sanft durchhängen lassen.',
    cue: 'Langsam und fließend, Wirbel für Wirbel.' },
  schulterkreisen: { name: 'Schulterkreisen', area: 'Mobilisation', time: [30, 30, 30], fixed: true, sub: 'Große, langsame Kreise',
    how: 'Aufrecht stehen oder sitzen, die Arme hängen locker. Die Schultern in großen, langsamen Kreisen nach hinten bewegen: hoch, zurück, tief.',
    cue: 'Nacken lang lassen, ruhig atmen.' },
  openbook: { name: 'Offenes Buch', area: 'Brustwirbelsäule', reps: [5, 6, 6], perSide: true, fixed: true,
    how: 'Seitlage, Knie angewinkelt übereinander, beide Arme gestreckt vor dem Körper. Den oberen Arm in einem großen Bogen nach hinten öffnen, der Blick folgt der Hand. Langsam zurück. Nach allen Wiederholungen die Seite wechseln.',
    cue: 'Die Knie bleiben aufeinander liegen.' },
  deadbug: { name: 'Dead Bug', area: 'Bauch', reps: [6, 8, 10], perSide: true,
    how: 'Rückenlage, Arme senkrecht zur Decke, Hüfte und Knie im rechten Winkel angehoben. Den unteren Rücken sanft in den Boden drücken. Den rechten Arm nach hinten und das linke Bein nach vorn ausstrecken, zurück – dann die andere Seite.',
    cue: 'Der untere Rücken bleibt am Boden. Langsam und mit ruhigem Atem.',
    easier: 'Nur die Beine bewegen: abwechselnd eine Ferse zum Boden tippen.', harder: 'Arm und Bein 2 Sekunden knapp über dem Boden halten.' },
  plank: { name: 'Unterarmstütz', area: 'Bauch & Rumpf', time: [20, 30, 40],
    how: 'Unterarme schulterbreit aufsetzen, Ellbogen unter den Schultern. Den Körper anheben, bis er von Kopf bis Ferse eine gerade Linie bildet.',
    cue: 'Bauch und Po fest, Blick zum Boden, nicht ins Hohlkreuz sinken.',
    easier: 'Auf den Knien statt auf den Zehen.', harder: 'Abwechselnd einen Fuß kurz anheben.' },
  curlup: { name: 'Curl-up', area: 'Bauch', reps: [5, 6, 8], hold: 5,
    how: 'Rückenlage, ein Bein angestellt, das andere gestreckt. Die Hände flach unter den unteren Rücken legen. Kopf und Schultern nur wenige Zentimeter anheben und halten. Nach der Hälfte die Beine tauschen.',
    cue: 'Nacken lang, Blick schräg zur Decke – nicht mit dem Kopf hochziehen.' },
  seitstuetz: { name: 'Seitstütz', area: 'Seitliche Bauchmuskeln', time: [15, 20, 30], perSide: true,
    how: 'Seitlage, Ellbogen unter der Schulter, Beine übereinander. Die Hüfte anheben, bis der Körper eine gerade Linie bildet, und halten.',
    cue: 'Die Hüfte nicht nach hinten kippen lassen.',
    easier: 'Die Knie angewinkelt am Boden lassen.', harder: 'Das obere Bein leicht anheben.' },
  birddog: { name: 'Bird Dog', area: 'Rücken & Rumpf', reps: [5, 6, 8], perSide: true, hold: 3,
    how: 'Vierfüßlerstand. Rechten Arm und linkes Bein gleichzeitig lang ausstrecken, bis sie mit dem Rücken eine Linie bilden. Halten, zurück, Seite wechseln.',
    cue: 'Das Becken bleibt waagerecht – als stünde ein Glas Wasser auf deinem Rücken.' },
  bridge: { name: 'Beckenheben', area: 'Unterer Rücken & Po', reps: [10, 12, 15],
    how: 'Rückenlage, Füße hüftbreit aufgestellt, Arme neben dem Körper. Das Becken anheben, bis Knie, Hüfte und Schultern eine Linie bilden. Oben kurz halten, langsam abrollen.',
    cue: 'Die Kraft kommt aus dem Po – nicht ins Hohlkreuz drücken.',
    harder: 'Einbeinig: ein Bein gestreckt in der Luft halten.' },
  superman: { name: 'Rückenstrecker', area: 'Oberer Rücken', reps: [6, 8, 10], hold: 2,
    how: 'Bauchlage, Stirn knapp über dem Boden, Arme in U-Haltung (Ellbogen gebeugt). Brust und Arme wenige Zentimeter anheben, Schulterblätter zusammen- und nach unten ziehen. Kurz halten, ablegen.',
    cue: 'Der Blick bleibt zum Boden, der Nacken verlängert die Wirbelsäule.' },
  ytraise: { name: 'Y-T-Heben', area: 'Oberer Rücken & Schultern', reps: [5, 6, 8],
    how: 'Bauchlage, Stirn auf einem gefalteten Handtuch, Daumen zeigen nach oben. Die gestreckten Arme in Y-Form leicht anheben und senken, danach in T-Form seitlich anheben und senken. Y + T = eine Wiederholung.',
    cue: 'Kleine, kontrollierte Bewegung – Schultern weg von den Ohren.' },
  chintuck: { name: 'Kinn-Rückzug', area: 'Nacken', reps: [8, 10, 12], hold: 5,
    how: 'Aufrecht sitzen oder stehen, Blick geradeaus. Das Kinn waagerecht nach hinten schieben (Doppelkinn), als würde dein Hinterkopf sanft nach hinten oben gezogen. Halten, lösen.',
    cue: 'Nicht nicken – die Bewegung ist klein und geht nach hinten.' },
  nackeniso: { name: 'Nacken-Isometrie', area: 'Nacken', time: [56, 56, 84], fixed: true, switchEvery: 7,
    switchLabels: ['Stirn', 'Hinterkopf', 'Rechte Seite', 'Linke Seite'],
    how: 'Aufrecht sitzen. Eine Hand an den Kopf legen und den Kopf sanft dagegen drücken – mit etwa einem Drittel deiner Kraft, der Kopf bewegt sich nicht. Die Ansage wechselt die Richtung: Stirn, Hinterkopf, rechte und linke Seite.',
    cue: 'Gleichmäßig weiteratmen, kein ruckartiger Druck.' },
  dnf: { name: 'Nacken-Halten in Rückenlage', area: 'Tiefe Nackenmuskeln', time: [10, 15, 20],
    how: 'Rückenlage, Knie angestellt. Das Kinn sanft zurückziehen (Doppelkinn) und den Kopf nur 1–2 cm vom Boden abheben. Halten, solange das Doppelkinn bleibt.',
    cue: 'Rutscht das Kinn nach vorn: ablegen und kurz lockern.' },
  wandengel: { name: 'Wandengel', area: 'Haltung & Schultern', reps: [6, 8, 10],
    how: 'Mit Po, Rücken und Hinterkopf an eine Wand stellen, die Füße eine Fußlänge davor. Die Arme in U-Haltung an die Wand legen und langsam nach oben schieben, dann zurück – nur so weit, wie der Kontakt bleibt.',
    cue: 'Rippen unten lassen, kein Hohlkreuz.' },
  scap: { name: 'Schulterblatt-Ziehen', area: 'Haltung', reps: [10, 10, 12], hold: 3, fixed: true,
    how: 'Aufrecht stehen, Arme angewinkelt. Die Schulterblätter zusammen- und nach unten ziehen, als wolltest du sie in die hinteren Hosentaschen stecken. Halten, lösen.',
    cue: 'Die Schultern bleiben weg von den Ohren.' },
  kind: { name: 'Kindhaltung', area: 'Entspannung', time: [40, 40, 45], fixed: true, sub: 'Loslassen und tief atmen',
    how: 'Aus dem Vierfüßlerstand den Po Richtung Fersen sinken lassen, die Arme lang nach vorn, Stirn ablegen. Tief in den Rücken atmen.',
    cue: 'Loslassen – nichts muss.' },
  nackendehnung: { name: 'Nacken-Dehnung', area: 'Entspannung', time: [30, 30, 30], perSide: true, fixed: true, sub: 'Sanft dehnen, ruhig atmen',
    how: 'Aufrecht sitzen, eine Schulter bewusst sinken lassen. Den Kopf sanft zur anderen Seite neigen, bis du eine angenehme Dehnung im Nacken spürst. Halten, dann die Seite wechseln.',
    cue: 'Sanft dehnen, nicht ziehen. Ruhig atmen.' },
};

// Oberkörper: Liegestütz (Stufe nach Können) und Rudern als Gegenzug
Object.assign(EX, {
  push: { name: 'Liegestütz', area: 'Brust, Schultern & Arme', track: true,
    how: 'Hände etwas weiter als schulterbreit aufsetzen, der Körper bildet von Kopf bis Ferse eine Linie – wie beim Unterarmstütz. Kontrolliert absenken, bis die Brust die Kante oder den Boden fast berührt, die Ellbogen zeigen schräg nach hinten. Dann kraftvoll hochdrücken.',
    cue: 'Bauch und Po fest, Kopf in Verlängerung der Wirbelsäule. Es zählen nur saubere Wiederholungen.' },
  row: { name: 'Einarmiges Rudern', area: 'Oberer Rücken & Arme', track: true, perSide: true,
    how: 'Eine Hand und ein Knie auf einen Stuhl oder das Bett stützen, Rücken flach. Mit der freien Hand einen Rucksack mit Büchern oder Wasserflaschen (ca. 4–8 kg) greifen und den Ellbogen nah am Körper Richtung Hüfte ziehen. Oben kurz halten, langsam ablassen. Nach dem Satz die Seite wechseln.',
    cue: 'Erst das Schulterblatt nach hinten ziehen, dann den Arm – ohne Schwung, der Rücken bleibt ruhig.',
    easier: 'Weniger Gewicht im Rucksack.', harder: 'Mehr Gewicht oder oben 2 Sekunden halten.' },
  wallpush: { name: 'Wand-Liegestütz', area: 'Schultern aufwärmen', reps: [10, 10, 10], fixed: true,
    how: 'Hände schulterbreit an die Wand, Füße einen großen Schritt entfernt. Langsam zur Wand neigen und wieder wegdrücken – locker, zum Aufwärmen.',
    cue: 'Ruhig atmen, Schultern weg von den Ohren.' },
  scappush: { name: 'Schulterblatt-Liegestütz', area: 'Schulterstabilität', reps: [8, 8, 10], fixed: true,
    how: 'Hände an Wand oder Arbeitsplatte, Arme gestreckt. Nur die Schulterblätter zusammenziehen, dann weit auseinanderdrücken, sodass der obere Rücken kurz rund wird. Die Arme bleiben gestreckt.',
    cue: 'Kleine Bewegung, nur aus den Schultern.' },
});
// Leichtere und schwerere Varianten: Darauf greift die automatische Anpassung zurück
for (const [id, easier, harder] of [
  ['curlup', 'Beide Füße aufstellen und nur den Kopf minimal anheben.', 'Dabei auch die Ellbogen vom Boden abheben.'],
  ['birddog', 'Nur das Bein ausstrecken, beide Hände bleiben am Boden.', 'Zwischen den Wiederholungen Ellbogen und Knie unter dem Bauch zusammenführen.'],
  ['bridge', 'Das Becken nur halb anheben.', EX.bridge.harder],
  ['superman', 'Die Arme neben dem Körper lassen, Handflächen nach unten.', 'Die Arme lang nach vorn strecken.'],
  ['ytraise', 'Nur das T: die Arme seitlich anheben und senken.', 'In jeder Hand eine kleine Wasserflasche halten.'],
  ['dnf', 'Nur das Kinn zurückziehen, der Kopf bleibt am Boden.', ''],
  ['chintuck', 'Im Liegen: den Hinterkopf sanft in die Unterlage drücken.', 'Mit den Händen am Hinterkopf sanft dagegenhalten.'],
]) Object.assign(EX[id], { easier, harder });
// Liegestütz-Treppe: lo–hi = Ziel pro Satz (3 Sätze). Alle Sätze bei hi -> nächste Stufe.
const PUSH_LEVELS = [
  { name: 'Wand-Liegestütz', setup: 'Hände schulterbreit an der Wand, Füße einen großen Schritt entfernt.', lo: 10, hi: 15 },
  { name: 'Liegestütz an der Arbeitsplatte', setup: 'Hände auf die Küchenarbeitsplatte (ca. 90 cm), Füße zurücksetzen, bis der Körper eine schräge Linie bildet.', lo: 8, hi: 12 },
  { name: 'Liegestütz am Tisch', setup: 'Hände auf einen stabilen Tisch oder Schreibtisch (ca. 75 cm), der nicht wegrutschen kann.', lo: 8, hi: 12 },
  { name: 'Liegestütz am Stuhl', setup: 'Hände auf die Sitzfläche eines Stuhls (ca. 45 cm). Den Stuhl mit der Lehne an die Wand stellen, damit er nicht rutscht.', lo: 6, hi: 10 },
  { name: 'Liegestütz an der Stufe', setup: 'Hände auf eine Treppenstufe, Couchkante oder niedrige Bank (ca. 25–30 cm).', lo: 6, hi: 10 },
  { name: 'Liegestütz am Boden', setup: 'Am Boden. Nach dem letzten Satz noch 2 langsame Absenk-Wiederholungen: aus dem Stütz in 4 Sekunden bis knapp über den Boden, über die Knie zurück.', lo: 3, hi: 6 },
  { name: 'Liegestütz am Boden', setup: 'Am Boden, ruhiges Tempo: 2 Sekunden runter, kraftvoll hoch.', lo: 6, hi: 10 },
  { name: 'Liegestütz am Boden', setup: 'Am Boden, ruhiges Tempo: 2 Sekunden runter, kraftvoll hoch.', lo: 10, hi: 15 },
  { name: 'Liegestütz mit Pause', setup: 'Am Boden. Unten 2 Sekunden knapp über dem Boden halten, dann hochdrücken.', lo: 6, hi: 10 },
  { name: 'Liegestütz Füße erhöht', setup: 'Füße auf einem Stuhl oder einer Stufe, Hände am Boden. Bauch fest – nicht durchhängen.', lo: 6, hi: 10 },
];
const PUSH_START = [['Noch keinen', 1], ['1–4', 3], ['5–9', 5], ['10–19', 6], ['20 und mehr', 8]];
const pushLevelOf = () => (S && S.profile && S.profile.pushLevel != null ? S.profile.pushLevel : 3);
const joinDe = a => (a.length > 1 ? a.slice(0, -1).join(', ') + ' und ' + a[a.length - 1] : a[0] || '');
const KRAFT = {
  A: { name: 'Kraft A', long: 'Liegestütze & Rudern, Bauch, unterer Rücken', warmup: ['katzekuh', 'schulterkreisen', 'wallpush'], upper: ['push', 'row'], circuit: ['deadbug', 'bridge', 'plank', 'birddog', 'chintuck'], cooldown: ['kind', 'nackendehnung'] },
  B: { name: 'Kraft B', long: 'Liegestütze & Rudern, seitlicher Rumpf, Nacken', warmup: ['schulterkreisen', 'openbook', 'scappush'], upper: ['push', 'row'], circuit: ['curlup', 'seitstuetz', 'superman', 'ytraise', 'dnf'], cooldown: ['kind', 'nackendehnung'] },
  N: { name: 'Nacken-Pause', long: 'Ein paar Minuten für Nacken & Haltung – auch am Schreibtisch', warmup: [], circuit: ['schulterkreisen', 'chintuck', 'nackeniso', 'scap', 'wandengel', 'nackendehnung'], cooldown: [], rounds: 1, rest: 8, fixed: true },
  T: { name: 'Kraft-Test', long: 'Liegestütze, Unterarmstütz, Seitstütz, Nacken', warmup: [], circuit: [], cooldown: [], fixed: true },
};

const QUOTES = [
  'Jeder Lauf zählt – auch der langsame.', 'Du musst nicht schnell sein. Nur dabei.', 'Der schwerste Schritt ist der aus der Haustür.',
  'Konstanz schlägt Intensität.', 'Pausen gehören zum Plan, nicht zum Aufgeben.', 'Stark im Kern, locker im Kopf.',
  'Zehn Minuten sind besser als keine Minute.', 'Gut gemacht ist besser als perfekt geplant.', 'Fortschritt ist leise – aber er ist da.',
  'Wenn du dich noch unterhalten kannst, ist das Tempo genau richtig.', 'Kleine Schritte, große Wirkung.', 'Heute ein bisschen. Morgen ein bisschen mehr.',
  'Dein Rücken dankt dir jede Einheit.', 'Ein aufrechter Nacken beginnt mit einem kleinen Kinn-Rückzug.', 'Es gibt kein schlechtes Wetter, nur falsche Kleidung.',
  'Bleib neugierig, wie weit du kommst.', 'Durchatmen. Losgehen. Dranbleiben.', 'Erholung ist Training für morgen.',
  'Nicht jeder Tag muss ein Rekord sein.', 'Du trainierst nicht für heute, sondern für die nächsten Jahre.',
];
const DONE_LINES = ['Weiter so!', 'Läuft bei dir.', 'Das zählt!', 'Einheit für Einheit.', 'Dein Zukunfts-Ich freut sich.'];
const MODE = { harder: 'Schwere Variante', easier: 'Leichte Variante' };
const FEEL = { 1: { e: '😵', t: 'Zu schwer' }, 2: { e: '😮‍💨', t: 'Anstrengend' }, 3: { e: '🙂', t: 'Genau richtig' }, 4: { e: '😊', t: 'Locker' }, 5: { e: '😎', t: 'Zu leicht' } };

// Andere Sportarten: cat = was sie am ehesten ersetzen ('run' = Ausdauer, 'kraft' = Rumpf & Kraft)
const RUN_GAP = 'Für deinen Laufaufbau sollte pro Woche mindestens ein echter Lauf bleiben – Sehnen, Knochen und Laufstil gewöhnen sich nur beim Laufen an die Belastung.';
const NECK_TIP = 'Gezielte Rücken- und Nackenarbeit fehlt dabei – hänge am besten eine Nacken-Pause an.';
const SPORTS = [
  { id: 'badminton', name: 'Badminton', icon: '🏸', cat: 'run', dist: false,
    run: 'Badminton trainiert Ausdauer in kurzen Intervallen, dazu Spritzigkeit und Beinarbeit – ein guter Ersatz für einen Lauf, besonders für Intervalle.',
    kraft: 'Rumpf und Schultern arbeiten mit. ' + NECK_TIP },
  { id: 'mtb', name: 'Mountainbike', icon: '🚵', cat: 'run', dist: true,
    run: 'Mountainbiken trainiert die Ausdauer und schont die Gelenke – ein guter Ersatz für einen Lauf.',
    kraft: 'Der Rumpf stabilisiert mit, der Nacken ist auf dem Rad aber lange überstreckt. Die Kraft-Einheit ersetzt das nur teilweise – eine Nacken-Pause danach tut gut.' },
  { id: 'cyclocross', name: 'Cyclocross', icon: '🚴', cat: 'run', dist: true,
    run: 'Cyclocross ist Ausdauer mit Intensität, oft samt kurzer Laufpassagen – ein starker Ersatz für einen Lauf, gern auch für Intervalle.',
    kraft: 'Der Rumpf arbeitet mit, Rücken und Nacken bekommen eher Belastung als Training. Eine Nacken-Pause danach tut gut.' },
  { id: 'rad', name: 'Radfahren', icon: '🚲', cat: 'run', dist: true,
    run: 'Radfahren trainiert die Ausdauer gelenkschonend – ein guter Ersatz für einen lockeren Lauf.',
    kraft: 'Für Bauch, Rücken und Nacken bringt Radfahren wenig. ' + NECK_TIP },
  { id: 'schwimmen', name: 'Schwimmen', icon: '🏊', cat: 'run', dist: true,
    run: 'Schwimmen trainiert die Ausdauer und entlastet die Gelenke – ein guter Ersatz für einen Lauf.',
    kraft: 'Rücken und Schultern werden gut mittrainiert – als Ersatz für eine Kraft-Einheit in Ordnung.' },
  { id: 'wandern', name: 'Wandern', icon: '🥾', cat: 'run', dist: true,
    run: 'Wandern ist lockere Ausdauer – passt als Ersatz für einen lockeren Lauf, weniger für Intervalle.',
    kraft: 'Für Bauch, Rücken und Nacken bringt Wandern wenig. ' + NECK_TIP },
  { id: 'langlauf', name: 'Ski-Langlauf', icon: '⛷️', cat: 'run', dist: true,
    run: 'Langlauf ist hervorragendes Ausdauertraining für den ganzen Körper – ein starker Ersatz für einen Lauf.',
    kraft: 'Rumpf, Rücken und Arme arbeiten viel mit – als Ersatz für eine Kraft-Einheit in Ordnung.' },
  { id: 'ballsport', name: 'Ballsport', icon: '⚽', cat: 'run', dist: false,
    run: 'Ballsport trainiert Ausdauer mit vielen Antritten – ein guter Ersatz für einen Lauf.',
    kraft: NECK_TIP },
  { id: 'tennis', name: 'Tennis & Squash', icon: '🎾', cat: 'run', dist: false,
    run: 'Rückschlagspiele trainieren Ausdauer in Intervallen und Spritzigkeit – ein guter Ersatz für einen Lauf.',
    kraft: 'Rumpf und Schultern arbeiten mit. ' + NECK_TIP },
  { id: 'yoga', name: 'Yoga/Pilates', icon: '🧘', cat: 'kraft', dist: false,
    run: 'Yoga ersetzt keinen Lauf – die Ausdauer fehlt. Es zählt trotzdem, wenn heute nichts anderes ging.',
    kraft: 'Yoga und Pilates kräftigen Bauch und Rücken und mobilisieren den Nacken – ein guter Ersatz für eine Kraft-Einheit.' },
  { id: 'gym', name: 'Krafttraining', icon: '🏋️', cat: 'kraft', dist: false,
    run: 'Krafttraining ersetzt keinen Lauf – die Ausdauer fehlt. Es zählt trotzdem, wenn heute nichts anderes ging.',
    kraft: 'Krafttraining ersetzt die Kraft-Einheit – achte darauf, dass Bauch, Rücken und Nacken dabei sind.' },
  { id: 'custom', name: 'Andere …', icon: '✨', cat: null, dist: true, run: '', kraft: '' },
];
const INT = { 1: 'locker', 2: 'mittel', 3: 'intensiv' };
function sportById(id) {
  const sp = SPORTS.find(x => x.id === id);
  if (sp) return sp;
  if (String(id).startsWith('custom:')) return { id, name: String(id).slice(7), icon: '✨', cat: null, dist: true, run: '', kraft: '', custom: true };
  return SPORTS[0];
}
const isDone = st => st === 'done' || st === 'replaced';

const HELP = [
  { t: 'App auf dem iPhone installieren', b: `<ol class="small"><li>Diese Seite in <b>Safari</b> öffnen.</li><li>Auf <b>Teilen</b> tippen (Quadrat mit Pfeil – ggf. zuerst auf „…“).</li><li><b>„Zum Home-Bildschirm“</b> wählen, „Als Web-App öffnen“ eingeschaltet lassen und auf <b>Hinzufügen</b> tippen.</li><li>Ab jetzt „Läuft.“ über das neue Icon starten. Dann funktioniert die App auch offline.</li></ol>` },
  { t: 'GPS & Display beim Laufen', b: `<p class="small">iOS erlaubt Web-Apps kein GPS im Hintergrund. Lass die App während des Laufs deshalb <b>geöffnet</b> – das Display bleibt automatisch an (ab iOS 18.4). Mit dem <b>Schloss-Symbol</b> wechselst du in den Taschenmodus: schwarzer Bildschirm, spart Akku und sperrt Berührungen.</p><p class="small">Kein Standort? Prüfe <b>Einstellungen → Datenschutz & Sicherheit → Ortungsdienste</b>: Ortungsdienste an, bei <b>Safari-Websites</b> „Beim Verwenden der App“ wählen und „Genauer Standort“ einschalten. Ohne GPS misst die App nur die Zeit – die Distanz kannst du am Ende nachtragen.</p>` },
  { t: 'Karte & Höhenmeter', b: `<p class="small">Beim Laufen siehst du deine Strecke auf der Karte. Tippe darauf, dann wird sie groß: Du kannst sie verschieben, mit zwei Fingern zoomen und mit dem Fadenkreuz zurück zu dir springen. Im Verlauf hat jeder aufgezeichnete Lauf seine Karte.</p><p class="small">Die Kartenbilder kommen aus dem Internet. Ohne Netz zeigt die App nur deine Linie. Aufgezeichnet wird trotzdem alles.</p><p class="small">Die Höhe misst das iPhone per GPS, sie schwankt um einige Meter. Deshalb zählen nur deutliche An- und Abstiege. Rechne mit einem ungefähren Wert.</p>` },
  { t: 'Keine Ansagen zu hören?', b: `<p class="small">Lautstärke prüfen und unter „Ansagen & Töne“ die Sprachansagen einschalten. Ansagen und Töne starten erst, nachdem du im Training auf „Start“ getippt hast – so verlangt es iOS.</p>` },
  { t: 'Wie ist der Plan aufgebaut?', b: `<p class="small">10 Wochen in drei Phasen: Die Laufabschnitte werden Woche für Woche etwas länger, die Rumpfübungen alle paar Wochen etwas umfangreicher, die Liegestütze steigern sich nach deinem Können. In Woche 4 und 8 wird es bewusst leichter (Entlastung). Läufe liegen möglichst nie an zwei Tagen direkt hintereinander – dazwischen trainierst du Bauch, Rücken und Nacken oder erholst dich.</p><p class="small">Wo du einsteigst, entscheidet die Einstufung am Anfang. Danach passt sich der Plan nach jeder Einheit an.</p>` },
  { t: 'Wie passt sich der Plan an?', b: `<p class="small">Nach jeder Einheit fragt die App, ob du alles geschafft hast und wie es sich angefühlt hat. Daraus ergibt sich, wie es weitergeht:</p><ul class="small"><li><b>Lauf zu schwer:</b> Der nächste Lauf wird kürzer. Passiert das zweimal hintereinander, wiederholst du die Woche, wenn nötig mit einem leichteren Programm.</li><li><b>Lauf zu leicht:</b> Der nächste Lauf wird etwas länger. Zweimal hintereinander: Du überspringst eine Woche. Mehr als eine Woche auf einmal geht nicht, denn Sehnen und Gelenke brauchen länger als die Ausdauer.</li><li><b>Übung nicht geschafft oder zu schwer:</b> weniger Zeit oder Wiederholungen, danach die leichte Variante.</li><li><b>Übung zu leicht:</b> mehr Zeit oder Wiederholungen, danach die schwere Variante.</li><li><b>Liegestütze:</b> Die Stufe steigt oder sinkt nach deinen gezählten Wiederholungen.</li><li><b>Längere Pause:</b> Die App schlägt einen sanften Wiedereinstieg vor.</li></ul><p class="small">„Locker“ ist beim Laufen richtig, nur „Zu leicht“ macht den Plan schwerer. Jede Änderung siehst du sofort mit Grund. Unter „Plan“ stehen alle Anpassungen, die letzte kannst du zurücknehmen. Abschalten geht unter „Plan anpassen“.</p>` },
  { t: 'Einstufung & Testtraining', b: `<p class="small">Vor dem ersten Plan fragt die App nach Laufen, Kraft, Beschwerden und Gesundheit. Daraus ergeben sich deine Stufe, die Woche, in der du einsteigst, und die Startwerte für jede Übung.</p><p class="small">Genauer wird es mit dem Testtraining. Der <b>Kraft-Test</b> (knapp 10 Minuten) misst Liegestütze, Unterarmstütz, Seitstütz und Nacken. Beim <b>Lauf-Test</b> läufst du locker, bis du gehen musst, höchstens 30 Minuten. Du musst noch in ganzen Sätzen sprechen können, es ist kein Wettlauf.</p><p class="small">Beide Tests kannst du unter „Mehr“ jederzeit wiederholen. Unter „Fortschritt“ siehst du, was sich seit dem ersten Test getan hat.</p>` },
  { t: 'Liegestütze & Oberkörper', b: `<p class="small">In jeder Kraft-Einheit trainierst du den Oberkörper: 3 Sätze Liegestütze im Wechsel mit Rudern, dazwischen genug Pause. Für echte Kraft zählen wenige, saubere Wiederholungen nah an deiner Grenze – nicht möglichst viele.</p><p class="small">Die Liegestütze gehen in 10 Stufen von der Wand bis zu erhöhten Füßen. Nach jedem Satz tippst du an, wie viele saubere Wiederholungen du geschafft hast. Erreichst du in allen Sätzen das obere Ziel, steigt die Stufe automatisch. Klappt es zweimal hintereinander nicht, geht es eine Stufe zurück. Unter „Mehr“ kannst du die Stufe auch selbst anpassen.</p><p class="small">Das Rudern hält die Balance: Zu jeder Druckübung gehört eine Zugübung. Das schützt die Schultern und stärkt den oberen Rücken – gut für Haltung und Nacken. Bei Schulterschmerzen eine Stufe leichter wählen – Schmerz ist kein Trainingsreiz.</p>` },
  { t: 'Andere Sportarten (Badminton, Rad & Co.)', b: `<p class="small">Über „Anderer Sport“ trägst du alles ein, was du statt oder zusätzlich zum Plan machst. Als <b>Ersatz</b> zählt die Einheit wie erledigt – fürs Wochenziel und deine Serie. Als <b>Bonus</b> zählt sie in Statistik und Abzeichen.</p><p class="small">Faustregeln: Ausdauersport wie Rad, Badminton oder Schwimmen ersetzt am besten einen Lauf. Die Kraft-Einheit für Bauch, Rücken und Nacken ersetzt er nur teilweise – dann eine Nacken-Pause anhängen. Mindestens ein echter Lauf pro Woche hält den Laufaufbau in Gang. Nach einer intensiven Einheit den nächsten Lauf locker angehen.</p>` },
  { t: 'Withings-Uhr & Puls', b: `<p class="small">Unter „Withings-Uhr“ holst du Puls und Schlaf in die App. Der Weg führt über Apple Health und einen Kurzbefehl, die Werte bleiben auf dem iPhone. Einmal pro Woche reicht: Die App ordnet alles der letzten 7 Tage deinen Einheiten zu.</p><p class="small">Starte vor jedem Training auch auf der Uhr den Trainingsmodus. Nur dann misst sie den Puls durchgehend.</p><p class="small">Bei schnellen Wechseln ist die Messung am Handgelenk ungenau. Deshalb rechnet die App mit Mittelwerten. Ein hoher Puls bremst den Plan, macht ihn aber nie von selbst leichter.</p>` },
  { t: 'Gesundheitshinweis', b: `<p class="small">Die Übungen sollen fordern, aber nicht schmerzen. Bei Schmerzen, die in Arme oder Beine ausstrahlen, Taubheitsgefühl, Schwindel, Brustschmerz oder Atemnot: sofort aufhören und ärztlich abklären lassen. Bei Vorerkrankungen vor dem Start mit deiner Ärztin oder deinem Arzt sprechen.</p>` },
];

/* ------------------------------------------------------------------ */
/* Lauf-Abläufe                                                        */
/* ------------------------------------------------------------------ */
const SEG_KIND = { w: 'walk', r: 'run', j: 'jog', f: 'fast' };
const _runCache = new Map();
function parseRun(code) {
  if (_runCache.has(code)) return _runCache.get(code);
  const tok = t => { const m = /^([wrjf])([\d.]+)$/.exec(t.trim()); return { k: SEG_KIND[m[1]], s: Math.round(parseFloat(m[2]) * 60) }; };
  const segs = [];
  for (const part of code.split('|')) {
    const m = /^(\d+)x\((.+)\)$/.exec(part.trim());
    if (m) {
      const inner = m[2].split(',');
      for (let i = 0; i < +m[1]; i++) inner.forEach((t, j) => segs.push({ ...tok(t), rec: inner.length > 1 && j === inner.length - 1 }));
    } else segs.push(tok(part));
  }
  // Erholung direkt vor einem gleichartigen Abschnitt entfällt, sonst zusammenfassen
  for (let i = segs.length - 2; i >= 0; i--) {
    if (segs[i].k === segs[i + 1].k) {
      if (segs[i].rec) segs.splice(i, 1);
      else { segs[i + 1].s += segs[i].s; segs.splice(i, 1); }
    }
  }
  const n = segs.length;
  segs.forEach((s, i) => {
    delete s.rec;
    if (s.k === 'walk') s.label = i === 0 ? 'Aufwärmen: zügig gehen' : i === n - 1 ? 'Auslaufen: gehen' : 'Gehpause';
    else if (s.k === 'run') s.label = 'Laufen';
    else if (s.k === 'jog') s.label = n > 1 && i === 0 ? 'Einlaufen: locker' : n > 1 && i === n - 1 ? 'Auslaufen: locker' : 'Locker laufen';
    else s.label = 'Zügig laufen';
  });
  _runCache.set(code, segs);
  return segs;
}
function runName(code) {
  const runs = parseRun(code).filter(s => s.k === 'run');
  if (runs.length === 1) return `Dauerlauf ${Math.round(runs[0].s / 60)} Min.`;
  const L = runs.map(s => s.s);
  if (L.length && L.every(x => x === L[0])) return `Intervalle ${runs.length} × ${segMin(L[0])}`;
  if (L.length) return `Läufe ${L.map(x => Math.round(x / 60)).join(' + ')} Min.`;
  return 'Lauf';
}
function segText(t, standalone, first, last, n) {
  const k = SEG_KIND[t.trim()[0]], d = segMin(Math.round(parseFloat(t.trim().slice(1)) * 60));
  if (k === 'walk') return standalone ? (first ? `${d} zügig gehen (Aufwärmen)` : last ? `${d} gehen (Auslaufen)` : `${d} gehen`) : `${d} gehen`;
  if (k === 'run') return `${d} laufen`;
  if (k === 'jog') return standalone && n > 1 ? (first ? `${d} locker einlaufen` : last ? `${d} locker auslaufen` : `${d} locker`) : `${d} locker`;
  return `${d} zügig`;
}
function describeRun(code) {
  const parts = code.split('|');
  return parts.map((p, i) => {
    const m = /^(\d+)x\((.+)\)$/.exec(p.trim());
    if (m) return `${m[1]} × (${m[2].split(',').map(t => segText(t, false)).join(' + ')})`;
    return segText(p, true, i === 0, i === parts.length - 1, parts.length);
  });
}
// wählt k Läufe aus den Vorlagen der Woche; bei 2 Läufen: erster (bzw. Qualitäts-Lauf) + letzter
function pickRuns(list, k, preferMiddle = false) {
  if (k <= 0) return [];
  if (list.length === 1) return Array(k).fill(list[0]);
  if (k >= list.length) { const out = list.slice(); while (out.length < k) out.splice(1, 0, list[0]); return out; }
  if (k === 2 && preferMiddle && list.length === 3) return [list[1], list[2]];
  return [...list.slice(0, k - 1), list[list.length - 1]];
}
function segInfo(segs, t) {
  let acc = 0;
  for (let i = 0; i < segs.length; i++) {
    if (t < acc + segs[i].s) return { idx: i, start: acc, remain: acc + segs[i].s - t };
    acc += segs[i].s;
  }
  return { idx: segs.length, start: acc, remain: 0 };
}
function segAnnounce(segs, i) {
  const s = segs[i], d = sayDur(s.s), n = segs.length;
  const runIdx = segs.map((x, j) => (x.k === 'run' ? j : -1)).filter(j => j >= 0);
  const lastRun = runIdx.length > 1 && runIdx[runIdx.length - 1] === i;
  if (i === 0) return s.k === 'walk' ? `Los geht’s! Aufwärmen: ${d} zügig gehen.` : `Los geht’s! ${s.k === 'jog' ? 'Locker einlaufen' : 'Laufen'}: ${d}.`;
  if (s.k === 'walk') return i === n - 1 ? `Super gemacht! Jetzt ${d} gehen zum Auslaufen.` : `Gehpause. ${d}.`;
  if (s.k === 'run') return `${lastRun ? 'Letzter Laufabschnitt! ' : ''}Jetzt laufen. ${d}.`;
  if (s.k === 'fast') return `Zügig! ${d}.`;
  return i === n - 1 ? `Stark! Jetzt ${d} locker auslaufen.` : `Locker laufen. ${d}.`;
}
// längster Abschnitt ohne Gehpause (für Abzeichen)
function maxContinuous(segs, t, distM = 0) {
  if (!segs) return distM > 500 && t / (distM / 1000) < 540 ? t : 0;
  let best = 0, cur = 0, acc = 0;
  for (const s of segs) {
    const done = clamp(t - acc, 0, s.s); acc += s.s;
    if (s.k === 'walk') { best = Math.max(best, cur); cur = 0; continue; }
    cur += done;
    if (done < s.s) break;
  }
  return Math.max(best, cur);
}
function runTip(code) {
  const segs = parseRun(code);
  if (segs.some(s => s.k === 'fast')) return 'Locker = du kannst dich noch unterhalten. Zügig = deutlich schneller, aber kontrolliert – kein Sprint.';
  if (segs.filter(s => s.k === 'run').length > 1) return 'Lauf so langsam, dass du dich noch unterhalten könntest. Die Gehpausen gehören zum Training – zügig gehen, nicht stehen bleiben.';
  return 'Ruhiges, gleichmäßiges Tempo. Wenn du dich noch unterhalten kannst, passt es.';
}

/* ------------------------------------------------------------------ */
/* Plan                                                                */
/* ------------------------------------------------------------------ */
const runsPerWeek = n => (n >= 5 ? 3 : 2);
const weekGoal = n => (n <= 2 ? n : Math.ceil(n * 2 / 3));

function combos(arr, k, start = 0, cur = [], out = []) {
  if (cur.length === k) { out.push(cur.slice()); return out; }
  for (let i = start; i < arr.length; i++) { cur.push(arr[i]); combos(arr, k, i + 1, cur, out); cur.pop(); }
  return out;
}
// verteilt Lauf- und Kraft-Tage: Läufe möglichst nie an aufeinanderfolgenden Tagen
function assignDays(days) {
  const sorted = [...days].sort((a, b) => a - b);
  const nRuns = Math.min(runsPerWeek(sorted.length), sorted.length);
  let best = null;
  for (const c of combos(sorted, nRuns)) {
    const set = new Set(c);
    let adj = 0; c.forEach(d => { if (set.has((d + 1) % 7)) adj++; });
    const gaps = c.map((d, i) => ((c[(i + 1) % c.length] - d + 7) % 7) || 7);
    const score = adj * 100 - Math.min(...gaps) * 10 - (c.some(d => d >= 5) ? 1 : 0);
    if (!best || score < best.score) best = { score, c };
  }
  const map = {};
  sorted.forEach(d => { map[d] = best && best.c.includes(d) ? 'run' : 'kraft'; });
  return map;
}
function createPlan({ level, days, start, weekSeq, offset = 0, startIdx = 0 }) {
  if (S.plan) { const si = streakInfo(); S.meta.streakCarry = si.cur; S.meta.bestStreak = Math.max(S.meta.bestStreak || 0, si.best); }
  const sorted = [...days].sort((a, b) => a - b);
  S.plan = { id: uid(), level, start, days: sorted, assign: assignDays(sorted), weekSeq: weekSeq || LEVELS[level].weeks.map((_, i) => i).slice(startIdx), offset, tweaks: {}, rev: 0, created: new Date().toISOString() };
  Object.assign(S.meta, { runHard: 0, runEasy: 0, levelDown: null });
  S.changes.forEach(x => { delete x.snap; });
  save();
}
const START_NOTE = 'Dein Einstieg nach der Einstufung. Lauf so langsam, dass du dich noch unterhalten könntest.';
let _sched = { key: '', val: [] };
function schedule() {
  const p = S && S.plan; if (!p) return [];
  const key = JSON.stringify([p.id, p.start, p.days, p.weekSeq, p.level, p.assign, p.rev || 0, p.tweaks || null]);
  if (_sched.key === key) return _sched.val;
  const L = LEVELS[p.level], start = parseYmd(p.start), sw = wdMon(start);
  const offs = p.days.map(d => (d - sw + 7) % 7).sort((a, b) => a - b);
  let kraftCount = 0, seqNo = 0;
  const weeks = p.weekSeq.map((ti, w) => {
    const wk = L.weeks[ti];
    const kinds = offs.map(o => p.assign[(o + sw) % 7]);
    const runTpls = pickRuns(wk.runs, kinds.filter(k => k === 'run').length, !!L.qualityFirst);
    let ri = 0;
    const items = offs.map((o, j) => {
      const date = addDays(start, w * 7 + o), id = `${p.id}:${w}:${o}`;
      if (kinds[j] === 'run') { // erledigte Läufe behalten ihren Ablauf, angepasste ersetzen die Vorlage
        const t = runTpls[ri++], fz = S.items[id] && S.items[id].code ? S.items[id] : null, tw = !fz && p.tweaks ? p.tweaks[id] : null;
        const src = fz || tw || (typeof t === 'string' ? { code: t } : { code: t.c, name: t.n });
        return { id, w, n: ++seqNo, date, kind: 'run', code: src.code, name: src.name || null, why: tw ? tw.why : '' };
      }
      const lt = p.tweaks && p.tweaks[id] && p.tweaks[id].light ? p.tweaks[id] : null; // heute leichter, wie in einer Entlastungswoche
      return { id, w, n: ++seqNo, date, kind: 'kraft', variant: kraftCount++ % 2 ? 'B' : 'A', phase: wk.phase, deload: !!wk.deload || !!lt, light: !!lt && !wk.deload, why: lt ? lt.why : '' };
    });
    return { w, ti, start: addDays(start, w * 7), end: addDays(start, w * 7 + 6), items, deload: !!wk.deload, final: !!wk.final, phase: wk.phase, note: w === 0 && ti > 0 && !p.offset ? START_NOTE : wk.note || '' };
  });
  _sched = { key, val: weeks };
  return weeks;
}
function curWeekIdx(weeks, t = day0()) {
  if (!weeks.length) return -1;
  for (const wk of weeks) if (t >= wk.start && t <= wk.end) return wk.w;
  return t < weeks[0].start ? -1 : weeks.length;
}
const wkNo = w => w + 1 + ((S.plan && S.plan.offset) || 0);
const wkTotal = () => schedule().length + ((S.plan && S.plan.offset) || 0);
function findItem(id) { for (const wk of schedule()) for (const it of wk.items) if (it.id === id) return it; return null; }
const itemStatus = it => (S.items[it.id] && S.items[it.id].status) || null;
const itemShort = it => nb(it.kind === 'run' ? (it.name || runName(it.code)) : KRAFT[it.variant].name);
function itemDurSec(it) {
  if (it.kind === 'run') return parseRun(it.code).reduce((a, s) => a + s.s, 0);
  return kraftSec(buildKraft(it.variant, it.phase, S.plan.level, it.deload));
}
function logFor(it) { const x = S.items[it.id]; return x && x.log ? S.logs.find(l => l.id === x.log) || null : null; }
function streakInfo() {
  const weeks = schedule();
  let cur = S.meta.streakCarry || 0, best = Math.max(cur, S.meta.bestStreak || 0);
  const ci = curWeekIdx(weeks);
  for (const wk of weeks) {
    if (wk.w > ci) break;
    const done = wk.items.filter(i => isDone(itemStatus(i))).length, ok = done >= weekGoal(wk.items.length);
    if (wk.w < ci) cur = ok ? cur + 1 : 0;
    else if (ok) cur++; // laufende Woche zählt, sobald das Ziel erreicht ist
    best = Math.max(best, cur);
  }
  return { cur, best };
}

/* ------------------------------------------------------------------ */
/* Kraft-Einheiten                                                     */
/* ------------------------------------------------------------------ */
function buildKraft(variant, phase, level, deload) {
  const T = KRAFT[variant], L = LEVELS[level] || LEVELS.einstieg, fixed = !!T.fixed;
  const ph = fixed ? 0 : clamp(phase || 0, 0, 2);
  const f = fixed ? 1 : L.factor * (deload ? 0.85 : 1);
  // Mit Oberkörper-Block höchstens 2 Rumpf-Runden, damit die Einheit bei gut 30 Minuten bleibt
  const rounds = T.rounds || Math.min(deload || T.upper ? 2 : 9, L.rounds[ph]);
  const rest = T.rest || L.rest, steps = [];
  const mk = (id, extra) => {
    const e = EX[id], st = { t: 'ex', id, ...extra };
    if (e.fixed || fixed) { if (e.time) st.sec = e.time[ph]; else st.reps = e.reps[ph]; }
    else { // Rumpfübungen mit persönlicher Stufe
      const adj = (S && S.adj && S.adj[id]) || 0, g = coreTarget(id, adj, ph, f);
      if (g.sec) st.sec = g.sec; else st.reps = g.reps;
      if (g.mode) st.mode = g.mode;
      if (adj) st.adj = adj;
    }
    if (e.hold) st.hold = e.hold;
    if (e.perSide) st.perSide = true;
    return st;
  };
  const push = st => {
    if (st.sec && st.perSide) steps.push({ ...st, side: 'Erste Seite' }, { t: 'rest', sec: 5, label: 'Seite wechseln', short: true }, { ...st, side: 'Zweite Seite' });
    else steps.push(st);
  };
  T.warmup.forEach((id, i) => { if (i) steps.push({ t: 'rest', sec: 5, short: true }); push(mk(id, { block: 'Aufwärmen' })); });
  // Oberkörper: Liegestütz und Rudern im Wechsel – wenige saubere Wiederholungen, lange Pausen = Kraft
  if (T.upper) {
    const sets = deload ? 2 : 3;
    steps.push({ t: 'rest', sec: 15, label: 'Gleich: Oberkörper-Kraft' });
    for (let r = 1; r <= sets; r++) T.upper.forEach((id, i) => {
      if (r > 1 || i > 0) steps.push({ t: 'rest', sec: 45, label: i === 0 ? `Satz ${r - 1} geschafft – durchatmen` : '' });
      steps.push(trackStep(id, { block: `Oberkörper, Satz ${r} von ${sets}` }));
    });
  }
  for (let r = 1; r <= rounds; r++) {
    if (r === 1 && (T.warmup.length || T.upper)) steps.push({ t: 'rest', sec: T.upper ? 30 : 15, label: T.upper ? 'Weiter mit dem Rumpf' : 'Gleich geht’s los' });
    T.circuit.forEach((id, i) => {
      if (i) steps.push({ t: 'rest', sec: rest });
      push(mk(id, { block: rounds > 1 ? `Runde ${r} von ${rounds}` : 'Übungen' }));
    });
    if (r < rounds) steps.push({ t: 'rest', sec: 60, label: `Runde ${r} geschafft – durchatmen` });
  }
  if (T.cooldown.length) {
    steps.push({ t: 'rest', sec: 10, label: 'Zum Abschluss: entspannen' });
    T.cooldown.forEach((id, i) => { if (i) steps.push({ t: 'rest', sec: 5, short: true }); push(mk(id, { block: 'Ausklang' })); });
  }
  return steps;
}
function trackStep(id, extra) {
  if (id === 'push') { const l = pushLevelOf(), P = PUSH_LEVELS[l]; return { t: 'ex', id, track: true, lvl: l, lo: P.lo, hi: P.hi, ...extra }; }
  return { t: 'ex', id, track: true, lo: 8, hi: 12, perSide: !!EX[id].perSide, ...extra };
}
function stepSec(s) {
  if (s.t === 'rest' || s.sec) return s.sec;
  if (s.track) return ((s.lo + s.hi) / 2) * 3.5 * (s.perSide ? 2 : 1) + 8;
  if (s.test) return 45;
  const n = s.reps * (s.perSide ? 2 : 1);
  return s.hold ? 3 + n * (s.hold + 2) : n * 3.5;
}
const kraftSec = steps => steps.reduce((a, s) => a + stepSec(s), 0);
const exName = s => (s.id === 'push' && s.test ? (s.table ? 'Liegestütz am Tisch' : 'Liegestütz am Boden') : s.id === 'push' && s.lvl != null ? PUSH_LEVELS[s.lvl].name : EX[s.id].name);
const exLabel = s => exName(s) + (s.side ? ` – ${s.side}` : '');
function fmtSec(sec) { return sec < 60 ? `${sec} Sek.` : segMin(sec); }
function exTarget(s) {
  if (s.test) return s.test === 'time' ? 'so lange es geht' : 'so viele es geht';
  if (s.track) return `${s.lo}–${s.hi} Wdh.${s.perSide ? ' je Seite' : ''}`;
  if (s.sec) return fmtSec(s.sec) + (s.perSide ? ' je Seite' : '');
  return `${s.reps} Wdh.${s.perSide ? ' je Seite' : ''}${s.hold ? `, je ${s.hold} Sek. halten` : ''}`;
}
function exAnnounce(s) {
  const e = EX[s.id];
  if (s.track) return `${exName(s)}. Ziel: ${s.lo} bis ${s.hi} Wiederholungen${s.perSide ? ' je Seite' : ''}. Sauber und kontrolliert.`;
  if (s.test === 'reps') return `${exName(s)}. So viele saubere, wie du schaffst.`;
  if (s.test) return `${e.name}. ${s.key === 'side' ? 'Nimm deine schwächere Seite. ' : ''}Geh in Position, gleich läuft die Zeit.`;
  const v = s.mode ? ` ${MODE[s.mode]}.` : '';
  if (s.sec) return `${e.name}${s.side ? ', ' + s.side : ''}.${v} ${sayDur(s.sec)}.${e.switchEvery ? ' Zuerst gegen die Stirn drücken.' : ''}`;
  if (s.hold) return `${e.name}.${v} ${s.reps} Wiederholungen${s.perSide ? ' je Seite, abwechselnd' : ''}, je ${s.hold} Sekunden halten.`;
  return `${e.name}.${v} ${s.reps} Wiederholungen${s.perSide ? ' je Seite' : ''}.`;
}
function holdState(s, e) {
  const lead = 3, per = s.hold + 2, total = s.reps * (s.perSide ? 2 : 1), ee = e - lead;
  if (ee < 0) return { lead: true, left: -ee, total, frac: 0 };
  const rep = Math.floor(ee / per), inPhase = ee - rep * per;
  return { lead: false, rep, total, inHold: inPhase < s.hold, phaseLeft: inPhase < s.hold ? s.hold - inPhase : per - inPhase, done: rep >= total, frac: Math.min(1, ee / (total * per)) };
}
const videoUrl = name => `https://www.youtube.com/results?search_query=${encodeURIComponent(name + ' Übung richtig ausführen')}`;

/* ------------------------------------------------------------------ */
/* Einstufung: Fragen, Tests und Startpunkt im Plan                    */
/* ------------------------------------------------------------------ */
const ASK = {
  cont: { t: 'Wie lange kannst du zurzeit locker laufen, ohne zu gehen?', o: [['Unter 2 Min.', 1], ['2–5 Min.', 3], ['5–10 Min.', 6], ['10–20 Min.', 12], ['20–30 Min.', 22], ['Über 30 Min.', 35], ['Weiß ich nicht', 0]] },
  freq: { t: 'Wie oft bist du in den letzten 4 Wochen gelaufen?', o: [['Gar nicht', 0], ['Ab und zu', 1], ['1–2× pro Woche', 2], ['Öfter', 3]] },
  sport: { t: 'Machst du anderen Sport, der dich außer Atem bringt?', s: 'Zum Beispiel Badminton, Mountainbike oder Schwimmen', o: [['Nein', 0], ['Etwa 1× pro Woche', 1], ['Öfter', 2]] },
  push: { t: 'Wie viele saubere Liegestütze schaffst du am Stück?', s: 'Am Boden, der Körper bleibt gerade', o: PUSH_START },
  plank: { t: 'Wie lange hältst du einen sauberen Unterarmstütz?', o: [['Unter 20 Sek.', 12], ['20–40 Sek.', 30], ['40–60 Sek.', 50], ['Über 60 Sek.', 75], ['Weiß ich nicht', 0]] },
  pain: { t: 'Zwickt es zurzeit irgendwo?', s: 'Mehrere Antworten sind möglich', multi: true, o: [['Nein', 'nein'], ['Knie oder Füße', 'knie'], ['Rücken', 'ruecken'], ['Nacken oder Schultern', 'nacken']] },
  med: { t: 'Trifft etwas davon auf dich zu?', s: 'Herzerkrankung, Brustschmerz oder Schwindel bei Belastung, ärztlich empfohlene Sportpause', o: [['Nein', 0], ['Ja', 1], ['Ja, aber ärztlich abgeklärt', 2]] },
};
const askLabel = (k, v) => { const o = ASK[k].o.find(x => x[1] === v); return o ? o[0] : ''; };
// Einstiegspunkte im Laufplan: [Stufe, Woche ab 0] – von ganz sanft bis fortgeschritten
const RUN_STEPS = [['einstieg', 0], ['einstieg', 1], ['einstieg', 2], ['einstieg', 4], ['wieder', 0], ['wieder', 1], ['wieder', 2], ['wieder', 4], ['fort', 0]];
const RUN_FROM = [0, 2, 4, 7, 10, 15, 20, 25, 30]; // ab so vielen Minuten am Stück gilt der Einstiegspunkt
const stepFromMin = m => RUN_FROM.reduce((s, x, i) => (m >= x ? i : s), 0);
const firstRun = (level, idx) => { const t = LEVELS[level].weeks[idx].runs[0]; return nb(typeof t === 'string' ? runName(t) : t.n); };
function classifyRun(q, rt) {
  const why = [], pain = q.pain || [], notes = [];
  let step = stepFromMin(rt ? rt.contSec / 60 : q.cont || 0);
  if (rt) {
    if (rt.feel && rt.feel <= 2 && step > 0) { step--; notes.push('Der Lauf-Test war anstrengend, deshalb startest du eine Stufe sanfter.'); }
  } else if (q.cont && q.freq === 0 && !q.sport && step > 0) { step--; notes.push('Zuletzt gab es wenig Sport, deshalb startest du eine Stufe unter deiner Angabe.'); }
  else if (q.cont && q.freq === 0 && q.sport) notes.push('Ausdauer bringst du aus deinem anderen Sport mit. Sehnen und Gelenke gewöhnen sich aber erst wieder ans Laufen, deshalb startest du nicht höher.');
  if (step === 8 && (q.freq || 0) < 2) { step = 7; notes.push('Für die oberste Stufe solltest du schon regelmäßig laufen. Du startest knapp darunter.'); }
  if (pain.includes('knie') && step > 0) { step--; notes.push('Wegen Knie oder Füßen startest du eine Stufe sanfter, am besten auf weichem Boden.'); }
  if (q.med === 1) step = 0;
  const [level, idx] = RUN_STEPS[step];
  why.push(rt ? dot(`Lauf-Test: ${fmtDur(rt.contSec)} Minuten locker am Stück. Dazu passt als erster Lauf: ${firstRun(level, idx)}`)
    : q.cont ? dot(`Du läufst zurzeit ${askLabel('cont', q.cont).replace(/^Ü/, 'ü').replace(/^U/, 'u')} am Stück. Dazu passt als erster Lauf: ${firstRun(level, idx)}`)
      : 'Beim Laufen bist du dir noch nicht sicher. Deshalb startest du ganz sanft, der Lauf-Test zeigt, ob mehr geht.');
  return { step, level, idx, why: [...why, ...notes] };
}
const PUSH_AT = ['an der Wand', 'an der Arbeitsplatte', 'am Tisch', 'am Stuhl', 'an der Treppenstufe', 'am Boden', 'am Boden', 'am Boden', 'am Boden mit Pause', 'mit erhöhten Füßen'];
function pushFromTest(n, table) {
  const f = [[20, 8], [15, 7], [10, 6], [5, 5], [3, 4], [1, 3]].find(x => n >= x[0]);
  return f ? f[1] : table == null ? 1 : table >= 8 ? 3 : table >= 4 ? 2 : table >= 1 ? 1 : 0;
}
// Startwerte für Liegestütze und Rumpf: Im Training etwa die Hälfte dessen, was als Maximum geht
function classifyKraft(q, kt, level, idx) {
  const why = [], pain = q.pain || [], L = LEVELS[level], wk = L.weeks[idx], f = L.factor * (wk.deload ? 0.85 : 1), ph = wk.phase;
  const has = x => x != null;
  // Stufe, deren Belastung am nächsten am gewünschten Anteil des Maximums liegt (bei Gleichstand die kleinere)
  const start = (id, max, share) => {
    let best = 0, d0 = Infinity;
    for (let a = ADJ_MIN; a <= ADJ_MAX; a++) {
      const g = coreTarget(id, a, ph, f), d = Math.round(Math.abs(g.sec * LOAD[g.mode || 'normal'] - max * share) * 10);
      if (d < d0 || (d === d0 && Math.abs(a) < Math.abs(best))) { best = a; d0 = d; }
    }
    return best;
  };
  let push = kt && has(kt.push) ? pushFromTest(kt.push, kt.table) : has(q.push) ? q.push : 3;
  const sore = pain.includes('nacken') && push > 0;
  if (sore) push--;
  const plankMax = kt && has(kt.plank) ? kt.plank : q.plank || 0, ap = plankMax ? start('plank', plankMax, 0.55) : 0;
  const as = kt && has(kt.side) ? start('seitstuetz', kt.side, 0.55) : clamp(Math.round(ap * 0.6), -2, 3);
  const an = kt && has(kt.neck) ? start('dnf', kt.neck, 0.5) : 0, gen = clamp(Math.round((ap + as) * 0.3), -2, 3);
  const adj = { plank: ap, seitstuetz: as, dnf: an };
  ['deadbug', 'bridge', 'birddog', 'curlup', 'superman', 'ytraise', 'chintuck'].forEach(id => { adj[id] = id === 'chintuck' || id === 'ytraise' ? Math.min(gen, 1) : gen; });
  const less = ids => ids.forEach(id => { adj[id] = clamp(adj[id] - 1, ADJ_MIN, ADJ_MAX); });
  if (pain.includes('ruecken')) less(['superman', 'birddog', 'bridge', 'plank', 'deadbug']);
  if (pain.includes('nacken')) less(['dnf', 'chintuck', 'ytraise', 'superman']);
  for (const id of Object.keys(adj)) if (!adj[id]) delete adj[id];
  const n = kt && has(kt.push) ? (kt.push ? `${kt.push} ${kt.push === 1 ? 'sauberer Liegestütz' : 'saubere Liegestütze'} am Boden` : kt.table != null ? `${kt.table} saubere Liegestütze am Tisch` : 'Noch kein Liegestütz am Boden') : { 1: 'Noch kein Liegestütz am Boden', 3: '1–4 Liegestütze am Stück', 5: '5–9 Liegestütze am Stück', 6: '10–19 Liegestütze am Stück', 8: '20 und mehr Liegestütze am Stück' }[q.push];
  if (n) why.push(`${n}: Du übst zum Start ${PUSH_AT[push]}, Ziel ${PUSH_LEVELS[push].lo}–${PUSH_LEVELS[push].hi} pro Satz.`);
  if (pain.includes('nacken')) why.push('Wegen Nacken oder Schultern beginnen Liegestütze und Nackenübungen etwas leichter.');
  if (plankMax) why.push(`Unterarmstütz ${kt && has(kt.plank) ? fmtSec(kt.plank) : askLabel('plank', q.plank).replace(/^Ü/, 'ü').replace(/^U/, 'u')} als Maximum: Im Training sind es zum Start ${coreText('plank', adj.plank || 0, ph, f)} pro Runde.`);
  if (pain.includes('ruecken')) why.push('Wegen des Rückens starten die Rumpfübungen etwas leichter.');
  return { push, adj, why };
}
// Testergebnisse der letzten Tage (für Einstufung und Vergleich)
function freshTests(days = 21) {
  const lim = Date.now() - days * 864e5, last = k => [...S.tests].reverse().find(t => t.kind === k && +new Date(t.at) > lim) || null;
  return { kraft: last('kraft'), run: last('run') };
}
const TEST_VAL = { push: 'Liegestütze', plank: 'Unterarmstütz', side: 'Seitstütz', neck: 'Nacken-Halten' };
function testSummary(t) {
  if (t.kind === 'run') return `${fmtDur(t.contSec)} Minuten am Stück${t.distM >= 200 ? `, ${fmtKm(t.distM)} km` : ''}`;
  const p = [];
  if (t.push != null) p.push(t.push === 0 && t.table != null ? `${t.table} Liegestütze am Tisch` : `${t.push} Liegestütze`);
  ['plank', 'side', 'neck'].forEach(k => { if (t[k] != null) p.push(`${TEST_VAL[k]} ${fmtSec(t[k])}`); });
  return nb(p.join(', ')) || 'keine Werte';
}
// Lauf-Test: Aufwärmen, dann locker laufen, bis Gehen nötig wird (höchstens 30 Minuten), dann Auslaufen
const RUN_TEST = [{ k: 'walk', s: 300, label: 'Aufwärmen: zügig gehen' }, { k: 'run', s: 1800, label: 'Locker laufen' }, { k: 'walk', s: 300, label: 'Auslaufen: gehen' }];
const RUN_TEST_SAY = ['Los geht’s. Aufwärmen: fünf Minuten zügig gehen.', 'Jetzt locker laufen, so lange es gut geht. Du solltest noch in ganzen Sätzen sprechen können. Wenn du gehen musst, tippe auf „Ich muss gehen“.', 'Stark. Jetzt fünf Minuten gehen zum Auslaufen.'];
function runTestResult(st) {
  const t = st.activeMs / 1000, [a, r] = st.segs, contSec = Math.round(clamp(t - a.s, 0, r.s));
  const d = Math.max(0, (st.d2 != null ? st.d2 : st.dist) - (st.d1 || 0));
  return { contSec, distM: Math.round(d) };
}
function buildKraftTest() {
  const w = id => ({ t: 'ex', id, block: 'Aufwärmen', ...(EX[id].time ? { sec: EX[id].time[0] } : { reps: EX[id].reps[0] }) });
  const T = (n, o) => ({ t: 'ex', block: `Test ${n} von 4`, ...o }), R = (sec, label) => ({ t: 'rest', sec, label });
  return [w('katzekuh'), { t: 'rest', sec: 5, short: true }, w('schulterkreisen'), { t: 'rest', sec: 5, short: true }, w('wallpush'), R(20, 'Gleich: Test 1 von 4'),
    T(1, { id: 'push', test: 'reps', key: 'push', hint: 'Zähle nur saubere Liegestütze. Stopp, sobald die Hüfte absinkt oder du pausieren musst.' }), R(90, 'Durchatmen'),
    T(2, { id: 'plank', test: 'time', key: 'plank', max: 120, lead: 5, hint: 'Stopp, sobald der Rücken durchhängt.' }), R(60, 'Durchatmen'),
    T(3, { id: 'seitstuetz', test: 'time', key: 'side', max: 90, lead: 5, hint: 'Nimm deine schwächere Seite. Stopp, sobald die Hüfte absinkt.' }), R(60, 'Durchatmen'),
    T(4, { id: 'dnf', test: 'time', key: 'neck', max: 60, lead: 5, hint: 'Stopp, sobald das Kinn nach vorn rutscht oder der Kopf zittert.' })];
}
// Aktuelle Einstufung aus Antworten, Tests und eigener Wahl zusammensetzen
function obResult(again) {
  const T = freshTests(again ? 14 : 90), q = OB.q, M = OB.manual;
  let r = classifyRun(q, T.run);
  if (again && !OB.asked && !T.run) { // ohne neue Angaben bleibt der Lauf-Teil, wie er ist
    const ws = schedule(), ci = clamp(curWeekIdx(ws), 0, ws.length - 1);
    r = { step: null, level: S.plan.level, idx: S.plan.weekSeq[ci], why: ['Laufen: Dein Plan läuft weiter wie bisher.'], same: true };
  }
  if (M) r = { step: null, level: M.level, idx: M.idx, why: [dot(`Laufen: von dir gewählt. Erster Lauf: ${firstRun(M.level, M.idx)}`)] };
  let k = classifyKraft(q, T.kraft, r.level, r.idx);
  if (again && !OB.asked && !T.kraft) k = { push: pushLevelOf(), adj: { ...S.adj }, why: ['Kraft: Deine aktuellen Werte bleiben.'], same: true };
  const source = T.run && T.kraft ? 'nach Testtraining' : T.run ? 'nach Lauf-Test' : T.kraft ? 'nach Kraft-Test' : 'nach deinen Angaben';
  return { level: r.level, idx: r.idx, weeks: LEVELS[r.level].weeks.length - r.idx, push: k.push, adj: k.adj, why: [...r.why, ...k.why], source: M ? 'selbst gewählt' : source, med: q.med === 1, tests: T, sameRun: !!r.same, sameKraft: !!k.same };
}
const assessRecord = R => ({ at: new Date().toISOString(), source: R.source, level: R.level, idx: R.idx, push: R.push, plank: R.adj.plank || 0, q: JSON.parse(JSON.stringify(OB.q)) });

/* ------------------------------------------------------------------ */
/* Der Plan passt sich an                                              */
/* ------------------------------------------------------------------ */
// Rumpfübungen: persönliche Stufe von -8 bis 8; ab 3 die schwere, ab -2 die leichte Variante
const ADJ_MIN = -8, ADJ_MAX = 8, LOAD = { easier: 0.65, normal: 1, harder: 1.6 }; // grobe Belastung der Varianten
function variantOf(id, adj) {
  const e = EX[id];
  if (adj >= 3 && e.harder) return { mode: 'harder', eff: adj - 3 };
  if (adj <= -2 && e.easier) return { mode: 'easier', eff: adj + 2 };
  return { mode: '', eff: adj };
}
// Zielwert einer Übung ohne persönliche Anpassung
function exBase(id, ph, f) {
  const e = EX[id];
  return e.time ? Math.max(10, Math.round(e.time[ph] * f / 5) * 5) : Math.max(3, Math.round(e.reps[ph] * (e.hold ? 1 + (f - 1) / 2 : f)));
}
function coreTarget(id, adj, ph, f) {
  const V = variantOf(id, adj), b = exBase(id, ph, f);
  return EX[id].time ? { sec: clamp(b + V.eff * 5, 10, 120), mode: V.mode } : { reps: clamp(b + V.eff * Math.max(1, Math.round(b * 0.15)), 3, 30), mode: V.mode };
}
const coreText = (id, adj, ph, f) => { const t = coreTarget(id, adj, ph, f); return t.sec ? `${t.sec} Sek.` : `${t.reps} Wdh.`; };
function coreLine(id, old, nw, ph, f) {
  const a = coreTarget(id, old, ph, f), b = coreTarget(id, nw, ph, f), n = EX[id].name, tx = coreText(id, nw, ph, f);
  if (a.mode !== b.mode) return `${n}: ${b.mode === 'harder' ? 'jetzt die schwere Variante' : b.mode === 'easier' ? 'jetzt die leichte Variante' : 'wieder die normale Variante'}, ${tx}`;
  return `${n}: ${b.sec || b.reps} statt ${coreText(id, old, ph, f)}`;
}
// d = -1 leichter, 1 schwerer; überspringt Stufen, die am Ziel nichts ändern
function stepAdj(id, old, d, ph, f) {
  const same = (x, y) => { const a = coreTarget(id, x, ph, f), b = coreTarget(id, y, ph, f); return a.mode === b.mode && a.sec === b.sec && a.reps === b.reps; };
  let nw = old + d;
  while (nw > ADJ_MIN && nw < ADJ_MAX && same(old, nw)) nw += d;
  nw = clamp(nw, ADJ_MIN, ADJ_MAX);
  return same(old, nw) ? old : nw;
}

// Anpassungen werden mit Grund festgehalten; die letzte lässt sich zurücknehmen
const snapState = () => JSON.parse(JSON.stringify({ planId: S.plan.id, weekSeq: S.plan.weekSeq, tweaks: S.plan.tweaks || {}, adj: S.adj, push: S.profile.pushLevel == null ? null : S.profile.pushLevel,
  meta: { runHard: S.meta.runHard, runEasy: S.meta.runEasy, lastSkip: S.meta.lastSkip || 0, levelDown: S.meta.levelDown || null, pushMiss: S.meta.pushMiss, pushUps: S.meta.pushUps } }));
function recordChange(kind, why, lines, snap, log) {
  S.changes.forEach(x => { delete x.snap; });
  S.changes.push({ id: uid(), at: new Date().toISOString(), kind, why, lines, snap, log });
  S.changes = S.changes.slice(-30);
  return S.changes[S.changes.length - 1];
}
const touchPlan = () => { S.plan.rev = (S.plan.rev || 0) + 1; };
const manualPlanChange = () => { touchPlan(); S.changes.forEach(x => { delete x.snap; }); };
const canUndo = () => { const c = S.changes[S.changes.length - 1]; return !!(c && c.snap && S.plan && c.snap.planId === S.plan.id); };
function undoChange() {
  if (!canUndo()) return false;
  const n = S.changes.pop().snap;
  S.plan.weekSeq = n.weekSeq; S.plan.tweaks = n.tweaks; S.adj = n.adj;
  if (n.push != null) S.profile.pushLevel = n.push;
  Object.assign(S.meta, n.meta); touchPlan(); save();
  return true;
}

/* Läufe */
function runLoad(code) {
  const segs = parseRun(code).filter(s => s.k !== 'walk');
  return { sum: segs.reduce((a, s) => a + s.s, 0), max: Math.max(0, ...segs.map(s => s.s)) };
}
const heavier = (a, b) => { const A = runLoad(a), B = runLoad(b); return A.max > B.max || (A.max === B.max && A.sum > B.sum); };
const stepNum = (v, f) => { const x = Math.round(v * f); return Math.max(1, x === v ? x + (f < 1 ? -1 : 1) : x); };
// kürzt (f < 1) oder verlängert (f > 1) einen Lauf: ab 4 Wiederholungen deren Zahl, sonst die Laufzeit
function scaleRun(code, f) {
  const parts = code.split('|').map(p => p.trim()), i = parts.findIndex(p => /^\d+x\(/.test(p)), m = i >= 0 ? /^(\d+)x\((.+)\)$/.exec(parts[i]) : null;
  const inner = m ? m[2].split(',') : [], len = m ? parseFloat(inner[0].slice(1)) : 0;
  if (m && len >= 1) {
    if (+m[1] >= 4) parts[i] = `${stepNum(+m[1], f)}x(${m[2]})`;
    else { inner[0] = inner[0][0] + stepNum(len, f); parts[i] = `${m[1]}x(${inner.join(',')})`; }
    return parts.join('|');
  }
  return parts.map(p => (/^[rj][\d.]+$/.test(p) ? p[0] + stepNum(parseFloat(p.slice(1)), f) : p)).join('|');
}
function scaledName(name, code) {
  if (!name) return null; // ergibt sich aus dem Ablauf
  const j = /^(Lockerer|Langer) Lauf/.exec(name), m = /(\d+)x\(f([\d.]+)/.exec(code);
  if (j) return `${j[1]} Lauf ${Math.round(runLoad(code).sum / 60)} Min.`;
  return /^Fahrtspiel/.test(name) && m ? `Fahrtspiel ${m[1]} × ${m[2]} Min. zügig` : name;
}
const nameOf = (code, name) => nb(name || runName(code));
// hard = zu schwer, tough = nur mit Extra-Pausen, easy = zu leicht
function judgeRun(l) {
  const r = l.result || 'all';
  if (l.feel === 1) return 'hard';
  if (r !== 'all') return l.feel === 2 ? 'hard' : r === 'no' && l.feel >= 4 ? 'ok' : 'tough';
  return l.feel === 5 && !hrHigh(l) ? 'easy' : 'ok'; // hoher Puls: nicht schwerer, auch wenn es sich leicht anfühlte
}
const isGoalRun = it => { const ws = schedule(), wk = ws[it.w], runs = wk.items.filter(i => i.kind === 'run'); return wk.final && it.w === ws.length - 1 && runs[runs.length - 1].id === it.id; };
// Programm darunter; Entlastungswochen zählen nur beim Einstieg, dort sind die Läufe eine normale Zwischenstufe
const prevProgram = (level, ti) => { for (let j = ti - 1; j >= 0; j--) if (level === 'einstieg' || !LEVELS[level].weeks[j].deload) return j; return null; };
const programsFrom = ti => LEVELS[S.plan.level].weeks.map((_, i) => i).filter(i => i >= ti);
const planEnd = () => { const ws = schedule(); return ws[ws.length - 1].end; };
function clearTweaks(afterWeek) { for (const id of Object.keys(S.plan.tweaks || {})) if (+id.split(':')[1] > afterWeek && !S.items[id]) delete S.plan.tweaks[id]; }
const dot = s => (/[.!?]$/.test(s) ? s : s + '.');
// „Intervalle 6 × 1 Min. statt 8 × 1 Min.“: gleiche Wörter am Anfang nicht wiederholen
function insteadOf(neu, alt) {
  const a = neu.split(' '), b = alt.split(' ');
  while (b.length > 1 && a[0] === b[0]) { a.shift(); b.shift(); }
  return `${neu} statt ${b.join(' ')}`;
}
function setTweak(it, code, why) {
  const name = scaledName(it.name, code), old = nameOf(it.code, it.name);
  if (code === it.code) return '';
  (S.plan.tweaks || (S.plan.tweaks = {}))[it.id] = { code, name, why }; touchPlan();
  return `${sameDay(it.date, day0()) ? 'Heute' : fmtDate(it.date)}: ${insteadOf(nameOf(code, name), old)}`;
}
const LONGER = 'Etwas länger, weil dir der letzte Lauf zu leicht war.';
function adaptRun(log) {
  const it = log.planItem ? findItem(log.planItem) : null;
  if (!S.profile.adapt || !it || it.kind !== 'run' || !log.code) return null;
  const P = S.plan, M = S.meta, goal = isGoalRun(it), missed = (log.result || 'all') !== 'all';
  let v = judgeRun(log);
  if (goal && missed && v === 'ok') v = 'tough';
  if (v === 'ok') { M.runHard = 0; M.runEasy = 0; return log.feel === 5 && !missed ? { notes: ['Dein Puls war dabei hoch. Der nächste Lauf wird deshalb nicht schwerer.'] } : null; }
  const snap = snapState(), weeks = schedule(), wk = weeks[it.w], at = Math.max(it.w, curWeekIdx(weeks)), lines = [], fort = P.level === 'fort';
  const open = () => schedule().flatMap(w => w.items).filter(i => i.kind === 'run' && i.n > it.n && !itemStatus(i) && i.date >= day0());
  const add = l => { if (l) lines.push(dot(l)); };
  let why = '';
  if (v === 'easy') {
    M.runHard = 0;
    if (goal) return null;
    if (wk.deload && P.level !== 'einstieg') return { notes: ['Entlastungswoche: Die darf sich leicht anfühlen. Dein Plan bleibt, wie er ist.'] };
    M.runEasy = (M.runEasy || 0) + 1;
    const k = weeks.findIndex(w => w.w > at && !w.deload && !w.final), nx = open()[0];
    if (M.runEasy >= 2 && k > 0 && Date.now() - (M.lastSkip || 0) > 6 * 864e5) {
      const gone = nameOf(weeks[k].items.find(i => i.kind === 'run').code, weeks[k].items.find(i => i.kind === 'run').name);
      clearTweaks(at); P.weekSeq.splice(k, 1); touchPlan(); M.runEasy = 0; M.lastSkip = Date.now();
      why = 'Zwei Läufe hintereinander waren dir zu leicht.';
      add(`Du überspringst eine Woche (${gone}).`); add(`Dein Plan endet jetzt eine Woche früher, am ${fmtDay(planEnd())}`);
    } else if (nx && !isGoalRun(nx) && !(weeks[nx.w].deload && P.level !== 'einstieg')) {
      why = 'Der Lauf war dir zu leicht.';
      add(setTweak(nx, scaleRun(nx.code, 1.15), LONGER));
    }
  } else {
    M.runEasy = 0; M.runHard = (M.runHard || 0) + (v === 'hard' ? 1 : 0.5);
    const ease = i => setTweak(i, scaleRun(!fort && heavier(i.code, log.code) ? log.code : i.code, 0.8), 'Kürzer als geplant, weil der letzte Lauf zu schwer war.');
    const last = it.w === weeks.length - 1;
    if (last && (goal || v === 'hard')) { // Zielwoche: neuer Anlauf statt Ende
      why = goal ? 'Das Ziel hat diesmal noch nicht ganz geklappt.' : 'Der Lauf war zu schwer.';
      P.weekSeq.push(P.weekSeq[it.w]); touchPlan(); M.runHard = 0;
      open().filter(i => i.w === it.w && !isGoalRun(i)).forEach(i => add(ease(i)));
      add('Nächste Woche wiederholst du die Zielwoche und bekommst einen neuen Anlauf.');
    } else if (M.runHard >= 2) {
      const ti = P.weekSeq[it.w], again = it.w > 0 && P.weekSeq[it.w - 1] === ti, low = prevProgram(P.level, ti), back = (again || it.w < 2) && low != null;
      why = 'Mehrere Läufe hintereinander waren zu schwer.';
      if ((again || it.w < 2) && low == null && P.level !== 'einstieg') M.levelDown = P.id; // Vorschlag: eine Stufe tiefer
      const now = open().filter(i => i.w === at); now.forEach(i => add(ease(i)));
      // ab nächster Woche: dasselbe Programm oder eins darunter, dann wieder Woche für Woche aufwärts
      clearTweaks(at); P.weekSeq = [...P.weekSeq.slice(0, at + 1), ...programsFrom(back ? low : ti)]; touchPlan(); M.runHard = 0;
      const nw = schedule()[at + 1].items.find(i => i.kind === 'run'), nn = nameOf(nw.code, nw.name);
      add(back ? `Nächste Woche geht es einen Schritt zurück: ${dot(nn)} Danach baut sich der Plan wieder auf.` : `Nächste Woche wiederholst du das Programm dieser Woche: ${nn}`);
      if (!now.length && !heavier(log.code, nw.code)) add(ease(nw));
      add(`Dein Plan endet dadurch am ${fmtDay(planEnd())}`);
    } else {
      const nx = open()[0];
      if (v === 'hard' && nx) { why = 'Der Lauf war zu schwer.'; add(ease(nx)); }
      else if (nx && !fort && heavier(nx.code, log.code)) { why = 'Diesmal brauchtest du Extra-Pausen.'; add(setTweak(nx, log.code, 'Derselbe Lauf noch einmal, weil du zuletzt Extra-Pausen gebraucht hast.')); }
      else return { notes: ['Extra-Pausen sind in Ordnung. Der nächste Lauf wird nicht schwerer.'] };
    }
  }
  return lines.length ? { why, plan: lines, change: recordChange('run', why, lines, snap, log.id) } : null;
}

/* Kraft */
const isCoreBlock = s => s.t === 'ex' && /^(Runde|Übungen)/.test(s.block || '') && !EX[s.id].fixed;
const coreIds = steps => [...new Set(steps.filter(isCoreBlock).map(s => s.id))];
// Übungen, die in dieser Einheit überwiegend abgebrochen wurden
function failedIds(st) {
  const n = {};
  st.steps.forEach((s, i) => { const r = st.res[i]; if (r && isCoreBlock(s)) { const x = n[s.id] || (n[s.id] = [0, 0]); x[r.ok ? 0 : 1]++; } });
  return Object.keys(n).filter(id => n[id][1] > n[id][0]);
}
function adaptKraft(log, { ids, marks = {}, failed = [], phase = 0, deload = false }) {
  const snap = snapState(), out = { head: '', notes: [], plan: [], why: '', change: null }, rec = [];
  const pl0 = pushLevelOf(), up = log.sets ? evalUpper(log.sets) : null;
  if (up) { out.head = up.head; out.notes = up.lines; if (pushLevelOf() !== pl0) rec.push(up.lines[0]); }
  if (S.profile.adapt && ids.length) {
    const L = LEVELS[S.plan.level], f = L.factor * (deload ? 0.85 : 1), all = log.feel === 1 ? -1 : log.feel === 5 && !deload ? 1 : 0;
    let byAll = false, byMark = false;
    for (const id of ids) {
      const m = marks[id] || 0, d = m > 0 && deload ? 0 : m || all; // eigene Angabe geht vor
      if (!d) continue;
      const old = S.adj[id] || 0, nw = stepAdj(id, old, d, phase, f);
      if (nw === old) continue;
      if (nw) S.adj[id] = nw; else delete S.adj[id];
      if (!m) byAll = true; else if (!(m < 0 && failed.includes(id))) byMark = true;
      out.plan.push(coreLine(id, old, nw, phase, f));
    }
    if (deload && (log.feel === 5 || Object.values(marks).some(x => x > 0))) out.notes.push('Entlastungswoche: Die darf sich leicht anfühlen, schwerer wird es danach wieder.');
    if (out.plan.length) out.why = byAll ? (all < 0 ? 'Die Einheit war zu schwer.' : 'Die Einheit war dir zu leicht.') : byMark ? 'Nach deiner Rückmeldung zu einzelnen Übungen.' : 'Das hat diesmal nicht ganz geklappt.';
    rec.push(...out.plan);
  }
  if (rec.length) out.change = recordChange('kraft', out.why || 'Liegestütze', rec, snap);
  return out.head || out.notes.length || out.change ? out : null;
}
// Tage seit der letzten Einheit (egal welcher Art)
function pauseDays() {
  if (!S.logs.length) return 0;
  return Math.round((day0() - day0(new Date(Math.max(...S.logs.map(l => +new Date(l.date)))))) / 864e5);
}
// Nach längerer Pause: ein bis zwei Programme tiefer wieder einsteigen
function resumeTarget(gap) {
  const ws = schedule(), ran = ws.flatMap(w => w.items).filter(i => i.kind === 'run' && itemStatus(i) === 'done').pop();
  if (!ran) return S.plan.weekSeq[0]; // noch nie gelaufen: ganz vorn beginnen
  let t = S.plan.weekSeq[ran.w];
  for (let i = 0; i < (gap >= 21 ? 2 : 1); i++) { const p = prevProgram(S.plan.level, t); if (p != null) t = p; }
  return t;
}

/* ------------------------------------------------------------------ */
/* Statistik & Abzeichen                                               */
/* ------------------------------------------------------------------ */
function stats() {
  const logs = S.logs, runs = logs.filter(l => l.type === 'run');
  const withKm = runs.filter(l => (l.distanceM || 0) >= 1000 && l.durationSec);
  const s = {
    sessions: logs.length, runs: runs.length,
    kraft: logs.filter(l => l.type === 'kraft').length, neck: logs.filter(l => l.type === 'nacken').length,
    km: runs.reduce((a, l) => a + (l.distanceM || 0), 0) / 1000, up: runs.reduce((a, l) => a + (l.up || 0), 0),
    time: logs.reduce((a, l) => a + (l.durationSec || 0), 0),
    longestRunM: Math.max(0, ...runs.map(l => l.distanceM || 0)),
    bestPace: withKm.length ? Math.min(...withKm.map(l => l.durationSec / (l.distanceM / 1000))) : NaN,
    maxCont: Math.max(0, ...runs.map(l => l.maxContSec || 0)),
    alt: logs.filter(l => l.type === 'alt').length,
    pushLevel: pushLevelOf(), pushUps: S.meta.pushUps || 0,
    pushFloorMax: Math.max(0, ...logs.flatMap(l => (l.sets || []).filter(x => x.id === 'push' && x.lvl >= 5).map(x => x.reps))),
    early: logs.some(l => !l.manual && new Date(l.date).getHours() < 7),
    late: logs.some(l => !l.manual && new Date(l.date).getHours() >= 21),
  };
  const st = streakInfo(); s.streak = st.cur; s.bestStreak = st.best;
  const items = schedule().flatMap(w => w.items);
  s.planTotal = items.length; s.planDone = items.filter(i => isDone(itemStatus(i))).length;
  const runItems = items.filter(i => i.kind === 'run');
  const lastRun = runItems[runItems.length - 1];
  s.planComplete = !!lastRun && itemStatus(lastRun) === 'done' && (logFor(lastRun) || {}).result !== 'no';
  s.tests = S.tests.length; s.testBetter = testBetter();
  return s;
}
// Ist irgendein Testwert besser als beim ersten Mal?
function testBetter() {
  const up = (kind, key) => { const v = S.tests.filter(t => t.kind === kind && t[key] != null).map(t => t[key]); return v.length > 1 && Math.max(...v.slice(1)) > v[0]; };
  return up('run', 'contSec') || ['push', 'plank', 'side', 'neck'].some(k => up('kraft', k));
}
const BADGES = [
  { id: 'first', icon: '🌱', name: 'Erster Schritt', desc: 'Die erste Einheit ist geschafft.', ok: s => s.sessions >= 1 },
  { id: 'run1', icon: '👟', name: 'Losgelaufen', desc: 'Dein erster Lauf.', ok: s => s.runs >= 1 },
  { id: 'kraft1', icon: '💪', name: 'Starker Kern', desc: 'Deine erste Kraft-Einheit.', ok: s => s.kraft >= 1 },
  { id: 'neck1', icon: '💆', name: 'Nacken-Pause', desc: 'Die erste Nacken-Pause gemacht.', ok: s => s.neck >= 1 },
  { id: 'alt1', icon: '🔀', name: 'Vielseitig', desc: 'Zum ersten Mal eine andere Sportart eingetragen.', ok: s => s.alt >= 1 },
  { id: 'pushstep', icon: '📈', name: 'Stufe höher', desc: 'Zum ersten Mal eine Liegestütz-Stufe aufgestiegen.', ok: s => s.pushUps >= 1 },
  { id: 'test1', icon: '🔎', name: 'Standortbestimmung', desc: 'Den ersten Kraft- oder Lauf-Test gemacht.', ok: s => s.tests >= 1 },
  { id: 'week1', icon: '🎯', name: 'Wochenziel', desc: 'Zum ersten Mal das Wochenziel erreicht.', ok: s => s.bestStreak >= 1 },
  { id: 'cont10', icon: '⏱️', name: '10 Min. am Stück', desc: '10 Minuten ohne Gehpause gelaufen.', ok: s => s.maxCont >= 600 },
  { id: 'km5', icon: '🛣️', name: '5 Kilometer', desc: 'Insgesamt 5 km gelaufen.', ok: s => s.km >= 5 },
  { id: 's10', icon: '🔟', name: '10 Einheiten', desc: '10 Trainingseinheiten absolviert.', ok: s => s.sessions >= 10 },
  { id: 'streak3', icon: '🔥', name: '3 Wochen am Ball', desc: '3 Wochen in Folge das Wochenziel erreicht.', ok: s => s.bestStreak >= 3 },
  { id: 'cont20', icon: '⏱️', name: '20 Min. am Stück', desc: '20 Minuten ohne Gehpause gelaufen.', ok: s => s.maxCont >= 1200 },
  { id: 'km25', icon: '🗺️', name: '25 Kilometer', desc: 'Insgesamt 25 km gelaufen.', ok: s => s.km >= 25 },
  { id: 'alt10', icon: '🎽', name: 'Allrounder', desc: '10 Einheiten mit anderen Sportarten.', ok: s => s.alt >= 10 },
  { id: 'neck10', icon: '🦒', name: 'Nacken-Profi', desc: '10 Nacken-Pausen gemacht.', ok: s => s.neck >= 10 },
  { id: 'half', icon: '⛰️', name: 'Halbzeit', desc: 'Die Hälfte deines Plans ist geschafft.', ok: s => s.planTotal > 0 && s.planDone >= s.planTotal / 2 },
  { id: 'pushfloor', icon: '🙌', name: 'Am Boden', desc: 'Den ersten sauberen Liegestütz am Boden geschafft.', ok: s => s.pushFloorMax >= 1 },
  { id: 'better', icon: '📏', name: 'Messbar besser', desc: 'In einem Test mehr geschafft als beim ersten Mal.', ok: s => s.testBetter },
  { id: 'push10', icon: '🦾', name: '10 am Stück', desc: '10 saubere Liegestütze am Boden in einem Satz.', ok: s => s.pushFloorMax >= 10 },
  { id: 'cont30', icon: '🏅', name: '30 Min. am Stück', desc: '30 Minuten ohne Gehpause gelaufen.', ok: s => s.maxCont >= 1800 },
  { id: 's25', icon: '⭐', name: '25 Einheiten', desc: '25 Trainingseinheiten absolviert.', ok: s => s.sessions >= 25 },
  { id: 'streak6', icon: '🚀', name: '6 Wochen am Ball', desc: '6 Wochen in Folge das Wochenziel erreicht.', ok: s => s.bestStreak >= 6 },
  { id: 'km50', icon: '🌍', name: '50 Kilometer', desc: 'Insgesamt 50 km gelaufen.', ok: s => s.km >= 50 },
  { id: 'goal', icon: '🏆', name: 'Ziel erreicht', desc: 'Den letzten Lauf deines Plans geschafft.', ok: s => s.planComplete },
  { id: 'cont45', icon: '🎖️', name: '45 Min. am Stück', desc: '45 Minuten ohne Gehpause gelaufen.', ok: s => s.maxCont >= 2700 },
  { id: 'cont60', icon: '👑', name: '60 Min. am Stück', desc: 'Eine ganze Stunde gelaufen.', ok: s => s.maxCont >= 3600 },
  { id: 's50', icon: '🌟', name: '50 Einheiten', desc: '50 Trainingseinheiten absolviert.', ok: s => s.sessions >= 50 },
  { id: 'km100', icon: '💯', name: '100 Kilometer', desc: 'Insgesamt 100 km gelaufen.', ok: s => s.km >= 100 },
  { id: 'early', icon: '🌅', name: 'Früher Vogel', desc: 'Vor 7 Uhr trainiert.', ok: s => s.early },
  { id: 'late', icon: '🌙', name: 'Nachteule', desc: 'Nach 21 Uhr trainiert.', ok: s => s.late },
];
function checkBadges() {
  const s = stats(), fresh = [];
  for (const b of BADGES) if (!S.badges[b.id] && b.ok(s)) { S.badges[b.id] = new Date().toISOString(); fresh.push(b); }
  if (fresh.length) save();
  return fresh;
}
// Liegestütz-Stufe anpassen und Hinweise fürs Rudern
function evalUpper(sets) {
  const out = { head: '', lines: [] }, ps = sets.filter(x => x.id === 'push'), rs = sets.filter(x => x.id === 'row');
  if (ps.length && ps[0].lvl === pushLevelOf()) {
    const l = ps[0].lvl, P = PUSH_LEVELS[l];
    if (ps.every(x => x.reps >= P.hi) && l < PUSH_LEVELS.length - 1) {
      const n = PUSH_LEVELS[l + 1];
      S.profile.pushLevel = l + 1; S.meta.pushMiss = 0; S.meta.pushUps = (S.meta.pushUps || 0) + 1;
      out.head = 'Neue Liegestütz-Stufe!';
      out.lines.push(`Alle Sätze im Ziel. Ab jetzt: ${n.name}, ${n.lo}–${n.hi} Wiederholungen (Stufe ${l + 2} von ${PUSH_LEVELS.length}).`);
    } else if (ps.every(x => x.reps >= P.hi)) {
      S.meta.pushMiss = 0;
      out.lines.push('Oberste Liegestütz-Stufe sauber geschafft. Halte das Niveau oder senke noch langsamer ab.');
    } else if (ps.reduce((a, x) => a + x.reps, 0) / ps.length < P.lo) {
      S.meta.pushMiss = (S.meta.pushMiss || 0) + 1;
      if (S.meta.pushMiss >= 2 && l > 0) { S.profile.pushLevel = l - 1; S.meta.pushMiss = 0; out.lines.push(`Liegestütze: eine Stufe leichter (${PUSH_LEVELS[l - 1].name}) – so baust du sauber Kraft auf.`); }
      else out.lines.push(`Liegestütze: Das Ziel von ${P.lo}–${P.hi} hat diesmal nicht ganz gereicht – nächstes Mal gleiche Stufe.`);
    } else S.meta.pushMiss = 0;
  }
  if (rs.length && rs.every(x => x.reps >= 12)) out.lines.push('Rudern: überall 12 Wiederholungen – pack nächstes Mal 1–2 kg mehr in den Rucksack.');
  return out.head || out.lines.length ? out : null;
}
function weeklyData(n = 10) {
  const m0 = mondayOf(new Date()), W = [];
  for (let i = n - 1; i >= 0; i--) { const start = addDays(m0, -7 * i); W.push({ start, end: addDays(start, 7), kw: isoWeek(start), run: 0, kraft: 0, nacken: 0, alt: 0, km: 0 }); }
  for (const l of S.logs) {
    const d = new Date(l.date), w = W.find(x => d >= x.start && d < x.end);
    if (!w) continue;
    const m = (l.durationSec || 0) / 60;
    if (l.type === 'run') { w.run += m; w.km += (l.distanceM || 0) / 1000; }
    else if (l.type === 'nacken') w.nacken += m;
    else if (l.type === 'alt') w.alt += m;
    else w.kraft += m;
  }
  return W;
}

/* ------------------------------------------------------------------ */
/* Ton, Sprache, Display wach halten                                   */
/* ------------------------------------------------------------------ */
const Voice = {
  v: null, ok: 'speechSynthesis' in window,
  init() {
    if (!this.ok) return;
    const pick = () => {
      const vs = window.speechSynthesis.getVoices() || [];
      const de = vs.filter(x => /^de([-_]|$)/i.test(x.lang || ''));
      this.v = de.find(x => /premium|enhanced|erweitert/i.test(x.name)) || de.find(x => /de[-_]DE/i.test(x.lang)) || de[0] || null;
    };
    pick();
    try { window.speechSynthesis.addEventListener('voiceschanged', pick); } catch (e) { window.speechSynthesis.onvoiceschanged = pick; }
  },
  unlock() { if (!this.ok) return; try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); } catch (e) { /* egal */ } },
  say(text, queue = false) {
    if (!this.ok || !S || !S.profile || !S.profile.voice) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'de-DE'; if (this.v) u.voice = this.v; u.rate = 1.02;
      const ss = window.speechSynthesis;
      if (!queue && (ss.speaking || ss.pending)) { ss.cancel(); setTimeout(() => ss.speak(u), 80); } else ss.speak(u);
    } catch (e) { /* Sprache nicht verfügbar */ }
  },
};
const Sound = {
  ctx: null,
  unlock() {
    try {
      if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ctx = new AC(); }
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const b = this.ctx.createBuffer(1, 1, 22050), s = this.ctx.createBufferSource();
        s.buffer = b; s.connect(this.ctx.destination); s.start(0);
      }
    } catch (e) { /* kein Audio */ }
    Voice.unlock();
  },
  beep(f = 880, d = 0.15, v = 0.25, delay = 0) {
    if (!S || !S.profile || !S.profile.beeps || !this.ctx) return;
    try {
      const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.03);
    } catch (e) { /* egal */ }
  },
  signal(kind) { if (kind === 'run' || kind === 'fast') { this.beep(880, 0.14); this.beep(1175, 0.2, 0.25, 0.18); } else this.beep(587, 0.22); },
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => this.beep(f, 0.18, 0.25, i * 0.15)); },
};
const Wake = {
  lock: null, want: false,
  async on() {
    this.want = true;
    if (this.lock || !('wakeLock' in navigator)) return;
    try { this.lock = await navigator.wakeLock.request('screen'); this.lock.addEventListener('release', () => { this.lock = null; }); } catch (e) { this.lock = null; }
  },
  off() { this.want = false; try { if (this.lock) this.lock.release(); } catch (e) { /* egal */ } this.lock = null; },
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Wake.want) Wake.on(); });

/* ------------------------------------------------------------------ */
/* UI-Grundlagen                                                       */
/* ------------------------------------------------------------------ */
const ic = p => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const IC = {
  today: ic('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>'),
  plan: ic('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  stats: ic('<path d="M5 20v-8M12 20V5M19 20v-5"/>'),
  more: ic('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'),
  run: ic('<circle cx="15" cy="4.5" r="2"/><path d="M13.8 8.2 12 13M13.8 8.2l-3.6 1.1L8.3 12M13.8 8.2l2.8 2.3 2.6-.6M12 13l3 3.2-1 4.6M12 13l-3 3.4H5.8"/>'),
  kraft: ic('<path d="M6.5 7.5v9M3.5 10v4M17.5 7.5v9M20.5 10v4M6.5 12h11"/>'),
  neck: ic('<circle cx="12" cy="6.5" r="3.5"/><path d="M12 10v3.2M6 21c0-3.6 2.7-6.5 6-6.5s6 2.9 6 6.5"/>'),
  back: ic('<path d="M15 18l-6-6 6-6"/>'),
  next: ic('<path d="M9 18l6-6-6-6"/>'),
  check: ic('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  close: ic('<path d="M6 6l12 12M18 6 6 18"/>'),
  play: ic('<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>'),
  pause: ic('<path d="M8.5 5.5v13M15.5 5.5v13"/>'),
  stop: ic('<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/>'),
  skip: ic('<path d="M6 5.5l9 6.5-9 6.5zM18 5.5v13"/>'),
  prev: ic('<path d="M18 5.5 9 12l9 6.5zM6 5.5v13"/>'),
  lock: ic('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
  share: ic('<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5V20h14v-7.5"/>'),
  cal: ic('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8.5 14.5h3"/>'),
  flame: ic('<path d="M12 21c-3.9 0-6.5-2.6-6.5-6.2 0-3.4 2.4-5.4 3.6-7.9.4 1.8 1.4 2.9 2.4 3.4C11.6 7 13 4.4 15.5 3c-.4 3 .8 4.9 2 6.6 1 1.4 1 2.9 1 4.2 0 4.2-2.6 7.2-6.5 7.2z"/>'),
  info: ic('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.2"/>'),
  sound: ic('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9a4.2 4.2 0 0 1 0 6M18.6 6.5a8 8 0 0 1 0 11"/>'),
  edit: ic('<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>'),
  repeat: ic('<path d="M17 2.5l3 3-3 3M20 5.5H8.5A4.5 4.5 0 0 0 4 10v1M7 21.5l-3-3 3-3M4 18.5h11.5A4.5 4.5 0 0 0 20 14v-1"/>'),
  video: ic('<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3z"/>'),
  trash: ic('<path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l1 12.5h9L17.5 7M9.5 7V4.5h5V7"/>'),
  download: ic('<path d="M12 3.5V15M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>'),
  swap: ic('<path d="M5 8h14M15 4l4 4-4 4M19 16H5M9 12l-4 4 4 4"/>'),
  watch: ic('<circle cx="12" cy="12" r="5.5"/><path d="M9.3 7.2 10 3h4l.7 4.2M9.3 16.8 10 21h4l.7-4.2M12 9.6V12l1.6 1.2"/>'),
  big: ic('<path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5"/>'),
  fit: ic('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  here: ic('<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22"/>'),
  heart: ic('<path d="M12 20C7 16.4 3.8 13.3 3.8 9.4A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 8.2 1.8c0 3.9-3.2 7-8.2 10.6z"/>'),
};
function wordmark() { return '<div class="wordmark" role="img" aria-label="Läuft.">Läuft<i>.</i></div>'; }
// Ziffern mit fester Breite, damit laufende Zeiten nicht springen
const tnum = v => esc(v).replace(/\d/g, '<i class="d">$&</i>');
function setNum(id, v) { const el = document.getElementById(id); if (el && el.dataset.v !== String(v)) { el.dataset.v = String(v); el.innerHTML = tnum(v); } }

let NAV = { tab: 'today', stack: [] };
const OB0 = () => ({ step: 0, mode: '', asked: false, q: { cont: null, freq: null, sport: null, push: null, plank: null, pain: [], med: null }, manual: null, days: [0, 2, 4, 6], start: 'today', date: '', voice: true });
const OB = OB0();
const SET = { draft: null };
const MAN = { d: null };
const UIF = { feel: 3, result: 'all' };
const FULL = new Set(['runReady', 'running', 'runSummary', 'kraftReady', 'kraftPlayer', 'kraftSummary']);
const appEl = document.getElementById('app');

const current = () => NAV.stack[NAV.stack.length - 1] || { view: NAV.tab, params: {} };
function go(view, params = {}) { NAV.stack.push({ view, params }); render(); window.scrollTo(0, 0); }
function replace(view, params = {}) { NAV.stack.pop(); NAV.stack.push({ view, params }); render(); window.scrollTo(0, 0); }
function back() { NAV.stack.pop(); render(); }
function tab(name) { NAV.tab = name; NAV.stack = []; SET.draft = null; render(); window.scrollTo(0, 0); }
function home() { NAV.stack = []; NAV.tab = 'today'; render(); window.scrollTo(0, 0); }

const VIEWS = {};
function render() {
  let c = current();
  if ((c.view.startsWith('run') && !RUN.st) || (c.view.startsWith('kraft') && !KP.st)) { NAV.stack = []; c = current(); }
  // ohne Plan: Einrichtung – nur ein laufendes Testtraining darf sie überdecken
  if (!S.plan && !FULL.has(c.view)) { appEl.className = ''; appEl.innerHTML = viewOnboarding(); renderTabbar(false); return; }
  const fn = VIEWS[c.view] || VIEWS.today;
  appEl.className = FULL.has(c.view) ? 'full' : '';
  appEl.innerHTML = fn(c.params || {});
  renderTabbar(!FULL.has(c.view));
  afterRender(c);
}
function renderTabbar(show) {
  const tb = document.getElementById('tabbar');
  if (!show) { tb.hidden = true; return; }
  tb.hidden = false;
  const tabs = [['today', 'Heute', IC.today], ['plan', 'Plan', IC.plan], ['stats', 'Fortschritt', IC.stats], ['more', 'Mehr', IC.more]];
  const active = NAV.stack.length ? null : NAV.tab;
  tb.innerHTML = tabs.map(([k, l, i]) => `<button data-act="tab" data-tab="${k}" class="${(active || NAV.tab) === k ? 'on' : ''}" aria-label="${l}">${i}<span>${l}</span></button>`).join('');
}
function afterRender(c) {
  MAP.small = null;
  if (c.view === 'running') { RUN.updateUI(); MAP.start(); }
  if (c.view === 'runSummary') MAP.show(document.getElementById('route'), RUN.st.pts);
  if (c.view === 'kraftPlayer') KP.updateStepUI();
  if (c.view === 'log') { loadRoute(c.params.id); bindHr(c.params.id); }
  if (c.view === 'stats') { ACT['chart-tap']({ chart: 'min', i: 9 }); ACT['chart-tap']({ chart: 'km', i: 9 }); }
}
function topbar(title, right = '') {
  return `<header class="topbar"><button class="iconbtn" data-act="back" aria-label="Zurück">${IC.back}</button><div class="tb-title">${esc(title)}</div><div class="tb-right">${right}</div></header>`;
}

let _modal = null;
function openModal(html, onClose) {
  closeModal(true);
  const m = document.createElement('div');
  m.className = 'modal-wrap';
  m.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  m.addEventListener('click', e => { if (e.target === m) closeModal(); });
  document.body.appendChild(m);
  _modal = { el: m, onClose };
  requestAnimationFrame(() => m.classList.add('open'));
  return m;
}
function closeModal(silent) {
  if (!_modal) return;
  const { el, onClose } = _modal; _modal = null; el.remove();
  if (!silent && onClose) onClose();
}
function ask(title, text, buttons) {
  return new Promise(resolve => {
    let done = false;
    const el = openModal(`<h3>${esc(title)}</h3>${text ? `<p class="muted">${text}</p>` : ''}<div class="modal-btns">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-ask="${i}">${esc(b.label)}</button>`).join('')}</div>`, () => { if (!done) resolve(null); });
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-ask]'); if (!b) return;
      e.stopPropagation(); done = true; closeModal(true); resolve(buttons[+b.dataset.ask].value);
    });
  });
}
function toast(msg, ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, ms);
}
function confetti() {
  const colors = ['#e76624', '#338ced', '#00a888', '#fbb315', '#e24d8b'], box = document.createElement('div');
  box.className = 'confetti';
  for (let i = 0; i < 44; i++) {
    const s = document.createElement('span');
    s.style.left = Math.random() * 100 + 'vw'; s.style.background = colors[i % colors.length];
    s.style.animationDelay = Math.random() * 0.6 + 's'; s.style.animationDuration = 2 + Math.random() * 1.5 + 's';
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 4300);
}
// Was sich am Plan geändert hat, mit Grund und Rückgängig
const planBlock = prog => (prog && prog.plan && prog.plan.length ? `<div class="chg"><b>Plan angepasst</b><p class="small muted">${esc(prog.why)}</p>${prog.plan.map(l => `<div class="li">${esc(nb(l))}</div>`).join('')}</div>` : '');
const undoBtn = prog => (prog && prog.change ? '<button class="btn ghost" data-act="undo-change">Anpassung zurücknehmen</button>' : '');
function planDialog(prog) {
  openModal(`<h3>Plan angepasst</h3><p class="muted">${esc(prog.why)}</p>${prog.plan.map(l => `<div class="li">${esc(nb(l))}</div>`).join('')}${(prog.notes || []).map(n => `<p class="small muted" style="margin-top:10px">${esc(n)}</p>`).join('')}<div class="modal-btns"><button class="btn primary" data-act="modal-close">Alles klar</button>${undoBtn(prog)}</div>`);
}
function celebrate(badges, msg, notes = [], prog = null) {
  confetti();
  const list = badges.map(b => `<div class="cele-b"><span>${b.icon}</span><div><b>${esc(b.name)}</b><div class="small muted">${esc(b.desc)}</div></div></div>`).join('');
  const head = msg || (badges.length > 1 ? 'Neue Abzeichen!' : 'Neues Abzeichen!'), sub = !/Abzeichen/.test(head);
  openModal(`<div class="cele-mark">Läuft<i>.</i></div><h3>${esc(head)}</h3>${notes.map(n => `<p class="muted">${esc(n)}</p>`).join('')}${badges.length ? `${sub ? `<div class="small muted" style="margin:12px 0 4px">${badges.length > 1 ? 'Neue Abzeichen' : 'Neues Abzeichen'}</div>` : ''}${list}` : ''}${planBlock(prog)}<div class="modal-btns"><button class="btn primary" data-act="modal-close">Weiter</button>${undoBtn(prog)}</div>`);
}

const ring = (frac, ok) => { const r = 26, C = 2 * Math.PI * r; return `<svg class="ring ${ok ? 'ok' : ''}" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><circle cx="32" cy="32" r="${r}" class="bg"/><circle cx="32" cy="32" r="${r}" class="fg" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - clamp(frac, 0, 1))).toFixed(1)}" transform="rotate(-90 32 32)"/><text x="32" y="37" text-anchor="middle">${Math.round(clamp(frac, 0, 1) * 100)}%</text></svg>`; };
const big = (l, v, u = '') => `<div class="big"><div class="v num">${v}${u ? `<small>${u}</small>` : ''}</div><div class="l">${l}</div></div>`;
const tile2 = (l, v) => `<div class="tile2"><div class="v">${v}</div><div class="l">${l}</div></div>`;
const toggleRow = (key, title, sub, on) => `<label class="toggle"><span><b>${title}</b><br><span class="small muted">${sub}</span></span><input type="checkbox" data-change="pref" data-key="${key}" ${on ? 'checked' : ''}><i></i></label>`;
const quoteOfDay = () => QUOTES[Math.floor(day0() / 86400000) % QUOTES.length];
const doneLine = () => DONE_LINES[Math.floor(day0() / 86400000) % DONE_LINES.length];
// Hat der Lauf geklappt? Danach richtet sich, wie es weitergeht
function resultPicker(code) {
  const one = parseRun(code).filter(x => x.k !== 'walk').length === 1;
  const o = one ? [['all', 'Ja'], ['walk', 'Mit Pausen'], ['no', 'Nicht ganz']] : [['all', 'Ja, alle'], ['walk', 'Extra‑Pausen'], ['no', 'Nicht alle']];
  return `<div class="card"><b>${one ? 'Bist du durchgelaufen?' : 'Hast du alle Laufabschnitte geschafft?'}</b><div class="seg3 pick" style="margin-bottom:0">${o.map(([v, t]) => `<button class="${UIF.result === v ? 'on' : ''}" data-act="run-result" data-v="${v}">${t}</button>`).join('')}</div></div>`;
}
// Einzelne Rumpfübungen leichter oder schwerer stellen; abgebrochene sind vorgemerkt
function fitPicker(st) {
  const ids = coreIds(st.steps), pre = Object.values(st.marks).some(x => x);
  if (!ids.length || !S.profile.adapt) return '';
  return `<details class="card fit" ${pre ? 'open' : ''}><summary><b>Einzelne Übungen anpassen</b>${IC.next}</summary><p class="small muted">Beim nächsten Mal wird die Übung entsprechend leichter oder schwerer.${pre ? ' Abgebrochene Übungen sind schon vorgemerkt.' : ''}</p>${ids.map(id => `<div class="fitrow"><span>${esc(EX[id].name)}</span><div>${[[-1, 'schwer'], [0, 'passt'], [1, 'leicht']].map(([v, t]) => `<button class="${(st.marks[id] || 0) === v ? 'on' : ''}" data-act="k-mark" data-id="${id}" data-v="${v}">${t}</button>`).join('')}</div></div>`).join('')}</details>`;
}
const adaptNote = t => (S.profile.adapt ? `<p class="small muted" style="margin:10px 0 0">${t}</p>` : '');
function feelPicker() {
  return `<div class="card"><b>Wie hat es sich angefühlt?</b><div class="feel-pick">${[1, 2, 3, 4, 5].map(v => `<button class="${UIF.feel === v ? 'on' : ''}" data-act="feel" data-v="${v}" aria-label="${FEEL[v].t}"><span>${FEEL[v].e}</span><small>${FEEL[v].t}</small></button>`).join('')}</div></div>`;
}
function weekPreview(map) {
  return `<div class="wkprev">${WD.map((d, i) => { const k = map[i]; return `<div class="${k ? (k === 'run' ? 'k-run' : 'k-kraft') : 'rest'}"><span>${d}</span><i>${k === 'run' ? IC.run : k === 'kraft' ? IC.kraft : ''}</i><small>${k === 'run' ? 'Lauf' : k === 'kraft' ? 'Kraft' : 'Ruhe'}</small></div>`; }).join('')}</div>`;
}
function timeline(segs) {
  const kinds = [...new Set(segs.map(s => s.k))];
  const names = { walk: 'Gehen', run: 'Laufen', jog: 'Locker', fast: 'Zügig' };
  return `<div class="timeline">${segs.map(s => `<i class="seg-${s.k}" style="flex:${s.s}"></i>`).join('')}</div><div class="legend">${kinds.map(k => `<span><i class="sw seg-${k}"></i>${names[k]}</span>`).join('')}</div>`;
}
function exCard(s) {
  const e = EX[s.id], setup = s.id === 'push' && s.lvl != null ? PUSH_LEVELS[s.lvl].setup : '';
  const area = esc(e.area) + (s.id === 'push' && s.lvl != null ? `, Stufe ${s.lvl + 1} von ${PUSH_LEVELS.length}` : s.mode ? `, ${s.mode === 'harder' ? 'schwere' : 'leichte'} Variante` : s.adj ? ', angepasst' : '');
  return `<details class="ex"><summary><div><b>${esc(exName(s))}</b><span class="small muted">${area}</span></div><span class="target">${esc(exTarget(s))}</span></summary>${setup ? `<p><b>Aufbau:</b> ${esc(setup)}</p>` : ''}${s.hint ? `<p><b>${esc(s.hint)}</b></p>` : ''}${s.mode ? `<p><b>${MODE[s.mode]}:</b> ${esc(e[s.mode])}</p>` : ''}<p>${esc(e.how)}</p>${e.cue ? `<p class="small">💡 ${esc(e.cue)}</p>` : ''}${e.easier && s.mode !== 'easier' && !s.test ? `<p class="small muted">Leichter: ${esc(e.easier)}</p>` : ''}${e.harder && s.mode !== 'harder' && !s.test ? `<p class="small muted">Schwerer: ${esc(e.harder)}</p>` : ''}<a class="vlink" href="${videoUrl(exName(s))}" target="_blank" rel="noopener">${IC.video} Beispiel-Video suchen</a></details>`;
}
function kraftOverview(steps) {
  const groups = [], seen = new Set();
  let rounds = 1, sets = 0;
  for (const s of steps) {
    if (s.t !== 'ex') continue;
    const m = /^Runde \d+ von (\d+)/.exec(s.block || ''), u = /^Oberkörper, Satz \d+ von (\d+)/.exec(s.block || '');
    if (m) rounds = +m[1];
    if (u) sets = +u[1];
    const blk = m ? 'Übungen' : u ? 'Oberkörper' : s.test ? 'Vier Tests' : s.block, key = blk + s.id;
    if (seen.has(key)) continue;
    seen.add(key);
    let g = groups.find(x => x.name === blk);
    if (!g) groups.push(g = { name: blk, ex: [] });
    g.ex.push(s);
  }
  const hasUpper = groups.some(g => g.name === 'Oberkörper');
  return groups.map(g => {
    const title = g.name === 'Übungen' && hasUpper ? 'Rumpf' : g.name;
    const extra = g.name === 'Oberkörper' ? ` <span class="muted small">${sets} Sätze im Wechsel</span>` : g.name === 'Übungen' && rounds > 1 ? ` <span class="muted small">× ${rounds} Runden</span>` : '';
    return `<h2>${title}${extra}</h2>${g.ex.map(exCard).join('')}`;
  }).join('') + `<p class="small muted" style="margin-top:12px">Pausen und Zeiten laufen automatisch mit Ansage. Fordernd ist gut – schmerzen soll nichts.</p>`;
}
function logSummary(l) {
  if (l.type === 'alt') return [fmtMin(l.durationSec), INT[l.intensity], l.distanceM ? `${fmtKm(l.distanceM, 1)} km` : null].filter(Boolean).join(', ');
  if (l.type === 'run') return l.distanceM ? `${fmtKm(l.distanceM)} km in ${fmtDur(l.durationSec)}${l.distanceM >= 200 ? `, Ø ${fmtPace(l.durationSec / (l.distanceM / 1000))} pro km` : ''}` : `${fmtDur(l.durationSec)} gelaufen`;
  return `${fmtMin(l.durationSec)}${l.exercises != null ? `, ${l.exercises} Übungen` : ''}`;
}

/* ------------------------------------------------------------------ */
/* Einrichtung: Fragen, Einstufung, Testtraining, Tage, Start          */
/* ------------------------------------------------------------------ */
VIEWS.onboarding = viewOnboarding;
const saveOb = () => { if (!S.plan) { S.ob = JSON.parse(JSON.stringify(OB)); save(); } };
function askBlock(k) {
  const A = ASK[k], v = OB.q[k], on = x => (A.multi ? (v || []).includes(x) : v === x);
  return `<section class="q" id="q-${k}"><h3>${A.t}</h3>${A.s ? `<p class="small muted">${A.s}</p>` : ''}<div class="chips">${A.o.map(([t, x]) => `<button class="${on(x) ? 'on' : ''}" aria-pressed="${on(x)}" data-act="ob-q" data-k="${k}" data-v="${x}">${t}</button>`).join('')}</div></section>`;
}
const ASK_PAGES = { 1: ['cont', 'freq', 'sport'], 2: ['push', 'plank', 'pain', 'med'] };
const askMissing = step => (ASK_PAGES[step] || []).find(k => { const v = OB.q[k]; return ASK[k].multi ? !(v && v.length) : v == null; });
const MED_NOTE = 'Bitte sprich vor dem ersten Training mit deiner Ärztin oder deinem Arzt. Das Testtraining ist bis dahin ausgeblendet, und dein Plan beginnt auf der sanftesten Stufe.';
function askPage(step) {
  const head = step === 1 ? '<h1>Wo stehst du beim Laufen?</h1><p class="muted">Drei kurze Fragen, danach stuft dich die App ein. Lieber etwas zu vorsichtig als zu mutig.</p>'
    : '<h1>Und bei der Kraft?</h1><p class="muted">Danach richten sich die Startwerte für Oberkörper, Rumpf und Nacken.</p>';
  return head + ASK_PAGES[step].map(askBlock).join('') + (step === 2 && OB.q.med === 1 ? `<div class="card note"><b>Bitte erst abklären</b><p class="small muted" style="margin:6px 0 0">${MED_NOTE}</p></div>` : '');
}
// Ergebnis der Einstufung: Startnummer mit den Wochen bis zum Ziel, darunter die Startwerte
function assessHtml(R) {
  const L = LEVELS[R.level], wk = L.weeks[R.idx], P = PUSH_LEVELS[R.push], f = L.factor * (wk.deload ? 0.85 : 1);
  const row = (k, icon, name, sub, val, unit) => `<div class="item flat ${k}"><div class="item-ic">${icon}</div><div class="item-main"><b>${name}</b><span>${esc(sub)}</span></div><span class="item-val">${val}<small>${unit}</small></span></div>`;
  const at = PUSH_AT[R.push][0].toUpperCase() + PUSH_AT[R.push].slice(1), aim = `Ziel ${P.lo}\u2060–\u2060${P.hi}`;
  const core = (id, name, k, icon) => { const v = R.adj[id] || 0, m = variantOf(id, v).mode; return row(k, icon, name, m ? MODE[m] : 'Startwert pro Runde', coreTarget(id, v, wk.phase, f).sec, 'Sek.'); };
  const why = `<h2>Warum so?</h2><div class="why">${R.why.map(w => `<div class="li">${esc(w)}</div>`).join('')}</div>`;
  if (R.sameRun) return `<article class="bib k-kraft">${bibPins()}<div class="bib-band"><span>Kraft-Werte</span><span>${esc(R.source)}</span></div><div class="bib-body"><div class="bib-num">${R.push + 1}</div><div class="bib-title">Deine Stufe bei<br>den Liegestützen</div><p class="bib-meta">${at}, ${aim} pro Satz.</p></div></article>
    <div style="margin-top:14px">${core('plank', 'Unterarmstütz', 'k-kraft', IC.kraft)}${core('seitstuetz', 'Seitstütz', 'k-kraft', IC.kraft)}${core('dnf', 'Nacken-Halten', 'k-neck', IC.neck)}</div>${why}`;
  return `<article class="bib k-run">${bibPins()}<div class="bib-band"><span>${esc(L.name)}</span><span>${esc(R.source)}</span></div><div class="bib-body"><div class="bib-num">${R.weeks}</div><div class="bib-title">Wochen bis<br>${esc(L.short)}</div><p class="bib-meta">${R.idx ? `Du steigst in Woche ${R.idx + 1} von ${L.weeks.length} ein.` : 'Du startest mit Woche 1.'}</p></div></article>
    <div style="margin-top:14px">${row('k-run', IC.run, 'Erster Lauf', firstRun(R.level, R.idx), Math.round(runLoad(typeof wk.runs[0] === 'string' ? wk.runs[0] : wk.runs[0].c).sum / 60), 'Min. laufen')}
    ${R.sameKraft ? '' : row('k-kraft', IC.kraft, 'Liegestütze', `${at}, ${aim}`, `Stufe ${R.push + 1}`, `von ${PUSH_LEVELS.length}`) + core('plank', 'Unterarmstütz', 'k-kraft', IC.kraft)}</div>
    ${why}
    ${R.med ? `<div class="card note"><b>Bitte erst abklären</b><p class="small muted" style="margin:6px 0 0">${MED_NOTE}</p></div>` : ''}`;
}
function manualHtml() {
  const M = OB.manual, L = LEVELS[M.level], n = L.weeks.length;
  return `<h2>Selbst einstellen</h2>${Object.entries(LEVELS).map(([k, x]) => `<button class="opt ${M.level === k ? 'on' : ''}" data-act="ob-level" data-level="${k}"><b>${x.name}</b><span>${x.desc}</span><span class="goal">Ziel: ${x.goal}</span></button>`).join('')}
    <div class="card spread"><div><div class="small muted">Einstieg in Woche</div><b class="push-name">${M.idx + 1} von ${n}</b><div class="small muted">Erster Lauf: ${esc(firstRun(M.level, M.idx))}</div></div><div class="row" style="flex-wrap:nowrap"><button class="iconbtn" data-act="ob-week" data-d="-1" aria-label="Eine Woche früher einsteigen"><span class="d-font" style="font-size:28px">−</span></button><button class="iconbtn" data-act="ob-week" data-d="1" aria-label="Eine Woche später einsteigen"><span class="d-font" style="font-size:28px">+</span></button></div></div>
    <button class="linkbtn" data-act="ob-auto">${IC.repeat} Zurück zur Empfehlung</button>`;
}
// Testtraining: zwei Startnummern, T1 Kraft und T2 Laufen
function testHub(again) {
  const T = freshTests(again ? 14 : 90);
  const card = (kind, k, no, band, title, meta, btn) => {
    const d = T[kind];
    return `<article class="hero bib ${k}">${bibPins()}<div class="bib-band"><span>${band}</span><span>${d ? fmtDate(new Date(d.at)) : 'Testtraining'}</span></div>${d ? '<div class="stamp">Erledigt</div>' : ''}<div class="bib-body"><div class="bib-num">${no}</div><div class="bib-title">${title}</div><p class="bib-meta">${d ? esc(dot(testSummary(d))) : meta}</p></div><div class="perf"></div><div class="bib-tab"><button class="btn ${d ? 'ghost' : 'primary'} big" data-act="test-${kind}">${d ? IC.repeat + ' Noch einmal testen' : IC.play + ' ' + btn}</button></div></article>`;
  };
  return `<p class="muted">Zwei Tests, am besten an zwei verschiedenen Tagen. Danach stellt die App deinen Plan genau ein. Du kannst auch nur einen davon machen.</p>
    ${card('kraft', 'k-kraft', 'T1', 'Kraft', 'Kraft-Test', `Ca. ${Math.round(kraftSec(buildKraftTest()) / 60)} Min. zu Hause: Liegestütze, Unterarmstütz, Seitstütz und Nacken.`, 'Kraft-Test starten')}
    ${card('run', 'k-run', 'T2', 'Lauf', 'Lauf-Test', '15 bis 40 Min. draußen: Du läufst locker, bis du gehen musst. Die App misst Zeit und Strecke.', 'Lauf-Test starten')}
    <p class="small muted">Geh nur so weit, wie es sich gut anfühlt. Bei Schmerzen, Schwindel, Brustschmerz oder Atemnot sofort aufhören und ärztlich abklären lassen.</p>`;
}
function viewOnboarding() {
  const st = OB.step;
  const dots = `<div class="ob-dots">${[0, 1, 2, 3, 4, 5].map(i => `<span class="${i === st ? 'on' : ''}"></span>`).join('')}</div>`;
  const nav = (label, act = 'ob-next', off = false) => `<div class="ob-nav"><button class="btn ghost" data-act="ob-back">Zurück</button><button class="btn primary" data-act="${act}" ${off ? 'disabled' : ''}>${label}</button></div>`;
  let body = '';
  if (st === 0) {
    body = `${wordmark()}
      <p class="lead">Laufen, Oberkörper, Rumpf und Nacken. Ein Plan, der zu dir passt und mitwächst.</p>
      ${needsInstall() ? `<div class="card install">${IC.download}<div><b>Zuerst auf den Home-Bildschirm</b><ol class="small steps"><li>In Safari auf <b>Teilen</b> tippen (ggf. zuerst auf „…“)</li><li><b>„Zum Home-Bildschirm“</b> wählen, „Als Web-App öffnen“ eingeschaltet lassen, <b>„Hinzufügen“</b></li><li>Safari schließen und „Läuft.“ über das neue Symbol starten</li></ol></div></div>
      <p class="small muted">Richte die App erst dort ein. Im Browser hätte sie einen eigenen Speicher, deine Angaben kämen nicht mit.</p>
      <button class="btn ghost" data-act="ob-next">Nur im Browser ausprobieren</button>` : `<ul class="ob-list">
        <li>${IC.stats}<span><b>Einstufung zum Start</b><br><span class="muted small">Ein paar Fragen, auf Wunsch ein Testtraining</span></span></li>
        <li>${IC.run}<span><b>Laufen mit GPS</b><br><span class="muted small">Intervalle mit Ansagen, Distanz, Tempo und Strecke</span></span></li>
        <li>${IC.kraft}<span><b>Geführte Kraftübungen</b><br><span class="muted small">Liegestütze, Rudern, Bauch, Rücken und Nacken</span></span></li>
        <li>${IC.repeat}<span><b>Passt sich an</b><br><span class="muted small">Zu schwer oder zu leicht? Der Plan zieht nach</span></span></li>
      </ul>
      <p class="small muted">Deine Trainingsdaten bleiben auf diesem Gerät. Aus dem Internet kommen nur die Kartenbilder, das kannst du unter „Mehr“ abschalten.</p>
      <button class="btn primary big" data-act="ob-next">Los geht’s</button>`}
      <button class="linkbtn" data-act="import">${IC.download} Sicherung einspielen</button>`;
  } else if (st === 1 || st === 2) body = askPage(st) + nav('Weiter');
  else if (st === 3 && OB.mode === 'tests') {
    const T = freshTests(90), any = T.kraft || T.run;
    body = `<h1>Dein Testtraining.</h1>${testHub(false)}<button class="btn ${any ? 'primary big' : 'ghost'}" style="margin-top:16px" data-act="ob-tests-done">${any ? 'Einstufung ansehen' : 'Ohne Test weiter'}</button>`;
  } else if (st === 3) {
    const R = obResult(false), T = R.tests, unsure = !R.med && !OB.manual && ((!OB.q.cont && !T.run) || (!OB.q.plank && !T.kraft));
    const both = T.kraft && T.run, one = !both && (T.kraft || T.run), left = T.kraft ? 'Lauf-Test' : 'Kraft-Test';
    const testBtn = R.med ? '' : `<button class="btn ${unsure ? 'primary' : 'ghost'}" style="margin-top:10px" data-act="ob-tests">${both ? 'Testwerte ansehen' : one ? `Noch den ${left} machen` : 'Erst Testtraining machen'}</button>`;
    const tip = both ? 'Dein Plan richtet sich nach deinen Testwerten.' : one ? `Der ${left} fehlt noch. Du kannst ihn machen oder direkt starten.` : unsure ? 'Bei mindestens einer Frage warst du unsicher. Mit dem Testtraining wird es genauer.' : 'Genauer geht es mit zwei kurzen Tests, bevor dein Plan entsteht.';
    body = `<h1>Deine Einstufung.</h1>${assessHtml(R)}${OB.manual ? manualHtml() : ''}
      ${R.med ? '' : `<p class="small muted" style="margin-top:18px">${tip} Danach passt sich der Plan nach jeder Einheit weiter an.</p>`}
      ${unsure ? testBtn + '<button class="btn ghost" style="margin-top:10px" data-act="ob-next">Ohne Test weiter</button>' : '<button class="btn primary big" data-act="ob-next">Passt, weiter</button>' + testBtn}
      <div class="spread"><button class="linkbtn" data-act="ob-back">${IC.back} Antworten ändern</button>${OB.manual ? '' : `<button class="linkbtn" data-act="ob-manual">${IC.edit} Selbst einstellen</button>`}</div>`;
  } else if (st === 4) {
    const n = OB.days.length, ok = n >= 3 && n <= 6;
    body = `<h1>An welchen Tagen trainierst du?</h1><p class="muted">Wähle 3 bis 6 Tage. Gut machbar: 4 Tage – zwei Läufe und zwei Kraft-Einheiten.</p>
      <div class="daypick">${WD.map((d, i) => `<button class="${OB.days.includes(i) ? 'on' : ''}" data-act="ob-day" data-day="${i}">${d}</button>`).join('')}</div>
      ${ok ? `<div class="card"><div class="small muted">So sieht deine Woche aus</div>${weekPreview(assignDays(OB.days))}</div><p class="small muted">Läufe liegen möglichst nie an zwei Tagen direkt hintereinander – dazwischen kräftigst du den Rumpf oder erholst dich.</p>`
        : `<p class="warn-text">${n < 3 ? 'Bitte mindestens 3 Tage wählen.' : 'Maximal 6 Tage – ein Ruhetag pro Woche muss sein.'}</p>`}
      ${nav('Weiter', 'ob-next', !ok)}`;
  } else {
    const nm = nextMonday();
    body = `<h1>Wann startest du?</h1>
      <div class="seg3"><button class="${OB.start === 'today' ? 'on' : ''}" data-act="ob-start" data-v="today">Heute</button><button class="${OB.start === 'monday' ? 'on' : ''}" data-act="ob-start" data-v="monday">Mo, ${fmtDay(nm)}</button><button class="${OB.start === 'date' ? 'on' : ''}" data-act="ob-start" data-v="date">Datum</button></div>
      ${OB.start === 'date' ? `<input type="date" class="input" value="${OB.date || ymd(new Date())}" data-change="ob-date">` : ''}
      <label class="toggle card"><span><b>Sprachansagen</b><br><span class="small muted">Sagt Intervalle, Übungen und Kilometer an</span></span><input type="checkbox" data-change="ob-voice" ${OB.voice ? 'checked' : ''}><i></i></label>
      <div class="card note"><b>Hör auf deinen Körper</b><p class="small muted" style="margin:6px 0 0">Die Übungen sollen fordern, aber nicht wehtun. Bei Schmerzen, die in Arme oder Beine ausstrahlen, bei Taubheit, Schwindel oder Brustschmerz: aufhören und ärztlich abklären lassen.</p></div>
      ${nav('Plan erstellen', 'ob-create')}`;
  }
  return `<div class="ob">${dots}${body}</div>`;
}
// Später neu einstufen oder testen (unter „Mehr“)
VIEWS.tests = function viewTests() {
  const T = freshTests(14), any = T.kraft || T.run;
  return topbar('Testtraining') + testHub(true) + (any ? '<button class="btn primary big" style="margin-top:16px" data-act="re-result">Einstufung ansehen</button>' : '');
};
VIEWS.reassess = function viewReassess() {
  const st = OB.step;
  if (st === 1 || st === 2) return topbar('Neu einstufen') + askPage(st) + `<button class="btn primary big" style="margin-top:18px" data-act="ob-next">${st === 1 ? 'Weiter' : 'Einstufung ansehen'}</button>`;
  const R = obResult(true);
  return topbar('Deine Einstufung') + assessHtml(R) + `<div class="stack">
    ${R.sameRun ? '' : '<button class="btn primary big" data-act="re-apply">Plan neu ausrichten</button>'}
    ${R.sameKraft ? '' : `<button class="btn ${R.sameRun ? 'primary big' : 'ghost'}" data-act="re-kraft">${R.sameRun ? 'Kraft-Werte übernehmen' : 'Nur Kraft-Werte übernehmen'}</button>`}
    <button class="btn ghost" data-act="back">Alles lassen, wie es ist</button></div>
    ${R.sameRun ? '' : '<p class="small muted" style="margin-top:12px">Beim Ausrichten beginnt heute ein neuer Plan ab der passenden Woche. Verlauf, Abzeichen und Statistik bleiben erhalten.</p>'}`;
};

/* ------------------------------------------------------------------ */
/* Heute                                                               */
/* ------------------------------------------------------------------ */
VIEWS.today = function viewToday() {
  const weeks = schedule(), t = day0(), now = new Date(), ci = curWeekIdx(weeks), h = now.getHours();
  const greet = h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend', si = streakInfo();
  let html = `<div class="spread top"><div><h1>Heute.</h1><div class="date-line">${greet} – ${WD_LONG[wdMon(now)]}, ${now.getDate()}. ${MON_FULL[now.getMonth()]}</div></div>${si.cur ? `<div class="streak" aria-label="Serie: ${si.cur} Wochen am Stück">${IC.flame}${si.cur}</div>` : ''}</div>`;
  if (!isStandalone() && !S.meta.installHidden) html += installCard();
  if (ci < 0) html += beforeStartCard(weeks);
  else if (ci >= weeks.length) html += planDoneCard();
  else {
    const wk = weeks[ci], todays = wk.items.filter(i => sameDay(i.date, t));
    const sug = suggestion(weeks, ci), first = sug && (sug.type === 'pause' || sug.type === 'down');
    if (first) html += suggestionCard(sug, ci); else html += formCard(todays);
    html += todays.length ? todays.map(heroCard).join('') : restDayCard();
    html += fetchCard();
    const extra = S.logs.filter(l => sameDay(new Date(l.date), t) && !(l.planItem && todays.some(i => i.id === l.planItem)));
    if (extra.length) html += `<h2>Heute zusätzlich</h2>${extra.map(logRow).join('')}`;
    html += openSessions();
    if (sug && !first) html += suggestionCard(sug, ci);
    html += weekCard(wk);
    const missed = wk.items.filter(i => i.date < t && !itemStatus(i));
    if (missed.length) html += `<h2>Noch offen diese Woche</h2>${missed.map(i => itemRow(i, true)).join('')}`;
    const nxt = weeks.flatMap(w => w.items).find(i => i.date > t && !itemStatus(i));
    if (nxt) html += `<h2>Als Nächstes</h2>${itemRow(nxt)}`;
  }
  html += `<h2>Zwischendurch</h2><div class="tiles">
      <button class="tile k-run" data-act="free-run">${IC.run}<span><b>Freier Lauf</b><small>Ohne Vorgaben, mit GPS</small></span></button>
      <button class="tile k-neck" data-act="neck">${IC.neck}<span><b>Nacken-Pause</b><small>Ca. ${Math.round(kraftSec(buildKraft('N', 0, 'einstieg', false)) / 60)} Minuten, auch am Schreibtisch</small></span></button>
      <button class="tile k-alt" data-act="alt">${IC.swap}<span><b>Anderer Sport</b><small>Badminton, Rad und mehr – als Ersatz oder Bonus</small></span></button>
      <button class="tile k-kraft" data-act="manual">${IC.edit}<span><b>Nachtragen</b><small>Lauf, Kraft oder Nacken ohne App gemacht</small></span></button></div>
    <p class="quote">„${esc(quoteOfDay())}“</p>`;
  return html;
};
function installCard() {
  return `<div class="card install">${IC.download}<div><b>Als App installieren</b><p class="small muted" style="margin:4px 0 10px">In Safari auf <b>Teilen</b> tippen (ggf. zuerst auf „…“), dann <b>„Zum Home-Bildschirm“</b>. „Als Web-App öffnen“ eingeschaltet lassen.</p><button class="btn small ghost" data-act="install-hide">Ausblenden</button></div></div>`;
}
const bibPins = () => '<span class="pin a"></span><span class="pin b"></span><span class="pin c"></span><span class="pin d"></span>';
function bibMeta(it) {
  if (it.kind === 'run') {
    const segs = parseRun(it.code), tot = segs.reduce((a, x) => a + x.s, 0), act = segs.filter(x => x.k !== 'walk').reduce((a, x) => a + x.s, 0);
    return act < tot ? `${fmtMin(tot)} gesamt, davon ${fmtMin(act)} laufen.` : `${fmtMin(tot)}${segs.some(x => x.k === 'fast') ? ' mit zügigen Abschnitten' : ' am Stück, locker'}.`;
  }
  return `Ca. ${fmtMin(itemDurSec(it))} für ${KRAFT[it.variant].long}${it.light ? ', heute etwas leichter' : it.deload ? ', etwas leichter (Entlastung)' : ''}.`;
}
// Kopf der Startnummer: Band, Stempel, Nummer, Titel
function bibTop(it, extraBody = '') {
  const st = itemStatus(it), rep = st === 'replaced', log = isDone(st) ? logFor(it) : null;
  const band = `<div class="bib-band"><span>${rep ? 'Ersetzt' : it.kind === 'run' ? 'Lauf' : 'Kraft & Stabilität'}</span><span>Woche ${wkNo(it.w)} von ${wkTotal()}</span></div>`;
  const stamp = st === 'done' ? '<div class="stamp">Erledigt</div>' : rep ? '<div class="stamp alt">Ersetzt</div>' : '';
  const title = rep && log ? `${esc(log.icon)} ${esc(log.sportName)}` : esc(itemShort(it));
  const meta = rep ? `Statt „${esc(itemShort(it))}“${log ? ' – ' + esc(logSummary(log)) : ''}.` : st === 'done' && log ? esc(logSummary(log)) + '.' : esc(bibMeta(it));
  return `${bibPins()}${band}${stamp}<div class="bib-body"><div class="bib-num">${String(it.n || 0).padStart(2, '0')}</div><div class="bib-title">${title}</div><p class="bib-meta">${meta}</p>${extraBody}</div>`;
}
function heroCard(it) {
  const st = itemStatus(it), isRun = it.kind === 'run', k = st === 'replaced' ? 'k-alt' : isRun ? 'k-run' : 'k-kraft';
  if (isDone(st)) {
    const log = logFor(it);
    return `<article class="hero bib ${k} done">${bibTop(it)}<div class="perf"></div><div class="bib-tab"><p class="bib-note">${st === 'replaced' ? 'Heute ersetzt – zählt fürs Wochenziel.' : `Heute erledigt. ${esc(doneLine())}`}</p>${log ? `<button class="btn ghost" style="margin-top:12px" data-act="open-log" data-id="${log.id}">Details ansehen</button>` : ''}</div></article>`;
  }
  const skipped = st === 'skipped' ? '<p class="bib-meta">Als ausgelassen markiert – du kannst die Einheit trotzdem machen.</p>' : '';
  return `<article class="hero bib ${k}">${bibTop(it, skipped + whyHint(it) + loadHint(it))}<div class="perf"></div><div class="bib-tab">
    <button class="btn primary big" data-act="start-item" data-id="${it.id}">${IC.play} ${isRun ? 'Lauf starten' : 'Training starten'}</button>
    <div class="bib-links"><button class="linkbtn" data-act="item" data-id="${it.id}">${IC.info} Details</button><button class="linkbtn" data-act="alt" data-item="${it.id}">${IC.swap} Anderen Sport gemacht?</button></div></div></article>`;
}
const whyHint = it => (it.why && !itemStatus(it) ? `<p class="small hint-line">${IC.info}<span>${esc(it.why)}</span></p>` : '');
// Hinweis: Nach einer intensiven Einheit am Vortag den Lauf locker angehen
function loadHint(it) {
  if (it.kind !== 'run') return '';
  const y = addDays(day0(), -1);
  const l = S.logs.filter(x => x.type === 'alt' && sameDay(new Date(x.date), y) && (x.intensity >= 3 || (x.feel && x.feel <= 2))).pop();
  return l ? `<p class="small hint-line">${IC.info}<span>Gestern war intensiv (${esc(l.icon)} ${esc(l.sportName)}, ${fmtMin(l.durationSec)}). Lauf heute bewusst locker – sind die Beine schwer, ist Erholung die bessere Wahl.</span></p>` : '';
}
function restDayCard() {
  return `<div class="hero ghostbib k-neck"><div class="ghost-head"><span>Heute keine Startnummer</span></div><div class="ghost-title">Ruhetag.</div><p class="muted">Erholung ist Training für morgen. Wenn du magst: ein Spaziergang oder eine kurze Nacken-Pause.</p><button class="btn primary" data-act="neck">${IC.neck} Nacken-Pause starten</button></div>`;
}
function beforeStartCard(weeks) {
  const first = weeks[0] && weeks[0].items[0], d = weeks[0].start;
  return `<div class="hero ghostbib k-run"><div class="ghost-head"><span>Deine Startnummern liegen bereit</span></div><div class="ghost-title">Startschuss.</div><p class="muted">Dein Plan beginnt am ${WD_LONG[wdMon(d)]}, ${d.getDate()}. ${MON_FULL[d.getMonth()]}. Bis dahin kannst du locker reinschnuppern – oder die erste Einheit schon vorziehen.</p></div>${first ? `<h2>Erste Einheit</h2>${itemRow(first)}` : ''}`;
}
function planDoneCard() {
  const keys = Object.keys(LEVELS), L = LEVELS[S.plan.level], next = keys[keys.indexOf(S.plan.level) + 1];
  const n = schedule().flatMap(w => w.items).filter(i => isDone(itemStatus(i))).length;
  return `<article class="hero bib k-run">${bibPins()}<div class="bib-band"><span>Finisher</span><span>${esc(L.name)}</span></div><div class="stamp">Geschafft</div><div class="bib-body"><div class="bib-num">${n}</div><div class="bib-title">Einheiten.<br>Plan abgeschlossen.</div><p class="bib-meta">Ziel „${esc(L.goal)}“ – stark, dass du drangeblieben bist.</p></div><div class="perf"></div><div class="bib-tab">${next ? `<button class="btn primary big" data-act="next-level" data-level="${next}">Weiter mit „${LEVELS[next].name}“</button>` : ''}<button class="btn ghost" style="margin-top:10px" data-act="repeat-plan">${next ? 'Diese Stufe noch einmal' : 'Plan wiederholen'}</button></div></article>`;
}
function weekCard(wk) {
  const n = wk.items.length, done = wk.items.filter(i => isDone(itemStatus(i))).length, goal = weekGoal(n), t = day0(), ok = done >= goal;
  const days = [...Array(7)].map((_, i) => {
    const d = addDays(wk.start, i), it = wk.items.find(x => sameDay(x.date, d)), st = it ? itemStatus(it) : null;
    const cls = [it ? (it.kind === 'run' ? 'k-run' : 'k-kraft') : 'rest', st || '', sameDay(d, t) ? 'today' : '', it && !st && d < t ? 'missed' : ''].join(' ');
    const icon = st === 'done' ? IC.check : st === 'replaced' ? `<span class="emo">${esc((logFor(it) || { icon: '✓' }).icon)}</span>` : it ? (it.kind === 'run' ? IC.run : IC.kraft) : '';
    return `<div class="wd ${cls}"><span>${WD[wdMon(d)]}</span><i>${icon}</i></div>`;
  }).join('');
  return `<section class="wk"><div class="wk-head"><span>Woche ${wkNo(wk.w)} von ${wkTotal()}</span><span>${wk.deload ? '<span class="tag">Entlastung</span>' : ''}${wk.final ? '<span class="tag gold">Zielwoche</span>' : ''}</span></div>
    <div class="wk-score"><span class="frac ${ok ? 'ok' : ''}">${done}/${n}</span><p>${done} von ${n} Einheiten erledigt<br>${ok ? 'Wochenziel geschafft' : `Wochenziel: ${goal} von ${n}`}</p></div>
    <div class="weekstrip">${days}</div>${wk.note ? `<p class="wk-note">${esc(wk.note)}</p>` : ''}</section>`;
}
function itemRow(it, catchUp = false) {
  const st = itemStatus(it), isRun = it.kind === 'run', log = st === 'replaced' ? logFor(it) : null;
  const icon = st === 'done' ? IC.check : log ? `<span class="emo">${esc(log.icon)}</span>` : isRun ? IC.run : IC.kraft;
  const sub = st === 'skipped' ? `${fmtDate(it.date)}, ausgelassen` : log ? `${fmtDate(it.date)}, ersetzt durch ${esc(log.sportName)}` : fmtDate(it.date) + (it.why && !st ? ', angepasst' : '');
  const mins = Math.round((log ? log.durationSec : itemDurSec(it)) / 60);
  const right = catchUp ? `<button class="iconbtn sm" data-act="alt" data-item="${it.id}" aria-label="Durch anderen Sport ersetzen">${IC.swap}</button><button class="btn small primary" data-act="start-item" data-id="${it.id}">Nachholen</button>` : `<span class="item-val">${mins}<small>Min.</small></span>`;
  return `<div class="item ${isRun ? 'k-run' : 'k-kraft'} ${st || ''}" data-act="item" data-id="${it.id}"><div class="item-ic">${icon}</div><div class="item-main"><b>${esc(itemShort(it))}</b><span>${sub}</span></div>${right}</div>`;
}
// Anpassungs-Vorschläge auf Basis von Gefühl & verpassten Einheiten
function suggestion(weeks, ci) {
  const wk = weeks[ci], base = `${S.plan.id}:${ci}:${S.plan.weekSeq.length}`, off = S.meta.dismissed, auto = S.profile.adapt;
  if (S.meta.levelDown === S.plan.id && !off[base + 'down']) return { type: 'down', key: base + 'down' };
  if (pauseDays() >= 10 && ci > 0 && !off[base + 'pause']) return { type: 'pause', key: base + 'pause' };
  const logsOf = w => w.items.map(i => S.items[i.id]).filter(x => x && x.status === 'done').map(x => S.logs.find(l => l.id === x.log)).filter(Boolean);
  const cur = logsOf(wk);
  const hard = cur.reduce((a, l) => a + (l.feel === 1 ? 1 : l.feel === 2 ? 0.5 : 0), 0);
  if (!auto && hard >= 1.5 && ci < weeks.length - 1 && !S.meta.dismissed[base + 'rep']) return { type: 'repeat', key: base + 'rep' };
  const runs = wk.items.filter(i => i.kind === 'run');
  if (runs.length && runs.every(i => itemStatus(i) === 'replaced') && ci < weeks.length - 1 && !S.meta.dismissed[base + 'alt']) return { type: 'altrun', key: base + 'alt' };
  if (!auto && cur.filter(l => l.feel === 5).length >= 2 && ci < weeks.length - 2 && !S.meta.dismissed[base + 'skip']) return { type: 'skip', key: base + 'skip' };
  if (ci > 0 && !wk.items.some(i => isDone(itemStatus(i))) && !S.meta.dismissed[base + 'redo']) {
    const pw = weeks[ci - 1], done = pw.items.filter(i => isDone(itemStatus(i))).length;
    if (done < weekGoal(pw.items.length)) return { type: 'redo', key: base + 'redo' };
  }
  const seen = Math.max(+new Date((S.assess && S.assess.at) || S.plan.created), ...S.tests.map(t => +new Date(t.at)));
  if (wk.deload && Date.now() - seen > 21 * 864e5 && !off[base + 'test']) return { type: 'test', key: base + 'test' };
  return null;
}
const LEVEL_DOWN = { wieder: ['einstieg', 4], fort: ['wieder', 4] }; // Stufe darunter, mit passendem Einstieg
function suggestionCard(sug, ci) {
  const no = `<button class="btn small ghost" data-act="dismiss" data-key="${sug.key}">Passt so</button>`;
  const card = (icon, t, p, btn) => `<div class="card sug">${icon}<div><b>${t}</b><p class="small muted" style="margin:4px 0 10px">${p}</p><div class="row">${btn}${no}</div></div></div>`;
  if (sug.type === 'down') { const [lv, i] = LEVEL_DOWN[S.plan.level]; return card(IC.repeat, 'Diese Stufe ist gerade noch hoch', `Leichter wird es in dieser Stufe nicht mehr. Mit „${LEVELS[lv].name}“ baust du erst die Grundlage auf (erster Lauf: ${esc(firstRun(lv, i))}). Danach geht es hier weiter.`, '<button class="btn small primary" data-act="level-down">Stufe wechseln</button>'); }
  if (sug.type === 'pause') { const g = pauseDays(), t = resumeTarget(g); return card(IC.repeat, 'Schön, dass du wieder da bist', `Nach ${g} Tagen Pause steigst du am besten etwas tiefer ein: diese Woche mit ${dot(esc(firstRun(S.plan.level, t)))} Danach geht der Plan normal weiter.`, '<button class="btn small primary" data-act="resume-plan">Sanft einsteigen</button>'); }
  if (sug.type === 'test') return card(IC.stats, 'Zeit für einen Vergleich', 'Diese Woche ist etwas leichter. Ein guter Moment für den Kraft-Test: knapp 10 Minuten, und du siehst, was sich getan hat.', '<button class="btn small primary" data-act="tests">Zum Testtraining</button>');
  if (sug.type === 'repeat') return `<div class="card sug">${IC.repeat}<div><b>Diese Woche war hart</b><p class="small muted" style="margin:4px 0 10px">Du hast mehrere Einheiten als schwer bewertet. Wiederhole die Woche – Anpassung braucht Zeit.</p><div class="row"><button class="btn small primary k-run" data-act="repeat-week">Woche wiederholen</button>${no}</div></div></div>`;
  if (sug.type === 'altrun') return `<div class="card sug">${IC.run}<div><b>Diese Woche ohne Lauf</b><p class="small muted" style="margin:4px 0 10px">Alle Läufe wurden durch andere Sportarten ersetzt – gut für die Ausdauer. Damit sich Sehnen und Knochen weiter ans Laufen gewöhnen, kannst du das Lauf-Programm nächste Woche wiederholen.</p><div class="row"><button class="btn small primary k-run" data-act="repeat-week">Woche wiederholen</button>${no}</div></div></div>`;
  if (sug.type === 'skip') return `<div class="card sug">${IC.flame}<div><b>Das läuft richtig gut</b><p class="small muted" style="margin:4px 0 10px">Mehrere Einheiten waren dir zu leicht. Du darfst eine Woche überspringen.</p><div class="row"><button class="btn small primary k-run" data-act="skip-week">Eine Woche überspringen</button>${no}</div></div></div>`;
  return `<div class="card sug">${IC.repeat}<div><b>Letzte Woche lief nicht wie geplant</b><p class="small muted" style="margin:4px 0 10px">Kein Problem. Starte diese Woche noch einmal mit dem Programm von Woche ${wkNo(ci - 1)} – so bleibt es machbar.</p><div class="row"><button class="btn small primary k-run" data-act="redo-prev">Woche ${wkNo(ci - 1)} wiederholen</button>${no}</div></div></div>`;
}

/* ------------------------------------------------------------------ */
/* Plan & Einheit                                                      */
/* ------------------------------------------------------------------ */
// Alle automatischen Anpassungen mit Grund, die letzte lässt sich zurücknehmen
function changesHtml() {
  const list = [...S.changes].reverse().slice(0, 8);
  if (!list.length) return S.profile.adapt ? '<p class="small muted" style="margin:14px 0">Der Plan passt sich nach jeder Einheit an, wenn sie zu schwer oder zu leicht war. Änderungen findest du dann hier.</p>' : '';
  return `<details class="help changes"><summary><b>Anpassungen</b><span class="small muted">zuletzt ${fmtDay(new Date(list[0].at))}</span></summary>${list.map((c, i) => `<div class="li"><div class="small muted">${fmtDate(new Date(c.at))}</div><b>${esc(c.why)}</b>${c.lines.map(l => `<div class="small">${esc(nb(l))}</div>`).join('')}${i === 0 && canUndo() ? `<button class="linkbtn" data-act="undo-change">${IC.repeat} Zurücknehmen</button>` : ''}</div>`).join('')}</details>`;
}
VIEWS.plan = function viewPlan() {
  const weeks = schedule(), ci = curWeekIdx(weeks), L = LEVELS[S.plan.level];
  const items = weeks.flatMap(w => w.items), done = items.filter(i => isDone(itemStatus(i))).length;
  let html = `<h1>Dein Plan.</h1><div class="card"><div class="small muted">Stufe ${L.name}, Trainingstage ${S.plan.days.map(d => WD[d]).join(', ')}</div><h3 style="margin:4px 0 2px">Ziel: ${esc(L.goal)}</h3><div class="small muted">${done} von ${items.length} Einheiten erledigt</div><div class="bar"><i style="width:${Math.round(done / Math.max(1, items.length) * 100)}%"></i></div>
    <div class="grid2" style="margin-top:12px"><button class="btn small ghost" data-act="repeat-week" ${ci < 0 || ci >= weeks.length ? 'disabled' : ''}>${IC.repeat} Wiederholen</button><button class="btn small ghost" data-act="tab" data-tab="more">${IC.edit} Einstellungen</button></div></div>${changesHtml()}`;
  html += weeks.map(wk => {
    const open = wk.w === ci || (ci < 0 && wk.w === 0) || (ci >= weeks.length && wk.w === weeks.length - 1);
    const wd = wk.items.filter(i => isDone(itemStatus(i))).length;
    return `<details class="week ${wk.w === ci ? 'cur' : ''}" ${open ? 'open' : ''}><summary><div><b>Woche ${wkNo(wk.w)}</b>${wk.w === ci ? '<span class="tag now">aktuell</span>' : ''}${wk.deload ? '<span class="tag">Entlastung</span>' : ''}${wk.final ? '<span class="tag gold">Zielwoche</span>' : ''}<div class="small muted">${fmtRange(wk.start, wk.end)}</div></div><span class="small muted num">${wd}/${wk.items.length} ${wd >= weekGoal(wk.items.length) ? '✓' : ''}</span></summary>${wk.note ? `<p class="small muted">${esc(wk.note)}</p>` : ''}${wk.items.map(i => itemRow(i)).join('')}</details>`;
  }).join('');
  return html;
};
VIEWS.item = function viewItem({ id }) {
  const it = findItem(id);
  if (!it) return topbar('Einheit') + '<p class="muted">Diese Einheit gibt es im aktuellen Plan nicht mehr.</p>';
  const st = itemStatus(it), isRun = it.kind === 'run', k = isRun ? 'k-run' : 'k-kraft';
  let html = topbar(isRun ? 'Lauf' : 'Kraft & Stabilität');
  html += `<article class="bib ${st === 'replaced' ? 'k-alt' : k}">${bibTop(it, whyHint(it))}</article>`;
  if (isRun) html += `<h2>Ablauf</h2>${timeline(parseRun(it.code))}<div class="card">${describeRun(it.code).map(l => `<div class="li">${esc(l)}</div>`).join('')}</div><p class="small muted">${esc(runTip(it.code))}</p>`;
  else html += kraftOverview(buildKraft(it.variant, it.phase, S.plan.level, it.deload));
  html += `<div class="stack">`;
  if (!isDone(st)) html += `<button class="btn primary ${k}" data-act="start-item" data-id="${it.id}">${IC.play} Jetzt starten</button><button class="btn ghost" data-act="manual" data-item="${it.id}">${IC.edit} Als erledigt eintragen</button><button class="btn ghost" data-act="alt" data-item="${it.id}">${IC.swap} Durch anderen Sport ersetzen</button>`;
  if (!st) html += `<button class="btn ghost" data-act="skip-item" data-id="${it.id}">Auslassen</button>`;
  if (isDone(st)) { const log = logFor(it); if (log) html += `<button class="btn ghost" data-act="open-log" data-id="${log.id}">Ergebnis ansehen</button>`; }
  if (st) html += `<button class="btn ghost" data-act="reset-item" data-id="${it.id}">Status zurücksetzen</button>`;
  return html + `</div>`;
};

/* ------------------------------------------------------------------ */
/* Fortschritt                                                         */
/* ------------------------------------------------------------------ */
function niceStep(max, steps) { for (const s of steps) if (max / s <= 4) return s; return Math.ceil(max / 4); }
function roundTop(x, y, w, h, r = 4) {
  r = Math.min(r, h, w / 2);
  return `M${x.toFixed(1)},${(y + h).toFixed(1)}V${(y + r).toFixed(1)}Q${x.toFixed(1)},${y.toFixed(1)} ${(x + r).toFixed(1)},${y.toFixed(1)}H${(x + w - r).toFixed(1)}Q${(x + w).toFixed(1)},${y.toFixed(1)} ${(x + w).toFixed(1)},${(y + r).toFixed(1)}V${(y + h).toFixed(1)}Z`;
}
function chartFrame(wd, top, step, dec, chartId) {
  const W = 340, H = 156, padL = 32, padR = 4, padB = 22, padT = 16, plotW = W - padL - padR, plotH = H - padB - padT;
  const y = v => padT + plotH - v / top * plotH, band = plotW / wd.length, bw = Math.min(24, band * 0.62);
  let g = '';
  for (let v = 0; v <= top + 1e-9; v += step) g += `<line x1="${padL}" x2="${W - padR}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="${v === 0 ? 'base' : 'grid'}"/><text x="${padL - 6}" y="${(y(v) + 3.5).toFixed(1)}" class="ytick">${fmtNum(v, dec)}</text>`;
  wd.forEach((w, i) => { g += `<text x="${(padL + band * i + band / 2).toFixed(1)}" y="${H - 6}" class="xtick ${i === wd.length - 1 ? 'cur' : ''}">${w.kw}</text>`; });
  return { W, H, padL, padT, plotH, band, bw, y, g, hits: wd.map((w, i) => `<rect x="${(padL + band * i).toFixed(1)}" y="${padT}" width="${band.toFixed(1)}" height="${plotH + padB}" class="hit" data-act="chart-tap" data-chart="${chartId}" data-i="${i}"><title>KW ${w.kw}</title></rect>`).join('') };
}
function stackChart(wd) {
  const tot = wd.map(w => w.run + w.kraft + w.nacken + w.alt), maxV = Math.max(30, ...tot);
  const step = niceStep(maxV, [10, 15, 30, 60, 90, 120, 180, 240]), top = Math.ceil(maxV / step) * step;
  const F = chartFrame(wd, top, step, 0, 'min');
  let bars = '';
  wd.forEach((w, i) => {
    const x = F.padL + F.band * i + (F.band - F.bw) / 2;
    let base = F.y(0);
    const parts = [['run', w.run], ['kraft', w.kraft], ['nacken', w.nacken], ['alt', w.alt]].filter(p => p[1] > 0);
    parts.forEach(([k, v], j) => {
      const h = v / top * F.plotH, gap = j > 0 ? 2 : 0, hh = Math.max(1, h - gap), yTop = base - h;
      bars += j === parts.length - 1 ? `<path d="${roundTop(x, yTop, F.bw, hh)}" class="s-${k}"/>` : `<rect x="${x.toFixed(1)}" y="${yTop.toFixed(1)}" width="${F.bw.toFixed(1)}" height="${hh.toFixed(1)}" class="s-${k}"/>`;
      base -= h;
    });
  });
  return `<svg viewBox="0 0 ${F.W} ${F.H}" class="chart" data-chart="min" role="img" aria-label="Trainingsminuten pro Kalenderwoche">${F.g}${bars}${F.hits}</svg>`;
}
function kmChart(wd) {
  const maxV = Math.max(2, ...wd.map(w => w.km)), step = niceStep(maxV, [0.5, 1, 2, 2.5, 5, 10, 20, 25, 50]), top = Math.ceil(maxV / step) * step;
  const F = chartFrame(wd, top, step, Number.isInteger(step) ? 0 : 1, 'km');
  const maxI = wd.reduce((b, w, i) => (w.km > wd[b].km ? i : b), 0);
  let bars = '';
  wd.forEach((w, i) => {
    if (w.km <= 0) return;
    const x = F.padL + F.band * i + (F.band - F.bw) / 2, h = Math.max(2, w.km / top * F.plotH), yTop = F.y(0) - h;
    bars += `<path d="${roundTop(x, yTop, F.bw, h)}" class="s-run"/>`;
    if (i === wd.length - 1 || i === maxI) bars += `<text x="${(x + F.bw / 2).toFixed(1)}" y="${(yTop - 5).toFixed(1)}" class="vlabel">${fmtNum(w.km, 1)}</text>`;
  });
  return `<svg viewBox="0 0 ${F.W} ${F.H}" class="chart" data-chart="km" role="img" aria-label="Kilometer pro Kalenderwoche">${F.g}${bars}${F.hits}</svg>`;
}
VIEWS.stats = function viewStats() {
  const s = stats(), wd = weeklyData(10);
  let html = `<h1>Fortschritt.</h1><div class="statnums">
    ${tile2('Kilometer gesamt', `${fmtNum(s.km, 1)}${s.up ? `<small>↑ ${fmtNum(s.up)} m</small>` : ''}`)}${tile2('Läufe', s.runs)}
    ${tile2('Kraft-Einheiten', s.kraft)}${tile2('Nacken-Pausen', s.neck)}
    ${tile2('Andere Sportarten', s.alt)}${tile2('Einheiten gesamt', s.sessions)}
    ${tile2('Trainingszeit', s.time >= 3600 ? `${fmtNum(s.time / 3600, 1)}<small>Std.</small>` : fmtMin(s.time))}${tile2('Serie (Wochen)', `${s.streak}<small>Rekord ${s.bestStreak}</small>`)}
    ${tile2('Am Stück gelaufen', s.maxCont ? fmtMin(s.maxCont) : '–')}${tile2('Beste Ø-Pace', isFinite(s.bestPace) ? fmtPace(s.bestPace) + '<small>/km</small>' : '–')}</div>`;
  html += pushSection() + testSection() + pulseSection();
  html += `<div class="card chartcard"><b>Trainingsminuten pro Woche</b><div class="legend"><span><i class="sw" style="background:var(--run)"></i>Laufen</span><span><i class="sw" style="background:var(--kraft)"></i>Kraft</span><span><i class="sw" style="background:var(--neck)"></i>Nacken</span><span><i class="sw" style="background:var(--alt)"></i>Anderer Sport</span></div><div class="readout" id="ro-min"></div>${stackChart(wd)}<div class="tiny muted">Kalenderwochen – tippe auf eine Woche für Details.</div></div>`;
  html += `<div class="card chartcard"><b>Lauf-Kilometer pro Woche</b><div class="readout" id="ro-km"></div>${kmChart(wd)}<div class="tiny muted">Kalenderwochen – tippe auf eine Woche für Details.</div></div>`;
  html += `<h2>Abzeichen <span class="muted small">${BADGES.filter(b => S.badges[b.id]).length} von ${BADGES.length}</span></h2><div class="badges">${BADGES.map(b => `<button class="badge ${S.badges[b.id] ? '' : 'locked'}" data-act="badge" data-id="${b.id}"><span class="e">${b.icon}</span><span>${esc(b.name)}</span></button>`).join('')}</div>`;
  html += `<h2>Verlauf</h2>${historyList()}`;
  return html;
};
// Testwerte: erster gegen letzten Test
function testSection() {
  if (!S.tests.length) return `<h2>Testwerte</h2><p class="small muted">Noch kein Test gemacht. Der Kraft-Test dauert knapp 10 Minuten und ist dein Ausgangswert für später.</p><button class="btn small ghost" data-act="tests">Zum Testtraining</button>`;
  const row = (kind, key, k, icon, name, fmt, unit) => {
    const v = S.tests.filter(t => t.kind === kind && t[key] != null); if (!v.length) return '';
    const a = v[0], b = v[v.length - 1];
    return `<div class="item flat ${k}"><div class="item-ic">${icon}</div><div class="item-main"><b>${name}</b><span>${v.length > 1 ? `erster Test: ${fmt(a[key])} ${unit}` : `Ausgangswert vom ${fmtDay(new Date(a.at))}`}</span></div><span class="item-val">${fmt(b[key])}<small>${unit}</small></span></div>`;
  };
  return `<h2>Testwerte</h2>${row('run', 'contSec', 'k-run', IC.run, 'Locker am Stück', fmtDur, 'Min.')}${row('kraft', 'push', 'k-kraft', IC.kraft, 'Liegestütze', x => x, 'Stück')}${row('kraft', 'plank', 'k-kraft', IC.kraft, 'Unterarmstütz', x => x, 'Sek.')}${row('kraft', 'side', 'k-kraft', IC.kraft, 'Seitstütz', x => x, 'Sek.')}${row('kraft', 'neck', 'k-neck', IC.neck, 'Nacken-Halten', x => x, 'Sek.')}
    <button class="linkbtn" data-act="tests">${IC.stats} Test wiederholen</button>`;
}
function pushSection() {
  const l = pushLevelOf(), P = PUSH_LEVELS[l];
  const hist = S.logs.filter(x => x.sets && x.sets.some(y => y.id === 'push')).slice(-5).reverse();
  const steps = PUSH_LEVELS.map((p, i) => `<i class="${i < l ? 'past' : i === l ? 'cur' : ''}" style="height:${24 + i * 8}%"></i>`).join('');
  return `<h2>Liegestütze</h2><div class="pushcard"><div class="ladder" role="img" aria-label="Stufe ${l + 1} von ${PUSH_LEVELS.length}">${steps}</div><div><div class="date-line">Stufe ${l + 1} von ${PUSH_LEVELS.length}</div><b class="push-name">${esc(P.name)}</b><div class="small muted">Ziel: 3 Sätze mit ${P.lo}–${P.hi} Wiederholungen. Schaffst du überall ${P.hi}, geht es eine Stufe höher.</div></div></div>
    ${hist.length ? hist.map(x => { const ps = x.sets.filter(y => y.id === 'push'); return `<div class="item k-kraft" data-act="open-log" data-id="${x.id}"><div class="item-ic">${IC.kraft}</div><div class="item-main"><b>${esc(PUSH_LEVELS[ps[0].lvl].name)}</b><span>${fmtDate(new Date(x.date))}, Ziel ${ps[0].lo}–${ps[0].hi}</span></div><span class="item-val">${ps.map(y => y.reps).join('/')}<small>Wdh.</small></span></div>`; }).join('') : '<p class="small muted">Noch keine Sätze aufgezeichnet – deine erste Kraft-Einheit zählt.</p>'}`;
}
function logRow(l) {
  const alt = l.type === 'alt', k = l.type === 'run' ? 'k-run' : l.type === 'nacken' ? 'k-neck' : alt ? 'k-alt' : 'k-kraft';
  const i = alt ? `<span class="emo">${esc(l.icon || '✨')}</span>` : l.type === 'run' ? IC.run : l.type === 'nacken' ? IC.neck : IC.kraft;
  const bonus = alt && !(l.planItem && S.items[l.planItem] && S.items[l.planItem].log === l.id);
  const val = l.type === 'run' && l.distanceM ? `${fmtKm(l.distanceM, 1)}<small>km</small>` : `${Math.round((l.durationSec || 0) / 60)}<small>Min.</small>`;
  return `<div class="item ${k}" data-act="open-log" data-id="${l.id}"><div class="item-ic">${i}</div><div class="item-main"><b>${esc(l.title)}${bonus ? '<span class="tag">Bonus</span>' : ''}</b><span>${fmtDate(new Date(l.date))}${FEEL[l.feel] ? ' ' + FEEL[l.feel].e : ''}${l.hr ? ` Puls ${l.hr.avg}` : ''}</span></div><span class="item-val">${val}</span></div>`;
}
function historyList() {
  if (!S.logs.length) return `<p class="muted">Noch keine Einheiten – dein erster Eintrag erscheint hier.</p>`;
  const logs = [...S.logs].sort((a, b) => b.date.localeCompare(a.date));
  let html = '', lastM = '';
  for (const l of logs.slice(0, 80)) {
    const d = new Date(l.date), m = `${MON_FULL[d.getMonth()]} ${d.getFullYear()}`;
    if (m !== lastM) { html += `<div class="month">${m}</div>`; lastM = m; }
    html += logRow(l);
  }
  return html;
}
/* Karte: Die Bilder kommen von OpenStreetMap, mehr braucht es dafür nicht. Dessen Regeln (operations.osmfoundation.org/policies/tiles):
   Quelle sichtbar auf der Karte nennen, nur Bilder holen, die gerade zu sehen sind, nichts auf Vorrat, Absender (Referer) nicht unterdrücken.
   Ohne Netz oder mit ausgeschalteten Kartenbildern bleibt die Linie. */
const TILE_URL = 'https://tile.openstreetmap.org', TILE = 256;
const MAP_PRIVACY = 'Die Kartenbilder kommen von OpenStreetMap. Dort sieht man deine IP-Adresse, die Adresse dieser App und welchen Ausschnitt du ansiehst, also ungefähr, wo du läufst. Strecke, Zeiten und Puls bleiben auf deinem iPhone.';
const tilesOn = () => !S.profile || S.profile.map !== false;
// Mercator: ganze Welt = 0 bis 1
const worldX = lon => (lon + 180) / 360, worldY = lat => { const s = Math.sin(clamp(lat, -85, 85) * Math.PI / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
class TrackMap {
  constructor(el, pts, { live = false, big = false } = {}) {
    Object.assign(this, { el, pts, live, big, follow: live, z: 16, x: null, y: null, me: null, spot: null, n: -1, tiles: new Map(), want: [], idle: 0, raf: 0 });
    const btn = (act, label, body, extra = '') => `<button data-act="${act}" ${extra} aria-label="${label}">${body}</button>`;
    el.classList.remove('tiles');
    el.innerHTML = `<div class="mt"></div><svg class="ml" role="img" aria-label="${live ? 'Deine Strecke bis jetzt' : 'Gelaufene Strecke'}"><g><path class="rc"/><path class="rt"/></g><circle class="ma"/><circle class="rs" r="6.5"/><circle class="re" r="6.5"/><circle class="me" r="8"/></svg><div class="mw"></div>
      ${tilesOn() ? '<a class="mc" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" data-act="map-info">© OpenStreetMap-Mitwirkende</a>' : ''}
      <div class="mz">${big ? btn('map-zoom', 'Näher', '+', 'data-d="1"') + btn('map-zoom', 'Weiter weg', '−', 'data-d="-1"') + btn('map-home', live ? 'Zurück zu meiner Position' : 'Ganze Strecke', live ? IC.here : IC.fit) : btn('map-open', 'Karte groß anzeigen', IC.big)}</div>${live && !big ? '<div class="mup"><b class="tn" id="r-up">–</b> Höhenmeter</div>' : ''}`;
    this.box = el.querySelector('.mt'); this.svg = el.querySelector('.ml');
    if (big) this.touch();
    if (window.ResizeObserver) new ResizeObserver(() => { if (el.isConnected) this.refresh(); }).observe(el); // meldet auch die erste Größe
    else this.refresh();
  }
  // Ausschnitt in Bildpunkten: k = Breite der Welt, l und t = linke obere Ecke, z = Stufe der Bilder, s = Kantenlänge eines Bildes
  view() {
    const W = this.el.clientWidth, H = this.el.clientHeight; if (!W || !H || this.x == null) return null;
    const k = TILE * 2 ** this.z, z = clamp(Math.round(this.z), 3, 19);
    return { W, H, k, l: this.x * k - W / 2, t: this.y * k - H / 2, z, s: k / 2 ** z };
  }
  center(lat, lon) { this.x = worldX(lon); this.y = worldY(lat); }
  fit() { // ganze Strecke zeigen
    const P = this.pts.filter(Boolean), W = this.el.clientWidth - 60, H = this.el.clientHeight - 64; if (!P.length || W < 1 || H < 1) return;
    const X = P.map(p => worldX(p[1])), Y = P.map(p => worldY(p[0])), span = a => { let lo = 1, hi = 0; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } return [(lo + hi) / 2, Math.max(hi - lo, 1e-9)]; };
    const [x, w] = span(X), [y, h] = span(Y);
    Object.assign(this, { x, y, z: clamp(Math.log2(Math.min(W / w, H / h) / TILE), 3, 17) });
  }
  refresh() { // neue Größe, wieder online, große Karte geschlossen
    for (const [k, T] of this.tiles) if (T.state === 'bad') this.tiles.delete(k); // gleich noch einmal versuchen
    if (!this.live && !this.moved) this.fit();
    if (this.live && this.follow && this.me) this.center(this.me.lat, this.me.lon);
    this.draw(); this.fill();
  }
  fix(g) { // neue Position
    if (g.lat == null) { this.say(g.err || 'Suche GPS-Signal …'); return; }
    if (this.me && g.acc > 100) return;
    this.me = { lat: g.lat, lon: g.lon, acc: g.acc || 0 }; if (this.follow || this.x == null) this.center(g.lat, g.lon);
    this.say(''); this.draw(); this.fill();
  }
  home() { this.follow = this.live; this.moved = false; this.z = 16; this.refresh(); }
  step(d) { this.zoom(Math.round(this.z + d) - this.z); this.draw(); this.fill(); }
  zoom(d, px, py) { // der Punkt unter den Fingern bleibt, wo er ist
    const V = this.view(); if (!V) return;
    const z = clamp(this.z + d, 3, 19), f = 1 / V.k - 1 / (TILE * 2 ** z);
    this.x += ((px ?? V.W / 2) - V.W / 2) * f; this.y += ((py ?? V.H / 2) - V.H / 2) * f; this.z = z; this.moved = true;
  }
  say(t) { const w = this.el.querySelector('.mw'); if (w && w.textContent !== t) w.textContent = t; }
  line() {
    const R = TILE * 65536; let d = '', pen = false; this.n = this.pts.length; this.a = this.b = null;
    for (const p of this.pts) {
      if (!p) { pen = false; continue; }
      const x = worldX(p[1]), y = worldY(p[0]); if (!this.a) { this.a = p; this.ox = x; this.oy = y; } this.b = p;
      d += `${pen ? 'L' : 'M'}${((x - this.ox) * R).toFixed(2)},${((y - this.oy) * R).toFixed(2)}`; pen = true;
    }
    this.svg.querySelectorAll('path').forEach(e => e.setAttribute('d', d));
  }
  draw() {
    const V = this.view(); if (!V) return;
    for (const T of this.tiles.values()) {
      const s = V.k / 2 ** T.z, a = Math.round(T.x * s - V.l), b = Math.round(T.y * s - V.t);
      Object.assign(T.img.style, { width: Math.round((T.x + 1) * s - V.l) - a + 'px', height: Math.round((T.y + 1) * s - V.t) - b + 'px', transform: `translate3d(${a}px,${b}px,0)`, zIndex: T.z === V.z ? 2 : 1 });
    }
    if (this.n !== this.pts.length) this.line();
    const put = (c, lat, lon, r) => { const e = this.svg.querySelector(c); e.style.display = lat == null ? 'none' : ''; if (lat == null) return; e.setAttribute('cx', (worldX(lon) * V.k - V.l).toFixed(1)); e.setAttribute('cy', (worldY(lat) * V.k - V.t).toFixed(1)); if (r != null) e.setAttribute('r', r.toFixed(1)); };
    if (this.a) this.svg.querySelector('g').setAttribute('transform', `translate(${(this.ox * V.k - V.l).toFixed(2)} ${(this.oy * V.k - V.t).toFixed(2)}) scale(${V.k / (TILE * 65536)})`);
    const A = this.a || [], B = !this.live && this.b || [], M = this.spot || this.me || {}, r = this.me ? this.me.acc / (40075017 * Math.cos(this.me.lat * Math.PI / 180) / V.k) : 0;
    const near = B[0] != null && Math.hypot(worldX(A[1]) - worldX(B[1]), worldY(A[0]) - worldY(B[0])) * V.k < 9; // Runde: Start als Ring um das Ziel
    put('.rs', A[0], A[1], near ? 11 : 6.5); put('.re', B[0], B[1]); put('.me', M.lat, M.lon); put('.ma', r > 14 ? this.me.lat : null, r > 14 ? this.me.lon : null, r);
    const h = this.el.querySelector('[data-act="map-home"]'); if (h) h.classList.toggle('on', this.live ? this.follow : !this.moved);
  }
  soon() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); clearTimeout(this.idle); this.idle = setTimeout(() => this.fill(), 120); }
  fill() { // nur was zu sehen ist, beim Schieben erst nach einer kurzen Pause
    clearTimeout(this.idle); const V = this.view(); if (!V || !tilesOn() || !this.el.isConnected) return;
    const n = 2 ** V.z, now = Date.now(); this.want = [];
    for (let x = Math.max(0, Math.floor(V.l / V.s)); x < n && x * V.s < V.l + V.W; x++) for (let y = Math.max(0, Math.floor(V.t / V.s)); y < n && y * V.s < V.t + V.H; y++) {
      const key = `${V.z}/${x}/${y}`, old = this.tiles.get(key); this.want.push(key);
      if (old && !(old.state === 'bad' && now - old.at > 20000)) continue;
      if (old) this.tiles.delete(key);
      const img = new Image(), T = { z: V.z, x, y, img, at: now, state: '' }; this.tiles.set(key, T);
      img.alt = ''; img.decoding = 'async'; img.draggable = false;
      img.onload = () => { T.state = 'ok'; img.className = 'ok'; this.sweep(); };
      img.onerror = () => { T.state = 'bad'; img.remove(); this.sweep(); };
      img.src = `${TILE_URL}/${key}.png`; this.box.append(img);
    }
    this.draw(); this.sweep();
  }
  sweep() { // alte Bilder erst wegnehmen, wenn die neuen da sind
    const W = this.want.map(k => this.tiles.get(k)), done = W.every(T => T && T.state), keep = new Set(this.want);
    for (const [k, T] of this.tiles) if (!keep.has(k) && (done || this.tiles.size > 90)) { T.img.onload = T.img.onerror = null; if (!T.state) T.img.removeAttribute('src'); T.img.remove(); this.tiles.delete(k); }
    this.el.classList.toggle('tiles', [...this.tiles.values()].some(T => T.state === 'ok'));
    if (W.length) this.say(W.every(T => T && T.state === 'bad') ? 'Karte nicht erreichbar, nur deine Linie' : '');
  }
  touch() { // schieben mit einem Finger, zoomen mit zweien oder doppelt tippen
    const el = this.el, P = new Map(); let g = null, tap = null, still = true;
    const grip = () => { const a = [...P.values()]; return { x: mean(a.map(p => p[0])), y: mean(a.map(p => p[1])), r: a.length > 1 ? Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) : 0 }; };
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('button, a')) return;
      try { el.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
      if (!P.size) still = true; P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size > 1) still = false; g = grip();
    });
    el.addEventListener('pointermove', e => {
      if (!P.has(e.pointerId)) return;
      P.set(e.pointerId, [e.clientX, e.clientY]); const b = grip(), V = this.view(), r = el.getBoundingClientRect(); if (!V) return;
      if (still && Math.hypot(b.x - g.x, b.y - g.y) < 6) return;
      still = false; const two = g.r && b.r;
      if (!(this.follow && two)) { this.x -= (b.x - g.x) / V.k; this.y -= (b.y - g.y) / V.k; this.follow = false; this.moved = true; } // zwei Finger zoomen, ohne die Position zu verlieren
      if (two) this.zoom(Math.log2(b.r / g.r), this.follow ? undefined : b.x - r.left, this.follow ? undefined : b.y - r.top);
      g = b; this.soon();
    });
    const up = e => {
      if (!P.delete(e.pointerId)) return;
      if (P.size) { g = grip(); return; }
      if (still && e.type === 'pointerup') {
        const r = el.getBoundingClientRect(), t = { at: e.timeStamp, x: e.clientX, y: e.clientY };
        if (tap && t.at - tap.at < 350 && Math.hypot(t.x - tap.x, t.y - tap.y) < 30) { this.zoom(1, this.follow ? undefined : t.x - r.left, this.follow ? undefined : t.y - r.top); this.draw(); tap = null; } else tap = t;
      }
      this.fill();
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
}
const MAP = {
  small: null, big: null, // in der Seite und groß darüber
  start() { const el = document.getElementById('r-map'), st = RUN.st; if (!el || !st) return; this.small = new TrackMap(el, st.pts, { live: true }); this.last(this.small); this.live(); },
  last(m) { const p = RUN.gps.lat == null ? RUN.st.pts.filter(Boolean).pop() : null; if (p) m.fix({ lat: p[0], lon: p[1], acc: 10 }); }, // nach einer Unterbrechung: dort weiter, wo die Strecke endet
  live() { const m = this.big || this.small; if (m && m.live && !POCKET.on && !document.hidden) m.fix(RUN.gps); },
  show(el, pts) { if (!el) return; el.innerHTML = '<div class="map still" data-act="map-open"></div><div class="legend"><span><i class="sw" style="background:var(--good)"></i>Start</span><span><i class="sw" style="background:var(--paper)"></i>Ziel</span></div>'; this.small = new TrackMap(el.firstChild, pts); },
  open() {
    if (this.big || !this.small) return;
    const m = this.small, d = document.createElement('div'), cell = (id, l) => `<div><div class="v tn" id="${id}">–</div><div class="l">${l}</div></div>`, back = `<button class="iconbtn" data-act="map-close" aria-label="Zurück">${IC.back}</button>`;
    d.className = 'bigmap'; d.id = 'bigmap';
    d.innerHTML = m.live
      ? `<div class="bm-top" id="m-card">${back}<div class="bm-main"><div class="bm-label" id="m-label"></div>${RUN.st.segs ? '<div class="bar thin"><i id="m-bar"></i></div>' : ''}</div><div class="bm-big tn" id="m-big"></div></div><div class="map"></div>
        <div class="bm-foot"><div class="bm-stats">${cell('m-time', 'Zeit') + cell('m-dist', 'Kilometer') + cell('m-cur', 'Aktuell /km') + cell('m-up', 'Höhenmeter')}</div><div class="run-ctrl" id="m-ctrl">${runCtrlHtml()}</div></div>`
      : `<div class="bm-top">${back}<div class="tb-title">Strecke</div><div class="tb-right"></div></div><div class="map"></div>`;
    document.body.appendChild(d); if (m.live) RUN.updateUI(); // erst die Texte, dann steht die Größe der Karte fest
    this.big = new TrackMap(d.querySelector('.map'), m.pts, { live: m.live, big: true });
    if (m.live) { this.last(this.big); this.live(); } else this.big.spot = m.spot;
  },
  close() { if (!this.big) return; clearTimeout(this.big.idle); this.big = null; const d = document.getElementById('bigmap'); if (d) d.remove(); this.refresh(); this.live(); },
  refresh() { for (const m of [this.small, this.big]) if (m && m.el.isConnected) m.refresh(); },
};
async function loadRoute(id) {
  const el = document.getElementById('route'), l = S.logs.find(x => x.id === id); if (!el || !l) return;
  let pts = null; try { pts = await Store.get('track:' + id); } catch (e) { el.innerHTML = '<p class="muted small">Strecke konnte nicht geladen werden.</p>'; return; }
  if (!el.isConnected) return;
  if (!pts || pts.filter(Boolean).length < 2) el.innerHTML = '<p class="muted small">Keine Streckendaten.</p>'; else MAP.show(el, pts);
  const box = document.getElementById('alt'); if (box) { const C = climbOf(pts || []); box.innerHTML = climbSection(l, C); if (C) bindAlt(C); }
}

/* Höhenmeter: Die Höhe aus dem GPS schwankt um einige Meter. Deshalb erst über 45 m Strecke mitteln, dann nur An- und Abstiege zählen,
   die größer sind als das 1,5-Fache der Ungenauigkeit (tests/hoehe.js rechnet das mit nachgestelltem Rauschen nach). Pausen zählen nicht als Anstieg. */
function climbOf(pts, acc = 6) {
  const parts = [], reach = 45, need = clamp(acc * 1.5, 3, 15); let d = 0, q = null, part = null, n = 0;
  for (const p of pts) {
    if (!p) { q = part = null; continue; }
    if (q) d += dist({ lat: q[0], lon: q[1] }, { lat: p[0], lon: p[1] });
    q = p; if (p.length < 4) continue;
    if (!part) parts.push(part = []);
    part.push([d, p[3], p]); n++;
  }
  if (n < 10) return null;
  const line = parts.map(P => P.map(([at, v, p], i) => {
    let s = v * (reach + 1), w = reach + 1;
    for (const dir of [-1, 1]) for (let j = i + dir; j >= 0 && j < P.length && Math.abs(P[j][0] - at) <= reach; j += dir) { const k = reach + 1 - Math.abs(P[j][0] - at); s += P[j][1] * k; w += k; }
    return [at, s / w, p];
  }));
  let up = 0, down = 0, dir = 0, base = 0, ext = 0, lo = 0, hi = 0, off = 0, prev = null, top = -Infinity, low = Infinity;
  for (const P of line) {
    if (prev != null) off += prev - P[0][1]; else base = ext = lo = hi = P[0][1];
    for (const [, v] of P) {
      const a = v + off; top = Math.max(top, v); low = Math.min(low, v);
      if (!dir) { lo = Math.min(lo, a); hi = Math.max(hi, a); if (a - lo >= need) { dir = 1; base = lo; ext = a; } else if (hi - a >= need) { dir = -1; base = hi; ext = a; } }
      else if ((a - ext) * dir > 0) ext = a;
      else if ((ext - a) * dir >= need) { if (dir > 0) up += ext - base; else down += base - ext; dir = -dir; base = ext; ext = a; }
    }
    prev = P[P.length - 1][1];
  }
  if (dir > 0) up += ext - base; if (dir < 0) down += base - ext;
  return { up, down, top, low, line, len: d };
}
const climbText = st => {
  const C = st.alt && st.alt.k ? climbOf(st.pts, st.alt.acc / st.alt.k) : null; if (!C) return '';
  const u = Math.round(C.up), d = Math.round(C.down);
  return `<p class="small muted" style="margin:6px 0 0">${u || d ? `Etwa ${u} Höhenmeter bergauf, ${d} bergab` : 'Flache Strecke, keine Höhenmeter'}</p>`;
};
function climbSection(l, C) {
  return `<h2>Höhenmeter</h2><div class="grid3" style="margin-top:0">${big('Bergauf', fmtNum(l.up), 'm')}${big('Bergab', fmtNum(l.down || 0), 'm')}${C ? big('Höchster Punkt', fmtNum(Math.round(C.top)), 'm') : ''}</div>${C ? altChart(C) : ''}`;
}
const ALT = { W: 340, H: 150, l: 34, r: 8, t: 14, b: 22 };
function altScale(C) { // mindestens 30 m hoch, sonst sieht flaches Gelände bergig aus
  const step = [10, 20, 50, 100, 200, 500, 1000].find(s => Math.ceil(C.top / s) - Math.floor(C.low / s) <= 4) || 2000, lo = Math.floor(C.low / step) * step, hi = Math.max(Math.ceil(C.top / step) * step, lo + 3 * step), len = Math.max(C.len, 1), A = ALT;
  return { step, lo, hi, X: d => A.l + d / len * (A.W - A.l - A.r), Y: v => A.H - A.b - (v - lo) / (hi - lo) * (A.H - A.t - A.b) };
}
function altChart(C) {
  const A = ALT, Z = altScale(C), km = C.len / 1000, stepX = [0.2, 0.5, 1, 2, 5, 10, 20, 50].find(s => km / s <= 6) || 100, foot = A.H - A.b, all = C.line.reduce((a, P) => a + P.length, 0), every = Math.ceil(all / 300);
  let g = '', d = '', f = '';
  for (let v = Z.lo; v <= Z.hi; v += Z.step) g += `<line x1="${A.l}" x2="${A.W - A.r}" y1="${Z.Y(v).toFixed(1)}" y2="${Z.Y(v).toFixed(1)}" class="${v === Z.lo ? 'base' : 'grid'}"/><text x="${A.l - 6}" y="${(Z.Y(v) + 3.5).toFixed(1)}" class="ytick">${fmtNum(v)}</text>`;
  for (let i = 0; i * stepX <= km + 1e-9; i++) g += `<text x="${Z.X(i * stepX * 1000).toFixed(1)}" y="${A.H - 6}" class="xtick">${fmtNum(i * stepX, stepX < 1 ? 1 : 0)}</text>`;
  for (const P of C.line) {
    const L = P.filter((x, i) => i % every === 0 || i === P.length - 1 || x[1] === C.top).map(x => `${Z.X(x[0]).toFixed(1)},${Z.Y(x[1]).toFixed(1)}`); if (L.length < 2) continue;
    d += 'M' + L.join('L'); f += `M${Z.X(P[0][0]).toFixed(1)},${foot}L${L.join('L')}L${Z.X(P[P.length - 1][0]).toFixed(1)},${foot}Z`;
  }
  return `<div class="hrc"><div class="readout" id="alt-ro">Tippe auf die Linie für die Stelle auf der Karte.</div><svg viewBox="0 0 ${A.W} ${A.H}" class="chart" id="alt-svg" role="img" aria-label="Höhenprofil: tiefster Punkt ${Math.round(C.low)}, höchster Punkt ${Math.round(C.top)} Meter">${g}<path d="${f}" class="afill"/><path d="${d}" class="hline"/><line id="alt-x" class="cross" y1="${A.t}" y2="${foot}" x1="0" x2="0" visibility="hidden"/><circle id="alt-d" r="5" class="hdot" visibility="hidden"/></svg><div class="tiny muted">Meter Höhe, unten die Kilometer seit dem Start. Das GPS misst die Höhe nur ungefähr.</div></div>`;
}
function bindAlt(C) {
  const svg = document.getElementById('alt-svg'), Z = altScale(C), all = C.line.flat(); if (!svg) return;
  const show = e => {
    const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * ALT.W, q = all.reduce((a, b) => (Math.abs(Z.X(b[0]) - x) < Math.abs(Z.X(a[0]) - x) ? b : a)), L = document.getElementById('alt-x'), D = document.getElementById('alt-d'), m = MAP.small;
    L.setAttribute('x1', Z.X(q[0])); L.setAttribute('x2', Z.X(q[0])); D.setAttribute('cx', Z.X(q[0])); D.setAttribute('cy', Z.Y(q[1])); [L, D].forEach(el => el.setAttribute('visibility', 'visible'));
    setHtml('alt-ro', `<b>${fmtNum(Math.round(q[1]))} m</b> bei Kilometer ${fmtNum(q[0] / 1000, 1)}`);
    if (m && !m.live) { m.spot = { lat: q[2][0], lon: q[2][1] }; m.draw(); }
  };
  svg.addEventListener('pointerdown', show); svg.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'mouse') show(e); });
}
function splitRows(splits) {
  const fast = Math.min(...splits);
  return splits.map((s, i) => `<div class="split"><span class="muted">km ${i + 1}</span><div class="sb"><i style="width:${Math.round(fast / s * 100)}%"></i></div><span class="num" style="text-align:right">${fmtPace(s)}</span></div>`).join('');
}
VIEWS.log = function viewLog({ id }) {
  const l = S.logs.find(x => x.id === id);
  if (!l) return topbar('Eintrag') + '<p class="muted">Eintrag nicht gefunden.</p>';
  const isRun = l.type === 'run', d = new Date(l.date);
  const alt = l.type === 'alt';
  let html = topbar(isRun ? 'Lauf' : l.type === 'nacken' ? 'Nacken-Pause' : alt ? 'Anderer Sport' : 'Kraft-Einheit');
  html += `<div class="card hero ${isRun ? 'k-run' : l.type === 'nacken' ? 'k-neck' : alt ? 'k-alt' : 'k-kraft'}"><div class="small muted">${fmtDate(d)}, ${fmtClock(d)} Uhr${l.manual ? ', nachgetragen' : ''}</div><h3 class="hero-title">${alt ? esc(l.icon) + ' ' : ''}${esc(l.title)}</h3>`;
  html += alt
    ? `<div class="grid3">${big('Dauer', fmtDur(l.durationSec))}${big('Intensität', INT[l.intensity] || '–')}${l.distanceM ? big('Distanz', fmtKm(l.distanceM, 1), 'km') : big('Gefühl', FEEL[l.feel] ? FEEL[l.feel].e : '–')}</div>`
    : isRun
    ? `<div class="grid3">${big('Distanz', l.distanceM ? fmtKm(l.distanceM) : '–', 'km')}${big('Zeit', fmtDur(l.durationSec))}${big('Ø Pace', l.distanceM >= 200 ? fmtPace(l.durationSec / (l.distanceM / 1000)) : '–:–', '/km')}</div>`
    : `<div class="grid3">${big('Dauer', fmtDur(l.durationSec))}${big('Übungen', l.exercises != null ? l.exercises : '–')}${big('Gefühl', FEEL[l.feel] ? FEEL[l.feel].e : '–')}</div>`;
  html += `</div>`;
  if (alt) {
    const it = l.planItem && S.items[l.planItem] && S.items[l.planItem].log === l.id ? findItem(l.planItem) : null;
    if (it) html += `<div class="card"><div class="small muted">Zählt als Ersatz für</div><b>${esc(itemShort(it))}</b><div class="small muted">${fmtDate(it.date)}, Woche ${wkNo(it.w)}</div><button class="btn small ghost" style="margin-top:10px" data-act="alt-unlink" data-id="${l.id}">Nur als Bonus werten</button></div>`;
    else { const open = openItemsAround(d); html += `<div class="card"><b>Bonus-Einheit</b><p class="small muted" style="margin:4px 0 0">Zählt in Statistik und Abzeichen.${open.length ? ' Du kannst sie auch als Ersatz für eine offene Einheit dieser Woche werten.' : ''}</p>${open.length ? `<button class="btn small ghost" style="margin-top:10px" data-act="alt-link" data-id="${l.id}">${IC.swap} Als Ersatz werten</button>` : ''}</div>`; }
  }
  if (isRun && l.hasTrack) html += `<div id="route"><p class="muted small">Strecke wird geladen …</p></div>`;
  if (isRun && l.splits && l.splits.length) html += `<h2>Kilometerzeiten</h2><div class="card">${splitRows(l.splits)}</div>`;
  if (isRun && l.maxContSec) html += `<p class="small muted">Längster Abschnitt ohne Gehpause: ${fmtMin(l.maxContSec)}</p>`;
  if (isRun && l.up != null) html += `<div id="alt"></div>`;
  html += hrSection(l);
  if (l.sets && l.sets.length) {
    const ps = l.sets.filter(x => x.id === 'push'), rs = l.sets.filter(x => x.id === 'row');
    html += `<h2>Sätze</h2>${ps.length ? `<div class="li"><b>${esc(PUSH_LEVELS[ps[0].lvl].name)}</b><br><span class="muted">${ps.map(x => x.reps).join(', ')} Wiederholungen, Ziel ${ps[0].lo}–${ps[0].hi}</span></div>` : ''}${rs.length ? `<div class="li"><b>Einarmiges Rudern</b><br><span class="muted">${rs.map(x => x.reps).join(', ')} Wiederholungen je Seite</span></div>` : ''}`;
  }
  const tv = l.test && S.tests.find(t => t.id === l.id);
  if (tv) html += `<h2>Testwerte</h2><div class="li">${esc(testSummary(tv))}</div>`;
  if (isRun && l.result && l.result !== 'all') html += `<p class="small muted">${l.result === 'walk' ? 'Geschafft mit Extra-Pausen.' : 'Nicht alle Laufabschnitte geschafft.'}</p>`;
  if (l.feel || l.note) html += `<div class="card">${FEEL[l.feel] ? `<b>${FEEL[l.feel].e} ${FEEL[l.feel].t}</b>` : ''}${l.note ? `<p class="muted" style="margin:6px 0 0">${esc(l.note)}</p>` : ''}</div>`;
  html += `<button class="btn ghost danger" style="margin-top:18px" data-act="del-log" data-id="${l.id}">${IC.trash} Eintrag löschen</button>`;
  return html;
};

/* ------------------------------------------------------------------ */
/* Withings-Uhr: Werte einlesen und zuordnen                           */
/* ------------------------------------------------------------------ */
// Weg der Werte: Uhr > Withings-App > Apple Health > Kurzbefehl > Zwischenablage > App.
// Text aus dem Kurzbefehl: alle Pulswerte untereinander, danach alle Zeitpunkte. Ebenfalls möglich: Wert und Zeitpunkt je Zeile.
// Zusätzlich Schlaf: Zeilen SCHLAFART, SCHLAFVON und SCHLAFBIS, darunter jeweils die Liste.
const CUT = 'Puls holen', MINUTE = 60e3;
const WATCH = { res: null };
const OUT = { open: url => { location.href = url; } }; // andere App öffnen
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const median = a => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const MONTH_KEY = { jan: 0, feb: 1, mär: 2, mar: 2, apr: 3, mai: 4, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, okt: 9, oct: 9, nov: 10, dez: 11, dec: 11 };
// Zeitpunkt in einer Zeile: ISO oder wie das iPhone ihn auf Deutsch schreibt („22.12.2026, 17:31“, „22. Dez. 2026 um 17:31“). Ergebnis: [Zeit, Fundstelle]
function stampIn(s) {
  let m = /(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::\d\d(?:[.,]\d+)?)?(Z|[+-]\d\d:?\d\d)?/.exec(s);
  if (m) return [m[6] ? Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00${m[6].replace(/^([+-]\d\d):?(\d\d)$/, '$1:$2')}`) : +new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]), m[0]];
  m = /(\d{1,2})\.\s?(?:(\d{1,2})\.|([A-Za-zä]{3,9})\.?)\s?(\d{4}|\d\d)\D{1,6}(\d{1,2}):(\d\d)(?::\d\d)?\s?([AP]M)?/i.exec(s);
  if (!m) return null;
  const mo = m[2] ? m[2] - 1 : MONTH_KEY[m[3].slice(0, 3).toLowerCase()], h = m[7] ? (+m[5] % 12) + (/p/i.test(m[7]) ? 12 : 0) : +m[5];
  return mo == null ? null : [+new Date(m[4].length === 2 ? 2000 + +m[4] : +m[4], mo, +m[1], h, +m[6]), m[0]];
}
// Alle Zeitpunkte und alle übrigen Zahlen der Zeilen, jeweils der Reihe nach
function tokens(lines) {
  const times = [], vals = [];
  for (let l of lines) {
    let rest = ''; for (let t; (t = stampIn(l));) { const i = l.indexOf(t[1]); rest += l.slice(0, i) + ' '; times.push(t[0]); l = l.slice(i + t[1].length); }
    for (const m of (rest + l).matchAll(/\d+(?:[.,]\d+)?/g)) vals.push(parseFloat(m[0].replace(',', '.')));
  }
  return { times, vals };
}
function readWatch(text) {
  const lines = String(text || '').replace(/[\u00a0\u2009\u202f]/g, ' ').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const sec = { PULS: [], ZEIT: [], SCHLAFART: [], SCHLAFVON: [], SCHLAFBIS: [] }, fail = (err, more) => ({ err, more, lines });
  let cur = 'PULS';
  for (const l of lines) {
    const k = l.toUpperCase().replace(/[^A-Z]/g, '');
    if (sec[k] && !/\d/.test(l)) cur = k; else if (!/^(LAEUFT|ENDE)\b/i.test(l)) sec[cur].push(l);
  }
  const { times, vals } = tokens([...sec.PULS, ...sec.ZEIT]);
  if (!vals.length && !times.length) return fail(lines.length > 3 && cur === 'PULS' ? 'fremd' : 'leer');
  if (!times.length || !vals.length) return fail('fremd');
  if (vals.length !== times.length) return fail('anzahl', [vals.length, times.length]);
  const now = Date.now(); let raw = vals.map((v, i) => [times[i], v]).filter(([t]) => t > now - 62 * 864e5 && t < now + 10 * MINUTE);
  if (raw.length && median(raw.map(x => x[1])) < 5) raw = raw.map(([t, v]) => [t, v * 60]); // Schläge pro Sekunde
  const by = new Map(); // Mittel je Minute, egal wie dicht die Werte kommen
  for (const [t, v] of raw) if (v >= 30 && v <= 235) { const k = Math.floor(t / MINUTE) * MINUTE, x = by.get(k) || [0, 0]; by.set(k, [x[0] + v, x[1] + 1]); }
  if (!by.size) return fail('fremd');
  const A = tokens(sec.SCHLAFVON).times, B = tokens(sec.SCHLAFBIS).times, K = sec.SCHLAFART.join('\n').split(/\n|, /);
  const sleep = A.length !== B.length ? [] : A.map((a, i) => [a, B[i], K.length === A.length ? K[i] : ''])
    .filter(([a, b, k]) => b > a && b - a < 16 * 36e5 && !/wach|awake|bett|bed|^[02]$/i.test(k)).sort((x, y) => x[0] - y[0]);
  return { P: [...by].map(([t, [s, n]]) => [t, s / n]).sort((a, b) => a[0] - b[0]), sleep, count: raw.length };
}
// Im Trainingsmodus kommt in (fast) jeder Minute ein Wert, sonst misst die Uhr nur etwa alle 10 Minuten
function denseBlocks(P) {
  const out = [];
  for (const [t, v] of P) { const b = out[out.length - 1]; if (b && t - b.b <= 3 * MINUTE) { b.b = t; b.p.push([t, v]); } else out.push({ a: t, b: t, p: [[t, v]] }); }
  return out.map(b => ({ ...b, min: Math.round((b.b - b.a) / MINUTE) + 1 })).filter(b => b.min >= 8 && b.p.length >= b.min * 0.6);
}
// Nächte: Ruhepuls = Mittel des ruhigsten Drittels zwischen 0 und 6 Uhr, Schlaf = Minuten ohne Wachzeiten
const REST_TOP = 110; // darüber stimmt die Messung nicht oder es gehört ärztlich abgeklärt, für den Plan taugt der Wert in keinem Fall
const oddRest = v => (v ? `<div class="card note"><b>Ruhepuls ${v}? Miss bitte nach</b><p class="small muted" style="margin:6px 0 0">Das ist ungewöhnlich hoch, vielleicht misst die Uhr falsch. Leg zwei Finger ans Handgelenk, zähl 30 Sekunden und nimm mal zwei. Bleibt der Puls in Ruhe über 100, lass das ärztlich abklären. Kommen Brustschmerz, Atemnot oder starker Schwindel dazu, ruf die 112. Für den Plan zählt der Wert nicht.</p></div>` : '');
function nightsOf(P, sleep) {
  const N = {}, by = {}, S1 = {};
  for (const [t, v] of P) { const d = new Date(t); if (d.getHours() < 6) (by[ymd(d)] = by[ymd(d)] || []).push(v); }
  for (const [k, vs] of Object.entries(by)) if (vs.length >= 12) N[k] = { r: Math.round(mean([...vs].sort((a, b) => a - b).slice(0, Math.ceil(vs.length / 3)))), n: vs.length };
  for (const [a, b] of sleep) {
    const d = new Date(b), k = ymd(d); if (d.getHours() >= 15 || a < +addDays(day0(d), -1) + 18 * 36e5) continue; // Mittagsschlaf zählt nicht
    const x = S1[k] || (S1[k] = { s: 0, end: 0 }); x.s += Math.max(0, b - Math.max(a, x.end)); x.end = Math.max(x.end, b);
  }
  for (const [k, x] of Object.entries(S1)) if (x.s >= 60 * MINUTE) (N[k] = N[k] || {}).s = Math.round(x.s / MINUTE);
  for (const n of Object.values(N)) if (n.r > REST_TOP) { n.odd = n.r; delete n.r; delete n.n; } // zu hoch, um wahr zu sein: zählt nicht als Ruhepuls
  return N;
}
const isTimed = l => !!l.timed || (!l.manual && l.type !== 'alt'); // genaue Uhrzeit bekannt
const spanOf = l => (l.elapsedSec || l.durationSec || 0) * 1000;
// Text auswerten und den Einheiten zuordnen; gespeichert wird erst in applyWatch()
function digestWatch(text) {
  const R = readWatch(text); if (R.err) return R;
  const P = R.P, lo = P[0][0], hi = P[P.length - 1][0] + MINUTE, blocks = denseBlocks(P), used = new Set();
  Object.assign(R, { from: lo, to: hi, hits: [], miss: [], late: [], done: 0 });
  const logs = S.logs.filter(l => +new Date(l.date) + spanOf(l) > lo - 864e5 && +new Date(l.date) < Date.now()).sort((a, b) => a.date.localeCompare(b.date));
  for (const l of logs.filter(isTimed)) {
    const a = +new Date(l.date), b = a + spanOf(l), p = P.filter(([t]) => t + MINUTE / 2 >= a && t + MINUTE / 2 < b);
    if (b < lo || b - a < 3 * MINUTE) continue;
    blocks.forEach((x, i) => { if (Math.min(b, x.b + MINUTE) - Math.max(a, x.a) >= 0.5 * Math.min(b - a, x.min * MINUTE)) used.add(i); });
    if (p.length >= 3 && p.length * MINUTE >= (b - a) * 0.5) { if (!l.hr || l.hr.pts.length < p.length) R.hits.push({ l, a, p }); else R.done++; }
    else if (!l.hr && b > S.watch.until && (l.type === 'run' || l.type === 'alt')) (b > hi + 2 * MINUTE ? R.late : R.miss).push(l);
  }
  // Nachgetragenes ohne genaue Uhrzeit: der Trainingsblock desselben Tages mit der ähnlichsten Dauer
  for (const l of logs.filter(l => !isTimed(l) && !l.hr)) {
    const s = l.durationSec || 0, c = blocks.map((x, i) => ({ x, i, d: Math.abs(x.min * 60 - s) / Math.max(x.min * 60, s) }))
      .filter(y => !used.has(y.i) && y.d <= 0.5 && sameDay(new Date(y.x.a), new Date(l.date))).sort((p, q) => p.d - q.d)[0];
    if (c) { used.add(c.i); R.hits.push({ l, a: c.x.a, p: c.x.p, moved: true }); }
  }
  R.extra = blocks.filter((x, i) => !used.has(i) && x.min >= 10 && mean(x.p.map(y => y[1])) >= (new Date(x.a).getHours() >= 5 ? 80 : 100)).map(x => sessionOf(x));
  R.extra = R.extra.filter(x => !Object.keys(S.watch.skip).some(k => nearby(+k, x.a)));
  R.nights = nightsOf(P, R.sleep);
  R.peak = Math.max(0, ...[...R.hits, ...blocks].map(h => peakOf(h.p)));
  return R;
}
const nearby = (a, b) => Math.abs(a - b) < 10 * MINUTE;
const sessionOf = x => { const v = x.p.map(y => y[1]); return { a: x.a, min: x.min, avg: Math.round(mean(v)), max: Math.round(Math.max(...v)), pts: x.p.map(([t, y]) => [Math.round((t - x.a) / MINUTE), Math.round(y)]) }; };
// höchster Puls, der mindestens zwei Minuten anhielt (einzelne Ausreißer zählen nicht)
function peakOf(p) { let m = 0; for (let i = 1; i < p.length; i++) if (p[i][0] - p[i - 1][0] <= MINUTE) m = Math.max(m, Math.min(p[i][1], p[i - 1][1])); return Math.round(m); }

// Trainingssekunde zu einer Sekunde seit dem Start (Pausen abgezogen), in einer Pause null – und zurück
function activeAt(l, sec) { let off = 0; for (const [t, d] of l.breaks || []) { if (sec < t + off) break; if (sec < t + off + d) return null; off += d; } return sec - off; }
const wallAt = (l, t) => t + (l.breaks || []).reduce((a, [x, d]) => a + (x < t ? d : 0), 0);
// Pulsverlauf einer Einheit: Minuten seit dem Start, Mittel, höchster Minutenwert; bei Läufen dazu der Laufteil
async function hrOf(l, a, p) {
  const pts = p.map(([t, v]) => [Math.max(0, Math.floor((t + MINUTE / 2 - a) / MINUTE)), Math.round(v)]), v = pts.map(x => x[1]);
  return { pts, avg: Math.round(mean(v)), max: Math.max(...v), at: new Date().toISOString(), ...(l.type === 'run' && !l.test ? await runPart(l, pts) : {}) };
}
// Der Puls hinkt nach: Es zählen nur Laufabschnitte ab 5 Minuten, jeweils ohne die ersten 2. Bei kurzen Intervallen der ganze Block mit Gehpausen
async function runPart(l, pts) {
  const segs = l.code ? parseRun(l.code) : [{ k: 'run', s: 1e6 }], act = m => activeAt(l, m * 60 + 30);
  let use = pts.filter(([m]) => { const t = act(m); if (t == null) return false; const i = segInfo(segs, t), s = segs[i.idx]; return !!s && s.k !== 'walk' && s.s >= 300 && t - i.start >= 120; });
  if (use.length >= 3) {
    const v = await speedIn(l, use.map(([m]) => act(m) - 30));
    return { run: Math.round(mean(use.map(x => x[1]))), n: use.length, ...(v ? { v } : {}) };
  }
  let acc = 0, t0 = null, t1 = 0; for (const s of segs) { if (s.k !== 'walk') { if (t0 == null) t0 = acc + 60; t1 = acc + s.s; } acc += s.s; }
  use = pts.filter(([m]) => { const t = act(m); return t != null && t0 != null && t >= t0 && t < t1; });
  return use.length >= 3 ? { run: Math.round(mean(use.map(x => x[1]))), mix: true } : {};
}
// Tempo in diesen Trainingsminuten nach der GPS-Strecke, in Metern pro Minute
async function speedIn(l, starts) {
  if (!l.hasTrack) return 0;
  let tr = null; try { tr = await Store.get('track:' + l.id); } catch (e) { return 0; }
  const T = [], D = []; let d = 0, last = null;
  for (const p of tr || []) { if (!p) { last = null; continue; } const q = { lat: p[0], lon: p[1] }; if (last) d += dist(last, q); T.push(p[2]); D.push(d); last = q; }
  const at = t => { if (T.length < 5 || t < T[0] || t > T[T.length - 1]) return null; let i = 1; while (T[i] < t) i++; return D[i - 1] + (D[i] - D[i - 1]) * (t - T[i - 1]) / Math.max(1, T[i] - T[i - 1]); };
  let m = 0, n = 0; for (const t of starts) { const x = at(t), y = at(t + 60); if (x != null && y != null) { m += y - x; n++; } }
  return n >= 3 && m / n >= 60 ? Math.round(m / n * 10) / 10 : 0;
}

/* Puls bewerten */
// Bereiche als Anteil zwischen Ruhepuls und Maximalpuls (Pulsreserve)
const ZONES = [['Ganz locker', 0.6], ['Locker', 0.7], ['Mittel', 0.8], ['Hart', 0.9], ['Maximal', 9]];
// Ruhepuls: Median der letzten 4 Wochen vor dem Tag; 0, wenn weniger als min Nächte da sind
function restBase(before = ymd(addDays(new Date(), 1)), min = 1) {
  const from = ymd(addDays(parseYmd(before), -29)), v = Object.entries(S.watch.days).filter(([k, d]) => d.r && k < before && k >= from).map(x => x[1].r);
  return v.length >= min ? median(v) : 0;
}
const maxGuess = () => (S.profile.birthYear ? Math.round(208 - 0.7 * (new Date().getFullYear() - S.profile.birthYear)) : 0); // Faustformel nach Tanaka 2001
function hrScale() {
  const est = maxGuess(), max = S.profile.hrMax || (est ? Math.max(est, Math.min(est + 15, S.watch.maxSeen || 0)) : 0); if (!max) return null;
  const base = restBase(), rest = base || 60;
  return { max, rest, guess: !base, at: f => Math.round(rest + f * (max - rest)), of: v => (v - rest) / (max - rest) };
}
const isEasyRun = l => l.type === 'run' && !!l.hr && !!l.hr.run && !(l.code && parseRun(l.code).some(s => s.k === 'fast'));
// Ein lockerer Lauf ab 80 % der Pulsreserve war in Wahrheit anstrengend
function hrHigh(l) { const z = S.profile && S.profile.hrAdapt && isEasyRun(l) ? hrScale() : null; return !!z && z.of(l.hr.run) >= 0.8; }
// Der Puls kommt erst nach dem Speichern: Wurde der Plan wegen „Zu leicht“ schwerer, obwohl der Puls hoch war, entfällt die Steigerung wieder
function hrRecheck(l) {
  if (l.feel !== 5 || (l.result || 'all') !== 'all' || !l.planItem || !S.profile.adapt || !hrHigh(l) || S.logs.some(x => x.type === 'run' && x.date > l.date)) return null;
  const c = S.changes[S.changes.length - 1], own = S.changes.some(x => x.log === l.id); let back = !!c && c.log === l.id && canUndo();
  if (back) undoChange();
  else if (own) { // seither kam eine andere Anpassung dazu: nur die Verlängerung des nächsten Laufs entfernen
    const id = Object.keys(S.plan.tweaks || {}).find(k => S.plan.tweaks[k].why === LONGER && !S.items[k]);
    if (id) { delete S.plan.tweaks[id]; touchPlan(); back = true; }
  }
  S.meta.runEasy = 0; if (own && !back) return null;
  const why = 'Der Lauf fühlte sich leicht an, dein Puls war aber hoch.', plan = [back ? 'Die Steigerung ist zurückgenommen. Der nächste Lauf bleibt wie geplant.' : 'Der nächste Lauf wird deshalb nicht schwerer.'];
  if (back) recordChange('run', why, plan);
  return { why, plan, change: null };
}
const intOf = avg => { const z = hrScale(), f = z ? z.of(avg) : (avg - 60) / 125; return f < 0.5 ? 1 : f < 0.7 ? 2 : 3; };

/* Übernehmen */
// Danach sollen die Werte nicht in der Zwischenablage liegen bleiben: mit einem Leerzeichen überschreiben. Das iPhone erlaubt es nur direkt beim Antippen
async function wipeClipboard() { try { await navigator.clipboard.writeText(' '); return true; } catch (e) { return false; } }
async function applyWatch(wiped) {
  const R = WATCH.res, W = S.watch; if (!R || R.err || R.busy) return;
  R.busy = true; const fresh = [];
  for (const h of R.hits) {
    if (!h.l.hr) fresh.push(h.l);
    if (h.moved) { h.l.date = new Date(h.a).toISOString(); h.l.timed = true; }
    h.l.hr = await hrOf(h.l, h.a, h.p);
  }
  for (const [k, n] of Object.entries(R.nights)) {
    const o = W.days[k] || (W.days[k] = {});
    if (n.r && n.n >= (o.n || 0)) { o.r = n.r; o.n = n.n; delete o.odd; }
    if (n.odd && !o.r) o.odd = n.odd;
    if (n.s && n.s >= (o.s || 0)) o.s = n.s;
  }
  for (const k of Object.keys(W.days).sort().slice(0, -120)) delete W.days[k];
  for (const k of Object.keys(W.skip)) if (+k < Date.now() - 60 * 864e5) delete W.skip[k];
  W.open = [...W.open.filter(o => !R.extra.some(x => nearby(o.a, x.a)) && !R.hits.some(h => nearby(o.a, h.a))), ...R.extra].filter(o => o.a > Date.now() - 14 * 864e5).sort((a, b) => b.a - a.a).slice(0, 8);
  W.maxSeen = Math.max(W.maxSeen || 0, R.peak); W.on = true; W.last = new Date().toISOString(); W.until = Math.max(W.until || 0, R.to); WATCH.res = null;
  let prog = null; for (const l of fresh) prog = hrRecheck(l) || prog;
  await saveNow();
  NAV = { tab: 'more', stack: [{ view: 'watch', params: {} }] };
  const one = fresh.filter(l => l.type === 'run').pop() || fresh[fresh.length - 1];
  if (one) go('log', { id: one.id }); else { render(); window.scrollTo(0, 0); }
  if (prog) openModal(`<h3>Plan bleibt, wie er war</h3><p class="muted">${esc(prog.why)}</p>${prog.plan.map(x => `<div class="li">${esc(x)}</div>`).join('')}<div class="modal-btns"><button class="btn primary" data-act="modal-close">Alles klar</button></div>`);
  else toast((fresh.length ? `Puls für ${fresh.length === 1 ? 'eine Einheit' : fresh.length + ' Einheiten'} übernommen.` : 'Werte übernommen.') + (await wiped ? ' Zwischenablage geleert.' : ''), 3200);
}
// Von der Uhr erkannte Einheit an einen neuen Eintrag hängen: genaue Uhrzeit und Puls
async function takeSession(log, a) {
  const o = a && S.watch.open.find(x => x.a === a); if (!o || !sameDay(new Date(o.a), new Date(log.date))) return;
  log.date = new Date(o.a).toISOString(); log.timed = true;
  log.hr = await hrOf(log, o.a, o.pts.map(([m, v]) => [o.a + m * MINUTE, v]));
  S.watch.open = S.watch.open.filter(x => x !== o);
}
// Zurück aus dem Kurzbefehl: gleich das Einfügen anbieten
function watchBack() {
  let t = 0; try { t = +localStorage.getItem('watchWait') || 0; localStorage.removeItem('watchWait'); } catch (e) { /* egal */ }
  if (t && Date.now() - t < 15 * MINUTE && S.plan && !FULL.has(current().view) && !_modal) pasteDialog();
}
function pasteDialog(byHand) {
  openModal(`<h3>Werte einfügen</h3>${byHand ? '<p class="muted">Halte das Feld kurz gedrückt und tippe auf „Einsetzen“.</p><textarea class="input" id="w-text" rows="4" aria-label="Werte aus dem Kurzbefehl"></textarea><div class="modal-btns"><button class="btn primary big" data-act="w-text">Weiter</button>'
    : `<p class="muted">Tippe auf „Einfügen“ und bestätige mit „Einsetzen“.</p><div class="modal-btns"><button class="btn primary big" data-act="w-paste">${IC.download} Einfügen</button><button class="btn ghost" data-act="w-hand">Von Hand einfügen</button>`}<button class="btn ghost" data-act="modal-close">Später</button></div>`);
}
function takeText(t) { closeModal(true); WATCH.res = digestWatch(t); (current().view === 'watchReview' ? replace : go)('watchReview'); }

/* Ansichten */
const sessionRow = (o, btn) => { const d = new Date(o.a); return `<div class="item k-alt" ${btn ? `data-act="w-open" data-a="${o.a}"` : 'style="cursor:default"'}><div class="item-ic">${IC.watch}</div><div class="item-main"><b>${fmtDate(d)}, ${fmtClock(d)} Uhr</b><span>${o.min} Min., Puls Ø ${o.avg}, max. ${o.max}</span></div>${btn ? `<button class="btn small primary" data-act="w-open" data-a="${o.a}">Eintragen</button>` : ''}</div>`; };
function openSessions() { const L = S.watch.open.filter(o => o.a > Date.now() - 8 * 864e5).slice(0, 3); return L.length ? `<h2>Von der Uhr, noch offen</h2>${L.map(o => sessionRow(o, true)).join('')}` : ''; }
const watchHint = () => (S.watch.on ? `<div class="card small muted" style="display:flex;gap:10px">${IC.watch}<span>Starte jetzt auch auf der Uhr das Training. Nur dann misst sie den Puls durchgehend.</span></div>` : '');
function watchMore() {
  const d = S.watch.last ? new Date(S.watch.last) : null;
  return `<h2>Withings-Uhr</h2><div class="card"><p class="small muted">${d ? `Zuletzt geholt: ${fmtDate(d)}, ${fmtClock(d)} Uhr.` : 'Hol dir Puls und Schlaf von deiner Uhr in die App.'}</p><button class="btn ${d ? 'ghost' : 'primary'}" data-act="watch">${IC.watch} ${d ? 'Uhr und Puls' : 'Uhr verbinden'}</button></div>`;
}
// Nach dem Training: an die Werte der Uhr erinnern
function fetchCard() {
  const W = S.watch, l = !W.on ? null : S.logs.filter(x => (x.type === 'run' || x.type === 'alt') && !x.manual && !x.hr && Date.now() - new Date(x.date) < 36 * 36e5 && +new Date(x.date) + spanOf(x) > W.until && !S.meta.dismissed['w' + x.id]).sort((a, b) => a.date.localeCompare(b.date)).pop();
  return l ? `<div class="card sug">${IC.watch}<div><b>Puls vom ${l.type === 'run' ? 'Lauf' : 'Training'} holen</b><p class="small muted" style="margin:4px 0 10px">Gleiche zuerst die Withings-App ab, dann geht es hier weiter.</p><div class="row"><button class="btn small primary" data-act="w-fetch">Werte holen</button><button class="btn small ghost" data-act="dismiss" data-key="w${l.id}">Nicht jetzt</button></div></div></div>` : '';
}
// Tagesform nach der letzten Nacht: immer nur ein Vorschlag
function formCard(todays) {
  const k = ymd(new Date()), it = todays.find(i => !itemStatus(i)), d = S.watch.on ? S.watch.days[k] : null;
  if (!it || !d || it.light || S.meta.dismissed['form' + k]) return '';
  const base = restBase(k, 5), high = !!base && d.r - base >= 7, short = d.s != null && d.s < 300;
  if (!high && !short) return '';
  const can = it.kind === 'run' ? !isGoalRun(it) : !it.deload;
  const t = high ? `Dein Ruhepuls lag letzte Nacht bei ${d.r}, sonst bei ${base}. Das kann an Müdigkeit, Stress oder einem Infekt liegen. Fühlst du dich krank, mach lieber Pause.` : `Du hast nur ${fmtMin(d.s * 60)} geschlafen. Eine kürzere Einheit reicht heute.`;
  return `<div class="card sug">${IC.heart}<div><b>${can ? 'Heute lieber leichter?' : 'Achte heute auf dich'}</b><p class="small muted" style="margin:4px 0 10px">${t}</p><div class="row">${can ? '<button class="btn small primary" data-act="form-light">Leichter machen</button>' : ''}<button class="btn small ghost" data-act="dismiss" data-key="form${k}">${can ? 'Passt so' : 'Alles klar'}</button></div></div></div>`;
}
const SETUP = `<ol class="wsteps">
  <li><b>Withings mit Apple Health verbinden</b><p>Withings-App: Profil, Zahnrad, <b>„Gesundheitsdaten in Apple Health exportieren“</b>. Zweimal „Weiter“, dann <b>Herzfrequenz</b>, Schlaf und zwei weitere Werte einschalten, „Zulassen“.</p><p class="small muted">Zur Kontrolle: In der Health-App stehen unter Herzfrequenz jetzt Werte von Withings.</p></li>
  <li><b>Kurzbefehl „${CUT}“ bauen</b><p>App „Kurzbefehle“, <b>+</b>, oben als Namen genau <b>${CUT}</b> eintragen. Dann drei Aktionen:</p>
    <div class="li"><b>Health-Messungen suchen</b><br><span class="small muted">Typ: Herzfrequenz. Startdatum: in den letzten 7 Tagen. Gruppieren nach: Minute.</span></div>
    <div class="li"><b>Text</b><br><span class="small muted">Zwei Zeilen, in jeder die Variable „Health-Messungen“. Tippe sie an und wähle oben „Wert“, unten „Startdatum“:</span><div class="wtext"><span>Health-Messungen: Wert</span><br><span>Health-Messungen: Startdatum</span></div></div>
    <div class="li"><b>In die Zwischenablage kopieren</b><br><span class="small muted">Tippe in der Aktion auf den Pfeil und schalte „Nur lokal“ ein. Dann landen die Werte nicht auf deinen anderen Geräten.</span></div></li>
  <li><b>Ausprobieren</b><p>Tippe hier auf „Werte holen“. Beim ersten Mal fragt das iPhone nach dem Zugriff auf die Herzfrequenz: erlauben, 30 Tage reichen. Danach zurück zu „Läuft.“ und „Einfügen“.</p></li></ol>`;
const TROUBLE = [
  ['Die Uhr zeigt falsche Werte', 'Trag sie ein bis zwei Finger breit über dem Handgelenksknochen und so fest, dass sie nicht rutscht. Wisch den Sensor auf der Rückseite sauber. Hilft das nicht: Knopf 20 Sekunden halten, dann startet die Uhr neu. Stimmt der Puls danach immer noch nicht, kann nur der Withings-Kundendienst helfen. Hol so lange keine Werte in die App.'],
  ['Es kommen keine Werte an', 'Steht der Puls in der Health-App? Wenn nein, fehlt die Weitergabe in der Withings-App (Schritt 1). Wenn ja: iPhone-Einstellungen, Apps, Health, Datenzugriff & Geräte, Kurzbefehle und dort Herzfrequenz einschalten.'],
  ['Das letzte Training fehlt noch', 'Gleiche ab: Withings-App öffnen, kurz zur Health-App wechseln, zurück und auf der Startseite nach unten ziehen. Dann noch einmal „Werte holen“.'],
  ['Zu wenig Werte beim Training', 'Starte vor dem Training auf der Uhr den Trainingsmodus. Sonst misst sie nur etwa alle 10 Minuten. Stehen in der Health-App mehr Werte als hier, lass im Kurzbefehl das Gruppieren weg und hol nur die letzten 2 Tage.'],
  ['Der Kurzbefehl meldet zu viele Daten', 'iPhone-Einstellungen, Apps, Kurzbefehle, Erweitert: „Teilen großer Datenmengen erlauben“ einschalten.'],
  ['Danach von selbst zurück zu „Läuft.“', 'Häng im Kurzbefehl als letzte Aktion „URLs öffnen“ an und wähle als URL die „Kurzbefehleingabe“. Ohne sie tippst du oben links auf „Läuft.“.'],
  ['Auch den Schlaf holen', `Häng drei Aktionen an: „Health-Messungen suchen“ (Typ: Schlaf, letzte 7 Tage), „Text“ und „In die Zwischenablage kopieren“, wieder mit „Nur lokal“. In diesen Text kommt untereinander:<span class="wtext" style="display:block"><span>Text</span><br>SCHLAFART<br><span>Health-Messungen: Wert</span><br>SCHLAFVON<br><span>Health-Messungen: Startdatum</span><br>SCHLAFBIS<br><span>Health-Messungen: Enddatum</span></span>Oben steht der Text mit dem Puls, darunter der Schlaf.`],
];
VIEWS.watch = function viewWatch() {
  const W = S.watch, P = S.profile, d = W.last ? new Date(W.last) : null, z = hrScale(), k = ymd(new Date()), n = W.days[k], base = restBase(k);
  const fetch = `<button class="btn primary big" data-act="w-fetch">${IC.watch} Werte holen</button><button class="linkbtn" data-act="w-ask">${IC.download} Aus der Zwischenablage einfügen</button>`;
  const field = (key, label, v, ph) => `<label class="field"><span>${label}</span><input type="number" inputmode="numeric" class="input" value="${v || ''}" placeholder="${ph}" data-change="w-num" data-key="${key}"></label>`;
  let h = topbar('Withings-Uhr');
  if (!d) h += `<p class="muted">Deine Uhr misst Puls und Schlaf. Über Apple Health und einen Kurzbefehl kommen die Werte in die App. Sie bleiben auf deinem iPhone.</p><h2>Einmal einrichten</h2>${SETUP}<div class="card">${fetch}</div>`;
  else h += `<div class="card"><b>Zuletzt geholt: ${fmtDate(d)}, ${fmtClock(d)} Uhr</b><p class="small muted" style="margin:4px 0 14px">Vorher abgleichen: Withings-App öffnen, kurz zur Health-App wechseln, zurück und auf der Startseite nach unten ziehen.</p>${fetch}</div>`
    + oddRest(n && n.odd) + openSessions() + (n && n.r ? `<h2>Letzte Nacht</h2><div class="statnums">${n.s ? tile2('Ruhepuls', `${n.r}${base ? `<small>sonst ${base}</small>` : ''}`) + tile2('Schlaf', `${Math.floor(n.s / 60)}:${pad2(n.s % 60)}<small>Std.</small>`) : tile2('Ruhepuls', n.r) + tile2('Sonst üblich', base || '–')}</div>` : '');
  h += `<h2>Pulsbereiche</h2><div class="card">${field('birthYear', 'Geburtsjahr', P.birthYear, 'z. B. 1985')}${field('hrMax', 'Maximalpuls (nur falls gemessen)', P.hrMax, maxGuess() ? `geschätzt ${maxGuess()}` : 'sonst leer lassen')}
    ${z ? `<div class="zlist">${ZONES.map(([name], i) => `<div><i style="background:var(--z${i + 1})"></i><span>${name}</span><b>${zoneSpan(z, i)}</b></div>`).join('')}</div><p class="small muted" style="margin:10px 0 0">Geschätzt aus Maximalpuls ${z.max} und Ruhepuls ${z.rest}${z.guess ? ' (Annahme, bis Nachtwerte da sind)' : ''}. Nimmst du Medikamente, die den Puls senken, passen die Bereiche nicht.</p>` : '<p class="small muted" style="margin:10px 0 0">Aus dem Geburtsjahr schätzt die App deine Belastungsbereiche.</p>'}
    ${toggleRow('hrAdapt', 'Puls beim Anpassen beachten', 'Ein lockerer Lauf mit hohem Puls macht den nächsten nicht schwerer', P.hrAdapt)}</div>`;
  if (d) h += `<h2>Einrichtung</h2><details class="help"><summary><b>Schritte noch einmal ansehen</b>${IC.next}</summary>${SETUP}</details>`; else h += '<h2>Fragen und Extras</h2>';
  h += TROUBLE.map(([t, b]) => `<details class="help"><summary><b>${t}</b>${IC.next}</summary><div class="small">${b}</div></details>`).join('');
  h += `<h2>Versuch: Vibration</h2><div class="card">${toggleRow('buzz', 'Mitteilung bei jedem Laufabschnitt', 'Zeigt die Uhr sie an, vibriert sie beim Wechsel', P.buzz)}<p class="small muted">Dafür in der Withings-App unter Geräte, ScanWatch die Mitteilungen von „Läuft.“ einschalten. Ob die Uhr mitmacht, ist noch offen. Vibriert sie auch bei Anrufen nicht, liegt es an der Uhr oder an den Mitteilungen in der Withings-App.</p><button class="btn small ghost" data-act="buzz-test">Jetzt testen</button></div>`;
  if (W.on) h += `<button class="btn ghost" style="margin-top:22px" data-act="w-off">Uhr nicht mehr nutzen</button>`;
  return h;
};
const zoneSpan = (z, i) => (i === 0 ? `bis ${z.at(ZONES[0][1]) - 1}` : i === ZONES.length - 1 ? `ab ${z.at(ZONES[i - 1][1])}` : `${z.at(ZONES[i - 1][1])}–${z.at(ZONES[i][1]) - 1}`);
const WATCH_ERR = {
  leer: ['Es kam nichts an', `Entweder lief der Kurzbefehl „${CUT}“ noch nicht, oder er hat keinen Puls gefunden.`],
  fremd: ['Das sind keine Pulswerte', `In der Zwischenablage liegt etwas anderes. Starte „${CUT}“ und füge direkt danach ein.`],
  anzahl: ['Werte und Zeiten passen nicht zusammen', 'Wähle im Kurzbefehl in beiden Zeilen dieselbe Variable „Health-Messungen“, einmal als „Wert“ und einmal als „Startdatum“.'],
};
VIEWS.watchReview = function viewWatchReview() {
  const R = WATCH.res; if (!R) return topbar('Werte von der Uhr') + `<p class="muted">Gerade liegt nichts bereit.</p><button class="btn primary" data-act="w-ask">Werte einfügen</button>`;
  if (R.err) {
    const [t, b] = WATCH_ERR[R.err], ex = R.lines.slice(0, 3).map(l => l.slice(0, 60));
    return topbar('Werte von der Uhr') + `<div class="card note"><b>${t}</b><p class="small muted" style="margin:6px 0 0">${b}${R.more ? ` Angekommen sind ${R.more[0]} Werte und ${R.more[1]} Zeiten.` : ''}</p></div>${ex.length ? `<p class="small muted">So beginnt der eingefügte Text:</p><div class="wtext">${ex.map(esc).join('<br>')}</div>` : ''}
      <div class="stack"><button class="btn primary" data-act="w-ask">Noch einmal einfügen</button><button class="btn ghost" data-act="watch">Einrichtung ansehen</button></div>`;
  }
  const row = (l, sub, val) => { const k = l.type === 'run' ? 'k-run' : l.type === 'nacken' ? 'k-neck' : l.type === 'alt' ? 'k-alt' : 'k-kraft', i = l.type === 'alt' ? `<span class="emo">${esc(l.icon || '✨')}</span>` : l.type === 'run' ? IC.run : l.type === 'nacken' ? IC.neck : IC.kraft; return `<div class="item flat ${k}"><div class="item-ic">${i}</div><div class="item-main"><b>${esc(l.title)}</b><span>${sub}</span></div>${val ? `<span class="item-val">${val}</span>` : ''}</div>`; };
  const k = ymd(new Date()), n = R.nights[k], bad = [...R.late.map(l => [l, `Werte reichen nur bis ${fmtClock(new Date(R.to))} Uhr`]), ...R.miss.map(l => [l, 'Zu wenig Werte. War der Trainingsmodus an?'])];
  const any = R.hits.length || R.extra.length || Object.keys(R.nights).length, days = Object.values(R.nights).filter(x => !x.odd).length;
  return topbar('Werte von der Uhr') + `<p class="muted">${fmtNum(R.count)} Pulswerte vom ${fmtDay(new Date(R.from))} bis ${fmtDay(new Date(R.to))}, ${fmtClock(new Date(R.to))} Uhr.</p>
    ${R.hits.length ? `<h2>Zu deinen Einheiten</h2>${R.hits.map(h => { const v = h.p.map(x => x[1]); return row(h.l, `${fmtDate(new Date(h.a))}, ${fmtClock(new Date(h.a))} Uhr, max. ${Math.round(Math.max(...v))}`, `${Math.round(mean(v))}<small>Ø Puls</small>`); }).join('')}` : ''}
    ${R.extra.length ? `<h2>Noch nicht eingetragen</h2>${R.extra.map(o => sessionRow(o)).join('')}<p class="small muted" style="margin-top:10px">Nach dem Übernehmen kannst du ${R.extra.length > 1 ? 'sie' : 'das'} eintragen, zum Beispiel als Badminton.</p>` : ''}
    ${bad.length ? `<h2>Ohne Puls</h2>${bad.map(([l, t]) => row(l, `${fmtDate(new Date(l.date))}: ${t}`)).join('')}${R.late.length ? '<p class="small muted" style="margin-top:10px">Gleiche die Withings-App ab und hol die Werte dann noch einmal.</p>' : ''}` : ''}
    ${!R.hits.length && !R.extra.length && !bad.length ? `<div class="card"><b>${R.done ? 'Deine Einheiten sind schon auf dem neuesten Stand' : 'Kein Training gefunden'}</b>${R.done ? '' : '<p class="small muted" style="margin:6px 0 0">Der Weg funktioniert. Starte beim nächsten Training auf der Uhr den Trainingsmodus.</p>'}</div>` : ''}
    ${oddRest(n && n.odd)}${days ? `<h2>Nächte</h2><p class="small muted">${n && n.r ? `Ruhepuls letzte Nacht ${n.r}. ` : ''}${n && n.s ? `Schlaf ${fmtMin(n.s * 60)}. ` : ''}Insgesamt ${days} ${days === 1 ? 'Nacht' : 'Nächte'} für deinen Vergleichswert.</p>` : ''}
    ${S.profile.birthYear || S.profile.hrMax ? '' : '<div class="card"><label class="field" style="margin:0"><span>Dein Geburtsjahr, für die Belastungsbereiche</span><input type="number" inputmode="numeric" class="input" placeholder="z. B. 1985" data-change="w-num" data-key="birthYear" data-quiet="1"></label></div>'}
    <div class="stack">${any ? `<button class="btn primary big" data-act="w-apply">${IC.check} Übernehmen</button>` : ''}<button class="btn ghost" data-act="w-drop">${any ? 'Verwerfen' : 'Zurück'}</button></div>`;
};
// Pulsteil in einem Eintrag: Zahlen, Verlauf, Belastungsbereiche und ein Satz dazu
function hrSection(l) {
  const h = l.hr;
  if (!h) return S.watch.on && isTimed(l) && Date.now() - new Date(l.date) < 7 * 864e5 && l.type !== 'nacken' ? `<button class="btn ghost" style="margin-top:14px" data-act="w-fetch">${IC.watch} Puls von der Uhr holen</button>` : '';
  const z = hrScale(), f = z && l.code && isEasyRun(l) ? z.of(h.run) : null, cnt = ZONES.map(() => 0);
  if (z) h.pts.forEach(([, v]) => { cnt[ZONES.findIndex(x => z.of(v) < x[1])]++; });
  const top = Math.max(1, ...cnt), say = f == null ? '' : f >= 0.8 ? 'Für einen lockeren Lauf war der Puls hoch. Lauf beim nächsten Mal etwas langsamer. Am Anfang ist das normal, mit dem Training sinkt er.' : f >= 0.6 ? 'Das passt zu einem lockeren Lauf.' : 'Das war sehr locker. Auch das baut Ausdauer auf.';
  return `<h2>Puls</h2><div class="grid3" style="margin-top:0">${big('Durchschnitt', h.avg)}${big('Höchster Wert', h.max)}${h.run ? big(h.mix ? 'Im Laufteil' : 'Beim Laufen', h.run) : ''}</div>${hrChart(l, z)}
    ${z ? `<h2>Belastung</h2>${ZONES.map(([name], i) => `<div class="split hz"><span><b>${name}</b><small>${zoneSpan(z, i)}</small></span><div class="sb"><i style="width:${Math.round(cnt[i] / top * 100)}%;background:var(--z${i + 1})"></i></div><span class="num">${cnt[i] || '–'}${cnt[i] ? ' Min.' : ''}</span></div>`).join('')}${say ? `<p class="small muted" style="margin-top:12px">${say}</p>` : ''}`
      : `<button class="linkbtn" data-act="watch">${IC.edit} Geburtsjahr eintragen, dann siehst du deine Belastungsbereiche</button>`}`;
}
const HRC = { W: 340, H: 176, l: 32, r: 8, t: 20, b: 22 };
const hrDomain = l => Math.max(l.hr.pts[l.hr.pts.length - 1][0] + 1, Math.ceil((l.elapsedSec || 0) / 60), 5);
function hrChart(l, z) {
  const p = l.hr.pts; if (p.length < 3) return '';
  const C = HRC, M = hrDomain(l), vs = p.map(x => x[1]), lo = Math.floor((Math.min(...vs) - 4) / 20) * 20, hi = Math.ceil((Math.max(...vs) + 8) / 20) * 20, pw = C.W - C.l - C.r, ph = C.H - C.t - C.b;
  const X = m => C.l + m / M * pw, Y = v => C.t + ph - (v - lo) / (hi - lo) * ph, stepY = hi - lo > 100 ? 40 : 20, stepX = [5, 10, 15, 20, 30, 60].find(s => M / s <= 6) || 60;
  let g = '', d = '';
  if (l.code) { let acc = 0; for (const s of parseRun(l.code)) { if (s.k !== 'walk') { const a = Math.min(M, wallAt(l, acc) / 60), b = Math.min(M, wallAt(l, acc + s.s) / 60); if (b > a) g += `<rect x="${X(a).toFixed(1)}" y="${C.t}" width="${(X(b) - X(a)).toFixed(1)}" height="${ph}" class="hband"/>`; } acc += s.s; } }
  for (let v = lo; v <= hi; v += stepY) g += `<line x1="${C.l}" x2="${C.W - C.r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="${v === lo ? 'base' : 'grid'}"/><text x="${C.l - 6}" y="${(Y(v) + 3.5).toFixed(1)}" class="ytick">${v}</text>`;
  for (let m = 0; m <= M; m += stepX) g += `<text x="${X(m).toFixed(1)}" y="${C.H - 6}" class="xtick">${m}</text>`;
  p.forEach(([m, v], i) => { d += `${i && m - p[i - 1][0] <= 3 ? 'L' : 'M'}${X(m + 0.5).toFixed(1)},${Y(v).toFixed(1)}`; });
  const top = p.reduce((a, b) => (b[1] > a[1] ? b : a)), tx = X(top[0] + 0.5), hard = z && isEasyRun(l) ? z.at(0.8) : 0, left = tx > C.W / 2;
  if (hard > lo && hard < hi) g += `<line x1="${C.l}" x2="${C.W - C.r}" y1="${Y(hard).toFixed(1)}" y2="${Y(hard).toFixed(1)}" class="thr"/><text x="${left ? C.l + 4 : C.W - C.r}" y="${(Y(hard) - 5).toFixed(1)}" class="tlabel${left ? '' : ' end'}">Hart ab ${hard}</text>`;
  return `<div class="hrc"><div class="readout" id="hr-ro">Tippe auf die Linie für einzelne Minuten.</div><svg viewBox="0 0 ${C.W} ${C.H}" class="chart" id="hr-svg" role="img" aria-label="Pulsverlauf über ${M} Minuten: im Mittel ${l.hr.avg}, höchster Wert ${l.hr.max}">${g}<path d="${d}" class="hline"/><circle cx="${tx.toFixed(1)}" cy="${Y(top[1]).toFixed(1)}" r="4.5" class="hdot"/><text x="${clamp(tx, C.l + 14, C.W - 18).toFixed(1)}" y="${(Y(top[1]) - 9).toFixed(1)}" class="vlabel">${top[1]}</text><line id="hr-x" class="cross" y1="${C.t}" y2="${C.t + ph}" x1="0" x2="0" visibility="hidden"/><circle id="hr-d" r="5" class="hdot" visibility="hidden"/></svg><div class="tiny muted">Minuten seit dem Start${l.code ? ', hell hinterlegt: Laufabschnitte' : ''}.</div></div>`;
}
// Ablesen: Der nächstgelegene Minutenwert folgt dem Finger
function bindHr(id) {
  const svg = document.getElementById('hr-svg'), l = S.logs.find(x => x.id === id); if (!svg || !l) return;
  const C = HRC, p = l.hr.pts, M = hrDomain(l), segs = l.code ? parseRun(l.code) : null, vs = p.map(x => x[1]), lo = Math.floor((Math.min(...vs) - 4) / 20) * 20, hi = Math.ceil((Math.max(...vs) + 8) / 20) * 20;
  const show = e => {
    const r = svg.getBoundingClientRect(), m = ((e.clientX - r.left) / r.width * C.W - C.l) / (C.W - C.l - C.r) * M - 0.5, q = p.reduce((a, b) => (Math.abs(b[0] - m) < Math.abs(a[0] - m) ? b : a));
    const x = C.l + (q[0] + 0.5) / M * (C.W - C.l - C.r), y = C.H - C.b - (q[1] - lo) / (hi - lo) * (C.H - C.t - C.b), t = activeAt(l, q[0] * 60 + 30), i = segs && t != null ? segInfo(segs, t).idx : -1, X = document.getElementById('hr-x'), D = document.getElementById('hr-d');
    X.setAttribute('x1', x); X.setAttribute('x2', x); D.setAttribute('cx', x); D.setAttribute('cy', y); [X, D].forEach(el => el.setAttribute('visibility', 'visible'));
    setHtml('hr-ro', `<b>Puls ${q[1]}</b> in Minute ${q[0] + 1}${segs && t == null ? ', Pause' : i >= 0 && segs[i] ? ', ' + esc(segs[i].label) : ''}`);
  };
  svg.addEventListener('pointerdown', show); svg.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'mouse') show(e); });
}
// Fortschritt: Tempo, das bei gleichem Puls herauskäme. Der Anstieg über den Ruhepuls ist etwa proportional zum Tempo
function pulsePace() {
  const z = hrScale(), rest = z ? z.rest : restBase() || 60, L = S.logs.filter(l => isEasyRun(l) && l.hr.v && l.hr.n >= 5 && l.hr.run > rest + 20).sort((a, b) => a.date.localeCompare(b.date));
  if (!L.length) return null;
  const ref = Math.round((z ? z.at(0.7) : median(L.map(l => l.hr.run))) / 5) * 5;
  return { ref, rows: L.slice(-20).map(l => ({ id: l.id, d: new Date(l.date), hr: l.hr.run, pace: 60000 / (l.hr.v * (ref - rest) / (l.hr.run - rest)) })) };
}
function pulseSection() {
  const W = S.watch, T = pulsePace(), base = restBase(), k = Object.keys(W.days).filter(x => W.days[x].r).sort().pop();
  if (!W.on && !T) return '';
  const a = T && T.rows[0], b = T && T.rows[T.rows.length - 1], diff = T ? Math.round(a.pace - b.pace) : 0;
  return `<h2>Puls</h2>${k ? `<div class="statnums">${tile2('Ruhepuls zuletzt', W.days[k].r)}${tile2('Sonst üblich', base || '–')}</div>` : ''}
    ${!T ? '<p class="small muted" style="margin-top:12px">Hier siehst du später dein Tempo bei gleichem Puls. Dafür braucht es Läufe mit Uhr, GPS und Laufabschnitten ab 5 Minuten.</p>'
      : `<div class="card chartcard"><b>Tempo bei Puls ${T.ref}</b><div class="readout">${T.rows.length < 2 ? `<b>${fmtPace(b.pace)}</b> Min. pro km. Ab dem zweiten Lauf siehst du hier den Vergleich.` : `Erster Lauf ${fmtPace(a.pace)}, zuletzt <b>${fmtPace(b.pace)}</b> Min. pro km.${diff >= 10 ? ' Du bist bei gleichem Puls schneller geworden.' : ''}`}</div>${T.rows.length < 2 ? '' : paceChart(T.rows)}<div class="tiny muted">Umgerechnet auf gleichen Puls. Einzelne Läufe schwanken durch Wetter, Schlaf und Strecke.</div></div>`}`;
}
function paceChart(R) { // oben ist schneller
  const W = 340, H = 168, l = 38, r = 12, t = 22, b = 22, pw = W - l - r, ph = H - t - b, ps = R.map(x => x.pace), step = Math.max(...ps) - Math.min(...ps) > 180 ? 60 : 30;
  const lo = Math.floor((Math.min(...ps) - 8) / step) * step, hi = Math.ceil((Math.max(...ps) + 8) / step) * step, t0 = +R[0].d, t1 = +R[R.length - 1].d;
  const X = d => l + 8 + (t1 > t0 ? (d - t0) / (t1 - t0) : 0.5) * (pw - 16), Y = p => t + (p - lo) / (hi - lo) * ph;
  let g = ''; for (let p = lo; p <= hi; p += step) g += `<line x1="${l}" x2="${W - r}" y1="${Y(p).toFixed(1)}" y2="${Y(p).toFixed(1)}" class="${p === hi ? 'base' : 'grid'}"/><text x="${l - 6}" y="${(Y(p) + 3.5).toFixed(1)}" class="ytick">${fmtPace(p)}</text>`;
  const dots = R.map((x, i) => `<circle cx="${X(+x.d).toFixed(1)}" cy="${Y(x.pace).toFixed(1)}" r="4.5" class="hdot"/><circle cx="${X(+x.d).toFixed(1)}" cy="${Y(x.pace).toFixed(1)}" r="14" class="hit" data-act="open-log" data-id="${x.id}"><title>${fmtDate(x.d)}: ${fmtPace(x.pace)}</title></circle>${i === 0 || i === R.length - 1 ? `<text x="${clamp(X(+x.d), l + 16, W - r - 12).toFixed(1)}" y="${(Y(x.pace) - 10).toFixed(1)}" class="vlabel">${fmtPace(x.pace)}</text>` : ''}`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Tempo bei gleichem Puls: erster Lauf ${fmtPace(ps[0])}, zuletzt ${fmtPace(ps[ps.length - 1])} Minuten pro Kilometer">${g}<text x="${X(t0).toFixed(1)}" y="${H - 6}" class="xtick">${fmtDateShort(R[0].d)}</text><text x="${X(t1).toFixed(1)}" y="${H - 6}" class="xtick">${fmtDateShort(R[R.length - 1].d)}</text><path d="${R.map((x, i) => `${i ? 'L' : 'M'}${X(+x.d).toFixed(1)},${Y(x.pace).toFixed(1)}`).join('')}" class="hline"/>${dots}</svg>`;
}
// Versuch: Mitteilung beim Abschnittswechsel. Spiegelt die Uhr sie, vibriert sie
const Buzz = {
  ok: () => 'Notification' in window && 'serviceWorker' in navigator,
  async allow() { try { return this.ok() && (await Notification.requestPermission()) === 'granted'; } catch (e) { return false; } },
  async send(body, force) {
    if (!(force || S.profile.buzz) || !this.ok() || Notification.permission !== 'granted') return false;
    try { const r = await navigator.serviceWorker.ready; await r.showNotification('Läuft.', { body, tag: 'laeuft-wechsel', renotify: true, icon: 'icon-192.png', lang: 'de' }); return true; } catch (e) { return false; }
  },
};

/* ------------------------------------------------------------------ */
/* Mehr / Einstellungen                                                */
/* ------------------------------------------------------------------ */
VIEWS.more = function viewMore() {
  const p = S.profile;
  const D = SET.draft || (SET.draft = { level: S.plan.level, days: [...S.plan.days] });
  const okDays = D.days.length >= 3 && D.days.length <= 6;
  const changed = D.level !== S.plan.level || [...D.days].sort((a, b) => a - b).join() !== S.plan.days.join();
  const A = S.assess, lv = LEVELS[S.plan.level];
  return `<h1>Mehr.</h1>
  <h2>Einstufung</h2><div class="card"><div class="small muted">${A ? `Stand ${fmtDay(new Date(A.at))} – ${esc(A.source)}` : 'Selbst gewählt'}</div><b class="push-name">${esc(A ? LEVELS[A.level].name : lv.name)}${A && A.idx ? `, ab Woche ${A.idx + 1}` : ''}</b><div class="small muted">Liegestütze jetzt auf Stufe ${pushLevelOf() + 1} von ${PUSH_LEVELS.length}</div>
    <div class="grid2" style="margin-top:12px"><button class="btn small primary" data-act="tests">Testtraining</button><button class="btn small ghost" data-act="reassess">Neu einstufen</button></div></div>
  <h2>Plan anpassen</h2><div class="card">
    ${toggleRow('adapt', 'Automatisch anpassen', 'Läufe und Übungen werden leichter oder schwerer, je nachdem, wie es lief', p.adapt)}
    <div class="small muted">Stufe</div>
    <div class="seg3">${Object.entries(LEVELS).map(([k, l]) => `<button class="${D.level === k ? 'on' : ''}" data-act="set-level" data-level="${k}">${l.name}</button>`).join('')}</div>
    <div class="small muted">Trainingstage</div>
    <div class="daypick">${WD.map((d, i) => `<button class="${D.days.includes(i) ? 'on' : ''}" data-act="set-day" data-day="${i}">${d}</button>`).join('')}</div>
    ${okDays ? weekPreview(assignDays(D.days)) : '<p class="warn-text small">Bitte 3 bis 6 Tage wählen.</p>'}
    <button class="btn primary" style="margin-top:14px" data-act="apply-plan" ${changed && okDays ? '' : 'disabled'}>Änderungen übernehmen</button>
    <button class="btn ghost" style="margin-top:8px" data-act="restart-plan">Plan neu starten</button>
  </div>
  <h2>Liegestütze</h2><div class="card"><div class="spread"><div><div class="small muted">Stufe ${pushLevelOf() + 1} von ${PUSH_LEVELS.length}</div><b>${esc(PUSH_LEVELS[pushLevelOf()].name)}</b><div class="small muted">Ziel: 3 × ${PUSH_LEVELS[pushLevelOf()].lo}–${PUSH_LEVELS[pushLevelOf()].hi}</div></div><div class="row" style="flex-wrap:nowrap"><button class="iconbtn" data-act="push-level" data-d="-1" aria-label="Eine Stufe leichter"><span class="d-font" style="font-size:28px">−</span></button><button class="iconbtn" data-act="push-level" data-d="1" aria-label="Eine Stufe schwerer"><span class="d-font" style="font-size:28px">+</span></button></div></div><p class="small muted" style="margin:10px 0 0">Die Stufe steigt automatisch, sobald du in allen Sätzen das obere Ziel schaffst. Hier kannst du sie selbst anpassen.</p></div>
  ${watchMore()}
  <h2>Ansagen & Töne</h2><div class="card list">
    ${toggleRow('voice', 'Sprachansagen', 'Intervalle, Übungen und Pausen', p.voice)}
    ${toggleRow('kmVoice', 'Kilometer-Ansagen', 'Zeit und Tempo nach jedem Kilometer', p.kmVoice)}
    ${toggleRow('beeps', 'Signaltöne', 'Countdown und Wechsel-Pieptöne', p.beeps)}
    <button class="btn small ghost" style="margin-top:8px" data-act="test-voice">${IC.sound} Ansage testen</button>
  </div>
  <h2>Karte</h2><div class="card">
    ${toggleRow('map', 'Kartenbilder laden', 'Ausgeschaltet zeigt die App nur deine Linie', p.map)}
    <p class="small muted" style="margin:8px 0 0">${MAP_PRIVACY}</p></div>
  <h2>Erinnerungen</h2><div class="card"><p class="small muted">Web-Apps können auf dem iPhone keine eigenen Erinnerungen planen. Exportiere deine Trainingstermine deshalb in den Kalender – mit Hinweis 30 Minuten vorher. Die Tage bleiben gleich, auch wenn sich der Inhalt anpasst. Wird der Plan länger, exportierst du einfach neu.</p>
    <label class="field"><span>Uhrzeit fürs Training</span><input type="time" class="input" value="${esc(p.remind)}" data-change="remind"></label>
    <button class="btn ghost" data-act="ics">${IC.cal} Termine in den Kalender exportieren</button></div>
  <h2>Daten & Sicherung</h2><div class="card"><p class="small muted">Deine Daten liegen nur auf diesem iPhone. Sichere sie ab und zu als Datei, z. B. in iCloud Drive. ${S.meta.lastBackup ? `Letzte Sicherung: ${fmtDate(new Date(S.meta.lastBackup))}.` : 'Noch keine Sicherung.'}</p>
    <button class="btn ghost" data-act="export">${IC.share} Sicherung exportieren</button>
    <button class="btn ghost" style="margin-top:8px" data-act="import">${IC.download} Sicherung einspielen</button>
    <button class="btn ghost danger" style="margin-top:8px" data-act="wipe">${IC.trash} Alle Daten löschen</button></div>
  <h2>Hilfe</h2>${HELP.map(h => `<details class="help"><summary><b>${h.t}</b>${IC.next}</summary>${h.b}</details>`).join('')}
  <p class="tiny faint center" style="margin-top:20px">Läuft. ${APP_VERSION} – deine Trainingsdaten bleiben auf deinem Gerät</p>`;
};

/* ------------------------------------------------------------------ */
/* Training nachtragen                                                 */
/* ------------------------------------------------------------------ */
VIEWS.manual = function viewManual({ item }) {
  const it = item ? findItem(item) : null;
  if (!MAN.d || MAN.d.item !== (item || null)) MAN.d = { item: item || null, type: it ? (it.kind === 'run' ? 'run' : 'kraft') : 'run', date: ymd(it && it.date <= day0() ? it.date : new Date()), min: it ? String(Math.round(itemDurSec(it) / 60)) : '30', km: '', note: '' };
  const D = MAN.d;
  let html = topbar(it ? 'Als erledigt eintragen' : 'Training nachtragen');
  html += it ? `<div class="card"><div class="small muted">Geplante Einheit</div><b>${esc(itemShort(it))}</b><div class="small muted">${fmtDate(it.date)}</div><button class="linkbtn" data-act="alt" data-item="${it.id}">${IC.swap} Stattdessen anderen Sport gemacht?</button></div>`
    : `<button class="linkbtn" style="margin:0 0 4px" data-act="alt">${IC.swap} Badminton, Rad & Co.? Als anderen Sport eintragen</button><div class="seg3">${[['run', 'Lauf'], ['kraft', 'Kraft'], ['nacken', 'Nacken']].map(([k, l]) => `<button class="${D.type === k ? 'on' : ''}" data-act="man-type" data-v="${k}">${l}</button>`).join('')}</div>`;
  html += `<div class="card"><label class="field"><span>Datum</span><input type="date" class="input" value="${D.date}" max="${ymd(new Date())}" data-input="man" data-key="date"></label>
    <label class="field"><span>Dauer in Minuten</span><input type="number" inputmode="numeric" min="1" max="600" class="input" value="${esc(D.min)}" data-input="man" data-key="min"></label>
    ${D.type === 'run' ? `<label class="field"><span>Distanz in km (optional)</span><input type="text" inputmode="decimal" class="input" value="${esc(D.km)}" placeholder="z. B. 4,5" data-input="man" data-key="km"></label>` : ''}</div>
    ${feelPicker()}<textarea class="input" rows="2" placeholder="Notiz (optional)" data-input="man" data-key="note">${esc(D.note)}</textarea>
    <button class="btn primary" style="margin-top:14px" data-act="man-save">${IC.check} Speichern</button>`;
  return html;
};

/* ------------------------------------------------------------------ */
/* Anderer Sport (Ersatz oder Bonus)                                   */
/* ------------------------------------------------------------------ */
const ALTF = { d: null };
// offene (oder ausgelassene) Einheiten der Planwoche, in der das Datum liegt
function openItemsAround(date, keepId = null) {
  const d = day0(date), wk = schedule().find(w => d >= w.start && d <= w.end);
  if (!wk) return [];
  return wk.items.filter(i => { const st = itemStatus(i); return !st || st === 'skipped' || i.id === keepId; });
}
function altDefaultTarget(D, list) {
  if (D.item && list.some(i => i.id === D.item)) return D.item;
  const sp = sportById(D.sport), day = parseYmd(D.date), fit = i => !sp.cat || i.kind === sp.cat;
  const same = list.filter(i => sameDay(i.date, day));
  if (same.length) return (same.find(fit) || same[0]).id; // Einheit vom selben Tag ersetzen
  const missed = list.filter(i => i.date < day && fit(i));
  if (missed.length) return missed[0].id; // verpasste passende Einheit dieser Woche
  return 'bonus'; // sonst zusätzlich – künftige Einheiten nur auf Wunsch
}
function altHint(sp, target) {
  if (target === 'bonus') return 'Zusätzliche Einheit: zählt in Statistik und Abzeichen. Plane danach genug Erholung ein, bevor die nächste harte Einheit kommt.';
  const it = findItem(target);
  if (!it) return '';
  let h = (it.kind === 'run' ? sp.run : sp.kraft) || (it.kind === 'run' ? 'Zählt als Ersatz für den Lauf – Ausdauer ist dabei das Wichtigste.' : 'Zählt als Ersatz für die Kraft-Einheit – Bauch, Rücken und Nacken sollten dabei gefordert sein.');
  if (it.kind === 'run') {
    const others = schedule()[it.w].items.filter(i => i.kind === 'run' && i.id !== it.id);
    if (!others.some(i => { const st = itemStatus(i); return st !== 'replaced' && st !== 'skipped'; })) h += ' ' + RUN_GAP;
  }
  return h;
}
const radioRow = (v, title, sub, on) => `<button class="radio ${on ? 'on' : ''}" data-act="alt-target" data-v="${esc(v)}"><i></i><span><b>${esc(title)}</b><br><span class="small muted">${esc(sub)}</span></span></button>`;
VIEWS.alt = function viewAlt({ item }) {
  const it0 = item ? findItem(item) : null, today = day0();
  if (!ALTF.d || ALTF.d.item !== (item || null)) {
    ALTF.d = { item: item || null, sport: (S.meta.altRecent || [])[0] || 'badminton', custom: '', date: ymd(it0 && it0.date < today ? it0.date : new Date()), min: '60', km: '', intensity: 2, target: 'auto', note: '' };
  }
  const D = ALTF.d, sp = sportById(D.sport), list = openItemsAround(parseYmd(D.date), D.item);
  if (D.target === 'auto' || (D.target !== 'bonus' && !list.some(i => i.id === D.target))) D.target = altDefaultTarget(D, list);
  const recent = (S.meta.altRecent || []).map(sportById), seen = new Set(recent.map(x => x.id));
  const all = [...recent, ...SPORTS.filter(x => !seen.has(x.id))];
  const when = i => (sameDay(i.date, today) ? 'heute' : i.date < today ? (itemStatus(i) === 'skipped' ? 'ausgelassen' : 'noch offen') : 'geplant');
  return topbar('Anderer Sport') + `<p class="muted small" style="margin-top:0">Badminton, Rad & Co. zählen mit – als Ersatz für eine geplante Einheit oder als Bonus.</p>
    <div class="sportgrid">${all.map(x => `<button class="${x.id === D.sport ? 'on' : ''}" data-act="alt-sport" data-v="${esc(x.id)}"><span class="emo">${x.icon}</span><small>${esc(x.name)}</small></button>`).join('')}</div>
    ${D.sport === 'custom' ? `<input class="input" placeholder="Welche Sportart? z. B. Klettern" value="${esc(D.custom)}" data-input="alt" data-key="custom">` : ''}
    <div class="card"><label class="field" style="margin-top:0"><span>Datum</span><input type="date" class="input" value="${D.date}" max="${ymd(new Date())}" data-change="alt-date"></label>
      <div class="${sp.dist ? 'grid2' : ''}"><label class="field"><span>Dauer in Minuten</span><input type="number" inputmode="numeric" min="1" max="900" class="input" value="${esc(D.min)}" data-input="alt" data-key="min"></label>
      ${sp.dist ? `<label class="field"><span>Distanz km (optional)</span><input type="text" inputmode="decimal" class="input" value="${esc(D.km)}" placeholder="z. B. 25" data-input="alt" data-key="km"></label>` : ''}</div>
      <div class="small muted">Wie intensiv war es?</div>
      <div class="seg3">${[1, 2, 3].map(v => `<button class="${D.intensity === v ? 'on' : ''}" data-act="alt-int" data-v="${v}">${INT[v][0].toUpperCase() + INT[v].slice(1)}</button>`).join('')}</div></div>
    <h2>Zählt als</h2><div class="card list">
      ${list.map(i => radioRow(i.id, `Ersatz für ${i.kind === 'run' ? 'Lauf' : 'Kraft'}: ${itemShort(i)}`, `${fmtDate(i.date)} (${when(i)})`, D.target === i.id)).join('')}
      ${radioRow('bonus', 'Zusätzlich (Bonus)', 'Zählt in Statistik und Abzeichen, nicht im Plan', D.target === 'bonus')}</div>
    ${list.length ? '' : '<p class="small muted">In dieser Planwoche ist nichts mehr offen – die Einheit zählt als Bonus.</p>'}
    <div class="card hint">💡 ${esc(altHint(sp, D.target))}</div>
    ${feelPicker()}<textarea class="input" rows="2" placeholder="Notiz (optional)" data-input="alt" data-key="note">${esc(D.note)}</textarea>
    <button class="btn primary k-alt" style="margin-top:14px" data-act="alt-save">${IC.check} Speichern</button>`;
};

/* ------------------------------------------------------------------ */
/* Lauf-Tracker                                                        */
/* ------------------------------------------------------------------ */
function gpsQuality() {
  const g = RUN.gps;
  if (g.err) return { cls: 'bad', short: 'GPS aus', text: g.err };
  if (g.acc == null || Date.now() - g.at > 60000) return { cls: 'wait', short: 'GPS …', text: 'Suche GPS-Signal …' };
  const a = Math.round(g.acc);
  if (a <= 15) return { cls: 'good', short: `GPS ±${a} m`, text: `GPS bereit (±${a} m)` };
  if (a <= 35) return { cls: 'ok', short: `GPS ±${a} m`, text: `GPS ok (±${a} m)` };
  return { cls: 'weak', short: `GPS ±${a} m`, text: `Signal noch ungenau (±${a} m)` };
}
function gpsBoxHtml() {
  const q = gpsQuality();
  const extra = q.cls === 'bad' ? `Ohne Standort wird nur die Zeit gemessen. <a href="#" data-act="gps-help">So aktivierst du GPS</a>`
    : q.cls === 'wait' || q.cls === 'weak' ? 'Draußen unter freiem Himmel geht es am schnellsten. Du kannst auch schon starten.' : 'Alles bereit.';
  return `<span class="dot ${q.cls}"></span><div style="flex:1"><b>${esc(q.text)}</b><div class="small muted">${extra}</div></div>`;
}
const RUN = {
  st: null, watchId: null, timer: null, cdTimer: null, gps: { acc: null, at: 0, err: null },
  prepare({ itemId, test } = {}) {
    if (this.st && this.st.phase === 'running') return false;
    const it = itemId ? findItem(itemId) : null, segs = test ? RUN_TEST : it ? parseRun(it.code) : null;
    this.st = { id: uid(), phase: 'ready', test: !!test, planItem: it ? it.id : null, title: test ? 'Lauf-Test' : it ? itemShort(it) : 'Freier Lauf', code: it ? it.code : null, name: it ? it.name : null,
      segs: segs ? segs.map(s => ({ ...s })) : null, total: segs ? segs.reduce((a, s) => a + s.s, 0) : 0,
      startedAt: 0, resumedAt: 0, activeMs: 0, paused: false, pausedAt: 0, breaks: [], dist: 0, pts: [], last: null, recent: [], splits: [], lastSplitT: 0, alt: null, up: null,
      segIdx: -1, beepMark: '', halfSaid: false, doneSaid: false, savedAt: 0 };
    this.gps = { acc: null, at: 0, err: null };
    this.startWatch(); Wake.on();
    return true;
  },
  startWatch() {
    if (!('geolocation' in navigator)) { this.gps.err = 'Dieses Gerät liefert keinen Standort'; return; }
    if (this.watchId != null) return;
    try { this.watchId = navigator.geolocation.watchPosition(p => this.onFix(p), e => this.onErr(e), { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 }); }
    catch (e) { this.gps.err = 'GPS konnte nicht gestartet werden'; }
  },
  stopWatch() { if (this.watchId != null) { try { navigator.geolocation.clearWatch(this.watchId); } catch (e) { /* egal */ } } this.watchId = null; },
  onErr(e) {
    if (e && e.code === 1) this.gps.err = 'Standortzugriff nicht erlaubt';
    else if (e && e.code === 2) this.gps.err = 'Standort nicht verfügbar';
    this.refreshGps();
  },
  onFix(p) {
    const c = p.coords; Object.assign(this.gps, { acc: c.accuracy, at: Date.now(), err: null, lat: c.latitude, lon: c.longitude });
    const st = this.st;
    if (st && st.phase === 'running' && !st.paused && c.accuracy <= 35) this.addPoint(c.latitude, c.longitude, c.accuracy, c.altitude, c.altitudeAccuracy);
    this.refreshGps();
  },
  addPoint(lat, lon, acc, alt, altAcc) {
    const st = this.st, t = this.activeSec(), p = { lat, lon, t }, rec = [+lat.toFixed(6), +lon.toFixed(6), Math.round(t)];
    const A = st.alt || (st.alt = { sum: 0, n: 0, acc: 0, k: 0 }); // Höhe: Mittel aller Messungen seit dem letzten Punkt
    if (Number.isFinite(alt) && !(altAcc > 20)) { A.sum += alt; A.n++; A.acc += altAcc > 0 ? altAcc : 10; A.k++; }
    if (A.n) rec.push(Math.round(A.sum / A.n * 10) / 10);
    const add = () => { st.pts.push(rec); A.sum = A.n = 0; if (rec.length > 3) { const C = climbOf(st.pts, A.acc / A.k); if (C) st.up = C.up; } };
    if (!st.last) { st.last = p; add(); return; }
    const d = dist(st.last, p), dt = t - st.last.t;
    if (d < Math.max(5, acc * 0.5)) return; // GPS-Zittern ignorieren
    if (d / Math.max(dt, 0.5) > 7) { if (dt > 20) { st.last = p; st.pts.push(null); add(); } return; } // unplausibel schnell
    const prev = st.dist; st.dist += d;
    while (st.dist >= (st.splits.length + 1) * 1000) {
      const target = (st.splits.length + 1) * 1000, tc = st.last.t + (target - prev) / d * dt;
      st.splits.push(Math.round(tc - st.lastSplitT)); st.lastSplitT = tc;
      if (S.profile.kmVoice) Voice.say(`Kilometer ${st.splits.length}. Zeit: ${sayDur(tc)}. Tempo: ${sayPace(st.splits[st.splits.length - 1])}.`, true);
    }
    st.last = p; add();
    st.recent.push({ d: st.dist, t });
    while (st.recent.length > 2 && t - st.recent[0].t > 40) st.recent.shift();
  },
  activeSec() { const st = this.st; if (!st || !st.startedAt) return 0; return (st.activeMs + (st.paused || !st.resumedAt ? 0 : Date.now() - st.resumedAt)) / 1000; },
  curPace() {
    const st = this.st, r = st.recent;
    if (r.length < 2) return NaN;
    const a = r[0], b = r[r.length - 1];
    if (this.activeSec() - b.t > 15) return NaN;
    const d = b.d - a.d, dt = b.t - a.t;
    return d >= 25 && dt >= 5 ? dt / (d / 1000) : NaN;
  },
  begin() {
    const st = this.st; if (!st) return;
    Sound.unlock(); Wake.on(); st.phase = 'countdown'; replace('running');
    let n = 3; Sound.beep(660, 0.12);
    clearInterval(this.cdTimer);
    this.cdTimer = setInterval(() => {
      n--; const el = document.getElementById('r-count');
      if (n > 0) { if (el) el.textContent = n; Sound.beep(660, 0.12); }
      else { clearInterval(this.cdTimer); this.cdTimer = null; if (el) el.remove(); this.go(); }
    }, 1000);
  },
  go() {
    const st = this.st; if (!st) return;
    st.phase = 'running'; st.startedAt = Date.now(); st.resumedAt = st.startedAt; st.paused = false;
    Sound.beep(988, 0.3);
    if (!st.segs) Voice.say('Los geht’s! Viel Spaß beim Laufen.');
    clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 500);
    this.tick(); this.persist();
  },
  tick() {
    const st = this.st; if (!st || st.phase !== 'running') return;
    if (st.segs && !st.paused) this.checkSegments(this.activeSec());
    this.updateUI();
    if (Date.now() - st.savedAt > 8000) this.persist();
  },
  checkSegments(t) {
    const st = this.st, segs = st.segs, info = segInfo(segs, t);
    if (info.idx !== st.segIdx) {
      st.segIdx = info.idx;
      if (st.test) { if (info.idx === 1) st.d1 = st.dist; if (info.idx >= 2 && st.d2 == null) st.d2 = st.dist; this.updateCtrl(); }
      if (info.idx < segs.length) { Voice.say(st.test ? RUN_TEST_SAY[info.idx] : segAnnounce(segs, info.idx)); Sound.signal(segs[info.idx].k); if (info.idx) Buzz.send(`${segs[info.idx].label}${st.test ? '' : ', ' + segMin(segs[info.idx].s)}`); }
      else if (!st.doneSaid) { st.doneSaid = true; Sound.fanfare(); Voice.say(st.test ? 'Fertig. Tippe auf Beenden, dann siehst du dein Ergebnis.' : 'Geschafft! Dein Lauf für heute ist komplett. Tippe auf Beenden – oder lauf einfach weiter.'); }
    }
    if (info.idx < segs.length) {
      const sec = Math.ceil(info.remain), mark = info.idx + ':' + sec;
      if (sec >= 1 && sec <= 3 && st.beepMark !== mark) { st.beepMark = mark; Sound.beep(660, 0.1); }
    }
    if (!st.halfSaid && !st.test && st.total >= 900 && t >= st.total / 2 && info.idx < segs.length) { st.halfSaid = true; Voice.say('Halbzeit. Weiter so!', true); }
  },
  updateUI() {
    const st = this.st; if (!st) return;
    const t = this.activeSec();
    for (const x of ['r', 'm']) { // r = Zahlen, m = große Karte
      setNum(x + '-time', fmtDur(t)); setNum(x + '-dist', fmtKm(st.dist)); setNum(x + '-cur', fmtPace(this.curPace())); setNum(x + '-up', st.up == null ? '–' : fmtNum(Math.round(st.up)));
    }
    setNum('r-avg', st.dist >= 50 ? fmtPace(t / (st.dist / 1000)) : '–:–');
    let label = 'Freier Lauf', remain = fmtDur(t), part = 0;
    if (!st.segs) { setNum('r-big', fmtDur(t)); }
    else {
      const info = segInfo(st.segs, t), color = k => ['r-segcard', 'm-card'].forEach(id => { const el = document.getElementById(id); if (el) el.dataset.k = k; });
      if (info.idx < st.segs.length) {
        const s = st.segs[info.idx], nx = st.segs[info.idx + 1];
        color(s.k); part = (1 - info.remain / s.s) * 100;
        const up = st.test && info.idx === 1; // Test: Laufzeit zählt hoch
        label = s.label; remain = fmtDur(up ? t - info.start : Math.ceil(info.remain));
        setText('r-seg-label', label); setNum('r-seg-remain', remain); setWidth('r-seg-bar', part);
        setText('r-next', up ? 'Locker genug, um in ganzen Sätzen zu sprechen. Nach 30 Minuten ist Schluss.' : nx ? `Danach: ${nx.label}${st.test ? '' : ` (${segMin(nx.s)})`}` : 'Danach: geschafft!');
      } else {
        color('done');
        label = 'Geschafft!'; remain = fmtDur(t); part = 100;
        setText('r-seg-label', 'Geschafft. Läuft.'); setNum('r-seg-remain', fmtDur(t)); setWidth('r-seg-bar', 100);
        setText('r-next', st.test ? 'Tippe auf Beenden, dann siehst du dein Ergebnis.' : 'Du kannst jetzt beenden – oder einfach weiterlaufen.');
      }
      setWidth('r-total-bar', t / st.total * 100);
      setText('r-total-text', `${fmtDur(Math.min(t, st.total))} von ${fmtDur(st.total)}`);
      setText('r-total-left', t < st.total ? `noch ${fmtDur(st.total - t)}` : 'Plan erfüllt ✓');
    }
    setText('m-label', st.paused ? 'Pausiert' : label.split(':')[0]); setNum('m-big', remain); setWidth('m-bar', part);
    document.body.classList.toggle('paused', !!st.paused);
    if (POCKET.on) {
      setNum('p-time', st.segs ? remain : fmtDur(t));
      setText('p-seg', st.paused ? 'Pausiert' : st.segs ? label : 'Freier Lauf');
      setText('p-sub', `${fmtDur(t)} – ${fmtKm(st.dist)} km`);
    }
  },
  refreshGps() {
    const box = document.getElementById('gpsbox'); if (box) box.innerHTML = gpsBoxHtml();
    const pill = document.getElementById('r-gps');
    if (pill) { const q = gpsQuality(); pill.className = 'gpspill ' + q.cls; pill.textContent = q.short; }
    MAP.live();
  },
  pause() {
    const st = this.st; if (!st || st.paused || st.phase !== 'running') return;
    st.activeMs += Date.now() - st.resumedAt; st.resumedAt = 0; st.paused = true; st.pausedAt = Date.now(); st.last = null; st.recent = [];
    if (st.pts.length && st.pts[st.pts.length - 1] !== null) st.pts.push(null);
    Voice.say('Pausiert.'); this.persist(); this.updateCtrl(); this.updateUI();
  },
  resume() {
    const st = this.st; if (!st || !st.paused) return;
    if (st.pausedAt) (st.breaks = st.breaks || []).push([Math.round(st.activeMs / 1000), Math.round((Date.now() - st.pausedAt) / 1000)]);
    st.paused = false; st.pausedAt = 0; st.resumedAt = Date.now();
    Voice.say('Weiter geht’s.'); this.persist(); this.updateCtrl(); this.updateUI();
  },
  updateCtrl() { setHtml('r-ctrl', runCtrlHtml()); setHtml('m-ctrl', runCtrlHtml()); },
  testNext() { // Lauf-Test: Aufwärmen vorzeitig beenden bzw. Laufteil stoppen
    const st = this.st; if (!st || !st.test || st.phase !== 'running') return;
    const info = segInfo(st.segs, this.activeSec()); if (info.idx > 1) return;
    st.segs[info.idx].s = Math.max(1, Math.floor(this.activeSec() - info.start));
    st.total = st.segs.reduce((a, s) => a + s.s, 0);
    this.tick(); this.persist();
  },
  async askFinish() {
    const st = this.st; if (!st) return;
    const t = this.activeSec(), early = st.segs && !st.test && t < st.total * 0.6;
    const v = await ask(st.test ? 'Lauf-Test beenden?' : 'Lauf beenden?', early ? `Du hast ${Math.round(t / st.total * 100)} % des Ablaufs geschafft – auch das zählt.` : '', [{ label: 'Beenden & auswerten', value: true, cls: 'primary k-run' }, { label: 'Weiterlaufen', value: false, cls: 'ghost' }]);
    if (v) this.finish();
  },
  finish() {
    const st = this.st; if (!st) return;
    if (!st.paused && st.resumedAt) st.activeMs += Date.now() - st.resumedAt;
    st.paused = true; st.resumedAt = 0; st.phase = 'done'; st.endedAt = Date.now();
    clearInterval(this.timer); this.timer = null; this.stopWatch(); Wake.off(); POCKET.close(); MAP.close();
    document.body.classList.remove('paused');
    this.persist(); this.preset(); replace('runSummary');
  },
  preset() { // Vorauswahl der Auswertung: Wie viel vom Laufteil wurde geschafft?
    const st = this.st, segs = st.segs || []; let acc = 0, plan = 0, done = 0;
    for (const s of segs) { if (s.k !== 'walk') { plan += s.s; done += clamp(st.activeMs / 1000 - acc, 0, s.s); } acc += s.s; }
    UIF.feel = 3; UIF.result = !plan || done / plan >= 0.95 ? 'all' : 'no';
  },
  persist() { const st = this.st; if (!st) return; st.savedAt = Date.now(); try { localStorage.setItem('activeRun', JSON.stringify(st)); } catch (e) { /* voll */ } },
  clear() {
    clearInterval(this.timer); clearInterval(this.cdTimer); this.timer = this.cdTimer = null;
    this.stopWatch(); Wake.off(); POCKET.close(); MAP.close(); this.st = null; document.body.classList.remove('paused');
    try { localStorage.removeItem('activeRun'); } catch (e) { /* egal */ }
  },
  async save() {
    const st = this.st; if (!st) return;
    const t = st.activeMs / 1000; let distM = st.dist;
    const kmIn = document.getElementById('sum-km');
    if (kmIn && kmIn.value) { const v = parseFloat(kmIn.value.replace(',', '.')); if (v > 0) distM = v * 1000; }
    const nPts = st.pts.filter(Boolean).length, noteEl = document.getElementById('sum-note');
    const log = { id: st.id, type: 'run', date: new Date(st.startedAt || Date.now()).toISOString(), title: st.title, planItem: st.planItem, code: st.code,
      durationSec: Math.round(t), distanceM: Math.round(distM), splits: st.splits, maxContSec: Math.round(maxContinuous(st.segs, t, distM)),
      plannedSec: st.test ? 0 : st.total, feel: UIF.feel, note: noteEl ? noteEl.value.trim() : '', hasTrack: nPts > 1 };
    if (st.breaks && st.breaks.length) log.breaks = st.breaks; // [Trainingssekunde, Länge der Pause]
    log.elapsedSec = Math.round(t + (st.breaks || []).reduce((a, x) => a + x[1], 0));
    const C = st.alt && st.alt.k ? climbOf(st.pts, st.alt.acc / st.alt.k) : null;
    if (C) { log.up = Math.round(C.up); log.down = Math.round(C.down); } // Höhenmeter
    if (st.test) log.test = true;
    if (st.planItem && st.segs) log.result = UIF.result;
    if (log.hasTrack) { try { await Store.set('track:' + log.id, st.pts); } catch (e) { log.hasTrack = false; } }
    if (st.test) { const r = runTestResult(st); log.maxContSec = r.contSec; this.clear(); await saveTest(log, { id: log.id, at: log.date, kind: 'run', ...r, feel: UIF.feel }); return; }
    S.logs.push(log);
    if (st.planItem) S.items[st.planItem] = { status: 'done', log: log.id, at: log.date, code: st.code, name: st.name || null };
    const prog = adaptRun(log);
    this.clear(); await saveNow(); afterSessionSaved(log, prog);
  },
  async discard() {
    const v = await ask('Lauf verwerfen?', 'Der Lauf wird nicht gespeichert.', [{ label: 'Verwerfen', value: true, cls: 'danger-fill' }, { label: 'Abbrechen', value: false, cls: 'ghost' }]);
    if (!v) return;
    this.clear(); home();
  },
};
function runCtrlHtml() {
  const st = RUN.st, i = st && st.test && !st.paused && st.phase === 'running' ? Math.max(0, st.segIdx) : 9;
  const next = i > 1 ? '' : `<button class="btn primary big k-run span2" data-act="run-test-next">${i ? `${IC.check} Ich muss gehen` : `${IC.run} Ich laufe jetzt los`}</button>`;
  if (next) return next + `<button class="btn big" data-act="run-pause">${IC.pause} Pause</button><button class="btn ghost big" data-act="run-finish">Beenden</button>`;
  return st && st.paused
    ? `<button class="btn primary big k-run" data-act="run-resume">${IC.play} Weiter</button><button class="btn ghost big" data-act="run-finish">Beenden</button>`
    : `<button class="btn big" data-act="run-pause">${IC.pause} Pause</button><button class="btn ghost big" data-act="run-finish">Beenden</button>`;
}
VIEWS.runReady = function viewRunReady() {
  const st = RUN.st, free = !st.segs;
  return `<header class="topbar"><button class="iconbtn" data-act="run-cancel" aria-label="Abbrechen">${IC.close}</button><div class="tb-title">${free ? 'Freier Lauf' : st.test ? 'Lauf-Test' : 'Lauf vorbereiten'}</div><div class="tb-right"></div></header>
    ${st.test ? `<div class="card hero k-run"><h3 class="hero-title">Wie lange läufst du locker am Stück?</h3><ol class="small steps"><li>5 Minuten zügig gehen zum Aufwärmen</li><li>Locker laufen, so lange es gut geht (höchstens 30 Minuten). Du solltest noch in ganzen Sätzen sprechen können.</li><li>Wenn du gehen musst: „Ich muss gehen“ tippen, dann 5 Minuten auslaufen</li></ol></div>
    <div class="card note small muted">Kein Wettlauf: Langsam ist richtig. Bei Schmerzen, Schwindel, Brustschmerz oder Atemnot sofort aufhören und ärztlich abklären lassen.</div>` : `<div class="card hero k-run"><h3 class="hero-title">${esc(st.title)}</h3>${free ? '<p class="muted small">Ohne Vorgaben – Zeit, Distanz und Pace werden gemessen.</p>' : `<p class="muted small">Gesamt ${fmtMin(st.total)}</p>${timeline(st.segs)}<div class="small" style="margin-top:6px">${describeRun(st.code).map(esc).join('<br>')}</div>`}</div>`}
    <div class="card gpsbox" id="gpsbox">${gpsBoxHtml()}</div>
    <div class="card small muted" style="display:flex;gap:10px">${IC.info}<span>Lass die App während des Laufs geöffnet – das Display bleibt automatisch an. Mit dem Schloss oben rechts schaltest du auf einen schwarzen Bildschirm (spart Akku, sperrt Berührungen).</span></div>${watchHint()}
    <label class="toggle card"><span><b>Sprachansagen</b></span><input type="checkbox" data-change="pref" data-key="voice" ${S.profile.voice ? 'checked' : ''}><i></i></label>
    <div class="sticky-bottom"><button class="btn primary big" data-act="run-begin">${IC.play} ${st.test ? 'Lauf-Test starten' : 'Lauf starten'}</button></div>`;
};
VIEWS.running = function viewRunning() {
  const st = RUN.st, free = !st.segs;
  return `<div class="runbox"><div class="run-top"><div class="ellip">${esc(st.title)}</div><span class="gpspill" id="r-gps">GPS …</span><button class="iconbtn" data-act="pocket" aria-label="Taschenmodus">${IC.lock}</button></div>
    ${free ? `<div class="free-time tn" id="r-big">0:00</div>` : `<div class="segcard" id="r-segcard"><div class="seg-label" id="r-seg-label">Bereit</div><div class="seg-time tn" id="r-seg-remain">0:00</div><div class="bar thin"><i id="r-seg-bar"></i></div><div class="small seg-next" id="r-next"></div></div>`}
    <div class="statgrid">
      <div class="stat"><div class="v tn" id="r-time">0:00</div><div class="l">Zeit</div></div>
      <div class="stat"><div class="v tn" id="r-dist">0,00</div><div class="l">Kilometer</div></div>
      <div class="stat"><div class="v tn" id="r-avg">–:–</div><div class="l">Ø Pace /km</div></div>
      <div class="stat"><div class="v tn" id="r-cur">–:–</div><div class="l">Aktuell /km</div></div>
    </div>
    ${free || st.test ? '' : `<div class="total"><div class="bar k-run"><i id="r-total-bar"></i></div><div class="small muted spread"><span id="r-total-text"></span><span id="r-total-left"></span></div></div>`}
    <div class="map" id="r-map" data-act="map-open"></div>
    <div class="run-ctrl" id="r-ctrl">${runCtrlHtml()}</div></div>
    ${st.phase === 'countdown' ? '<div class="countdown num" id="r-count">3</div>' : ''}`;
};
VIEWS.runSummary = function viewRunSummary() {
  const st = RUN.st, t = st.activeMs / 1000, hasDist = st.dist >= 50;
  if (st.test) {
    const r = runTestResult(st), ok = r.contSec >= 20;
    return `<header class="topbar"><div class="tb-left"></div><div class="tb-title">Lauf-Test</div><div class="tb-right"></div></header>
      <div class="card hero k-run"><h3 class="hero-title">${ok ? 'So lange bist du gelaufen' : 'Der Laufteil fehlt noch'}</h3>
      ${ok ? `<div class="grid3">${big('Am Stück', fmtDur(r.contSec))}${big('Strecke', r.distM >= 50 ? fmtKm(r.distM) : '–', 'km')}${big('Tempo', r.distM >= 200 ? fmtPace(r.contSec / (r.distM / 1000)) : '–:–', '/km')}</div>` : '<p class="muted small">Du hast den Test beendet, bevor das Laufen begonnen hat. Starte ihn einfach noch einmal.</p>'}</div>
      ${ok ? feelPicker() + `<textarea class="input" id="sum-note" rows="2" placeholder="Notiz (optional)"></textarea><button class="btn primary big k-run" style="margin-top:14px" data-act="run-save">${IC.check} Ergebnis speichern</button>` : ''}
      <button class="btn ghost" style="margin-top:8px" data-act="run-discard">Verwerfen</button>`;
  }
  let html = `<header class="topbar"><div class="tb-left"></div><div class="tb-title">Geschafft!</div><div class="tb-right"></div></header>
    <div class="card hero k-run"><h3 class="hero-title">${esc(st.title)}</h3>
    <div class="grid3">${big('Distanz', hasDist ? fmtKm(st.dist) : '–', 'km')}${big('Zeit', fmtDur(t))}${big('Ø Pace', hasDist ? fmtPace(t / (st.dist / 1000)) : '–:–', '/km')}</div>
    ${st.segs ? `<p class="small muted" style="margin:10px 0 0">${Math.min(100, Math.round(t / st.total * 100))} % des geplanten Ablaufs</p>` : ''}${climbText(st)}</div>`;
  if (st.pts.filter(Boolean).length > 1) html += '<div id="route"></div>';
  if (st.splits.length) html += `<div class="card">${splitRows(st.splits)}</div>`;
  if (!hasDist) html += `<div class="card"><label class="field" style="margin:0"><span>Distanz nachtragen in km (optional)</span><input type="text" inputmode="decimal" class="input" id="sum-km" placeholder="z. B. 3,2"></label><p class="tiny muted" style="margin:8px 0 0">Ohne GPS wurde nur die Zeit gemessen.</p></div>`;
  html += (st.planItem && st.segs ? resultPicker(st.code) : '') + feelPicker() + (st.planItem ? adaptNote('Danach richtet sich dein nächster Lauf.') : '') + `<textarea class="input" id="sum-note" rows="2" placeholder="Notiz (optional) – Wetter, Strecke, wie es lief"></textarea>
    <button class="btn primary big k-run" style="margin-top:14px" data-act="run-save">${IC.check} Speichern</button>
    <button class="btn ghost" style="margin-top:8px" data-act="run-discard">Verwerfen</button>`;
  return html;
};

// Taschenmodus: schwarzer Bildschirm, entsperren durch Gedrückthalten
const POCKET = {
  on: false,
  open() {
    if (this.on) return;
    this.on = true;
    const d = document.createElement('div');
    d.className = 'pocket'; d.id = 'pocket';
    d.innerHTML = `<div class="p-label" id="p-seg"></div><div class="pt tn" id="p-time">0:00</div><div class="p-sub num" id="p-sub"></div><div class="unlock" id="p-unlock"><svg viewBox="0 0 100 100" class="prog"><circle cx="50" cy="50" r="46" id="p-ring"/></svg>${IC.lock}</div><div class="p-hint">Zum Entsperren gedrückt halten</div>`;
    document.body.appendChild(d);
    const u = d.querySelector('#p-unlock'), ringEl = d.querySelector('#p-ring'), C = 2 * Math.PI * 46;
    ringEl.style.strokeDasharray = C; ringEl.style.strokeDashoffset = C;
    let t0 = 0, raf = 0;
    const stop = () => { cancelAnimationFrame(raf); ringEl.style.strokeDashoffset = C; t0 = 0; };
    const step = () => { const p = Math.min(1, (performance.now() - t0) / 1100); ringEl.style.strokeDashoffset = C * (1 - p); if (p >= 1) { this.close(); return; } raf = requestAnimationFrame(step); };
    u.addEventListener('pointerdown', e => { e.preventDefault(); t0 = performance.now(); raf = requestAnimationFrame(step); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => u.addEventListener(ev, stop));
    d.addEventListener('contextmenu', e => e.preventDefault());
    RUN.updateUI();
  },
  close() { this.on = false; const d = document.getElementById('pocket'); if (d) { d.remove(); MAP.live(); } },
};

/* ------------------------------------------------------------------ */
/* Kraft-Player                                                        */
/* ------------------------------------------------------------------ */
const KP = {
  st: null, timer: null,
  prepare({ itemId, variant, test } = {}) {
    const it = itemId ? findItem(itemId) : null, v = test ? 'T' : it ? it.variant : (variant || 'N');
    const steps = test ? buildKraftTest() : it ? buildKraft(it.variant, it.phase, S.plan.level, it.deload) : buildKraft(v, 0, S.plan ? S.plan.level : 'einstieg', false);
    this.st = { id: uid(), planItem: it ? it.id : null, variant: v, type: v === 'N' ? 'nacken' : 'kraft', steps, i: 0, startedAt: 0, stepStart: 0, paused: false, pausedAt: 0, pausedTotal: 0, exDone: 0, mark: '', sub: -1, sets: [], pick: false,
      test: !!test, phase: it ? it.phase : 0, deload: !!(it && it.deload), res: {}, marks: {}, meas: {} };
  },
  begin() {
    const st = this.st; if (!st) return;
    Sound.unlock(); Wake.on(); st.startedAt = Date.now();
    clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 200);
    NAV.stack.pop(); NAV.stack.push({ view: 'kraftPlayer', params: {} });
    this.enterStep(0); window.scrollTo(0, 0);
  },
  elapsed() { const st = this.st; return ((st.paused ? st.pausedAt : Date.now()) - st.stepStart) / 1000; },
  enterStep(i) {
    const st = this.st; if (!st) return;
    if (i >= st.steps.length) { this.finish(); return; }
    if (st.paused) { st.pausedTotal += Date.now() - st.pausedAt; st.paused = false; }
    st.i = i; st.stepStart = Date.now(); st.mark = ''; st.sub = -1; st.pick = false;
    const s = st.steps[i];
    if (s.t === 'rest') {
      const nx = st.steps.slice(i + 1).find(x => x.t === 'ex');
      if (!s.short || s.label) Voice.say(`${s.label || 'Pause'}.${nx ? ' Als Nächstes: ' + exLabel(nx) + '.' : ''}`);
      else if (nx) Voice.say(exLabel(nx));
    } else { Voice.say(exAnnounce(s)); Sound.beep(880, 0.15); }
    if (current().view === 'kraftPlayer') render();
  },
  tick() {
    const st = this.st;
    if (!st || st.paused || st.i >= st.steps.length || current().view !== 'kraftPlayer') return;
    const s = st.steps[st.i], e = this.elapsed();
    if (s.test === 'time' && !st.pick) { // Test: Zeit zählt hoch, alle 10 Sekunden ein Ton
      const el = e - s.lead, k = Math.floor(el / 10);
      if (el < 0) { const c = Math.ceil(-el); if (c <= 3 && st.mark !== 'l' + c) { st.mark = 'l' + c; Sound.beep(660, 0.1); } }
      else if (k !== st.sub) { st.sub = k; if (!k) Sound.beep(988, 0.3); else { Sound.beep(740, 0.08); if (k % 3 === 0) Voice.say(`${k * 10} Sekunden`, true); } }
      if (el >= s.max) { Voice.say('Stark. Das reicht.'); this.measure(s.max); return; }
    }
    if (s.t === 'rest' || s.sec) {
      const remain = s.sec - e, sec = Math.ceil(remain);
      if (sec >= 1 && sec <= 3 && st.mark !== 'c' + sec) { st.mark = 'c' + sec; Sound.beep(s.t === 'rest' ? 660 : 520, 0.1); }
      const ex = s.t === 'ex' ? EX[s.id] : null;
      if (ex && ex.switchEvery && remain > 1) {
        const k = Math.floor(e / ex.switchEvery);
        if (k !== st.sub) { if (st.sub >= 0) { Voice.say(ex.switchLabels[k % ex.switchLabels.length]); Sound.beep(740, 0.1); } st.sub = k; }
      }
      if (remain <= 0) { if (s.t === 'ex') { st.exDone++; st.res[st.i] = { ok: true }; Sound.beep(988, 0.22); } this.enterStep(st.i + 1); return; }
    } else if (s.hold) {
      const h = holdState(s, e);
      if (h.done) { st.exDone++; st.res[st.i] = { ok: true }; Sound.beep(988, 0.22); this.enterStep(st.i + 1); return; }
      if (!h.lead) { const m = h.rep + (h.inHold ? 'h' : 'r'); if (st.mark !== m) { st.mark = m; Sound.beep(h.inHold ? 880 : 440, 0.12); } }
    }
    this.updateStepUI();
  },
  updateStepUI() {
    const st = this.st; if (!st) return;
    const s = st.steps[st.i]; if (!s) return;
    const e = this.elapsed(), C = 2 * Math.PI * 88;
    let frac = 0, main = '', unit = '', sub = '';
    if (s.t === 'rest' || s.sec) {
      frac = Math.min(1, e / s.sec); main = fmtDur(Math.ceil(Math.max(0, s.sec - e)));
      unit = s.t === 'rest' ? 'Pause' : (s.side || '');
      const ex = s.t === 'ex' ? EX[s.id] : null;
      if (ex && ex.switchEvery) sub = `Drücken: <b class="hold">${ex.switchLabels[Math.floor(e / ex.switchEvery) % ex.switchLabels.length]}</b>`;
      else if (ex) sub = st.paused ? 'Pausiert' : (ex.sub || 'Halten – ruhig weiteratmen');
      else sub = st.paused ? 'Pausiert' : '';
    } else if (s.hold) {
      const h = holdState(s, e);
      if (h.lead) { main = String(Math.ceil(h.left)); unit = 'Bereit?'; sub = `${s.reps} Wdh.${s.perSide ? ' je Seite' : ''}, je ${s.hold} Sek. halten`; }
      else {
        const shown = Math.min(h.rep + 1, h.total);
        main = s.perSide ? String(Math.ceil(shown / 2)) : String(shown);
        unit = `von ${s.reps}${s.perSide ? (shown % 2 ? ', rechts' : ', links') : ''}`;
        sub = h.inHold ? `<b class="hold">Halten</b> ${Math.ceil(h.phaseLeft)}` : '<b class="rel">Lösen</b>';
        frac = h.frac;
      }
      if (st.paused) sub = 'Pausiert';
    } else if (s.test === 'time') {
      const el = e - s.lead;
      if (el < 0) { main = String(Math.ceil(-el)); unit = 'Bereit?'; sub = 'In Position gehen'; }
      else { main = fmtDur(Math.floor(Math.min(el, s.max))); unit = 'gehalten'; sub = 'Haltung lässt nach? Dann „Stopp“'; frac = Math.min(1, el / s.max); }
      if (st.paused) sub = 'Pausiert';
    } else if (s.test) {
      main = 'Max.'; unit = 'saubere am Stück'; sub = 'Mitzählen, dann „Fertig“ tippen';
    } else if (s.track) {
      main = `${s.lo}–${s.hi}`; unit = s.perSide ? 'Ziel, je Seite' : 'Ziel'; sub = 'Sauber und kontrolliert, dann „Fertig“';
    } else {
      main = `${s.reps}×`; unit = s.perSide ? 'je Seite' : 'Wiederholungen'; sub = 'In Ruhe ausführen, dann „Fertig“ tippen';
    }
    const r = document.getElementById('k-ring'); if (r) r.style.strokeDashoffset = (C * (1 - frac)).toFixed(1);
    setNum('k-main', main); setText('k-unit', unit); setHtml('k-sub', sub);
  },
  done() {
    const st = this.st; if (!st) return;
    const s = st.steps[st.i];
    if (s && s.test === 'time') { this.measure(clamp(Math.round(this.elapsed() - s.lead), 0, s.max)); return; }
    if (s && (s.track || s.test)) { st.pick = true; render(); return; } // erst Wiederholungen erfassen
    st.res[st.i] = { ok: true };
    st.exDone++; this.enterStep(st.i + 1);
  },
  measure(v) { // Testwert festhalten
    const st = this.st, s = st && st.steps[st.i]; if (!s || !s.test) return;
    if (st.meas[s.key] == null) st.exDone++;
    st.meas[s.key] = v;
    if (s.key === 'push') { // kein Liegestütz am Boden: gleich noch einmal am Tisch
      const t = st.steps.findIndex(x => x.key === 'table');
      if (v === 0 && t < 0) st.steps.splice(st.i + 1, 0, { t: 'rest', sec: 40, label: 'Jetzt noch einmal am Tisch' }, { t: 'ex', block: s.block, id: 'push', test: 'reps', key: 'table', table: true, hint: 'Hände auf einen stabilen Tisch, der nicht wegrutschen kann. Zähle nur saubere Liegestütze.' });
      else if (v > 0 && t > st.i) { st.steps.splice(t - 1, 2); delete st.meas.table; }
    }
    this.enterStep(st.i + 1);
  },
  logReps(n) {
    const st = this.st; if (!st) return;
    const s = st.steps[st.i]; if (s && s.test) { this.measure(n); return; }
    if (!s || !s.track) return;
    // Wer zurückgeht und neu zählt, korrigiert den Satz statt einen zweiten anzulegen
    const rec = { i: st.i, id: s.id, lvl: s.lvl, lo: s.lo, hi: s.hi, reps: n }, k = st.sets.findIndex(x => x.i === st.i);
    if (k >= 0) st.sets[k] = rec; else { st.sets.push(rec); st.exDone++; }
    this.enterStep(st.i + 1);
  },
  skip() {
    const st = this.st; if (!st) return;
    const s = st.steps[st.i];
    if (s && isCoreBlock(s)) { // abgebrochene Rumpfübungen merken: Danach richtet sich die Anpassung
      const ok = !!(s.sec || s.hold) && this.elapsed() >= stepSec(s) * 0.9;
      st.res[st.i] = { ok }; if (ok) st.exDone++;
    }
    this.enterStep(st.i + 1);
  },
  prev() {
    const st = this.st; if (!st) return;
    let j = st.i - 1;
    while (j >= 0 && st.steps[j].t !== 'ex') j--;
    if ((st.steps[st.i].t === 'ex' && this.elapsed() > 3) || j < 0) j = st.i;
    this.enterStep(j);
  },
  pause() { const st = this.st; if (!st || st.paused) return; st.paused = true; st.pausedAt = Date.now(); try { window.speechSynthesis.cancel(); } catch (e) { /* egal */ } render(); },
  resume() { const st = this.st; if (!st || !st.paused) return; const d = Date.now() - st.pausedAt; st.stepStart += d; st.pausedTotal += d; st.paused = false; render(); },
  finish() {
    const st = this.st; if (!st) return;
    clearInterval(this.timer); this.timer = null;
    if (st.paused) { st.pausedTotal += Date.now() - st.pausedAt; st.paused = false; }
    st.endedAt = Date.now(); Wake.off(); Sound.fanfare(); Voice.say('Geschafft! Stark gemacht.');
    failedIds(st).forEach(id => { st.marks[id] = -1; });
    UIF.feel = 3; replace('kraftSummary');
  },
  async askEnd() {
    const v = await ask('Einheit beenden?', '', [{ label: 'Beenden & speichern', value: 'save', cls: 'primary' }, { label: 'Weitermachen', value: null, cls: 'ghost' }, { label: 'Verwerfen', value: 'drop', cls: 'danger' }]);
    if (v === 'save') this.finish();
    else if (v === 'drop') { this.clear(); home(); }
  },
  async cancel() { this.clear(); back(); },
  clear() { clearInterval(this.timer); this.timer = null; Wake.off(); this.st = null; },
  async save() {
    const st = this.st; if (!st) return;
    const dur = Math.max(0, (st.endedAt - st.startedAt - st.pausedTotal) / 1000), total = st.steps.filter(x => x.t === 'ex').length, noteEl = document.getElementById('sum-note');
    const log = { id: st.id, type: st.type, date: new Date(st.startedAt).toISOString(), title: KRAFT[st.variant].name, variant: st.variant, planItem: st.planItem,
      durationSec: Math.round(dur), elapsedSec: Math.round((st.endedAt - st.startedAt) / 1000), exercises: Math.min(st.exDone, total), exTotal: total, feel: UIF.feel, note: noteEl ? noteEl.value.trim() : '' };
    if (st.test) { log.test = true; this.clear(); await saveTest(log, { id: log.id, at: log.date, kind: 'kraft', ...st.meas }); return; }
    if (st.sets.length) log.sets = [...st.sets].sort((a, b) => a.i - b.i).map(({ i, ...x }) => x);
    S.logs.push(log);
    if (st.planItem) S.items[st.planItem] = { status: 'done', log: log.id, at: log.date };
    const prog = st.variant === 'N' ? null : adaptKraft(log, { ids: coreIds(st.steps), marks: st.marks, failed: failedIds(st), phase: st.phase, deload: st.deload });
    this.clear(); await saveNow(); afterSessionSaved(log, prog);
  },
  async discard() {
    const v = await ask('Einheit verwerfen?', 'Die Einheit wird nicht gespeichert.', [{ label: 'Verwerfen', value: true, cls: 'danger-fill' }, { label: 'Abbrechen', value: false, cls: 'ghost' }]);
    if (v) { this.clear(); home(); }
  },
};
const kAccent = v => (v === 'N' ? 'k-neck' : 'k-kraft');
VIEWS.kraftReady = function viewKraftReady() {
  const st = KP.st, T = KRAFT[st.variant], k = kAccent(st.variant);
  if (st.test) return `<header class="topbar"><button class="iconbtn" data-act="k-cancel" aria-label="Abbrechen">${IC.close}</button><div class="tb-title">Kraft-Test</div><div class="tb-right"></div></header>
    <div class="card hero k-kraft"><h3 class="hero-title">Vier kurze Tests</h3><div class="muted small">Ca. ${fmtMin(kraftSec(st.steps))} mit Aufwärmen und Pausen, alles mit Ansage.</div><p class="small" style="margin:10px 0 0">Du brauchst: eine Matte oder einen Teppich und eine freie Wand. Leg das iPhone so hin, dass du es in der Übung antippen kannst.</p></div>
    <div class="card note small muted">Es zählt nur, was sauber ist. Bei Schmerzen, Schwindel oder Brustschmerz sofort aufhören und ärztlich abklären lassen.</div>
    ${kraftOverview(st.steps)}
    <div class="sticky-bottom"><button class="btn primary big" data-act="k-begin">${IC.play} Kraft-Test starten</button></div>`;
  const needs = [], has = id => st.steps.some(s => s.id === id), pl = st.steps.find(s => s.id === 'push');
  if (st.variant !== 'N') needs.push('eine Matte oder einen Teppich');
  if (has('wandengel') || has('wallpush') || has('scappush')) needs.push('eine freie Wand');
  const gear = pl ? { 1: 'eine Arbeitsplatte', 2: 'einen stabilen Tisch', 3: 'einen Stuhl an der Wand', 4: 'eine Treppenstufe oder niedrige Bank', 9: 'einen Stuhl oder eine Stufe für die Füße' }[pl.lvl] : '';
  if (gear) needs.push(gear);
  if (has('row')) { needs.push('einen Rucksack mit Büchern oder Wasserflaschen'); if (!(pl && (pl.lvl === 3 || pl.lvl === 9))) needs.push('einen Stuhl zum Abstützen'); }
  const check = pl && S.profile.pushLevel == null ? `<div class="card"><b>Kurzer Liegestütz-Check</b><p class="small muted" style="margin:4px 0 10px">Wie viele saubere Liegestütze am Boden schaffst du am Stück? Danach richtet sich deine Startstufe.</p><div class="chips">${PUSH_START.map(([t, v]) => `<button data-act="push-start" data-v="${v}">${t}</button>`).join('')}</div></div>` : '';
  return `<header class="topbar"><button class="iconbtn" data-act="k-cancel" aria-label="Abbrechen">${IC.close}</button><div class="tb-title">${esc(T.name)}</div><div class="tb-right"></div></header>
    <div class="card hero ${k}"><h3 class="hero-title">${esc(T.long)}</h3><div class="muted small">Ca. ${fmtMin(kraftSec(st.steps))}, alles mit Ansage.</div><p class="small" style="margin:10px 0 0">Du brauchst: ${needs.length ? joinDe(needs) : 'nur dich'}.</p></div>${check}${watchHint()}
    ${kraftOverview(st.steps)}
    <div class="sticky-bottom"><button class="btn primary big" data-act="k-begin">${IC.play} Training starten</button></div>`;
};
function blockOf(st) { const s = st.steps[st.i]; if (s.t === 'ex') return s.block; const nx = st.steps.slice(st.i + 1).find(x => x.t === 'ex'); return nx ? nx.block : 'Ausklang'; }
VIEWS.kraftPlayer = function viewKraftPlayer() {
  const st = KP.st, s = st.steps[st.i]; if (!s) return '';
  const k = kAccent(st.variant), exAll = st.steps.filter(x => x.t === 'ex').length, exIdx = st.steps.slice(0, st.i + 1).filter(x => x.t === 'ex').length || 1;
  const C = 2 * Math.PI * 88;
  const ringHtml = `<div class="kp-ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="88" class="bg"/><circle cx="100" cy="100" r="88" class="fg" id="k-ring" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}" transform="rotate(-90 100 100)"/></svg><div class="kp-center"><div class="kp-main tn" id="k-main"></div><div class="kp-unit" id="k-unit"></div></div></div>`;
  const head = `<header class="topbar"><button class="iconbtn" data-act="k-end" aria-label="Beenden">${IC.close}</button><div class="tb-title">${esc(blockOf(st))}</div><div class="tb-right small muted num">${exIdx}/${exAll}</div></header><div class="bar thin ${k}" style="margin-top:0"><i style="width:${(st.i / st.steps.length * 100).toFixed(1)}%"></i></div>`;
  const pauseBtn = `<button class="btn big grow" data-act="${st.paused ? 'k-resume' : 'k-pause'}">${st.paused ? IC.play + ' Weiter' : IC.pause + ' Pause'}</button>`;
  if (s.t === 'rest') {
    const nx = st.steps.slice(st.i + 1).find(x => x.t === 'ex');
    return head + `<div class="kp ${k} rest"><div class="kp-kind">${esc(s.label || 'Pause')}</div>${ringHtml}<div class="kp-sub" id="k-sub"></div>${nx ? `<div class="card upnext"><div class="small muted">Als Nächstes</div><div class="spread"><b>${esc(exLabel(nx))}</b><span class="target">${esc(exTarget(nx))}</span></div><p class="small muted" style="margin:6px 0 0">${esc(EX[nx.id].how)}</p></div>` : ''}</div>
      <div class="kp-ctrl"><button class="iconbtn big" data-act="k-prev" aria-label="Zurück">${IC.prev}</button><button class="btn primary big grow ${k}" data-act="k-skip">${IC.skip} Weiter</button><button class="iconbtn big" data-act="${st.paused ? 'k-resume' : 'k-pause'}" aria-label="${st.paused ? 'Fortsetzen' : 'Pausieren'}">${st.paused ? IC.play : IC.pause}</button></div>`;
  }
  const e = EX[s.id], plain = (s.reps && !s.hold) || s.track || s.test;
  const area = `${esc(e.area)}${s.id === 'push' && s.lvl != null ? `, Stufe ${s.lvl + 1} von ${PUSH_LEVELS.length}` : ''}${s.mode ? `, ${s.mode === 'harder' ? 'schwere' : 'leichte'} Variante` : ''}${s.side ? `, ${esc(s.side.toLowerCase())}` : ''}`;
  if (st.pick && s.test) return head + `<div class="kp ${k}"><div class="kp-area">${area}</div><h2 class="kp-name">${esc(exName(s))}</h2><div class="kp-kind" style="font-size:30px">Wie viele saubere waren es?</div>
      <div class="repgrid six">${[...Array(30)].map((_, n) => `<button data-act="k-reps" data-v="${n}">${n}</button>`).join('')}<button class="wide" data-act="k-reps" data-v="30">30 oder mehr</button></div></div>
      <div class="kp-ctrl"><button class="btn ghost big grow" data-act="k-unpick">Zurück zur Übung</button></div>`;
  if (st.pick) {
    const from = Math.max(s.id === 'push' ? 0 : 1, s.lo - 5), nums = [];
    for (let n = from; n <= s.hi + 5; n++) nums.push(n);
    return head + `<div class="kp ${k}"><div class="kp-area">${area}</div><h2 class="kp-name">${esc(exName(s))}</h2><div class="kp-kind" style="font-size:30px">Wie viele saubere${s.perSide ? ' pro Seite' : ''}?</div>
      <div class="repgrid">${nums.map(n => `<button class="${n >= s.lo && n <= s.hi ? 'goal' : ''}${n >= s.hi ? ' top' : ''}" data-act="k-reps" data-v="${n}">${n}</button>`).join('')}</div>
      <p class="small muted">${s.id === 'push' ? `Ziel: ${s.lo}–${s.hi}. Schaffst du in allen Sätzen ${s.hi}, steigt die Stufe.` : `Ziel: ${s.lo}–${s.hi} je Seite. Schaffst du überall ${s.hi}, kommt mehr Gewicht in den Rucksack.`}</p></div>
      <div class="kp-ctrl"><button class="btn ghost big grow" data-act="k-unpick">Zurück zur Übung</button></div>`;
  }
  const setup = s.id === 'push' && s.lvl != null ? `<p><b>Aufbau:</b> ${esc(PUSH_LEVELS[s.lvl].setup)}</p>` : '';
  return head + `<div class="kp ${k}"><div class="kp-area">${area}</div><h2 class="kp-name">${esc(exName(s))}</h2>${ringHtml}<div class="kp-sub" id="k-sub"></div>
    <div class="card kp-how">${setup}${s.hint ? `<p><b>${esc(s.hint)}</b></p>` : ''}${s.mode ? `<p><b>${MODE[s.mode]}:</b> ${esc(e[s.mode])}</p>` : ''}<p>${esc(e.how)}</p>${e.cue ? `<p class="small">💡 ${esc(e.cue)}</p>` : ''}${e.easier && !s.mode && !s.test ? `<p class="small muted">Leichter: ${esc(e.easier)}</p>` : ''}<a class="vlink" href="${videoUrl(exName(s))}" target="_blank" rel="noopener">${IC.video} Beispiel-Video suchen</a></div></div>
    <div class="kp-ctrl"><button class="iconbtn big" data-act="k-prev" aria-label="Zurück">${IC.prev}</button>${plain ? `<button class="btn primary big grow ${k}" data-act="k-done">${s.test === 'time' ? `${IC.stop} Stopp` : `${IC.check} Fertig`}</button>` : pauseBtn}<button class="iconbtn big" data-act="k-skip" aria-label="Überspringen">${IC.skip}</button></div>`;
};
VIEWS.kraftSummary = function viewKraftSummary() {
  if (KP.st.test) {
    const m = KP.st.meas, any = Object.keys(m).length, v = (k, u) => (m[k] == null ? ['–'] : [m[k], u]);
    return `<header class="topbar"><div class="tb-left"></div><div class="tb-title">Kraft-Test</div><div class="tb-right"></div></header>
      <div class="card hero k-kraft"><h3 class="hero-title">${any ? 'Deine Werte' : 'Noch keine Werte'}</h3>${any ? `<div class="grid2 vals">${big(m.push === 0 && m.table != null ? 'Liegestütze am Tisch' : 'Liegestütze am Boden', ...(m.push === 0 && m.table != null ? v('table') : v('push')))}${big('Unterarmstütz', ...v('plank', 'Sek.'))}${big('Seitstütz', ...v('side', 'Sek.'))}${big('Nacken-Halten', ...v('neck', 'Sek.'))}</div>` : '<p class="muted small">Alle Tests wurden übersprungen. Starte einfach noch einmal, wenn es passt.</p>'}</div>
      ${any ? `<p class="small muted">Daraus ergeben sich die Startwerte für deine Übungen. Beim nächsten Test siehst du, was sich getan hat.</p><button class="btn primary big" style="margin-top:14px" data-act="k-save">${IC.check} Werte speichern</button>` : ''}
      <button class="btn ghost" style="margin-top:8px" data-act="k-discard">Verwerfen</button>`;
  }
  const st = KP.st, k = kAccent(st.variant), dur = Math.max(0, (st.endedAt - st.startedAt - st.pausedTotal) / 1000), total = st.steps.filter(x => x.t === 'ex').length;
  return `<header class="topbar"><div class="tb-left"></div><div class="tb-title">Geschafft!</div><div class="tb-right"></div></header>
    <div class="card hero ${k}"><h3 class="hero-title">${esc(KRAFT[st.variant].name)}</h3><div class="muted small">${esc(KRAFT[st.variant].long)}</div>
    <div class="grid3">${big('Dauer', fmtDur(dur))}${big('Übungen', `${Math.min(st.exDone, total)}<small>/${total}</small>`)}${st.sets.some(x => x.id === 'push') ? big('Liegestütze', st.sets.filter(x => x.id === 'push').reduce((a, x) => a + x.reps, 0)) : big('Runden', Math.max(1, ...st.steps.map(x => +((/^Runde \d+ von (\d+)/.exec(x.block || '') || [0, 1])[1]))))}</div></div>
    ${feelPicker()}${st.variant === 'N' ? '' : adaptNote('Danach passt die App die Übungen fürs nächste Mal an.') + fitPicker(st)}<textarea class="input" id="sum-note" rows="2" placeholder="Notiz (optional)"></textarea>
    <button class="btn primary big ${k}" style="margin-top:14px" data-act="k-save">${IC.check} Speichern</button>
    <button class="btn ghost" style="margin-top:8px" data-act="k-discard">Verwerfen</button>`;
};

/* ------------------------------------------------------------------ */
/* Nach dem Speichern                                                  */
/* ------------------------------------------------------------------ */
function afterSessionSaved(log, prog = null) {
  const fresh = checkBadges();
  let msg = '';
  if (log.planItem) {
    const it = findItem(log.planItem);
    if (it) {
      const wk = schedule()[it.w], done = wk.items.filter(i => isDone(itemStatus(i))).length, goal = weekGoal(wk.items.length);
      if (done === wk.items.length) msg = 'Alle Einheiten dieser Woche erledigt!';
      else if (done === goal) msg = `Wochenziel erreicht: ${done} von ${wk.items.length} Einheiten!`;
    }
  }
  home();
  const notes = (prog && prog.notes) || [], head = (prog && prog.head) || '';
  if (fresh.length || msg || head) celebrate(fresh, head || msg, head && msg ? [...notes, msg] : notes, prog);
  else if (prog && prog.plan && prog.plan.length) planDialog(prog);
  else if (notes.length) toast(notes.join(' '), 5200);
  else if (log.type === 'alt') { const it = log.planItem ? findItem(log.planItem) : null; toast(it ? `${log.icon} Zählt als Ersatz für ${itemShort(it)} (${WD[wdMon(it.date)]}).` : `${log.icon} Als Bonus gespeichert.`, 3200); }
  else toast(`Gespeichert. ${DONE_LINES[Math.floor(Math.random() * DONE_LINES.length)]}`);
}

// Testtraining speichern: zählt als Einheit und erledigt eine heute geplante Einheit gleicher Art
async function saveTest(log, rec) {
  S.tests.push(rec); S.logs.push(log);
  if (S.plan) {
    const it = schedule().flatMap(w => w.items).find(i => i.kind === (rec.kind === 'run' ? 'run' : 'kraft') && sameDay(i.date, day0()) && !itemStatus(i));
    if (it) { log.planItem = it.id; S.items[it.id] = { status: 'done', log: log.id, at: log.date }; }
    OB.asked = false; OB.manual = null; if (S.assess) OB.q = JSON.parse(JSON.stringify(S.assess.q));
    NAV = { tab: 'more', stack: [{ view: 'tests', params: {} }] };
  } else { NAV = { tab: 'today', stack: [] }; OB.step = 3; OB.mode = 'tests'; saveOb(); }
  await saveNow();
  const fresh = checkBadges();
  render(); window.scrollTo(0, 0);
  if (fresh.length) celebrate(fresh, rec.kind === 'run' ? 'Lauf-Test geschafft!' : 'Kraft-Test geschafft!'); else toast('Testwerte gespeichert.');
}

/* ------------------------------------------------------------------ */
/* Datei-Export: Sicherung & Kalender                                  */
/* ------------------------------------------------------------------ */
async function shareFile(name, mime, content) {
  const file = new File([content], name, { type: mime });
  if (navigator.canShare && navigator.share) {
    try { if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return true; } }
    catch (e) { if (e && e.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(file), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}
async function exportBackup() {
  const keys = ((await Store.keys()) || []).filter(k => String(k).startsWith('track:')), tracks = {};
  for (const k of keys) tracks[k] = await Store.get(k);
  const data = { app: 'dranbleiben', version: APP_VERSION, exported: new Date().toISOString(), state: S, tracks };
  const ok = await shareFile(`laeuft-sicherung-${ymd(new Date())}.json`, 'application/json', JSON.stringify(data));
  if (ok) { S.meta.lastBackup = new Date().toISOString(); save(); render(); toast('Sicherung erstellt ✓'); }
}
/* ------------------------------------------------------------------ */
/* Sicherung prüfen                                                    */
/* ------------------------------------------------------------------ */
// Aus einer Datei kommt nur, was die App kennt. Jede Prüfung gibt den Wert zurück oder undefined:
// Unbekannte Felder fallen weg, kaputte Einträge werden ausgelassen, ohne gültigen Plan gilt die ganze Datei als beschädigt.
// Neues Feld in S? Dann auch hier eintragen, sonst fehlt es nach dem Einspielen (tests/test_sicherung.py prüft das).
const checkState = (() => {
  const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const num = (lo, hi) => v => (typeof v === 'number' && v >= lo && v <= hi ? v : undefined);
  const int = (lo, hi) => v => (Number.isInteger(v) ? num(lo, hi)(v) : undefined);
  const bool = v => (typeof v === 'boolean' ? v : undefined);
  const text = max => v => (typeof v === 'string' ? v.slice(0, max) : undefined);
  const like = re => v => (typeof v === 'string' && re.test(v) ? v : undefined);
  const one = (...allowed) => v => (allowed.includes(v) ? v : undefined);
  const nil = f => v => (v === null ? null : f(v)); // darf auch leer sein
  const obj = (fields, ...need) => v => { // need = Pflichtfelder
    if (!isObj(v)) return undefined;
    const o = {};
    for (const k of Object.keys(fields)) { const x = Object.hasOwn(v, k) ? fields[k](v[k]) : undefined; if (x !== undefined) o[k] = x; }
    return need.every(k => o[k] !== undefined) ? o : undefined;
  };
  const list = (f, max) => v => (Array.isArray(v) ? v.slice(-max).map(x => f(x)).filter(x => x !== undefined) : undefined); // lässt kaputte Einträge aus
  const all = (f, max) => v => { const o = list(f, max)(v); return o && o.length && o.length === v.length ? o : undefined; }; // jeder Eintrag muss stimmen
  const map = (key, f) => v => {
    if (!isObj(v)) return undefined;
    const o = {};
    for (const k of Object.keys(v)) { const x = k === '__proto__' || key(k) === undefined ? undefined : f(v[k]); if (x !== undefined) o[k] = x; }
    return o;
  };
  const pair = (a, b) => v => (Array.isArray(v) && v.length === 2 && a(v[0]) !== undefined && b(v[1]) !== undefined ? [v[0], v[1]] : undefined);

  const id = like(/^[\w.-]{1,60}$/), item = like(/^[\w.-]{1,60}:\d{1,3}:\d{1,3}$/), yes = one(true);
  const isoLike = like(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/), iso = v => (isoLike(v) && Date.parse(v) ? v : undefined);
  const day = like(/^[12]\d{3}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/), wd = int(0, 6), ms = num(0, 1e14), sec = num(0, 1e7), count = int(0, 1e5), half = num(0, 100), pulse = num(20, 260);
  const level = one(...Object.keys(LEVELS)), week = int(0, Math.min(...Object.values(LEVELS).map(l => l.weeks.length)) - 1), push = int(0, PUSH_LEVELS.length - 1);
  const code = v => { // Lauf-Ablauf wie 'w5|8x(r1,w2)|w5'
    if (typeof v !== 'string' || v.length > 200) return undefined;
    if (!v.split('|').every(p => { const m = /^\d{1,2}x\(([^()]+)\)$/.exec(p); return (m ? m[1].split(',') : [p]).every(t => /^[wrjf]\d{1,3}(\.\d{1,2})?$/.test(t)); })) return undefined;
    const segs = parseRun(v); return segs.length && segs.length <= 200 && segs.every(s => s.s > 0) ? v : undefined;
  };
  const tweak = v => obj({ code, name: nil(text(120)), why: text(300) }, 'code')(v) || obj({ light: yes, why: text(300) }, 'light')(v);
  const tweaks = map(item, tweak), weekSeq = all(week, 300), adj = map(one(...Object.keys(EX)), int(ADJ_MIN, ADJ_MAX));

  const plan = v => {
    const p = obj({ id, level, start: day, days: all(wd, 7), assign: map(like(/^[0-6]$/), one('run', 'kraft')), weekSeq, offset: count, tweaks, rev: int(0, 1e9), created: iso }, 'id', 'level', 'start', 'days', 'weekSeq')(v);
    if (!p || new Set(p.days).size !== p.days.length) return undefined;
    if (!p.assign || p.days.some(d => !p.assign[d])) p.assign = assignDays(p.days);
    return p;
  };
  const profile = obj({ voice: bool, beeps: bool, kmVoice: bool, adapt: bool, hrAdapt: bool, buzz: bool, map: bool, remind: like(/^([01]\d|2[0-3]):[0-5]\d$/), level, days: all(wd, 7), pushLevel: nil(push),
    hrMax: v => one(0)(v) ?? int(120, 230)(v), birthYear: v => one(0)(v) ?? int(1900, 2100)(v) });

  const pts = all(pair(count, pulse), 5000), hr = obj({ pts, avg: pulse, max: pulse, at: iso, run: pulse, n: count, v: num(0, 1000), mix: bool }, 'pts', 'avg', 'max');
  const setOf = obj({ id: one('push', 'row'), lvl: push, lo: count, hi: count, reps: count }, 'id', 'lo', 'hi', 'reps'), oneSet = v => { const x = setOf(v); return x && (x.id === 'row' || x.lvl != null) ? x : undefined; };
  const sport = v => (SPORTS.some(x => x.id === v) ? v : like(/^custom:[^]{1,60}$/)(v)), icon = like(/^[^<>&"'\w\s]{1,12}$/);
  const logOf = obj({ id, type: one('run', 'kraft', 'nacken', 'alt'), date: iso, title: text(200), note: text(20000), planItem: nil(item), feel: int(1, 5), durationSec: sec, elapsedSec: sec, manual: bool, timed: bool, test: bool, hr,
    code: nil(code), distanceM: sec, plannedSec: sec, maxContSec: sec, hasTrack: bool, result: one('all', 'walk', 'no'), splits: list(num(1, 1e5), 1000), breaks: list(pair(sec, sec), 1000), up: num(0, 2e4), down: num(0, 2e4), // Lauf
    variant: one(...Object.keys(KRAFT)), exercises: count, exTotal: count, sets: list(oneSet, 100), // Kraft und Nacken
    sport, sportName: text(100), icon, intensity: int(1, 3) }, 'id', 'type', 'date'); // anderer Sport
  const log = v => { const l = logOf(v); if (l && l.type === 'alt' && !l.icon) l.icon = '✨'; return l; };

  const kind = one('run', 'kraft'), few = nil(int(0, 99)), val = nil(count), q = obj({ cont: few, freq: few, sport: few, push: nil(push), plank: val, pain: list(one(...ASK.pain.o.map(x => x[1])), 9), med: few });
  const snap = obj({ planId: id, weekSeq, tweaks, adj, push: nil(push), meta: obj({ runHard: half, runEasy: half, lastSkip: ms, levelDown: nil(id), pushMiss: count, pushUps: count }) }, 'planId', 'weekSeq', 'tweaks', 'adj', 'meta');
  const state = obj({ // S.ob fehlt mit Absicht: Eine angefangene Einrichtung kommt in Sicherungen nicht vor
    profile: nil(profile), plan: nil(plan), adj,
    items: map(item, obj({ status: one('done', 'replaced', 'skipped'), log: id, at: iso, code: nil(code), name: nil(text(120)) }, 'status')),
    logs: list(log, 1e5),
    badges: map(one(...BADGES.map(b => b.id)), iso),
    changes: list(obj({ id, at: iso, kind, why: text(300), lines: list(text(300), 50), snap, log: id }, 'at', 'why', 'lines'), 30),
    tests: list(obj({ id, at: iso, kind, contSec: sec, distM: sec, feel: int(1, 5), push: val, table: val, plank: val, side: val, neck: val }, 'id', 'at', 'kind'), 1000),
    assess: nil(obj({ at: iso, source: text(80), level, idx: week, push, plank: int(ADJ_MIN, ADJ_MAX), q }, 'at', 'level', 'q')),
    watch: obj({ on: bool, last: nil(iso), until: ms, days: map(day, obj({ r: num(20, 150), n: count, s: count, odd: pulse })), open: list(obj({ a: ms, min: count, avg: pulse, max: pulse, pts }, 'a', 'min', 'avg', 'max', 'pts'), 20), skip: map(like(/^\d{1,16}$/), yes), maxSeen: num(0, 260) }),
    meta: obj({ created: iso, lastBackup: nil(iso), streakCarry: count, bestStreak: count, dismissed: map(like(/^[\w.:-]{1,120}$/), yes), installHidden: bool, altRecent: list(sport, 6),
      pushMiss: count, pushUps: count, runHard: half, runEasy: half, lastSkip: ms, levelDown: nil(id) }),
  }, 'logs');
  return raw => {
    const s = state(raw); if (!s || (raw.plan != null && !(s.plan && s.profile))) return null;
    return migrate({ ...s, v: 1 });
  };
})();
// Strecke: Punkte [Breite, Länge, Sekunde, Höhe], null = Lücke. Die Höhe gibt es ab 1.6.0 und nur, wenn das GPS sie liefert
const checkTrack = t => (Array.isArray(t) ? t.slice(0, 2e5).filter(p => p === null || (Array.isArray(p) && p.length >= 2 && p.length <= 4 && p.every(Number.isFinite) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180 && !(Math.abs(p[3]) > 1e4))) : []);
// Probeweise anzeigen: Was hier scheitert, würde die App nach dem Einspielen lahmlegen
function canShow(state) {
  const keep = [S, SET.draft];
  try {
    S = state; SET.draft = null; _sched = { key: '', val: [] };
    if (!S.plan) return true; // ohne Plan kommt nur die Einrichtung, sie braucht nichts aus der Datei
    for (const v of ['today', 'plan', 'stats', 'more', 'watch', 'tests']) VIEWS[v]({});
    for (const l of S.logs) VIEWS.log({ id: l.id });
    for (const i of schedule().flatMap(w => w.items)) VIEWS.item({ id: i.id });
    return true;
  } catch (e) { return false; } finally { [S, SET.draft] = keep; _sched = { key: '', val: [] }; }
}
// Ergebnis: geprüfter Zustand, Strecken dazu und Zahl der ausgelassenen Einheiten – oder null, wenn die Datei beschädigt ist
function checkBackup(data) {
  const state = checkState(data.state); if (!state || !canShow(state)) return null;
  const T = data.tracks && typeof data.tracks === 'object' ? data.tracks : {}, tracks = [];
  for (const l of state.logs) { const k = 'track:' + l.id, t = l.type === 'run' && Object.hasOwn(T, k) ? checkTrack(T[k]) : []; if (t.length > 1) tracks.push([k, t]); }
  return { state, tracks, lost: data.state.logs.length - state.logs.length };
}
const newerThanApp = v => { const a = String(v || '').split('.').map(Number), b = APP_VERSION.split('.').map(Number), i = b.findIndex((x, j) => (a[j] || 0) !== x); return i >= 0 && (a[i] || 0) > b[i]; };
async function importBackup(file) {
  const no = t => { openModal(`<h3>Nicht eingespielt</h3><p class="muted">${t} Deine Daten bleiben, wie sie sind.</p><div class="modal-btns"><button class="btn primary" data-act="modal-close">Alles klar</button></div>`); };
  if (file.size > 2e8) { no('Die Datei ist zu groß für eine Sicherung von Läuft.'); return; }
  let data = null; try { data = JSON.parse(await file.text()); } catch (e) { /* unlesbar oder abgeschnitten */ }
  if (!data || data.app !== 'dranbleiben' || !data.state) { no('Das ist keine vollständige Sicherung von Läuft.'); return; }
  if (newerThanApp(data.version)) { no('Die Sicherung kommt aus einer neueren Version. Aktualisiere zuerst die App.'); return; }
  const B = checkBackup(data);
  if (!B) { no('Die Sicherung ist beschädigt.'); return; }
  const n = B.state.logs.length, d = new Date(data.exported), from = isNaN(d) ? '' : ` vom ${fmtDate(d)}`;
  const v = await ask('Sicherung einspielen?', `Die Sicherung${from} mit ${n} ${n === 1 ? 'Einheit' : 'Einheiten'} ersetzt alle aktuellen Daten auf diesem Gerät.${B.lost ? ` ${B.lost} ${B.lost === 1 ? 'beschädigter Eintrag wird' : 'beschädigte Einträge werden'} ausgelassen.` : ''}`, [{ label: 'Einspielen', value: true, cls: 'primary' }, { label: 'Abbrechen', value: false, cls: 'ghost' }]);
  if (!v) return;
  clearTimeout(saveT); saveT = 0;
  try { await Store.replace([['state', B.state], ...B.tracks]); }
  catch (e) { save(); no('Das Speichern hat nicht geklappt.'); return; }
  S = B.state; SET.draft = null; _sched = { key: '', val: [] };
  if (!S.plan) Object.assign(OB, OB0());
  toast('Sicherung eingespielt ✓'); home();
}
const icsEsc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
function foldIcs(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 74) return line;
  let out = '', cur = '', bytes = 0;
  for (const ch of line) { const b = enc.encode(ch).length; if (bytes + b > 73) { out += cur + '\r\n '; cur = ''; bytes = 1; } cur += ch; bytes += b; }
  return out + cur;
}
function buildIcs(timeStr) {
  const [hh, mm] = (timeStr || '18:00').split(':').map(Number), now = day0();
  const items = schedule().flatMap(w => w.items).filter(i => i.date >= now && !itemStatus(i));
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Laeuft//Trainingsplan//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Läuft.'];
  for (const it of items) {
    const d = it.date, dt = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(hh)}${pad2(mm)}00`;
    const durMin = Math.max(15, Math.round(itemDurSec(it) / 60));
    const desc = `Woche ${wkNo(it.w)}, geplant: ${it.kind === 'run' ? describeRun(it.code).join(', ') : KRAFT[it.variant].long}. Den aktuellen Ablauf zeigt dir „Läuft.“, er passt sich an.`;
    L.push('BEGIN:VEVENT', `UID:${it.id.replace(/:/g, '-')}@dranbleiben`, `DTSTAMP:${stamp}`, `DTSTART:${dt}`, `DURATION:PT${durMin}M`,
      `SUMMARY:${icsEsc(it.kind === 'run' ? 'Laufen' : 'Kraft & Stabilität')}`, `DESCRIPTION:${icsEsc(desc)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(it.kind === 'run' ? 'Gleich: Laufen' : 'Gleich: Kraft & Stabilität')}`, 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(foldIcs).join('\r\n') + '\r\n';
}

/* ------------------------------------------------------------------ */
/* Aktionen                                                            */
/* ------------------------------------------------------------------ */
const ACT = {
  tab: ({ tab: t }) => tab(t),
  back: () => {
    if (current().view === 'reassess' && (OB.step === 2 || (OB.step === 3 && OB.asked))) { OB.step--; render(); window.scrollTo(0, 0); return; }
    back();
  },
  'modal-close': () => closeModal(),
  'ob-next': () => {
    const miss = askMissing(OB.step);
    if (miss) { toast('Diese Frage fehlt noch.'); const el = document.getElementById('q-' + miss); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('miss'); } return; }
    OB.step = Math.min(5, OB.step + 1); OB.mode = ''; saveOb(); render(); window.scrollTo(0, 0);
  },
  'ob-back': () => { if (OB.step === 3) OB.mode = ''; OB.step = Math.max(0, OB.step - 1); saveOb(); render(); window.scrollTo(0, 0); },
  'ob-q': ({ k, v }) => {
    const x = isNaN(+v) ? v : +v, q = OB.q;
    if (!ASK[k].multi) q[k] = x;
    else if (x === 'nein') q[k] = ['nein'];
    else { const l = (q[k] || []).filter(y => y !== 'nein'); q[k] = l.includes(x) ? l.filter(y => y !== x) : [...l, x]; }
    OB.manual = null; OB.asked = true; saveOb(); render();
  },
  'ob-tests': () => { S.profile = { ...PROFILE0, voice: OB.voice, ...(S.profile || {}) }; OB.mode = 'tests'; saveOb(); render(); window.scrollTo(0, 0); },
  'ob-tests-done': () => { OB.mode = ''; saveOb(); const T = freshTests(90); if (!T.kraft && !T.run) OB.step = 4; render(); window.scrollTo(0, 0); },
  'ob-manual': () => { const R = obResult(false); OB.manual = { level: R.level, idx: R.idx }; saveOb(); render(); },
  'ob-auto': () => { OB.manual = null; saveOb(); render(); window.scrollTo(0, 0); },
  'ob-level': ({ level }) => { OB.manual = { level, idx: 0 }; saveOb(); render(); },
  'ob-week': ({ d }) => { const M = OB.manual; if (!M) return; M.idx = clamp(M.idx + (+d), 0, LEVELS[M.level].weeks.length - 1); saveOb(); render(); },
  'test-kraft': () => { KP.prepare({ test: true }); go('kraftReady'); },
  'test-run': () => { if (RUN.st && RUN.st.phase === 'running') { toast('Es läuft gerade ein Lauf.'); return; } RUN.prepare({ test: true }); go('runReady'); },
  tests: () => go('tests'),
  reassess: () => { OB.step = 1; OB.asked = true; OB.manual = null; OB.q = S.assess ? JSON.parse(JSON.stringify(S.assess.q)) : OB0().q; go('reassess'); },
  're-result': () => { OB.step = 3; OB.asked = false; OB.manual = null; OB.q = S.assess ? JSON.parse(JSON.stringify(S.assess.q)) : OB0().q; go('reassess'); },
  're-apply': async () => {
    const R = obResult(true);
    const v = await ask('Plan neu ausrichten?', `Ab heute beginnt „${esc(LEVELS[R.level].name)}“${R.idx ? ` ab Woche ${R.idx + 1}` : ''}. Verlauf, Abzeichen und Statistik bleiben erhalten.`, [{ label: 'Neu ausrichten', value: true, cls: 'primary' }, { label: 'Abbrechen', value: false, cls: 'ghost' }]);
    if (!v) return;
    S.profile.level = R.level; S.profile.pushLevel = R.push; S.adj = { ...R.adj }; S.meta.pushMiss = 0;
    createPlan({ level: R.level, days: S.plan.days, start: ymd(new Date()), startIdx: R.idx });
    S.assess = assessRecord(R); await saveNow(); home(); toast('Dein Plan ist neu ausgerichtet.');
  },
  're-kraft': async () => {
    const R = obResult(true), snap = snapState(), ws = schedule(), wk = ws[clamp(curWeekIdx(ws), 0, ws.length - 1)], f = LEVELS[S.plan.level].factor * (wk.deload ? 0.85 : 1);
    // auf die aktuelle Trainingswoche rechnen, nicht auf den Neustart
    const K = classifyKraft(OB.q, R.tests.kraft, S.plan.level, S.plan.weekSeq[wk.w]), lines = [];
    if (K.push !== pushLevelOf()) lines.push(`Liegestütze: Stufe ${K.push + 1} statt ${pushLevelOf() + 1}.`);
    ['plank', 'seitstuetz', 'dnf'].forEach(id => { const a = S.adj[id] || 0, b = K.adj[id] || 0; if (a !== b) lines.push(dot(coreLine(id, a, b, wk.phase, f))); });
    S.profile.pushLevel = K.push; S.adj = { ...K.adj }; S.meta.pushMiss = 0;
    if (S.assess) S.assess = { ...S.assess, at: new Date().toISOString(), source: R.source, push: K.push, q: JSON.parse(JSON.stringify(OB.q)) };
    const prog = { why: 'Kraft-Werte neu eingestuft.', plan: lines.length ? lines : ['Deine Werte passen schon, es ändert sich nichts.'], change: null };
    if (lines.length) prog.change = recordChange('kraft', prog.why, lines, snap);
    await saveNow(); home(); planDialog(prog);
  },
  'undo-change': () => { closeModal(true); if (undoChange()) { render(); toast('Anpassung zurückgenommen.'); } },
  'ob-day': ({ day }) => { const d = +day; OB.days = OB.days.includes(d) ? OB.days.filter(x => x !== d) : [...OB.days, d].sort((a, b) => a - b); saveOb(); render(); },
  'ob-start': ({ v }) => { OB.start = v; saveOb(); render(); },
  'ob-create': () => {
    const start = OB.start === 'today' ? ymd(new Date()) : OB.start === 'monday' ? ymd(nextMonday()) : (OB.date || ymd(new Date()));
    const R = obResult(false);
    S.profile = { ...PROFILE0, ...(S.profile || {}), level: R.level, days: [...OB.days].sort((a, b) => a - b), voice: OB.voice, pushLevel: R.push };
    S.adj = { ...R.adj }; S.assess = assessRecord(R); S.ob = null;
    createPlan({ level: R.level, days: OB.days, start, startIdx: R.idx });
    saveNow(); home();
    setTimeout(() => toast('Dein Plan ist bereit – los geht’s!'), 300);
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* egal */ }
  },
  'install-hide': () => { S.meta.installHidden = true; save(); render(); },
  'start-item': ({ id }) => {
    const it = findItem(id); if (!it) return;
    if (RUN.st && RUN.st.phase === 'running') { toast('Es läuft gerade ein Lauf.'); return; }
    if (it.kind === 'run') { RUN.prepare({ itemId: id }); go('runReady'); }
    else { KP.prepare({ itemId: id }); go('kraftReady'); }
  },
  'free-run': () => { if (RUN.st && RUN.st.phase === 'running') return; RUN.prepare({}); go('runReady'); },
  neck: () => { KP.prepare({ variant: 'N' }); go('kraftReady'); },
  item: ({ id }) => go('item', { id }),
  manual: ({ item }) => { MAN.d = null; UIF.feel = 3; go('manual', { item: item || null }); },
  'open-log': ({ id }) => go('log', { id }),
  alt: ({ item }) => { ALTF.d = null; UIF.feel = 3; go('alt', { item: item || null }); },
  'alt-sport': ({ v }) => { ALTF.d.sport = v; if (!ALTF.d.picked) ALTF.d.target = 'auto'; render(); },
  'alt-int': ({ v }) => { ALTF.d.intensity = +v; render(); },
  'alt-target': ({ v }) => { ALTF.d.target = v; ALTF.d.picked = true; render(); },
  'alt-save': async () => {
    const D = ALTF.d; if (!D) return;
    const min = parseFloat(String(D.min).replace(',', '.'));
    if (!(min > 0)) { toast('Bitte eine Dauer eintragen.'); return; }
    if (D.sport === 'custom' && !D.custom.trim()) { toast('Bitte die Sportart eintragen.'); return; }
    const sp = sportById(D.sport), name = D.sport === 'custom' ? D.custom.trim().slice(0, 40) : sp.name, sportId = D.sport === 'custom' ? 'custom:' + name : sp.id;
    const km = parseFloat(String(D.km).replace(',', '.')), date = parseYmd(D.date), now = new Date();
    if (sameDay(date, now)) date.setHours(now.getHours(), now.getMinutes()); else date.setHours(18, 0);
    const it = D.target && D.target !== 'bonus' ? findItem(D.target) : null;
    const log = { id: uid(), type: 'alt', sport: sportId, sportName: name, icon: sp.icon, title: name, date: date.toISOString(), durationSec: Math.round(min * 60),
      distanceM: sp.dist && km > 0 ? Math.round(km * 1000) : 0, intensity: D.intensity, feel: UIF.feel, note: String(D.note || '').trim(), planItem: it ? it.id : null };
    await takeSession(log, D.w);
    if (it) S.items[it.id] = { status: 'replaced', log: log.id, at: log.date };
    S.logs.push(log);
    S.meta.altRecent = [sportId, ...(S.meta.altRecent || []).filter(x => x !== sportId)].slice(0, 6);
    ALTF.d = null; await saveNow(); afterSessionSaved(log);
  },
  'alt-link': ({ id }) => {
    const l = S.logs.find(x => x.id === id); if (!l) return;
    const open = openItemsAround(new Date(l.date));
    if (!open.length) { toast('In dieser Woche ist keine Einheit mehr offen.'); return; }
    openModal(`<h3>Als Ersatz werten für …</h3><div class="modal-btns">${open.map(i => `<button class="btn ghost" data-act="alt-link-to" data-id="${l.id}" data-item="${i.id}">${i.kind === 'run' ? IC.run : IC.kraft} ${esc(itemShort(i))}, ${WD[wdMon(i.date)]}</button>`).join('')}<button class="btn" data-act="modal-close">Abbrechen</button></div>`);
  },
  'alt-link-to': async ({ id, item }) => {
    closeModal(true);
    const l = S.logs.find(x => x.id === id), it = findItem(item); if (!l || !it) return;
    if (l.planItem && S.items[l.planItem] && S.items[l.planItem].log === l.id) delete S.items[l.planItem];
    S.items[it.id] = { status: 'replaced', log: l.id, at: l.date }; l.planItem = it.id;
    checkBadges(); render(); saveNow(); toast(`Zählt jetzt als Ersatz für ${itemShort(it)} (${WD[wdMon(it.date)]}).`);
  },
  'alt-unlink': async ({ id }) => {
    const l = S.logs.find(x => x.id === id); if (!l) return;
    if (l.planItem && S.items[l.planItem] && S.items[l.planItem].log === l.id) delete S.items[l.planItem];
    l.planItem = null; render(); saveNow(); toast('Zählt jetzt als Bonus-Einheit.');
  },
  'skip-item': ({ id }) => { S.items[id] = { status: 'skipped', at: new Date().toISOString() }; save(); render(); toast('Als ausgelassen markiert.'); },
  'reset-item': ({ id }) => { const x = S.items[id]; if (x && x.log) { const l = S.logs.find(z => z.id === x.log); if (l) l.planItem = null; } delete S.items[id]; touchPlan(); save(); render(); },
  'repeat-week': async () => {
    const weeks = schedule(), ci = curWeekIdx(weeks); if (ci < 0 || ci >= weeks.length) return;
    const v = await ask(`Woche ${wkNo(ci)} wiederholen?`, 'Nächste Woche trainierst du noch einmal mit demselben Programm. Der Plan verlängert sich um eine Woche.', [{ label: 'Ja, wiederholen', value: true, cls: 'primary' }, { label: 'Abbrechen', value: false, cls: 'ghost' }]);
    if (!v) return;
    S.plan.weekSeq.splice(ci + 1, 0, S.plan.weekSeq[ci]); manualPlanChange();
    S.meta.dismissed[`${S.plan.id}:${ci}:${S.plan.weekSeq.length}rep`] = true;
    S.meta.dismissed[`${S.plan.id}:${ci}:${S.plan.weekSeq.length}alt`] = true;
    save(); render(); toast('Alles klar – nächste Woche wird wiederholt.');
  },
  'skip-week': () => {
    const weeks = schedule(), ci = curWeekIdx(weeks); if (ci < 0 || ci >= weeks.length - 2) return;
    S.plan.weekSeq.splice(ci + 1, 1); manualPlanChange();
    S.meta.dismissed[`${S.plan.id}:${ci}:${S.plan.weekSeq.length}skip`] = true;
    save(); render(); toast('Eine Woche übersprungen – stark!');
  },
  'redo-prev': () => {
    const weeks = schedule(), ci = curWeekIdx(weeks); if (ci < 1 || ci >= weeks.length) return;
    S.plan.weekSeq.splice(ci, 0, S.plan.weekSeq[ci - 1]); manualPlanChange();
    S.meta.dismissed[`${S.plan.id}:${ci}:${S.plan.weekSeq.length}redo`] = true;
    save(); render(); toast('Diese Woche wiederholst du das vorherige Programm.');
  },
  'resume-plan': () => {
    const weeks = schedule(), ci = curWeekIdx(weeks); if (ci < 1 || ci >= weeks.length) return;
    const t = resumeTarget(pauseDays());
    S.plan.weekSeq = [...S.plan.weekSeq.slice(0, ci), ...programsFrom(t)]; clearTweaks(ci - 1); manualPlanChange();
    S.meta.dismissed[`${S.plan.id}:${ci}:${S.plan.weekSeq.length}pause`] = true;
    S.meta.dismissed[`${S.plan.id}:${ci}:${S.plan.weekSeq.length}redo`] = true;
    save(); render(); toast(`Diese Woche geht es mit ${firstRun(S.plan.level, t)} weiter.`, 3600);
  },
  'level-down': () => {
    const [level, startIdx] = LEVEL_DOWN[S.plan.level] || []; if (!level) return;
    createPlan({ level, days: S.plan.days, start: ymd(new Date()), startIdx }); S.profile.level = level;
    saveNow(); home(); toast(`Neuer Plan: ${LEVELS[level].name}`);
  },
  dismiss: ({ key }) => { S.meta.dismissed[key] = true; save(); render(); },
  'next-level': ({ level }) => { createPlan({ level, days: S.plan.days, start: ymd(new Date()), startIdx: level === 'wieder' ? 5 : 0 }); S.profile.level = level; saveNow(); home(); toast(`Neuer Plan: ${LEVELS[level].name}`); },
  'repeat-plan': () => { createPlan({ level: S.plan.level, days: S.plan.days, start: ymd(new Date()) }); saveNow(); home(); toast('Neuer Durchgang gestartet.'); },
  'run-cancel': () => { RUN.clear(); back(); },
  'run-begin': () => RUN.begin(),
  'run-test-next': () => RUN.testNext(),
  'run-result': ({ v }, el) => { UIF.result = v; $$('button', el.parentElement).forEach(b => b.classList.toggle('on', b === el)); },
  'run-pause': () => RUN.pause(),
  'run-resume': () => RUN.resume(),
  'run-finish': () => RUN.askFinish(),
  'run-save': () => RUN.save(),
  'run-discard': () => RUN.discard(),
  pocket: () => POCKET.open(),
  'map-open': () => MAP.open(),
  'map-close': () => MAP.close(),
  'map-zoom': ({ d }) => MAP.big && MAP.big.step(+d),
  'map-home': () => MAP.big && MAP.big.home(),
  'map-info': () => openModal(`<h3>Karte von OpenStreetMap</h3><p class="muted">Viele Freiwillige zeichnen diese Karte. Die Daten stehen unter der Open Database License.</p><p class="muted">${MAP_PRIVACY}</p><div class="modal-btns"><a class="btn" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">Quelle und Lizenz ansehen</a><a class="btn" href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Fehler in der Karte melden</a><button class="btn primary" data-act="modal-close">Zurück</button></div>${RUN.st && RUN.st.phase === 'running' ? '<p class="small muted" style="margin:12px 0 0">Beide Links verlassen die App. Öffne sie lieber nach dem Lauf, sonst fehlt dir ein Stück Strecke.</p>' : ''}`),
  'gps-help': () => openModal(`<h3>${HELP[1].t}</h3>${HELP[1].b}<div class="modal-btns"><button class="btn primary" data-act="modal-close">Verstanden</button></div>`),
  feel: ({ v }) => { UIF.feel = +v; $$('.feel-pick button').forEach(b => b.classList.toggle('on', +b.dataset.v === UIF.feel)); },
  'k-cancel': () => KP.cancel(),
  'k-begin': () => KP.begin(),
  'k-pause': () => KP.pause(),
  'k-resume': () => KP.resume(),
  'k-skip': () => KP.skip(),
  'k-prev': () => KP.prev(),
  'k-done': () => KP.done(),
  'k-mark': ({ id, v }, el) => { if (!KP.st) return; KP.st.marks[id] = +v; $$('button', el.parentElement).forEach(b => b.classList.toggle('on', b === el)); },
  'k-reps': ({ v }) => KP.logReps(+v),
  'k-unpick': () => { if (KP.st) { KP.st.pick = false; render(); } },
  'push-start': ({ v }) => { S.profile.pushLevel = +v; save(); if (KP.st) KP.prepare({ itemId: KP.st.planItem, variant: KP.st.variant }); render(); toast(`Startstufe: ${PUSH_LEVELS[+v].name}`); },
  'push-level': ({ d }) => { S.profile.pushLevel = clamp(pushLevelOf() + (+d), 0, PUSH_LEVELS.length - 1); S.meta.pushMiss = 0; manualPlanChange(); save(); render(); },
  'k-end': () => KP.askEnd(),
  'k-save': () => KP.save(),
  'k-discard': () => KP.discard(),
  'chart-tap': ({ chart, i }) => {
    const w = weeklyData(10)[+i]; if (!w) return;
    const lbl = `KW ${w.kw} (${fmtDateShort(w.start)}–${fmtDateShort(addDays(w.start, 6))})`;
    if (chart === 'min') setHtml('ro-min', `<b>${lbl}:</b> ${Math.round(w.run)} Min. Laufen, ${Math.round(w.kraft)} Min. Kraft, ${Math.round(w.nacken)} Min. Nacken, ${Math.round(w.alt)} Min. anderer Sport`);
    else setHtml('ro-km', `<b>${lbl}:</b> ${fmtNum(w.km, 1)} km gelaufen`);
    $$(`.chart[data-chart="${chart}"] .hit`).forEach(h => h.classList.toggle('sel', h.getAttribute('data-i') === String(i)));
  },
  badge: ({ id }) => {
    const b = BADGES.find(x => x.id === id); if (!b) return;
    const got = S.badges[id];
    openModal(`<div class="center"><div class="big-emoji" style="${got ? '' : 'filter:grayscale(1);opacity:.5'}">${b.icon}</div><h3>${esc(b.name)}</h3><p class="muted">${esc(b.desc)}</p><p class="small">${got ? `Erreicht am ${fmtDate(new Date(got))}` : 'Noch nicht freigeschaltet – dranbleiben!'}</p></div><div class="modal-btns"><button class="btn primary" data-act="modal-close">OK</button></div>`);
  },
  'del-log': async ({ id }) => {
    const v = await ask('Eintrag löschen?', 'Der Eintrag wird dauerhaft entfernt. Eine verknüpfte Plan-Einheit gilt danach wieder als offen.', [{ label: 'Löschen', value: true, cls: 'danger-fill' }, { label: 'Abbrechen', value: false, cls: 'ghost' }]);
    if (!v) return;
    const l = S.logs.find(x => x.id === id);
    S.logs = S.logs.filter(x => x.id !== id); S.tests = S.tests.filter(x => x.id !== id);
    if (l && l.planItem && S.items[l.planItem] && S.items[l.planItem].log === id) { delete S.items[l.planItem]; if (S.plan) touchPlan(); }
    try { await Store.del('track:' + id); } catch (e) { /* egal */ }
    await saveNow(); back(); toast('Eintrag gelöscht.');
  },
  'man-type': ({ v }) => { if (MAN.d) MAN.d.type = v; render(); },
  'man-save': async () => {
    const D = MAN.d; if (!D) return;
    const it = D.item ? findItem(D.item) : null;
    const min = parseFloat(String(D.min).replace(',', '.'));
    if (!(min > 0)) { toast('Bitte eine Dauer eintragen.'); return; }
    const km = parseFloat(String(D.km).replace(',', '.')), date = parseYmd(D.date), now = new Date();
    if (sameDay(date, now)) date.setHours(now.getHours(), now.getMinutes()); else date.setHours(18, 0);
    const type = it ? (it.kind === 'run' ? 'run' : 'kraft') : D.type;
    const log = { id: uid(), type, date: date.toISOString(), title: it ? itemShort(it) : type === 'run' ? 'Lauf' : type === 'kraft' ? 'Kraft-Einheit' : 'Nacken-Pause',
      durationSec: Math.round(min * 60), distanceM: type === 'run' && km > 0 ? Math.round(km * 1000) : 0, feel: UIF.feel, note: String(D.note || '').trim(), manual: true, planItem: it ? it.id : null };
    if (type === 'run') { log.maxContSec = it ? Math.round(maxContinuous(parseRun(it.code), log.durationSec)) : 0; if (it) { log.code = it.code; log.result = min * 60 >= itemDurSec(it) * 0.75 ? 'all' : 'no'; } }
    await takeSession(log, D.w);
    if (it) S.items[it.id] = { status: 'done', log: log.id, at: log.date, ...(it.kind === 'run' ? { code: it.code, name: it.name } : {}) };
    S.logs.push(log); MAN.d = null;
    const prog = !it ? null : it.kind === 'run' ? adaptRun(log) : adaptKraft(log, { ids: KRAFT[it.variant].circuit, phase: it.phase, deload: it.deload });
    await saveNow(); afterSessionSaved(log, prog);
  },
  'set-level': ({ level }) => { SET.draft.level = level; render(); },
  'set-day': ({ day }) => { const d = +day, D = SET.draft; D.days = D.days.includes(d) ? D.days.filter(x => x !== d) : [...D.days, d].sort((a, b) => a - b); render(); },
  'apply-plan': async () => {
    const D = SET.draft, weeks = schedule(), ci = clamp(curWeekIdx(weeks), 0, weeks.length - 1), same = D.level === S.plan.level;
    const opts = same
      ? [{ label: `Mit Woche ${wkNo(ci)} weitermachen`, value: 'keep', cls: 'primary' }, { label: 'Von vorn beginnen (Woche 1)', value: 'fresh' }, { label: 'Abbrechen', value: null, cls: 'ghost' }]
      : [{ label: `Neu starten mit „${LEVELS[D.level].name}“`, value: 'fresh', cls: 'primary' }, { label: 'Abbrechen', value: null, cls: 'ghost' }];
    const v = await ask('Plan anpassen', same ? 'Die neuen Trainingstage gelten ab heute. Beim Weitermachen bleibt dein Fortschritt erhalten – die aktuelle Woche beginnt neu.' : 'Mit einer neuen Stufe beginnt ein neuer 10-Wochen-Plan. Verlauf, Abzeichen und Statistik bleiben erhalten.', opts);
    if (!v) return;
    const keep = v === 'keep';
    S.profile.level = D.level; S.profile.days = [...D.days];
    createPlan({ level: D.level, days: D.days, start: ymd(new Date()), weekSeq: keep ? S.plan.weekSeq.slice(ci) : null, offset: keep ? (S.plan.offset || 0) + ci : 0 });
    SET.draft = null; await saveNow(); toast('Plan aktualisiert ✓'); tab('today');
  },
  'restart-plan': async () => {
    const D = SET.draft || { level: S.plan.level, days: S.plan.days };
    const v = await ask('Plan neu starten?', `Ab heute beginnt ein neuer Plan „${esc(LEVELS[D.level].name)}“ mit Woche 1. Verlauf, Abzeichen und Statistik bleiben erhalten.`, [{ label: 'Neu starten', value: true, cls: 'primary' }, { label: 'Abbrechen', value: false, cls: 'ghost' }]);
    if (!v || D.days.length < 3 || D.days.length > 6) return;
    S.profile.level = D.level; S.profile.days = [...D.days];
    createPlan({ level: D.level, days: D.days, start: ymd(new Date()) });
    SET.draft = null; await saveNow(); toast('Neuer Plan gestartet ✓'); tab('today');
  },
  watch: () => { if (current().view === 'watchReview') { WATCH.res = null; NAV.stack.pop(); if (current().view === 'watch') { render(); window.scrollTo(0, 0); return; } } go('watch'); },
  'w-fetch': () => { try { localStorage.setItem('watchWait', String(Date.now())); } catch (e) { /* egal */ } OUT.open(`shortcuts://run-shortcut?name=${encodeURIComponent(CUT)}&input=text&text=${encodeURIComponent('webapp://' + location.host + location.pathname)}`); },
  'w-ask': () => pasteDialog(),
  'w-hand': () => pasteDialog(true),
  'w-paste': async () => { let t = null; try { t = await navigator.clipboard.readText(); } catch (e) { /* nicht erlaubt */ } if (t == null) pasteDialog(true); else takeText(t); },
  'w-text': () => { const el = document.getElementById('w-text'); if (el) takeText(el.value); },
  'w-apply': () => applyWatch(wipeClipboard()),
  'w-drop': () => { WATCH.res = null; back(); },
  'w-off': () => { S.watch.on = false; S.watch.open = []; save(); back(); toast('Erinnerungen an die Uhr sind aus. Deine Pulswerte bleiben.'); },
  'w-open': ({ a }) => {
    const o = S.watch.open.find(x => x.a === +a); if (!o) return;
    const d = new Date(o.a), plan = openItemsAround(d).filter(i => sameDay(i.date, d)), b = (act, label, cls = '', more = '') => `<button class="btn ${cls}" data-act="w-as" data-as="${act}" data-a="${o.a}" ${more}>${label}</button>`;
    openModal(`<h3>Was war das?</h3><p class="muted">${fmtDate(d)}, ${fmtClock(d)} Uhr: ${o.min} Min., Puls Ø ${o.avg}, max. ${o.max}.</p><div class="modal-btns">${plan.map(i => b('item', `${i.kind === 'run' ? IC.run : IC.kraft} Geplant: ${esc(itemShort(i))}`, '', `data-item="${i.id}"`)).join('')}${b('alt', `${IC.swap} Badminton, Rad oder anderer Sport`)}${b('run', `${IC.run} Lauf ohne App`)}${b('kraft', `${IC.kraft} Kraft ohne App`)}${b('skip', 'Kein Training', 'ghost')}</div>`);
  },
  'w-as': ({ as, a, item }) => {
    const o = S.watch.open.find(x => x.a === +a); closeModal(true); if (!o) return;
    const it = item ? findItem(item) : null, date = ymd(new Date(o.a)); UIF.feel = 3;
    if (as === 'skip') { S.watch.skip[o.a] = true; S.watch.open = S.watch.open.filter(x => x !== o); save(); render(); toast('Ausgeblendet.'); return; }
    if (as === 'alt') { ALTF.d = { item: null, sport: (S.meta.altRecent || [])[0] || 'badminton', custom: '', date, min: String(o.min), km: '', intensity: intOf(o.avg), target: 'auto', note: '', w: o.a }; go('alt', {}); return; }
    MAN.d = { item: it ? it.id : null, type: it ? (it.kind === 'run' ? 'run' : 'kraft') : as, date, min: String(o.min), km: '', note: '', w: o.a }; go('manual', { item: it ? it.id : null });
  },
  'form-light': () => {
    const it = schedule().flatMap(w => w.items).find(i => sameDay(i.date, day0()) && !itemStatus(i)); if (!it) return;
    const snap = snapState(), why = 'Heute leichter, damit du dich erholst.'; let line = '';
    if (it.kind === 'run') line = setTweak(it, scaleRun(it.code, 0.8), why);
    else { (S.plan.tweaks || (S.plan.tweaks = {}))[it.id] = { light: true, why }; touchPlan(); line = `Heute: ${KRAFT[it.variant].name} etwas leichter`; }
    S.meta.dismissed['form' + ymd(new Date())] = true;
    if (line) recordChange(it.kind, 'Nach der letzten Nacht hast du es leichter gestellt.', [dot(line)], snap);
    save(); render(); toast('Heute etwas leichter.');
  },
  'buzz-test': async () => { const ok = await Buzz.allow(); if (!ok) { toast('Mitteilungen sind nicht erlaubt. Einschalten kannst du sie in den iPhone-Einstellungen unter Mitteilungen.', 4200); return; } toast('In 5 Sekunden kommt eine Mitteilung.'); setTimeout(() => Buzz.send('Test: Vibriert die Uhr?', true), 5000); },
  'test-voice': () => { Sound.unlock(); Voice.say('Hallo! So klingen deine Ansagen. Jetzt laufen. 3 Minuten.'); Sound.signal('run'); if (!S.profile.voice) toast('Sprachansagen sind ausgeschaltet.'); },
  ics: async () => {
    const txt = buildIcs(S.profile.remind), n = (txt.match(/BEGIN:VEVENT/g) || []).length;
    if (!n) { toast('Keine offenen Termine im Plan.'); return; }
    const ok = await shareFile('laeuft-trainingsplan.ics', 'text/calendar', txt);
    if (ok) toast(`${n} Termine exportiert – Datei öffnen und zum Kalender hinzufügen.`, 4500);
  },
  export: () => exportBackup(),
  import: () => document.getElementById('importFile').click(),
  wipe: async () => {
    const v = await ask('Alle Daten löschen?', 'Plan, Verlauf, Strecken und Abzeichen werden auf diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen – exportiere vorher eine Sicherung.', [{ label: 'Endgültig löschen', value: true, cls: 'danger-fill' }, { label: 'Abbrechen', value: false, cls: 'ghost' }]);
    if (!v) return;
    RUN.clear(); KP.clear();
    await Store.clear();
    S = freshState(); Object.assign(OB, OB0()); NAV = { tab: 'today', stack: [] };
    await saveNow(); render();
  },
};
const CHG = {
  'ob-voice': el => { OB.voice = el.checked; saveOb(); },
  'ob-date': el => { OB.date = el.value; saveOb(); },
  'alt-date': el => { if (!ALTF.d) return; ALTF.d.date = el.value || ymd(new Date()); ALTF.d.picked = false; ALTF.d.target = 'auto'; render(); },
  'w-num': el => {
    const k = el.dataset.key, v = Math.round(+el.value || 0), y = new Date().getFullYear(), ok = !v || (k === 'birthYear' ? v >= 1920 && v <= y - 10 : v >= 120 && v <= 230);
    if (!ok) { toast(k === 'birthYear' ? 'Bitte das Geburtsjahr vierstellig eintragen.' : 'Bitte einen Wert zwischen 120 und 230 eintragen.'); return; }
    S.profile[k] = v; save(); if (!el.dataset.quiet) render();
  },
  pref: el => { S.profile[el.dataset.key] = el.checked; save(); if (el.dataset.key === 'buzz' && el.checked) Buzz.allow().then(ok => { if (!ok) { S.profile.buzz = false; save(); render(); toast('Mitteilungen sind nicht erlaubt.'); } }); if (el.dataset.key === 'voice' && el.checked) { Sound.unlock(); Voice.say('Sprachansagen sind an.'); } },
  remind: el => { S.profile.remind = el.value || '18:00'; save(); },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  const data = {}; for (const a of el.attributes) if (a.name.startsWith('data-')) data[a.name.slice(5)] = a.value;
  fn(data, el, e);
});
document.addEventListener('change', e => { const el = e.target.closest('[data-change]'); if (el && CHG[el.dataset.change]) CHG[el.dataset.change](el); });
document.addEventListener('input', e => {
  const el = e.target.closest('[data-input]'); if (!el) return;
  if (el.dataset.input === 'man' && MAN.d) MAN.d[el.dataset.key] = el.value;
  if (el.dataset.input === 'alt' && ALTF.d) ALTF.d[el.dataset.key] = el.value;
});
document.getElementById('importFile').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) importBackup(f); e.target.value = ''; });

/* ------------------------------------------------------------------ */
/* Start                                                               */
/* ------------------------------------------------------------------ */
async function recoverRun() {
  let st = null;
  try { st = JSON.parse(localStorage.getItem('activeRun') || 'null'); } catch (e) { st = null; }
  if (!st || !S.profile || (!S.plan && !st.test)) return;
  if (st.phase === 'done') { RUN.st = st; RUN.preset(); go('runSummary'); toast('Dein letzter Lauf ist noch nicht gespeichert.'); return; }
  if (st.phase !== 'running') { localStorage.removeItem('activeRun'); return; }
  const age = Date.now() - (st.savedAt || 0), t = (st.activeMs + (st.paused || !st.resumedAt ? 0 : st.savedAt - st.resumedAt)) / 1000;
  const btns = [];
  if (age < 3 * 3600e3) btns.push({ label: 'Weiterlaufen', value: 'go', cls: 'primary k-run' });
  btns.push({ label: 'Beenden & auswerten', value: 'end' }, { label: 'Verwerfen', value: 'drop', cls: 'danger' });
  const v = await ask('Lauf wurde unterbrochen', `„${esc(st.title)}“ (${fmtDur(t)}, ${fmtKm(st.dist)} km) wurde unterbrochen – vermutlich hat iOS die App neu geladen. Beim Weiterlaufen zählt die Zeit dazwischen mit.`, btns);
  if (v === 'go') {
    RUN.st = st; RUN.gps = { acc: null, at: 0, err: null }; RUN.startWatch(); Wake.on(); Sound.unlock();
    clearInterval(RUN.timer); RUN.timer = setInterval(() => RUN.tick(), 500); go('running');
  } else if (v === 'end') {
    if (!st.paused && st.resumedAt) st.activeMs += st.savedAt - st.resumedAt;
    st.paused = true; st.resumedAt = 0; st.phase = 'done'; RUN.st = st; RUN.persist(); RUN.preset(); go('runSummary');
  } else if (v === 'drop') { try { localStorage.removeItem('activeRun'); } catch (e) { /* egal */ } }
}
async function init() {
  try { S = await Store.get('state'); } catch (e) { S = null; }
  S = migrate(S && S.v ? S : freshState());
  if (!S.plan && S.ob) Object.assign(OB, S.ob); // angefangene Einrichtung fortsetzen
  Voice.init();
  render();
  recoverRun().then(watchBack);
  // update(): bei jedem Start selbst nach einer neuen Version sehen, Safari tut es bei Apps auf dem Home-Bildschirm nicht verlässlich
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') { if (saveT) saveNow(); return; }
    const v = current().view;
    if (!FULL.has(v) && !_modal) render(); // z. B. nach Mitternacht aktualisieren
    watchBack();
  });
  window.addEventListener('pagehide', () => { if (saveT) saveNow(); if (RUN.st) RUN.persist(); });
  for (const ev of ['resize', 'online']) window.addEventListener(ev, () => MAP.refresh());
}
init();
