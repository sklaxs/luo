// Tests de non-régression UI de la version locale luo (stubs DOM, sans navigateur)
// Lancer depuis la racine du repo :  node local/tests/smoke.js
// Les stubs DOIVENT être posés AVANT le require de app.js (l'IIFE s'exécute au chargement)
'use strict';
const path = require('path');
const ROOT = path.join(__dirname, '..'); // local/

const elements = {};
function makeEl(id) {
  const el = {
    id, innerHTML: '', value: '', checked: false, selectedOptions: [], focused: false,
    dataset: {}, style: {},
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener() {}, appendChild() {}, remove() {}, querySelectorAll: () => [],
    focus() { this.focused = true; },
    setSelectionRange() {}, click() {}
  };
  el.firstChild = el;
  return el;
}
global.window = {};
global.document = {
  getElementById: (id) => elements[id] || (elements[id] = makeEl(id)),
  querySelectorAll: () => [],
  createElement: () => makeEl('anon'),
  body: makeEl('body')
};
global.localStorage = {
  _s: {},
  getItem(k) { return k in this._s ? this._s[k] : null; },
  setItem(k, v) { this._s[k] = String(v); },
  removeItem(k) { delete this._s[k]; }
};
global.confirm = () => true;

require(path.join(ROOT, 'exemple-donnees.js')); // pose window.LUO_EXEMPLE
const LuoCalc = require(path.join(ROOT, 'app.js'));
const LuoUI = global.window.LuoUI;

let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log('  OK   ' + name); }
  else { fail++; console.log('  FAIL ' + name); }
}
function data() { return JSON.parse(global.localStorage._s['luo.doc']); }
function rows() { return (elements['apps-table'].innerHTML.match(/<tr/g) || []).length - 1; }

(async () => {
  await new Promise(r => setTimeout(r, 100)); // laisse load() finir
  ok(!!LuoUI, 'LuoUI exposé');
  ok(data().entites.length >= 2 && data().entites.every(e => e.code && !e.id), 'exemple chargé, entités en code=identifiant (' + data().entites.map(e => e.code).join(',') + ')');

  // ================= onglet Applications =================
  LuoUI.go('applications');
  ok(elements['main'].innerHTML.includes('apps-table'), 'apps: tableau présent');
  ok(elements['main'].innerHTML.includes('q-app'), 'apps: champ recherche présent');
  const appId = data().applications[0].id;

  // --- non-régression : tri par clic sur les en-têtes ---
  let hdr = elements['apps-table'].innerHTML;
  ok(hdr.includes("sortApps('nom_officiel')") && hdr.includes("sortApps('criticite')"), 'apps: en-têtes triables (sortApps)');
  LuoUI.sortApps('nom_officiel'); // col déjà active -> bascule de sens
  ok(elements['apps-table'].innerHTML.includes('▼'), 'apps: ▼ après re-clic sur même en-tête');
  LuoUI.sortApps('nom_officiel');
  ok(elements['apps-table'].innerHTML.includes('▲'), 'apps: ▲ après 3e clic');
  LuoUI.sortApps('editeur');
  ok(elements['apps-table'].innerHTML.includes('Éditeur ▲'), 'apps: tri sur Éditeur');
  ok(elements['apps-table'].innerHTML.includes("sortApps('th')"), 'apps: en-tête Hébergement triable');
  ok(!elements['apps-table'].innerHTML.includes('<th>Localisation</th>'), 'apps: plus de colonne Localisation (la localisation est sur le site)');
  ok(elements['apps-table'].innerHTML.includes('Cloud (AWS\u2026) + DC en propre') && !elements['apps-table'].innerHTML.includes('Usine nord'), 'apps: colonne Hébergement = modes 1..n (jointure " + ") ; le site se déduit par héritage via le SI)');

  // --- non-régression : plus de bouton œil, cellule tags en wrap avec ✕ ---
  ok(!elements['apps-table'].innerHTML.includes('openAppDetail'), 'apps: plus de bouton 👁 (panneau unique)');
  ok(elements['apps-table'].innerHTML.includes('class="tags-cell"'), 'apps: cellule tags en wrap (tags-cell)');
  ok(elements['apps-table'].innerHTML.includes('removeTagInline('), 'apps: ✕ de suppression de tag en ligne');
  ok(elements['apps-table'].innerHTML.includes('tag-inline'), 'apps: input tag en ligne dans le tableau');

  // --- recherche nom/alias/éditeur avec focus conservé ---
  LuoUI.setFiltreQ('zzzz-rien');
  ok(elements['apps-table'].innerHTML.includes('aucun résultat'), 'setFiltreQ: filtre appliqué (0 résultat)');
  ok(document.getElementById('q-app').focused === true, 'setFiltreQ: focus repositionné sur le champ (on peut continuer à taper)');
  const editeur = data().applications.map(a => a.editeur).find(Boolean);
  LuoUI.setFiltreQ('');
  const all = rows();
  LuoUI.setFiltreQ((editeur || '').slice(0, 4));
  ok(editeur ? rows() >= 1 && rows() < all : true, 'setFiltreQ: recherche sur éditeur (' + rows() + '/' + all + ')');
  const al = data().applications.find(a => (a.alias || []).length);
  if (al) {
    LuoUI.setFiltreQ(al.alias[0].nom_local.slice(0, 3));
    ok(rows() >= 1, 'setFiltreQ: recherche sur alias');
  }
  LuoUI.setFiltreQ('');

  // --- édition app = SLIDE-OVER depuis la droite (comme Paramètres) ---
  LuoUI.editApp(appId);
  let editor = elements['modal-root'].innerHTML;
  ok(editor.includes('slide-wrap') && editor.includes('slide-spacer') && editor.includes('slide-panel'), 'editApp: slide-over ouvert (spacer clic extérieur + panneau depuis la droite)');
  ok(!elements['main'].innerHTML.includes('apps-editor') && !editor.includes('class="accordion"'), 'editApp: PAS d\'accordéon inline dans la page (plus de apps-editor)');
  ok(editor.includes('id="f-nom"') && editor.includes('id="f-ed"') && editor.includes('id="f-mode"'), 'editApp: champs identité présents (f-mode hébergement)');
  ok(editor.includes('DC en propre') && editor.includes('id="f-mode" multiple') && !editor.includes('id="f-site"') && !editor.includes('id="f-th"') && !editor.includes('id="f-acc"') && !editor.includes('id="f-loc"'), 'editApp: hébergement = multi-select 1..n (f-mode), champ site d\'hébergement supprimé');
  ok(editor.includes('Commentaire<input') && !editor.includes('Catégorie'), 'editApp: libellé "Commentaire" (ex-catégorie)');
  ok(!editor.includes('(éditable, proposé automatiquement)') && !editor.includes('(autocomplétion)') && !editor.includes('(présence physique)'), 'editApp: libellés nettoyés (id / Éditeur / Hébergement sans parenthèses)');
  ok(editor.includes('Criticité (1-4)<input') && !editor.includes('même format que dans le tableau'), 'editApp: libellé "Criticité (1-4)" seul');
  ok(editor.includes('<summary>Alias (2)</summary>'), 'editApp: volet alias sobre ("Alias (2)")');
  ok(editor.includes('id="alias-AGGLO" style="flex:1'), 'editApp: champ alias en pleine largeur (flex:1)');
  ok(editor.includes('id="f-si" multiple'), 'editApp: SI opérants en menu déroulant multiple (hébergement physique par héritage via ces SI)');
  ok(editor.indexOf('<details class="acc"') >= 0 && editor.indexOf('<details class="acc"') < editor.indexOf('id="f-nom"'), 'editApp: volet alias AU-DESSUS du champ Nom officiel');
  ok(editor.includes('Processus liés') && editor.includes('setDepFromApp('), 'editApp: section processus liés (niveaux 1-4) DANS le même panneau');
  ok(editor.includes('Scénarios de crise concernés') && editor.includes('id="tag-in"'), 'editApp: section tags DANS le même panneau');
  ok(elements['apps-table'].innerHTML.includes('class="editing"'), 'editApp: ligne éditée surlignée dans le tableau');
  ok(!editor.includes('Supprimer') && elements['apps-table'].innerHTML.includes('Suppr.'), 'editApp: plus de bouton Supprimer dans la fiche (suppression via le tableau uniquement)');
  // --- criticité en boutons 1-4 AUSSI dans le panneau (même format que le tableau) ---
  ok(editor.includes('id="crit-btns"') && editor.includes('setCritForm(') && !editor.includes('<select id="f-crit">'), 'editApp: criticité en boutons 1-4 dans le panneau (pas un select)');
  LuoUI.setCritForm(2);
  ok(document.getElementById('f-crit').value === '2', 'setCritForm: champ caché f-crit mis à jour (sauvegardé par saveApp)');
  // --- niveau 0 des dépendances = ✕ ---
  ok(editor.includes(',0)">Suppr.</button>') && !editor.includes(',0)">✕</button>'), 'editApp: bouton Suppr. (retirer la liaison) APRÈS le gradient 1-4, plus de ✕');
  ok(editor.includes('Suppr. = retirer la liaison') || editor.includes('niveau de dépendance du processus à l\'application)</div>'), 'editApp: titre "Processus liés (niveau de dépendance du processus à l\'application)"');
  // --- volet alias = accordéon natif <details> (plus de bouton buggé toggleAlias) ---
  ok(editor.includes('<details class="acc"') && editor.includes('<summary>Alias (2)</summary>') && editor.includes('id="alias-'), 'editApp: alias en <details> accordéon natif (summary sobre "Alias (2)", un champ par entité)');
  ok(typeof LuoUI.toggleAlias === 'undefined', 'editApp: plus de toggleAlias (le <details> se replie tout seul, pas de re-render)');
  // --- re-clic sur le nom = fermer le slide-over ---
  LuoUI.editApp(appId);
  ok(elements['modal-root'].innerHTML === '' && !elements['apps-table'].innerHTML.includes('class="editing"'), 'editApp: re-clic sur le nom ferme le slide-over + surlignage retiré');
  LuoUI.editApp(appId); // rouvre pour la suite des tests
  editor = elements['modal-root'].innerHTML;

  // --- tags en ligne : ajout sans F5, panel mis à jour, suppression ✕ ---
  LuoUI.addTagInline(appId, 'tag_test_a');
  LuoUI.addTagInline(appId, 'tag_test_b');
  let tb = elements['apps-table'].innerHTML;
  ok(tb.includes('#tag_test_a') && tb.includes('#tag_test_b'), 'addTagInline: 2 tags affichés dans le tableau sans F5');
  ok(data().scenarios.some(s => s.tag === 'tag_test_a'), 'addTagInline: scénario créé par le tag inconnu');
  ok(elements['modal-root'].innerHTML.includes('#tag_test_a'), 'addTagInline: slide-over ouvert mis à jour (sans F5)');
  const sidA = data().scenarios.find(s => s.tag === 'tag_test_a').id;
  LuoUI.removeTagInline(appId, sidA);
  tb = elements['apps-table'].innerHTML;
  ok(!tb.includes('#tag_test_a') && tb.includes('#tag_test_b'), 'removeTagInline: ✕ retire le tag du tableau sans F5');
  ok(!data().applications.find(x => x.id === appId).scenarios_concernes.includes(sidA), 'removeTagInline: donnée persistée');

  // --- v0.6 : bulle 💬 justification de criticité à côté des boutons 1-4 (édition en ligne) ---
  tb = elements['apps-table'].innerHTML;
  ok(tb.includes('toggleCritJustif(') && tb.includes('💬•'), 'apps: bulle 💬• (justification existante) à côté de la criticité');
  LuoUI.toggleCritJustif(appId);
  ok(elements['apps-table'].innerHTML.includes('id="cj-' + appId + '"'), 'toggleCritJustif: champ inline ouvert dans la cellule criticité');
  LuoUI.setCritJustifInline(appId, 'Justif en ligne de test');
  ok(data().applications.find(x => x.id === appId).criticite.justification === 'Justif en ligne de test', 'setCritJustifInline: justification persistée');
  ok(elements['apps-table'].innerHTML.includes('💬•'), 'setCritJustifInline: bulle 💬• affichée sans F5');

  // --- ajout de tag depuis le panneau (slide-over) -> tableau rafraîchi ---
  document.getElementById('tag-in').value = 'tag_depuis_panneau';
  LuoUI.addTagApp(appId);
  ok(elements['apps-table'].innerHTML.includes('#tag_depuis_panneau'), 'addTagApp: tableau rafraîchi (tag vu sans F5)');

  // --- saveApp depuis le slide-over : enregistre + ferme le panneau ---
  document.getElementById('f-id').value = appId;
  document.getElementById('f-nom').value = 'Silae Paie (renommée)';
  document.getElementById('f-ed').value = 'Cegid';
  document.getElementById('f-com').value = 'RH';
  document.getElementById('f-si').selectedOptions = [{ value: 'si-gestion' }];
  document.getElementById('f-mode').selectedOptions = [{ value: 'cloud' }, { value: 'dc_propre' }];
  document.getElementById('f-crit').value = '4';
  document.getElementById('f-crit-j').value = 'Paie mensuelle';
  LuoUI.saveApp(appId);
  const appSave = data().applications.find(x => x.id === appId);
  ok(appSave.nom_officiel === 'Silae Paie (renommée)' && JSON.stringify(appSave.hebergement.modes) === '["cloud","dc_propre"]' && !('mode' in appSave.hebergement) && !('site_id' in appSave.hebergement) && !('localisation' in appSave.hebergement), 'saveApp: enregistrement depuis le slide-over (modes 1..n, plus de mode seul ni site/localisation sur l\'app)');
  ok(appSave.commentaire === 'RH' && !('categorie' in appSave) && JSON.stringify(appSave.si_operants) === '["si-gestion"]', 'saveApp: commentaire (ex-catégorie) + SI opérants via le menu déroulant');
  ok(elements['modal-root'].innerHTML === '' && !elements['apps-table'].innerHTML.includes('class="editing"'), 'saveApp: slide-over fermé + surlignage retiré');

  // --- openAppDetail (lien depuis un scénario) -> bascule sur Applications + ouvre le slide-over ---
  LuoUI.openAppDetail(appId);
  ok(elements['main'].innerHTML.includes('apps-table') && elements['modal-root'].innerHTML.includes('slide-wrap') && elements['modal-root'].innerHTML.includes('Processus liés'), 'openAppDetail: bascule sur Applications et ouvre le slide-over');
  global.window.closeModal();
  ok(elements['modal-root'].innerHTML === '', 'closeModal: slide-over fermé');

  // --- v0.6 : CSV hebergement_mode (plus type_hebergement / accessibilite) ---
  ok(LuoCalc.CSV_COLONNES.includes('hebergement_modes') && !LuoCalc.CSV_COLONNES.includes('hebergement_mode') && !LuoCalc.CSV_COLONNES.includes('accessibilite') && !LuoCalc.CSV_COLONNES.includes('type_hebergement'), 'CSV: colonnes v0.9.1 (hebergement_modes 1..n, sans accessibilite)');
  const csv = LuoCalc.exportCSVRows(data());
  ok(csv.split('\n')[0].includes('editeur;commentaire;hebergement_modes;si_operants') && !LuoCalc.CSV_COLONNES.includes('hebergement_site') && csv.includes('Cloud (AWS\u2026)|DC en propre'), 'CSV: colonne hebergement_modes (modes joints par |, plus de hebergement_site)');

  // --- gradient criticité/niveaux : 1=vert, 2=jaune, 3=orange, 4=rouge (CSS) ---
  const css = require('fs').readFileSync(path.join(ROOT, 'styles.css'), 'utf-8');
  ok(/\.dep-niv\.on\.n1 \{ background: var\(--ok\); \}/.test(css) && css.includes('.dep-niv.on.n2 { background: #eab308; }') && css.includes('.dep-niv.on.n3 { background: #ea580c; }') && css.includes('.dep-niv.on.n4 { background: var(--danger); }'), 'CSS: gradient dep-niv 1=vert, 2=jaune, 3=orange, 4=rouge');

  // ================= Paramètres =================
  LuoUI.go('parametres');
  let main = elements['main'].innerHTML;
  ok(main.includes('style="margin-left:8px"'), 'paramètres: + collé au titre');
  ok(!main.includes('<th>id</th>'), 'paramètres: colonne id masquée');
  ok(main.includes('<th>Nom</th>'), 'paramètres: 1re colonne = Nom');
  ok(main.includes('<th>Code</th>'), 'paramètres: entités affichées par code (identifiant), plus d\'id');
  ok(main.includes('<th>Tag (libre)</th>'), 'paramètres: sites avec tag libre (plus de type enum)');
  ok(main.includes("editSimple('entites'"), 'paramètres: clic sur le nom = éditer');
  ok(!main.includes("Types d'hébergement") && !main.includes('Types de SI'), 'paramètres: plus de sections types d\'hébergement / types de SI (v0.6)');
  ok(main.includes('DC Paris, DC Lyon'), 'paramètres: sites d\'hébergement du SI résolus en noms');
  const ent = data().entites[0];
  const dirWithEnt = data().directions.find(x => x.entite_id === ent.code);
  LuoUI.editSimple('entites', ent.code);
  let modal = elements['modal-root'].innerHTML;
  ok(modal.includes('slide-wrap'), 'editSimple: slide-over');
  ok(modal.includes('code (éditable'), 'editSimple: champ code (identifiant) éditable dans le panneau');
  ok(modal.includes(ent.nom), 'editSimple: titre = nom (pas l\'id)');
  document.getElementById('e-id').value = 'ENT-RENOMMEE';
  document.getElementById('e-nom').value = ent.nom;
  document.getElementById('e-active').checked = true;
  LuoUI.saveSimpleEdit('entites', ent.code);
  const d2 = data();
  ok(d2.entites.some(e => e.code === 'ENT-RENOMMEE' && !('id' in e)), 'saveSimpleEdit: code renommé (plus d\'id séparé)');
  ok(dirWithEnt ? d2.directions.find(x => x.id === dirWithEnt.id).entite_id === 'ENT-RENOMMEE' : true, 'saveSimpleEdit: références entite_id (codes) propagées');
  ok(elements['modal-root'].innerHTML === '', 'saveSimpleEdit: panneau fermé');

  // --- non-régression : les boutons + des Paramètres CRÉENT bien (handlers inline lisibles) ---
  ok(typeof LuoUI.f === 'function', 'LuoUI.f exposé (les onclick inline lisent les champs via LuoUI.f)');
  function clickCreate() { // évalue le vrai onclick du bouton "Créer" du panneau ouvert
    const m = elements['modal-root'].innerHTML.match(/onclick="(LuoUI\.(?:saveSimple|saveSI)\([^"]*\))"/);
    if (m) { eval(m[1]); return true; }
    return false;
  }
  LuoUI.addEntite();
  document.getElementById('f-id').value = 'ET-TEST';
  document.getElementById('f-nom').value = 'Entité test';
  ok(clickCreate(), 'addEntite: clic sur Créer exécuté sans erreur');
  ok(data().entites.some(e => e.code === 'ET-TEST' && e.nom === 'Entité test' && !('id' in e)), 'addEntite: entité créée avec code = identifiant');
  LuoUI.addSite();
  document.getElementById('f-id').value = 'site-test';
  document.getElementById('f-nom').value = 'Site test';
  document.getElementById('f-loc').value = 'Lyon, France';
  document.getElementById('f-tag').value = 'DC';
  ok(clickCreate(), 'addSite: clic sur Créer exécuté sans erreur');
  ok(data().sites.some(x => x.id === 'site-test' && x.localisation === 'Lyon, France' && x.tag === 'DC' && !('type' in x)), 'addSite: site créé avec tag libre (plus de type enum)');
  LuoUI.addSI();
  document.getElementById('f-id').value = 'si-test';
  document.getElementById('f-nom').value = 'SI de test';
  document.getElementById('f-desc').value = 'SI de vidéosurveillance urbaine';
  ok(clickCreate(), 'addSI: clic sur Créer exécuté sans erreur');
  ok(data().systemes_information.some(t => t.id === 'si-test' && t.nom === 'SI de test'), 'addSI: SI conceptuel bien créé');
  LuoUI.addDirection();
  document.getElementById('f-id').value = 'dir-test';
  document.getElementById('f-nom').value = 'Direction test';
  document.getElementById('f-ent').value = 'ENT-RENOMMEE';
  ok(clickCreate(), 'addDirection: clic sur Créer exécuté sans erreur');
  ok(data().directions.some(x => x.id === 'dir-test' && x.entite_id === 'ENT-RENOMMEE'), 'addDirection: direction bien créée (référence = code entité)');

  // ================= Scénarios =================
  LuoUI.go('scenarios');
  main = elements['main'].innerHTML;
  ok(main.includes('LuoUI.openAppDetail('), 'scénarios: apps concernées cliquables dans la liste (ouvrent le slide-over Applications)');
  const sc = data().scenarios[0];
  LuoUI.editScenario(sc.id);
  modal = elements['modal-root'].innerHTML;
  ok(modal.includes('Applications concernées'), 'editScenario: liste des apps concernées dans le panneau');
  ok(modal.includes('LuoUI.openAppDetail('), 'editScenario: apps cliquables dans le panneau');
  global.window.closeModal();

  // ================= Cartographie =================
  LuoUI.go('cartographie');
  const mic = data().processus_micro[0];
  LuoUI.setCartoMacro(mic.macro_id); // v0.9.2 : zoom -> tuiles = sous-processus du macro
  LuoUI.openMicroDetail(mic.id);
  ok(elements['modal-root'].innerHTML.includes('slide-wrap'), 'openMicroDetail: slide-over');
  ok(elements['main'].innerHTML.includes('carto-tile') && elements['main'].innerHTML.includes('editing'), 'carto zoom v0.9.2: tuile micro éditée surlignée');
  global.window.closeModal();
  LuoUI.setCartoMacro('');

  LuoUI.setCartoVue('liste');
  main = elements['main'].innerHTML;
  ok(main.includes("editSimple('directions'"), 'carto liste: directions éditables (coll corrigée)');
  ok(main.includes('<th>Nom</th><th>Entité</th>'), 'carto liste: table directions en nom (id masqué)');
  LuoUI.editMicro(mic.id);
  ok(elements['main'].innerHTML.includes('class="editing"'), 'carto liste: ligne micro éditée surlignée');
  ok(elements['modal-root'].innerHTML.includes(',0)">Suppr.</button>') && !elements['modal-root'].innerHTML.includes(',0)">✕</button>'), 'editMicro: bouton Suppr. après le gradient (plus de ✕)');
  ok(elements['modal-root'].innerHTML.includes('Suppr. = retirer la liaison'), 'editMicro: légende Suppr. = retirer la liaison');
  global.window.closeModal();



  // ================= v0.9 : plan multi-processus, carto par direction/zoom, scénario par processus =================
  ok(data().version_schema === '0.9.2', 'exemple v0.9.2 chargé');
  const schemaObj = JSON.parse(require('fs').readFileSync(path.join(ROOT, '..', 'schema', 'luo.schema.json'), 'utf-8'));
  ok(!('support' in schemaObj['$defs']['procedure_processus']['properties']) && !('modalites' in schemaObj['$defs']['partie_plan_processus']['properties']['activites']['items']['properties']), 'schéma v0.9 : plus de support (procédures) ni modalités (activités)');
  ok('par_processus' in schemaObj['$defs']['plan_continuite']['properties'] && schemaObj['$defs']['plan_continuite']['required'].includes('processus_ids') && 'processus_retenus' in schemaObj['$defs']['scenario']['properties'], 'schéma v0.9 : plan multi-processus + processus_retenus du scénario');
  ok(schemaObj['$defs']['application']['properties']['hebergement']['properties']['modes']['type'] === 'array' && !('mode' in schemaObj['$defs']['application']['properties']['hebergement']['properties']), 'schéma v0.9.1 : hebergement.modes = tableau 1..n (plus de mode seul)');
  const idxHtml = require('fs').readFileSync(path.join(ROOT, 'index.html'), 'utf-8');
  ok(!idxHtml.includes('version locale (100 % local'), 'index.html : sous-titre « version locale (100 % local…) » retiré');
  ok(css.includes('.badge.mode-maintenue { background: var(--ok); }') && css.includes('.badge.mode-arrete { background: var(--danger); }') && css.includes('.badge.mode-degradee { background: #ea580c; }'), 'CSS: badges mode maintenue=vert, arrêtée=rouge, dégradée=orange');

  const planEx = data().plans_continuite[0];
  ok(!('processus_id' in planEx) && Array.isArray(planEx.processus_ids) && !!planEx.par_processus[planEx.processus_ids[0]] && !!planEx.revue_dg, 'plan v0.9 : processus_ids + par_processus + revue_dg (plus de processus_id)');
  const pidEx = planEx.processus_ids[0];
  const partEx = planEx.par_processus[pidEx];
  ok(Array.isArray(partEx.activites) && Array.isArray(partEx.blocs_complementaires) && Array.isArray(partEx.procedures_mobilisees), 'par_processus[pid] : activités + blocs + mobilisations');
  const micEx = data().processus_micro.find(m => m.id === pidEx);
  ok(Array.isArray(micEx.bibliotheque_procedures) && Array.isArray(micEx.actions_recurrentes), 'processus : bibliothèques procédures + actions');
  ok(partEx.procedures_mobilisees.every(id => micEx.bibliotheque_procedures.some(pr => pr.id === id)), 'procedures_mobilisees = refs vers la bibliothèque du processus');
  ok((data().scenarios.find(s => s.id === 'sce-rw-gestion').processus_retenus || []).length >= 1, 'scénario : processus_retenus (décision DG « à traiter »)');
  ok(LuoCalc.procApplicables(data(), planEx, pidEx).length >= 1, 'procApplicables(data, plan, pid)');
  ok(LuoCalc.avancementPlan(data(), planEx) === 100, 'avancement plan exemple = 100 % (processus + 4 sections/processus + communication + revue DG)');

  // migration v0.8.1 -> v0.9.2 (chaîne v0.8.1 -> v0.9.0 -> v0.9.1 -> v0.9.2)
  const oldDoc = { version_schema: '0.8.1', organisation: { nom: 'x' }, entites: [], systemes_information: [], sites: [], directions: [], applications: [{ id: 'app-x', nom_officiel: 'App X', hebergement: { mode: 'cloud' }, si_operants: [], scenarios_concernes: [] }], processus_micro: [{ id: 'mic-1', nom: 'P1', direction_id: 'd1', priorite_service: 'imperatif', bibliotheque_procedures: [{ id: 'proc-1', nom: 'Proc P', support: 'papier', scenarios_concernees: [] }] }], scenarios: [{ id: 's1', nom: 'S1', type: 'autre', tag: 't1' }], plans_continuite: [{ id: 'p1', processus_id: 'mic-1', scenario_id: 's1', statut: 'brouillon', activites: [{ nom: 'A1', mode: 'maintenue', modalites: 'x' }], procedures_mobilisees: ['proc-1'], actions_mobilisees: [], blocs_complementaires: [{ id: 'b1', type: 'autre', actif: false, champs: [] }], communication: { interne: {}, externe: {} }, revue_dg: { valide: false } }], actions: [], utilisateurs: [] };
  const mig = LuoCalc.migrateData(oldDoc);
  ok(mig.version_schema === '0.9.2', 'migration v0.8.1 -> v0.9.2 : version à jour');
  ok(mig.plans_continuite[0].processus_ids[0] === 'mic-1' && mig.plans_continuite[0].par_processus['mic-1'].procedures_mobilisees[0] === 'proc-1' && !('processus_id' in mig.plans_continuite[0]), 'migration : plan -> processus_ids + par_processus');
  ok(!('support' in mig.processus_micro[0].bibliotheque_procedures[0]) && !('modalites' in mig.plans_continuite[0].par_processus['mic-1'].activites[0]), 'migration : nettoyage support/modalités conservé');
  ok(JSON.stringify(mig.applications[0].hebergement) === '{"modes":["cloud"]}', 'migration v0.9.1 : hebergement.mode -> modes [mode] (1..n)');

  // ---- UI plan v0.9 ----
  LuoUI.go('plans');
  LuoUI.addPlan();
  let modalP = elements['modal-root'].innerHTML;
  ok(modalP.includes('id="f-sce"') && !modalP.includes('id="f-proc"'), 'addPlan : seul le scénario est demandé (processus présélectionnés ensuite)');
  document.getElementById('f-sce').value = 'sce-rw-indus';
  LuoUI.savePlan();
  const np = data().plans_continuite.find(p => p.scenario_id === 'sce-rw-indus');
  const npId = np.id;
  ok(!!np && np.processus_ids.length >= 1 && Object.keys(np.par_processus).length === np.processus_ids.length, 'savePlan : plan créé, présélection auto des processus (note ≥ 9) + par_processus initialisé');
  let main2 = elements['main'].innerHTML;
  ok(main2.includes('1. Processus concernés') && main2.includes('7. Revue DG'), 'wizard v0.9 : 7 étapes — « Processus concernés » en 1re, « Revue DG » en dernière');
  // ne garder que mic-paie-a dans le plan pour les tests suivants
  np.processus_ids.slice().forEach(function (pid) { if (pid !== 'mic-paie-a') LuoUI.togglePlanProc(npId, pid, false); });
  if (data().plans_continuite.find(p => p.id === npId).processus_ids.indexOf('mic-paie-a') < 0) LuoUI.togglePlanProc(npId, 'mic-paie-a', true);
  ok(JSON.stringify(data().plans_continuite.find(p => p.id === npId).processus_ids) === '["mic-paie-a"]', 'togglePlanProc : sélection des processus concernés ajustable (étape 1)');
  const partNp = () => data().plans_continuite.find(p => p.id === npId).par_processus['mic-paie-a'];

  // étape 2 : activités par processus
  LuoUI.wizardGo(1);
  main2 = elements['main'].innerHTML;
  ok(main2.includes('id="act-nom-mic-paie-a"') && main2.includes('id="act-mode-mic-paie-a"'), 'étape activités : formulaire par processus (ids suffixés)');
  document.getElementById('act-nom-mic-paie-a').value = 'Act test v09';
  document.getElementById('act-mode-mic-paie-a').value = 'arrete';
  LuoUI.actModeChange('arrete', '-mic-paie-a');
  ok(document.getElementById('act-duree-wrap-mic-paie-a').style.display === '', 'actModeChange(arrêtée) : durée d\'arrêt affichée');
  document.getElementById('act-duree-mic-paie-a').value = '5';
  LuoUI.addActivite(npId, 'mic-paie-a');
  ok(partNp().activites.some(a => a.nom === 'Act test v09' && a.duree_arret_min_jours === 5), 'addActivite(plan, pid) : activité enregistrée dans par_processus[pid]');
  ok(elements['main'].innerHTML.includes('badge mode-arrete'), 'activités : badge de mode coloré (mode-arrêtée=rouge) dans la liste');

  // étape 3 : procédures — slide-over création + édition par clic sur le nom + suppression
  LuoUI.wizardGo(2);
  main2 = elements['main'].innerHTML;
  ok(main2.includes("openProcForm('" + npId + "','mic-paie-a','a_creer')") && main2.includes("openProcForm('" + npId + "','mic-paie-a','existante')"), 'procédures : 2 boutons slide-over (+ nouvelle / + existante) par processus');
  ok(main2.includes("openProcEditForm('" + npId + "','mic-paie-a','"), 'procédures : clic sur le nom = édition en slide-over');
  LuoUI.openProcForm(npId, 'mic-paie-a', 'a_creer');
  ok(elements['modal-root'].innerHTML.includes('slide-wrap') && elements['modal-root'].innerHTML.includes('Nouvelle procédure'), 'openProcForm : slide-over ouvert');
  document.getElementById('pr-id').value = 'proc-test-09';
  document.getElementById('pr-nom').value = 'Proc test 09';
  document.getElementById('pr-freq').value = 'Mensuelle';
  document.getElementById('pr-tag-in').value = 'tag_proc_09';
  LuoUI.tagAdd('pr');
  ok(elements['pr-tags-box'].innerHTML.includes('#tag_proc_09'), 'tagAdd : tag de scénario en chip (système de tags)');
  LuoUI.saveProcedureLib(npId, 'mic-paie-a', 'a_creer', null);
  const libNp = () => data().processus_micro.find(m => m.id === 'mic-paie-a').bibliotheque_procedures;
  const pr09 = libNp().find(x => x.id === 'proc-test-09');
  ok(!!pr09 && pr09.statut === 'a_creer' && pr09.scenarios_concernees.includes('sce-tag-proc-09') && !('support' in pr09), 'saveProcedureLib : id + tag résolu en scénario + sans support');
  ok(partNp().procedures_mobilisees.includes('proc-test-09') && elements['modal-root'].innerHTML === '', 'saveProcedureLib : mobilisée d\'office dans ce plan + slide-over fermé');
  LuoUI.openProcEditForm(npId, 'mic-paie-a', 'proc-test-09');
  let modalE = elements['modal-root'].innerHTML;
  ok(modalE.includes('Modifier la procédure — proc-test-09') && modalE.includes('value="Proc test 09"') && modalE.includes('delProcedureLib') && modalE.includes('openActFromProc'), 'openProcEditForm : pré-rempli + Suppr. + bouton « action récurrente de MAJ »');
  document.getElementById('pr-nom').value = 'Proc test 09 modifiée';
  LuoUI.saveProcedureLib(npId, 'mic-paie-a', 'a_creer', 'proc-test-09');
  ok(libNp().find(x => x.id === 'proc-test-09').nom === 'Proc test 09 modifiée', 'édition : procédure mise à jour en place (id inchangé)');
  LuoUI.openProcEditForm(npId, 'mic-paie-a', 'proc-test-09');
  LuoUI.openActFromProc(npId, 'mic-paie-a');
  ok(elements['modal-root'].innerHTML.includes('MAJ — Proc test 09 modifiée'), 'openActFromProc : MAJ de la procédure préremplie en action récurrente');
  global.window.closeModal();
  const avLib = libNp().length;
  LuoUI.delProcedureLib(npId, 'mic-paie-a', 'proc-test-09'); // confirm() stubé à true
  ok(libNp().length === avLib - 1 && !partNp().procedures_mobilisees.includes('proc-test-09'), 'delProcedureLib : supprimée de la bibliothèque + retirée des mobilisations (tous plans)');

  // étape 4 : actions récurrentes en slide-over
  LuoUI.wizardGo(3);
  main2 = elements['main'].innerHTML;
  ok(main2.includes("openActForm('" + npId + "','mic-paie-a')") && main2.includes("openActEditForm('"), 'actions : bouton slide-over + clic sur le nom = édition');
  LuoUI.openActForm(npId, 'mic-paie-a');
  document.getElementById('ar-id').value = 'ar-test-09';
  document.getElementById('ar-nom').value = 'Action test 09';
  document.getElementById('ar-freq').value = 'Hebdo';
  LuoUI.saveActionRecLib(npId, 'mic-paie-a', null);
  ok(!!data().processus_micro.find(m => m.id === 'mic-paie-a').actions_recurrentes.find(x => x.id === 'ar-test-09') && partNp().actions_mobilisees.includes('ar-test-09'), 'saveActionRecLib : action créée + mobilisée dans le plan');

  // étape 5 : blocs complémentaires par processus
  LuoUI.wizardGo(4);
  main2 = elements['main'].innerHTML;
  ok(main2.includes('Blocs complémentaires à vérifier') && main2.includes('PC hors domaine'), 'étape blocs : suggestions selon le type du scénario, par processus');
  LuoUI.toggleBloc(npId, 'mic-paie-a', 'pc_hors_domaine', true);
  LuoUI.toggleBloc(npId, 'mic-paie-a', 'fichiers_exportes', false);
  LuoUI.toggleBloc(npId, 'mic-paie-a', 'mots_de_passe', true);
  const blocNp = partNp().blocs_complementaires.find(b => b.type === 'pc_hors_domaine');
  ok(blocNp && blocNp.actif === true && blocNp.champs.some(c => c.cle === 'PC concernés'), 'toggleBloc(plan, pid, type) : bloc créé actif, champs par défaut proposés');
  LuoUI.toggleProcMobilisee(npId, 'mic-paie-a', 'proc-pca-paie-a-rw-1', true);
  LuoUI.toggleActionMobilisee(npId, 'mic-paie-a', 'ar-pca-paie-a-rw-1', true);
  const avMid = LuoCalc.avancementPlan(data(), data().plans_continuite.find(p => p.id === npId));
  ok(avMid < 100, 'avancement = ' + avMid + ' % avant communication/revue DG');

  // étapes 6-7 : communication + revue DG, communes au plan
  LuoUI.wizardGo(5);
  document.getElementById('com-interne-mod').value = 'Accueil + astreinte';
  LuoUI.saveCom(npId, 'interne');
  LuoUI.wizardGo(6);
  main2 = elements['main'].innerHTML;
  ok(main2.includes('Revue DG — dernière étape') && main2.includes('commune aux processus'), 'étape 7 : revue DG, toujours dernière étape, commune au plan');
  document.getElementById('dg-ok').checked = true;
  LuoUI.saveRevueDg(npId);
  ok(LuoCalc.avancementPlan(data(), data().plans_continuite.find(p => p.id === npId)) === 100, 'avancement = 100 % une fois toutes les sections faites');

  // ---- scénario : vue par processus + rétention DG ----
  LuoUI.go('scenarios');
  LuoUI.scenarioVue('sce-rw-gestion');
  main2 = elements['main'].innerHTML;
  ok(main2.includes('vue par processus') && main2.includes('toggleScenarioProc(') && main2.includes('openPlan('), 'scénario : vue par processus (cases « à traiter », note, lien plan)');
  LuoUI.toggleScenarioProc('sce-rw-gestion', 'mic-eau-b', true);
  ok((data().scenarios.find(s => s.id === 'sce-rw-gestion').processus_retenus || []).includes('mic-eau-b'), 'toggleScenarioProc : processus retenu persisté (processus_retenus, décision DG)');
  LuoUI.scenarioVue(null);

  // ---- v0.9.2 cartographie : 2 niveaux (macro -> sous-processus), un seul +, clic = vue, ✎ = éditer ----
  LuoUI.setCartoVue('graphique');
  LuoUI.go('cartographie');
  main2 = elements['main'].innerHTML;
  ok(!main2.includes('addSite()') && !main2.includes('addSI()') && !main2.includes('addMacro()') && main2.includes('addProcessus()'), 'carto v0.9.2 : plus de + Site / + SI / + Macro — un seul « + Processus » (addProcessus)');
  ok(main2.includes('LuoUI.setCartoDir(') && main2.includes('LuoUI.setCartoMacro('), 'carto : filtres « Direction » et « Processus » (zoom)');
  ok(main2.includes("editSimple('processus_macro'"), 'carto v0.9.2 : crayon ✎ = éditer le macro (vue principale = tuiles macros)');
  const nbMacros = (main2.match(/carto-tile /g) || []).length;
  ok(nbMacros === data().processus_macro.length, 'carto vue principale v0.9.2 : une tuile par macro (' + nbMacros + ')');
  const dirPaie = data().processus_micro.find(m => m.id === 'mic-paie-a').direction_id;
  LuoUI.setCartoDir(dirPaie);
  const nbDir = (elements['main'].innerHTML.match(/carto-tile /g) || []).length;
  ok(nbDir > 0 && nbDir < nbMacros, 'carto : filtre par direction (' + nbDir + '/' + nbMacros + ' tuiles — transverses conservés)');
  LuoUI.setCartoDir('toutes');
  const macId = data().processus_micro.find(m => m.id === 'mic-paie-a').macro_id;
  LuoUI.setCartoMacro(macId);
  main2 = elements['main'].innerHTML;
  ok(main2.includes('Cartographie du processus') && main2.includes('Toute la cartographie'), 'carto : zoom « cartographie du processus » (clic macro = ses sous-processus)');
  const nbSs = (main2.match(/carto-tile /g) || []).length;
  const nbAttendu = data().processus_micro.filter(m => m.macro_id === macId).length;
  ok(nbSs === nbAttendu, 'carto zoom v0.9.2 : ' + nbSs + ' tuile(s) = sous-processus du macro uniquement (le macro lui-même absent)');
  ok(main2.includes('class="matrice"') && main2.includes('LuoUI.setScenario('), 'carto zoom v0.9.2 : matrice 4x4 (dépendance TIC × urgence) à gauche + sélecteur de scénario');
  ok(main2.includes('Analyse des sc') && main2.includes('scenarioVue('), 'carto zoom v0.9.2 : analyse de tous les scénarios en dessous (notes + « à traiter » + liens plan/scénario)');
  ok(main2.includes("editMicro('"), 'carto zoom v0.9.2 : crayon ✎ = éditer le sous-processus');
  // zoom sur un macro sans sous-processus -> cartographie vide, aucune création parasite
  LuoUI.saveSimple('processus_macro', { id: 'mac-vide', nom: 'Macro vide test', typologie: 'autre', niveau_sensibilite: 2 });
  const nbMicAvant = data().processus_micro.length;
  LuoUI.setCartoMacro('mac-vide');
  main2 = elements['main'].innerHTML;
  ok((main2.match(/carto-tile /g) || []).length === 0 && main2.includes('Aucun sous-processus') && data().processus_micro.length === nbMicAvant, 'carto zoom vide v0.9.2 : aucun sous-processus -> cartographie vide (pas de création auto, macro absent)');
  // « + Processus » en zoom = nouveau sous-processus pré-rempli avec le macro zoomé
  LuoUI.addProcessus();
  const modAj = elements['modal-root'].innerHTML;
  ok(modAj.includes('f-macro') && modAj.includes('value="mac-vide" selected') && modAj.includes('sous-processus de'), 'carto v0.9.2 : « + Processus » en zoom = sous-processus pré-rempli (macro = mac-vide)');
  document.getElementById('f-id').value = 'mic-test-zoom';
  document.getElementById('f-nom').value = 'Sous-processus test zoom';
  document.getElementById('f-macro').value = 'mac-vide';
  document.getElementById('f-dir').value = dirPaie;
  document.getElementById('f-prio').value = '1_semaine';
  LuoUI.saveMicro();
  ok(data().processus_micro.some(m => m.id === 'mic-test-zoom' && m.macro_id === 'mac-vide'), 'saveMicro : sous-processus créé avec macro_id = macro zoomé');
  // « + Processus » en vue principale = nouveau macro
  LuoUI.setCartoMacro('');
  LuoUI.addProcessus();
  ok(elements['modal-root'].innerHTML.includes('Nouveau processus macro'), 'carto v0.9.2 : « + Processus » en vue principale = nouveau processus macro');
  global.window.closeModal();
  LuoUI.del('processus_micro', 'mic-test-zoom');
  LuoUI.del('processus_macro', 'mac-vide');
  LuoUI.setCartoMacro('');
  LuoUI.setCartoDir('toutes');


  // ---- v0.9.1 : dérivation des apps impactées par site (SI.hebergement ∩ scenario.sites_impactes) ----
  const sceIncendie = data().scenarios.find(x => x.id === 'sce-incendie-dc-paris');
  ok(!!sceIncendie && sceIncendie.type === 'incendie' && (sceIncendie.sites_impactes || []).includes('dc-paris') && !(sceIncendie.si_impactes || []).length, 'v0.9.1 : scénario incendie DC Paris renseigné en sites_impactes (si_impactes vide)');
  const impIncendie = LuoCalc.appsImpactees(data(), sceIncendie);
  ok(impIncendie.includes('app-paie') && !impIncendie.includes('app-scada'), 'appsImpactees v0.9.1 : dérivation par site — app-paie impactée (si-gestion hébergé à dc-paris), app-scada non');
  ok(LuoCalc.appsImpactees(data(), data().scenarios.find(x => x.id === 'sce-rw-gestion')).includes('app-paie'), 'appsImpactees : dérivation par SI impacté toujours OK');
  ok(JSON.stringify(data().applications.find(a => a.id === 'app-paie').hebergement.modes) === '["cloud","dc_propre"]', 'v0.9.1 : app-paie à 2 modes (cloud + dc_propre) après saveApp');
  console.log('\nRESULTAT: ' + pass + ' OK, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERREUR', e); process.exit(1); });
