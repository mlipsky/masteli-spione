// Ein Hinweis ist genau ein Wort. Bindestriche sind erlaubt (z. B. „E-Mail“).
export const MANY_WORDS = "Nur ein Wort ist erlaubt. Bitte kürze deinen Hinweis.";
/** Zerlegt die Eingabe an Leerzeichen, Komma und Strichpunkt. */
export const clueWords = (text) => text.split(/[\s,;]+/).filter(Boolean);
