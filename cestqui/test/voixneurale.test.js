import { test } from "node:test";
import assert from "node:assert/strict";
import { VoixNeurale } from "../src/voixneurale.js";

test("voix naturelle : seules les phrases du jeu sont lues, et mises en cache", async () => {
  const appels = [];
  const v = new VoixNeurale({
    synthetiser: async (texte, voix, o) => {
      appels.push([texte, voix, o]);
      return Buffer.from("mp3");
    },
  });
  const id = v.enregistrer("Bravo amy !");
  assert.equal(await v.audio(999, "henri"), null);
  assert.equal((await v.audio(id, "denise", { vitesse: 5 })).toString(), "mp3");
  await v.audio(id, "denise", { vitesse: 5 });
  assert.equal(appels.length, 1);
  assert.deepEqual(appels[0], ["Bravo amy !", "fr-FR-DeniseNeural", { vitesse: 5, hauteur: 0 }]);
});

test("voix naturelle : un échec n'est pas gardé en cache", async () => {
  let n = 0;
  const v = new VoixNeurale({
    synthetiser: async () => {
      n++;
      if (n === 1) throw new Error("hors ligne");
      return Buffer.from("ok");
    },
  });
  const id = v.enregistrer("Salut");
  await assert.rejects(v.audio(id));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(v.echecs, 1);
  assert.equal((await v.audio(id)).toString(), "ok");
});
