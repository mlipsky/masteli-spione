/* Raumliste auf der Startseite. Alle sehen Raumname und letzte Aktivität (Zweig roomList).
   Löschen darf nur der Admin. Das entscheiden die Datenbank-Regeln (database.rules.json), nicht diese Datei:
   Wer den ganzen Zweig „rooms“ lesen darf, ist Admin und bekommt die Löschknöpfe.
   Fehlen die neuen Regeln noch, bleibt die Liste einfach leer und das Spiel läuft wie bisher. */
import { reactKey } from "./reactions.js";
import { teamKey } from "./team.js";

const SHOWN = 8, DAYS = 7, MIN = 60000;

function ago(t) {
  const m = Math.floor((Date.now() - t) / MIN);
  if (m < 10) return "gerade aktiv";
  if (m < 60) return `vor ${m} Minuten`;
  const h = Math.floor(m / 60);
  if (h < 24) return h === 1 ? "vor 1 Stunde" : `vor ${h} Stunden`;
  const d = Math.floor(h / 24);
  return d === 1 ? "vor 1 Tag" : `vor ${d} Tagen`;
}

export function createRooms({ $, store, firebase, join, confirmBox, toast }) {
  let list = {}, all = null, off = [], offAll = null, auth = null, user = null, closed = false;
  let touched = 0, touchOk = true;

  /* ---------- Liste ---------- */
  function entries() {
    if (all) { // Admin: jeder Raum, auch ältere ohne Eintrag in der Liste
      // Ohne „words“ ist es kein Raum, sondern nur der Rest eines gelöschten
      return Object.entries(all).filter(([, r]) => r && r.words).map(([name, r]) => ({
        name, time: list[name] || r.id || 0,
        players: Object.values(r.players || {}).filter((p) => p && p.online !== false).length
      })).sort((a, b) => b.time - a.time);
    }
    return Object.entries(list).map(([name, time]) => ({ name, time }))
      .filter((r) => Date.now() - r.time < DAYS * 24 * 60 * MIN)
      .sort((a, b) => b.time - a.time).slice(0, SHOWN);
  }
  function render() {
    const rooms = entries(), ul = $("roomList");
    $("roomBox").hidden = !rooms.length && !all;
    $("roomTitle").textContent = all ? `Alle Räume (${rooms.length})` : "Offene Räume";
    ul.replaceChildren(...rooms.map((r) => {
      const li = document.createElement("li");
      const go = document.createElement("button"), b = document.createElement("b"), when = document.createElement("span");
      go.type = "button"; go.className = "room-go"; b.textContent = r.name;
      when.textContent = (r.time ? ago(r.time) : "älterer Raum") + (all ? ` · ${r.players} online` : "");
      go.append(b, when); go.addEventListener("click", () => join(r.name)); li.append(go);
      if (all) {
        const del = document.createElement("button");
        del.type = "button"; del.className = "room-del"; del.textContent = "Löschen";
        del.setAttribute("aria-label", `Raum ${r.name} löschen`);
        del.addEventListener("click", () => remove(r)); li.append(del);
      }
      return li;
    }));
    if (all && !rooms.length) { const li = document.createElement("li"); li.textContent = "Gerade gibt es keinen Raum."; ul.append(li); }
  }
  async function remove(r) {
    const live = r.players ? ` Gerade ${r.players === 1 ? "ist 1 Person" : `sind ${r.players} Personen`} online, das Spiel endet dann für alle.` : "";
    if (!(await confirmBox(`Raum „${r.name}“ endgültig löschen?${live}`))) return;
    try {
      const { db, ref, update } = await firebase();
      await update(ref(db), { [`rooms/${r.name}`]: null, [`rooms/${reactKey(r.name)}`]: null,
        [`rooms/${teamKey(r.name, "red")}`]: null, [`rooms/${teamKey(r.name, "green")}`]: null, [`roomList/${r.name}`]: null });
      toast(`Raum „${r.name}“ ist gelöscht.`);
    } catch (e) { console.error(e); toast("Löschen hat nicht geklappt."); }
  }

  /* ---------- Admin ---------- */
  const say = (text) => { $("adminText").textContent = text; };
  function renderAdmin(setup = false) {
    $("adminIn").hidden = Boolean(user); $("adminOut").hidden = !user; $("adminSetup").hidden = !setup;
  }
  async function loadAuth() {
    if (auth) return auth;
    const { app, version } = await firebase();
    const m = await import(`https://www.gstatic.com/firebasejs/${version}/firebase-auth.js`);
    if (auth) return auth;
    auth = { ...m, instance: m.getAuth(app) };
    m.onAuthStateChanged(auth.instance, (u) => { user = u; store.set("msl-admin", u ? "1" : ""); check(); });
    return auth;
  }
  async function check() { // Darf dieses Konto alle Räume sehen? Dann ist es der Admin.
    if (offAll) { offAll(); offAll = null; }
    all = null; render(); renderAdmin();
    if (!user) { say("Hier meldet sich Max an, um Räume zu löschen. Zum Mitspielen braucht ihr das nicht."); return; }
    if (closed) return;
    say("Einen Moment, das Konto wird geprüft …");
    const { db, ref, onValue } = await firebase();
    if (offAll || !user || closed) return;
    offAll = onValue(ref(db, "rooms"), (snap) => {
      all = snap.val() || {}; render(); renderAdmin();
      say("Du bist als Admin angemeldet. Auf der Startseite steht jetzt neben jedem Raum „Löschen“.");
    }, async () => {
      offAll = null; all = null; render(); renderAdmin(true);
      say("Dieses Konto ist nicht als Admin eingetragen und kann keine Räume löschen.");
      try {
        const rules = await (await fetch("database.rules.json", { cache: "no-store" })).text();
        if (user) $("adminRules").value = rules.replaceAll("ADMIN-BENUTZER-ID", user.uid);
      } catch { $("adminRules").value = user ? user.uid : ""; }
    });
  }
  function authError(e) {
    console.error(e);
    const c = String(e && e.code);
    if (/popup-closed|cancelled-popup/.test(c)) return "Die Anmeldung wurde abgebrochen.";
    if (/unauthorized-domain/.test(c)) return `In Firebase fehlt unter „Authentication → Einstellungen → Autorisierte Domains“ noch ${location.hostname}.`;
    if (/operation-not-allowed|configuration-not-found/.test(c)) return "Die Google-Anmeldung ist in Firebase noch nicht eingeschaltet (Authentication → Anmeldemethode → Google).";
    if (/popup-blocked|not-supported/.test(c)) return "Das Anmeldefenster wurde blockiert. Bitte das Spiel direkt in Safari oder Chrome öffnen und dort anmelden.";
    return "Die Anmeldung hat nicht geklappt. Bitte Internet prüfen und nochmal versuchen.";
  }
  $("adminBtn").addEventListener("click", async () => {
    $("adminDlg").showModal();
    if (auth) { check(); return; }
    // Erst laden, dann anmelden: Safari öffnet das Google-Fenster nur direkt nach einem Tipp.
    $("adminIn").disabled = true; renderAdmin(); say("Einen Moment …");
    try { await loadAuth(); $("adminIn").disabled = false; }
    catch (e) { say(authError(e)); }
  });
  $("adminIn").addEventListener("click", () => {
    const p = new auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: "select_account" });
    auth.signInWithPopup(auth.instance, p).catch((e) => say(authError(e)));
  });
  $("adminOut").addEventListener("click", () => auth.signOut(auth.instance));
  $("adminClose").addEventListener("click", () => $("adminDlg").close());
  $("adminCopy").addEventListener("click", async () => {
    const t = $("adminRules");
    try { await navigator.clipboard.writeText(t.value); } catch { t.select(); document.execCommand("copy"); }
    toast("Regeln kopiert.");
  });

  return {
    async open() {
      $("adminBtn").hidden = false;
      if (store.get("msl-admin", "")) loadAuth().catch(console.error);
      try {
        const { db, ref, query, orderByValue, limitToLast, onValue } = await firebase();
        if (closed) return;
        off.push(onValue(query(ref(db, "roomList"), orderByValue(), limitToLast(30)), (snap) => { list = snap.val() || {}; render(); }, () => {}));
        const timer = setInterval(render, MIN); off.push(() => clearInterval(timer));
      } catch (e) { console.error(e); }
    },
    close() { closed = true; off.forEach((f) => f()); off = []; if (offAll) { offAll(); offAll = null; } },
    // Aktivität melden, höchstens einmal pro Minute. Fehlschläge stören das Spiel nicht.
    async touch(room) {
      if (!touchOk || Date.now() - touched < MIN) return;
      touched = Date.now();
      try { const { db, ref, set, serverTimestamp } = await firebase(); await set(ref(db, `roomList/${room}`), serverTimestamp()); }
      catch { touchOk = false; }
    }
  };
}
