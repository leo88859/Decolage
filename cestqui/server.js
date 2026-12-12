// Serveur local de « C'est qui ? ».
//   http://localhost:3333/            → écran du jeu (à capturer dans TikTok LIVE Studio / OBS)
//   http://localhost:3333/animateur   → ton écran de contrôle (à NE PAS capturer : il montre la réponse)

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { Jeu } from "./src/jeu.js";
import { Simulateur } from "./src/simulateur.js";

const ICI = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3333;
// Par défaut, seul ce PC peut ouvrir le jeu. HOTE=0.0.0.0 pour piloter depuis une tablette du même wifi.
const HOTE = process.env.HOTE || "127.0.0.1";
const FICHIER_CLASSEMENT = path.join(ICI, "data", "classement.json");

const mysteres = JSON.parse(fs.readFileSync(path.join(ICI, "data", "mysteres.json"), "utf8"));
let classement = [];
try {
  classement = JSON.parse(fs.readFileSync(FICHIER_CLASSEMENT, "utf8"));
} catch {
  /* premier lancement */
}

const jeu = new Jeu({ mysteres, classement });
const simu = new Simulateur(jeu);

// Sauvegarde du classement (il survit à un redémarrage).
let sauvegardePrevue = null;
jeu.on("classement", () => {
  clearTimeout(sauvegardePrevue);
  sauvegardePrevue = setTimeout(() => {
    fs.writeFile(FICHIER_CLASSEMENT, JSON.stringify(jeu.exporterClassement(), null, 1), () => {});
  }, 500);
});

// ───────────── Connexion TikTok (chargée à la demande) ─────────────
let tiktok = null;
let statutTikTok = { etat: "deconnecte", pseudo: null, erreur: null };

async function connexionTikTok() {
  if (tiktok) return tiktok;
  const { ConnexionTikTok } = await import("./src/tiktok.js");
  tiktok = new ConnexionTikTok({
    onMessage: (a, t) => jeu.message(a, t),
    onLike: (a, n) => jeu.like(a, n),
    onCadeau: (a, c) => jeu.cadeau(a, c),
    onFollow: (a) => jeu.follow(a),
    onPartage: (a) => jeu.partage(a),
    onArrivee: (a) => jeu.arrivee(a),
    onStatut: (s) => {
      statutTikTok = s;
      diffuserEtat();
    },
  });
  return tiktok;
}

// ───────────── Fichiers ─────────────
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png" };
const ROUTES = { "/": "jeu.html", "/jeu": "jeu.html", "/animateur": "animateur.html" };

const serveur = http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  const nom = ROUTES[url.pathname] ?? url.pathname.slice(1);
  const fichier = path.join(ICI, "public", path.normalize(nom).replace(/^(\.\.[/\\])+/, ""));
  if (!fichier.startsWith(path.join(ICI, "public")) || !fs.existsSync(fichier) || fs.statSync(fichier).isDirectory()) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    return res.end("Page introuvable");
  }
  res.writeHead(200, { "content-type": TYPES[path.extname(fichier)] ?? "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(fichier).pipe(res);
});

// ───────────── Temps réel ─────────────
const wss = new WebSocketServer({ server: serveur, path: "/ws" });

function envoyer(ws, obj) {
  if (ws.readyState === 1) ws.send(JSON.stringify(obj));
}

function etatPour(ws) {
  if (ws.role === "animateur") {
    return { type: "etat", etat: { ...jeu.etatAnimateur(), tiktok: statutTikTok, bots: simu.botsActifs } };
  }
  return { type: "etat", etat: jeu.etatPublic() };
}

let diffusionPrevue = false;
function diffuserEtat() {
  if (diffusionPrevue) return;
  diffusionPrevue = true;
  setTimeout(() => {
    diffusionPrevue = false;
    for (const ws of wss.clients) envoyer(ws, etatPour(ws));
  }, 60);
}

jeu.on("change", diffuserEtat);
jeu.on("effet", (effet) => {
  for (const ws of wss.clients) {
    // La voix et les sons ne sortent que de l'écran du jeu (capturé par le live).
    if (ws.role === "jeu" || effet.type === "toast") envoyer(ws, { type: "effet", effet });
  }
});

const ACTIONS = {
  demarrer: () => jeu.demarrer(),
  repondre: (m) => jeu.repondre(m.id, m.valeur),
  ignorer: (m) => jeu.ignorer(m.id),
  valider: (m) => jeu.validerTentative(m.id),
  lettre: () => jeu.donnerLettre(),
  indice: () => jeu.donnerIndice(),
  reveler: () => jeu.revelerReponse(),
  suivant: () => jeu.passer(),
  categorie: (m) => jeu.choisirCategorie(m.categorie),
  resetClassement: () => jeu.remettreClassementAZero(),
  simu: (m) => simu.action(m.action, m),
  bots: (m) => (m.actif ? simu.demarrerBots() : simu.arreterBots()),
  dire: (m) => jeu.voix(String(m.texte ?? "").slice(0, 300), "haute"),
  tiktokConnecter: async (m) => {
    const t = await connexionTikTok();
    await t.connecter(m.pseudo, { cleApi: m.cleApi || process.env.EULER_API_KEY });
  },
  tiktokDeconnecter: async () => tiktok?.deconnecter(),
};

wss.on("connection", (ws) => {
  ws.role = "jeu";
  ws.on("message", async (brut) => {
    let m;
    try {
      m = JSON.parse(brut);
    } catch {
      return;
    }
    if (m.type === "bonjour") {
      ws.role = m.role === "animateur" ? "animateur" : "jeu";
      return envoyer(ws, etatPour(ws));
    }
    if (ws.role !== "animateur" || !ACTIONS[m.type]) return;
    try {
      await ACTIONS[m.type](m);
    } catch (e) {
      envoyer(ws, { type: "erreur", message: e?.message ?? String(e) });
    }
    diffuserEtat();
  });
});

setInterval(() => jeu.tick(), 250);
// Le chrono avance : on renvoie l'état une fois par seconde pendant une manche.
setInterval(() => jeu.phase === "jeu" && diffuserEtat(), 1000);

serveur.listen(PORT, HOTE, () => {
  const base = `http://localhost:${PORT}`;
  console.log("");
  console.log("  🕵️  C'EST QUI ? est lancé !");
  console.log("");
  console.log(`  Écran du jeu (à capturer en live) : ${base}/`);
  console.log(`  Ton écran d'animateur             : ${base}/animateur`);
  console.log("");
  console.log(`  ${mysteres.length} mystères chargés. Ctrl+C pour arrêter.`);
  console.log("");
});
