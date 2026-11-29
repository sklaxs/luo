# Luo - Cadrage du developpement

Version 1.2 - 15/11/2026 (v0.9.2 : cartographie à 2 niveaux — macro → sous-processus, clic = vue, ✎ = éditer, matrice + analyse des scénarios dans la vue processus)

## 1. Contexte

La demarche actuelle de formalisation des plans de continuite d'activite (PCA) repose sur un
PowerPoint complete direction par direction, processus par processus. Cette methode presente
cinq limites connues :

1. Biais de perimetre : seule le systeme d'information de gestion est cadre. Le SI geographique,
le SI industriel et le SI batimentaire ne sont pas traites.
2. Biais de scenario : seul le scenario ransomware sur le SI de gestion est cadre. Le DDoS, la
panne logicielle, la coupure electrique, la coupure des liens reseaux, l'incendie de data
center ne le sont pas.
3. Cartographie incomplete : les processus sont cartes direction par direction, sans
cartographie macro validee par la direction generale.
4. Ressaisie : plus de 60 processus, autant de fichiers PowerPoint, aucune source de verite
unique. Les applications, referents, procedures et points de contact sont ressaisis partout.
5. Non suivi : l'avancement par direction et les actions recurrentes ne sont pas traces
de maniere consolidated.

La structure comporte 7 entites avec des directions distinctes, une direction informatique
operant pour toutes, et vise une huitieme entite a moyen terme. Un meme logiciel peut porter
un nom different par entite (rebranding).

## 2. Objectifs de Luo

Luo doit permettre, dans un seul outil :

- structurer les cartographies de processus macro (valides direction generale) puis micro
  (par direction), sur plusieurs entités, avec un modele extensible (8e entite sans reconfi);
- recenser les applications, avec leurs alias par entite, leur hebergement, les SI qui les
  operent, leur disponibilite habituelle et leurs periodes critiques (ex : paie);
- qualifier la dependance processus / application (niveau 1 a 4, justification, periodes de
  renforcement) puis la dependance du processus a l'informatique;
- definir plusieurs scenarios de crise informatique au-dela du seul ransomware SI de gestion;
- ventiler chaque processus en activites (maintenues, degradees, arretees, nouvelles) et
  construire le plan de continuite associe a un couple processus / scenario;
- tracer les procedures, actions recurrentes, fichiers a exporter, mots de passe, PC hors
  domaine et volets communication;
- suivre l'avancement de construction des plans, direction par direction, et piloter les
  actions par echeance avec relances;
- presenter les plans a la direction generale sans entrer dans le detail operationnel.

## 3. Principes directeurs

1. Source de verite unique : les donnees vivent dans le modele commun. Le livrable
   PowerPoint est une generation, pas un document a maintenir.
2. Contrat de donnees commun : un schema JSON versionne est partage par les deux versions
   de l'outil (locale et hebergee). Toute evolution du modele incremente ce schema.
3. Multi-SI : chaque application reference le ou les systemes d'information qui l'operent.
   Les scenarios declarent les SI impactes. Un processus est donc impacte ou non selon le
   scenario.
4. Multi-scenario : un meme plan de processus peut se decliner par scenario. Le scenario
   ransomware SI de gestion est le premier, pas l'unique.
5. Multi-entites : entites, directions et processus sont reles par identifiants. L'ajout
   d'une entite est une operation de donnee, pas de structure.
6. Donnees calculees et tracees : la note de processus, l'avancement et les applications
   impactees par scenario sont derives des donnees saisies, jamais ressaisies.
7. Sobriete fonctionnelle : chaque ecran repond a une tache ; pas de fonctionnalite sans
   cas d'usage issu de la demarche PCA ; la complexite est masquee, pas supprimee (voir 4).

## 4. Principes UX

L'effort UX est une exigence de premier rang, au meme titre que le modele de donnees. Trois
objectifs : que la personne comprenne ce qui lui est demande au moment ou on le lui demande,
que l'outil reste simple tant que faire se peut, et que la direction generale lise une
synthese sans se confronter au detail.

### 4.1 Comprendre ce qui est demande

- Saisie par etapes type assistant : un ecran, une question, une reponse. L'utilisateur ne
  voit jamais l'integralite de la fiche en cours de construction.
- Libelles en langage metier, jamais en jargon informatique. Les echelles sont explicites
  au moment du choix : la dependance 1 a 4 affiche sa legende (mineur, faible, significatif,
  critique) avec un exemple, pas dans une aide a part.
- Justifications guidees : chaque champ qualitatif est precede de la question a laquelle il
  repond (pourquoi cette dependance, comment cette activite est degradee).
- Mode atelier : questionnaire imprimable genere par processus pour preparer et mener
  l'atelier avec le referent interne. L'outil le produit depuis les donnees deja saisies
  et sert de support de ressaisie, jamais de double saisie parallele.
- Aides contextuelles : infobulle par champ, exemple pre-rempli grise dans les champs libres.
- Tout champ requis explique sa raison. Rien d'obligatoire cache ou implicite.

### 4.2 Maitriser la complexite

- Un perimetre par ecran : la fiche plan complete n'est jamais affichee d'un bloc, la
  navigation se fait par sections.
- Options avancees repliees par defaut (periodes de renforcement, urgences de
  retablissement, prerequis metier, periodes critiques des applications).
- Reutilisation systematique : referents, points de contact, applications et procedures
  saisis une fois sont proposes automatiquement partout ou ils sont pertonents.
- Pas de parametrage superflu au demarrage : les enumerations du schema font foi ; aucune
  gestion de typologies personnalisables avant qu'un besoin reel n'apparaisse.
- Terminologie unique : un concept, un libelle, dans l'outil comme dans les livrables.
- Erreurs exprimees en consequence metier (ce processus reste incomplet car sa priorite
  de service n'est pas validee), pas en message technique.

### 4.3 Presenter a la direction generale sans entrer dans le detail

- Vue executive par processus : un ecran de synthese avec la note, la priorite de service,
  la repartition des activites (maintenues, degradees, arretees, nouvelles), les durees
  d'arret minimales et l'avancement. Sans les procedures, ni les fichiers a exporter, ni
  la saisie detaillee.
- Vue d'ensemble par direction et par entite : processus les plus prioritaires, avancement,
  actions en retard, revalidations a echeance.
- Deux gabarits de generation de livrable : executif (support de direction generale,
  condense, une a deux diapositives par processus) et complet (fiche referent, alimente le
  classeur rouge). Le gabarit executif est derive du complet, pas redige separement.
- Role board de la version hebergee : acces a la vue executive uniquement.

### 4.4 Selectionner les processus a traiter

- Ecran de selection dedie : matrice 4x4 a gauche (dependance_tic x urgence, chaque case
  regroupe les processus dont la note tombe dedans), et a droite la cartographie des
  processus avec entourage rouge sur les processus selectionnes (traites) et non selectionnes.
- Preselection automatique : processus de note >= 9 selectionnes par defaut ; un processus
  a note < 9 (ex : 8) se force manuellement en cliquant sa case dans la matrice ou son
  processus dans la cartographie.
- La selection porte sur les processus micro (par direction) ; elle pilote quels plans de
  continuite sont construits en priorite.

## 5. Schema de donnees

(v0.7 : entite.code = identifiant ; site.tag libre ; SI.hebergement ; app.hebergement = {mode, site_id?}. v0.7.1 : categorie -> commentaire. v0.7.2 : app.hebergement = {mode} seul (héritage du site via le SI). Schéma v0.7.2, exemple v0.7.2.)

Reference : schema/luo.schema.json (JSON Schema 2020-12, v0.2). Un fichier de donnees Luo est un
document JSON conforme a ce schema, utilisable tel quel en import/export par la version
locale, et servi par l'API de la version hebergee.

Objets et relations :

- site : data center ou site metier, avec localisation geographique (ville, pays) et tag LIBRE (v0.7 : plus de type enum ; ex. DC, usine, local technique).
  Reference par id par les SI (hebergement), les applications (hebergement.site_id) et les scenarios (sites_impactes).
  Sert les scenarios localises (incendie d'un data center) et la souveraineté (SaaS multi-pays).
- systeme_information (SI conceptuel : SI de gestion, SI geographique, SI RH, SI industriel,
  SI batimentaire, SI de supervision urbaine…) : nom + description + hebergement (v0.7 : ids de
  sites hebergeant le SI conceptuel, herite par les applications de ce SI). Plus de référentiel de
  types de SI depuis v0.6.
- entite : code = identifiant unique (v0.7 : plus d’id séparé, le code fait référence ; ex. AGGLO, VC), nom, active. 7 entites, extensible.
- direction : rattachee a une entite.
- application : présente dans un ensemble conceptuel = les SI auxquels elle appartient
  (si_operants, 0..n : SI de gestion, SI geographique, SI RH…), et présente physiquement selon un
  modes d'hébergement FIXES (enum, plus de référentiel paramétrable depuis v0.6) :
  hebergement.modes ⊆ {dc_propre, dc_externe, cloud, autre} — **1..n modes depuis v0.9.1**
  (ex. cloud + dc_propre : l'app est en SaaS mais a une dépendance « interne », type authentification ;
  DC en propre / DC externe (hébergeur ou éditeur SaaS) / cloud infra virtualisée mouvante type
  microservices AWS) — v0.7.2 : plus de site_id
  sur l'app ; le site physique se déduit PAR HÉRITAGE via les SI de l'app (si_operants -> SI.hebergement
  = sites ; c'est le site qui porte la localisation géographique).
  Champs : nom officiel unique + alias par entité (volet accordéon <details>), éditeur (autocomplétion), commentaire (v0.7.1 : ex-catégorie), contrat,
  criticité 1-4 + justification (boutons 1-4 dans le tableau ET dans le panneau ; bulle 💬 à côté des
  boutons dans le tableau pour saisir la justification en ligne). Reliée à 1 ou x processus :
  dépendance du processus à l'application (stockée côté processus dans
  dependances_applications, dérivée côté application dans processus_lies). Tag explicite
  scenarios_concernes (présent = concerné). Plus de cmdb/actif/disponible_sans_si_interne :
  une application inactive est supprimée (et ses dépendances nettoyées).
- processus_macro : cartographie globale, validee direction generale, avec niveau de
  sensibilite pour orienter les priorites de construction, typologie ISO 9001 (pilotage,
  realisation, support, autre) et, pour les processus transverses de support/pilotage,
  direction_operante_id (ex : gestion RH operee par la DRH).
- processus_micro : rattache a une direction et a un processus macro. Typologie ISO 9001
  propre (chaque direction a aussi ses processus locaux de pilotage et de support ; sinon
  herite du macro). Champ s'appuie_sur : ids de processus_micro d'autres directions sur
  lesquels le processus s'appuie (ex : declaration des absences via le processus RH de la
  DRH, eventuellement avec un processus intermediaire local type tableur). Contient la
  priorite de service (imperatif, 3 jours, 1 semaine, 1 mois, 1 trimestre), le referent
  interne avec date de validation et prochaine revalidation annuelle, les points de contact
  usager (physique, telephone, portable, mail, accueil, avec localisation), les dependances
  application par application (niveau, justification, periodes de renforcement), et les
  notes calculees par scenario (notes_par_scenario).
- scenario : format libre + tag (nom court utilisable comme tag, ex. isol_si_gestion_ransom) :
  Internet maintenu ou non, etc.), SI impactes, sites impactes (ids de sites, ex. incendie
  d'un data center) et entites impactees, duree estimee, mesures SI attendues avec
  prerequis metier.
- plan_continuite : couple (processus, scenario). Statut, avancement calcule depuis 6
  sections (jamais saisi), activites en 4 modes, procedures_mobilisees et actions_mobilisees
  (refs vers les bibliotheques du processus_micro), blocs_complementaires specifiques au
  couple (fichiers a exporter, mots de passe, PC hors domaine, ou bloc libre — suggeres selon
  le type du scenario, actif ou non retenu, champs libres cle/valeur), communication interne
  et externe, revue_dg (toujours derniere etape de tous les plans).
- processus_micro : bibliotheque_procedures et actions_recurrentes (toujours applicables aux
  plans du processus ; scenarios_concernees vide = tous les scenarios, sinon liste des
  scenarios ou l'element est particulierement utile — reutilisation multi-scenarios).
- action : descriptif, type (construction, recherche, revalidation, test), referent, acteur,
  date cible, statut, recurrence avec relances.
- utilisateur : version hebergee uniquement.

Regle de calcul retenue pour la note de processus (v0.3) :

- dependance_tic du processus = niveau maximal de dependance des applications impactees
  par le scenario ;
- urgence derivee de la priorite de service : imperatif = 4, 3 jours = 3, 1 semaine = 2,
  1 mois ou 1 trimestre = 1 ;
- note = dependance_tic x urgence, de 1 a 16, calculee et stockee par scenario
  (notes_par_scenario, une entree par scenario) ;
- seuil retenu : note >= 12 = processus prioritaire dans le PCA du scenario considere ;
- preselection des processus a traiter : note >= 9, visualisee via la matrice 4x4
  dependance x urgence (voir 4.4) ; un processus a note < 9 peut etre force manuellement.

L'outil doit afficher cette note comme proposition modifiable (modifie_manuellement), pour
garder la main sur la qualification finale en atelier. La priorite de service reste
librement ajustable lors de l'echange avec le referent interne (pas de validation formelle
tracee dans le modele de donnees).

Regle de derivation des applications impactees par scenario (v0.4) : une application est impactee
si au moins un SI operant est liste dans si_impactes, ou si son hebergement est localise sur
un site impacte (sites_impactes), OU si elle porte le tag scenarios_concernes contenant ce
scenario (cas limites : compromission d'un compte SaaS, panne editeur, etc.). **RESOLU v0.9.1** :
la dérivation par localisation d'hébergement est en place — si un SI est hébergé sur un site
impacté (SI.hebergement ∩ scenario.sites_impactes), toutes les applications de ce SI sont
impactées (3e source de dérivation, avec si_impactes et le tag scenarios_concernes).
Les applications hebergees hors SI interne (SaaS, Internet) restent
disponibles sauf si le scenario vise explicitement le SI de gestion (messagerie, gestionnaire
de mots de passe). C'est le role des postulats du scenario de trancher ces cas limites.

## 6. Modules fonctionnels

### 6.1 Entites et cartographie

- Saisie des entites, directions, referents de direction, et des sites (data centers, sites
  metier) avec localisation geographique.
- Cartographie macro : visualisation de l'ensemble des processus macro, validation DG,
  niveau de sensibilite pour orienter ou commencer.
- Typologie ISO 9001 retenue : pilotage / realisation / support (+ autre), champ typologie
  sur processus macro et micro. La cartographie macro comporte aussi les processus
  transverses de support/pilotage (ex : gestion RH), avec direction_operante_id.
- Chaque direction fait apparaitre dans sa cartographie ses propres processus de pilotage
  (ex : definition des orientations strategiques de la direction) et de support (fournisseurs,
  budget/comptabilite, RH locaux).
- Un processus ressource local peut s'appuyer sur le processus opere par la direction dont
  c'est le metier (champ s'appuie_sur, ex : declaration des absences via le processus RH de la
  DRH), eventuellement avec un processus intermediaire local (tableur) pour les grosses
  directions.
- Navigation proposee : processus macro -> directions qui l'operent (toutes entités) ->
  processus micro de chaque direction.
- v0.9 : la cartographie se filtre PAR DIRECTION (une cartographie par direction, pas un
  mélange — les processus mutualisés/transverses restent visibles) et se ZOOM sur un
  processus macro (clic sur son nom ou select « Processus ») : on reconstruit alors la
  cartographie du processus, uniquement avec ses sous-processus identifiés.
- **v0.9.2 : la cartographie est à 2 niveaux explicites.** Vue principale = une tuile par
  **processus macro** (groupées par typologie, transverses en zone pointillée, bande
  « Sans macro » pour les orphelins) ; **clic sur la tuile / le nom = zoom** sur la
  cartographie de ses sous-processus, **✎ (crayon) = éditer**. En vue zoom : sous-processus
  uniquement (toutes entités confondues ; le macro lui-même n'y figure jamais, et un macro
  sans sous-processus donne une cartographie **vide** — aucun ajout parasite), **matrice 4×4
  dépendance TIC × urgence à gauche** (comme la page Sélection, avec sélecteur de scénario)
  et **en dessous l'analyse de tous les scénarios** relatifs à ce processus (notes par
  sous-processus, décision DG « à traiter », liens plan/scénario). Un seul bouton
  **« + Processus »** : ajoute un **macro** en vue principale, un **sous-processus pré-rempli
  (macro zoomé)** en vue zoom. Plus de « + Site » / « + SI » dans la cartographie (onglet
  Paramètres uniquement) ; « + Direction » conservé.

### 6.2 Applications

- Page Paramètres dédiée aux référentiels (entités, sites, SI — plus de référentiels de types
  depuis v0.6) : bouton « + » à côté de chaque titre ; édition par clic sur le nom (id masqué
  dans les listes, éditable dans le panneau).
- Tableau des applications triable (clic sur les en-têtes : alpha/anti-alpha, par éditeur, type
  d'hébergement (modes), criticité, nb de processus liés, nb de tags) et filtrable (recherche texte nom/
  alias, processus lié, SI, hébergement (mode), tag scénario).
- Clic sur le nom de l'application = édition directe (fiche complète). Criticité révisable en
  ligne dans le tableau (boutons 1-4, même format que les niveaux de dépendance) pour comparer
  les applications et réviser au fil de l'eau.
- Fiche application : id éditable (proposé pseudo-aléatoire, renommage répercuté sur les
  références), nom officiel, éditeur avec autocomplétion, commentaire (ex-catégorie), alias par entité, type
  d'hébergement (1..n modes en multi-select — v0.9.1, ex. cloud + interne pour l'authentification),
  SI opérants, criticité.
- Liaison processus dans les deux sens (sélecteur depuis la fiche app, sélecteur/recherche depuis
  la fiche processus) ; source de vérité côté processus (dependances_applications).
- Tags scénarios saisis dynamiquement sur l'application (champ tag + Entrée) : un tag inconnu
  crée le scénario correspondant ; les tags apparaissent en chips (#tag) retirables d'un clic.
- Import/export CSV : `;` UTF-8, réconciliation sur nom_officiel ; les absentes du CSV sont
  supprimées (dépendances nettoyées). Colonnes : nom_officiel, éditeur, commentaire,
  **hebergement_modes** (v0.9.1 : 1..n modes séparés par `|` ; rétro-compat `hebergement_mode` /
  `type_hebergement`), si_operants, criticite_niveau, criticite_justification.

### 6.3 Qualification

- Par processus : selection des applications dependantes, niveau 1-4 avec justification
  obligatoire, periodes de renforcement (ex : dependance accrue en fin de mois pour la paie).
- Priorite de service du processus, validable en atelier avec le directeur puis le referent
  interne (double validation tracee).
- Note de processus calculee par scenario, modifiable.
- Mode atelier : generation du questionnaire imprimable du processus pour l'atelier.

### 6.4 Scenarios

Catalogue initial propose (chacun devant justifier un PCA des sa duree estimee depasse la
demi-journee) :

1. Ransomware avec mise en securite du SI de gestion (scenario actuel).
2. Ransomware avec mise en securite du SI industriel.
3. Ransomware avec mise en securite du SI geographique.
4. Ransomware avec mise en securite du SI batimentaire.
5. DDoS prolonge sur les services exposes.
6. Panne logicielle majeure (éditeur, SaaS) ou regression apres mise a jour.
7. Coupure electrique prolongee des sites.
8. Coupure des liens reseaux principaux (opérateur, boucle locale).
9. Incendie ou sinistre d'un data center.
10. Compromission d'un compte d'administration d'un SaaS critique.

Format libre pour la description, avec postulats obligatoires pour fixer les regles de
derivation (messagerie, Internet, mots de passe).
- v0.9 : édition du contenu d'un scénario (clic sur son nom) + VUE PAR PROCESSUS du
  scénario : liste des processus avec leur note, case « à traiter » persistée dans
  scenario.processus_retenus — c'est la décision DG « sur ce scénario, on ne travaille que
  sur ces processus-là » ; le travail avec les directions se fait ensuite processus par
  processus. Le plan PCA du scénario préselectionne ces processus.

### 6.5 Mesures SI attendues et prerequis metier

Chaque scenario liste les mesures que la direction informatique operera, et pour chacune
le travail attendu de la direction metier en amont. Exemples pour un ransomware SI de
gestion : export des mots de passe des applications hebergees, donnees exportees sur PC
hors domaine, listing des fichiers a exporter. Exemples proposes pour un ransomware SI
industriel (reponse a la question ouverte) :

- dossier papier par installation : plans, schemas, configurations des automates et
  organes de commande, nomenclatures des capteurs ;
- procedures de conduite en mode manuel consignees et testees (vannes, by-pass, modes
  degradés documentes) ;
- consignes de releve manuel chronique des grandeurs utiles (compteurs, pressions,
  temperatures), avec points de mesure arretes et periodicite ;
- moyens de communication hors bande entre exploitation, supervision et direction
  informatique (radios, telephones portable du reseau de gestion) ;
- listing papier des prestataires de maintenance et integrateurs avec numeros d'astreinte ;
- consignation pendant l'indisponibilite : journal des actions manuelles effectuees, pour
  resynchroniser le SI au retablissement ;
- convention ecrite avec la direction informatique sur les fenetres de reprise et les
  priorites de retablissement des organes de conduite.

### 6.6 Plans de continuite (v0.9 : plan multi-processus, souple par blocs)

Un plan = UN SCENARIO + une sélection de processus micro concernés. L'assistant propose
7 écrans (un écran, une section), jamais un formulaire unique :

1. processus concernés : coche des processus micro (présélection = processus_retenus du
   scénario, décision DG, sinon note >= 9 pour ce scénario ; ajustable librement) ;
2. activités : PAR PROCESSUS retenu, activités en crise (maintenue/degradée/arrêtée/
   nouvelle — badge coloré, durée d'arrêt proposée seulement si mode « arrete ») ;
3. procédures mobilisées : PAR PROCESSUS, cochées dans la BIBLIOTHEQUE du processus
   (toujours applicables ; tags scénarios pour les rendre utiles dans plusieurs scénarios) ;
   clic sur le NOM = slide-over d'édition (id, référence, MAJ) avec bouton Suppr. (retirée
   de la bibliothèque et de tous les plans qui la mobilisent) et bouton « créer l'action
   récurrente de MAJ » ; boutons « + Nouvelle procédure » / « + Procédure existante » en
   slide-over, mobilisées d'office dans ce plan ;
4. actions récurrentes mobilisées : idem (clic sur le nom = édition slide-over, Suppr.) ;
5. blocs complémentaires à vérifier : PAR PROCESSUS, SPECIFIQUES au couple (processus,
   scénario) — fichiers exportés, mots de passe, PC hors domaine, ou bloc personnalisé.
   Suggérés selon le TYPE du scénario (ex : incendie d'un site -> aucun bloc standard, donc
   PAS de PC hors domaine ; ransomware -> les trois). « Retenu » / « non retenu », champs
   libres cle/valeur proposés et peuplés au besoin ;
6. communication interne et externe : COMMUNE à tous les processus du plan ;
7. revue DG : TOUJOURS la dernière étape, COMMUNE au plan (date, validateur, validé,
   commentaire) + statut du plan.

L'avancement du plan est calculé depuis ces sections (jamais saisi) : 1 étape « processus »
+ 4 sections par processus retenu + communication + revue DG, et sert au reporting direction
par direction. Les documents v0.8.x sont migrés automatiquement au chargement (processus_id
-> processus_ids + par_processus).

### 6.7 Reporting

- Avancement par direction : pourcentage issu des 6 sections de chaque plan (v0.8), vue
  par entite et globale.
- Vue direction generale : synthese executive par direction (processus prioritaires,
  avancement, actions en retard, revalidations dues), sans detail operationnel. C'est la
  vue par defaut du role board.
- Vue referents : date de derniere validation, prochaine revalidation annuelle, alertes.
- Vue applications : couverture de la cartographie (applications sans processus dependant,
  processus critiques sans application identifiee).

### 6.8 Actions et relances

- Action : descriptif, referent, acteur, date cible, statut, notes. En version locale,
  suivi par le RSSI seul, avec interrogation ponctuelle des acteurs.
- Actions recurrentes : frequence, relances parametrables (delai en jours, canal).
- Version hebergee : envoi de mails automatiques avant echeance, lien vers l'action,
  traitement fait / non fait depuis le mail.

## 7. Architecture

Deux versions construites en parallele, meme contrat de donnees.

### 7.1 Version locale

- Application HTML / CSS / JavaScript vanilla, execution integrale sur le poste du RSSI,
  aucune dependance reseau (meme stack 100 % locale que Paul).
- Charte graphique : reprise de celle de Paul, documentee dans docs/charte-graphique.md
  (tokens : fond #f4f6fb, surface #ffffff, ink #17203a, accent #4f46e5 indigo, radius 14px,
  badges pill, topbar sticky avec onglets, deck 16:9 pour les livrables).
- Stockage : IndexedDB (ou localStorage selon volume), persistant entre sessions.
- Import / export JSON complet (fichier conforme au schema) : sauvegarde, restauration,
  transfert vers la version hebergee.
- Import / export CSV des applications (aller-retour CMDB).
- Generation du livrable : export du plan de processus en presentation (bibliotheque de
  generation type PptxGenJS) avec les deux gabarits executif et complet, et en classeur
  rouge imprimable (PDF).
- Relances : notifications locales uniquement.

### 7.2 Version hebergee

- Back-end Django (maturite securitaire : CSRF, auth, permissions, audit) avec API REST.
- Modele de donnees : miroir du schema JSON ; l'import / export JSON sert de pont avec la
  version locale.
- Authentification et roles :
  - rssi : administration complete, tous perimetres ;
  - board : lecture seule des PCA de son entite, vue executive uniquement ;
  - directeur : lecture et ecriture des processus de sa direction ;
  - referent : edition des processus dont il est referent.
- Relances mail automatiques planifiees (taches periodiques type Celery) sur les actions
  et revalidations.
- Journalisation des acces et modifications.

### 7.3 Compatibilite locale / hebergee

Le schema JSON versionne est le contrat. Toute evolution se fait dans le schema d'abord,
puis dans les deux versions. Les versions de donnees importees plus anciennes sont migrees
vers la version courante a l'import (regles de migration versionnees).

## 8. Livrables generes

- Presentation de direction generale par processus (structure actuelle du PowerPoint :
  cartographie, evaluation du besoin de continuite, logiciels, plan, elements globaux,
  communication interne et externe), declinable par scenario, en deux gabarits : executif
  (1-2 slides 16:9 par processus : synthese note/priorite/activites/avancement) et complet
  (fiche referent). Les slides 16:9 s'appuient sur le deck de Paul (export PDF
  13,333in x 7,5in), a valider sur un cas reel avant generalisation.
- Classeur rouge : document consolide de la direction regroupant procedures, actions
  recurrentes, fichiers a exporter, inventaire des PC hors domaine, mots de passe.
- Vue de synthese board : avancement par direction, processus prioritaires, echeances.

## 9. Roadmap proposee

MVP version locale :

1. Maquettes UX des parcours de saisie (assistant par etape) et de la vue executive,
   validees avant implementation.
2. Modele de donnees + import / export JSON.
3. Entites, directions, SI, cartographie macro et micro.
4. Applications, import CSV, alias, disponibilite.
5. Qualification processus (dependances, priorite, note calculee), questionnaire atelier.
6. Scenario ransomware SI de gestion + derivation des applications impactees.
7. Fiche plan souple v0.8 (activites, procedures/actions mobilisees depuis la bibliotheque
   du processus, blocs complementaires suggérés selon le type du scenario avec champs
   libres, communication, revue DG en derniere etape), ecran par ecran.
8. Reporting avancement par direction + vue executive direction generale.
9. Generation du livrable presentation, gabarits executif et complet.

MVP version hebergee :

1. Modele Django miroir du schema, API REST, import / export JSON.
2. Authentification et roles (rssi, board, directeur, referent).
3. Edition des processus par les directions et referents.
4. Relances mail.
5. Vue executive board.

Ensuite : autres scenarios du catalogue, generation classeur rouge, revalidations
automatiques, export GRC.

## 10. Points ouverts

1. ~~Formule de la note~~ RESOLU v0.3 : produit dependance_tic x urgence (1-16), seuil >= 12
   prioritaire ; preselection a traiter >= 9 via la matrice 4x4, forcage manuel possible ;
   note stockee par scenario (notes_par_scenario), modifiable en atelier.
2. ~~Typologie macro / micro~~ RESOLU v0.3 : ISO 9001 (pilotage/realisation/support/autre) sur
   macro et micro ; processus macro transverses de support/pilotage avec
   direction_operante_id ; s'appuie_sur entre processus micro (processus ressources operees
   par une autre direction, ex. DRH).
3. ~~Granularite des plans~~ RESOLU v0.3 : un plan par couple (processus_micro, scenario).
4. ~~Regles de reconciliation CMDB~~ RESOLU v0.3 : CSV `;` UTF-8, colonnes fixees (voir 6.2),
   reconciliation sur nom_officiel (maj v0.4), absentes -> supprimees, jamais de actif=false.
5. Perimetre de la version hebergee sur le SI : hebergement interne ou cloud de
   collectivite, conditions de son ouverture aux directions. A trancher avec la DSI ;
   sans impact sur le contrat de donnees.
6. ~~Contenu exact du gabarit executif~~ RESOLU v0.3 : 1-2 slides 16:9 par processus sur la
   base du deck Paul (PDF 13,333in x 7,5in) ; a valider sur un cas reel avant generalisation.
7. ~~Structure rigide de la fiche plan~~ RESOLU v0.8 : plan souple par blocs (voir 6.6) —
   procedures/actions en bibliotheque du processus reutilisables multi-scenarios, blocs
   complementaires suggérés selon le type du scenario (actif/non retenu, champs libres),
   communication conservee, revue DG toujours en derniere etape ; avancement depuis les
   6 sections ; migration automatique des documents v0.7.x. v0.8.1 : plus de support
   (procedures) ni de modalites (activites), id de procedure, tags scenarios, boutons
   slide-over, badges de mode colores, duree d'arret conditionnelle.
8. ~~Plan figé couple processus/scenario~~ RESOLU v0.9 : plan multi-processus (processus_ids
   + par_processus, communication/revue DG communes), procédures/actions éditables en
   slide-over (clic sur le nom) avec suppression propagée, cartographie par direction +
   zoom processus, scénario « vu par processus » (processus_retenus, décision DG).
9. ~~Enchaînements du schéma (diagramme Excalidraw)~~ RESOLU v0.9.1 : plan ↔ sous-processus
   laissé **libre** (pas de contrainte d'unicité — v0.9 tient) ; application → hébergement =
   **1..n modes** (`hebergement.modes`, ex. cloud + dc_propre pour l'authentification interne) ;
   applications impactées dérivées aussi par **site** (`SI.hebergement ∩ scenario.sites_impactes`).
10. ~~Cartographie aplatie confuse~~ RESOLU v0.9.2 : 2 niveaux (macro → sous-processus), clic sur
   le nom = vue zoom, ✎ = éditer, un seul « + Processus » contextuel, zoom vide = vide, matrice
   4×4 + analyse des scénarios dans la vue processus (voir 6.1).
