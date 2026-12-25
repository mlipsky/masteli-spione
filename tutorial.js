/* Tutorial: eine kleine Übungsrunde zum Mitmachen, getrennt für Spion und Chef.
   Läuft nur auf diesem Gerät und schreibt nichts in den Raum. Beide Wege nutzen dasselbe Mini-Brett,
   damit man als Chef sieht, was man als Spion nicht wusste. Du bist immer im roten Team. Die Namen kommen aus jahreszeit.js. */
import { clueWords, MANY_WORDS } from "./clue.js";

const S = window.SEASON;

const CARDS = [
  ["Schlitten", "red"], ["Kamel", "green"], ["Hammer", "neutral"], ["Handschuh", "red"],
  ["Trommel", "coal"], ["Banane", "neutral"], ["Gitarre", "red"], ["Palme", "green"],
  ["Brille", "neutral"], ["Eiszapfen", "red"], ["Flöte", "green"], ["Teppich", "neutral"]
];
const at = (word) => CARDS.findIndex(([w]) => w === word);
const WINTER = ["Schlitten", "Eiszapfen", "Handschuh"].map(at), OWN = CARDS.flatMap(([, k], i) => (k === "red" ? [i] : []));
const COAL = at("Trommel"), LAST = at("Gitarre");
const LOUD = /musik|instrument|orchester|konzert|rhythmus|klang|krach|lärm|noten|schlagzeug|^(band|lieder|lied|takt|laut|ton|töne)$/i; // passt auch zur Trommel
const PAUSE = 1300;
const esc = (t) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const WRONG = {
  green: (w) => `„${w}“ gehört <b class="t-green">Team ${S.green}</b>. Damit hilfst du dem anderen Team, und euer Zug ist vorbei.`,
  neutral: (w) => `„${w}“ ist ${S.a} <b class="t-neutral">${S.neutral}</b>. ${S.it} gehört niemandem, aber euer Zug ist vorbei.`,
  coal: (w) => `Oh nein! Hinter „${w}“ steckt die <b class="t-coal">${S.coal}</b>. Wer sie aufdeckt, hat sofort verloren.`
};
const OPTIONS = [
  { word: "Schlitten", num: 3, text: "„Schlitten“ liegt selbst auf dem Brett. Solche Hinweise lässt das Spiel nicht zu. Such ein anderes Wort." },
  { word: "Musik", num: 1, text: `Gefährlich! „Musik“ passt zu Gitarre, aber auch zu Flöte (Team ${S.green}) und zu Trommel. Und Trommel ist die ${S.coal}. Such ein anderes Wort.` },
  { word: "Winter", num: 3, good: true },
  { word: "Rodeln", num: 1, text: "Das ist erlaubt und sicher, bringt aber nur eine Karte: Schlitten. Findest du ein Wort, das zu mehreren deiner Karten passt?" }
];

export function createTutorial({ $, makeCard, screens }) {
  const box = $("tutorial"), board = $("tutBoard");
  let role = null, open = [], marked = [], selected = -1, onCard = null, timers = [], back = null;

  function draw(flipped = -1) {
    const focus = [...board.children].indexOf(document.activeElement);
    board.classList.toggle("chief", role === "chief");
    board.replaceChildren(...CARDS.map(([word, kind], i) => {
      const b = makeCard(word, kind, { open: open.includes(i), see: role === "chief", fresh: i === flipped, selected: i === selected });
      if (marked.includes(i)) { b.classList.add("found"); b.setAttribute("aria-label", `${b.getAttribute("aria-label")}, gefunden`); }
      b.addEventListener("click", () => { if (onCard && !open.includes(i)) onCard(i); });
      return b;
    }));
    if (focus >= 0) board.children[focus].focus({ preventScroll: true });
  }
  // Ein Schritt: Text, Knöpfe [Aufschrift, was passiert] und was ein Tipp auf eine Karte tut.
  function step({ title, text, clue, buttons = [], card = null, form = false }) {
    if (title) { $("tutTitle").textContent = title; box.scrollTop = 0; }
    if (clue !== undefined) { $("tutClue").innerHTML = clue; $("tutClue").hidden = !clue; }
    $("tutText").innerHTML = text;
    $("tutForm").hidden = !form;
    $("tutBtns").replaceChildren(...buttons.map(([label, go, plain]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = plain ? "btn" : "btn primary"; b.textContent = label; b.addEventListener("click", go); return b;
    }));
    onCard = card;
  }
  const begin = (as) => { timers.forEach(clearTimeout); timers = []; role = as; open = []; marked = []; selected = -1; board.hidden = !as; if (as) draw(); };
  // Karten nacheinander aufdecken, als würden andere raten
  function play(list, done) {
    timers.push(setTimeout(() => board.scrollIntoView({ block: "nearest", behavior: "smooth" }), PAUSE / 2)); // bei großer Schrift liegt das Brett sonst zu tief
    list.forEach((i, n) => timers.push(setTimeout(() => { open.push(i); draw(i); }, PAUSE * (n + 1))));
    timers.push(setTimeout(done, PAUSE * (list.length + 1)));
  }

  function menu() {
    begin(null);
    step({ title: "Kurz üben", clue: "",
      text: `<p>Eine kleine Übungsrunde, nur für dich. Die anderen sehen nichts davon.</p>
        <p>Jedes Team hat einen <b>Chef</b>. Er kennt die Lösung und gibt Hinweise. Die <b>Spione</b> kennen sie nicht und raten, welche Karten er meint.</p>`,
      buttons: [["Als Spion üben", spy], ["Als Chef üben", chief]] });
  }

  /* ---------- Spion ---------- */
  function spy() {
    begin("agent");
    step({ title: "Du bist Spion", clue: "",
      text: `<p>Du bist im Team <b class="t-red">${S.red}</b>. Du siehst nur die Wörter. Welche Karte zu welchem Team gehört, weiß nur dein Chef.</p>`,
      buttons: [["Weiter", guess]] });
  }
  const spyClue = (n) => `Hinweis: <b>Winter 3</b> · noch ${n} Versuch${n === 1 ? "" : "e"}`;
  function guess() {
    let missed = false;
    const hits = () => open.filter((i) => WINTER.includes(i)).length;
    const say = (text) => step({ clue: spyClue(4 - hits()), text: `<p>${text}</p>`, card: tap });
    function tap(i) {
      const [word, kind] = CARDS[i];
      if (selected !== i) { selected = i; draw(); say(`„${word}“ ist markiert. Tippe die Karte <b>noch einmal</b> an, dann wird sie aufgedeckt.`); return; }
      selected = -1; open.push(i); draw(i);
      if (kind !== "red") {
        const again = missed ? "" : " Hier beim Üben darfst du weitermachen."; missed = true;
        say(`${WRONG[kind](word)}${again} Welche Karte passt zu „Winter“?`);
        if (kind === "coal") timers.push(setTimeout(() => { open = open.filter((x) => x !== i); draw(); }, 2500)); // sonst wäre die Runde hier zu Ende
      } else if (hits() === 3) spyStop();
      else if (!WINTER.includes(i)) say(`„${word}“ gehört euch, Glück gehabt! Gemeint war sie mit „Winter“ aber nicht. Such weiter.`);
      else say(`Treffer! „${word}“ gehört eurem Team, du darfst weiterraten. ${hits() === 1 ? "Noch zwei Karten passen" : "Noch eine Karte passt"} zu „Winter“.`);
    }
    step({ title: "Jetzt rätst du", clue: spyClue(4),
      text: `<p>Dein Chef schreibt „Winter 3“. Das heißt: <b>Drei</b> eurer Karten passen zu <b>Winter</b>.</p><p>Tippe eine Karte an, die du für richtig hältst.</p>`, card: tap });
  }
  function spyStop() {
    step({ title: "Alle drei gefunden!", clue: spyClue(1),
      text: `<p>Ihr dürft immer <b>eine Karte mehr</b> aufdecken, als der Chef gesagt hat. Das hilft, wenn aus einem früheren Zug noch etwas offen ist.</p><p>Jetzt passt nichts mehr. Hör lieber auf, bevor du die ${S.coal} erwischst.</p>`,
      buttons: [["Zug beenden", spyEnd]] });
  }
  function spyEnd() {
    step({ title: "Das war’s als Spion", clue: "",
      text: `<p>Jetzt wäre Team ${S.green} dran. Wer zuerst alle eigenen Karten findet, gewinnt.</p>
        <ul><li><b class="t-red">${S.red}</b> und <b class="t-green">${S.green}</b> sind die Karten der Teams.</li><li><b class="t-neutral">${S.neutral}</b>: Der Zug ist vorbei.</li><li><b class="t-coal">${S.coal}</b>: Sofort verloren.</li></ul>`,
      buttons: [["Als Chef üben", chief], ["Fertig", close, true]] });
  }

  /* ---------- Chef ---------- */
  function chief() {
    begin("chief");
    const tap = (i) => {
      const [word, kind] = CARDS[i];
      if (kind !== "red") { count(`„${word}“ gehört nicht euch. Eure Karten haben Streifen und ${S.redMark}.`); return; }
      if (!marked.includes(i)) marked.push(i);
      draw();
      if (marked.length === OWN.length) { chiefCoal(); return; }
      count("Genau, das ist eine von euren.");
    };
    const count = (text) => step({ text: `<p>${text}</p><p><b>${marked.length} von ${OWN.length}</b> gefunden.</p>`, card: tap });
    step({ title: "Du bist Chef", clue: "",
      text: `<p>Nur die beiden Chefs sehen die Lösung. Du führst Team <b class="t-red">${S.red}</b>: Eure Karten haben <b>Streifen und ${S.redMark}</b>.</p><p>Tippe alle vier an.</p>`, card: tap });
  }
  function chiefCoal() {
    const text = `Jetzt die wichtigste Karte: die <b>${S.coal}</b>, ganz schwarz. Decken deine Spione sie auf, habt ihr sofort verloren. Tippe sie an.`;
    const tap = (i) => {
      if (i !== COAL) { step({ text: `<p>Das ist „${CARDS[i][0]}“. ${text}</p>`, card: tap }); return; }
      marked = [COAL]; draw(); chiefPick();
    };
    marked = []; draw();
    step({ title: `Vorsicht, ${S.coal}!`, text: `<p>Das sind eure vier Karten.</p><p>${text}</p>`, card: tap });
  }
  function chiefPick() {
    const choose = (o) => {
      if (o.good) { chiefWatch(); return; }
      show(o.text);
    };
    const show = (text) => step({ title: "Finde einen Hinweis", text: `<p>${text}</p>`, buttons: OPTIONS.map((o) => [`${o.word} ${o.num}`, () => choose(o), true]) });
    show("„Trommel“ darf also niemand aufdecken. Du gibst jetzt <b>ein Wort und eine Zahl</b>. Das Wort soll zu möglichst vielen eurer Karten passen, die Zahl sagt, zu wie vielen.</p><p>Welchen Hinweis nimmst du?");
  }
  function chiefWatch() {
    marked = []; draw();
    step({ title: "Deine Spione raten", clue: "Hinweis: <b>Winter 3</b>",
      text: `<p>Sehr gut! „Winter“ passt zu Schlitten, Handschuh und Eiszapfen, und nichts Gefährliches passt dazu.</p><p>Beim Raten verrätst du <b>nichts</b>: kein weiteres Wort, kein Nicken, kein Stöhnen.</p>` });
    play(WINTER, () => step({ title: "Drei Treffer!",
      text: `<p>Deine Spione dürften noch eine vierte Karte versuchen, denn erlaubt ist immer die Zahl plus eins. Sie hören lieber auf.</p><p>Jetzt ist Team ${S.green} dran.</p>`,
      buttons: [["Weiter", chiefOther]] }));
  }
  function chiefOther() {
    step({ title: `Team ${S.green} ist dran`, clue: "Hinweis: <b>Wüste 2</b>", text: `<p>Der andere Chef schreibt „Wüste 2“. Du schaust nur zu.</p>` });
    play([at("Kamel"), at("Palme")], chiefOwn);
  }
  function chiefOwn() {
    $("tutWord").value = ""; $("tutNum").value = "1";
    step({ title: "Jetzt du!", clue: "", form: true,
      text: `<p>Euch fehlt nur noch <b>Gitarre</b>. Denk dir selbst einen Hinweis aus. Aber Achtung: Er darf nicht auch zu <b>Trommel</b> passen, das ist die ${S.coal}.</p>` });
  }
  $("tutForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const words = clueWords($("tutWord").value), word = words[0], num = $("tutNum").value;
    if (!word) return;
    const again = (text) => step({ text: `<p>${text}</p>`, form: true }), w = esc(word), small = word.toLowerCase();
    if (words.length > 1) again(MANY_WORDS);
    else if (CARDS.some(([c], i) => !open.includes(i) && c.toLowerCase() === small)) again(`„${w}“ liegt auf dem Brett. Das ist nicht erlaubt.`);
    else if (small.includes("gitarre")) again(`In „${w}“ steckt schon das Wort Gitarre. Das verrät alles. Nimm ein anderes.`);
    else if (LOUD.test(word)) again(`„${w}“ kann auch zu Trommel passen, und das ist die ${S.coal}. Was hat nur eine Gitarre? Zum Beispiel <b>Saiten</b>.`);
    else if (num !== "1") again("Das Wort steht. Aber euch fehlt nur noch eine Karte, also passt die <b>Zahl 1</b>.");
    else {
      document.activeElement.blur(); // Tastatur weg
      step({ title: "Deine Spione raten", clue: `Hinweis: <b>${w} 1</b>`, text: "<p>Sie überlegen … Jetzt bloß nichts anmerken lassen!</p>" });
      play([LAST], chiefEnd);
    }
  });
  function chiefEnd() {
    step({ title: "Gewonnen!",
      text: `<p>Alle vier Karten gefunden. Im echten Spiel erscheint das Eingabefeld von selbst, sobald dein Team dran ist.</p>
        <ul><li>Schau vor jedem Hinweis: Passt er auch zur <b class="t-coal">${S.coal}</b>?</li><li>Lieber zwei sichere Karten als vier wacklige.</li><li>Bei <b>0</b> und <b>∞</b> dürfen deine Spione beliebig oft raten. 0 heißt: Dazu passt keine eurer Karten.</li></ul>`,
      buttons: [["Fertig", close], ["Als Spion üben", spy, true]] });
  }

  /* ---------- Öffnen und Schließen ---------- */
  function show(as) {
    if (box.hidden) back = document.activeElement;
    box.hidden = false; document.body.classList.add("practice");
    screens.forEach((id) => { $(id).inert = true; }); // dahinter nichts antippen
    if (as === "chief") chief(); else if (as === "agent") spy(); else menu();
    $("tutClose").focus({ preventScroll: true });
  }
  function close() {
    timers.forEach(clearTimeout); timers = [];
    box.hidden = true; document.body.classList.remove("practice");
    screens.forEach((id) => { $(id).inert = false; });
    if (back && back.isConnected) back.focus({ preventScroll: true });
  }
  $("tutClose").addEventListener("click", close); $("tutBack").addEventListener("click", close);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !box.hidden) close(); });

  return {
    show,
    // Im Raum tut sich etwas, während jemand übt
    notice(text) { $("tutNotice").hidden = !text; if ($("tutNoticeText").textContent !== text) $("tutNoticeText").textContent = text; }
  };
}
