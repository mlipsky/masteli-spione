/* Großes Finale: Beim Sieg Feuerwerk über dem Winterdorf, bei der Verliererkarte wird es dunkel und die neutrale Figur guckt traurig.
   Läuft ein paar Sekunden auf einer eigenen Bühne vor dem Spiel und macht dann den Karten Platz. Antippen beendet es sofort. */
const LENGTH = { win: 6000, coal: 5500 }, CALM = 3500, AFTER_CARD = 900; // erst die letzte Karte zeigen
const COLORS = { red: ["#ff8a70", "#ffd257", "#fff"], green: ["#7fd3e8", "#ffd257", "#fff"] };

export function createFinale({ $ }) {
  const box = $("finale"), canvas = $("finaleSky"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  let timers = [], frame = 0;

  function burst(w, h, colors, x = 0.12 + Math.random() * 0.76, y = 0.08 + Math.random() * 0.4) {
    const color = colors[Math.floor(Math.random() * colors.length)], power = Math.min(w, h) * (0.32 + Math.random() * 0.22), n = 66;
    return { x: x * w, y: y * h, age: -0.7, parts: Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2, v = power * (i % 3 ? 1 : 0.55) * (0.9 + Math.random() * 0.2);
      return { dx: Math.cos(a) * v, dy: Math.sin(a) * v, color: i % 3 ? color : "#fff" };
    }) };
  }
  function draw(c, w, h, b) {
    if (b.age < 0) { // Rakete steigt auf
      const y = b.y + (h * 0.75 - b.y) * (b.age / 0.7) ** 2;
      c.globalAlpha = 0.9; c.fillStyle = "#ffe9a8"; c.beginPath(); c.arc(b.x, y, 2.5, 0, 7); c.fill();
      return;
    }
    const r = 1 - Math.exp(-3 * b.age), fall = h * 0.05 * b.age * b.age, tail = 1 - Math.exp(-3 * Math.max(0, b.age - 0.1));
    c.globalAlpha = Math.max(0, 1 - b.age / 1.9); c.lineWidth = 3.5; c.lineCap = "round";
    for (const p of b.parts) {
      c.strokeStyle = p.color; c.beginPath();
      c.moveTo(b.x + p.dx * tail, b.y + p.dy * tail + fall * 0.8); c.lineTo(b.x + p.dx * r, b.y + p.dy * r + fall); c.stroke();
    }
  }
  function fireworks(colors) {
    const w = innerWidth, h = innerHeight, f = Math.min(devicePixelRatio || 1, 1.5), c = canvas.getContext("2d");
    canvas.width = w * f; canvas.height = h * f; c.setTransform(f, 0, 0, f, 0, 0);
    if (calm.matches) { // ein stehendes Bild
      [[0.2, 0.14], [0.78, 0.2], [0.5, 0.52]].forEach(([x, y]) => draw(c, w, h, { ...burst(w, h, colors, x, y), age: 0.55 }));
      return;
    }
    let list = [], last = performance.now(), next = 0, t = 0;
    const step = (at) => {
      const dt = Math.min(0.05, (at - last) / 1000); last = at; t += dt;
      if (t >= next && t < LENGTH.win / 1000 - 1.6) { list.push(burst(w, h, colors)); next = t + 0.16 + Math.random() * 0.24; }
      c.clearRect(0, 0, w, h);
      list = list.filter((b) => (b.age += dt) < 1.9);
      list.forEach((b) => draw(c, w, h, b));
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
  function stop() {
    timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(frame);
    box.hidden = true; box.className = "finale"; canvas.width = canvas.height = 0;
  }
  function leave() { // sanft ausblenden, die Karten sind sofort wieder antippbar
    timers.forEach(clearTimeout);
    box.classList.add("out"); timers = [setTimeout(stop, calm.matches ? 0 : 500)];
  }
  box.addEventListener("click", leave);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !box.hidden) leave(); });

  return {
    stop,
    play({ team, coal, title, text }) {
      stop();
      timers = [setTimeout(() => {
        $("finaleTitle").textContent = title; $("finaleText").textContent = text;
        box.className = `finale ${team} ${coal ? "coal" : "win"}`; box.hidden = false;
        if (!coal) fireworks(COLORS[team]);
        timers = [setTimeout(leave, calm.matches ? CALM : LENGTH[coal ? "coal" : "win"])];
      }, AFTER_CARD)];
    }
  };
}
