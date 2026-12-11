# Guide Bénévole — Administrer le Site du CMA Handball Sans Coder

Ce guide explique comment **n'importe quel membre autorisé du club** (bureau, chargé de communication, entraîneur, bénévole) peut mettre à jour le site internet `aubervilliershandball.fr` via **Pages CMS** (`https://app.pagescms.org`), **sans jamais manipuler de code ni Git**.

Chaque modification enregistrée dans Pages CMS met automatiquement le site public à jour en **2 à 3 minutes**.

---

## 1. Se connecter et inviter un nouveau contact / bénévole

### Première configuration (Administrateur du dépôt GitHub)
1. Ouvrez [https://app.pagescms.org](https://app.pagescms.org) et connectez-vous avec le compte GitHub du club (`CMA-Hanball`).
2. Sélectionnez le dépôt **`CMA-Hanball/CMA_Handball_SiteWeb`** (branche `main`).
3. Pages CMS lit automatiquement le fichier `.pages.yml` à la racine et affiche toutes les rubriques en français dans le menu de gauche.

### Inviter un nouveau bénévole (sans compte GitHub requis !)
1. Dans Pages CMS, ouvrez l'onglet **Collaborators** (Collaborateurs) du projet.
2. Saisissez l'adresse e-mail du bénévole (ex. `communication@aubervilliershandball.fr`).
3. Le bénévole reçoit un **lien magique par e-mail** : il clique dessus et accède directement aux formulaires visuels, sans pouvoir modifier le code ni supprimer le site.

---

## 2. Changer le Logo / Blason du Club (Futur Rebranding)

Le site affiche actuellement le blason temporaire officiel (`crest-1945-temp.jpg`). Lorsque le nouveau blason / logo sera prêt :

1. Dans le menu de gauche de Pages CMS, cliquez sur **« Identité Visuelle, Logos & Liens »**.
2. Cliquez sur le champ **« Nouveau Logo / Blason Officiel [Upload Here] »** et importez votre nouveau fichier (format **PNG fond transparent** ou **SVG** recommandé).
3. *(Optionnel)* Si vous avez une version toute blanche pour les bandeaux bleu nuit, importez-la dans **« Variante Blason Blanc »**. Sinon, laissez ce champ vide : le site encadrera automatiquement le nouveau blason proprement.
4. *(Optionnel)* Vous pouvez également mettre à jour le **Favicon**, la **Photo d'accueil**, le **Kit Presse (.ZIP)**, le **Dossier Sponsoring (.PDF)**, les **liens HelloAsso**, ou même les **couleurs Hex** du club au même endroit.
5. Cliquez sur **Enregistrer (Save)**.

> **Sécurité anti-casse :** Si le champ « Nouveau Logo » est vidé ou si un fichier est supprimé par erreur, le site rebascule automatiquement sur le blason de secours sans jamais casser l'affichage.

---

## 3. Ajouter, Modifier ou Supprimer une Fiche Joueuse / Joueur / Staff

1. Cliquez sur **« Joueuses, Joueurs & Staff (Bios) »** dans le menu de gauche.
2. **Pour ajouter une nouvelle fiche :** cliquez sur **Ajouter (Add an entry)**.
   - Renseignez le **Prénom et Nom**, le **Rôle** (Joueuse / Entraîneur / Staff médical), l'**Équipe de Rattachement** (ex. `Nationale 1 Féminine`), le **Numéro de Maillot**, le **Poste**, l'**Année d'arrivée** et le **Club précédent**.
   - Importez une **Photo Portrait Officielle** (glisser-déposer).
   - Rédigez la **Biographie & Parcours Sportif** dans l'éditeur visuel.
   - *(Optionnel)* Renseignez les statistiques saison (`Matchs joués`, `Buts marqués`, `Arrêts`).
   - Cliquez sur **Enregistrer**. La fiche apparaît automatiquement sur la page de l'équipe (`/equipes/nationale-1-feminine`, etc.).
3. **Pour modifier une fiche :** cliquez sur le nom de la personne, corrigez les champs ou changez la photo, puis cliquez sur **Enregistrer**.
4. **Pour supprimer une fiche :** ouvrez le menu `⋯` à droite de la fiche et cliquez sur **Supprimer (Delete)**.

---

## 4. Publier une Actualité ou un Compte-Rendu de Match

1. Cliquez sur **« Actualités & Vie du Club »** → **Ajouter**.
2. Remplissez le **Titre**, la **Date de Publication**, la **Catégorie** (`N1F`, `Jeunes`, `Vie du Club`, `Soirs de Match`), une **Photo de Couverture**, un **Résumé Court** et le **Texte Intégral**.
3. Laissez **« Publier sur le Site »** activé (ou décochez-le pour garder un brouillon).
4. Cochez **« Mettre en Une sur l'Accueil »** si vous voulez épingler cet article en premier.
5. Cliquez sur **Enregistrer**.

---

## 5. Mettre à Jour un Match, une Billetterie HelloAsso ou un Événement Soir de Match

- **Billetterie HelloAsso & Bannière Accueil :**
  1. Ouvrez **« Matchs & Billetterie N1F »**.
  2. Sélectionnez le match concerné (ou créez-en un nouveau).
  3. Collez le lien de votre billetterie dans **« Lien Billetterie HelloAsso »**.
  4. Cochez **« Mettre en Avant sur la Bannière Accueil »** pour l'afficher en haut de la page d'accueil avec le compte à rebours.
  5. Ajoutez une consigne si besoin (ex. *« Entrée gratuite • Ouverture des portes 19h30 »*) et cliquez sur **Enregistrer**.

- **Événements & Soirs de Match (Galas N1F, Tournois, Stages) :**
  1. Ouvrez **« Événements & Soirs de Match »** → **Ajouter** (ou cliquez sur un événement existant pour le modifier/supprimer).
  2. Ajoutez la photo/affiche, la date, l'horaire, le type d'événement et le programme, puis enregistrez.

- **Frise Historique Plein Écran (Plusieurs Photos par Époque) :**
  1. Ouvrez **« Frise Historique (1945 – Aujourd'hui) »** et choisissez une époque.
  2. Ajoutez autant de photos d'archive que souhaité dans la liste **« Photos de l'Époque »** (avec année approximative et légende) : elles défileront automatiquement en plein écran avec transitions fluides au fil du scroll.

---

## 6. Téléverser des Photos, Archives 1945 et Documents

Dans le menu **Médias** de Pages CMS, cinq bibliothèques organisées sont prêtes :
- **Photos & Médias** (`public/images/uploads`) — Actualités, portraits, albums, matchs.
- **Logos & Blasons** (`public/images/brand`) — Nouveau logo du club, blason blanc, photo d'accueil.
- **Archives 1945** (`public/images/archives`) — Scans historiques pour la **Frise Historique (1945 – Aujourd'hui)**.
- **Logos Partenaires** (`public/images/partners`) — Logos SVG/PNG des sponsors et collectivités.
- **Documents & Kits Presse** (`public/documents`) — Dossier de Sponsoring PDF, Kit Presse ZIP, communiqués PDF.

> **Rappel RGPD — Droit à l'image des mineurs :** Vérifiez systématiquement que le club dispose d'une autorisation parentale signée avant de publier la photo d'un(e) licencié(e) mineur(e).
