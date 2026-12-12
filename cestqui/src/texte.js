// Outils de texte : normalisation, reconnaissance des réponses et des questions.

/** Minuscules, sans accents, sans ponctuation, espaces simples. */
export function normaliser(texte) {
  return String(texte ?? "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " et ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Distance de Levenshtein (nombre de fautes de frappe). */
export function distance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prec = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cour = [i];
    for (let j = 1; j <= b.length; j++) {
      const cout = a[i - 1] === b[j - 1] ? 0 : 1;
      cour[j] = Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + cout);
    }
    prec = cour;
  }
  return prec[b.length];
}

/** Mots qu'on n'affiche jamais en grand à l'écran. */
const MOTS_INTERDITS = new Set(
  "con conne connard connasse pute putain salope salaud encule enculer nique niquer ntm fdp pd batard merde chienne negro negre bougnoule tapette gouine suce sucer bite chatte couille couilles sexe porn porno nazi hitler".split(" "),
);

/** Le message peut-il être affiché à l'écran du live ? (court, sans lien, sans grossièreté) */
export function affichable(message) {
  const brut = String(message ?? "").trim();
  if (!brut || brut.length > 28) return false;
  if (/https?:|www\.|\.(com|fr|net|gg)\b|@/i.test(brut)) return false;
  return !normaliser(brut).split(" ").some((m) => MOTS_INTERDITS.has(m));
}

/** Le message est-il presque la bonne réponse ? (pour « ça brûle ! ») */
export function estProche(message, reponses) {
  const mots = normaliser(message).split(" ").filter(Boolean);
  for (const brute of reponses) {
    const cible = normaliser(brute);
    const longueur = cible.replace(/ /g, "").length;
    if (longueur < 5) continue;
    const n = cible.split(" ").length;
    const marge = fautesTolerees(longueur) + 2;
    for (let i = 0; i + n <= mots.length; i++) {
      const fenetre = mots.slice(i, i + n).join(" ");
      if (Math.abs(fenetre.length - cible.length) <= marge && distance(fenetre, cible) <= marge) return true;
    }
  }
  return false;
}

/** Fautes tolérées selon la longueur de la réponse. */
function fautesTolerees(longueur) {
  if (longueur >= 9) return 2;
  if (longueur >= 5) return 1;
  return 0;
}

/**
 * Le message contient-il la bonne réponse ?
 * « ninho », « Ninho !! », « c'est ninho », « ninhoo » → oui.
 * Les mots doivent être entiers : « juliette » ne valide pas « Jul ».
 */
export function contientReponse(message, reponses) {
  const mots = normaliser(message).split(" ").filter(Boolean);
  if (!mots.length) return false;
  for (const brute of reponses) {
    const cible = normaliser(brute);
    if (!cible) continue;
    const n = cible.split(" ").length;
    const tolerance = fautesTolerees(cible.replace(/ /g, "").length);
    for (let i = 0; i + n <= mots.length; i++) {
      const fenetre = mots.slice(i, i + n).join(" ");
      if (fenetre === cible) return true;
      if (tolerance && Math.abs(fenetre.length - cible.length) <= tolerance && distance(fenetre, cible) <= tolerance) {
        return true;
      }
    }
    // « bigflo oli » écrit « bigflooli », « bubble tea » écrit « bubbletea »…
    if (n > 1) {
      const colle = cible.replace(/ /g, "");
      const colleSansPetitsMots = cible.replace(/\b(et|le|la|les|de|du|l|d)\b/g, "").replace(/ /g, "");
      if (mots.includes(colle) || mots.includes(colleSansPetitsMots)) return true;
    }
  }
  return false;
}

const DEBUTS_QUESTION = [
  "est ce", "est il", "est elle", "il est", "elle est", "il a", "elle a", "c est", "ca se", "on peut",
  "il fait", "elle fait", "il vient", "elle vient", "il joue", "elle joue", "il y a", "y a", "ya",
  "on le", "on la", "on en", "ca vit", "ca se mange", "il porte", "elle porte", "ils sont", "c un", "c une",
];

/** Le message ressemble-t-il à une question oui/non ? */
export function estQuestion(message) {
  const brut = String(message ?? "").trim();
  if (brut.length < 6 || brut.length > 120) return false;
  if (brut.includes("?")) return normaliser(brut).split(" ").length >= 2;
  const n = normaliser(brut);
  return DEBUTS_QUESTION.some((d) => n.startsWith(d + " ")) && n.split(" ").length >= 3;
}

/** Pseudo lisible à l'écran et à voix haute (sans emojis bizarres, longueur limitée). */
export function pseudoPropre(pseudo) {
  const p = String(pseudo ?? "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  const court = p.length > 18 ? p.slice(0, 17) + "…" : p;
  return court || "Anonyme";
}

/** Coupe un message pour l'affichage. */
export function couper(texte, max = 90) {
  const t = String(texte ?? "").replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max - 1) + "…" : t;
}
