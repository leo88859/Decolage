// Moteur du jeu « C'est qui ? ». Aucune dépendance réseau : tout est testable.
// Événements émis :
//   "change"  → l'état a changé (le serveur renvoie l'état aux écrans)
//   "effet"   → { type: "voix", texte, priorite } | { type: "son", nom } | { type: "toast", texte, style }

import { EventEmitter } from "node:events";
import { normaliser, contientReponse, estQuestion, estProche, affichable, pseudoPropre, couper } from "./texte.js";
import { phrase } from "./voix.js";

export const REGLAGES_PAR_DEFAUT = {
  // "auto" : tout se fait seul (indices et lettres arrivent avec le temps), personne n'a besoin d'animer.
  // "animateur" : le chat pose des questions oui/non et quelqu'un y répond depuis l'écran animateur.
  mode: "auto",
  // Mode auto : à quel moment arrive chaque aide (en ms depuis le début du mystère).
  deroulement: [
    { t: 0, type: "indice" },
    { t: 20_000, type: "lettre" },
    { t: 35_000, type: "indice" },
    { t: 50_000, type: "lettre" },
    { t: 65_000, type: "indice" },
    { t: 80_000, type: "lettre" },
    { t: 92_000, type: "lettre" },
    { t: 104_000, type: "lettre" },
  ],
  dureeMaxAuto: 120_000, // mode auto : réponse donnée au bout de 2 min
  bonusToutes: 5, // une manche bonus (points ×2) tous les 5 mystères
  delaiBrule: 12_000, // pas plus d'un « tu brûles ! » toutes les 12 s
  seuilLikes: 200, // likes pour un indice gratuit
  dureeMax: 180_000, // mode animateur : au-delà, la réponse est donnée
  aidesAuto: [90_000, 120_000, 150_000], // lettres offertes si ça bloque
  dureeTrouve: 6_000, // écran « trouvé »
  dureeTop3: 7_000, // écran « top 3 »
  delaiRappel: 55_000, // la voix rappelle les règles quand c'est calme
  bienvenueToutes: 30_000, // pas plus d'un « bienvenue » toutes les 30 s
  cadeauIndiceMin: 10, // pièces : à partir de là, un indice écrit
  grosCadeauMin: 100, // pièces : indice + lettre + choix de la catégorie
  questionsParJoueur: 2, // questions en attente max par viewer
  questionsMax: 40, // taille max de la file d'attente
};

const LETTRE = /[\p{L}\p{N}]/u;

function melanger(liste, hasard) {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

export class Jeu extends EventEmitter {
  constructor({ mysteres, classement = [], reglages = {}, maintenant = Date.now, hasard = Math.random }) {
    super();
    if (!mysteres?.length) throw new Error("Aucun mystère chargé");
    this.mysteres = mysteres;
    this.r = { ...REGLAGES_PAR_DEFAUT, ...reglages };
    this.maintenant = maintenant;
    this.hasard = hasard;
    this.categories = [...new Set(mysteres.map((m) => m.c))];
    this.pioche = [];
    this.joueurs = new Map();
    for (const j of classement) {
      if (j?.id) this.joueurs.set(j.id, { id: j.id, pseudo: j.pseudo, bonnes: j.bonnes | 0, dernierAt: j.dernierAt | 0 });
    }
    this.likes = { total: 0, jauge: 0 };
    this.attente = [];
    this.tableau = [];
    this.tentatives = [];
    this.nbTentatives = 0;
    this.prochainId = 1;
    this.categorieSuivante = null;
    this.choixCategorie = null; // { id, pseudo }
    this.bonusEnAttente = { lettres: 0, indices: 0 };
    this.dernierRappel = 0;
    this.derniereBienvenue = 0;
    this.indiceGratuitSuivant = "indice";
    this.phase = "attente"; // attente | jeu | trouve | top3
    this.m = null;
    this.numeroManche = 0;
    this.dernierBrule = 0;
    this.essais = []; // derniers essais ratés affichables à l'écran
  }

  get auto() {
    return this.r.mode === "auto";
  }

  duree() {
    return this.auto ? this.r.dureeMaxAuto : this.r.dureeMax;
  }

  // ───────────── Outils internes ─────────────

  voix(texte, priorite = "normale") {
    if (texte) this.emit("effet", { type: "voix", texte, priorite });
  }
  son(nom) {
    this.emit("effet", { type: "son", nom });
  }
  toast(texte, style = "info") {
    this.emit("effet", { type: "toast", texte, style });
  }
  change() {
    this.emit("change");
  }

  joueur({ id, pseudo }) {
    const cle = String(id || pseudo || "anonyme");
    let j = this.joueurs.get(cle);
    if (!j) {
      j = { id: cle, pseudo: pseudoPropre(pseudo || id), bonnes: 0, dernierAt: 0 };
      this.joueurs.set(cle, j);
    } else if (pseudo) {
      j.pseudo = pseudoPropre(pseudo);
    }
    return j;
  }

  positionsLettres() {
    return [...this.m.reponse].map((c, i) => (LETTRE.test(c) ? i : -1)).filter((i) => i >= 0);
  }

  /** Nombre de lettres qu'on peut encore révéler (on en garde toujours ~30 % cachées). */
  lettresRevelables() {
    const pos = this.positionsLettres();
    const garder = Math.max(1, Math.ceil(pos.length * 0.3));
    return Math.max(0, pos.length - garder - this.m.revelees.size);
  }

  revelerLettre() {
    if (!this.m || this.lettresRevelables() <= 0) return false;
    const cachees = this.positionsLettres().filter((i) => !this.m.revelees.has(i));
    const i = cachees[Math.floor(this.hasard() * cachees.length)];
    this.m.revelees.add(i);
    this.son("lettre");
    return true;
  }

  revelerIndice() {
    if (!this.m || this.m.indicesReveles >= this.m.i.length) return null;
    const texte = this.m.i[this.m.indicesReveles];
    this.m.indicesReveles++;
    this.son("indice");
    return texte;
  }

  classement() {
    return [...this.joueurs.values()]
      .filter((j) => j.bonnes > 0)
      .sort((a, b) => b.bonnes - a.bonnes || a.dernierAt - b.dernierAt)
      .map(({ id, pseudo, bonnes }) => ({ id, pseudo, bonnes }));
  }

  piocher() {
    if (this.categorieSuivante) {
      const cat = this.categorieSuivante;
      this.categorieSuivante = null;
      const dispo = this.mysteres.filter((m) => m.c === cat && m !== this.m?.source);
      if (dispo.length) {
        const choisi = dispo[Math.floor(this.hasard() * dispo.length)];
        this.pioche = this.pioche.filter((m) => m !== choisi);
        return choisi;
      }
    }
    if (!this.pioche.length) this.pioche = melanger(this.mysteres, this.hasard);
    // Évite deux fois de suite la même catégorie quand c'est possible.
    const idx = this.pioche.findIndex((m) => m.c !== this.m?.c);
    return this.pioche.splice(idx >= 0 ? idx : 0, 1)[0];
  }

  // ───────────── Déroulé d'une manche ─────────────

  demarrer() {
    if (this.phase !== "attente") return;
    this.voix(phrase(this.auto ? "bienvenueLiveAuto" : "bienvenueLive", {}, this.hasard), "haute");
    this.nouveauMystere({ annonce: true });
  }

  nouveauMystere({ annonce = true } = {}) {
    const source = this.piocher();
    this.m = {
      source,
      c: source.c,
      reponse: source.r,
      alias: source.a ?? [],
      i: source.i ?? [],
      revelees: new Set(),
      indicesReveles: 0,
      debut: this.maintenant(),
      aidesDonnees: 0,
      etape: 0,
      alerte: false,
      trouvePar: null,
      bonus: false,
    };
    this.numeroManche++;
    this.m.bonus = this.r.bonusToutes > 0 && this.numeroManche % this.r.bonusToutes === 0;
    this.essais = [];
    this.phase = "jeu";
    this.phaseFin = 0;
    this.attente = [];
    this.tableau = [];
    this.tentatives = [];
    this.nbTentatives = 0;
    if (this.m.bonus) {
      this.voix(phrase("bonus", {}, this.hasard), "haute");
      this.toast("⭐ MANCHE BONUS : points ×2 !", "gros");
    }
    if (this.auto) {
      // Le premier indice tombe tout de suite, la voix le lit avec l'annonce.
      let premier = null;
      while (this.m.etape < this.r.deroulement.length && this.r.deroulement[this.m.etape].t <= 0) {
        const pas = this.r.deroulement[this.m.etape++];
        if (pas.type === "indice") premier = this.revelerIndice() ?? premier;
        else this.revelerLettre();
      }
      if (annonce) {
        this.voix(
          premier ? phrase("debutAuto", { categorie: source.c, indice: premier }, this.hasard) : phrase("debutAutoSansIndice", { categorie: source.c }, this.hasard),
          "haute",
        );
      }
    } else if (annonce) {
      this.voix(phrase("debutManche", { categorie: source.c }, this.hasard), "haute");
    }
    this.son("nouveau");
    // Cadeaux reçus pendant l'écran de fin : ils comptent pour cette manche.
    while (this.bonusEnAttente.indices > 0) {
      this.bonusEnAttente.indices--;
      if (!this.revelerIndice()) this.revelerLettre();
    }
    while (this.bonusEnAttente.lettres > 0) {
      this.bonusEnAttente.lettres--;
      this.revelerLettre();
    }
    this.change();
  }

  trouver(j) {
    j.bonnes += this.m.bonus ? 2 : 1;
    j.dernierAt = this.maintenant();
    this.m.trouvePar = { id: j.id, pseudo: j.pseudo };
    this.phase = "trouve";
    this.phaseFin = this.maintenant() + this.r.dureeTrouve;
    this.attente = [];
    this.voix(phrase("trouve", { pseudo: j.pseudo, reponse: this.m.reponse }, this.hasard), "haute");
    this.son("trouve");
    this.emit("classement");
    this.change();
  }

  revelerReponse() {
    if (this.phase !== "jeu") return;
    this.phase = "trouve";
    this.phaseFin = this.maintenant() + this.r.dureeTrouve;
    this.attente = [];
    this.voix(phrase("personne", { reponse: this.m.reponse }, this.hasard), "haute");
    this.son("rate");
    this.change();
  }

  passer() {
    if (this.phase === "attente") return this.demarrer();
    this.nouveauMystere();
  }

  annoncerTop3() {
    const top = this.classement().slice(0, 3);
    if (!top.length) return;
    const ordinal = ["Premier", "Deuxième", "Troisième"];
    const morceaux = top.map(
      (j, k) => `${ordinal[k]} : ${j.pseudo}, avec ${j.bonnes} bonne${j.bonnes > 1 ? "s" : ""} réponse${j.bonnes > 1 ? "s" : ""}.`,
    );
    this.voix(`Le top 3 ! ${morceaux.join(" ")}`, "haute");
  }

  /** À appeler régulièrement (toutes les 250 ms par exemple). */
  tick() {
    const t = this.maintenant();
    // Le choix de catégorie offert par un gros cadeau expire au bout d'une minute.
    if (this.choixCategorie && t - this.choixCategorie.at > 60_000) {
      this.choixCategorie = null;
      this.change();
    }
    if (this.phase === "trouve" && t >= this.phaseFin) {
      if (this.m.trouvePar) {
        this.phase = "top3";
        this.phaseFin = t + this.r.dureeTop3;
        this.annoncerTop3();
        this.son("podium");
        this.change();
      } else {
        this.nouveauMystere();
      }
      return;
    }
    if (this.phase === "top3" && t >= this.phaseFin) {
      this.nouveauMystere();
      return;
    }
    if (this.phase !== "jeu") return;

    const ecoule = t - this.m.debut;
    // Jauge de likes pleine → indice gratuit.
    if (this.likes.jauge >= this.r.seuilLikes) {
      this.likes.jauge -= this.r.seuilLikes;
      let ok = false;
      if (this.indiceGratuitSuivant === "indice") ok = !!this.revelerIndice();
      if (!ok) ok = this.revelerLettre();
      if (!ok) ok = !!this.revelerIndice();
      this.indiceGratuitSuivant = this.indiceGratuitSuivant === "indice" ? "lettre" : "indice";
      this.voix(phrase("jaugeLikes", {}, this.hasard), "haute");
      this.toast("❤️ Jauge de likes pleine : indice gratuit !", "likes");
      this.change();
    }
    if (this.auto) {
      // Mode auto : indices et lettres arrivent tout seuls.
      while (this.m.etape < this.r.deroulement.length && ecoule >= this.r.deroulement[this.m.etape].t) {
        const pas = this.r.deroulement[this.m.etape++];
        let ind = null;
        if (pas.type === "indice") ind = this.revelerIndice();
        if (ind) {
          this.voix(phrase("indiceAuto", { n: this.m.indicesReveles, indice: ind }, this.hasard), "haute");
        } else if (this.revelerLettre() && this.m.etape % 2 === 0) {
          this.voix(phrase("lettreAuto", {}, this.hasard));
        }
        this.change();
      }
    } else {
      // Mode animateur : aides si personne ne trouve.
      const aide = this.r.aidesAuto[this.m.aidesDonnees];
      if (aide !== undefined && ecoule >= aide) {
        this.m.aidesDonnees++;
        if (this.revelerLettre()) {
          this.voix(phrase("aideAuto", {}, this.hasard));
          this.change();
        }
      }
    }
    if (!this.m.alerte && this.duree() - ecoule <= 15_000) {
      this.m.alerte = true;
      this.voix(phrase("alerte15", {}, this.hasard), "haute");
    }
    if (ecoule >= this.duree()) {
      this.revelerReponse();
      return;
    }
    // Rappels de la voix quand c'est calme.
    if (t - this.dernierRappel >= this.r.delaiRappel && ecoule > 15_000) {
      this.dernierRappel = t;
      const reste = this.r.seuilLikes - this.likes.jauge;
      this.voix(phrase(this.auto ? "rappelsAuto" : "rappels", { reste, seuil: this.r.seuilLikes }, this.hasard), "basse");
    }
  }

  // ───────────── Ce qui arrive du chat ─────────────

  message(auteur, texte) {
    const j = this.joueur(auteur);
    const brut = String(texte ?? "").trim();
    if (!brut) return;

    if (this.choixCategorie?.id === j.id) {
      const n = normaliser(brut);
      const cat = this.categories.find((c) => n.includes(normaliser(c)) || normaliser(c).includes(n));
      if (cat && n.length >= 3) {
        this.categorieSuivante = cat;
        this.choixCategorie = null;
        this.voix(phrase("categorieChoisie", { pseudo: j.pseudo, categorie: cat }, this.hasard), "haute");
        this.toast(`👑 ${j.pseudo} a choisi : ${cat}`, "gros");
        this.change();
        return;
      }
    }

    if (this.phase !== "jeu") return;

    if (contientReponse(brut, [this.m.reponse, ...this.m.alias])) {
      this.trouver(j);
      return;
    }

    if (!this.auto && estQuestion(brut)) {
      const n = normaliser(brut);
      if (this.attente.some((q) => q.norm === n) || this.tableau.some((q) => q.norm === n)) return;
      if (this.attente.filter((q) => q.auteurId === j.id).length >= this.r.questionsParJoueur) return;
      this.attente.push({ id: this.prochainId++, texte: couper(brut, 100), norm: n, auteurId: j.id, pseudo: j.pseudo, at: this.maintenant() });
      if (this.attente.length > this.r.questionsMax) this.attente.shift();
      this.change();
      return;
    }

    // Tentative ratée (ou message quelconque) : gardée pour l'animateur.
    this.nbTentatives++;
    if (affichable(brut) && !brut.includes("?")) {
      this.essais.unshift({ id: this.prochainId, texte: brut, pseudo: j.pseudo });
      this.essais.length = Math.min(this.essais.length, 6);
    }
    const t = this.maintenant();
    if (t - this.dernierBrule >= this.r.delaiBrule && estProche(brut, [this.m.reponse, ...this.m.alias])) {
      this.dernierBrule = t;
      this.voix(phrase("brule", { pseudo: j.pseudo }, this.hasard));
    }
    this.tentatives.unshift({ id: this.prochainId++, texte: couper(brut, 60), auteurId: j.id, pseudo: j.pseudo });
    this.tentatives.length = Math.min(this.tentatives.length, 15);
    this.change();
  }

  like(auteur, nombre = 1) {
    const n = Math.max(0, Math.min(Number(nombre) || 0, 1000));
    if (!n) return;
    this.joueur(auteur);
    this.likes.total += n;
    this.likes.jauge = Math.min(this.likes.jauge + n, this.r.seuilLikes * 3);
    this.change();
  }

  /** cadeau : { nom, pieces (prix unitaire), nombre } */
  cadeau(auteur, { nom = "cadeau", pieces = 1, nombre = 1 } = {}) {
    const j = this.joueur(auteur);
    const unite = Math.max(1, Number(pieces) || 1);
    const qte = Math.max(1, Math.min(Number(nombre) || 1, 99));
    const enJeu = this.phase === "jeu";

    if (unite >= this.r.grosCadeauMin) {
      for (let k = 0; k < qte; k++) {
        if (enJeu) {
          if (!this.revelerIndice()) this.revelerLettre();
          this.revelerLettre();
        } else {
          this.bonusEnAttente.indices++;
          this.bonusEnAttente.lettres++;
        }
      }
      this.choixCategorie = { id: j.id, pseudo: j.pseudo, at: this.maintenant() };
      this.voix(phrase("grosCadeau", { pseudo: j.pseudo }, this.hasard), "haute");
      this.toast(`👑 ${j.pseudo} : ${nom} → indice + lettre + catégorie !`, "gros");
      this.son("gros");
    } else if (unite >= this.r.cadeauIndiceMin) {
      let dernierIndice = null;
      for (let k = 0; k < qte; k++) {
        if (enJeu) {
          const ind = this.revelerIndice();
          if (ind) dernierIndice = ind;
          else this.revelerLettre();
        } else {
          this.bonusEnAttente.indices++;
        }
      }
      if (dernierIndice) this.voix(phrase("cadeauMoyen", { pseudo: j.pseudo, indice: dernierIndice }, this.hasard), "haute");
      else if (enJeu) this.voix(phrase("cadeauMoyenSansIndice", { pseudo: j.pseudo }, this.hasard), "haute");
      else this.voix(`Merci ${j.pseudo} ! Ton indice sera pour le prochain mystère !`, "haute");
      this.toast(`💡 ${j.pseudo} : ${nom} → indice !`, "moyen");
      this.son("cadeau");
    } else {
      let donnees = 0;
      for (let k = 0; k < qte; k++) {
        if (enJeu) {
          if (this.revelerLettre()) donnees++;
        } else {
          this.bonusEnAttente.lettres++;
          donnees++;
        }
      }
      if (!enJeu) this.voix(`Merci ${j.pseudo} ! Ta lettre sera pour le prochain mystère !`);
      else if (donnees === 0) this.voix(phrase("lettresMax", { pseudo: j.pseudo }, this.hasard));
      else if (qte > 1) this.voix(phrase("roses", { pseudo: j.pseudo, n: qte }, this.hasard));
      else this.voix(phrase("rose", { pseudo: j.pseudo }, this.hasard));
      this.toast(`🌹 ${j.pseudo} : ${qte > 1 ? qte + " × " : ""}${nom} → ${donnees > 1 ? donnees + " lettres" : "lettre"} !`, "rose");
      this.son("cadeau");
    }
    this.change();
  }

  follow(auteur) {
    const j = this.joueur(auteur);
    this.voix(phrase("follow", { pseudo: j.pseudo }, this.hasard));
    this.toast(`➕ ${j.pseudo} s'est abonné`, "info");
  }

  partage(auteur) {
    const j = this.joueur(auteur);
    this.voix(phrase("partage", { pseudo: j.pseudo }, this.hasard), "basse");
  }

  arrivee(auteur) {
    const t = this.maintenant();
    if (t - this.derniereBienvenue < this.r.bienvenueToutes) return;
    this.derniereBienvenue = t;
    const j = this.joueur(auteur);
    this.voix(phrase("bienvenue", { pseudo: j.pseudo }, this.hasard), "basse");
  }

  // ───────────── Actions de l'animateur ─────────────

  repondre(idQuestion, valeur) {
    const k = this.attente.findIndex((q) => q.id === Number(idQuestion));
    if (k < 0) return;
    const [q] = this.attente.splice(k, 1);
    const rep = valeur === "oui" ? "oui" : valeur === "non" ? "non" : "jsp";
    this.tableau.unshift({ ...q, reponse: rep });
    this.tableau.length = Math.min(this.tableau.length, 10);
    const type = rep === "oui" ? "reponseOui" : rep === "non" ? "reponseNon" : "reponseJsp";
    const question = /[?!.]$/.test(q.texte) ? q.texte : q.texte + " ?";
    this.voix(phrase(type, { pseudo: q.pseudo, question }, this.hasard), "haute");
    this.son(rep);
    this.change();
  }

  ignorer(idQuestion) {
    this.attente = this.attente.filter((q) => q.id !== Number(idQuestion));
    this.change();
  }

  validerTentative(idTentative) {
    if (this.phase !== "jeu") return;
    const t = this.tentatives.find((x) => x.id === Number(idTentative));
    if (t) this.trouver(this.joueur({ id: t.auteurId, pseudo: t.pseudo }));
  }

  donnerLettre() {
    if (this.phase === "jeu" && this.revelerLettre()) this.change();
  }

  donnerIndice() {
    if (this.phase !== "jeu") return;
    const ind = this.revelerIndice();
    if (ind) {
      this.voix(`Indice : ${ind}`, "haute");
      this.change();
    }
  }

  choisirCategorie(cat) {
    this.categorieSuivante = this.categories.includes(cat) ? cat : null;
    this.change();
  }

  remettreClassementAZero() {
    for (const j of this.joueurs.values()) j.bonnes = 0;
    this.emit("classement");
    this.change();
  }

  // ───────────── États envoyés aux écrans ─────────────

  cases() {
    if (!this.m) return [];
    const montrerTout = this.phase === "trouve" || this.phase === "top3";
    return [...this.m.reponse].map((c, i) => {
      if (c === " ") return { t: "espace" };
      if (!LETTRE.test(c)) return { t: "signe", c };
      const visible = montrerTout || this.m.revelees.has(i);
      return { t: "lettre", c: visible ? c.toUpperCase() : null, revelee: this.m.revelees.has(i) };
    });
  }

  etatPublic() {
    const fin = this.phase === "trouve" || this.phase === "top3";
    return {
      phase: this.phase,
      categorie: this.m?.c ?? null,
      cases: this.cases(),
      indices: this.m ? this.m.i.slice(0, this.m.indicesReveles) : [],
      nbIndices: this.m?.i.length ?? 0,
      tableau: this.tableau.slice(0, 6).map(({ id, texte, pseudo, reponse }) => ({ id, texte, pseudo, reponse })),
      enAttente: this.attente.length,
      nbTentatives: this.nbTentatives,
      classement: this.classement().slice(0, 5),
      top3: this.phase === "top3" ? this.classement().slice(0, 3) : null,
      trouvePar: fin ? this.m?.trouvePar ?? null : null,
      reponse: fin ? this.m?.reponse ?? null : null,
      likes: { jauge: Math.min(this.likes.jauge, this.r.seuilLikes), seuil: this.r.seuilLikes, total: this.likes.total },
      chrono: this.m && this.phase === "jeu" ? { debut: this.m.debut, max: this.duree(), maintenant: this.maintenant() } : null,
      mode: this.r.mode,
      bonus: !!this.m?.bonus,
      numeroManche: this.numeroManche,
      essais: this.essais.slice(0, 4).map(({ id, texte, pseudo }) => ({ id, texte, pseudo })),
      choixCategorie: this.choixCategorie ? { pseudo: this.choixCategorie.pseudo, categories: this.categories } : null,
      categorieSuivante: this.categorieSuivante,
      reglages: { cadeauIndiceMin: this.r.cadeauIndiceMin, grosCadeauMin: this.r.grosCadeauMin },
    };
  }

  etatAnimateur() {
    return {
      ...this.etatPublic(),
      secret: this.m
        ? {
            reponse: this.m.reponse,
            alias: this.m.alias,
            indices: this.m.i.map((texte, k) => ({ texte, revele: k < this.m.indicesReveles })),
            lettresRevelables: this.lettresRevelables(),
          }
        : null,
      attente: this.attente.map(({ id, texte, pseudo }) => ({ id, texte, pseudo })),
      tentatives: this.tentatives.slice(0, 12).map(({ id, texte, pseudo }) => ({ id, texte, pseudo })),
      categories: this.categories,
      nbMysteres: this.mysteres.length,
      nbJoueurs: this.joueurs.size,
    };
  }

  exporterClassement() {
    return [...this.joueurs.values()].filter((j) => j.bonnes > 0);
  }
}
