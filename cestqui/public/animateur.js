// Écran animateur : tu réponds aux questions, tu gères la partie et tu testes sans live.
(function () {
  const $ = (id) => document.getElementById(id);
  const echapper = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  let ws = null;
  let etat = null;
  let motDePasse = "";
  try { motDePasse = localStorage.getItem("cestqui-mdp") || ""; } catch { /* rien */ }

  function demanderMotDePasse(message) {
    $("verrou").hidden = false;
    $("verrouMessage").textContent = message;
    $("champMdp").focus();
  }
  $("formMdp").onsubmit = (e) => {
    e.preventDefault();
    motDePasse = $("champMdp").value;
    try { localStorage.setItem("cestqui-mdp", motDePasse); } catch { /* rien */ }
    $("verrou").hidden = true;
    envoyer({ type: "bonjour", role: "animateur", motDePasse });
  };

  function envoyer(obj) {
    if (ws?.readyState === 1) ws.send(JSON.stringify(obj));
  }

  function toast(texte, style = "") {
    const t = document.createElement("div");
    t.className = `toast ${style}`;
    t.textContent = texte;
    $("toasts").appendChild(t);
    setTimeout(() => t.remove(), 4000);
  }

  // Pseudo et clé gardés sur ce PC.
  try {
    $("pseudoTikTok").value = localStorage.getItem("cestqui-pseudo") || "";
    $("cleApi").value = localStorage.getItem("cestqui-cle") || "";
  } catch { /* rien */ }

  $("btnConnecter").onclick = () => {
    const pseudo = $("pseudoTikTok").value.trim().replace(/^@/, "");
    if (!pseudo) return toast("Écris ton pseudo TikTok", "erreur");
    try {
      localStorage.setItem("cestqui-pseudo", pseudo);
      localStorage.setItem("cestqui-cle", $("cleApi").value.trim());
    } catch { /* rien */ }
    envoyer({ type: "tiktokConnecter", pseudo, cleApi: $("cleApi").value.trim() });
  };
  $("btnDeconnecter").onclick = () => envoyer({ type: "tiktokDeconnecter" });

  $("btnDemarrer").onclick = () => envoyer({ type: "demarrer" });
  $("btnLettre").onclick = () => envoyer({ type: "lettre" });
  $("btnIndice").onclick = () => envoyer({ type: "indice" });
  $("btnReveler").onclick = () => confirm("Révéler la réponse sans gagnant ?") && envoyer({ type: "reveler" });
  $("btnSuivant").onclick = () => envoyer({ type: "suivant" });
  $("categorie").onchange = () => envoyer({ type: "categorie", categorie: $("categorie").value });
  $("btnReset").onclick = () => confirm("Remettre tout le classement à zéro ?") && envoyer({ type: "resetClassement" });

  const dire = () => {
    const texte = $("texteVoix").value.trim();
    if (texte) envoyer({ type: "dire", texte });
    $("texteVoix").value = "";
  };
  $("btnDire").onclick = dire;
  $("texteVoix").onkeydown = (e) => e.key === "Enter" && dire();

  const simEnvoyer = () => {
    const texte = $("simTexte").value.trim();
    if (!texte) return;
    envoyer({ type: "simu", action: "message", pseudo: $("simPseudo").value.trim() || "testeur", texte });
    $("simTexte").value = "";
  };
  $("btnSimEnvoyer").onclick = simEnvoyer;
  $("simTexte").onkeydown = (e) => e.key === "Enter" && simEnvoyer();
  for (const b of document.querySelectorAll("[data-sim]")) {
    b.onclick = () => envoyer({ type: "simu", action: b.dataset.sim });
  }
  $("bots").onchange = () => envoyer({ type: "bots", actif: $("bots").checked });

  // Raccourcis clavier sur la première question.
  window.addEventListener("keydown", (e) => {
    if (["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
    const q = etat?.attente?.[0];
    if (!q) return;
    const k = e.key.toLowerCase();
    if (k === "o") envoyer({ type: "repondre", id: q.id, valeur: "oui" });
    else if (k === "n") envoyer({ type: "repondre", id: q.id, valeur: "non" });
    else if (k === "j") envoyer({ type: "repondre", id: q.id, valeur: "jsp" });
    else if (k === "x") envoyer({ type: "ignorer", id: q.id });
  });

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-action]");
    if (!b) return;
    const id = Number(b.dataset.id);
    if (b.dataset.action === "valider") envoyer({ type: "valider", id });
    else if (b.dataset.action === "ignorer") envoyer({ type: "ignorer", id });
    else envoyer({ type: "repondre", id, valeur: b.dataset.action });
  });

  const PHASES = { attente: "pas commencé", jeu: "en cours", trouve: "trouvé", top3: "top 3" };

  function afficher(e) {
    etat = e;
    $("phase").textContent = PHASES[e.phase] ?? e.phase;
    $("btnDemarrer").hidden = e.phase !== "attente";

    // Statut TikTok
    const s = e.tiktok ?? {};
    const p = $("statutTikTok");
    p.className = `pastille ${s.etat ?? ""}`;
    p.textContent =
      s.etat === "connecte" ? `Connecté à @${s.pseudo}` : s.etat === "connexion" ? "Connexion…" : s.etat === "erreur" ? "Erreur" : "Déconnecté";
    p.title = s.erreur ?? "";

    // Secret
    if (e.secret) {
      $("secret").textContent = e.secret.reponse;
      $("alias").textContent = `${e.categorie}${e.secret.alias.length ? " · accepte aussi : " + e.secret.alias.join(", ") : ""}`;
      $("indices").innerHTML = e.secret.indices.map((i) => `<li class="${i.revele ? "revele" : ""}">${echapper(i.texte)}</li>`).join("");
    }

    // Catégories
    const sel = $("categorie");
    if (sel.options.length !== e.categories.length + 1) {
      sel.innerHTML = `<option value="">Au hasard</option>` + e.categories.map((c) => `<option>${echapper(c)}</option>`).join("");
    }
    if (document.activeElement !== sel) sel.value = e.categorieSuivante ?? "";

    $("infos").innerHTML = [
      `${e.nbMysteres} mystères`,
      `${e.nbJoueurs} joueurs vus`,
      `❤️ ${e.likes.total} likes (jauge ${e.likes.jauge}/${e.likes.seuil})`,
      e.secret ? `${e.secret.lettresRevelables} lettre(s) encore révélable(s)` : "",
      e.choixCategorie ? `👑 ${echapper(e.choixCategorie.pseudo)} doit choisir la catégorie` : "",
    ]
      .filter(Boolean)
      .join(" · ");

    // Questions
    $("questions").innerHTML = e.attente.length
      ? e.attente
          .map(
            (q) => `<li><div><div class="texte">${echapper(q.texte)}</div><div class="auteur">${echapper(q.pseudo)}</div></div>
        <div class="actions">
          <button class="b-oui" data-action="oui" data-id="${q.id}">OUI</button>
          <button class="b-non" data-action="non" data-id="${q.id}">NON</button>
          <button data-action="jsp" data-id="${q.id}">???</button>
          <button class="discret" data-action="ignorer" data-id="${q.id}" title="Ignorer">✕</button>
        </div></li>`,
          )
          .join("")
      : `<li class="vide">Aucune question en attente.</li>`;

    $("tentatives").innerHTML = e.tentatives.length
      ? e.tentatives
          .map((t) => `<li><span class="texte"><b>${echapper(t.pseudo)}</b> : ${echapper(t.texte)}</span><button data-action="valider" data-id="${t.id}">✔ Valider</button></li>`)
          .join("")
      : `<li class="vide">Rien pour l'instant.</li>`;

    $("classement").innerHTML = e.classement.length
      ? e.classement.map((j, k) => `<li><span>${k + 1}. ${echapper(j.pseudo)}</span><span class="score">${j.bonnes}</span></li>`).join("")
      : `<li class="vide">Personne n'a encore trouvé.</li>`;

    if (document.activeElement !== $("bots")) $("bots").checked = !!e.bots;
  }

  function connecter() {
    ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
    ws.onopen = () => ws.send(JSON.stringify({ type: "bonjour", role: "animateur", motDePasse }));
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.type === "motDePasse") demanderMotDePasse(m.message);
      else if (m.type === "etat") afficher(m.etat);
      else if (m.type === "effet" && m.effet.type === "toast") toast(m.effet.texte);
      else if (m.type === "erreur") toast(m.message, "erreur");
    };
    ws.onclose = () => setTimeout(connecter, 1500);
  }
  connecter();
})();
