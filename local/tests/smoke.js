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
  ok(data().entites.length >= 2, 'exemple chargé (' + data().entites.map(e => e.id).join(',') + ')');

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
  ok(elements['apps-table'].innerHTML.includes('DC en propre') && elements['apps-table'].innerHTML.includes('DC externe'), 'apps: colonne Hébergement = mode (DC en propre / DC externe)');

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

  // --- panneau d'édition UNIQUE (identité + processus liés + tags) ---
  LuoUI.editApp(appId);
  let modal = elements['modal-root'].innerHTML;
  ok(modal.includes('slide-wrap') && modal.includes('slide-panel'), 'editApp: slide-over ouvert');
  ok(modal.includes('slide-spacer'), 'editApp: clic extérieur = fermer (spacer)');
  ok(modal.includes('id="f-nom"') && modal.includes('id="f-ed"') && modal.includes('id="f-mode"'), 'editApp: champs identité présents (f-mode hébergement)');
  ok(modal.includes('DC en propre') && !modal.includes('id="f-th"') && !modal.includes('id="f-acc"'), 'editApp: hébergement = select mode (plus de type d\'hébergement ni accessibilité)');
  ok(modal.includes('Processus liés') && modal.includes('setDepFromApp('), 'editApp: section processus liés (niveaux 1-4) DANS le même panneau');
  ok(modal.includes('Scénarios de crise concernés') && modal.includes('id="tag-in"'), 'editApp: section tags DANS le même panneau');
  ok(elements['apps-table'].innerHTML.includes('class="editing"'), 'editApp: ligne éditée surlignée dans la liste');
  // --- non-régression : criticité en boutons 1-4 AUSSI dans le panneau (même format que le tableau) ---
  ok(modal.includes('id="crit-btns"') && modal.includes('setCritForm(') && !modal.includes('<select id="f-crit">'), 'editApp: criticité en boutons 1-4 dans le panneau (pas un select)');
  LuoUI.setCritForm(2);
  ok(document.getElementById('f-crit').value === '2', 'setCritForm: champ caché f-crit mis à jour (sauvegardé par saveApp)');
  // --- non-régression : niveau 0 des dépendances = ✕ (et plus "—") ---
  ok(modal.includes(',0)">✕</button>'), 'editApp: bouton ✕ (retirer la liaison) sur les dépendances processus');
  ok(modal.includes('✕ = retirer'), 'editApp: légende ✕ = retirer');
  // --- v0.6 : volet alias repliable via bouton à côté du nom officiel ---
  ok(modal.includes('toggleAlias(') && modal.includes('alias (2) ▸'), 'editApp: bouton alias à côté du nom (2 alias, replié ▸)');
  ok(!modal.includes('section-title">Alias par entité'), 'editApp: volet alias replié par défaut');
  LuoUI.toggleAlias(appId);
  ok(elements['modal-root'].innerHTML.includes('section-title">Alias par entité') && elements['modal-root'].innerHTML.includes('id="alias-'), 'toggleAlias: volet alias déplié (un champ par entité)');
  LuoUI.toggleAlias(appId);
  ok(!elements['modal-root'].innerHTML.includes('section-title">Alias par entité'), 'toggleAlias: volet alias replié à nouveau');

  // --- tags en ligne : ajout sans F5, panel mis à jour, suppression ✕ ---
  LuoUI.addTagInline(appId, 'tag_test_a');
  LuoUI.addTagInline(appId, 'tag_test_b');
  let tb = elements['apps-table'].innerHTML;
  ok(tb.includes('#tag_test_a') && tb.includes('#tag_test_b'), 'addTagInline: 2 tags affichés dans le tableau sans F5');
  ok(data().scenarios.some(s => s.tag === 'tag_test_a'), 'addTagInline: scénario créé par le tag inconnu');
  ok(elements['modal-root'].innerHTML.includes('#tag_test_a'), 'addTagInline: panneau ouvert mis à jour');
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

  // --- ajout de tag depuis le panneau -> tableau derrière rafraîchi ---
  document.getElementById('tag-in').value = 'tag_depuis_panneau';
  LuoUI.addTagApp(appId);
  ok(elements['apps-table'].innerHTML.includes('#tag_depuis_panneau'), 'addTagApp: tableau derrière le panneau rafraîchi');

  // --- alias openAppDetail (liens scénarios) -> même panneau unique ---
  LuoUI.openAppDetail(appId);
  ok(elements['modal-root'].innerHTML.includes('Processus liés'), 'openAppDetail: alias vers le panneau unique');
  global.window.closeModal();
  ok(elements['modal-root'].innerHTML === '' && !elements['apps-table'].innerHTML.includes('class="editing"'), 'closeModal: panneau fermé + surlignage retiré');

  // --- v0.6 : CSV hebergement_mode (plus type_hebergement / accessibilite) ---
  ok(LuoCalc.CSV_COLONNES.includes('hebergement_mode') && !LuoCalc.CSV_COLONNES.includes('accessibilite') && !LuoCalc.CSV_COLONNES.includes('type_hebergement'), 'CSV: colonnes v0.6 (hebergement_mode, sans accessibilite)');
  const csv = LuoCalc.exportCSVRows(data());
  ok(csv.split('\n')[0].includes('hebergement_mode;localisation') && csv.includes('DC en propre'), 'CSV: export avec libellé de mode');

  // ================= Paramètres =================
  LuoUI.go('parametres');
  let main = elements['main'].innerHTML;
  ok(main.includes('style="margin-left:8px"'), 'paramètres: + collé au titre');
  ok(!main.includes('<th>id</th>'), 'paramètres: colonne id masquée');
  ok(main.includes('<th>Nom</th>'), 'paramètres: 1re colonne = Nom');
  ok(main.includes("editSimple('entites'"), 'paramètres: clic sur le nom = éditer');
  ok(!main.includes("Types d'hébergement") && !main.includes('Types de SI'), 'paramètres: plus de sections types d\'hébergement / types de SI (v0.6)');
  ok(main.includes('DC Paris, DC Lyon'), 'paramètres: sites d\'hébergement du SI résolus en noms');
  const ent = data().entites[0];
  const dirWithEnt = data().directions.find(x => x.entite_id === ent.id);
  LuoUI.editSimple('entites', ent.id);
  modal = elements['modal-root'].innerHTML;
  ok(modal.includes('slide-wrap'), 'editSimple: slide-over');
  ok(modal.includes('id (éditable'), 'editSimple: champ id éditable dans le panneau');
  ok(modal.includes(ent.nom), 'editSimple: titre = nom (pas l\'id)');
  document.getElementById('e-id').value = 'ent-renommee';
  document.getElementById('e-nom').value = ent.nom;
  document.getElementById('e-code').value = ent.code || '';
  document.getElementById('e-active').checked = true;
  LuoUI.saveSimpleEdit('entites', ent.id);
  const d2 = data();
  ok(d2.entites.some(e => e.id === 'ent-renommee'), 'saveSimpleEdit: id renommé');
  ok(dirWithEnt ? d2.directions.find(x => x.id === dirWithEnt.id).entite_id === 'ent-renommee' : true, 'saveSimpleEdit: références entite_id propagées');
  ok(elements['modal-root'].innerHTML === '', 'saveSimpleEdit: panneau fermé');

  // --- non-régression : les boutons + des Paramètres CRÉENT bien (handlers inline lisibles) ---
  ok(typeof LuoUI.f === 'function', 'LuoUI.f exposé (les onclick inline lisent les champs via LuoUI.f)');
  function clickCreate() { // évalue le vrai onclick du bouton "Créer" du panneau ouvert
    const m = elements['modal-root'].innerHTML.match(/onclick="(LuoUI\.(?:saveSimple|saveSI)\([^"]*\))"/);
    if (m) { eval(m[1]); return true; }
    return false;
  }
  LuoUI.addEntite();
  document.getElementById('f-id').value = 'ent-test';
  document.getElementById('f-nom').value = 'Entité test';
  document.getElementById('f-code').value = 'ET';
  ok(clickCreate(), 'addEntite: clic sur Créer exécuté sans erreur');
  ok(data().entites.some(e => e.id === 'ent-test' && e.nom === 'Entité test'), 'addEntite: entité bien créée');
  LuoUI.addSite();
  document.getElementById('f-id').value = 'site-test';
  document.getElementById('f-nom').value = 'Site test';
  document.getElementById('f-loc').value = 'Lyon, France';
  document.getElementById('f-type').value = 'data_center';
  ok(clickCreate(), 'addSite: clic sur Créer exécuté sans erreur');
  ok(data().sites.some(x => x.id === 'site-test' && x.localisation === 'Lyon, France'), 'addSite: site bien créé');
  LuoUI.addSI();
  document.getElementById('f-id').value = 'si-test';
  document.getElementById('f-nom').value = 'SI de test';
  document.getElementById('f-desc').value = 'SI de vidéosurveillance urbaine';
  ok(clickCreate(), 'addSI: clic sur Créer exécuté sans erreur');
  ok(data().systemes_information.some(t => t.id === 'si-test' && t.nom === 'SI de test'), 'addSI: SI conceptuel bien créé');
  LuoUI.addDirection();
  document.getElementById('f-id').value = 'dir-test';
  document.getElementById('f-nom').value = 'Direction test';
  document.getElementById('f-ent').value = 'ent-renommee';
  ok(clickCreate(), 'addDirection: clic sur Créer exécuté sans erreur');
  ok(data().directions.some(x => x.id === 'dir-test' && x.entite_id === 'ent-renommee'), 'addDirection: direction bien créée (référence résolue)');

  // ================= Scénarios =================
  LuoUI.go('scenarios');
  main = elements['main'].innerHTML;
  ok(main.includes('LuoUI.openAppDetail('), 'scénarios: apps concernées cliquables dans la liste');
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
  ok(elements['modal-root'].innerHTML.includes(',0)">✕</button>'), 'editMicro: bouton ✕ (retirer la liaison) sur les dépendances applis');
  ok(elements['modal-root'].innerHTML.includes('✕ = retirer la liaison'), 'editMicro: légende ✕ = retirer');
  global.window.closeModal();

  console.log('\nRESULTAT: ' + pass + ' OK, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('ERREUR', e); process.exit(1); });
