/* Emoji-Reaktionen. Sie liegen absichtlich nicht im Raum selbst, sondern daneben unter rooms/~…:
   So lösen sie weder ein Neuzeichnen des Bretts aus noch stören sie die Transaktionen der Spielzüge.
   Jedes Gerät hat dort genau einen Platz und überschreibt ihn, es sammelt sich also nichts an. */
const EMOJIS = { clap: ["👏", "Applaus"], laugh: ["😂", "Lachen"], shock: ["😱", "Schreck"], oops: ["🤦", "Oje"], think: ["🤔", "Grübeln"], heart: ["❤️", "Herz"] };
const PAUSE = 1500, FRESH = 6000, SHOWN = 2800, MAX = 12;

// „~“ kommt in Raumnamen nicht vor. Die Regeln erlauben höchstens 24 Zeichen, deshalb eine Prüfzahl statt des Namens.
export function reactKey(room) {
  let a = 0x811c9dc5, b = 0x1b873593;
  for (const ch of room) { const c = ch.codePointAt(0); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 15); }
  return "~" + (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/* nameOf(id) = Name oder null, keepClear() = Element, das frei bleiben muss (Brett des Chefs) oder null */
export function createReactions({ $, myId, now, nameOf, keepClear, toast }) {
  const layer = $("reactLayer"), bar = $("reactBox");
  let send = null, last = -Infinity;

  function fly(kind, name) {
    if (document.hidden || layer.childElementCount >= MAX) return;
    const e = document.createElement("div"), i = document.createElement("i"), who = document.createElement("span");
    i.textContent = EMOJIS[kind][0]; who.textContent = name; e.append(i, who);
    const clear = keepClear();
    if (clear) { // waagerecht über oder unter dem Brett vorbei
      const r = clear.getBoundingClientRect(), H = 56;
      const top = r.top >= H ? Math.min(12, r.top - H) : innerHeight - r.bottom >= H ? innerHeight - H : null;
      if (top === null) return; // kein Platz: lieber nichts zeigen als Karten verdecken
      e.className = "fly side"; e.style.top = `${top}px`;
    } else { e.className = "fly"; e.style.left = `${10 + Math.random() * 70}%`; }
    layer.append(e); setTimeout(() => e.remove(), SHOWN);
  }

  bar.append(...Object.entries(EMOJIS).map(([kind, [emoji, label]]) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = emoji; b.setAttribute("aria-label", `Reaktion: ${label}`);
    b.addEventListener("click", () => {
      if (!send || performance.now() - last < PAUSE) return;
      if (!send(kind)) { toast("Gerade keine Verbindung."); return; }
      last = performance.now(); fly(kind, "Du");
      bar.classList.add("pause"); setTimeout(() => bar.classList.remove("pause"), PAUSE);
    });
    return b;
  }));

  return {
    start(room, backend) {
      send = backend.reactions(room, myId, (id, r) => {
        if (id === myId || !r || !Object.hasOwn(EMOJIS, r.e) || Math.abs(now() - r.t) > FRESH) return;
        const name = nameOf(id); if (name) fly(r.e, name);
      });
      bar.hidden = false;
    }
  };
}
