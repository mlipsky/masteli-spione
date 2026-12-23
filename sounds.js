/* Spieltöne – werden im Browser erzeugt (Web Audio), es gibt keine Audiodateien.
   iPhone: Safari gibt Ton erst nach einem Tipp frei, deshalb wird bei jedem Tipp „entsperrt“. */

/* ---------- Klänge (at = Startzeit in Sekunden) ---------- */
function tone(ctx, out, { at, freq, to = freq, dur, vol, type = "sine" }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, at);
  if (to !== freq) o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out);
  o.start(at); o.stop(at + dur + 0.02);
}
function noise(ctx, out, { at, from, to, dur, vol, filter = "bandpass" }) {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = buf; f.type = filter; g.gain.value = vol;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + dur);
  src.connect(f).connect(g).connect(out);
  src.start(at);
}
const bell = (ctx, out, at, freq, dur, vol) =>
  [[1, 1], [2, 0.35], [3.01, 0.15]].forEach(([m, v]) => tone(ctx, out, { at, freq: freq * m, dur: dur / m ** 0.5, vol: vol * v }));

export const SOUNDS = {
  flip(ctx, out, at) {
    noise(ctx, out, { at, from: 900, to: 3800, dur: 0.16, vol: 0.9 });
    tone(ctx, out, { at: at + 0.13, freq: 420, to: 260, dur: 0.07, vol: 0.25, type: "triangle" });
  },
  hit(ctx, out, at) {
    bell(ctx, out, at, 1046.5, 0.5, 0.3);
    bell(ctx, out, at + 0.11, 1568, 0.8, 0.3);
  },
  miss(ctx, out, at) {
    tone(ctx, out, { at, freq: 440, to: 392, dur: 0.2, vol: 0.35, type: "triangle" });
    tone(ctx, out, { at: at + 0.19, freq: 330, to: 262, dur: 0.36, vol: 0.35, type: "triangle" });
  },
  coal(ctx, out, at) {
    noise(ctx, out, { at, from: 1400, to: 90, dur: 0.9, vol: 1, filter: "lowpass" });
    tone(ctx, out, { at, freq: 311, to: 78, dur: 1.1, vol: 0.28, type: "sawtooth" });
    tone(ctx, out, { at, freq: 220, to: 55, dur: 1.1, vol: 0.28, type: "sawtooth" });
  },
  time(ctx, out, at) { // Zeit um: zwei ruhige Glockenschläge
    bell(ctx, out, at, 784, 0.9, 0.28);
    bell(ctx, out, at + 0.45, 587.3, 1.3, 0.28);
  },
  win(ctx, out, at) { // Anfang von „Jingle Bells“ (1857, gemeinfrei)
    const E = 1318.5, G = 1568, C = 1046.5, D = 1174.7, b = 0.17;
    [[0, E], [1, E], [2, E], [4, E], [5, E], [6, E], [8, E], [9, G], [10, C], [11.5, D], [12, E]]
      .forEach(([t, f], i, all) => bell(ctx, out, at + t * b, f, i === all.length - 1 ? 1.4 : 0.45, 0.28));
    [0, 4, 8, 12].forEach((t) => tone(ctx, out, { at: at + t * b, freq: C / 2, dur: 0.6, vol: 0.18, type: "triangle" }));
  }
};
export function makeOutput(ctx) {
  const g = ctx.createGain(), c = ctx.createDynamicsCompressor();
  g.gain.value = 0.7;
  g.connect(c).connect(ctx.destination);
  return g;
}

/* ---------- Welcher Ton passt zur Änderung? ----------
   Liefert [Name, Verzögerung in s]. Jede Karte klingt pro Spiel nur einmal, auch wenn
   Firebase einen Zug kurz zurücknimmt und erneut meldet. */
export function makeTracker() {
  let id = null, heard = new Set(), won = false;
  return (prev, next) => {
    const open = next.revealed.flatMap((r, i) => (r ? [i] : []));
    if (!prev || prev.id !== next.id || id !== next.id) { // neu im Raum oder neues Spiel: still
      id = next.id; heard = new Set(open); won = Boolean(next.winner);
      return [];
    }
    const fresh = open.filter((i) => !heard.has(i)).map((i) => next.key[i]);
    open.forEach((i) => heard.add(i));
    const list = [];
    if (fresh.length) {
      const kind = fresh.includes("coal") ? "coal" : fresh.includes(prev.turn) ? "hit" : "miss";
      list.push(["flip", 0], [kind, 0.28]);
      if (next.winner && !won) list.push(["win", kind === "coal" ? 1.5 : 1]);
    }
    if (next.winner) won = true;
    return list;
  };
}

/* ---------- Abspielen und Schalter ---------- */
const ICON = {
  on: '<path d="M3 9v6h4l5 4V5L7 9z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12"/>',
  off: '<path d="M3 9v6h4l5 4V5L7 9z" fill="currentColor"/><path d="M16 9.5l5 5m0-5l-5 5"/>'
};

export function createSounds(button, store) {
  const AC = window.AudioContext;
  const track = makeTracker();
  let on = store.get("msl-sound", "on") !== "off", ctx = null, out = null, triedAt = 0;

  function open() {
    try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch {} // Anruf und Musik laufen weiter
    ctx = new AC(); out = makeOutput(ctx); triedAt = 0;
  }
  function close() { if (ctx) ctx.close().catch(() => {}); ctx = null; }
  function unlock() { // nur aus einem Tipp heraus aufrufen
    if (!on || !AC) return;
    try {
      // Nach Anruf oder App-Wechsel bleibt Safari manchmal hängen: dann neu aufbauen
      if (ctx && ctx.state !== "running" && triedAt && Date.now() - triedAt > 1000) close();
      if (!ctx) open();
      if (ctx.state === "running") { triedAt = 0; return; }
      triedAt = triedAt || Date.now();
      ctx.resume().catch(() => {});
    } catch {}
  }
  function play(list) {
    if (!on || !ctx || !list.length || document.hidden) return;
    const c = ctx, o = out, asked = Date.now();
    const go = () => {
      if (c !== ctx || c.state !== "running" || Date.now() - asked > 600) return; // lieber still als zu spät
      list.forEach(([name, delay]) => SOUNDS[name](c, o, c.currentTime + 0.02 + delay));
    };
    try { if (c.state === "running") go(); else c.resume().then(go, () => {}); } catch {}
  }
  function paint() {
    if (!button) return;
    button.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[on ? "on" : "off"]}</svg>`;
    button.setAttribute("aria-pressed", String(on));
  }

  document.addEventListener("click", unlock, true);
  document.addEventListener("keydown", unlock, true);
  if (button) button.addEventListener("click", () => {
    on = !on; store.set("msl-sound", on ? "on" : "off");
    if (on) { unlock(); play([["hit", 0]]); } else close();
    paint();
  });
  paint();
  return { update(prev, next) { play(track(prev, next)); }, ring() { play([["time", 0]]); } };
}
