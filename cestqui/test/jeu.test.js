import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { Jeu } from "../src/jeu.js";
import { contientReponse, estQuestion, normaliser } from "../src/texte.js";

const MYSTERES = JSON.parse(fs.readFileSync(new URL("../data/mysteres.json", import.meta.url), "utf8"));

function nouveauJeu(mysteres = [{ c: "Musique FR", r: "Ninho", i: ["Essonne", "Destin", "Jefe"] }], reglages = {}) {
  let t = 1_000_000;
  const horloge = { avancer: (ms) => (t += ms) };
  const effets = [];
  const jeu = new Jeu({ mysteres, maintenant: () => t, hasard: () => 0.42, reglages: { mode: "animateur", bonusToutes: 0, ...reglages } });
  jeu.on("effet", (e) => effets.push(e));
  return { jeu, horloge, effets, voix: () => effets.filter((e) => e.type === "voix").map((e) => e.texte) };
}

const viewer = (pseudo) => ({ id: pseudo, pseudo });

test("reconnaissance des réponses : tolérante mais pas trop", () => {
  assert.ok(contientReponse("ninho", ["Ninho"]));
  assert.ok(contientReponse("C'EST NINHO !!!", ["Ninho"]));
  assert.ok(contientReponse("ninhoo", ["Ninho"]));
  assert.ok(contientReponse("aya nakamra", ["Aya Nakamura"]));
  assert.ok(contientReponse("c'est mbappe", ["Mbappé"]));
  assert.ok(contientReponse("bigflooli", ["Bigflo et Oli"]));
  assert.ok(contientReponse("pac man", ["Pac-Man"]));
  assert.ok(!contientReponse("juliette", ["Jul"]));
  assert.ok(!contientReponse("nina", ["Ninho"]));
  assert.ok(!contientReponse("il est français ?", ["Ninho"]));
});

test("détection des questions", () => {
  assert.ok(estQuestion("il est français ?"));
  assert.ok(estQuestion("est-ce qu'il chante"));
  assert.ok(estQuestion("il a plus de 30 ans"));
  assert.ok(!estQuestion("mdr"));
  assert.ok(!estQuestion("ninho"));
  assert.ok(!estQuestion("??"));
});

test("chaque mystère se reconnaît lui-même et a des indices", () => {
  for (const m of MYSTERES) {
    assert.ok(m.c && m.r, JSON.stringify(m));
    assert.ok(Array.isArray(m.i) && m.i.length >= 2, `indices manquants : ${m.r}`);
    assert.ok(contientReponse(m.r, [m.r, ...(m.a ?? [])]), m.r);
    assert.ok(contientReponse(`c'est ${m.r.toLowerCase()} ?`, [m.r, ...(m.a ?? [])]), m.r);
  }
});

test("les questions courantes ne valident jamais un mystère par erreur", () => {
  const questions = ["il est français ?", "c'est une personne ?", "il a plus de 30 ans ?", "ça se mange ?", "c'est un animal ?", "il joue au foot ?", "elle chante ?", "c'est un objet ?", "mdr", "jsp", "allez", "trop dur"];
  for (const m of MYSTERES) {
    for (const q of questions) {
      assert.ok(!contientReponse(q, [m.r, ...(m.a ?? [])]), `« ${q} » validerait ${m.r}`);
    }
  }
});

test("pas de réponse en double dans la liste", () => {
  const vus = new Set();
  for (const m of MYSTERES) {
    const n = normaliser(m.r);
    assert.ok(!vus.has(n), `doublon : ${m.r}`);
    vus.add(n);
  }
});

test("une bonne réponse : gagnant, puis top 3, puis mystère suivant", () => {
  const { jeu, horloge, voix } = nouveauJeu();
  jeu.demarrer();
  assert.equal(jeu.phase, "jeu");
  jeu.message(viewer("zlena"), "c'est booba ?");
  jeu.message(viewer("axel"), "c'est ninho !");
  assert.equal(jeu.phase, "trouve");
  assert.equal(jeu.etatPublic().trouvePar.pseudo, "axel");
  assert.equal(jeu.etatPublic().reponse, "Ninho");
  assert.ok(voix().some((v) => v.includes("axel") && v.includes("Ninho")));

  horloge.avancer(jeu.r.dureeTrouve);
  jeu.tick();
  assert.equal(jeu.phase, "top3");
  assert.deepEqual(jeu.etatPublic().top3, [{ id: "axel", pseudo: "axel", bonnes: 1 }]);
  assert.ok(voix().some((v) => v.startsWith("Le top 3") && v.includes("axel")));

  horloge.avancer(jeu.r.dureeTop3);
  jeu.tick();
  assert.equal(jeu.phase, "jeu");
});

test("le classement compte les bonnes réponses", () => {
  const { jeu, horloge } = nouveauJeu();
  jeu.demarrer();
  const gagner = (p) => {
    jeu.message(viewer(p), "ninho");
    horloge.avancer(jeu.r.dureeTrouve);
    jeu.tick();
    horloge.avancer(jeu.r.dureeTop3);
    jeu.tick();
  };
  gagner("a");
  gagner("b");
  gagner("b");
  gagner("c");
  gagner("c");
  gagner("c");
  assert.deepEqual(
    jeu.classement().map((j) => [j.pseudo, j.bonnes]),
    [["c", 3], ["b", 2], ["a", 1]],
  );
});

test("les questions vont dans la file de l'animateur, puis au tableau avec la voix", () => {
  const { jeu, voix } = nouveauJeu();
  jeu.demarrer();
  jeu.message(viewer("zlena"), "il est français ?");
  jeu.message(viewer("youss"), "il est français ?"); // doublon ignoré
  jeu.message(viewer("youss"), "mdr");
  const anim = jeu.etatAnimateur();
  assert.equal(anim.attente.length, 1);
  assert.equal(anim.tentatives[0].texte, "mdr");
  jeu.repondre(anim.attente[0].id, "oui");
  assert.equal(jeu.etatPublic().tableau[0].reponse, "oui");
  assert.equal(jeu.etatAnimateur().attente.length, 0);
  assert.ok(voix().some((v) => v.includes("zlena") && v.toLowerCase().includes("oui")));
});

test("l'écran public ne montre jamais la réponse pendant la manche", () => {
  const { jeu } = nouveauJeu();
  jeu.demarrer();
  const json = JSON.stringify(jeu.etatPublic());
  assert.ok(!json.includes("Ninho"));
  assert.ok(!json.includes("Destin"));
  assert.ok(JSON.stringify(jeu.etatAnimateur()).includes("Ninho"));
});

test("une rose révèle une lettre, mais il reste toujours des lettres cachées", () => {
  const { jeu, voix } = nouveauJeu();
  jeu.demarrer();
  const visibles = () => jeu.cases().filter((c) => c.c).length;
  jeu.cadeau(viewer("amy"), { nom: "Rose", pieces: 1, nombre: 1 });
  assert.equal(visibles(), 1);
  assert.ok(voix().some((v) => v.includes("amy")));
  jeu.cadeau(viewer("amy"), { nom: "Rose", pieces: 1, nombre: 50 });
  // Ninho = 5 lettres : on en garde 2 cachées.
  assert.equal(visibles(), 3);
});

test("un cadeau moyen donne un indice écrit et la voix le lit", () => {
  const { jeu, voix } = nouveauJeu();
  jeu.demarrer();
  jeu.cadeau(viewer("orpheus"), { nom: "Donut", pieces: 30, nombre: 1 });
  assert.deepEqual(jeu.etatPublic().indices, ["Essonne"]);
  assert.ok(voix().some((v) => v.includes("orpheus") && v.includes("Essonne")));
});

test("un gros cadeau permet de choisir la catégorie suivante dans le chat", () => {
  const mysteres = [
    { c: "Musique FR", r: "Ninho", i: ["a", "b"] },
    { c: "Animal", r: "Girafe", i: ["a", "b"] },
    { c: "Bouffe", r: "Pizza", i: ["a", "b"] },
  ];
  const { jeu, horloge } = nouveauJeu(mysteres);
  jeu.demarrer();
  jeu.cadeau(viewer("roi"), { nom: "Lion", pieces: 500, nombre: 1 });
  assert.equal(jeu.etatPublic().choixCategorie.pseudo, "roi");
  jeu.message(viewer("roi"), "animal");
  assert.equal(jeu.categorieSuivante, "Animal");
  jeu.revelerReponse();
  horloge.avancer(jeu.r.dureeTrouve);
  jeu.tick();
  assert.equal(jeu.m.reponse, "Girafe");
});

test("cadeau reçu entre deux manches : appliqué au mystère suivant", () => {
  const { jeu, horloge } = nouveauJeu();
  jeu.demarrer();
  jeu.message(viewer("a"), "ninho");
  jeu.cadeau(viewer("b"), { nom: "Rose", pieces: 1, nombre: 1 });
  horloge.avancer(jeu.r.dureeTrouve);
  jeu.tick();
  horloge.avancer(jeu.r.dureeTop3);
  jeu.tick();
  assert.equal(jeu.phase, "jeu");
  assert.equal(jeu.cases().filter((c) => c.c).length, 1);
});

test("la jauge de likes débloque un indice gratuit", () => {
  const { jeu, voix } = nouveauJeu(undefined, { seuilLikes: 100 });
  jeu.demarrer();
  jeu.like(viewer("x"), 60);
  jeu.tick();
  assert.equal(jeu.etatPublic().indices.length, 0);
  jeu.like(viewer("y"), 50);
  jeu.tick();
  assert.equal(jeu.etatPublic().indices.length, 1);
  assert.equal(jeu.likes.jauge, 10);
  assert.ok(voix().some((v) => v.toLowerCase().includes("like")));
});

test("si personne ne trouve : aides automatiques puis réponse donnée", () => {
  const { jeu, horloge } = nouveauJeu();
  jeu.demarrer();
  horloge.avancer(jeu.r.aidesAuto[0]);
  jeu.tick();
  assert.equal(jeu.cases().filter((c) => c.c).length, 1);
  horloge.avancer(jeu.r.dureeMax);
  jeu.tick();
  assert.equal(jeu.phase, "trouve");
  assert.equal(jeu.etatPublic().trouvePar, null);
  horloge.avancer(jeu.r.dureeTrouve);
  jeu.tick();
  assert.equal(jeu.phase, "jeu"); // pas de top 3 sans gagnant
});

test("l'animateur peut valider une réponse mal orthographiée", () => {
  const { jeu } = nouveauJeu();
  jeu.demarrer();
  jeu.message(viewer("nico"), "niinnnhooo");
  const t = jeu.etatAnimateur().tentatives[0];
  jeu.validerTentative(t.id);
  assert.equal(jeu.etatPublic().trouvePar.pseudo, "nico");
});

test("le classement se recharge depuis la sauvegarde", () => {
  const jeu = new Jeu({ mysteres: MYSTERES, classement: [{ id: "a", pseudo: "Amy", bonnes: 4, dernierAt: 1 }] });
  assert.deepEqual(jeu.classement(), [{ id: "a", pseudo: "Amy", bonnes: 4 }]);
});

// ───────────── Mode automatique ─────────────

test("mode auto : premier indice tout de suite, puis lettres et indices tout seuls", () => {
  const { jeu, horloge, voix } = nouveauJeu(undefined, { mode: "auto" });
  jeu.demarrer();
  assert.deepEqual(jeu.etatPublic().indices, ["Essonne"]);
  assert.ok(voix().some((v) => v.includes("Musique FR") && v.includes("Essonne")));
  horloge.avancer(20_000);
  jeu.tick();
  assert.equal(jeu.cases().filter((c) => c.c).length, 1);
  horloge.avancer(15_000);
  jeu.tick();
  assert.deepEqual(jeu.etatPublic().indices, ["Essonne", "Destin"]);
  assert.ok(voix().some((v) => v.includes("Destin")));
});

test("mode auto : les questions ne vont pas dans une file, les essais ratés s'affichent", () => {
  const { jeu } = nouveauJeu(undefined, { mode: "auto" });
  jeu.demarrer();
  jeu.message(viewer("zlena"), "il est français ?");
  jeu.message(viewer("axel"), "booba");
  jeu.message(viewer("x"), "espèce de connard");
  assert.equal(jeu.etatAnimateur().attente.length, 0);
  assert.deepEqual(jeu.etatPublic().essais.map((e) => e.texte), ["booba"]);
});

test("mode auto : alerte 15 s puis réponse donnée au bout de 2 min", () => {
  const { jeu, horloge, voix } = nouveauJeu(undefined, { mode: "auto" });
  jeu.demarrer();
  horloge.avancer(106_000);
  jeu.tick();
  assert.ok(voix().some((v) => v.includes("quinze secondes")));
  horloge.avancer(14_000);
  jeu.tick();
  assert.equal(jeu.phase, "trouve");
  assert.equal(jeu.etatPublic().reponse, "Ninho");
});

test("mode auto : « tu brûles ! » quand on est presque bon", () => {
  const { jeu, voix } = nouveauJeu([{ c: "Musique FR", r: "Aya Nakamura", i: ["a", "b"] }], { mode: "auto" });
  jeu.demarrer();
  jeu.message(viewer("amy"), "aya nkmra");
  assert.equal(jeu.phase, "jeu");
  assert.ok(voix().some((v) => v.includes("amy")));
});

test("manche bonus : tous les 5 mystères, la bonne réponse compte double", () => {
  const { jeu, horloge } = nouveauJeu(undefined, { mode: "auto", bonusToutes: 5 });
  jeu.demarrer();
  for (let k = 1; k < 5; k++) {
    assert.equal(jeu.etatPublic().bonus, false);
    jeu.passer();
  }
  assert.equal(jeu.etatPublic().bonus, true);
  jeu.message(viewer("amy"), "ninho");
  assert.equal(jeu.classement()[0].bonnes, 2);
  horloge.avancer(1);
});
