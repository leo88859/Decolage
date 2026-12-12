// Écran du jeu : affiche l'état envoyé par le serveur, parle et joue les sons.
(function () {
  const $ = (id) => document.getElementById(id);
  const scene = $("scene");

  // ───────────── Mise à l'échelle 1080×1920 ─────────────
  function ajuster() {
    const k = Math.min(window.innerWidth / 1080, window.innerHeight / 1920);
    scene.style.transform = `scale(${k})`;
    scene.style.left = `${(window.innerWidth - 1080 * k) / 2}px`;
    scene.style.top = `${(window.innerHeight - 1920 * k) / 2}px`;
  }
  window.addEventListener("resize", ajuster);
  ajuster();

  // ───────────── Réglages enregistrés ─────────────
  // La voix naturelle passe par le serveur du jeu : indisponible dans la démo sans serveur.
  const NATURELLE_DISPO = !window.__demo;
  const PAR_DEFAUT = { voix: NATURELLE_DISPO ? "n:henri" : "", vitesse: 1.05, hauteur: 1, volumeVoix: 1, volumeSons: 0.5, voixActive: true };
  let reglages = { ...PAR_DEFAUT };
  try {
    reglages = { ...PAR_DEFAUT, ...JSON.parse(localStorage.getItem("cestqui-voix") || "{}") };
  } catch { /* stockage indisponible */ }
  if (!NATURELLE_DISPO && reglages.voix.startsWith("n:")) reglages.voix = "";
  function sauver() {
    try { localStorage.setItem("cestqui-voix", JSON.stringify(reglages)); } catch { /* rien */ }
    envoyerReglagesVoix();
  }
  Sons.volume = reglages.volumeSons;

  // ───────────── Voix ─────────────
  const NATURELLES = [
    ["henri", "Henri — homme, énergique"],
    ["remy", "Rémy — homme, naturel"],
    ["denise", "Denise — femme, claire"],
    ["vivienne", "Vivienne — femme, naturelle"],
  ];
  const synth = window.speechSynthesis;
  let voixDispo = [];
  // Voix du téléphone, des meilleures aux moins bonnes.
  const PREFEREES = [/premium/i, /enhanced|amelior/i, /natural/i, /online/i, /google/i, /denise|henri|eloise|vivienne|remy|thomas|amelie|audrey|aurelie/i];
  const cleVoix = (v) => `${v.name} ${v.voiceURI ?? ""}`;

  function chargerVoix() {
    voixDispo = synth ? synth.getVoices().filter((v) => v.lang?.toLowerCase().startsWith("fr")) : [];
    const sel = $("choixVoix");
    sel.innerHTML = "";
    if (NATURELLE_DISPO) {
      const g = document.createElement("optgroup");
      g.label = "Voix naturelles (recommandé)";
      for (const [cle, libelle] of NATURELLES) {
        const o = document.createElement("option");
        o.value = "n:" + cle;
        o.textContent = libelle;
        g.appendChild(o);
      }
      sel.appendChild(g);
    }
    const g2 = document.createElement("optgroup");
    g2.label = "Voix de cet appareil";
    for (const v of voixDispo) {
      const o = document.createElement("option");
      o.value = v.name;
      o.textContent = `${v.name} (${v.lang})`;
      g2.appendChild(o);
    }
    if (voixDispo.length) sel.appendChild(g2);
    sel.value = reglages.voix.startsWith("n:") ? reglages.voix : voixAppareil()?.name ?? "";
  }

  function voixAppareil() {
    const exacte = voixDispo.find((v) => v.name === reglages.voix);
    if (exacte) return exacte;
    for (const motif of PREFEREES) {
      const v = voixDispo.find((x) => motif.test(cleVoix(x)) && /fr-FR/i.test(x.lang)) || voixDispo.find((x) => motif.test(cleVoix(x)));
      if (v) return v;
    }
    return voixDispo[0] ?? null;
  }

  chargerVoix();
  if (synth) synth.onvoiceschanged = chargerVoix;

  // La voix naturelle est jouée par le moteur audio des sons, débloqué au premier appui (obligatoire sur iPhone).
  let echecsNaturelle = 0;
  let sourceEnCours = null;

  const file = [];
  let parle = false;
  let secours = null;

  function fini() {
    clearTimeout(secours);
    parle = false;
    setTimeout(direSuivant, 250);
  }

  function direAppareil(texte) {
    if (!synth) return fini();
    const u = new SpeechSynthesisUtterance(texte);
    const v = voixAppareil();
    if (v) u.voice = v;
    u.lang = v?.lang ?? "fr-FR";
    u.rate = reglages.vitesse;
    u.pitch = reglages.hauteur;
    u.volume = reglages.volumeVoix;
    u.onend = fini;
    u.onerror = fini;
    // Si le navigateur oublie de signaler la fin, on repart quand même.
    secours = setTimeout(() => { synth.cancel(); fini(); }, 4000 + texte.length * 90);
    synth.speak(u);
  }

  function direNaturelle({ texte, id }) {
    const params = new URLSearchParams({
      v: reglages.voix.slice(2),
      r: String(Math.round((reglages.vitesse - 1) * 100)),
      p: String(Math.round((reglages.hauteur - 1) * 40)),
    });
    let termine = false;
    const echec = () => {
      if (termine) return;
      termine = true;
      clearTimeout(secours);
      echecsNaturelle++;
      if (echecsNaturelle === 3) toast("Voix naturelle indisponible : voix du téléphone utilisée", "info");
      direAppareil(texte); // cette phrase est quand même dite
    };
    secours = setTimeout(echec, 12000 + texte.length * 90);
    fetch(`/voix/${id}?${params}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((donnees) => Sons.decoder(donnees))
      .then((tampon) => {
        if (termine) return;
        clearTimeout(secours);
        sourceEnCours = Sons.jouerTampon(tampon, reglages.volumeVoix, () => {
          sourceEnCours = null;
          if (termine) return;
          termine = true;
          echecsNaturelle = 0;
          fini();
        });
      })
      .catch(echec);
  }

  function direSuivant() {
    if (parle || !file.length) return;
    const item = file.shift();
    parle = true;
    if (NATURELLE_DISPO && reglages.voix.startsWith("n:") && item.id && echecsNaturelle < 3) direNaturelle(item);
    else direAppareil(item.texte);
  }

  function dire(texte, priorite, id) {
    if (!reglages.voixActive || !texte) return;
    if (priorite === "basse" && (parle || file.length)) return; // les rappels ne s'empilent pas
    const item = { texte, priorite, id };
    if (priorite === "haute") {
      // passe devant les messages ordinaires
      const k = file.findIndex((x) => x.priorite !== "haute");
      file.splice(k < 0 ? file.length : k, 0, item);
    } else {
      file.push(item);
    }
    while (file.length > 5) {
      const k = file.findIndex((x) => x.priorite !== "haute");
      file.splice(k < 0 ? 0 : k, 1);
    }
    direSuivant();
  }

  // Le serveur prépare l'audio des prochaines phrases avec la voix choisie.
  let wsCourant = null;
  function envoyerReglagesVoix() {
    if (wsCourant?.readyState !== 1) return;
    wsCourant.send(JSON.stringify({
      type: "voixReglages",
      voix: reglages.voix.startsWith("n:") ? reglages.voix.slice(2) : null,
      vitesse: Math.round((reglages.vitesse - 1) * 100),
      hauteur: Math.round((reglages.hauteur - 1) * 40),
    }));
  }

  // ───────────── Panneau de réglages ─────────────
  const champs = ["vitesse", "hauteur", "volumeVoix", "volumeSons"];
  for (const c of champs) {
    $(c).value = reglages[c];
    $(c).addEventListener("change", () => {
      reglages[c] = Number($(c).value);
      Sons.volume = reglages.volumeSons;
      sauver();
    });
  }
  $("voixActive").checked = reglages.voixActive;
  $("voixActive").addEventListener("change", () => {
    reglages.voixActive = $("voixActive").checked;
    if (!reglages.voixActive) { file.length = 0; synth?.cancel(); try { sourceEnCours?.stop(); } catch { /* rien */ } }
    sauver();
  });
  $("choixVoix").addEventListener("change", () => {
    reglages.voix = $("choixVoix").value;
    echecsNaturelle = 0;
    sauver();
  });
  $("testVoix").addEventListener("click", () => {
    const texte = "Salut le chat ! Bienvenue dans C'est qui ! Une rose, c'est une lettre en plus !";
    if (NATURELLE_DISPO && wsCourant?.readyState === 1) wsCourant.send(JSON.stringify({ type: "testVoix" }));
    else dire(texte, "haute");
  });
  $("fermerReglages").addEventListener("click", () => ($("reglages").hidden = true));

  // Garde l'écran du téléphone allumé pendant le live.
  let verrouEcran = null;
  async function garderEcranAllume() {
    try { verrouEcran = await navigator.wakeLock?.request("screen"); } catch { /* non pris en charge */ }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && $("activer").hidden) garderEcranAllume();
  });

  // Sur téléphone : double appui en haut de l'écran = réglages de la voix.
  let dernierAppui = 0;
  scene.addEventListener("click", (e) => {
    if (e.clientY > window.innerHeight * 0.2) return;
    const t = Date.now();
    if (t - dernierAppui < 400) $("reglages").hidden = !$("reglages").hidden;
    dernierAppui = t;
  });

  // En ligne, les hébergeurs gratuits endorment le serveur s'il ne reçoit rien : on le garde réveillé.
  setInterval(() => fetch("/ping", { cache: "no-store" }).catch(() => {}), 4 * 60_000);

  $("btnActiver").addEventListener("click", () => {
    Sons.reveiller();
    garderEcranAllume();
    $("activer").hidden = true;
    // Débloque la voix du téléphone (le moteur audio est débloqué par Sons.reveiller juste au-dessus).
    if (synth) { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; synth.speak(u); }
  });

  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    if (e.key === "v" || e.key === "V") $("reglages").hidden = !$("reglages").hidden;
    if (e.key === "f" || e.key === "F") {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen?.();
    }
  });

  // ───────────── Affichage ─────────────
  const echapper = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  let derniereCle = "";
  const dejaEcrit = new WeakMap();
  function ecrire(el, html) {
    if (dejaEcrit.get(el) === html) return;
    dejaEcrit.set(el, html);
    el.innerHTML = html;
  }
  let decalageHorloge = 0;

  function afficherCases(etat) {
    const el = $("cases");
    const cle = JSON.stringify(etat.cases) + etat.phase;
    if (cle === derniereCle) return;
    derniereCle = cle;
    const nbLettres = etat.cases.filter((c) => c.t === "lettre").length;
    el.className = "cases" + (nbLettres > 14 ? " mini" : nbLettres > 9 ? " petites" : "") + (etat.reponse ? " trouve" : "");
    // Regroupe les lettres en mots pour que les retours à la ligne tombent entre les mots.
    const mots = [[]];
    for (const c of etat.cases) {
      if (c.t === "espace") mots.push([]);
      else mots[mots.length - 1].push(c);
    }
    el.innerHTML = mots
      .filter((m) => m.length)
      .map(
        (m) =>
          `<div class="mot">${m
            .map((c) =>
              c.t === "signe"
                ? `<span class="signe">${echapper(c.c)}</span>`
                : `<div class="case${c.c ? (c.revelee ? " revelee" : "") : " vide"}">${c.c ? echapper(c.c) : "?"}</div>`,
            )
            .join("")}</div>`,
      )
      .join("");
  }

  function afficher(etat) {
    const auto = etat.mode === "auto";
    $("categorie").textContent = (etat.bonus ? "⭐ ×2 · " : "") + (etat.categorie ?? "…");
    $("categorie").classList.toggle("bonus", !!etat.bonus);
    afficherCases(etat);

    // Chrono
    if (etat.chrono) {
      decalageHorloge = Date.now() - etat.chrono.maintenant;
      const reste = 1 - (etat.chrono.maintenant - etat.chrono.debut) / etat.chrono.max;
      $("chrono").style.width = `${Math.max(0, reste) * 100}%`;
    } else {
      $("chrono").style.width = etat.phase === "jeu" ? "100%" : "0%";
    }

    // Indices
    const reste = etat.nbIndices - etat.indices.length;
    ecrire($("indices"),
      etat.indices.map((t, k) => `<div class="indice"><b>💡 ${k + 1}</b>${echapper(t)}</div>`).join("") +
      (etat.phase === "jeu" && reste > 0 ? `<div class="indice-vide">🔒 ${reste} indice${reste > 1 ? "s" : ""} ${auto ? " à venir · les likes et cadeaux les font tomber plus vite" : " à débloquer avec les likes et les cadeaux"}</div>` : ""));

    // Tableau
    const tab = $("tableau");
    $("titreTableau").textContent = auto ? "💬 Le chat tente…" : "💬 Vos questions";
    ecrire($("aideBas"), auto
      ? "Écris ta <b>réponse</b> dans le chat !<br>Le <b>premier</b> qui trouve gagne."
      : "Écris une <b>question</b> avec « ? » ou tente une <b>réponse</b> dans le chat !");
    if (auto) {
      ecrire(tab, etat.essais.length
        ? etat.essais.map((q) => `<li><div class="q-texte">${echapper(q.texte)}<span class="q-auteur">${echapper(q.pseudo)}</span></div><span class="badge non">RATÉ</span></li>`).join("")
        : `<li class="tableau-vide">Écris ta réponse dans le chat !</li>`);
    } else if (!etat.tableau.length) {
      ecrire(tab, `<li class="tableau-vide">Pose ta question dans le chat ! Ex : « il est français ? »</li>`);
    } else {
      ecrire(tab, etat.tableau
        .slice(0, 4)
        .map(
          (q) => `<li><div class="q-texte">${echapper(q.texte)}<span class="q-auteur">par ${echapper(q.pseudo)}</span></div>
          <span class="badge ${q.reponse}">${q.reponse === "oui" ? "OUI" : q.reponse === "non" ? "NON" : "???"}</span></li>`,
        )
        .join(""));
    }
    $("enAttente").textContent = auto
      ? `${etat.nbTentatives} essai${etat.nbTentatives > 1 ? "s" : ""}`
      : etat.enAttente ? `${etat.enAttente} en attente · ${etat.nbTentatives} essais` : `${etat.nbTentatives} essais`;

    // Likes
    $("jaugeLikes").style.width = `${(etat.likes.jauge / etat.likes.seuil) * 100}%`;
    $("jaugeChiffres").textContent = `${etat.likes.jauge} / ${etat.likes.seuil}`;
    $("lgMoyen").textContent = etat.reglages.cadeauIndiceMin;
    $("lgGros").textContent = etat.reglages.grosCadeauMin;

    // Classement
    const cl = $("classement");
    ecrire(cl, etat.classement.length
      ? etat.classement
          .map((j, k) => `<li><span class="rang">${["🥇", "🥈", "🥉", "4", "5"][k]}</span><span class="nom">${echapper(j.pseudo)}</span><span class="score">${j.bonnes}</span></li>`)
          .join("")
      : `<li class="classement-vide">Personne pour l'instant… sois le premier !</li>`);

    // Choix de catégorie après un gros cadeau
    const ch = $("choixCategorie");
    if (etat.choixCategorie) {
      ch.hidden = false;
      ecrire(ch, `👑 ${echapper(etat.choixCategorie.pseudo)}, écris la catégorie du prochain mystère !<div class="cats">${etat.choixCategorie.categories.map(echapper).join(" · ")}</div>`);
    } else {
      ch.hidden = true;
    }

    // Écrans
    $("ecranAttente").hidden = etat.phase !== "attente";
    $("ecranTrouve").hidden = etat.phase !== "trouve";
    $("ecranTop3").hidden = etat.phase !== "top3";
    if (etat.phase === "trouve") {
      $("trouveTitre").textContent = etat.trouvePar ? "🎉 TROUVÉ !" : "⏱️ TEMPS ÉCOULÉ";
      $("trouvePseudo").textContent = etat.trouvePar ? etat.trouvePar.pseudo : "Personne n'a trouvé…";
      $("trouveReponse").textContent = etat.reponse ?? "";
    }
    if (etat.phase === "top3" && etat.top3) {
      const ordre = [1, 0, 2]; // 2e à gauche, 1er au centre, 3e à droite
      ecrire($("podium"), ordre
        .map((k) => {
          const j = etat.top3[k];
          if (!j) return `<div></div>`;
          const gagnant = etat.trouvePar && etat.trouvePar.id === j.id ? " gagnant" : "";
          return `<div class="marche p${k + 1}${gagnant}"><div class="medaille">${["🥇", "🥈", "🥉"][k]}</div><div class="nom">${echapper(j.pseudo)}</div><div class="bloc">${j.bonnes}<small>bonne${j.bonnes > 1 ? "s" : ""} réponse${j.bonnes > 1 ? "s" : ""}</small></div></div>`;
        })
        .join(""));
    }
  }

  // Le chrono avance aussi entre deux messages du serveur.
  let dernierEtat = null;
  setInterval(() => {
    const e = dernierEtat;
    if (!e?.chrono) return;
    const maintenant = Date.now() - decalageHorloge;
    const reste = 1 - (maintenant - e.chrono.debut) / e.chrono.max;
    $("chrono").style.width = `${Math.max(0, reste) * 100}%`;
  }, 1000);

  function toast(texte, style) {
    const t = document.createElement("div");
    t.className = `toast ${style ?? ""}`;
    t.textContent = texte;
    $("toasts").appendChild(t);
    setTimeout(() => t.remove(), 4200);
    while ($("toasts").children.length > 1) $("toasts").firstChild.remove();
  }

  // ───────────── Connexion au serveur ─────────────
  function connecter() {
    const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
    wsCourant = ws;
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "bonjour", role: "jeu" }));
      envoyerReglagesVoix();
    };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.type === "etat") {
        dernierEtat = m.etat;
        afficher(m.etat);
      } else if (m.type === "effet") {
        const e = m.effet;
        if (e.type === "voix") dire(e.texte, e.priorite, e.id);
        else if (e.type === "son") Sons.jouer(e.nom);
        else if (e.type === "toast") toast(e.texte, e.style);
      }
    };
    ws.onclose = () => setTimeout(connecter, 1500);
  }
  connecter();
})();
