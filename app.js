// Das ?v= hochzählen, wenn sich words.js ändert: sonst mischt der Browser kurz alte und neue Dateien.
import { TOPICS, WORDS, wordsOf } from "./words.js?v=2";
import { firebaseConfig } from "./firebase-config.js";
import { createSounds } from "./sounds.js?v=2";
import { createRooms } from "./rooms.js?v=3";
import { createFinale } from "./finale.js";
import { createReactions, reactKey } from "./reactions.js";
import { qrSvg } from "./qr.js";
import { createTutorial } from "./tutorial.js?v=3";
import { clueWords, MANY_WORDS } from "./clue.js";
import { addMessage, createTeam } from "./team.js";

/* ---------- kleine Helfer ---------- */
const $ = (id) => document.getElementById(id);
const other = (t) => (t === "red" ? "green" : "red");
const SEASON = window.SEASON; // jahreszeit.js: Namen für Teams und Karten
const TEAM = { red: SEASON.red, green: SEASON.green };
const XMAS = SEASON.christmas ? " Frohe Weihnachten!" : "";
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} }
};
const sounds = createSounds($("soundBtn"), store);
let myId = store.get("msl-id", null);
if (!myId) { myId = Math.random().toString(36).slice(2, 10); store.set("msl-id", myId); }

// Uhrzeit der Datenbank: Handy-Uhren gehen verschieden, der Timer soll überall gleich laufen.
let clockOffset = 0;
const now = () => Date.now() + clockOffset;

/* ---------- Spiellogik (reine Funktionen auf dem Zustand) ---------- */
const ALL_TOPICS = TOPICS.map((t) => t.id);
// Themen einer Runde; Räume ohne Angabe (älterer Stand) spielen mit allen.
const topicsOf = (s) => { const ids = ALL_TOPICS.filter((id) => ((s && s.topics) || []).includes(id)); return ids.length ? ids : ALL_TOPICS; };
const topicText = (ids) => (ids.length === TOPICS.length ? "alle Themen" : TOPICS.filter((t) => ids.includes(t.id)).map((t) => t.name).join(", "));

function createGame(custom = [], onlyCustom = false, topics = ALL_TOPICS, before = null) {
  const base = onlyCustom ? [] : wordsOf(topics);
  const pool = [...new Set([...custom, ...base].map((w) => w.trim()).filter(Boolean))];
  // Eigene Wörter bevorzugen: bis zu 8 davon garantiert im Raster
  const own = shuffle([...new Set(custom)]).slice(0, onlyCustom ? 25 : 8);
  // Wörter der vorigen Runde kommen nur dran, wenn die anderen nicht reichen
  const last = (before && before.words) || [];
  const rest = shuffle(pool.filter((w) => !own.includes(w))).sort((a, b) => last.includes(a) - last.includes(b));
  const words = shuffle([...own, ...rest].slice(0, 25));
  const start = Math.random() < 0.5 ? "red" : "green";
  const key = shuffle([
    ...Array(9).fill(start), ...Array(8).fill(other(start)), ...Array(7).fill("neutral"), "coal"
  ]);
  return {
    id: Date.now(), topics, words, key, revealed: Array(25).fill(false), start, turn: start,
    clue: null, guessesLeft: 0, winner: null, since: now(),
    log: [{ team: start, text: `Neues Spiel (${onlyCustom ? "nur eigene Wörter" : topicText(topics)}) – Team ${TEAM[start]} beginnt.` }]
  };
}
const left = (s, team) => s.key.filter((k, i) => k === team && !s.revealed[i]).length;
const norm = (s) => s && ({ ...s, chiefs: s.chiefs || {}, revealed: s.revealed || Array(25).fill(false), log: s.log || [], players: s.players || {}, clue: s.clue || null, winner: s.winner || null, scores: s.scores || {} });

function applyClue(s, team, word, num, name, id = myId) {
  s = norm(s);
  if (!s || waiting(s) || (online && s.chiefs[team] !== id) || s.winner || s.turn !== team || s.clue) return s;
  s.since = now();
  s.clue = { word, num, team, id, name, hits: 0, at: s.since }; // at unterscheidet zwei gleiche Hinweise, siehe team.js
  s.guessesLeft = num === 0 || num === 99 ? 99 : num + 1;
  s.log = [...s.log, { team, text: `${name}: „${word}“ ${num === 99 ? "∞" : num}` }];
  return s;
}
function applyReveal(s, i, team, name, id = myId) {
  s = norm(s);
  if (!s || waiting(s) || (online && s.chiefs[team] === id) || s.winner || s.revealed[i] || s.turn !== team || !s.clue) return s;
  const k = s.key[i], w = s.words[i];
  s.revealed = s.revealed.slice(); s.revealed[i] = true;
  s.by = { ...s.by, [`k${i}`]: { id, name, team } }; // für die Titel am Rundenende
  const switchTurn = () => passTurn(s);
  if (k === "coal") {
    s.winner = other(team);
    s.log = [...s.log, { team, text: `${name} deckt „${w}“ auf – ${SEASON.coal}! Team ${TEAM[other(team)]} gewinnt.` }];
  } else if (k === team) {
    s.log = [...s.log, { team, text: `${name}: „${w}“ – Treffer!` }];
    if (s.clue.id) {
      s.clue = { ...s.clue, hits: (s.clue.hits || 0) + 1 };
      if (s.clue.hits > ((s.bestClue || {}).hits || 0)) s.bestClue = s.clue;
    }
    if (left(s, team) === 0) s.winner = team;
    else if (--s.guessesLeft <= 0) switchTurn();
  } else {
    const what = k === "neutral" ? SEASON.neutral : `Karte von Team ${TEAM[k]}`;
    s.log = [...s.log, { team, text: `${name}: „${w}“ – ${what}.` }];
    if (k !== "neutral" && left(s, k) === 0) s.winner = k; else switchTurn();
  }
  if (s.winner && !s.log.at(-1).text.includes("gewinnt")) s.log = [...s.log, { team: s.winner, text: `Team ${TEAM[s.winner]} gewinnt!` }];
  return s.winner ? applyPoints(s) : s;
}
function passTurn(s) { s.turn = other(s.turn); s.clue = null; s.guessesLeft = 0; s.since = now(); }
function applyEndTurn(s, team, name) {
  s = norm(s);
  if (!s || waiting(s) || s.winner || s.turn !== team || !s.clue) return s;
  s.log = [...s.log, { team, text: `${name} beendet den Zug.` }];
  passTurn(s);
  return s;
}

/* ---------- Punktestand ----------
   scores/{id} = { name, points, last }, rounds = gewertete Runden. Bleibt im Raum, auch wenn jemand geht.
   Gezählt wird in derselben Transaktion, die den Sieger einträgt. Danach nimmt applyReveal nichts mehr an,
   also zählt jede Runde genau einmal. */
function applyPoints(s) {
  const scores = { ...s.scores };
  for (const [id, p] of Object.entries(s.players)) {
    // Wer in dieser Runde dabei war, bekommt den Punkt auch mit gerade gesperrtem Handy.
    if (!p.name || p.team !== s.winner || !(here(p) || p.round === s.id)) continue;
    scores[id] = { name: p.name, points: ((scores[id] || {}).points || 0) + 1, last: s.id };
  }
  return { ...s, scores, rounds: (s.rounds || 0) + 1 };
}

/* ---------- Titel am Rundenende ----------
   by/k{Karte} = { id, name, team } sagt, wer welche Karte aufgedeckt hat, bestClue ist der Hinweis mit den meisten Treffern.
   Beides gehört zur Runde und verschwindet mit der nächsten. Alle, die dabei waren, werden genannt. */
function titlesOf(s) {
  const who = {}, cards = Object.entries(s.by || {}).filter(([, b]) => b);
  if (!s.winner || !cards.length) return [];
  for (const [k, b] of cards) {
    const x = (who[b.id] = who[b.id] || { id: b.id, name: b.name, hit: 0, neutral: 0, gift: 0, coal: 0, all: 0 });
    const kind = s.key[Number(k.slice(1))];
    x[kind === b.team ? "hit" : kind === "neutral" ? "neutral" : kind === "coal" ? "coal" : "gift"]++; x.all++;
  }
  const list = [], named = new Set(), people = Object.values(who);
  const add = (icon, title, winners, text) => {
    if (!winners.length) return;
    winners.forEach((x) => named.add(x.id));
    list.push({ icon, title, names: winners.map((x) => x.name).join(" und "), text });
  };
  const top = (field, min) => { const n = Math.max(min, ...people.map((x) => x[field])); return [people.filter((x) => x[field] === n), n]; };
  const cardsText = (n) => (n === 1 ? "1 Karte" : `${n} Karten`);
  const each = (l) => (l.length > 1 ? "je " : "");
  const [spies, hits] = top("hit", 1);
  add("🕵️", "Meisterspion", spies, `${each(spies)}${hits} Treffer`);
  const clue = s.bestClue;
  if (clue && clue.hits > 1) add("💡", "Hinweis-Genie", [clue], `${clue.hits} Treffer mit „${clue.word}“`);
  add("🎯", "Treffsicher", people.filter((x) => x.hit > 1 && x.hit === x.all && !named.has(x.id)), "kein einziger Fehlgriff");
  add("coal", SEASON.coalTitle[0], people.filter((x) => x.coal), SEASON.coalTitle[1]);
  const [givers, gifts] = top("gift", 1);
  add("🎁", SEASON.gift, givers, `${each(givers)}${cardsText(gifts)} ans andere Team verschenkt`);
  const [friends, men] = top("neutral", 2);
  add("neutral", `${SEASON.neutral}${SEASON.it === "Sie" ? "n" : ""}-Fan`, friends, `${each(friends)}${men} ${SEASON.neutrals} getroffen`);
  const rest = Object.entries(s.players).filter(([id, p]) => p.name && p.round === s.id && !named.has(id)).map(([id, p]) => ({ id, name: p.name }));
  if (rest.length) list.push({ icon: "🤫", title: rest.length > 1 ? "Geheime Helfer" : "Geheime Hilfe", names: rest.map((x) => x.name).join(", "), text: "unauffällig mitgedacht" });
  return list;
}

/* ---------- Timer (aus, bis ihn jemand einschaltet) ----------
   timer = Sekunden für jeden Hinweis und jedes Raten, since = Beginn der laufenden Zeit (Uhr der Datenbank).
   Beim Raten endet der Zug mit der Zeit, ohne Strafkarte. Beim Hinweis kommt nur „Zeit ist um“, der Zug bleibt. */
const TIMES = [0, 60, 120, 180];
const MIN_TIME = 10, MAX_TIME = 30 * 60; // Grenzen für die eigene Zeit, gegen Tippfehler
const clock = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
const timeText = (sec) => (!sec ? "Aus" : sec < 60 ? `${sec} Sekunden` : sec % 60 ? `${clock(sec)} Minuten` : `${sec / 60} Minute${sec === 60 ? "" : "n"}`);
const timeLeft = (s) => s.since + s.timer * 1000 - now();
const timed = (s) => Boolean(s && s.timer && s.since && !waiting(s) && !s.winner);
function applyTimer(s, sec, name) {
  if (!s || !s.words || (s.timer || 0) === sec) return s;
  s = { ...norm(s), timer: sec || null, since: now() };
  if (!waiting(s)) s.log = [...s.log, { team: s.turn, text: sec ? `${name} stellt den Timer auf ${timeText(sec)}.` : `${name} schaltet den Timer aus.` }];
  return s;
}
const TIME_UP = "Zeit ist um!";
function applyTimeUp(s, since) {
  if (!timed(s) || !s.clue || s.since !== since || timeLeft(s) > 0) return s; // ein anderes Gerät war schneller
  s = norm(s); passTurn(s);
  s.log = [...s.log, { team: s.turn, text: `${TIME_UP} Jetzt ist Team ${TEAM[s.turn]} dran.` }];
  return s;
}

/* ---------- Warteraum, Teams und Chefs ----------
   players/{id} = { name, team, online }, chiefs = { red: id, green: id }.
   Pro Team gibt es genau einen Platz in „chiefs“. Alle Änderungen laufen als Transaktion:
   Tippen zwei gleichzeitig auf „Chef“, bekommt der erste den Platz und der zweite geht leer aus. */
const waiting = (s) => s.phase === "lobby"; // Räume ohne Angabe (älterer Stand) sind mitten im Spiel
const here = (p) => Boolean(p && p.name && p.online !== false);
const chiefOf = (s, team) => (s.players || {})[(s.chiefs || {})[team]]; // auch wenn gerade nicht da
const hasChief = (s, team) => here(chiefOf(s, team));
const spiesOf = (s, team) => Object.entries(s.players || {}).filter(([id, p]) => here(p) && p.team === team && (s.chiefs || {})[team] !== id).map(([, p]) => p);
const teamless = (s) => Object.values(s.players || {}).filter((p) => here(p) && !p.team);
const smallerTeam = (players) => {
  const n = (team) => Object.values(players).filter((p) => here(p) && p.team === team).length;
  return n("red") === n("green") ? (Math.random() < 0.5 ? "red" : "green") : n("red") < n("green") ? "red" : "green";
};
const STALE = 3 * 60 * 60 * 1000; // so alte Runden setzt niemand mehr fort

/* Zwei Personen an einem Gerät: Die zweite ist ein eigener Eintrag in players mit „with“ = id der ersten.
   Punkte, Titel und Teams zählen sie dadurch von selbst einzeln. Es gilt immer:
   Beide haben ein Team, und zwar verschiedene. Und beide sind Chef oder beide Spion, nie gemischt:
   sonst sähe der Spion die Lösung. Deshalb werden beide Chef-Plätze nur zusammen vergeben und abgegeben. */
const pairOf = (s, id) => Object.keys((s && s.players) || {}).find((k) => s.players[k].with === id && s.players[k].name) || null;
const mateOf = (s, id) => { const w = s.players[id] && s.players[id].with; return w && s.players[w] ? w : pairOf(s, id); }; // in beide Richtungen
const pairSeats = (s, id, two) => ["red", "green"].filter((t) => { const c = (s.chiefs || {})[t]; return c && c === (s.players[id].team === t ? id : two); }).length;
// Beide Chef-Plätze sind frei, gehören schon den beiden oder ihr Chef ist gerade nicht da.
const pairMayLead = (s, id, two) => ["red", "green"].every((t) => { const c = (s.chiefs || {})[t]; return c === id || c === two || !hasChief(s, t); });
function dropSeats(chiefs, ...ids) { for (const t of ["red", "green"]) if (ids.includes(chiefs[t])) delete chiefs[t]; }
function applyPairRole(s, id, role) {
  const two = pairOf(s, id);
  if (!two || (role === "chief" && !pairMayLead(s, id, two))) return s;
  const chiefs = { ...s.chiefs };
  if (role === "chief") for (const x of [id, two]) freeSeat(s, chiefs, s.players[x].team, x);
  else dropSeats(chiefs, id, two);
  return { ...s, chiefs };
}
// Platz übernehmen. Gehörte er zu einem Paar, verliert es auch den anderen, sonst wäre es gemischt.
function freeSeat(s, chiefs, team, id) {
  const before = chiefs[team], mate = before && before !== id && mateOf(s, before);
  if (mate && mate !== id) dropSeats(chiefs, mate);
  chiefs[team] = id;
}
function applyPair(s, id, second) {
  const players = { ...s.players }, chiefs = { ...s.chiefs }, old = pairOf(s, id);
  if (old && old !== second.id) { delete players[old]; dropSeats(chiefs, old); }
  const team = players[id].team || smallerTeam(players), round = !waiting(s) && !s.winner ? { round: s.id } : {};
  players[id] = { ...players[id], team };
  players[second.id] = { ...players[second.id], ...round, name: second.name, online: true, with: id, team: other(team) };
  s = { ...s, players, chiefs };
  // Ist einer schon Chef, wird es der andere auch. Ist dessen Platz besetzt, geben beide ab.
  const lead = Object.values(chiefs).some((c) => c === id || c === second.id) && pairMayLead(s, id, second.id);
  return applyPairRole(s, id, lead ? "chief" : "agent");
}
// Wer als Chef die Karten der laufenden Runde kennt, kann jemanden nur als zweiten Chef dazuholen.
const knowsCards = (s, id) => !waiting(s) && !s.winner && Object.values(s.chiefs || {}).includes(id);
const mayAdd = (s, id) => !knowsCards(s, id) || !hasChief(s, other(s.players[id].team));
const applyAddSecond = (s, id, second) => (!s || !s.players || !s.players[id] || pairOf(s, id) || !mayAdd(s, id) ? s : applyPair(s, id, second));
function applySwap(s, id) {
  const two = pairOf(s, id);
  if (!two) return s;
  const { team } = s.players[id], chiefs = { ...s.chiefs };
  if (pairSeats(s, id, two) === 2) { chiefs[team] = two; chiefs[other(team)] = id; }
  return { ...s, chiefs, players: { ...s.players, [id]: { ...s.players[id], team: other(team) }, [two]: { ...s.players[two], team } } };
}

// Betreten, neu laden und Rückkehr nach einem Abriss. Team und Chef-Platz bleiben dabei erhalten.
// Die zweite Person am Gerät kommt immer mit zurück. second = false: Man hat sich ausdrücklich allein angemeldet.
function applyJoin(s, id, name, first, second = null) {
  if (!s || !s.words) s = { ...createGame(), phase: "lobby", players: s && s.players };
  let players = { ...s.players };
  const alone = !Object.entries(players).some(([k, p]) => k !== id && p.with !== id && here(p));
  const old = pairOf(s, id), stale = Date.now() - s.id > STALE;
  if (second === false && old) { s = applyLeave(s, old); players = { ...s.players }; }
  else if (!second && old && !(first && alone && stale)) second = { id: old, name: players[old].name };
  if (second && !old && !mayAdd(s, id)) second = null; // Chef mitten im Spiel, siehe mayAdd
  if (first && alone && (!s.phase || stale || (!waiting(s) && s.winner))) {
    s = { ...s, phase: "lobby", chiefs: null, pick: null, timer: null }; players = {};
  }
  const mine = { ...players[id], name, online: true };
  if (!waiting(s) && !mine.team) mine.team = smallerTeam(players);
  if (!waiting(s) && !s.winner) mine.round = s.id;
  s = { ...s, players: { ...players, [id]: mine } };
  return second ? applyPair(s, id, second) : s;
}
function applySeat(s, id, team, role) {
  if (!s || !s.players || !s.players[id] || pairOf(s, id)) return s; // zu zweit: applyPairRole und applySwap
  const chiefs = { ...s.chiefs };
  if (role === "chief" && chiefs[team] !== id && hasChief(s, team)) return s; // Platz ist besetzt
  for (const t of ["red", "green"]) if (chiefs[t] === id) delete chiefs[t];
  if (role === "chief") freeSeat(s, chiefs, team, id);
  return { ...s, chiefs, players: { ...s.players, [id]: { ...s.players[id], team } } };
}
function applyLeave(s, id) {
  if (!s) return s;
  const players = { ...s.players }, chiefs = { ...s.chiefs };
  const two = pairOf(s, id);
  delete players[id]; if (two) delete players[two];
  dropSeats(chiefs, id, two);
  return { ...s, players, chiefs };
}
// Neue Runde für alle im Raum. Wer noch kein Team hat, kommt ins kleinere.
function applyStart(s, seenId, game) {
  if (s && s.id !== seenId) return s; // jemand anderes war schneller, nicht doppelt mischen
  const players = { ...(s && s.players) };
  const next = game(s);
  for (const [id, p] of Object.entries(players)) if (here(p)) players[id] = { ...p, team: p.team || smallerTeam(players), round: next.id };
  const { scores = null, rounds = null, timer = null } = s || {};
  return { ...next, phase: "play", chiefs: (s && s.chiefs) || null, players, scores, rounds, timer };
}

/* ---------- Speicher: Firebase (online) oder lokal (ein Gerät) ---------- */
const online = Boolean(firebaseConfig.apiKey && firebaseConfig.databaseURL);
let backend = null;

// Firebase nur einmal laden: Raumliste und Spiel teilen sich dieselbe Verbindung.
let fb = null;
const firebase = () => (fb = fb || loadFirebase().catch((e) => { fb = null; throw e; }));
async function loadFirebase() {
  const version = "10.12.2";
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${version}/firebase-app.js`);
  const m = await import(`https://www.gstatic.com/firebasejs/${version}/firebase-database.js`);
  const app = initializeApp(firebaseConfig);
  return { ...m, app, version, db: m.getDatabase(app) };
}

async function makeBackend() {
  if (!online) {
    let state = null, cb = null;
    return {
      subscribe(room, fn) { cb = fn; try { state = JSON.parse(store.get("msl-local-" + room, "null")); } catch {} fn(state); return () => {}; },
      async transact(room, fn) { state = fn(state); store.set("msl-local-" + room, JSON.stringify(state)); cb && cb(state); return state; },
      async presence() {}
    };
  }
  const { db, ref, onValue, runTransaction, onDisconnect, onChildAdded, onChildChanged, set, serverTimestamp } = await firebase();
  let connected = false;
  onValue(ref(db, ".info/connected"), (snap) => { connected = Boolean(snap.val()); });
  onValue(ref(db, ".info/serverTimeOffset"), (snap) => { clockOffset = snap.val() || 0; });
  return {
    subscribe(room, fn, fail) { return onValue(ref(db, `rooms/${room}`), (snap) => fn(snap.val()), fail); },
    // local = false: Änderung erst zeigen, wenn die Datenbank sie bestätigt hat
    async transact(room, fn, local = true) {
      const res = await runTransaction(ref(db, `rooms/${room}`), (cur) => {
        if (cur === null && !fn.creates) return cur; // erst echten Stand abwarten
        const next = fn(cur);
        if (cur && next && cur.players && !next.players) next.players = cur.players;
        return next;
      }, { applyLocally: local });
      return res.snapshot.val();
    },
    // Bei einem Abriss trägt die Datenbank selbst „nicht da“ ein.
    async presence(room, id, on) {
      const d = onDisconnect(ref(db, `rooms/${room}/players/${id}`));
      await (on ? d.update({ online: false }) : d.cancel());
    },
    // Siehe reactions.js. Liefert die Funktion zum Senden; ohne Verbindung sendet sie nicht, sonst käme später alles auf einmal.
    reactions(room, id, fn) {
      const at = ref(db, `rooms/${reactKey(room)}`), got = (snap) => fn(snap.key, snap.val());
      onChildAdded(at, got, console.error); onChildChanged(at, got, console.error);
      return (e) => { if (connected) set(ref(db, `rooms/${reactKey(room)}/${id}`), { e, t: serverTimestamp() }).catch(console.error); return connected; };
    },
    // Siehe team.js. Ohne Verbindung liefern mark und say false und senden nichts.
    team(key, withChat, onMarks, onChat) {
      const at = (path) => ref(db, `rooms/${key}/${path}`), listen = (path, fn) => onValue(at(path), (snap) => fn(snap.val()), console.error);
      const off = [listen("marks", onMarks), ...(withChat ? [listen("chat", onChat)] : [])];
      return {
        stop() { off.forEach((f) => f()); },
        mark(id, value) { if (connected) set(at(`marks/${id}`), value).catch(dbError); return connected; },
        say(msg) { return connected && runTransaction(at("chat"), (cur) => addMessage(cur, msg), { applyLocally: false }); }
      };
    }
  };
}

/* ---------- Schriftgröße: gilt nur für dieses Gerät ---------- */
const SIZES = ["Normal", "Groß", "Sehr groß"];
let size = 0;
function setSize(n) {
  size = SIZES[n] ? n : 0; store.set("msl-size", size);
  document.documentElement.dataset.size = size;
  document.querySelectorAll("#sizeSeg button").forEach((b) => {
    const on = Number(b.dataset.size) === size;
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
  });
}
setSize(Number(store.get("msl-size", 0)));
$("sizeSeg").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setSize(Number(b.dataset.size)); });
document.querySelectorAll(".size-btn").forEach((b) => b.addEventListener("click", () => { setSize((size + 1) % SIZES.length); render(); toast(`Schriftgröße: ${SIZES[size]}`); }));

/* ---------- UI-Zustand ---------- */
let room = null, state = null, me = { name: "", chief: false }, selected = -1, lastLog = 0, topics = ALL_TOPICS;

$("modeNote").textContent = online
  ? "Online-Modus: Alle im selben Raum sehen dasselbe Spielfeld."
  : "Einzelgerät-Modus: alle spielen an einem Bildschirm (z. B. per Bildschirmfreigabe im Videocall). Für Online-Spiel Firebase eintragen.";
$("nameInput").value = store.get("msl-name", "");
$("roomInput").value = store.get("msl-room", "weihnachten");

// Nach dem Neuladen im selben Tab ohne Umweg zurück in den Raum
const tab = {
  get() { try { return sessionStorage.getItem("msl-in"); } catch { return null; } },
  set(v) { try { v ? sessionStorage.setItem("msl-in", v) : sessionStorage.removeItem("msl-in"); } catch {} }
};
// Die zweite Person an diesem Gerät: { id, name } oder null. Im Tab gemerkt, damit sie auch zurückkommt, wenn der Raum inzwischen neu angefangen hat.
let second = null;
function setSecond(v) {
  second = v;
  try { v ? sessionStorage.setItem("msl-second", JSON.stringify({ ...v, room })) : sessionStorage.removeItem("msl-second"); } catch {}
}
function loadSecond() {
  try { const v = JSON.parse(sessionStorage.getItem("msl-second")); second = v && v.room === room ? { id: v.id, name: v.name } : null; } catch { second = null; }
}

/* Startseite: beide Namen gleich beim Anmelden. Die Wahl merkt sich das Gerät für das nächste Mal. */
// Gleicher Name am selben Gerät = gleiche Person, so behält sie ihre Punkte.
const secondOf = (name) => ({ id: `${myId}_${reactKey(name.toLowerCase()).slice(1)}`, name });
const SAME_NAME = "Bitte zwei verschiedene Namen nehmen, sonst verwechselt man euch.";
function rememberTwo(on, name) { store.set("msl-two", on ? "1" : ""); if (name) store.set("msl-name2", name); }
let twoOn = online && store.get("msl-two", "") === "1";
function renderTwo() {
  const on = twoOn;
  document.querySelectorAll("#twoSeg button").forEach((b) => {
    const mine = (b.dataset.two === "1") === on;
    b.classList.toggle("on", mine); b.setAttribute("aria-pressed", mine);
  });
  $("name2Label").hidden = !on; $("name2Input").disabled = !on;
  $("nameLabel").textContent = on ? "Erste Person" : "Dein Name";
  $("joinBtn").textContent = on ? "Zu zweit mitspielen" : "Mitspielen";
}
$("twoSeg").hidden = !online;
$("name2Input").value = store.get("msl-name2", "");
$("twoSeg").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) { twoOn = b.dataset.two === "1"; renderTwo(); } });
renderTwo();
$("waitRed").setAttribute("aria-label", `Team ${TEAM.red}`); $("waitGreen").setAttribute("aria-label", `Team ${TEAM.green}`);

const roomName = (text) => text.trim().toLowerCase().replace(/[^a-z0-9äöüß-]/g, "-").slice(0, 24);

/* ---------- Einladen: Link führt direkt in den Raum, der Name wird trotzdem gefragt ---------- */
const invited = roomName(new URLSearchParams(location.search).get("raum") || "");
const inviteLink = () => `${location.origin}${location.pathname}?raum=${encodeURIComponent(room)}`;
if (invited && online) {
  $("roomInput").value = invited;
  $("inviteNote").textContent = `Du bist in den Raum „${invited}“ eingeladen. Trag deinen Namen ein und tippe auf „Mitspielen“.`;
  $("inviteNote").hidden = false;
}
function renderInvite() {
  const link = inviteLink(), text = `Spielst du mit? ${SEASON.title}, Raum „${room}“. Einfach hier tippen: ${link}`;
  document.querySelectorAll(".wa-btn").forEach((a) => { a.href = `https://wa.me/?text=${encodeURIComponent(text)}`; });
  $("qr").innerHTML = qrSvg(link); $("inviteRoom").textContent = `Raum „${room}“`;
}
document.querySelectorAll(".invite-btn").forEach((b) => b.addEventListener("click", () => { $("inviteDlg").showModal(); $("inviteDlg").scrollTop = 0; })); // bei großer Schrift zuerst den Code zeigen
$("inviteClose").addEventListener("click", () => $("inviteDlg").close());
$("inviteCopy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(inviteLink()); $("inviteCopy").textContent = "Link kopiert ✓"; }
  catch { $("inviteCopy").textContent = inviteLink(); } // dann eben von Hand
  setTimeout(() => { $("inviteCopy").textContent = "Link kopieren"; }, 4000);
});

const finale = createFinale({ $ });
const reactions = createReactions({ $, myId, now, toast: (m) => toast(m),
  nameOf: (id) => { const p = state && state.players[id], two = pairOf(state, id); return p ? p.name + (two ? ` & ${state.players[two].name}` : "") : null; },
  keepClear: () => (screen === "game" && isChief() ? $("board") : null) });

async function enter(back = false) {
  me.name = $("nameInput").value.trim().slice(0, 20);
  if (!me.name) return;
  const name = roomName($("roomInput").value) || "weihnachten";
  const pair = !back && twoOn, name2 = $("name2Input").value.trim().slice(0, 20);
  if (pair && !name2) { toast("Bitte auch den Namen der zweiten Person eintragen."); $("name2Input").focus(); return; }
  if (pair && name2.toLowerCase() === me.name.toLowerCase()) { toast(SAME_NAME); $("name2Input").focus(); return; }
  if (!back && online) rememberTwo(pair, name2);
  store.set("msl-name", me.name); store.set("msl-room", name);
  try { backend = backend || (await makeBackend()); }
  catch { toast("Verbindung fehlgeschlagen – bitte Seite neu laden."); return; }
  if (room) return; // doppelt getippt
  room = name; tab.set(room); known = back;
  if (back) loadSecond(); else { setSecond(pair ? secondOf(name2) : null); alone = !pair; }
  if (invited) history.replaceState(null, "", location.pathname); // eingelöst: Neuladen führt in den Raum, in dem man zuletzt war
  document.querySelectorAll(".room-label").forEach((e) => { e.textContent = "Raum " + room; });
  show("wait");
  if (rooms) rooms.close();
  setTimeout(() => { if (!state) showProblem("Noch keine Verbindung", "Bitte Internet prüfen. Klappt es bei niemandem, stimmt vermutlich die databaseURL in firebase-config.js nicht."); }, 8000);
  backend.subscribe(room, onState, dbError);
  if (online) { renderInvite(); reactions.start(room, backend); }
  if (online) join(true); else if (!state || !state.words) actNew(() => createGame());
}
$("joinForm").addEventListener("submit", (e) => { e.preventDefault(); enter(); });

let known = false; // den Raum gab es schon: verschwindet er, wurde er gelöscht
const presence = (on) => Promise.all([myId, second && second.id].filter(Boolean).map((id) => backend.presence(room, id, on)));
let alone = false, settled = false; // settled: erste Anmeldung ist durch, ab jetzt gilt für die zweite Person der Raum
let joining = false, leaving = false, away = true; // away: laut Datenbank sind wir nicht da
async function join(first) {
  if (joining || leaving || denied) return;
  joining = true;
  try {
    const both = second;
    await presence(true); // erst abmelden vormerken, dann anmelden
    const fn = (cur) => applyJoin(cur, myId, me.name, first, both || (alone ? false : null)); fn.creates = !known;
    const s = await backend.transact(room, fn, false), two = pairOf(s, myId);
    alone = false; settled = true;
    if (both && !two && here((s.players || {})[myId])) toast(`${both.name} kann gerade nicht dazu: Du siehst als Chef die Lösung, und der andere Chef-Platz ist besetzt.`);
    setSecond(two ? { id: two, name: s.players[two].name } : null);
    if (two && !(both && both.id === two)) await backend.presence(room, two, true); // stand noch im Raum
    if (rooms) rooms.touch(room);
  } catch (err) { joining = false; dbError(err); return; }
  joining = false;
  if (away) join();
}

// Zurück zum Start. Vorher abmelden, aber ohne Netz nicht hängen bleiben.
async function goodbye(work) {
  tab.set(null); setSecond(null);
  await Promise.race([Promise.resolve(work).catch(() => {}), new Promise((ok) => setTimeout(ok, 2000))]);
  location.reload();
}

function onState(s) {
  if (leaving) return;
  // Raum gelöscht: zurück zum Start, nicht neu anlegen. Ohne „words“ steht dort höchstens noch ein verspätetes „nicht da“.
  if (known && !(s && s.words)) {
    leaving = true;
    try { sessionStorage.setItem("msl-msg", `Den Raum „${room}“ gibt es nicht mehr.`); } catch {}
    goodbye(presence(false)); return;
  }
  if (s && s.words) known = true;
  // Wir gelten als weg (z. B. iPhone war gesperrt): wieder anmelden
  const mine = s && s.words && (s.players || {})[myId], two = pairOf(s, myId), twoP = two && s.players[two];
  // Fehlen wir ganz, hat der Raum neu angefangen: dann bringt join() die zweite Person wieder mit.
  if (settled && mine && (second && second.id) !== two) setSecond(two ? { id: two, name: twoP.name } : null);
  away = online && !(here(mine) && (!two || (here(twoP) && twoP.team === other(mine.team) && pairSeats(s, myId, two) !== 1)));
  if (away) join();
  if (!s || !s.words) return;
  const prev = state, prevId = state && state.id, prevClue = clueKey(state), wasChief = prev && isChief();
  state = norm(s);
  if (online && !here(state.players[myId]) && (!prev || !state.players[myId])) { state = prev; return; } // erst anmelden, dann zeigen
  sounds.update(prev, state);
  if (waiting(state) || !state.winner || state.id !== prevId) finale.stop();
  else if (prev && !waiting(prev) && !prev.winner) finale.play(finaleOf(state));
  // Neuer Hinweis oder Zugwechsel: alte Markierung löschen, sonst deckt schon der erste Tipp auf.
  if (clueKey(state) !== prevClue) selected = -1;
  if (state.id !== prevId) { selected = -1; lastLog = state.log.length; topics = topicsOf(state); }
  if (waiting(state)) topics = picked(state);
  renderTopics();
  if (state.log.length > lastLog) { const l = state.log.at(-1); if (prevId && !(selected < 0 && deciding(state))) toast(l.text); lastLog = state.log.length; }
  const chief = isChief(), entered = online && !waiting(state) && (!prev || waiting(prev) || !prev.players[myId]);
  if (chief !== Boolean(wasChief)) selected = -1;
  render();
  if (entered && two) toast(pairText(state));
  else if (entered) toast(`Du bist ${chief ? "Chef" : "Spion"} im Team ${TEAM[myTeam()]}.`);
  else if (two && wasChief && !chief && !waiting(state) && !state.winner && prev.id === state.id)
    toast("Ihr seid jetzt beide Spione. Ihr kennt die Karten schon, also bitte nicht mitraten.");
  else if (online && !two && wasChief && !chief && !waiting(state) && prev.id === state.id && prev.players[myId].team === myTeam() && hasChief(state, myTeam()))
    toast(`${chiefOf(state, myTeam()).name} hat als Chef übernommen. Du kennst die Karten schon, also bitte nicht mitraten.`);
}

function finaleOf(s) {
  const coal = s.key.findIndex((k, i) => k === "coal" && s.revealed[i]), team = s.winner, wins = `Team\u00a0${TEAM[team]} gewinnt!`;
  if (coal >= 0) return { team, coal: true, title: `Oh nein, die ${SEASON.coal}!`, text: `Sie steckte hinter „${s.words[coal]}“. ${wins}` };
  if (pairId()) return { team, title: wins, text: `Glückwunsch, ${state.players[[myId, pairId()].find((id) => state.players[id].team === team)].name}!${XMAS}` };
  return { team, title: wins, text: !online || myTeam() === team ? (XMAS ? "Glückwunsch und frohe Weihnachten!" : "Glückwunsch!") : `Gut gespielt!${XMAS}` };
}

const clueKey = (s) => (s && s.clue ? `${s.turn}|${s.clue.word}|${s.clue.num}` : "");
function showProblem(title, text) {
  $("waitTitle").textContent = title; $("waitLead").textContent = text;
}
let denied = false;
function dbError(err) {
  console.error(err);
  denied = /permission.?denied/i.test(`${err && err.code} ${err && err.message}`);
  const text = denied
    ? "Die Datenbank lehnt den Zugriff ab. Bitte in Firebase unter „Realtime Database → Regeln“ den Text aus database.rules.json einfügen und veröffentlichen."
    : "Bitte Internet prüfen und die Seite neu laden.";
  if (state) toast(denied ? "Die Datenbank lehnt den Zugriff ab." : "Das hat nicht geklappt – bitte nochmal versuchen.");
  else showProblem("Keine Verbindung zum Spiel", text);
}
const pairId = () => (online ? pairOf(state, myId) : null);
const pairLeads = (s) => pairSeats(s, myId, pairOf(s, myId)) === 2;
const pairText = (s) => {
  const [a, b] = [myId, pairOf(s, myId)].map((id) => s.players[id]);
  return pairLeads(s) ? `${a.name} ist Chef von Team ${TEAM[a.team]}, ${b.name} von Team ${TEAM[b.team]}.` : `${a.name} spielt für ${TEAM[a.team]}, ${b.name} für ${TEAM[b.team]}.`;
};
// Zu zweit spielt das Gerät immer für die Person, deren Team am Zug ist.
const activeId = () => { const two = pairId(); return two && state.players[two].team === state.turn ? two : myId; };
const activeName = () => (pairId() ? state.players[activeId()].name : me.name);
const isChief = () => Boolean(online ? state && (pairId() ? pairLeads(state) : state.chiefs[myTeam()] === myId) : me.chief);

// Platz wechseln. Erst die Antwort der Datenbank zählt, damit nie zwei Chefs die Karten sehen.
async function takeSeat(team, role) {
  const slow = setTimeout(() => toast("Keine Verbindung – ich versuche es weiter."), 4000);
  try {
    const s = await backend.transact(room, (cur) => applySeat(cur, myId, team, role), false);
    if (role === "chief" && s && (s.chiefs || {})[team] !== myId) {
      const c = chiefOf(s, team);
      toast(`${c ? c.name : "Jemand"} ist schon Chef von Team ${TEAM[team]}.`);
    }
  } catch (err) { dbError(err); }
  clearTimeout(slow);
}
function act(fn, local) { if (backend && room) backend.transact(room, fn, local).then(() => rooms && rooms.touch(room)).catch(dbError); }
function actNew(fn) { fn.creates = true; backend.transact(room, fn, false).catch(dbError); }
// Im Einzelgerät-Modus spielt man immer für das Team am Zug.
const myTeam = () => (online ? state && state.players[myId] && state.players[activeId()].team : state && state.turn);

/* ---------- Darstellung ---------- */
// Lange Wörter an einer Silbenfuge nahe der Mitte umbrechen, damit sie auf dem iPhone groß genug bleiben.
const SPLITS = ("Schnee-wittchen Gummi-bärchen Eich-hörnchen Heilig-abend Mittel-alter Lichter-kette Wasch-maschine Meer-jungfrau Haus-aufgabe Haus-meister Dino-saurier See-pferdchen Beton-mischer Rot-käppchen "
  + "Brat-apfel Fest-essen Eis-zapfen Eis-becher Leb-kuchen Sil-vester Bügel-eisen Schub-lade Knob-lauch Feier-abend Biblio-thek Eis-hockey Volley-ball Geburts-tag "
  + "Bade-mantel Raum-anzug Mikro-skop Zeit-reise Orches-ter Statis-tik Barce-lona Finster-nis Konti-nent").split(" ");
function splitWord(w) {
  const known = SPLITS.find((x) => x.replace("-", "") === w);
  if (known && (size || w.length > 9)) return known.replace("-", "-\n");
  if (w.length < (size ? 9 : 10) || /[\s-]/.test(w)) return w;
  let best = 0, score = -Infinity;
  for (const m of w.matchAll(/[^aeiouyäöü]+(?=[aeiouyäöü])/gi)) {
    if (!m.index) continue;
    const onset = m[0].match(/(sch[lmnrw]?|str?|sp[rl]?|ch|ck|ph|kn|qu|[bfgkp][lr]|[dt]r|.)$/i)[0];
    const at = m.index + m[0].length - onset.length;
    const v = m[0].length * 1.5 - Math.abs(at - w.length / 2);
    if (at > 2 && w.length - at > 2 && v >= score) { score = v; best = at; }
  }
  return best ? w.slice(0, best) + "-\n" + w.slice(best) : w;
}

// Ungefähre Breite in Buchstaben: m und w sind breit, i und l schmal.
const widthOf = (x) => [...x].reduce((n, c) => n + (/[mw]/i.test(c) ? 1.5 : /[ijl]/i.test(c) ? 0.6 : /[A-ZÄÖÜ]/.test(c) ? 1.2 : 1), 0);
// Eine Karte, auch fürs Tutorial. see: die Lösung ist sichtbar, obwohl die Karte noch zu ist.
function makeCard(w, kind, { open, see, fresh, selected, over }) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "card";
  if (open || see) b.classList.add("k-" + kind);
  if (open) { b.classList.add("revealed"); if (fresh) b.classList.add("fresh"); }
  if (open || see) b.insertAdjacentHTML("beforeend", '<i class="ico"></i>');
  if (selected && !open) b.classList.add("selected");
  const t = document.createElement("span"); t.textContent = splitWord(w); b.prepend(t);
  b.classList.toggle("two", /\s/.test(t.textContent));
  b.style.setProperty("--len", Math.max(5, ...t.textContent.replace(/-/g, "- ").split(/\s+/).map(widthOf)));
  const name = TEAM[kind] || SEASON[kind];
  b.setAttribute("aria-label", w + (open || see ? `, ${name}` : "") + (open ? " (aufgedeckt)" : over ? " (erst am Ende aufgedeckt)" : ""));
  return b;
}
function revealCard(i) {
  const team = myTeam(), id = activeId(), name = activeName();
  selected = -1;
  // Endet damit die Runde, erst die Datenbank abwarten: sonst lägen bei einem verworfenen Zug kurz alle Karten offen.
  const reveal = (cur) => applyReveal(cur, i, team, name, id);
  act(reveal, !reveal(state).winner);
}
let shown = { id: null, open: [] };
let screen = "lobby";
function show(name) {
  if (screen === name) return;
  screen = name;
  for (const id of ["lobby", "wait", "game"]) $(id).hidden = id !== name;
  const at = name === "wait" ? "wait" : "game"; // diese Kästen gibt es nur einmal, sie ziehen mit um
  $(at + "Round").append($("roundBox")); $(at + "Score").append($("scoreBox")); $(at + "Timer").append($("timerBox")); $(at + "React").append($("reactBox")); $(at + "Pair").append($("pairBox"));
  scrollTo(0, 0);
}
function render() {
  if (!state) return;
  renderScore(); renderTimer(); renderPair();
  if (online && waiting(state)) { document.body.classList.remove("dark"); show("wait"); renderWait(); mates.render(backend, -1); return; }
  show("game");
  const s = state, chief = isChief(), team = myTeam(), two = pairId();
  // Rundenende: alle sehen die restlichen Karten wie sonst nur der Chef. Reine Anzeige, s.revealed bleibt unverändert.
  const over = Boolean(s.winner), seeAll = chief || over;
  document.body.classList.toggle("dark", over && s.key.some((k, i) => k === "coal" && s.revealed[i]));
  $("board").classList.toggle("chief", seeAll);
  $("board").classList.toggle("over", over);
  $("redLeft").textContent = left(s, "red");
  $("greenLeft").textContent = left(s, "green");

  // Status
  const st = $("status");
  st.className = "status " + (s.winner ? "win" : s.turn);
  if (s.winner) {
    $("turnText").textContent = `Team ${TEAM[s.winner]} gewinnt!${XMAS}`;
    $("clueText").textContent = online ? "Unten geht es weiter: neues Spiel oder zurück in den Warteraum." : "Unten „Neues Spiel starten“ für die nächste Runde.";
    $("clueText").append(make("div", "legend", "✓ = im Spiel aufgedeckt"));
  } else {
    $("turnText").textContent = `Team ${TEAM[s.turn]} ist am Zug`;
    const c = $("clueText"); c.textContent = "";
    if (s.clue) {
      c.append("Hinweis: ");
      const b = document.createElement("b"); b.textContent = `${s.clue.word} ${s.clue.num === 99 ? "∞" : s.clue.num}`; c.append(b);
      if (s.guessesLeft < 50) c.append(` · noch ${s.guessesLeft} Versuch${s.guessesLeft === 1 ? "" : "e"}`);
    } else if (!online) c.textContent = `Warten auf den Hinweis vom Chef des Teams ${TEAM[s.turn]} …`;
    else if (hasChief(s, s.turn)) c.textContent = `Warten auf den Hinweis von ${chiefOf(s, s.turn).name} …`;
    else c.textContent = chiefText(s, s.turn);
    if (online && s.clue ? !spiesOf(s, s.turn).length : online && !hasChief(s, s.turn) && !spiesOf(s, s.turn).length) {
      const p = document.createElement("div"); p.className = "small";
      p.textContent = `Im Team ${TEAM[s.turn]} ist gerade kein Spion da. Unter „Deine Rolle“ kann jemand wechseln.`; c.append(p);
    }
  }

  // Zu zweit: groß anzeigen, wer das Gerät jetzt hat
  const turnFor = two && !s.winner && !(chief && s.clue) ? `${s.clue || chief ? "Jetzt" : "Gleich"} ist ${activeName()} dran` : "";
  $("pairTurn").hidden = !turnFor;
  if ($("pairTurn").textContent !== turnFor) {
    $("pairTurn").textContent = turnFor;
    $("pairTurn").classList.remove("new"); void $("pairTurn").offsetWidth; $("pairTurn").classList.add("new");
  }

  // Brett (nur gerade aufgedeckte Karten drehen sich)
  const fresh = (i) => shown.id === s.id && !shown.open[i];
  const canGuess = !s.winner && !chief && s.clue && s.turn === team;
  $("board").innerHTML = "";
  s.words.forEach((w, i) => {
    const open = s.revealed[i];
    const b = makeCard(w, s.key[i], { open, see: seeAll, fresh: fresh(i), selected: i === selected && !over, over });
    b.addEventListener("click", () => {
      if (open || over) return;
      if (!canGuess) { toast(chief ? "Als Chef gibst du nur Hinweise." : s.clue ? "Gerade ist das andere Team dran." : "Erst kommt der Hinweis vom Chef."); return; }
      if (selected !== i) { selected = i; render(); if (!mates.together()) toast("Nochmal tippen zum Aufdecken"); return; }
      revealCard(i);
    });
    $("board").append(b);
  });
  shown = { id: s.id, open: s.revealed };
  mates.render(backend, selected);

  // Aktionen
  $("clueForm").hidden = !(chief && !s.winner && !s.clue && s.turn === team);
  if ($("clueForm").hidden) clueError("");
  const asking = renderDecide(canGuess);
  $("endTurnBtn").hidden = !canGuess || asking;
  $("endTurnBtn").classList.toggle("primary", Boolean(canGuess && s.clue.hits)); // nach einem Treffer bleibt er auffällig
  tutorial.notice(!$("clueForm").hidden || canGuess ? "Im Spiel bist du gerade dran." : s.winner ? "" : "Im Raum läuft gerade eine Runde.");
  $("takeChiefBtn").hidden = !(online && !s.winner && !chief && !hasChief(s, team) && (!two || pairMayLead(s, myId, two)));
  $("takeChiefBtn").textContent = two ? "Beide Chefs übernehmen" : "Chef übernehmen";
  $("takeChiefText").hidden = $("takeChiefBtn").hidden || s.turn === team && !s.clue; // sonst steht es schon oben
  $("takeChiefText").textContent = chiefText(s, team);

  // Rolle
  document.querySelectorAll("#teamSeg button").forEach((b) => b.classList.toggle("on", b.dataset.team === team));
  document.querySelectorAll("#roleSeg button").forEach((b) => b.classList.toggle("on", (b.dataset.role === "chief") === chief));
  const taken = online && !chief && hasChief(s, team);
  const cb = document.querySelector("#roleSeg [data-role=chief]");
  cb.textContent = taken ? `Chef ist ${chiefOf(s, team).name}` : "Chef (gibt Hinweise)";
  cb.setAttribute("aria-disabled", taken);
  $("roleSeg").hidden = Boolean(two); $("roleTitle").textContent = two ? "Eure Rollen" : "Deine Rolle";
  $("teamSeg").hidden = !online || Boolean(two);
  $("toWaitBtn").hidden = document.querySelector("#game .invite-btn").hidden = !online;

  // Spieler
  $("players").replaceChildren(...Object.entries(s.players).filter(([, p]) => here(p)).map(([id, p]) => {
    const li = document.createElement("li");
    const d = document.createElement("span"); d.className = "dot " + (p.team || "none");
    const n = document.createElement("span"); n.textContent = p.name;
    li.append(d, n);
    if (s.chiefs[p.team] === id) { const e = document.createElement("em"); e.textContent = "Chef"; li.append(e); }
    return li;
  }));

  // Titel der Runde. An einem gemeinsamen Gerät weiß das Spiel nicht, wer getippt hat.
  const titles = online ? titlesOf(s) : [];
  $("gameTitles").hidden = !titles.length;
  $("titleList").replaceChildren(...titles.map((t) => {
    const li = make("li"), svg = { coal: SEASON.coalFile, neutral: SEASON.neutralFile }[t.icon], icon = make("i", "", svg ? "" : t.icon);
    if (svg) icon.style.backgroundImage = `url(img/${svg}.svg)`;
    icon.setAttribute("aria-hidden", "true");
    const p = make("div"); p.append(make("b", "", t.title), make("strong", "", t.names), make("span", "", t.text));
    li.append(icon, p); return li;
  }));

  // Verlauf (neueste oben)
  const log = $("log"); log.innerHTML = "";
  s.log.slice().reverse().slice(0, 40).forEach((l) => {
    const li = document.createElement("li"); li.className = "t-" + l.team; li.textContent = l.text; log.append(li);
  });
}

/* ---------- Nach einem Treffer: weiterraten oder Zug beenden? ----------
   Die Leiste erscheint nach jedem Treffer bei allen Spionen des Teams, bis man weiterrät oder eine Karte antippt. */
let decided = "", decideFor = "", decideAt = 0; // decided: Treffer, bei dem dieses Gerät „weiter“ gewählt hat
const decideKey = (s) => `${s.id}|${s.clue.at || clueKey(s)}|${s.clue.hits}`;
const deciding = (s) => Boolean(!waiting(s) && !s.winner && s.clue && s.clue.hits && s.turn === myTeam() && !isChief() && decided !== decideKey(s));
function renderDecide(canGuess) {
  const s = state, on = Boolean(canGuess && selected < 0 && deciding(s)), bar = $("decideBar");
  bar.hidden = !on;
  if (!on || decideFor === decideKey(s)) return on;
  decideFor = decideKey(s); decideAt = Date.now();
  const { hits, num } = s.clue, free = num === 0 || num === 99, done = !free && hits >= num;
  $("decideHit").textContent = (s.log.slice().reverse().find((l) => l.text.endsWith("Treffer!")) || { text: "Treffer!" }).text;
  $("decideText").textContent = free ? "Ihr dürft beliebig oft weiterraten oder jetzt aufhören."
    : done ? `${hits} von ${num} geschafft! Ihr könnt aufhören oder noch einen Zusatzversuch wagen.`
    : `${hits} von ${num} geschafft. Weiterraten oder lieber aufhören?`;
  $("decideGo").textContent = done ? "Noch 1 Versuch" : "Weiterraten";
  $("decideGo").classList.toggle("primary", !done); $("decideEnd").classList.toggle("primary", done);
  $("toast").classList.remove("show"); // „Nochmal tippen“ läge sonst noch auf den Knöpfen
  bar.classList.remove("new"); void bar.offsetWidth; bar.classList.add("new");
  return on;
}
const tooFast = () => Date.now() - decideAt < 600; // die Leiste kann unter dem tippenden Finger auftauchen
$("decideGo").addEventListener("click", () => { if (tooFast()) return; decided = decideKey(state); render(); toast("Tippe die nächste Karte an."); });
$("decideEnd").addEventListener("click", () => { if (!tooFast()) endTurn(); });

/* ---------- Punktestand und Timer anzeigen ---------- */
function renderScore() {
  const s = state, rows = Object.entries(s.scores).map(([id, x]) => ({ id, name: (s.players[id] || x).name || x.name, points: x.points, won: Boolean(s.winner) && x.last === s.id }));
  for (const [id, p] of Object.entries(s.players)) if (here(p) && !s.scores[id]) rows.push({ id, name: p.name, points: 0 });
  rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "de"));
  const best = rows.length ? rows[0].points : 0;
  $("waitScore").hidden = !s.rounds; $("gameScore").hidden = !online;
  $("scoreHint").textContent = s.rounds ? `Nach ${s.rounds} Runde${s.rounds === 1 ? "" : "n"}. Jeder im Siegerteam bekommt 1 Punkt.` : "Noch keine Runde beendet. Jeder im Siegerteam bekommt 1 Punkt.";
  $("scoreReset").hidden = !s.rounds;
  $("scoreList").replaceChildren(...rows.map((x) => {
    const li = make("li", best && x.points === best ? "best" : ""), who = make("span", "score-name", x.name);
    if (tagOf(x.id)) who.append(make("em", "", tagOf(x.id)));
    li.append(make("i", "", `${rows.findIndex((y) => y.points === x.points) + 1}.`), who);
    if (x.won) li.append(make("em", "plus", "+1"));
    li.append(make("b", "", `${x.points} ${x.points === 1 ? "Punkt" : "Punkte"}`));
    return li;
  }));
}
$("scoreReset").addEventListener("click", async () => {
  if (await confirmBox("Den Punktestand für alle im Raum auf null setzen?")) act((cur) => (cur ? { ...cur, scores: null, rounds: null } : cur));
});

$("timerSeg").append(...TIMES.map((sec) => { const b = make("button", "", timeText(sec)); b.type = "button"; b.dataset.sec = sec; return b; }));
const setTimer = (sec) => { $("timerForm").hidden = true; act((cur) => applyTimer(cur, sec, me.name)); renderTimer(); };
{ const b = make("button", "own", "Eigene Zeit"); b.type = "button"; b.id = "timerOwn"; $("timerSeg").append(b); }
$("timerSeg").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b || !state) return;
  if (b.id !== "timerOwn") { setTimer(Number(b.dataset.sec)); return; }
  const form = $("timerForm"); form.hidden = !form.hidden;
  if (!form.hidden) { const sec = state.timer || 90; $("timerMin").value = Math.floor(sec / 60); $("timerSec").value = sec % 60; $("timerMin").select(); }
  renderTimer();
});
$("timerForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const [min, sec] = ["timerMin", "timerSec"].map((id) => $(id).value.trim() || "0");
  const all = Number(min) * 60 + Number(sec);
  if (!/^\d+$/.test(min + sec) || all < MIN_TIME || all > MAX_TIME) { toast(`Bitte eine Zeit zwischen ${timeText(MIN_TIME)} und ${timeText(MAX_TIME)} eingeben.`); return; }
  document.activeElement.blur(); // Tastatur weg
  setTimer(all);
});
function renderTimer() {
  const sec = state.timer || 0;
  const own = !TIMES.includes(sec);
  document.querySelectorAll("#timerSeg button").forEach((b) => {
    const on = b.id === "timerOwn" ? own : Number(b.dataset.sec) === sec;
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
  });
  $("timerOwn").textContent = own ? `Eigene Zeit: ${timeText(sec)}` : "Eigene Zeit";
  $("timerOwn").setAttribute("aria-expanded", !$("timerForm").hidden);
  $("timerHint").textContent = sec
    ? `Je ${timeText(sec)} für den Hinweis und fürs Raten. Ist die Ratezeit um, ist das andere Team dran. Der Chef darf überziehen.`
    : "Ohne Timer spielt ihr ganz in Ruhe.";
  tick();
}
let ringFor = null; // läutet nur, wenn dieses Gerät die Zeit auch hat ablaufen sehen
let endAt = 0, endFor = null;
function tick() {
  const s = state, on = timed(s);
  $("timer").hidden = !on;
  if (!on) { ringFor = null; return; }
  const ms = Math.min(timeLeft(s), s.timer * 1000), rest = Math.max(0, Math.ceil(ms / 1000)), over = ms <= 0, soon = !over && rest <= Math.min(15, s.timer / 4);
  // Hat ein anderes Gerät den Zug schon beendet, steht es im Verlauf.
  if (ringFor && (ringFor === s.since ? over : (s.log.at(-1) || { text: "" }).text.startsWith(TIME_UP))) { ringFor = null; sounds.ring(); }
  if (!over) ringFor = s.since;
  const put = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
  put("timerText", over ? (s.clue ? TIME_UP : `${TIME_UP} Der Hinweis darf trotzdem noch kommen.`) : soon ? "Gleich ist die Zeit um" : s.clue ? "Zeit zum Raten" : "Zeit für den Hinweis");
  put("timerNum", clock(rest));
  $("timerBar").style.width = `${Math.max(0, ms / (s.timer * 10))}%`;
  $("timer").classList.toggle("soon", soon); $("timer").classList.toggle("over", over);
  // Das ratende Handy kann gesperrt sein, deshalb darf jedes Gerät den Zug beenden. Zeitversetzt, damit nicht alle zugleich schreiben.
  if (!over || !s.clue) return;
  if (endFor !== s.since) { endFor = s.since; endAt = Date.now() + (!online || myTeam() === s.turn ? 0 : 800) + Math.random() * 400; }
  if (Date.now() < endAt) return;
  endAt = Date.now() + 5000; // falls es nicht durchkommt, später nochmal
  const { since } = s;
  backend.transact(room, (cur) => applyTimeUp(cur, since), false).catch(console.error);
}
setInterval(tick, 250);

const chiefText = (s, team) => (chiefOf(s, team)
  ? `${chiefOf(s, team).name}, Chef von Team ${TEAM[team]}, ist gerade nicht da.`
  : `Team ${TEAM[team]} hat gerade keinen Chef.`);

/* ---------- Warteraum ---------- */
function make(tag, cls, text) {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e;
}
const picked = (s) => (typeof s.pick === "string" ? ALL_TOPICS.filter((id) => s.pick.split(",").includes(id)) : topicsOf(s));

function missing(s) {
  const list = [];
  for (const t of ["red", "green"]) {
    if (!hasChief(s, t)) list.push(`ein Chef bei Team ${TEAM[t]}`);
    if (!spiesOf(s, t).length) list.push(`ein Spion bei Team ${TEAM[t]}`);
  }
  return list;
}
function renderWait() {
  const s = state, team = myTeam(), chief = isChief(), two = pairId(), free = teamless(s), lack = missing(s);
  $("waitTitle").textContent = "Warteraum";
  $("waitLead").textContent = two ? pairText(s) : !team ? `Hallo ${me.name}! Such dir ein Team aus.`
    : chief ? `Du bist Chef von Team ${TEAM[team]} und gibst die Hinweise.` : `Du bist Spion im Team ${TEAM[team]} und rätst mit.`;

  for (const t of ["red", "green"]) {
    const box = $(t === "red" ? "waitRed" : "waitGreen"), holder = chiefOf(s, t), mine = Boolean(two) || team === t;
    const person = (p, id) => { const e = make("span", "who", p.name); if (tagOf(id)) e.append(make("em", "", tagOf(id))); return e; };
    const button = (role, text) => { const b = make("button", "btn", text); b.type = "button"; b.dataset.seat = role; b.dataset.side = t; return b; };
    const seat = make("div", "seat" + (hasChief(s, t) ? " filled" : ""));
    seat.append(make("b", "seat-title", "Chef"));
    if (hasChief(s, t)) seat.append(person(holder, s.chiefs[t]));
    else seat.append(make("span", "who empty", holder ? `${holder.name} ist gerade weg` : "noch frei"), ...(two ? [] : [button("chief", "Chef werden")]));
    const spies = Object.entries(s.players).filter(([id, p]) => here(p) && p.team === t && s.chiefs[t] !== id);
    const list = make("div", "seat" + (spies.length ? " filled" : ""));
    list.append(make("b", "seat-title", "Spione"), ...(spies.length ? spies.map(([id, p]) => person(p, id)) : [make("span", "who empty", "noch niemand")]));
    if (!two && (!mine || chief)) list.append(button("agent", "Spion werden"));
    const n = spies.length + hasChief(s, t);
    const h = make("h2", "", TEAM[t]); h.append(make("small", "", `${n} dabei`));
    box.classList.toggle("mine", mine);
    box.replaceChildren(h, seat, list);
  }
  $("waitFree").hidden = !free.length;
  $("waitFree").textContent = `Noch ohne Team: ${free.map((p) => p.name).join(", ")}`;
  $("startHint").textContent = lack.length ? `Es fehlt noch ${lack.join(", ")}.` : "Alles bereit! Einer tippt, dann geht es für alle los.";
  $("startBtn").classList.toggle("primary", !lack.length);
  $("waitTut").textContent = chief ? "Zum ersten Mal Chef? Kurz üben" : "Neu hier? Kurz üben";
  tutorial.notice("");
  $("topicSum").textContent = topics.length === TOPICS.length ? "alle Themen" : topics.length === 1 ? "1 Thema" : `${topics.length} Themen`;
}
$("waitTeams").addEventListener("click", (e) => {
  const b = e.target.closest("[data-seat]"); if (b) takeSeat(b.dataset.side, b.dataset.seat);
});

/* ---------- Tutorial ---------- */
const tutorial = createTutorial({ $, makeCard, screens: ["lobby", "wait", "game"] });
$("lobbyTut").addEventListener("click", () => tutorial.show());
$("waitTut").addEventListener("click", () => tutorial.show(!myTeam() ? null : isChief() ? "chief" : "agent"));
$("helpTut").addEventListener("click", () => { $("helpDlg").close(); tutorial.show(); });

/* ---------- Vormerken und Team-Chat (team.js) ---------- */
function teamView() {
  const s = state, team = s && online && !waiting(s) && s.players[myId] && myTeam();
  if (!team) return null;
  const guessing = s.clue && s.turn === team && !s.winner, chief = isChief();
  return {
    room, team, teamName: TEAM[team], id: activeId(), name: activeName(), round: s.id, words: s.words, revealed: s.revealed,
    turn: guessing ? `${s.id}|${s.clue.at || clueKey(s)}` : "", canGuess: Boolean(guessing && !chief), chief, shared: Boolean(pairId()),
    chiefName: hasChief(s, team) ? chiefOf(s, team).name : "",
    spies: Object.entries(s.players).filter(([id, p]) => here(p) && p.team === team && s.chiefs[team] !== id).map(([id, p]) => ({ id, name: p.name, shared: Boolean(mateOf(s, id)) }))
  };
}
const mates = createTeam({ $, make, view: teamView, toast: (m) => toast(m), onReveal: revealCard, onMarked() { selected = -1; render(); } });

/* ---------- Zwei Personen an diesem Gerät ---------- */
const NO_MIX = "Beide Spione oder beide Chefs, nur gemischt geht nicht.";
const tagOf = (id) => (pairId() ? (id === myId || id === pairId() ? "Hier" : "") : id === myId ? "Du" : "");
let pairOpen = false;
function renderPair() {
  const two = pairId(), s = state, blocked = online && !two && !mayAdd(s, myId);
  if (two || blocked) pairOpen = false;
  $("pairBox").hidden = !online;
  $("pairOn").hidden = !two; $("pairForm").hidden = !pairOpen;
  $("pairOpen").hidden = Boolean(two) || blocked || pairOpen;
  $("pairHint").hidden = !two && !blocked && !pairOpen;
  const lead = two && pairLeads(s), free = two && pairMayLead(s, myId, two);
  $("pairHint").textContent = blocked ? "Eine zweite Person an diesem Gerät geht gerade nicht: Du siehst als Chef die Lösung, und der andere Chef-Platz ist besetzt."
    : lead ? `Ihr gebt beide die Hinweise und seht dieselbe Lösung. ${NO_MIX}`
    : two ? `Das Gerät wechselt von selbst zu der Person, deren Team dran ist. ${NO_MIX}${free ? "" : " Für zwei Chefs müssen beide Chef-Plätze frei sein."}`
    : `Ihr spielt in verschiedenen Teams. ${NO_MIX} Punkte und Titel zählen für jeden einzeln.`;
  if (!two) return;
  $("pairList").replaceChildren(...[myId, two].map((id) => {
    const li = make("li"), dot = make("span", `dot ${s.players[id].team}`);
    li.append(dot, make("b", "", s.players[id].name), make("span", "", `${lead ? "Chef" : "Spion"} · ${TEAM[s.players[id].team]}`)); return li;
  }));
  $("pairRole").hidden = !lead && !free;
  $("pairRole").textContent = lead ? "Beide Spione werden" : "Beide Chefs werden";
  $("pairOut").textContent = `${s.players[two].name} abmelden`;
}
$("pairOpen").addEventListener("click", () => { pairOpen = true; renderPair(); $("pairName").focus(); });
$("pairCancel").addEventListener("click", () => { pairOpen = false; renderPair(); });
$("pairForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = $("pairName").value.trim().slice(0, 20);
  if (!name || !state || pairId()) return;
  if (name.toLowerCase() === me.name.toLowerCase()) { toast(SAME_NAME); return; }
  if (isChief()) {
    const there = other(myTeam()), taken = hasChief(state, there);
    if (taken && waiting(state) && !(await confirmBox(`${NO_MIX} Team ${TEAM[there]} hat schon einen Chef, deshalb gibst du deinen Platz ab und ihr seid beide Spione. ${name} dazuholen?`))) return;
    if (!taken && !(await confirmBox(`${NO_MIX} ${name} wird Chef von Team ${TEAM[there]} und sieht wie du die Lösung. ${name} dazuholen?`))) return;
  }
  document.activeElement.blur();
  const add = secondOf(name);
  try {
    await backend.presence(room, add.id, true);
    const s = await backend.transact(room, (cur) => applyAddSecond(cur, myId, add), false);
    if (pairOf(s, myId) === add.id) { $("pairName").value = ""; rememberTwo(true, name); toast(pairText(s)); if (rooms) rooms.touch(room); }
    else { await backend.presence(room, add.id, false); toast("Das geht gerade nicht."); }
  } catch (err) { dbError(err); }
});
async function pairRole(role) {
  if (!pairId()) return;
  const ask = role === "chief" ? "Als Chefs seht ihr beide, welche Karte wem gehört. Beide Chefs werden?" : "Ihr seid beide Chefs. Danach brauchen beide Teams einen neuen. Beide Spione werden?";
  if (!waiting(state) && !(await confirmBox(ask))) return;
  try {
    const s = await backend.transact(room, (cur) => applyPairRole(cur, myId, role), false);
    if (role === "chief" && pairOf(s, myId) && !pairLeads(s)) toast("Ein Chef-Platz ist inzwischen besetzt.");
  } catch (err) { dbError(err); }
}
$("pairRole").addEventListener("click", () => pairRole(pairLeads(state) ? "agent" : "chief"));
$("pairSwap").addEventListener("click", () => { selected = -1; act((cur) => applySwap(cur, myId), false); });
$("pairOut").addEventListener("click", async () => {
  const two = pairId(); if (!two) return;
  if (!(await confirmBox(`${state.players[two].name} vom Gerät abmelden? Die Punkte bleiben im Raum stehen.`))) return;
  try {
    await backend.transact(room, (cur) => (pairOf(cur, myId) === two ? applyLeave(cur, two) : cur), false);
    await backend.presence(room, two, false);
    rememberTwo(false);
  } catch (err) { dbError(err); }
});

/* ---------- Eingaben ---------- */
// Steht direkt am Feld: Eine Meldung am unteren Rand läge auf dem Handy hinter der Tastatur.
function clueError(msg) {
  $("clueError").textContent = msg; $("clueError").hidden = !msg;
  if (msg) { $("clueWord").setAttribute("aria-invalid", "true"); $("clueWord").focus(); } else $("clueWord").removeAttribute("aria-invalid");
}
$("clueWord").addEventListener("input", () => clueError(""));
$("clueForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const words = clueWords($("clueWord").value), word = words[0];
  const num = Number($("clueNum").value);
  if (!word) return;
  if (words.length > 1) { clueError(MANY_WORDS); return; }
  if (state && state.words.some((w, i) => !state.revealed[i] && w.toLowerCase() === word.toLowerCase())) { clueError("Das Wort liegt auf dem Brett – nicht erlaubt!"); return; }
  $("clueWord").value = ""; clueError("");
  const team = myTeam(), name = activeName(), id = activeId();
  act((cur) => applyClue(cur, team, word, num, name, id));
});
function endTurn() { const team = myTeam(), name = activeName(); act((cur) => applyEndTurn(cur, team, name)); }
$("endTurnBtn").addEventListener("click", endTurn);

const LEAVE_CHIEF = "Du bist gerade Chef und kennst die Karten. Danach braucht dein Team einen neuen Chef. Trotzdem wechseln?";
$("teamSeg").addEventListener("click", async (e) => {
  const t = e.target.closest("button"); if (!t || t.dataset.team === myTeam()) return;
  if (isChief() && !(await confirmBox(LEAVE_CHIEF))) return;
  takeSeat(t.dataset.team, "agent");
});
async function becomeChief() {
  const team = myTeam();
  if (pairId()) { pairRole("chief"); return; }
  if (online && hasChief(state, team)) { toast(`${chiefOf(state, team).name} ist schon Chef. Pro Team gibt es nur einen.`); return; }
  if (!(await confirmBox("Als Chef siehst du, welche Karte wem gehört. Chef werden?"))) return;
  if (online) takeSeat(team, "chief"); else { me.chief = true; selected = -1; render(); }
}
$("takeChiefBtn").addEventListener("click", becomeChief);
$("roleSeg").addEventListener("click", async (e) => {
  const t = e.target.closest("button"); if (!t || (t.dataset.role === "chief") === isChief()) return;
  if (t.dataset.role === "chief") { becomeChief(); return; }
  if (!online) { me.chief = false; render(); return; }
  if (await confirmBox(LEAVE_CHIEF)) takeSeat(myTeam(), "agent");
});

// Themenwahl: im Warteraum sehen und ändern alle dieselbe, im Spiel gilt sie erst mit „Neues Spiel starten“.
function renderTopics() {
  document.querySelectorAll("#topicSeg button").forEach((b) => {
    const on = topics.includes(b.dataset.topic);
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
  });
  $("topicCount").textContent = topics.length ? `${wordsOf(topics).length} von ${WORDS.length} Wörtern im Topf` : "Noch kein Thema gewählt";
  $("topicAllBtn").textContent = topics.length === TOPICS.length ? "Alle abwählen" : "Alle auswählen";
}
function pickTopics(change) {
  if (online && state && waiting(state)) act((cur) => (cur && waiting(cur) ? { ...cur, pick: change(picked(cur)).join(",") } : cur));
  else { topics = change(topics); renderTopics(); }
}
$("topicSeg").append(...TOPICS.map((t) => {
  const b = document.createElement("button"); b.type = "button"; b.dataset.topic = t.id; b.textContent = t.name; return b;
}));
$("topicSeg").addEventListener("click", (e) => {
  const t = e.target.closest("button"); if (!t) return;
  const id = t.dataset.topic;
  pickTopics((now) => ALL_TOPICS.filter((x) => (x === id ? !now.includes(x) : now.includes(x))));
});
$("topicAllBtn").addEventListener("click", () => { const all = topics.length === TOPICS.length ? [] : ALL_TOPICS; pickTopics(() => all); });
$("onlyCustom").addEventListener("change", () => { $("topicBox").hidden = $("onlyCustom").checked; });
$("topicBox").hidden = $("onlyCustom").checked;
renderTopics();

$("customWords").value = store.get("msl-custom", "");
async function startRound() {
  if (!state) return;
  const raw = $("customWords").value; store.set("msl-custom", raw);
  const custom = raw.split(/[,;\n]/).map((w) => w.trim()).filter(Boolean).slice(0, 200);
  const only = $("onlyCustom").checked;
  if (only && new Set(custom).size < 25) { toast(`Für „nur eigene Wörter“ braucht ihr mindestens 25 (gerade ${new Set(custom).size}).`); return; }
  if (!only && !topics.length) { toast("Bitte mindestens ein Themengebiet auswählen."); return; }
  const seen = state.id;
  if (online && waiting(state)) {
    const lack = missing(state), free = teamless(state);
    const ask = [lack.length && `Es fehlt noch ${lack.join(", ")}.`, free.length && `Noch ohne Team: ${free.map((p) => p.name).join(", ")}. Ich teile sie beim Start auf.`].filter(Boolean);
    if (ask.length && !(await confirmBox(ask.join(" ") + " Trotzdem starten?"))) return;
  } else if (!state.winner && state.revealed.some(Boolean) && !(await confirmBox("Laufendes Spiel abbrechen und neu mischen?"))) return;
  // Nur eigene Wörter: die Themenwahl des Raums bleibt für die nächste Runde stehen.
  const chosen = only && !topics.length ? topicsOf(state) : topics;
  actNew((cur) => applyStart(cur, seen, (before) => createGame(custom, only, chosen, before)));
}
$("newGameBtn").addEventListener("click", startRound);
$("startBtn").addEventListener("click", startRound);
$("toWaitBtn").addEventListener("click", async () => {
  const seen = state.id;
  if (!state.winner && !(await confirmBox("Laufendes Spiel abbrechen und mit allen zurück in den Warteraum?"))) return;
  act((cur) => (cur && cur.id === seen ? { ...cur, phase: "lobby", pick: null } : cur));
});
document.querySelectorAll(".leave-btn").forEach((b) => b.addEventListener("click", async () => {
  if (online && state && !waiting(state) && isChief() && !state.winner && !(await confirmBox(pairId() ? "Ihr seid beide Chefs. Wenn ihr geht, brauchen beide Teams einen neuen. Raum verlassen?" : "Du bist Chef. Wenn du gehst, braucht dein Team einen neuen. Raum verlassen?"))) return;
  leaving = true;
  goodbye(online && room ? backend.transact(room, (cur) => applyLeave(cur, myId), false).then(() => presence(false)) : null);
}));
document.querySelectorAll(".help-btn").forEach((b) => b.addEventListener("click", () => $("helpDlg").showModal()));

/* ---------- Dialog & Hinweis ---------- */
function confirmBox(text) {
  return new Promise((res) => {
    const d = $("confirmDlg"); $("confirmText").textContent = text; d.showModal();
    const done = (v) => { d.close(); $("confirmYes").onclick = $("confirmNo").onclick = null; res(v); };
    $("confirmYes").onclick = () => done(true); $("confirmNo").onclick = () => done(false);
  });
}
let toastTimer;
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}

/* ---------- Raumliste auf der Startseite (nur online) ---------- */
const rooms = online ? createRooms({ $, store, firebase, confirmBox, toast, join(name) {
  $("roomInput").value = name;
  if (!$("nameInput").value.trim()) { toast("Trag zuerst deinen Namen ein und tippe dann auf „Mitspielen“."); $("nameInput").focus(); return; }
  enter();
} }) : null;
try { const m = sessionStorage.getItem("msl-msg"); if (m) { sessionStorage.removeItem("msl-msg"); toast(m); } } catch {}

if (online && !invited && tab.get() && $("nameInput").value) { $("roomInput").value = tab.get(); enter(true); }
else if (rooms) rooms.open();
