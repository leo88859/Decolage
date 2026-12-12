// Branchement sur un live TikTok via la bibliothèque non officielle « tiktok-live-connector ».
// Transforme les événements TikTok en appels simples : onMessage, onLike, onCadeau, onFollow, onPartage, onArrivee.

import { TikTokLiveConnection, WebcastEvent, ControlEvent } from "tiktok-live-connector";

function auteurDe(data) {
  const u = data?.user ?? {};
  const pseudoTikTok = u.uniqueId || u.displayId || "";
  return {
    id: String(pseudoTikTok || u.userId || u.id || "inconnu"),
    pseudo: u.nickname || pseudoTikTok || "Anonyme",
  };
}

export class ConnexionTikTok {
  constructor(handlers, { journal = console.log } = {}) {
    this.h = handlers;
    this.journal = journal;
    this.connexion = null;
    this.statut = { etat: "deconnecte", pseudo: null, erreur: null };
  }

  majStatut(maj) {
    this.statut = { ...this.statut, ...maj };
    this.h.onStatut?.(this.statut);
  }

  async connecter(pseudo, { cleApi } = {}) {
    await this.deconnecter();
    const nom = String(pseudo || "").trim().replace(/^@/, "");
    if (!nom) throw new Error("Pseudo TikTok manquant");
    this.majStatut({ etat: "connexion", pseudo: nom, erreur: null });

    const options = { enableExtendedGiftInfo: true, processInitialData: false };
    if (cleApi) options.apiKey = cleApi;
    const c = new TikTokLiveConnection(nom, options);
    this.connexion = c;

    c.on(WebcastEvent.CHAT, (d) => this.h.onMessage?.(auteurDe(d), d.comment ?? ""));
    c.on(WebcastEvent.LIKE, (d) => this.h.onLike?.(auteurDe(d), d.likeCount ?? d.count ?? 1));
    c.on(WebcastEvent.GIFT, (d) => {
      const g = d.gift ?? d.giftDetails ?? {};
      const ext = d.extendedGiftInfo ?? {};
      const enSerie = (g.type ?? ext.type) === 1;
      // Les cadeaux « en série » (roses…) envoient plusieurs événements : on attend la fin de la série.
      if (enSerie && !d.repeatEnd) return;
      this.h.onCadeau?.(auteurDe(d), {
        nom: g.name || ext.name || d.giftName || "cadeau",
        pieces: g.diamondCount ?? ext.diamond_count ?? d.diamondCount ?? 1,
        nombre: d.repeatCount || 1,
      });
    });
    c.on(WebcastEvent.FOLLOW, (d) => this.h.onFollow?.(auteurDe(d)));
    c.on(WebcastEvent.SHARE, (d) => this.h.onPartage?.(auteurDe(d)));
    c.on(WebcastEvent.MEMBER, (d) => this.h.onArrivee?.(auteurDe(d)));
    c.on(WebcastEvent.STREAM_END, () => this.majStatut({ etat: "deconnecte", erreur: "Le live est terminé" }));
    c.on(ControlEvent.DISCONNECTED, () => {
      if (this.connexion === c) this.majStatut({ etat: "deconnecte" });
    });
    c.on(ControlEvent.ERROR, (e) => this.journal("[TikTok] erreur :", e?.message ?? e));

    try {
      const etat = await c.connect();
      this.majStatut({ etat: "connecte", erreur: null, roomId: etat?.roomId ?? null });
      this.journal(`[TikTok] connecté au live de @${nom}`);
    } catch (e) {
      const msg = e?.message ?? String(e);
      const horsLigne = /offline|not live|UserOffline/i.test(msg) || e?.name === "UserOfflineError";
      this.majStatut({
        etat: "erreur",
        erreur: horsLigne ? `@${nom} n'est pas en live en ce moment. Lance ton live d'abord, puis reconnecte.` : msg,
      });
      this.connexion = null;
      throw e;
    }
  }

  async deconnecter() {
    const c = this.connexion;
    this.connexion = null;
    if (c) {
      try {
        await c.disconnect();
      } catch {
        /* déjà fermée */
      }
    }
    this.majStatut({ etat: "deconnecte", erreur: null });
  }
}
