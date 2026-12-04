# Rapport de Projet — Défi Capgemini : Casse-Site (« Dino Breaker »)

**Événement :** Nuit de l'Info 2026  
**Défi :** Casse-Site (apporté par le hub *UPPA - Département Informatique*)  
**Équipe :** Lemons Studio  
**Lien du site hébergé :** https://lemons-casse-site.vercel.app/  
**Dépôt GitHub :** https://github.com/ademhmila/Lemons-Casse-site  
**Contact restitution (en cas de besoin) :** `nathan.bechtel@capgemini.com`

---

## 1. Genèse & Inspiration : Du Dinosaure hors-ligne au défouloir « Casse-Site »

L'idée est née d'une observation universelle : **le célèbre Dinosaure de Google Chrome** n'apparaît que lorsque la connexion Internet coupe — précisément au moment où l'utilisateur ressent le plus de frustration.

Plutôt que de « casser son clavier », nous avons transformé ce symbole de la coupure réseau en un **hybride arcade Endless Runner + Casse-Briques** baptisé **Casse-Site : Dino Breaker** :
- Le joueur incarne ce dinosaure qui, cette fois, ne se contente plus de courir et d'esquiver : **il contre-attaque et pulvérise tout ce qui compose le web** (`<button>`, `Navbar`, `Cookie Banner`, `Pop-up Pub`, `Paywall`, `CSS !important`, `node_modules`, `SQL Join`, `Firewall`, `Docker`).
- Fidèle à l'esprit *« Nous voulons casser quelque chose »*, la destruction est au cœur de chaque interaction : briques 3D qui se fissurent puis éclatent en fragments, sol qui se fissure à chaque atterrissage, et **écran entier qui se brise en éclats de verre** lors du passage d'un niveau à l'autre.

---

## 2. Conformité avec les règles du défi

| Critère du défi | Réponse du projet |
| :--- | :--- |
| **Revisiter le casse-briques** | Fusion originale entre *Chrome Dino Runner* et *Brick Breaker* avec ciblage intelligent, combos, boule de démolition et boss de fin de niveau. |
| **« Nous voulons casser quelque chose »** | Briques 3D destructibles, obstacles cassables, sol fissuré à chaque saut/atterrissage, *Smash Dash* et *Slam*, et transition *Screen-Shatter* entre niveaux. |
| **Contenu approprié** | Thématique 100 % ludique et orientée développement web/IT (`404`, `Bug`, `Cookie Banner`, `Méga-Admin`), sans aucun contenu inapproprié ou offensant. |
| **Présentation de 5 min (2+ examinateurs)** | Accès direct au jeu dès l'ouverture (`Bienvenue → START → Homme/Femme`), courbe de difficulté progressive dès le Niveau 1 (`FACILE`), et raccourci démo `B` pour invoquer immédiatement un Boss. |

---

## 3. Mécaniques de Jeu & Expérience Utilisateur

### Prise en main immédiate (Clavier, Souris & Mobile Tactile)
- **Accueil direct :** Écran **Bienvenue → `▶ START`**, suivi du choix de personnage (**Homme** avec masque cyber ou **Femme** avec bandeau ninja).
- **Contrôles Desktop :**
  - `↑` / `W` : Saut (fissure le sol à l'atterrissage).
  - `↓` / `S` : *Crouch* au sol pour esquiver les ennemis volants (`Spam Bot`, `Phishing`), ou *Slam* en plein saut pour écraser le sol.
  - `Espace` / `Entrée` : Tir avec **visée automatique intelligente** (priorité rouge sur les menaces proches devant le joueur, puis ciblage automatique des briques et du Boss) — jouable à deux mains au clavier sans toucher la souris.
  - `Clic gauche` : Tir orienté librement vers le curseur.
  - `Shift` / `E` : *Smash Dash* pour traverser et briser les obstacles.
  - `B` : Raccourci démo jury pour faire apparaître le Boss instantanément.
- **Version Mobile & Tactile (Responsive) :**
  - Interface adaptée aux smartphones et tablettes avec boutons tactiles dédiés (`⬆️ Saut`, `⬇️ Slam`, `⚡ Dash`, `🔥 Tir`), HUD redimensionné et cartes/modales responsives.

### Progression, Niveau & Boss
- **Objectifs par niveau (`OBJECTIF`) :** Chaque niveau affiche une barre de progression claire dans le HUD (ex. `20` briques au Niveau 1, `28` au Niveau 2, etc.).
- **Boss automatique en fin de niveau :** Une fois l'objectif de briques atteint, le Boss du niveau apparaît automatiquement avec un bouclier à briser et une personnalité propre (`MÉGA-ADMIN`, `CYBER-PHANTOM`, `OVERLORD AI`, `OMEGA CORE`).
- **Transition « Screen-Shatter » :** Vaincre le Boss déclenche la fracturation visuelle et sonore de l'écran complet avant de passer au niveau suivant (avec soin de `+1 ❤️` uniquement si le joueur a perdu des vies).
- **Évolution du Dinosaure :** Le Dinosaure évolue visuellement et gagne en puissance de tir à chaque niveau (`NV.1` → `NV.2` Cyber → `NV.3` Apex `x2` dégâts → `NV.4+` Hyper Dino).

### Bonus, Pièges & Feedback
- **Jauge `TAKSSIR %` & Power-ups :** Boule de démolition (`🔨`), Triple Tir (`⚡`), Super Laser (`🔥`) et Protection (`🛡️`), équilibrés avec des pièges tirables (`💣`, `☣️`) pour maintenir un vrai challenge.
- **Célébration « Record Pulvérisé » (`localStorage`) :** À chaque nouvelle partie, si le joueur bat son meilleur score mémorisé, le Dinosaure gonfle rapidement jusqu'à `2.8x` puis éclate en `10` fragments lumineux avec onde de choc et protection temporaire avant de reprendre sa course.
- **Audio 8-bit 100 % Web Audio API :** Synthèse temps réel dans [src/components/casse-site/soundEffects.ts](src/components/casse-site/soundEffects.ts) (saut, laser, explosion, alerte météorite, bris de verre, slam, boss, victoire, game over) sans aucun fichier audio externe, avec bouton Mute (`🔊 Son` / `🔇 Muet`).
- **Rapport de Démolition :** Modale `<dialog>` en fin de partie affichant le score, le record (`localStorage`), le niveau atteint, le nombre de boss vaincus et le détail des briques détruites.
- **Intégration CHRONOS 2046 (Atari Arcade) :** Compatibilité `iframe` prête à l'emploi avec le musée 3D multijoueur CHRONOS 2046 via `window.ChronosAtari` (envoi automatique du score et des événements, et affichage du pseudo du joueur lorsqu'il joue depuis la borne Atari).

---

## 4. Architecture Technique

- **Stack :** React 19, TypeScript, Vite, HTML5 `<canvas>` 2D pur, Web Audio API natif.
- **Fichiers principaux :**
  - [index.html](index.html) & [src/main.tsx](src/main.tsx) : Point d'entrée de l'application.
  - [src/App.tsx](src/App.tsx) : Lancement direct de `CasseSiteGame`.
  - [src/components/casse-site/CasseSiteGame.tsx](src/components/casse-site/CasseSiteGame.tsx) : Boucle `requestAnimationFrame` (`deltaTime`), rendu 3D extrudé, grille perspective, fissures au sol, *Screen-Shatter*, physique, IA des boss et modale de fin.
  - [src/components/casse-site/casse-site.css](src/components/casse-site/casse-site.css) : Styles de l'interface, écrans d'accueil/sélection et `<dialog>`.
  - [src/components/casse-site/soundEffects.ts](src/components/casse-site/soundEffects.ts) : Synthétiseur rétro 8-bit Web Audio API.
  - [vercel.json](vercel.json), [public/chronos-arcade.json](public/chronos-arcade.json), [public/chronos-bridge.js](public/chronos-bridge.js), [src/types/chronos-atari.d.ts](src/types/chronos-atari.d.ts) & [public/atari-test.html](public/atari-test.html) : Intégration `iframe` + `postMessage` pour la borne Atari CHRONOS 2046.

---

## 5. Guide de Démo Jury (5 minutes)

1. **0:00 – 0:45 — Accroche & Concept :** Ouvrir l'application, présenter l'inspiration (le Dino hors-ligne transformé en défouloir anti-frustration) et cliquer sur `▶ START` puis choisir **Homme** ou **Femme**.
2. **0:45 – 2:15 — Casse-Briques & Takssir :** Montrer le tir au clavier (`Espace`), la priorité automatique sur les obstacles rouges, les fissures au sol à chaque saut (`↑`) et le *Slam* (`↓`), puis le remplissage de la jauge `TAKSSIR %` et l'objectif de niveau.
3. **2:15 – 4:00 — Boss & Screen-Shatter :** Appuyer sur `B` (ou terminer l'objectif) pour affronter **MÉGA-ADMIN**, briser son bouclier, le vaincre et montrer l'animation de **bris d'écran complet** vers le Niveau 2.
4. **4:00 – 5:00 — Fin de partie & Bilan :** Montrer la modale **Rapport de Démolition** (`localStorage`, statistiques détaillées) et conclure sur l'architecture 100 % native (Canvas 2D + Web Audio API).
