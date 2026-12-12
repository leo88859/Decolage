# 🕵️ C'est qui ? — jeu interactif pour live TikTok

Un mystère (rappeur, footballeur, perso d'animé, objet…) est caché derrière des cases.
**Le chat pose des questions**, tu réponds **OUI / NON** d'un clic, et **le premier qui écrit la bonne réponse gagne**.
Après chaque bonne réponse, le **top 3** des viewers qui ont trouvé le plus de mystères s'affiche.
Une **voix d'animateur** commente tout : elle lit les questions, annonce les gagnants, remercie les cadeaux et rappelle les règles.

| Action du viewer | Effet dans le jeu |
|---|---|
| Écrire une question avec « ? » | Elle arrive sur ton écran animateur, tu réponds, elle s'affiche et la voix la lit |
| Écrire un nom | S'il est bon : il gagne, la manche se termine et le top 3 s'affiche |
| ❤️ Likes | Remplissent une jauge : à 200 likes, un indice gratuit pour tout le monde |
| 🌹 Rose (ou tout cadeau de moins de 10 pièces) | Une lettre révélée par cadeau |
| 💎 Cadeau de 10 pièces ou plus | Un indice écrit, lu par la voix |
| 👑 Cadeau de 100 pièces ou plus | Indice + lettre, et il choisit la catégorie du prochain mystère |

Si personne ne trouve, le jeu offre une lettre à 1 min 30, 2 min et 2 min 30, puis donne la réponse à 3 min.
Il garde toujours environ 30 % des lettres cachées : on ne peut pas tout acheter.

---

## 1. Installer (une seule fois)

1. Installe **Node.js** (version « LTS ») : https://nodejs.org
2. Télécharge ce dossier `cestqui` sur ton PC.
3. Ouvre un terminal dans le dossier et tape :
   ```
   npm install
   ```

## 2. Lancer

- **Windows** : double-clique sur `lancer.bat`
- **Mac** : double-clique sur `lancer.command`
- Ou dans un terminal : `npm start`

Puis ouvre dans **Chrome** ou **Edge** :

- **http://localhost:3333/** → l'**écran du jeu** (c'est lui que tu mets en live).
  Clique sur « Activer la voix et le son ». La touche **V** ouvre les réglages de la voix, la touche **F** passe en plein écran.
- **http://localhost:3333/animateur** → **ton écran de contrôle**.
  ⚠️ Il montre la réponse : ne le mets **jamais** dans le live.

## 3. Tester sans être en live

Sur l'écran animateur, partie « 🧪 Mode test » :
- clique **▶️ Démarrer la partie** ;
- utilise les boutons (question, mauvaise réponse, bonne réponse, likes, rose, gros cadeau…) ;
- ou coche **« Faux live animé »** : 30 faux viewers jouent tout seuls.

Pour répondre aux questions : boutons **OUI / NON / ???**, ou au clavier **O**, **N**, **J** (je sais pas) et **X** (ignorer).
Si le jeu n'a pas reconnu une bonne réponse (grosse faute d'orthographe), clique **✔ Valider** dans « Derniers essais ».

## 4. Passer en vrai live

1. Lance ton live depuis **TikTok LIVE Studio** sur ton PC, en format **vertical (portrait)**.
2. Ajoute une source **capture de fenêtre** sur la fenêtre du navigateur qui affiche l'écran du jeu (mets-la en plein écran avec **F**).
   Le jeu est conçu en 1080×1920 : ne laisse pas d'autre chose devant.
3. Vérifie que le **son de la fenêtre** (ou du PC) est bien capté : c'est lui qui transmet la voix.
4. Sur l'écran animateur, écris **ton pseudo TikTok** et clique **« Connecter le live »**. La pastille doit passer au vert.
5. Clique **▶️ Démarrer la partie**.

Les noms des menus de TikTok LIVE Studio changent selon les versions. Si tu n'as pas accès à LIVE Studio, OBS fonctionne aussi, à condition que TikTok te donne une clé de diffusion.

### Si la connexion au live échoue

- Le live doit **déjà être lancé** avant de cliquer sur « Connecter ».
- La lecture du chat passe par une bibliothèque **non officielle** (`tiktok-live-connector`), qui utilise un service de signature (Euler Stream). En cas de refus ou de limite, crée une clé gratuite sur eulerstream.com et colle-la dans le champ « clé Euler Stream ».
- Quand TikTok change quelque chose, la bibliothèque peut casser. Mets-la à jour avec `npm update tiktok-live-connector`.

## 4 bis. Sans ordinateur : tout depuis le téléphone

Le jeu est mis en ligne sur **Render** (gratuit), puis :
- **téléphone 1** : ouvre l'écran du jeu et fait le live en **partage d'écran** (mode « Jeux mobiles » de TikTok) ;
- **téléphone 2** (ou tablette, ou un pote) : ouvre l'écran animateur pour répondre OUI / NON.

### Mettre le jeu en ligne sur Render (une seule fois)

1. Va sur **render.com** et crée un compte avec **« Continuer avec GitHub »**.
2. **New +** → **Web Service** → choisis le dépôt **Decolage**.
3. Remplis :
   - **Branch** : la branche qui contient le dossier `cestqui`
   - **Root Directory** : `cestqui`
   - **Build Command** : `npm install`
   - **Start Command** : `npm start`
   - **Instance Type** : **Free**
4. Dans **Environment Variables**, ajoute :
   - `MOT_DE_PASSE` : un mot de passe à toi (**obligatoire**, il protège l'écran animateur)
   - `TIKTOK_PSEUDO` : ton pseudo TikTok sans @ (le jeu se branche tout seul sur ton live dès qu'il commence)
5. **Create Web Service**. Après 2 à 5 minutes, Render te donne une adresse du type `https://cestqui-xxxx.onrender.com`.

### Le jour du live

1. **5 minutes avant**, ouvre l'adresse sur le téléphone 1 : le serveur gratuit dort quand personne ne l'utilise et met environ 1 minute à se réveiller.
2. Sur le téléphone 1, dans Safari ou Chrome, ouvre `https://ton-adresse.onrender.com/`. Pour le plein écran, ajoute la page à l'écran d'accueil (menu Partager → « Sur l'écran d'accueil »), puis ouvre-la depuis l'icône.
3. Touche **« Activer la voix et le son »**. Pour choisir la voix, touche 2 fois vite le haut de l'écran.
4. Active **Ne pas déranger** et mets le téléphone en charge.
5. Lance le live TikTok en **« Jeux mobiles »** (partage d'écran) et accepte le partage du son si on te le propose. Puis reviens sur l'écran du jeu, et n'en sors plus.
6. Sur le téléphone 2, ouvre `https://ton-adresse.onrender.com/animateur` et entre ton mot de passe. La pastille passe au vert une fois le live détecté. Si ce n'est pas fait après 1 minute, appuie sur « Connecter le live ».
7. Appuie sur **▶️ Démarrer la partie** si elle n'a pas démarré toute seule.

### Limites de la version gratuite

- Le **classement est remis à zéro** quand Render redémarre le serveur (après une mise à jour, ou après une longue période sans utilisation).
- TikTok refuse parfois la lecture du chat depuis un hébergeur. Si la pastille reste rouge, crée une clé gratuite sur eulerstream.com et ajoute-la dans Render (variable `EULER_API_KEY`).
- Le son de la voix est capté en partage d'écran sur la plupart des téléphones, mais pas tous : fais un essai avant d'annoncer ton live.

## 5. La voix

La voix est celle de **ton navigateur** : gratuite, sans clé, elle tourne sur ton PC.
Les plus naturelles sont les voix françaises « **Natural** » ou « **Online** » de **Microsoft Edge** et « **Google français** » dans Chrome.
Choisis-la avec la touche **V** sur l'écran du jeu. Tu peux aussi la faire parler depuis l'écran animateur (« Faire parler la voix »).

Toutes les phrases sont dans `src/voix.js` : modifie-les ou ajoutes-en, le jeu tire au hasard pour ne pas se répéter.

## 6. Modifier les mystères

Tout est dans `data/mysteres.json` (205 mystères, 11 catégories). Une ligne par mystère :

```json
{"c":"Musique FR","r":"Ninho","a":["autre orthographe"],"i":["Indice 1","Indice 2","Indice 3"]}
```

- `c` : la catégorie (une nouvelle catégorie apparaît toute seule)
- `r` : la réponse affichée dans les cases
- `a` : autres réponses acceptées (facultatif)
- `i` : les indices, du plus vague au plus précis

Lance `npm test` après tes modifications : les tests vérifient que chaque mystère est bien reconnu et qu'il n'y a pas de doublon.

## 7. Réglages

Dans `src/jeu.js`, en haut (`REGLAGES_PAR_DEFAUT`) : nombre de likes pour un indice, durée max d'une manche, prix des cadeaux pour un indice ou pour le choix de catégorie, fréquence des rappels de la voix…

Le classement est enregistré dans `data/classement.json` et survit aux redémarrages. Il se remet à zéro depuis l'écran animateur.

## ⚠️ Règles TikTok

- Les effets des cadeaux restent **dans le jeu** (lettres, indices, choix de catégorie). Ne promets jamais d'argent ni d'objet en échange d'un cadeau, et ne fais pas de tirage au sort payant : c'est interdit.
- Il faut avoir **18 ans** pour recevoir des cadeaux (et pour en envoyer). Les plus jeunes jouent avec le chat et les likes.
- Relis les règles des LIVE TikTok : elles changent régulièrement.
