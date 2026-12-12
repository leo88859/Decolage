// Faux viewers pour tester le jeu sans être en live.

const PSEUDOS = [
  "zlena", "axel_mly12", "youss", "marinabgt4", "nicoscuba", "Thoum", "lea.prv", "kenzo_93", "ines🌸", "rayan.off",
  "manon_lbt", "sofiane13", "camille.x", "nathan_ff", "jade_sky", "mehdi.wav", "lou_lou", "enzo.gtr", "sarah💫", "hugo_pz",
  "maeva_k", "ilyes", "chloe.rose", "adam_59", "emma.lfr", "yanis_lg", "lina.mrs", "theo_dz", "nour.b", "lucas_77",
];

const QUESTIONS = [
  "il est français ?", "c'est une personne ?", "il est vivant ?", "elle est connue ?", "il a plus de 30 ans ?",
  "ça se mange ?", "c'est un animal ?", "il fait de la musique ?", "il est sur YouTube ?", "il joue au foot ?",
  "c'est un objet ?", "ça coûte cher ?", "il est de Paris ?", "c'est un personnage de manga ?", "il est grand ?",
  "c'est un homme ?", "ça vole ?", "on en a tous chez nous ?", "il est marié ?", "il a des lunettes ?",
  "c'est en Europe ?", "il est noir ?", "c'est sucré ?", "il est blond ?", "c'est dans un jeu vidéo ?",
  "il a gagné un prix ?", "c'est rose ?", "il vit dans l'eau ?", "elle chante ?", "ça se trouve dans une cuisine ?",
];

const MAUVAISES = ["ninho", "jul", "mbappé", "naruto", "pizza", "girafe", "squeezie", "mario", "c'est qui ??", "jsp", "aya", "le cap", "goku", "booba", "mdr"];

const CADEAUX = {
  rose: { nom: "Rose", pieces: 1 },
  moyen: { nom: "Donut", pieces: 30 },
  gros: { nom: "Lion", pieces: 500 },
};

export class Simulateur {
  constructor(jeu, hasard = Math.random) {
    this.jeu = jeu;
    this.hasard = hasard;
    this.minuteur = null;
  }

  viewer() {
    const p = PSEUDOS[Math.floor(this.hasard() * PSEUDOS.length)];
    return { id: "sim_" + p, pseudo: p };
  }

  pick(liste) {
    return liste[Math.floor(this.hasard() * liste.length)];
  }

  action(type, { pseudo, texte } = {}) {
    const v = pseudo ? { id: "sim_" + pseudo, pseudo } : this.viewer();
    switch (type) {
      case "message":
        return this.jeu.message(v, texte ?? "");
      case "question":
        return this.jeu.message(v, this.pick(QUESTIONS));
      case "bonne":
        return this.jeu.m && this.jeu.message(v, "c'est " + this.jeu.m.reponse.toLowerCase() + " !");
      case "mauvaise":
        return this.jeu.message(v, this.pick(MAUVAISES));
      case "likes":
        return this.jeu.like(v, 50);
      case "rose":
        return this.jeu.cadeau(v, { ...CADEAUX.rose, nombre: 1 });
      case "roses5":
        return this.jeu.cadeau(v, { ...CADEAUX.rose, nombre: 5 });
      case "moyen":
        return this.jeu.cadeau(v, { ...CADEAUX.moyen, nombre: 1 });
      case "gros":
        return this.jeu.cadeau(v, { ...CADEAUX.gros, nombre: 1 });
      case "follow":
        return this.jeu.follow(v);
      case "arrivee":
        return this.jeu.arrivee(v);
      default:
    }
  }

  /** Mode « live animé » : des faux viewers écrivent, likent et offrent tout seuls. */
  demarrerBots() {
    if (this.minuteur) return;
    this.minuteur = setInterval(() => {
      const x = this.hasard();
      if (x < 0.35) this.action("question");
      else if (x < 0.7) this.action("mauvaise");
      else if (x < 0.9) this.action("likes");
      else if (x < 0.95) this.action("arrivee");
      else if (x < 0.985) this.action("rose");
      else this.action(this.hasard() < 0.5 ? "bonne" : "moyen");
    }, 1200);
  }

  arreterBots() {
    clearInterval(this.minuteur);
    this.minuteur = null;
  }

  get botsActifs() {
    return !!this.minuteur;
  }
}
