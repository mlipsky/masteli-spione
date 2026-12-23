// Das ?v= hochzählen, wenn sich words.js ändert: sonst mischt der Browser kurz alte und neue Dateien.
import { TOPICS, WORDS, wordsOf } from "./words.js?v=2";
import { firebaseConfig } from "./firebase-config.js";
import { createSounds } from "./sounds.js";

/* ---------- kleine Helfer ---------- */
const $ = (id) => document.getElementById(id);
const other = (t) => (t === "red" ? "green" : "red");
const TEAM = { red: "Glühwein", green: "Tanne" };
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} }
};
const sounds = createSounds($("soundBtn"), store);
let myId = store.get("msl-id", null);
if (!myId) { myId = Math.random().toString(36).slice(2, 10); store.set("msl-id", myId); }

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
    clue: null, guessesLeft: 0, winner: null,
    log: [{ team: start, text: `Neues Spiel (${onlyCustom ? "nur eigene Wörter" : topicText(topics)}) – Team ${TEAM[start]} beginnt.` }]
  };
}
const left = (s, team) => s.key.filter((k, i) => k === team && !s.revealed[i]).length;
const norm = (s) => s && ({ ...s, revealed: s.revealed || Array(25).fill(false), log: s.log || [], players: s.players || {}, clue: s.clue || null, winner: s.winner || null });

function applyClue(s, team, word, num, name) {
  s = norm(s);
  if (!s || s.winner || s.turn !== team || s.clue) return s;
  s.clue = { word, num, team };
  s.guessesLeft = num === 0 || num === 99 ? 99 : num + 1;
  s.log = [...s.log, { team, text: `${name}: „${word}“ ${num === 99 ? "∞" : num}` }];
  return s;
}
function applyReveal(s, i, team, name) {
  s = norm(s);
  if (!s || s.winner || s.revealed[i] || s.turn !== team || !s.clue) return s;
  const k = s.key[i], w = s.words[i];
  s.revealed = s.revealed.slice(); s.revealed[i] = true;
  const switchTurn = () => { s.turn = other(team); s.clue = null; s.guessesLeft = 0; };
  if (k === "coal") {
    s.winner = other(team);
    s.log = [...s.log, { team, text: `${name} deckt „${w}“ auf – Kohle! Team ${TEAM[other(team)]} gewinnt.` }];
  } else if (k === team) {
    s.log = [...s.log, { team, text: `${name}: „${w}“ – Treffer!` }];
    if (left(s, team) === 0) s.winner = team;
    else if (--s.guessesLeft <= 0) switchTurn();
  } else {
    const what = k === "neutral" ? "Schneemann" : `Karte von Team ${TEAM[k]}`;
    s.log = [...s.log, { team, text: `${name}: „${w}“ – ${what}.` }];
    if (k !== "neutral" && left(s, k) === 0) s.winner = k; else switchTurn();
  }
  if (s.winner && !s.log.at(-1).text.includes("gewinnt")) s.log = [...s.log, { team: s.winner, text: `Team ${TEAM[s.winner]} gewinnt!` }];
  return s;
}
function applyEndTurn(s, team, name) {
  s = norm(s);
  if (!s || s.winner || s.turn !== team || !s.clue) return s;
  s.log = [...s.log, { team, text: `${name} beendet den Zug.` }];
  s.turn = other(team); s.clue = null; s.guessesLeft = 0;
  return s;
}

/* ---------- Speicher: Firebase (online) oder lokal (ein Gerät) ---------- */
const online = Boolean(firebaseConfig.apiKey && firebaseConfig.databaseURL);
let backend = null;

async function makeBackend() {
  if (!online) {
    let state = null, cb = null;
    return {
      subscribe(room, fn) { cb = fn; try { state = JSON.parse(store.get("msl-local-" + room, "null")); } catch {} fn(state); return () => {}; },
      async transact(room, fn) { state = fn(state); store.set("msl-local-" + room, JSON.stringify(state)); cb && cb(state); },
      async setPlayer() {}
    };
  }
  const v = "10.12.2";
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${v}/firebase-app.js`);
  const { getDatabase, ref, onValue, runTransaction, set, onDisconnect } = await import(`https://www.gstatic.com/firebasejs/${v}/firebase-database.js`);
  const db = getDatabase(initializeApp(firebaseConfig));
  return {
    subscribe(room, fn, fail) { return onValue(ref(db, `rooms/${room}`), (snap) => fn(snap.val()), fail); },
    async transact(room, fn) {
      await runTransaction(ref(db, `rooms/${room}`), (cur) => {
        if (cur === null && !fn.creates) return cur; // erst echten Stand abwarten
        const next = fn(cur);
        if (cur && next && cur.players) next.players = cur.players;
        return next;
      });
    },
    async setPlayer(room, id, data) {
      const r = ref(db, `rooms/${room}/players/${id}`);
      // Erst abmelden vormerken, dann anmelden: so bleibt nach einem Abriss kein Geist in der Liste.
      await Promise.all([onDisconnect(r).update({ online: false }), set(r, data)]);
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
$("sizeBtn").addEventListener("click", () => { setSize((size + 1) % SIZES.length); render(); toast(`Schriftgröße: ${SIZES[size]}`); });

/* ---------- UI-Zustand ---------- */
let room = null, state = null, me = { name: "", team: "red", role: "agent" }, selected = -1, lastLog = 0, topics = ALL_TOPICS;

$("modeNote").textContent = online
  ? "Online-Modus: Alle im selben Raum sehen dasselbe Spielfeld."
  : "Einzelgerät-Modus: alle spielen an einem Bildschirm (z. B. per Bildschirmfreigabe im Videocall). Für Online-Spiel Firebase eintragen.";
$("nameInput").value = store.get("msl-name", "");
$("roomInput").value = store.get("msl-room", "weihnachten");
me.team = store.get("msl-team", "red"); me.role = store.get("msl-role", "agent");

$("joinForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  me.name = $("nameInput").value.trim().slice(0, 20);
  room = $("roomInput").value.trim().toLowerCase().replace(/[^a-z0-9äöüß-]/g, "-").slice(0, 24) || "weihnachten";
  store.set("msl-name", me.name); store.set("msl-room", room);
  try { backend = backend || (await makeBackend()); }
  catch { toast("Verbindung fehlgeschlagen – bitte Seite neu laden."); return; }
  $("lobby").hidden = true; $("game").hidden = false; scrollTo(0, 0); $("roomLabel").textContent = "Raum " + room;
  savePlayer();
  setTimeout(() => { if (!state) showProblem("Noch keine Verbindung", "Bitte Internet prüfen. Klappt es bei niemandem, stimmt vermutlich die databaseURL in firebase-config.js nicht."); }, 8000);
  backend.subscribe(room, (s) => {
    if (!s || !s.words) { // Raum ist neu (evtl. nur Spielerliste vorhanden): erstes Spiel anlegen
      const create = (c) => (c && c.words ? c : { ...createGame(), players: (c && c.players) || {} });
      create.creates = true; act(create); return;
    }
    const prev = state, prevId = state && state.id, prevClue = clueKey(state);
    state = norm(s);
    sounds.update(prev, state);
    // Neuer Hinweis oder Zugwechsel: alte Markierung löschen, sonst deckt schon der erste Tipp auf.
    if (clueKey(state) !== prevClue) selected = -1;
    if (state.id !== prevId) { selected = -1; lastLog = state.log.length; topics = topicsOf(state); renderTopics(); }
    if (state.log.length > lastLog) { const l = state.log.at(-1); if (prevId) toast(l.text); lastLog = state.log.length; }
    render();
    // Nach einem Verbindungsabriss (z. B. iPhone gesperrt) wieder in der Spielerliste anmelden.
    const mine = state.players[myId];
    if (mine && mine.online === false) setTimeout(sendPlayer, 0);
  }, dbError);
});

const clueKey = (s) => (s && s.clue ? `${s.turn}|${s.clue.word}|${s.clue.num}` : "");
function showProblem(title, text) {
  $("status").className = "status"; $("turnText").textContent = title; $("clueText").textContent = text;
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
function sendPlayer() {
  if (!backend || denied) return;
  backend.setPlayer(room, myId, { name: me.name, team: me.team, role: me.role, online: true }).catch(dbError);
}

function savePlayer() {
  store.set("msl-team", me.team); store.set("msl-role", me.role);
  sendPlayer();
  render();
}
function act(fn) { if (backend && room) backend.transact(room, fn).catch(dbError); }
// Im Einzelgerät-Modus spielt man immer für das Team am Zug.
const myTeam = () => (online ? me.team : state ? state.turn : me.team);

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
let shown = { id: null, open: [] };
function render() {
  if (!state) return;
  const s = state, chief = me.role === "chief", team = myTeam();
  document.body.classList.toggle("chief", chief);
  $("board").classList.toggle("chief", chief);
  $("redLeft").textContent = left(s, "red");
  $("greenLeft").textContent = left(s, "green");

  // Status
  const st = $("status");
  st.className = "status " + (s.winner ? "win" : s.turn);
  if (s.winner) {
    $("turnText").textContent = `Team ${TEAM[s.winner]} gewinnt! Frohe Weihnachten!`;
    $("clueText").textContent = "Unten „Neues Spiel starten“ für die nächste Runde.";
  } else {
    $("turnText").textContent = `Team ${TEAM[s.turn]} ist am Zug`;
    const c = $("clueText"); c.textContent = "";
    if (s.clue) {
      c.append("Hinweis: ");
      const b = document.createElement("b"); b.textContent = `${s.clue.word} ${s.clue.num === 99 ? "∞" : s.clue.num}`; c.append(b);
      if (s.guessesLeft < 50) c.append(` · noch ${s.guessesLeft} Versuch${s.guessesLeft === 1 ? "" : "e"}`);
    } else c.textContent = `Warten auf den Hinweis vom Chef des Teams ${TEAM[s.turn]} …`;
  }

  // Brett (nur gerade aufgedeckte Karten drehen sich)
  const fresh = (i) => shown.id === s.id && !shown.open[i];
  const canGuess = !s.winner && !chief && s.clue && s.turn === team;
  $("board").innerHTML = "";
  s.words.forEach((w, i) => {
    const b = document.createElement("button");
    const open = s.revealed[i];
    b.type = "button"; b.className = "card";
    if (open || chief) b.classList.add("k-" + s.key[i]);
    if (open) { b.classList.add("revealed"); if (fresh(i)) b.classList.add("fresh"); }
    if (open || chief) b.insertAdjacentHTML("beforeend", '<i class="ico"></i>');
    if (i === selected && !open) b.classList.add("selected");
    const t = document.createElement("span"); t.textContent = splitWord(w); b.prepend(t);
    b.classList.toggle("two", /\s/.test(t.textContent));
    b.style.setProperty("--len", Math.max(5, ...t.textContent.replace(/-/g, "- ").split(/\s+/).map(widthOf)));
    const kind = TEAM[s.key[i]] || (s.key[i] === "coal" ? "Kohle" : "Schneemann");
    b.setAttribute("aria-label", w + (open || chief ? `, ${kind}` : "") + (open ? " (aufgedeckt)" : ""));
    b.addEventListener("click", () => {
      if (open) return;
      if (!canGuess) { toast(chief ? "Als Chef gibst du nur Hinweise." : s.clue ? "Gerade ist das andere Team dran." : "Erst kommt der Hinweis vom Chef."); return; }
      if (selected !== i) { selected = i; render(); toast("Nochmal tippen zum Aufdecken"); return; }
      selected = -1;
      act((cur) => applyReveal(cur, i, team, me.name));
    });
    $("board").append(b);
  });
  shown = { id: s.id, open: s.revealed };

  // Aktionen
  $("clueForm").hidden = !(chief && !s.winner && !s.clue && s.turn === team);
  $("endTurnBtn").hidden = !canGuess;

  // Rolle
  document.querySelectorAll("#teamSeg button").forEach((b) => b.classList.toggle("on", b.dataset.team === me.team));
  document.querySelectorAll("#roleSeg button").forEach((b) => b.classList.toggle("on", b.dataset.role === me.role));
  $("teamSeg").hidden = !online;

  // Spieler
  const ul = $("players"); ul.innerHTML = "";
  Object.values(s.players || {}).filter((p) => p.online !== false).forEach((p) => {
    const li = document.createElement("li");
    const d = document.createElement("span"); d.className = "dot " + (p.team || "none");
    const n = document.createElement("span"); n.textContent = p.name || "?";
    li.append(d, n);
    if (p.role === "chief") { const e = document.createElement("em"); e.textContent = "Chef"; li.append(e); }
    ul.append(li);
  });

  // Verlauf (neueste oben)
  const log = $("log"); log.innerHTML = "";
  s.log.slice().reverse().slice(0, 40).forEach((l) => {
    const li = document.createElement("li"); li.className = "t-" + l.team; li.textContent = l.text; log.append(li);
  });
}

/* ---------- Eingaben ---------- */
$("clueForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const word = $("clueWord").value.trim().split(/\s+/)[0].slice(0, 30);
  const num = Number($("clueNum").value);
  if (!word) return;
  if (state && state.words.some((w, i) => !state.revealed[i] && w.toLowerCase() === word.toLowerCase())) { toast("Das Wort liegt auf dem Brett – nicht erlaubt!"); return; }
  $("clueWord").value = "";
  act((cur) => applyClue(cur, myTeam(), word, num, me.name));
});
$("endTurnBtn").addEventListener("click", () => act((cur) => applyEndTurn(cur, myTeam(), me.name)));

$("teamSeg").addEventListener("click", (e) => { const t = e.target.closest("button"); if (t) { me.team = t.dataset.team; savePlayer(); } });
$("roleSeg").addEventListener("click", async (e) => {
  const t = e.target.closest("button"); if (!t) return;
  if (t.dataset.role === "chief" && me.role !== "chief" && !(await confirmBox("Als Chef siehst du, welche Karte wem gehört. Wechseln?"))) return;
  me.role = t.dataset.role; selected = -1; savePlayer();
});

// Themenwahl: gilt erst mit „Neues Spiel starten“, danach steht sie im Raum und alle sehen dieselbe.
function renderTopics() {
  document.querySelectorAll("#topicSeg button").forEach((b) => {
    const on = topics.includes(b.dataset.topic);
    b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
  });
  $("topicCount").textContent = topics.length ? `${wordsOf(topics).length} von ${WORDS.length} Wörtern im Topf` : "Noch kein Thema gewählt";
  $("topicAllBtn").textContent = topics.length === TOPICS.length ? "Alle abwählen" : "Alle auswählen";
}
$("topicSeg").append(...TOPICS.map((t) => {
  const b = document.createElement("button"); b.type = "button"; b.dataset.topic = t.id; b.textContent = t.name; return b;
}));
$("topicSeg").addEventListener("click", (e) => {
  const t = e.target.closest("button"); if (!t) return;
  const id = t.dataset.topic;
  topics = ALL_TOPICS.filter((x) => (x === id ? !topics.includes(x) : topics.includes(x)));
  renderTopics();
});
$("topicAllBtn").addEventListener("click", () => { topics = topics.length === TOPICS.length ? [] : ALL_TOPICS; renderTopics(); });
$("onlyCustom").addEventListener("change", () => { $("topicBox").hidden = $("onlyCustom").checked; });
$("topicBox").hidden = $("onlyCustom").checked;
renderTopics();

$("customWords").value = store.get("msl-custom", "");
$("newGameBtn").addEventListener("click", async () => {
  const raw = $("customWords").value; store.set("msl-custom", raw);
  const custom = raw.split(/[,;\n]/).map((w) => w.trim()).filter(Boolean).slice(0, 200);
  const only = $("onlyCustom").checked;
  if (only && new Set(custom).size < 25) { toast(`Für „nur eigene Wörter“ braucht ihr mindestens 25 (gerade ${new Set(custom).size}).`); return; }
  if (!only && !topics.length) { toast("Bitte mindestens ein Themengebiet auswählen."); return; }
  if (state && !state.winner && state.revealed.some(Boolean) && !(await confirmBox("Laufendes Spiel abbrechen und neu mischen?"))) return;
  // Nur eigene Wörter: die Themenwahl des Raums bleibt für die nächste Runde stehen.
  const chosen = only ? topicsOf(state) : topics;
  const create = (cur) => createGame(custom, only, chosen, cur); create.creates = true;
  act(create);
});
$("leaveBtn").addEventListener("click", () => location.reload());
$("helpBtn").addEventListener("click", () => $("helpDlg").showModal());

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
