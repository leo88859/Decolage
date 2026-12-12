// Voix naturelles (voix neuronales Microsoft « Lecture à voix haute » d'Edge), gratuites et sans clé.
// Le serveur fabrique le MP3 de chaque phrase du jeu ; l'écran du jeu le joue.
// Service non officiel : s'il ne répond pas, l'écran du jeu reprend la voix du téléphone.

export const VOIX_NATURELLES = {
  henri: { nom: "fr-FR-HenriNeural", libelle: "Henri — homme, énergique" },
  remy: { nom: "fr-FR-RemyMultilingualNeural", libelle: "Rémy — homme, naturel" },
  denise: { nom: "fr-FR-DeniseNeural", libelle: "Denise — femme, claire" },
  vivienne: { nom: "fr-FR-VivienneMultilingualNeural", libelle: "Vivienne — femme, naturelle" },
};

const echapperXml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);

/** Synthèse réelle avec la bibliothèque msedge-tts (chargée à la demande). */
async function synthetiserEdge(texte, voix, { vitesse = 0, hauteur = 0 } = {}) {
  const mod = await import("msedge-tts");
  const { MsEdgeTTS, OUTPUT_FORMAT } = mod.MsEdgeTTS ? mod : mod.default;
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 8000, synthesisTimeoutMs: 15000 });
  try {
    await tts.setMetadata(voix, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(echapperXml(texte), {
      rate: `${vitesse >= 0 ? "+" : ""}${vitesse}%`,
      pitch: `${hauteur >= 0 ? "+" : ""}${hauteur}Hz`,
    });
    const morceaux = [];
    await new Promise((ok, ko) => {
      audioStream.on("data", (d) => morceaux.push(d));
      audioStream.on("close", ok);
      audioStream.on("end", ok);
      audioStream.on("error", ko);
    });
    const mp3 = Buffer.concat(morceaux);
    if (!mp3.length) throw new Error("Audio vide");
    return mp3;
  } finally {
    try {
      tts.close();
    } catch {
      /* déjà fermée */
    }
  }
}

export class VoixNeurale {
  constructor({ synthetiser = synthetiserEdge, tailleCache = 300 } = {}) {
    this.synthetiser = synthetiser;
    this.tailleCache = tailleCache;
    this.phrases = new Map(); // id → texte (seules les phrases du jeu peuvent être lues)
    this.cache = new Map(); // clé → Promise<Buffer>
    this.prochainId = 1;
    this.echecs = 0;
  }

  /** Enregistre une phrase du jeu et renvoie son numéro. */
  enregistrer(texte) {
    const id = this.prochainId++;
    this.phrases.set(id, String(texte).slice(0, 400));
    if (this.phrases.size > this.tailleCache) this.phrases.delete(this.phrases.keys().next().value);
    return id;
  }

  /** MP3 d'une phrase enregistrée, ou null si inconnue. Les échecs sont renvoyés en exception. */
  async audio(id, cleVoix = "henri", { vitesse = 0, hauteur = 0 } = {}) {
    const texte = this.phrases.get(Number(id));
    if (!texte) return null;
    const voix = (VOIX_NATURELLES[cleVoix] ?? VOIX_NATURELLES.henri).nom;
    const v = Math.max(-30, Math.min(40, Math.round(Number(vitesse) || 0)));
    const h = Math.max(-20, Math.min(20, Math.round(Number(hauteur) || 0)));
    const cle = `${voix}|${v}|${h}|${texte}`;
    let p = this.cache.get(cle);
    if (!p) {
      p = this.synthetiser(texte, voix, { vitesse: v, hauteur: h });
      this.cache.set(cle, p);
      if (this.cache.size > this.tailleCache) this.cache.delete(this.cache.keys().next().value);
      p.then(
        () => (this.echecs = 0),
        () => {
          this.cache.delete(cle);
          this.echecs++;
        },
      );
    }
    return p;
  }
}
