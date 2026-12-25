/* Jahreszeit: bestimmt nach dem Datum, wie das Dorf aussieht und wie Teams und Karten heißen.
   Läuft im <head> vor allem anderen, damit nicht kurz das falsche Dorf aufblitzt. Das Aussehen dazu steht unten in style.css.
   In der Datenbank stehen nur red, green, neutral und coal, ein Wechsel mitten in einer Runde schadet also nicht.
   Zum Ausprobieren: ?jahreszeit=fruehling, sommer, herbst oder winter an die Adresse hängen. */
{
  const DORF = {
    red: "Fuchs", green: "Eule", coal: "Gewitterwolke", redMark: "einen Fuchs", coalFile: "wolke",
    coalTitle: ["Blitzableiter", "hat das Gewitter angezogen"], gift: "Spendierhosen", title: "MaSteLi"
  };
  const ALL = {
    winter: {
      red: "Glühwein", green: "Tanne", coal: "Kohle", redMark: "eine Tasse", coalFile: "kohle",
      coalTitle: ["Kohlenkönig", "sorgt für einen warmen Ofen"], gift: "Wichtel", title: "MaSteLi – Die Weihnachtsspione",
      neutral: "Schneemann", neutrals: "Schneemänner", a: "ein", it: "Er", neutralFile: "schneemann", bar: "#141c56"
    },
    fruehling: { ...DORF, neutral: "Gartenzwerg", neutrals: "Gartenzwerge", a: "ein", it: "Er", neutralFile: "zwerg", bar: "#4152a8" },
    sommer: { ...DORF, neutral: "Sonnenblume", neutrals: "Sonnenblumen", a: "eine", it: "Sie", neutralFile: "sonnenblume", bar: "#0a5fa8" },
    herbst: { ...DORF, neutral: "Vogelscheuche", neutrals: "Vogelscheuchen", a: "eine", it: "Sie", neutralFile: "vogelscheuche", bar: "#35194a" }
  };
  const month = new Date().getMonth(); // 0 = Januar, 11 = Dezember
  const wish = new URLSearchParams(location.search).get("jahreszeit");
  const key = Object.hasOwn(ALL, wish || "") ? wish : month < 2 || month === 11 ? "winter" : month < 5 ? "fruehling" : month < 8 ? "sommer" : "herbst";
  const season = window.SEASON = { key, christmas: key === "winter" && month === 11, ...ALL[key] };

  document.documentElement.dataset.season = key;
  document.title = season.title;
  document.querySelector('meta[name="theme-color"]').content = season.bar;
  // Im HTML stehen die Winter-Namen, data-s sagt, welcher Name dort hingehört.
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-s]").forEach((e) => { e.textContent = season[e.dataset.s]; });
  });
}
