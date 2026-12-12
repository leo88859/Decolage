// Phrases de la voix animatrice. Écrites à l'avance, tirées au hasard pour ne pas se répéter.
// {pseudo}, {reponse}, {categorie}, {n}, {indice}, {question}, {reste}, {seuil} sont remplacés.

export const PHRASES = {
  bienvenueLive: [
    "Bienvenue dans C'est qui ! Un mystère est caché derrière les cases. Posez des questions dans le chat, on vous répond par oui ou par non, et le premier qui trouve gagne !",
  ],
  bienvenueLiveAuto: [
    "Bienvenue dans C'est qui ! Un mystère est caché derrière les cases. Les indices arrivent un par un : écrivez votre réponse dans le chat, le premier qui trouve gagne !",
  ],
  debutAuto: [
    "Nouveau mystère ! Catégorie : {categorie}. Premier indice : {indice}",
    "C'est reparti ! Catégorie {categorie}. Premier indice : {indice}",
    "On enchaîne ! Catégorie {categorie}. Indice numéro un : {indice}",
    "Nouveau mystère, catégorie {categorie} ! Premier indice : {indice}",
  ],
  debutAutoSansIndice: [
    "Nouveau mystère ! Catégorie : {categorie}. À vous de jouer !",
  ],
  bonus: [
    "Attention, manche bonus ! Celui qui trouve gagne deux points !",
    "Manche bonus ! Cette fois, ça compte double !",
  ],
  indiceAuto: [
    "Indice numéro {n} : {indice}",
    "Nouvel indice : {indice}",
    "Indice {n} ! {indice}",
  ],
  lettreAuto: [
    "Et hop, une nouvelle lettre !",
    "Une lettre de plus, regardez bien !",
    "Nouvelle lettre ! Ça devient facile, là !",
  ],
  alerte15: [
    "Plus que quinze secondes ! Envoyez vos réponses !",
    "Attention, plus que quinze secondes !",
  ],
  brule: [
    "Oh, {pseudo}, tu brûles !",
    "{pseudo} y est presque ! Ça brûle !",
    "Pas loin du tout, {pseudo} !",
  ],
  debutManche: [
    "Nouveau mystère ! Catégorie : {categorie}. À vos questions !",
    "C'est reparti ! Cette fois, c'est dans la catégorie {categorie}. Qui va trouver en premier ?",
    "Nouveau mystère, catégorie {categorie}. Posez vos questions dans le chat !",
    "Allez, on enchaîne ! Catégorie {categorie}. Le chat, c'est à vous !",
  ],
  reponseOui: [
    "{pseudo} demande : {question} Et la réponse est… oui !",
    "Question de {pseudo} : {question} Oui !",
    "{question} Bonne question {pseudo}, c'est oui !",
  ],
  reponseNon: [
    "{pseudo} demande : {question} Et la réponse est… non !",
    "Question de {pseudo} : {question} Non !",
    "{question} Raté {pseudo}, c'est non !",
  ],
  reponseJsp: [
    "{pseudo} demande : {question} Hmm… ça, on ne sait pas !",
    "{question} Bonne question {pseudo}… mais on ne peut pas répondre !",
  ],
  trouve: [
    "Incroyable ! {pseudo} a trouvé ! C'était {reponse} !",
    "Bravo {pseudo} ! La réponse était {reponse} !",
    "Et c'est {pseudo} qui trouve ! C'était bien {reponse} !",
    "Trop fort {pseudo} ! {reponse}, c'était ça !",
  ],
  personne: [
    "Personne n'a trouvé ! C'était {reponse}.",
    "Temps écoulé ! La réponse était {reponse}. Vous l'aviez ?",
  ],
  aideAuto: [
    "Allez, je vous aide : une lettre en plus !",
    "Ça bloque ? Petite lettre cadeau !",
  ],
  rose: [
    "Merci {pseudo} pour la rose ! Une lettre en plus pour tout le monde !",
    "Une rose de {pseudo} ! Et hop, une lettre révélée !",
    "Merci {pseudo} ! Grâce à toi, une nouvelle lettre apparaît !",
  ],
  roses: [
    "Merci {pseudo} pour les {n} roses ! Ça fait des lettres en plus !",
  ],
  lettresMax: [
    "Merci {pseudo} ! Toutes les lettres possibles sont déjà là, à vous de jouer !",
  ],
  cadeauMoyen: [
    "Énorme, merci {pseudo} ! Voici un indice : {indice}",
    "Merci {pseudo} pour le cadeau ! Indice : {indice}",
  ],
  cadeauMoyenSansIndice: [
    "Merci {pseudo} pour le cadeau ! Plus d'indice écrit, alors voilà une lettre en plus !",
  ],
  grosCadeau: [
    "Waouh ! Merci énormément {pseudo} ! Un indice, une lettre, et c'est toi qui choisis la prochaine catégorie ! Écris-la dans le chat !",
  ],
  categorieChoisie: [
    "{pseudo} a choisi : le prochain mystère sera dans la catégorie {categorie} !",
  ],
  jaugeLikes: [
    "Les likes ont débloqué un indice ! Merci à tous !",
    "Jauge de likes remplie ! Cadeau pour tout le monde : un indice !",
  ],
  follow: [
    "Merci {pseudo} pour l'abonnement !",
    "Bienvenue dans la team, {pseudo} !",
  ],
  partage: [
    "Merci {pseudo} pour le partage du live !",
  ],
  bienvenue: [
    "Bienvenue {pseudo} ! Pose une question ou tente ta chance dans le chat !",
    "Salut {pseudo} ! Le but : trouver qui se cache derrière les cases !",
  ],
  rappelsAuto: [
    "Vous venez d'arriver ? Le but : trouver ce qui se cache derrière les cases. Écrivez votre réponse directement dans le chat !",
    "Petit rappel : une rose, c'est une lettre révélée tout de suite pour tout le monde !",
    "Continuez à liker ! Encore {reste} likes et un indice tombe !",
    "Un cadeau à 10 pièces ou plus, et c'est un indice en avance !",
    "Le classement est en direct ! Chaque bonne réponse te fait monter. Qui sera dans le top 3 ?",
    "Pensez à vous abonner pour ne rater aucune partie !",
    "Toutes les cinq manches, une manche bonus qui compte double !",
    "Un gros cadeau à 100 pièces ou plus : indice, lettre, et tu choisis le thème suivant !",
    "Partagez le live à vos potes, plus on est nombreux, plus c'est drôle !",
    "Pas besoin de majuscules ni d'accents : écrivez juste le nom !",
  ],
  rappels: [
    "Vous venez d'arriver ? Le but est simple : trouver ce qui se cache derrière les cases. Posez une question dans le chat, ou tentez directement une réponse !",
    "Petit rappel : une rose, c'est une lettre révélée pour tout le monde !",
    "Continuez à liker ! Encore {reste} likes et un indice gratuit tombe !",
    "Un cadeau à 10 pièces ou plus, et c'est un indice écrit qui apparaît à l'écran !",
    "Le classement est en direct ! Chaque bonne réponse te fait monter. Qui sera dans le top 3 ?",
    "Pensez à vous abonner pour ne rater aucune partie !",
    "Les likes font avancer la jauge en bas de l'écran : à {seuil} likes, indice gratuit !",
    "Écrivez vos questions avec un point d'interrogation, par exemple : il est français ?",
    "Un gros cadeau à 100 pièces ou plus : indice, lettre, et tu choisis la catégorie suivante !",
    "Partagez le live à vos potes, plus on est nombreux, plus c'est drôle !",
  ],
};

/** Tire une phrase et remplace les variables. */
export function phrase(type, vars = {}, hasard = Math.random) {
  const liste = PHRASES[type];
  if (!liste?.length) return "";
  const modele = liste[Math.floor(hasard() * liste.length)];
  return modele.replace(/\{(\w+)\}/g, (_, cle) => (vars[cle] ?? "").toString());
}
