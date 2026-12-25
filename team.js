/* Vormerken und Team-Chat, für Teams, deren Spione nicht am selben Ort sitzen.
   Beides liegt wie die Emojis neben dem Raum, je Team in einem eigenen Zweig rooms/~…:
   marks/{Person} = { r: Hinweis, c: "3,7" } und chat = die letzten Nachrichten der Runde.
   Ein Gerät lädt nur den Zweig des eigenen Teams. Wirklich geheim ist das ohne Anmeldung nicht. */
import { reactKey } from "./reactions.js";

const KEEP = 40, MAX_TEXT = 200;
// „/“ kommt in Raumnamen nicht vor, der Zweig kann also keinem Raum und keinen Emojis in die Quere kommen.
export const teamKey = (room, team) => reactKey(`${room}/${team}`);

// Neue Nachricht anhängen. Alte Runden fallen dabei weg, die Nummer n läuft trotzdem weiter.
export function addMessage(list, msg) {
  const all = Object.values(list || {}).filter(Boolean);
  const n = Math.max(0, ...all.map((m) => m.n || 0)) + 1;
  return [...all.filter((m) => m.r === msg.r).slice(1 - KEEP), { ...msg, n }];
}

/* view() beschreibt, was dieses Gerät gerade darf, oder ist null (Warteraum, Einzelgerät-Modus):
   { room, team, teamName, id, name, round, turn, spies: [{ id, name, shared }], chiefName, chief, shared, canGuess, revealed }
   turn = Kennung des laufenden Hinweises: Mit dem nächsten Hinweis verfallen die Vormerkungen.
   shared = Hier sitzen zwei Personen aus verschiedenen Teams. Dann gibt es keinen Chat, sonst läse das andere Team mit. */
export function createTeam({ $, make, toast, view, onReveal, onMarked }) {
  let link = null, linked = "", marks = {}, chat = [], first = true, seen = 0, visible = false;

  function sync(v, backend) {
    const want = v ? `${v.room}/${v.team}/${v.shared}` : "";
    if (want === linked) return;
    if (link) link.stop();
    linked = want; link = null; marks = {}; chat = []; first = true; seen = 0;
    if (!v) return;
    const current = (fn) => (x) => { if (linked === want) fn(x || {}); };
    link = backend.team(teamKey(v.room, v.team), !v.shared, current((x) => { marks = x; paint(); }), current(gotChat));
  }

  /* ---------- Vormerken ---------- */
  const mine = (v, id) => (marks[id] && marks[id].r === v.turn ? String(marks[id].c).split(",").filter(Boolean).map(Number) : []);
  const together = (v) => v.spies.length > 1;
  const markers = (v, i) => (v.turn && together(v) ? v.spies.filter((p) => mine(v, p.id).includes(i)).sort((a, b) => (b.id === v.id) - (a.id === v.id) || a.name.localeCompare(b.name, "de")) : []);
  const nameFor = (v, p) => (p.id === v.id && !v.shared ? "Du" : p.name);
  let picked = -1;

  function paint() {
    const v = view();
    // So viele Buchstaben passen auf eine Karte, je nach Bildschirm und Schriftgröße
    const room = (matchMedia("(min-width: 1000px) and (min-height: 560px)").matches ? [15, 12, 10] : [9, 8, 7])[document.documentElement.dataset.size] || 9;
    [...$("board").children].forEach((card, i) => {
      const who = v && !v.revealed[i] ? markers(v, i) : [], all = who.length > 1 && who.length === v.spies.length;
      const old = card.querySelector(".marks"); if (old) old.remove();
      card.classList.toggle("marked", Boolean(who.length));
      card.dataset.label = card.dataset.label || card.getAttribute("aria-label");
      const names = who.map((p) => nameFor(v, p));
      card.setAttribute("aria-label", card.dataset.label + (who.length ? `, vorgemerkt von ${names.join(", ")}` : ""));
      if (!who.length) return;
      const strip = make("div", "marks" + (all ? " all" : ""));
      if (all) strip.append(make("i", "", "✓"));
      if (who.length === 1 || names.join(", ").length <= room) strip.append(make("b", "", names.join(", ")));
      else if (all) strip.append(make("b", "", `Alle ${who.length}`));
      else strip.append(make("b", "", names[0]), make("i", "", `+${who.length - 1}`));
      card.append(strip);
    });
    paintPick(v);
  }
  function paintPick(v) {
    const on = Boolean(v && v.canGuess && together(v) && picked >= 0 && !v.revealed[picked]);
    $("pickBar").hidden = !on;
    if (!on) return;
    const who = markers(v, picked);
    $("pickWord").textContent = v.words[picked];
    $("pickWho").textContent = who.length ? `Vorgemerkt: ${who.map((p) => nameFor(v, p)).join(", ")} (${who.length} von ${v.spies.length})` : "Noch von niemandem vorgemerkt";
    $("pickMark").textContent = who.some((p) => p.id === v.id) ? "Zurücknehmen" : "Vormerken";
  }
  $("pickMark").addEventListener("click", () => {
    const v = view(), i = picked;
    if (!v || !v.canGuess || !link || i < 0) return;
    const now = mine(v, v.id), next = now.includes(i) ? now.filter((x) => x !== i) : [...now, i];
    // Auch „nichts vorgemerkt“ bleibt als Eintrag stehen: Den letzten Eintrag eines Zweigs zu löschen verbieten die Regeln.
    if (!link.mark(v.id, { r: v.turn, c: next.join(",") })) { toast("Gerade keine Verbindung."); return; }
    onMarked(); // Auswahl aufheben, sonst deckt der nächste Tipp die Karte auf
  });
  $("pickOpen").addEventListener("click", () => { if (picked >= 0) onReveal(picked); });

  /* ---------- Team-Chat ---------- */
  const messages = (v) => chat.filter((m) => m && m.r === v.round);
  function gotChat(x) {
    chat = Object.values(x).filter(Boolean).sort((a, b) => a.n - b.n);
    const v = view(), last = chat.at(-1), top = last ? last.n : 0;
    if (first || (visible && !document.hidden)) seen = top;
    else if (v && last && last.n > seen && last.id !== v.id && last.r === v.round) toast(`💬 ${last.name}: ${last.text}`);
    first = false;
    paintChat(v);
  }
  function markSeen() {
    if (!visible || document.hidden || !chat.length) return;
    seen = chat.at(-1).n; paintChat(view());
  }
  function paintChat(v) {
    const list = v ? messages(v) : [], on = Boolean(v && !v.shared && (together(v) || list.length));
    $("chatBox").hidden = $("chatBtn").hidden = !on;
    if (!on) return;
    const fresh = list.filter((m) => m.n > seen && m.id !== v.id).length;
    $("chatBtn").textContent = fresh ? `💬 Team-Chat: ${fresh} neu` : "💬 Team-Chat";
    $("chatBtn").classList.toggle("primary", fresh > 0);
    $("chatTitle").textContent = `Chat Team ${v.teamName}`;
    const away = v.spies.filter((p) => p.shared).map((p) => p.name);
    $("chatHint").textContent = [
      v.chief ? "Als Chef liest du nur mit, sonst könntest du etwas verraten." : `Nur euer Team liest mit${v.chiefName ? `, auch ${v.chiefName} als Chef` : ""}.`,
      away.length && `${away.join(" und ")} ${away.length > 1 ? "sehen" : "sieht"} den Chat nicht: Am selben Gerät sitzt das andere Team.`
    ].filter(Boolean).join(" ");
    $("chatForm").hidden = v.chief;
    const ul = $("chatList"), key = `${v.team}|${v.round}|${list.length ? list.at(-1).n : 0}`;
    if (ul.dataset.key === key) return;
    ul.dataset.key = key;
    ul.replaceChildren(...(list.length ? list.map((m) => {
      const li = make("li", m.id === v.id ? "me" : ""); li.append(make("b", "", m.id === v.id ? "Du" : m.name), make("span", "", m.text)); return li;
    }) : [make("li", "none", "Noch keine Nachricht in dieser Runde.")]));
    ul.scrollTop = ul.scrollHeight;
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; markSeen(); }, { threshold: 0.5 }).observe($("chatList"));
  document.addEventListener("visibilitychange", markSeen);
  $("chatBtn").addEventListener("click", () => {
    $("chatBox").scrollIntoView({ block: "center" });
    if (!$("chatForm").hidden) $("chatInput").focus({ preventScroll: true });
  });
  $("chatForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = view(), text = $("chatInput").value.trim().slice(0, MAX_TEXT);
    if (!v || v.chief || v.shared || !link || !text) return;
    const sent = link.say({ id: v.id, name: v.name, r: v.round, text });
    if (!sent) { toast("Gerade keine Verbindung."); return; }
    $("chatInput").value = "";
    try { await sent; } catch (err) { console.error(err); if (!$("chatInput").value) $("chatInput").value = text; toast("Die Nachricht kam nicht an. Bitte nochmal senden."); }
  });

  return {
    together: () => { const v = view(); return Boolean(v && together(v)); },
    render(backend, selected) { const v = view(); picked = selected; sync(v, backend); paint(); paintChat(v); }
  };
}
