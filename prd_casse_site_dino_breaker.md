# PRD — Casse-Site : Dino Breaker (Nuit de l'Info 2026)

## 1. Contexte & Objectifs
* **Défi principal :** Capgemini — *Casse-site* (« revisiter le célèbre casse-briques », « nous voulons casser quelque chose »).
* **Contrainte transverse :** Red Bull — Consommation mémoire totale du site **inférieure à 300 Mo RAM** lors de la navigation utilisateur.
* **Concept :** Un mini-jeu *Endless Runner / Brick Breaker* inspiré du Dinosaure de Chrome, déclenché directement sur la page principale du site web de l'équipe, où les briques à détruire sont les composants réels du site.
* **Critères de succès :**
  1. Jeu intégré au site national et hébergé en ligne (Vercel / Netlify / GitHub Pages).
  2. Démo fluide de 5 minutes devant au moins 2 examinateurs (0 crash, fun immédiat).
  3. Empreinte mémoire du module de jeu **< 5 Mo RAM** et nettoyage complet à la fermeture.

---

## 2. Parcours Utilisateur (User Flow)
1. **Découverte (Easter Egg) :** L'utilisateur navigue sur le site principal et repère un bouton discret dans le Footer/Header intitulé **`⚠️ Ne pas toucher`** (ou tape le mot-clé `break` au clavier).
2. **Activation :** Au clic, une couche `<canvas>` 2D transparente s'affiche par-dessus la page active (sans redirection ni rechargement), avec l'interface du site légèrement assombrie en arrière-plan.
3. **Gameplay :** Le Dinosaure court automatiquement sur une ligne au bas de l'écran. La vitesse augmente progressivement avec le temps et le score.
4. **Fin de partie (Victoire / Game Over) :** Affichage d'une modale **"Rapport de Démolition"** avec le score, le record (`localStorage`), le nombre de composants détruits, et deux actions : **`Rejouer`** ou **`Réparer le site`** (retour immédiat au site intact).

---

## 3. Spécifications Fonctionnelles (Core Mechanics)

| ID | Fonctionnalité | Description & Comportement attendu | Contrôles |
| :--- | :--- | :--- | :--- |
| **F1** | **Déplacement & Esquive** | Le Dinosaure court vers la droite (défilement horizontal). Il peut sauter par-dessus les obstacles au sol et se baisser (*Crouch*) pour esquiver les ennemis aériens. | `Flèche Haut ↑` / `W` (Saut)<br>`Flèche Bas ↓` / `S` (Crouch) |
| **F2** | **Tir & Casse-Briques (Source = DOM)** | Au lancement, le script scanne les éléments visibles du site (`button`, `.card`, `img`, `h2`) pour générer des briques cibles. Le joueur tire un projectile qui fait éclater ces briques en particules avec `+100 pts`. | `Espace` / `Entrée` / Clic |
| **F3** | **Obstacles Mortels (Sol & Air)** | • **Sol :** Blocs rouges (`Erreur 404`, `Bug`, `Virus`) — indestructibles, mortels au contact.<br>• **Air :** Ennemis volants (`Spam Bot`, `Phishing`) à hauteur moyenne — esquivables via *Crouch* (`↓`). | Esquive uniquement |
| **F4** | **Pluie de Météorites** | À partir de `500 pts`, des météorites (`Crash Serveur`, `DDoS`) tombent en diagonale depuis le haut de l'écran, précédées d'un indicateur visuel d'alerte (`⚠️`) 1 seconde avant impact. | Esquive gauche/droite ou saut |
| **F5** | **Boss Final : Méga-Admin** | À `1500 pts`, apparition du Boss **Méga-Admin** avec barre de vie (`HP`) et bouclier de briques. Le joueur doit briser son bouclier et le toucher 5 fois tout en évitant ses projectiles. | Tir (`Espace`) + Esquive |
| **F6** | **Feedback Sensoriel ("Juice")** | • **Micro Screen Shake :** Légère secousse du canvas à chaque brique cassée.<br>• **Audio Rétro 8-bit :** Bruitages synthétisés en temps réel via **Web Audio API** (saut, tir, explosion, game over) avec bouton Mute (`🔊/🔇`). | Automatique + Bouton Mute |
| **F7** | **Rapport de Démolition** | Écran de fin affichant : Score final, Meilleur score, Détail des éléments cassés (ex: *12 boutons détruits, 4 cartes explosées*), bouton **`Rejouer`**, et bouton **`Réparer le site`**. | Souris / Clavier |

---

## 4. Spécifications Techniques & Architecture

### Stack imposée
* **Langage & Framework :** TypeScript + React (`CasseSiteGame.tsx`) — adaptable en Vanilla JS si nécessaire.
* **Moteur de rendu :** HTML5 `<canvas>` 2D pur (interdiction d'utiliser Three.js, Phaser ou Matter.js).
* **Audio :** Web Audio API natif (0 fichier `.mp3`/`.wav` chargé en mémoire).

### Architecture des composants
```text
src/
└── components/
    └── casse-site/
        ├── CasseSiteGame.tsx   # Composant principal (Canvas, boucle de jeu, UI fin)
        ├── domScanner.ts       # Extraction des éléments du DOM (boutons, cartes, titres)
        └── soundEffects.ts     # Synthétiseur 8-bit léger (Web Audio API)
```

### Contraintes de Performance (Compatibilité Défi Red Bull < 300 Mo)
1. **Boucle unique :** Utilisation d'un seul `requestAnimationFrame` avec gestion propre du `deltaTime`.
2. **Pool de particules limité :** Maximum `30` particules actives simultanément à l'écran (réutilisation ou suppression immédiate hors écran) pour éviter toute fuite mémoire (*Memory Leak*).
3. **Cleanup strict :** Au clic sur **`Réparer le site`** (ou démontage du composant), exécution obligatoire de `cancelAnimationFrame`, suppression de tous les `window.removeEventListener`, et remise à `null` du contexte canvas.

---

## 5. Plan de Livraison (Roadmap Nuit de l'Info)

* **Étape 1 — MVP (1h30) :** Canvas overlay + bouton `⚠️ Ne pas toucher` + Dinosaure (course, saut, crouch) + scan des boutons du site + tir (`Espace`) + obstacles rouges `404`.
* **Étape 2 — Enrichissement (1h00) :** Ennemis volants (`Spam Bot`), météorites diagonales, *Micro Screen Shake* et sons 8-bit Web Audio.
* **Étape 3 — Boss & Finition (1h00) :** Boss *Méga-Admin* à `1500 pts`, modale *Rapport de Démolition*, et vérification mémoire dans Chrome DevTools (`Shift + Esc`).