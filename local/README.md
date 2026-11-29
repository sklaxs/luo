# Luo — version locale (v1)

Application web **100 % locale** (HTML + CSS + JavaScript vanilla, aucune dépendance externe,
aucun appel réseau) : ouvrir `index.html` dans un navigateur (double-clic, fonctionne en
`file://`). Données persistées en **IndexedDB** (fallback `localStorage`).

## Contrat de données

Tout document manipulé est conforme à `schema/luo.schema.json` **v0.9.2** (JSON Schema 2020-12) :
entités, **sites** (localisation géographique), SI, directions, applications (hébergement = **1..n modes** — v0.9.1, ex. cloud + interne/auth), processus macro/micro (typologie ISO 9001, `s'appuie_sur`),
scénarios (`si_impactes`, `sites_impactes`, `entites_impactees` en ids), plans de continuité (scénario + `processus_ids`, multi-processus v0.9),
actions. **Import / export JSON** complet dans l'onglet Données.

## Fonctions v1

**Fenêtres d’édition** :
- **Applications** : édition en **slide-over depuis la droite (comme Paramètres)** — **clic sur le nom = ouvrir / fermer** (re-clic = fermer), la liste reste visible à gauche (~340 px), la ligne éditée est **surlignée**, **clic à l’extérieur = fermer** ; **pas de bouton Supprimer dans le panneau** (suppression via le bouton Suppr. du tableau). Le volet **alias reste un accordéon natif `<details>`** (se replie sans re-render). Les liens « apps concernées » d’un scénario basculent sur l’onglet Applications et ouvrent le slide-over.
- **Paramètres / Scénarios / Processus** : même slide-over (liste visible à gauche, élément édité surligné, **clic à l’extérieur = fermer**).

| Onglet | Fonction |
|---|---|
| **Tableau de bord** | KPIs, avancement par direction, processus prioritaires (note ≥ 12) pour le scénario courant |
| **Sélection** | **Matrice 4×4** dépendance TIC × urgence à gauche, **cartographie à droite avec entourage rouge** ; présélection automatique **note ≥ 9**, forçage manuel en dessous ; sélection au niveau processus micro |
| **Cartographie** | **2 niveaux (v0.9.2)** : vue principale = une **tuile par processus macro** (groupées par typologie ISO 9001, transverses en zone pointillée, bande « Sans macro » pour les orphelins), **filtrable par entité (onglets) et par direction** (mutualisés/transverses conservés). **Clic sur la tuile / le nom = zoom** sur la cartographie du processus (ses **sous-processus uniquement**, toutes entités confondues ; un macro sans sous-processus = cartographie **vide**, le macro lui-même n'y figure jamais) ; **✎ (crayon) = éditer** (macro → `editSimple`, sous-processus → `editMicro`) ; en zoom : **matrice 4×4 dépendance TIC × urgence à gauche** (sélecteur de scénario, comme la page Sélection) et **analyse de tous les scénarios en dessous** (notes par sous-processus, « à traiter », liens plan/scénario). Un seul bouton **« + Processus »** contextuel : macro en vue principale, sous-processus pré-rempli (macro zoomé) en zoom. Plus de « + Site » / « + SI » dans la carto (onglet Paramètres) ; onglets d'entités avec **✎ renommer** ; « Vue liste » pour le CRUD complet |
| **Applications** | Tableau **triable** (clic en-têtes ▲▼) et **filtrable** (texte, processus lié, SI, hébergement (mode), tag scénario). **Clic sur le nom = éditer en slide-over** (identité + alias en `<details>` + SI + processus liés + tags). **Criticité en boutons 1-4 dans le tableau ET dans le panneau d’édition** (même format que les niveaux de dépendance). Tags scénarios en **chips dynamiques** : saisie **en ligne dans le tableau** (autocomplétion, Entrée, crée le scénario si inconnu, **affiché sans rafraîchir la page**), **✕ sur chaque chip pour retirer le tag directement**, cellule qui **wrappe sur plusieurs lignes** quand il y a beaucoup de tags. | Recherche **nom + alias + éditeur** (le **focus est conservé** en tapant), import/export CSV (`;` UTF-8, colonne `hebergement_modes` — **v0.9.1** : modes séparés par `|`, rétro-compat `hebergement_mode` ; réconciliation sur `nom_officiel`, absentes du CSV **supprimées** + dépendances nettoyées). **Panneau d’édition complet** (clic sur le nom ou +) : id éditable (proposé pseudo-aléatoire, renommage répercuté sur les refs), éditeur (datalist), **commentaire** (ex-catégorie), **alias en volet accordéon `<details>`** (summary « Alias (n) », placé **au-dessus de Nom officiel**, champs en pleine largeur), hébergement = **1..n modes** en **multi-select** (DC en propre / DC externe / cloud AWS… / autre — **v0.9.1** : ex. cloud + dc_propre, l'app est en SaaS mais a une dépendance « interne » type authentification ; v0.7.2 : plus de site sur l'app) : le site physique se déduit **par héritage via les SI** de l'app (app → `si_operants` → `SI.hebergement` = sites, qui portent la localisation géographique), **SI opérants en menu déroulant multiple** (remonté avant le site d'hébergement), criticité 1-4 en boutons **gradient 1=vert / 2=jaune / 3=orange / 4=rouge** + **💬 bulle justification en ligne** à côté des boutons 1-4 dans le tableau. **Liaison processus dans les 2 sens** : processus liés avec niveau 1-4 éditable (bouton **Suppr.** après le gradient 1-4 = retirer la liaison) + sélecteur pour lier (dans le panneau app ET depuis la fiche processus). **Tags = applications uniquement** (jamais sur les processus) |
| **Scénarios** | SI / sites / entités impactés, postulats, tag (nom court), **applications impactées/concernées dérivées et cliquables**, **édition du contenu (clic sur le nom)**, **« Voir par processus »** (v0.9 : vue par processus, case « à traiter » persistée dans `processus_retenus` — décision DG, puis travail processus par processus) |
| **Plans** | Un plan par **scénario + sélection de processus** (v0.9 : `processus_ids` + `par_processus`), **assistant 7 écrans** : **1. Processus concernés** → puis par processus : activités 4 modes → **procédures mobilisées** (bibliothèque du processus, réutilisable multi-scénarios via `scenarios_concernees`) → **actions récurrentes mobilisées** (idem) → **blocs complémentaires à vérifier** (suggérés selon le **type du scénario** — ex. incendie = aucun bloc standard, ransomware = fichiers exportés + mots de passe + PC hors domaine ; chaque bloc « retenu »/« non retenu » avec **champs libres clé/valeur ajoutables**) → communication → **revue DG (toujours dernière étape)**. Avancement calculé depuis les sections (1 étape processus + 4/processus + communication + revue DG communes). **v0.9** : procédures/actions **éditables en slide-over (clic sur le nom)** avec Suppr. propagée + bouton « action récurrente de MAJ ». Migration auto des documents v0.7.x/v0.8.x. **v0.8.1** : procédures avec **id** + **tags** scénarios, ajout en slide-over (nouvelle/existante), action récurrente en slide-over |
| **Actions** | Suivi, actions en retard |
| **Données** | Export/import JSON, charger l'exemple, réinitialiser. **L'exemple embarqué = tes 2 entités : « Agglomération » (code `AGGLO`) et « Ville centre » (code `VC`)** (voir `schema/exemple-donnees.json`) |
| **Paramètres** | Bouton **+ collé au titre** de chaque section ; **clic sur le nom = éditer** (l'**id est masqué dans les listes** mais **éditable dans le panneau**, renommage propagé aux références). Référentiels : **entités** (le **code = identifiant**, plus d'id séparé), **sites** (localisation + **tag libre**), **SI conceptuels** (hébergement = sites résolus en noms). **Plus de référentiels de types depuis v0.6** : les modes d'hébergement (DC en propre / DC externe / cloud / autre) sont un choix fixe côté application |

**Livrable 16:9** (gabarit exécutif : synthèse + 1 slide par processus sélectionné) : bouton
« Livrable 16:9 » puis impression PDF (`@page 13.333in × 7.5in`), sur la charte graphique de Paul
(`docs/charte-graphique.md`).

## Calculs (cadrage v0.3)

- `note = dependance_tic × urgence` (1-16), par scénario, stockée dans `notes_par_scenario` ;
  seuil **≥ 12 = prioritaire**, présélection « à traiter » **≥ 9** ; modifiable en atelier
  (`modifie_manuellement`).
- `dependance_tic` = niveau max des dépendances aux applications impactées par le scénario
  (SI opérant impacté **ou** SI hébergé sur un site impacté — **v0.9.1** : `SI.hebergement` ∩ `scenario.sites_impactes` — **ou** tag `scenarios_concernes`).
- `urgence` : impératif=4, 3 jours=3, 1 semaine=2, 1 mois/1 trimestre=1.
- `avancement` du plan = % des 6 sections faites (calculé, jamais saisi) : activités, procédures mobilisées, actions mobilisées, blocs vérifiés (actif renseigné), communication, revue DG validée.

## Fichiers

- `index.html` — structure (topbar + onglets)
- `styles.css` — charte graphique Paul + composants Luo (matrice, cartographie, assistant)
- `app.js` — état (IndexedDB), logique métier (exportée en `LuoCalc` pour tests node), rendus
- `exemple-donnees.js` — jeu de données exemple (généré depuis `schema/exemple-donnees.json` : entités **Agglomération** et **Ville centre**)

## Tests

```bash
node --check local/app.js
node local/tests/smoke.js   # non-régression UI (stubs DOM, 154 assertions : **v0.9.2 cartographie 2 niveaux** (vue principale = tuiles macros, clic = zoom sous-processus, ✎ = éditer, un seul « + Processus » contextuel, zoom vide = vide sans création parasite, matrice 4×4 + analyse des scénarios dans la vue processus, plus de + Site/+ SI dans la carto), **v0.9.1 hébergement app 1..n modes** (multi-select f-mode, colonne jointure « + », CSV `hebergement_modes` séparés par `|`, migration `mode`→`modes`, **dérivation des apps impactées par site** `SI.hebergement` ∩ `sites_impactes` — ex. incendie DC Paris), **v0.9 plan multi-processus** (processus_ids + par_processus, étape 1 « Processus concernés », procédures/actions éditables en slide-over via clic sur le nom avec Suppr. propagée + bouton MAJ, carto par direction + zoom processus, scénario « vu par processus » avec processus_retenus), **v0.8.1** (procédures : id éditable, tags scénarios en chips, ajout en **slide-over** via « + Nouvelle procédure » / « + Procédure existante », plus de champ support ; activités : **badges mode maintenue=vert/dégradée=orange/arrêtée=rouge**, **durée d'arrêt proposée seulement si mode arrêtée**, plus de champ modalités ; migration v0.8.0→v0.8.1 nettoie support/modalités ; brand sans « version locale… »), **v0.8 plan souple** (migration v0.7→v0.8, blocs suggérés selon type de scénario, champs libres, revue DG dernière étape, avancement 6 sections, bibliothèques processus), slide-over apps aussi (comme paramètres : plus d’accordéon inline, spacer clic extérieur, re-clic = fermer, plus de Suppr. dans le panneau, alias en <details>), surlignage, tri par en-têtes, focus recherche, tags en ligne + ✕, panneau app unique, criticité en boutons 1-4 dans le tableau ET le panneau, **bulle 💬 justification en ligne**, dépendance ✕ = retirer, **création via les + de Paramètres (onclick inline évalué)**, **v0.7.2 : plus de champ site d'hébergement sur l'app (héritage via le SI), alias au-dessus de Nom officiel, gradient 2=jaune**, v0.7.1 : catégorie renommée commentaire, libellés nettoyés, gradient vert→rouge, Suppr. après le gradient, SI en menu déroulant, plus de colonne Localisation, v0.7 : entité.code = identifiant, site.tag libre, SI.hébergement, app.hebergement = {mode, site_id?} sans localisation, CSV hebergement_site, v0.6 : hébergement en mode (enum), alias en <details>, CSV hebergement_mode, renommage propagé, refs résolues…)
node -e "const C=require('./local/app.js'); const d=require('./schema/exemple-donnees.json'); console.log(C.noteCalculee(d, C.byId(d,'processus_micro','mic-paie-a'), C.byId(d,'scenarios','sce-rw-gestion')))"  # 16
```
