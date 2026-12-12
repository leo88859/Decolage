// Petits sons de jeu fabriqués par le navigateur (aucun fichier audio nécessaire).
(function () {
  let ctx = null;
  let volume = 0.5;

  function contexte() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function note(freq, debut, duree, type = "sine", gain = 0.3) {
    const c = contexte();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    const t = c.currentTime + debut;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain * volume, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + duree + 0.05);
  }

  const SONS = {
    nouveau: () => [523, 659, 784].forEach((f, i) => note(f, i * 0.09, 0.25, "triangle")),
    lettre: () => { note(880, 0, 0.12, "square", 0.15); note(1320, 0.07, 0.15, "square", 0.12); },
    indice: () => [660, 880, 1100].forEach((f, i) => note(f, i * 0.07, 0.3, "triangle", 0.25)),
    oui: () => { note(660, 0, 0.15, "triangle"); note(990, 0.1, 0.3, "triangle"); },
    non: () => { note(300, 0, 0.18, "sawtooth", 0.18); note(220, 0.15, 0.3, "sawtooth", 0.18); },
    jsp: () => note(440, 0, 0.3, "sine", 0.2),
    trouve: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, i * 0.11, 0.35, "triangle", 0.3)),
    rate: () => [392, 330, 262].forEach((f, i) => note(f, i * 0.2, 0.4, "sawtooth", 0.15)),
    podium: () => [392, 523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.13, 0.5, "triangle", 0.25)),
    cadeau: () => [1047, 1319, 1568].forEach((f, i) => note(f, i * 0.06, 0.3, "sine", 0.25)),
    gros: () => {
      [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => note(f, i * 0.07, 0.6, "triangle", 0.25));
      note(130, 0, 0.9, "sine", 0.4);
    },
  };

  window.Sons = {
    jouer(nom) {
      try { SONS[nom]?.(); } catch { /* son bloqué tant que la page n'a pas été cliquée */ }
    },
    reveiller() {
      const c = contexte();
      // iPhone : un son muet joué pendant l'appui débloque l'audio pour la suite.
      const o = c.createOscillator(), g = c.createGain();
      g.gain.value = 0;
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + 0.05);
    },
    decoder(donnees) {
      return new Promise((ok, ko) => contexte().decodeAudioData(donnees, ok, ko));
    },
    jouerTampon(tampon, vol, quandFini) {
      const c = contexte();
      const s = c.createBufferSource(), g = c.createGain();
      s.buffer = tampon;
      g.gain.value = vol;
      s.connect(g).connect(c.destination);
      s.onended = quandFini;
      s.start();
      return s;
    },
    set volume(v) { volume = v; },
    get volume() { return volume; },
  };
})();
