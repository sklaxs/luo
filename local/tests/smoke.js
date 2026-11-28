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
  ok(elements['apps-table'].innerHTML.includes('DC en propre') && elements['apps-table'].innerHTML.includes('DC externe') && !elements['apps-table'].innerHTML.includes('Usine nord'), 'apps: colonne Hébergement = mode seul (le site se déduit par héritage via le SI)');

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
  ok(editor.includes('DC en propre') && editor.includes('id="f-mode"') && !editor.includes('id="f-site"') && !editor.includes('id="f-th"') && !editor.includes('id="f-acc"') && !editor.includes('id="f-loc"'), 'editApp: hébergement = mode seul (f-mode), champ site d\'hébergement supprimé');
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
  document.getElementById('f-mode').value = 'cloud';
  document.getElementById('f-crit').value = '4';
  document.getElementById('f-crit-j').value = 'Paie mensuelle';
  LuoUI.saveApp(appId);
  const appSave = data().applications.find(x => x.id === appId);
  ok(appSave.nom_officiel === 'Silae Paie (renommée)' && appSave.hebergement.mode === 'cloud' && !('site_id' in appSave.hebergement) && !('localisation' in appSave.hebergement), 'saveApp: enregistrement depuis le slide-over (mode seul, plus de site ni localisation sur l\'app)');
  ok(appSave.commentaire === 'RH' && !('categorie' in appSave) && JSON.stringify(appSave.si_operants) === '["si-gestion"]', 'saveApp: commentaire (ex-catégorie) + SI opérants via le menu déroulant');
  ok(elements['modal-root'].innerHTML === '' && !elements['apps-table'].innerHTML.includes('class="editing"'), 'saveApp: slide-over fermé + surlignage retiré');

  // --- openAppDetail (lien depuis un scénario) -> bascule sur Applications + ouvre le slide-over ---
  LuoUI.openAppDetail(appId);
  ok(elements['main'].innerHTML.includes('apps-table') && elements['modal-root'].innerHTML.includes('slide-wrap') && elements['modal-root'].innerHTML.includes('Processus liés'), 'openAppDetail: bascule sur Applications et ouvre le slide-over');
  global.window.closeModal();
  ok(elements['modal-root'].innerHTML === '', 'closeModal: slide-over fermé');

  // --- v0.6 : CSV hebergement_mode (plus type_hebergement / accessibilite) ---
  ok(LuoCalc.CSV_COLONNES.includes('hebergement_mode') && !LuoCalc.CSV_COLONNES.includes('accessibilite') && !LuoCalc.CSV_COLONNES.includes('type_hebergement'), 'CSV: colonnes v0.6 (hebergement_mode, sans accessibilite)');
  const csv = LuoCalc.exportCSVRows(data());
  ok(csv.split('\n')[0].includes('editeur;commentaire;hebergement_mode;si_operants') && !LuoCalc.CSV_COLONNES.includes('hebergement_site') && csv.includes('DC en propre'), 'CSV: colonnes commentaire + mode (plus de hebergement_site)');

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
  LuoUI.openMicroDetail(mic.id);
  ok(elements['modal-root'].innerHTML.includes('slide-wrap'), 'openMicroDetail: slide-over');
  ok(elements['main'].innerHTML.includes('carto-tile') && elements['main'].innerHTML.includes('editing'), 'carto: tuile éditée surlignée');
  global.window.closeModal();

  LuoUI.setCartoVue('liste');
  main = elements['main'].innerHTML;
  ok(main.includes("editSimple('directions'"), 'carto liste: directions éditables (coll corrigée)');
  ok(main.includes('<th>Nom</th><th>Entité</th>'), 'carto liste: table directions en nom (id masqué)');
  LuoUI.editMicro(mic.id);
  ok(elements['main'].innerHTML.includes('class="editing"'), 'carto liste: ligne micro éditée surlignée');
  ok(elements['modal-root'].innerHTML.includes(',0)">Suppr.</button>') && !elements['modal-root'].innerHTML.includes(',0)">✕</button>'), 'editMicro: bouton Suppr. après le gradient (plus de ✕)');
  ok(elements['modal-root'].innerHTML.includes('Suppr. = retirer la liaison'), 'editMicro: légende Suppr. = retirer la liaison');
  global.window.closeModal();

  console.log('\nRESULTAT: ' + pass + ' OK, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERREUR', e); process.exit(1); });
