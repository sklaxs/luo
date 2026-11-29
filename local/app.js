/* =========================================================================
   Luo v1 — version locale (100 % local : HTML/CSS/JS vanilla, IndexedDB)
   Contrat de donnees : schema/luo.schema.json v0.2
   Charte graphique : docs/charte-graphique.md (reprise de Paul)
   ========================================================================= */
(function () {
'use strict';

/* ================= 1. Logique pure (exportee pour tests node) ============ */

var URGENCE = { imperatif: 4, '3_jours': 3, '1_semaine': 2, '1_mois': 1, '1_trimestre': 1 };
var SEUIL_PRIORITAIRE = 12;   // note >= 12 = processus prioritaire (cadrage v0.3 §5)
var SEUIL_PRESELECTION = 9;   // preselection "a traiter" >= 9 via la matrice 4x4 (cadrage v0.3 §4.4)
var NIVEAU_LIB = { 1: 'mineur', 2: 'faible', 3: 'significatif', 4: 'critique' };

var KEYFIELD = { entites: 'code' }; // collections dont la clé primaire n'est pas "id" (entite : le code = l'identifiant)
function byId(data, coll, id) {
  var key = KEYFIELD[coll] || 'id';
  var list = data[coll] || [];
  for (var i = 0; i < list.length; i++) if (list[i][key] === id) return list[i];
  return null;
}

/* Applications impactees par un scenario : SI operant impacte OU hebergee sur un site impacte */
function appsImpactees(data, scenario) {
  // v0.4 : dérivation = SI opérant impacté OU tag scenarios_concernes
  // v0.9.1 : + localisation d'hébergement — SI.hebergement ∩ scenario.sites_impactes
  var si = {};
  (scenario.si_impactes || []).forEach(function (id) { si[id] = 1; });
  var sites = {};
  (scenario.sites_impactes || []).forEach(function (id) { sites[id] = 1; });
  if (Object.keys(sites).length) {
    (data.systemes_information || []).forEach(function (x) {
      if ((x.hebergement || []).some(function (sid) { return !!sites[sid]; })) si[x.id] = 1;
    });
  }
  return (data.applications || []).filter(function (a) {
    var ok = (a.si_operants || []).some(function (id) { return !!si[id]; });
    // tag explicite : l'application est reliée à ce scénario (présent = concerné)
    if (!ok && (a.scenarios_concernes || []).indexOf(scenario.id) >= 0) ok = true;
    return ok;
  }).map(function (a) { return a.id; });
}

/* processus auxquels l\'application est reliee, valorises par le niveau de
   dependance du processus a l\'application (derive de processus_micro) */
function processusLies(data, appId) {
  var out = [];
  (data.processus_micro || []).forEach(function (m) {
    (m.dependances_applications || []).forEach(function (dep) {
      if (dep.application_id === appId) {
        out.push({ processus_id: m.id, nom: m.nom, niveau: dep.niveau, justification: dep.justification || '' });
      }
    });
  });
  return out;
}

/* dependance_tic = niveau max des dependances aux applications impactees (null si aucune) */
function dependanceTic(data, micro, scenario) {
  var imp = {};
  appsImpactees(data, scenario).forEach(function (id) { imp[id] = 1; });
  var max = 0;
  (micro.dependances_applications || []).forEach(function (d) {
    if (imp[d.application_id]) max = Math.max(max, d.niveau);
  });
  return max > 0 ? max : null;
}

function urgenceDe(priorite) { return URGENCE[priorite] || 1; }

/* note = dependance_tic x urgence (1-16), calculee pour un scenario */
function noteCalculee(data, micro, scenario) {
  if (!scenario) return null;
  var dep = dependanceTic(data, micro, scenario);
  if (dep === null) return null;
  return dep * urgenceDe(micro.priorite_service);
}

/* note affichee : valeur stockee si modifiee manuellement, sinon calculee */
function noteAffichee(data, micro, scenarioId) {
  var scenario = byId(data, 'scenarios', scenarioId);
  var stockee = (micro.notes_par_scenario || []).filter(function (n) { return n.scenario_id === scenarioId; })[0];
  var calc = noteCalculee(data, micro, scenario);
  if (stockee && stockee.modifie_manuellement) {
    return { valeur: stockee.valeur, dep: stockee.dependance_tic, modifiee: true };
  }
  if (calc === null) return null;
  return { valeur: calc, dep: dependanceTic(data, micro, scenario), modifiee: false };
}

/* v0.8 : blocs complementaires suggeres selon le type du scenario */
var BLOC_LIB = { fichiers_exportes: 'Fichiers à exporter', mots_de_passe: 'Mots de passe', pc_hors_domaine: 'PC hors domaine', autre: 'Bloc personnalisé' };
var BLOCS_SUGGERES = {
  ransomware: ['fichiers_exportes', 'mots_de_passe', 'pc_hors_domaine'],
  compromission_saas: ['fichiers_exportes', 'mots_de_passe', 'pc_hors_domaine'],
  panne_logicielle: ['fichiers_exportes', 'mots_de_passe', 'pc_hors_domaine'],
  ddos: ['fichiers_exportes', 'mots_de_passe', 'pc_hors_domaine'],
  coupure_electrique: ['pc_hors_domaine', 'mots_de_passe'],
  coupure_reseau: ['pc_hors_domaine', 'mots_de_passe'],
  incendie: [], sinistre_batiment: [], /* ex : incendie d'un site -> pas de PC hors domaine */
  autre: ['fichiers_exportes', 'mots_de_passe', 'pc_hors_domaine']
};
function blocsSuggeres(typeScenario) { return (BLOCS_SUGGERES[typeScenario] || BLOCS_SUGGERES.autre || []).slice(); }
var BLOC_CHAMPS_DEFAUT = {
  fichiers_exportes: [{ cle: 'Fichiers', valeur: '' }, { cle: 'Format', valeur: '' }, { cle: 'Fréquence', valeur: '' }, { cle: 'Lieu de stockage', valeur: '' }, { cle: 'Responsable', valeur: '' }],
  mots_de_passe: [{ cle: 'Applications concernées', valeur: '' }, { cle: 'Stratégie (export / mémorisation / non nécessaire)', valeur: '' }, { cle: 'Gestionnaire', valeur: '' }],
  pc_hors_domaine: [{ cle: 'PC concernés', valeur: '' }, { cle: 'Localisation', valeur: '' }, { cle: 'Configuration', valeur: '' }, { cle: 'Données présentes', valeur: '' }],
  autre: []
};
/* partie d'un plan propre à un processus micro (v0.9) */
function planPart(d, plan, pid) {
  plan.par_processus = plan.par_processus || {};
  if (!plan.par_processus[pid]) plan.par_processus[pid] = { activites: [], procedures_mobilisees: [], actions_mobilisees: [], blocs_complementaires: [] };
  return plan.par_processus[pid];
}
/* procedures / actions recurrentes de la bibliotheque du processus applicables au scenario du plan */
function procApplicables(data, plan, pid) {
  var m = byId(data, 'processus_micro', pid); if (!m) return [];
  return (m.bibliotheque_procedures || []).filter(function (pr) {
    var sc = pr.scenarios_concernees || [];
    return !sc.length || sc.indexOf(plan.scenario_id) >= 0;
  });
}
function actionsApplicables(data, plan, pid) {
  var m = byId(data, 'processus_micro', pid); if (!m) return [];
  return (m.actions_recurrentes || []).filter(function (a) {
    var sc = a.scenarios_concernees || [];
    return !sc.length || sc.indexOf(plan.scenario_id) >= 0;
  });
}
/* avancement d'un plan v0.9 : 1 étape « processus concernés » + 4 sections par processus + communication + revue DG (communes) */
function avancementPlan(data, plan) {
  var secs = [];
  var pids = plan.processus_ids || [];
  secs.push(pids.length >= 1);
  var sc = byId(data, 'scenarios', plan.scenario_id);
  var sug = blocsSuggeres(sc ? sc.type : 'autre');
  pids.forEach(function (pid) {
    var part = (plan.par_processus || {})[pid] || {};
    secs.push((part.activites || []).length >= 1);
    var pa = procApplicables(data, plan, pid);
    secs.push(!pa.length || pa.every(function (pr) { return (part.procedures_mobilisees || []).indexOf(pr.id) >= 0; }));
    var aa = actionsApplicables(data, plan, pid);
    secs.push(!aa.length || aa.every(function (a) { return (part.actions_mobilisees || []).indexOf(a.id) >= 0; }));
    var blocs = part.blocs_complementaires || [];
    secs.push(sug.every(function (t) { return blocs.some(function (b) { return b.type === t && typeof b.actif === 'boolean'; }); }));
  });
  var c = plan.communication || {};
  var vr = function (v) { return !!(v && ((v.reste_operationnel || []).length || (v.plus_operationnel || []).length || v.modalites_sollicitation || v.referent)); };
  secs.push(vr(c.interne) || vr(c.externe));
  secs.push(!!(plan.revue_dg && plan.revue_dg.valide === true));
  return Math.round(100 * secs.filter(Boolean).length / secs.length);
}
function semverGte(a, b) {
  var pa = String(a).split('.').map(function (x) { return parseInt(x, 10) || 0; });
  var pb = String(b).split('.').map(function (x) { return parseInt(x, 10) || 0; });
  for (var i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return true;
}
/* migration vers le schema courant (v0.8 : plan souple par blocs complementaires) */
function migrateData(d) {
  if (!d || !d.version_schema) return d;
  var TARGET = '0.9.2';
  if (semverGte(d.version_schema, TARGET)) { d.version_schema = TARGET; return d; }
  if (!semverGte(d.version_schema, '0.8.0')) (d.plans_continuite || []).forEach(function (p) {
    var m = byId(d, 'processus_micro', p.processus_id);
    p.procedures_mobilisees = p.procedures_mobilisees || [];
    p.actions_mobilisees = p.actions_mobilisees || [];
    if (m) {
      m.bibliotheque_procedures = m.bibliotheque_procedures || [];
      m.actions_recurrentes = m.actions_recurrentes || [];
      (p.procedures || []).forEach(function (pr, i) {
        var pid = 'proc-' + p.id + '-' + (i + 1);
        var pr2 = {}; for (var k in pr) pr2[k] = pr[k];
        pr2.id = pid; pr2.scenarios_concernees = pr2.scenarios_concernees || [];
        m.bibliotheque_procedures.push(pr2);
        p.procedures_mobilisees.push(pid);
      });
      (p.actions_recurrentes || []).forEach(function (a, i) {
        var aid = 'ar-' + p.id + '-' + (i + 1);
        var a2 = {}; for (var k in a) a2[k] = a[k];
        a2.id = aid; a2.scenarios_concernees = a2.scenarios_concernees || [];
        m.actions_recurrentes.push(a2);
        p.actions_mobilisees.push(aid);
      });
    }
    p.blocs_complementaires = p.blocs_complementaires || [];
    function bloc(type, items, champ) {
      if (p.blocs_complementaires.some(function (b) { return b.type === type; })) return;
      p.blocs_complementaires.push({
        id: 'bloc-' + p.id + '-' + type, type: type,
        titre: BLOC_LIB[type] || type, actif: items.length > 0,
        champs: items.map(champ)
      });
    }
    bloc('fichiers_exportes', p.fichiers_a_exporter || [], function (x) {
      return { cle: x.nom, valeur: [x.contenu, x.format, x.frequence, x.lieu_stockage, x.responsable].filter(Boolean).join(' — ') };
    });
    bloc('mots_de_passe', p.mots_de_passe || [], function (x) {
      var a = byId(d, 'applications', x.application_id);
      return { cle: a ? a.nom_officiel : x.application_id, valeur: [x.strategie, x.gestionnaire, x.responsable].filter(Boolean).join(' — ') };
    });
    bloc('pc_hors_domaine', p.pc_hors_domaine || [], function (x) {
      return { cle: x.nom + (x.utilisateur ? ' (' + x.utilisateur + ')' : ''), valeur: [x.localisation, x.configuration, x.donnees].filter(Boolean).join(' — ') };
    });
    var et = p.etapes || [];
    var fait = function (n) { return et.some(function (e) { return e.nom === n && e.statut === 'fait'; }); };
    var val = p.validation || {};
    p.revue_dg = p.revue_dg || {};
    if (val.date) p.revue_dg.date = val.date;
    if (val.validateur) p.revue_dg.validateur = val.validateur;
    p.revue_dg.valide = !!(p.revue_dg.valide || fait('validation') || fait('revue_dg'));
    delete p.etapes; delete p.validation; delete p.procedures; delete p.actions_recurrentes;
    delete p.fichiers_a_exporter; delete p.mots_de_passe; delete p.pc_hors_domaine;
  });
  /* v0.8.1 : nettoyage — plus de support (procédures), plus de modalités (activités) */
  (d.processus_micro || []).forEach(function (m) { (m.bibliotheque_procedures || []).forEach(function (pr) { delete pr.support; }); });
  (d.plans_continuite || []).forEach(function (p) { (p.activites || []).forEach(function (a) { delete a.modalites; }); });
  /* v0.9 : plan multi-processus — processus_ids + par_processus ; communication/revue_dg restent au niveau du plan */
  (d.plans_continuite || []).forEach(function (p) {
    if (p.processus_id) {
      var pid = p.processus_id;
      p.processus_ids = [pid];
      p.par_processus = {};
      p.par_processus[pid] = {
        activites: p.activites || [],
        procedures_mobilisees: p.procedures_mobilisees || [],
        actions_mobilisees: p.actions_mobilisees || [],
        blocs_complementaires: p.blocs_complementaires || []
      };
      delete p.processus_id; delete p.activites; delete p.procedures_mobilisees; delete p.actions_mobilisees; delete p.blocs_complementaires;
    } else if (!p.processus_ids) { p.processus_ids = []; p.par_processus = p.par_processus || {}; }
  });
  /* v0.9.1 : hebergement de l'app en 1..n modes (ex. cloud + interne pour l'authentification) */
  (d.applications || []).forEach(function (a) {
    if (a.hebergement && a.hebergement.mode !== undefined && !a.hebergement.modes) {
      a.hebergement.modes = [a.hebergement.mode];
      delete a.hebergement.mode;
    }
  });
  /* v0.9.2 : cartographie a 2 niveaux (macro -> sous-processus ; clic = vue, crayon = editer) — aucun changement de contrat de donnees */
  d.version_schema = TARGET;
  return d;
}

/* preselection automatique : processus micro de note >= 9 pour le scenario */
function selectionPreselectionnee(data, scenarioId) {
  var out = [];
  (data.processus_micro || []).forEach(function (m) {
    var n = noteAffichee(data, m, scenarioId);
    if (n && n.valeur >= SEUIL_PRESELECTION) out.push(m.id);
  });
  return out;
}

var CSV_COLONNES = ['nom_officiel', 'editeur', 'commentaire', 'hebergement_modes', 'si_operants', 'criticite_niveau', 'criticite_justification'];

var HEB_MODES = [
  { id: 'dc_propre', nom: 'DC en propre' },
  { id: 'dc_externe', nom: 'DC externe (hébergeur / éditeur SaaS)' },
  { id: 'cloud', nom: 'Cloud / infra virtualisée mouvante (ex. microservices AWS)' },
  { id: 'autre', nom: 'Autre' }
];
var HEB_MODE_LIB = { dc_propre: 'DC en propre', dc_externe: 'DC externe', cloud: 'Cloud (AWS…)', autre: 'Autre' };

var LuoCalc = {
  URGENCE: URGENCE, SEUIL_PRIORITAIRE: SEUIL_PRIORITAIRE, SEUIL_PRESELECTION: SEUIL_PRESELECTION,
  NIVEAU_LIB: NIVEAU_LIB, HEB_MODES: HEB_MODES, HEB_MODE_LIB: HEB_MODE_LIB, byId: byId, appsImpactees: appsImpactees, dependanceTic: dependanceTic,
  urgenceDe: urgenceDe, noteCalculee: noteCalculee, noteAffichee: noteAffichee,
  avancementPlan: avancementPlan, selectionPreselectionnee: selectionPreselectionnee,
  BLOCS_SUGGERES: BLOCS_SUGGERES, BLOC_LIB: BLOC_LIB, BLOC_CHAMPS_DEFAUT: BLOC_CHAMPS_DEFAUT,
  blocsSuggeres: blocsSuggeres, procApplicables: procApplicables, actionsApplicables: actionsApplicables, planPart: planPart,
  migrateData: migrateData,
  processusLies: processusLies, resolveTag: resolveTag,
  parseCSV: parseCSV, importCSVRows: importCSVRows, exportCSVRows: exportCSVRows, CSV_COLONNES: CSV_COLONNES
};
if (typeof module !== 'undefined' && module.exports) { module.exports = LuoCalc; }
if (typeof window === 'undefined') { return; }

/* ================= 2. Etat + persistance (IndexedDB / localStorage) ====== */

var DB_NAME = 'luo', STORE = 'doc', DOC_ID = 'courant';
var state = {
  data: null,            // document conforme au schema v0.2
  tab: 'dashboard',
  scenarioId: null,      // scenario courant (sélection, dashboard)
  selection: {},         // id micro -> true (sélection "à traiter", état UI)
  forces: {},            // id micro -> true (forçage manuel < seuil)
  planId: null,          // plan ouvert
  wizardStep: 0,
  entiteId: 'toutes',    // filtre cartographie par entité
  macroOuvert: null,     // macro dont la rangée de micro est dépliée
  cartoVue: 'graphique', // 'graphique' | 'liste'
  cartoDir: 'toutes',     // filtre cartographie par direction
  cartoMacroId: null,    // zoom cartographie sur un processus macro
  scenarioVueId: null,   // vue 'par processus' d'un scénario
  editId: null,          // {coll, id} de l'élément en cours d'édition (surligné dans la liste)
  critJustifOpen: null,  // id app dont la bulle 💬 justification est ouverte dans le tableau
  db: null
};

function defaultData() {
  return {
    version_schema: '0.2.0',
    organisation: { nom: 'Nouvelle organisation', reference_pca: 'Classeur rouge' },
    sites: [], entites: [], systemes_information: [], directions: [],
    applications: [], processus_macro: [], processus_micro: [],
    scenarios: [], plans_continuite: [], actions: []
  };
}

function save() {
  var payload = JSON.stringify(state.data);
  try {
    if (state.db) {
      var tx = state.db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put({ id: DOC_ID, json: payload });
    } else {
      localStorage.setItem('luo.doc', payload);
    }
  } catch (e) { console.error('save failed', e); }
}

function load() {
  return new Promise(function (resolve) {
    if (!('indexedDB' in window)) { state.db = null; fin(); return; }
    try {
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () { req.result.createObjectStore(STORE, { keyPath: 'id' }); };
      req.onsuccess = function () {
        state.db = req.result;
        var tx = state.db.transaction(STORE, 'readonly');
        var g = tx.objectStore(STORE).get(DOC_ID);
        g.onsuccess = function () { fin(g.result ? g.result.json : null); };
        g.onerror = function () { fin(null); };
      };
      req.onerror = function () { state.db = null; fin(null); };
    } catch (e) { state.db = null; fin(null); }
    function fin(json) {
      if (!json) { try { json = localStorage.getItem('luo.doc'); } catch (e) {} }
      if (json) { try { state.data = migrateData(JSON.parse(json)); } catch (e) { state.data = null; } }
      resolve();
    }
  });
}

/* ================= 3. Helpers UI ========================================= */

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function h(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstChild; }
function fmtDate(d) { return d ? esc(d) : '—'; }
function notePill(n) {
  if (!n) return '<span class="legend-inline">non impacté</span>';
  var cls = 'note-' + n.valeur;
  var star = n.valeur >= LuoCalc.SEUIL_PRIORITAIRE ? ' ★ prioritaire' : '';
  return '<span class="note-pill ' + cls + '" title="note ' + n.valeur + '/16' + (n.modifiee ? ' (modifiée en atelier)' : ' (calculée)') + '">' + n.valeur + '/16' + star + (n.modifiee ? ' ✎' : '') + '</span>';
}
function avBar(pct) {
  return '<div class="av-bar"><div style="width:' + pct + '%"></div></div><span class="legend-inline">' + pct + ' %</span>';
}
function modal(html) {
  var root = document.getElementById('modal-root');
  root.innerHTML = '<div class="slide-wrap"><div class="slide-spacer" title="Fermer (clic à l\'extérieur)" onclick="closeModal()"></div>' +
    '<div class="slide-panel"><div style="max-width:880px">' + html + '</div></div></div>';
}
function closeModal() {
  state.editId = null;
  document.getElementById('modal-root').innerHTML = '';
  render();
}
function toast(msg) {
  var t = h('<div style="position:fixed;bottom:18px;left:50%;transform:translateX(-50%);background:var(--ink);color:#fff;padding:10px 18px;border-radius:10px;font-size:13px;z-index:99">' + esc(msg) + '</div>');
  document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600);
}
function uid(prefix) {
  return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function today() { return new Date().toISOString().slice(0, 10); }

/* ================= 4. Navigation + rendu global ========================== */

var TABS = [
  ['dashboard', 'Tableau de bord'], ['selection', 'Sélection'], ['cartographie', 'Cartographie'],
  ['applications', 'Applications'], ['scenarios', 'Scénarios'], ['plans', 'Plans'],
  ['actions', 'Actions'], ['donnees', 'Données'], ['parametres', 'Paramètres']
];

function render() {
  var main = document.getElementById('main');
  var renderers = {
    dashboard: renderDashboard, selection: renderSelection, cartographie: renderCartographie,
    applications: renderApplications, scenarios: renderScenarios, plans: renderPlans,
    actions: renderActions, donnees: renderDonnees, parametres: renderParametres
  };
  main.innerHTML = '';
  (renderers[state.tab] || renderDashboard)();
  var tabs = document.querySelectorAll('#tabs .tab');
  tabs.forEach(function (t) { t.classList.toggle('active', t.dataset.tab === state.tab); });
}

function scenarioSelect(extraClass) {
  var opts = (state.data.scenarios || []).map(function (s) {
    return '<option value="' + esc(s.id) + '"' + (s.id === state.scenarioId ? ' selected' : '') + '>' + esc(s.nom) + '</option>';
  }).join('');
  return '<select class="' + (extraClass || '') + '" onchange="LuoUI.setScenario(this.value)">' +
    (opts || '<option value="">(aucun scénario)</option>') + '</select>';
}

function pageHead(titre, sousTitre, actions) {
  return '<div class="page-head"><div><h2>' + esc(titre) + '</h2><p>' + esc(sousTitre || '') + '</p></div>' +
    '<div class="toolbar">' + (actions || '') + '</div></div>';
}

/* ================= 5. Tableau de bord (vue executive) =================== */

function renderDashboard() {
  var d = state.data, main = document.getElementById('main');
  var sc = LuoCalc.byId(d, 'scenarios', state.scenarioId);
  var micros = d.processus_micro || [];
  var plans = d.plans_continuite || [];
  var actions = d.actions || [];
  var avTotal = plans.length ? Math.round(plans.reduce(function (s, p) { return s + LuoCalc.avancementPlan(d, p); }, 0) / plans.length) : 0;
  var enRetard = actions.filter(function (a) {
    return a.statut !== 'fait' && a.statut !== 'annule' && a.date_cible && a.date_cible < today();
  }).length;
  var prioritaires = micros.filter(function (m) {
    var n = state.scenarioId ? LuoCalc.noteAffichee(d, m, state.scenarioId) : null;
    return n && n.valeur >= LuoCalc.SEUIL_PRIORITAIRE;
  }).length;
  var selCount = Object.keys(state.selection).filter(function (k) { return state.selection[k]; }).length;

  var html = pageHead('Tableau de bord', 'Vue de synthèse — ' + esc(d.organisation.nom),
    scenarioSelect());
  html += '<div class="kpi-grid">' +
    '<div class="kpi"><div class="v">' + micros.length + '</div><div class="l">processus micro</div></div>' +
    '<div class="kpi"><div class="v">' + (d.applications || []).filter(function(a){return a.actif!==false;}).length + '</div><div class="l">applications actives</div></div>' +
    '<div class="kpi"><div class="v">' + plans.length + '</div><div class="l">plans de continuité</div></div>' +
    '<div class="kpi"><div class="v">' + avTotal + ' %</div><div class="l">avancement global des plans</div></div>' +
    '<div class="kpi"><div class="v">' + prioritaires + '</div><div class="l">processus prioritaires (note ≥ 12' + (sc ? ', scénario « ' + esc(sc.nom.slice(0, 30)) + '…' : '') + ')</div></div>' +
    '<div class="kpi"><div class="v">' + enRetard + '</div><div class="l">actions en retard</div></div>' +
    '<div class="kpi"><div class="v">' + selCount + '</div><div class="l">processus sélectionnés « à traiter »</div></div>' +
    '</div>';

  // avancement par direction
  html += '<div class="card"><div class="section-title">Avancement par direction</div>';
  var dirs = d.directions || [];
  if (!dirs.length) { html += '<div class="empty">Aucune direction définie.</div>'; }
  else {
    html += '<table class="data"><thead><tr><th>Direction</th><th>Entité</th><th>Processus</th><th>Plans</th><th>Avancement</th></tr></thead><tbody>';
    dirs.forEach(function (dir) {
      var ms = micros.filter(function (m) { return m.direction_id === dir.id; });
      var ps = plans.filter(function (p) { return ms.some(function (m) { return (p.processus_ids || []).indexOf(m.id) >= 0; }); });
      var av = ps.length ? Math.round(ps.reduce(function (s, p) { return s + LuoCalc.avancementPlan(d, p); }, 0) / ps.length) : 0;
      var ent = LuoCalc.byId(d, 'entites', dir.entite_id);
      html += '<tr><td>' + esc(dir.nom) + '</td><td>' + esc(ent ? ent.nom : '—') + '</td><td>' + ms.length + '</td><td>' + ps.length + '</td><td>' + avBar(av) + '</td></tr>';
    });
    html += '</tbody></table>';
  }
  html += '</div>';

  // processus prioritaires du scénario courant
  html += '<div class="card" style="margin-top:16px"><div class="section-title">Processus prioritaires' + (sc ? ' — ' + esc(sc.nom) : '') + '</div>';
  if (!sc) { html += '<div class="empty">Sélectionnez un scénario pour voir les notes de processus.</div>'; }
  else {
    var rows = micros.map(function (m) {
      var n = LuoCalc.noteAffichee(d, m, sc.id);
      return { m: m, n: n };
    }).filter(function (r) { return r.n && r.n.valeur >= LuoCalc.SEUIL_PRIORITAIRE; })
      .sort(function (a, b) { return b.n.valeur - a.n.valeur; });
    if (!rows.length) html += '<div class="empty">Aucun processus prioritaire pour ce scénario.</div>';
    else {
      html += '<table class="data"><thead><tr><th>Processus</th><th>Direction</th><th>Priorité de service</th><th>Dépendance TIC</th><th>Note</th></tr></thead><tbody>';
      rows.forEach(function (r) {
        var dir = LuoCalc.byId(d, 'directions', r.m.direction_id);
        html += '<tr><td>' + esc(r.m.nom) + '</td><td>' + esc(dir ? dir.nom : '—') + '</td><td>' + esc(r.m.priorite_service) + '</td><td>' + r.n.dep + ' (' + esc(LuoCalc.NIVEAU_LIB[r.n.dep]) + ')</td><td>' + notePill(r.n) + '</td></tr>';
      });
      html += '</tbody></table>';
    }
  }
  html += '</div>';
  main.innerHTML = html;
}

/* ================= 6. Sélection : matrice 4x4 + cartographie ============= */

function selectionEffective() {
  var eff = {};
  var pre = LuoCalc.selectionPreselectionnee(state.data, state.scenarioId);
  pre.forEach(function (id) { eff[id] = true; });
  Object.keys(state.forces).forEach(function (id) { if (state.forces[id]) eff[id] = true; });
  return eff;
}

function renderSelection() {
  var d = state.data, main = document.getElementById('main');
  var sc = LuoCalc.byId(d, 'scenarios', state.scenarioId);
  var html = pageHead('Sélection des processus à traiter',
    'Matrice 4×4 (dépendance TIC × urgence) à gauche, cartographie à droite. Présélection automatique : note ≥ 9. Un processus en dessous se force en cliquant. Entourage rouge = traité.',
    scenarioSelect());
  if (!sc) {
    html += '<div class="card"><div class="empty">Créez d\'abord un scénario (onglet Scénarios), puis revenez ici.</div></div>';
    main.innerHTML = html; return;
  }
  var eff = selectionEffective();
  var micros = d.processus_micro || [];

  // matrice 4x4 : lignes dependance 4..1, colonnes urgence 4..1
  // matrice 4x4 : lignes dependance 4..1, colonnes urgence 4..1 (factorisee, partagee avec la vue processus zoomee)
  html += '<div class="sel-grid"><div class="card">' + matriceInnerHtml(d, micros, eff, sc) + '</div>';

  // cartographie à droite
  html += '<div class="card"><div class="section-title">Cartographie des processus (clic = sélectionner / forcer)</div><div class="carto-list">';
  var macros = d.processus_macro || [];
  var orphelins = micros.filter(function (m) { return !m.macro_id || !LuoCalc.byId(d, 'processus_macro', m.macro_id); });
  macros.forEach(function (mac) {
    var ms = micros.filter(function (m) { return m.macro_id === mac.id; });
    if (!ms.length) return;
    html += '<div class="carto-macro"><h4>' + esc(mac.nom) + ' <span class="chip">' + esc(mac.typologie || '—') + '</span></h4>';
    ms.forEach(function (m) { html += procItem(m, eff); });
    html += '</div>';
  });
  if (orphelins.length) {
    html += '<div class="carto-macro"><h4>Sans macro</h4>';
    orphelins.forEach(function (m) { html += procItem(m, eff); });
    html += '</div>';
  }
  if (!micros.length) html += '<div class="empty">Aucun processus micro défini.</div>';
  html += '</div></div></div>';
  main.innerHTML = html;
}

function procItem(m, eff) {
  var d = state.data;
  var n = state.scenarioId ? LuoCalc.noteAffichee(d, m, state.scenarioId) : null;
  var sel = !!eff[m.id];
  var ed = state.editId && state.editId.coll === 'processus_micro' ? state.editId.id : null;
  return '<div class="proc-item' + (sel ? ' selectionne' : '') + (ed === m.id ? ' editing' : '') + '" onclick="LuoUI.toggleProc(\'' + esc(m.id) + '\')">' +
    '<span>' + esc(m.nom) + '</span> <span class="typ">' + esc(m.typologie || '—') + ' · ' + esc(m.priorite_service) + '</span>' +
    '<span class="note-badge">' + notePill(n) + '</span></div>';
}

/* ================= 7. Cartographie (entités, sites, SI, directions, processus) ============ */

function renderCartoListe() {
  var d = state.data, main = document.getElementById('main');
  var html = pageHead('Cartographie (vue liste)', 'Directions et processus (macro/micro). Entités, sites, SI et types d\'hébergement se gèrent dans l\'onglet Paramètres.',
    '<button class="btn" onclick="LuoUI.addDirection()">+ Direction</button>' +
    '<button class="btn" onclick="LuoUI.addMacro()">+ Processus macro</button>' +
    '<button class="btn primary" onclick="LuoUI.addMicro()">+ Processus</button>');
  // Directions
  html += '<div class="card" style="margin-top:16px"><div class="section-title">Directions</div>' +
    tableSimple(d.directions, [['nom', 'Nom'], ['entite_id', 'Entité']], 'directions', 'LuoUI.del', function (k, it) { if (k === 'entite_id') { var e = LuoCalc.byId(d, 'entites', it[k]); return e ? e.nom : it[k]; } return it[k]; });
  // Processus macro
  html += '<div class="card" style="margin-top:16px"><div class="section-title">Processus macro (cartographie globale, validée DG)</div>';
  if (!d.processus_macro.length) html += '<div class="empty">Aucun processus macro.</div>';
  else {
    html += '<table class="data"><thead><tr><th>id</th><th>Nom</th><th>Typologie</th><th>Sensibilité</th><th>Direction opérante</th><th></th></tr></thead><tbody>';
    d.processus_macro.forEach(function (m) {
      var dop = m.direction_operante_id ? LuoCalc.byId(d, 'directions', m.direction_operante_id) : null;
      html += '<tr><td>' + esc(m.id) + '</td><td>' + esc(m.nom) + '</td><td><span class="chip">' + esc(m.typologie || '—') + '</span></td><td>' + (m.niveau_sensibilite || '—') + '</td><td>' + esc(dop ? dop.nom : '—') + '</td>' +
        '<td><button class="btn small" onclick="LuoUI.editSimple(\'processus_macro\',\'' + esc(m.id) + '\')">✎</button> <button class="btn small danger" onclick="LuoUI.del(\'processus_macro\',\'' + esc(m.id) + '\')">Suppr.</button></td></tr>';
    });
    html += '</tbody></table>';
  }
  // Processus micro
  html += '<div class="card" style="margin-top:16px"><div class="section-title">Processus micro (par direction)</div>';
  if (!d.processus_micro.length) html += '<div class="empty">Aucun processus micro.</div>';
  else {
    html += '<table class="data"><thead><tr><th>id</th><th>Nom</th><th>Macro</th><th>Direction</th><th>Typologie</th><th>Priorité</th><th>S\'appuie sur</th><th></th></tr></thead><tbody>';
    d.processus_micro.forEach(function (m) {
      var mac = m.macro_id ? LuoCalc.byId(d, 'processus_macro', m.macro_id) : null;
      var dir = LuoCalc.byId(d, 'directions', m.direction_id);
      var ap = (m["s'appuie_sur"] || []).map(function (id) { return esc(id); }).join(', ');
      html += '<tr' + (state.editId && state.editId.coll === 'processus_micro' && state.editId.id === m.id ? ' class="editing"' : '') + '><td>' + esc(m.id) + '</td><td>' + esc(m.nom) + '</td><td>' + esc(mac ? mac.nom : '—') + '</td><td>' + esc(dir ? dir.nom : '—') + '</td><td><span class="chip">' + esc(m.typologie || (mac ? mac.typologie : '—')) + '</span></td><td>' + esc(m.priorite_service) + '</td><td>' + ap + '</td>' +
        '<td><button class="btn small" onclick="LuoUI.editMicro(\'' + esc(m.id) + '\')">Éditer</button> <button class="btn small danger" onclick="LuoUI.del(\'processus_micro\',\'' + esc(m.id) + '\')">Suppr.</button></td></tr>';
    });
    html += '</tbody></table>';
  }
  html += '</div>';
  main.innerHTML = html;
}

function tableSimple(list, cols, coll, delFn, fmt) {
  // cols : clés ou [clé, libellé] ; fmt(clé, item) -> valeur affichée (résout les id en noms)
  // 1re colonne cliquable = éditer ; l'id n'est pas affiché ; ligne en cours d'édition surlignée
  if (!list || !list.length) return '<div class="empty">Aucun élément.</div>';
  var ed = state.editId && state.editId.coll === coll ? state.editId.id : null;
  var keyF = KEYFIELD[coll] || 'id';
  var html = '<table class="data"><thead><tr>' + cols.map(function (c) {
    return '<th>' + esc(Array.isArray(c) ? c[1] : c) + '</th>';
  }).join('') + '<th></th></tr></thead><tbody>';
  list.forEach(function (it) {
    html += '<tr' + (ed === it.id ? ' class="editing"' : '') + '>' + cols.map(function (c, i) {
      var key = Array.isArray(c) ? c[0] : c;
      var val = fmt ? fmt(key, it) : it[key];
      if (val === true) val = 'oui'; else if (val === false || val == null || val === '') val = '—';
      var cell = esc(String(val));
      if (i === 0) return '<td style="cursor:pointer" title="Éditer (clic sur le nom)" onclick="LuoUI.editSimple(\'' + coll + '\',\'' + esc(it[keyF]) + '\')"><strong>' + cell + '</strong></td>';
      return '<td>' + cell + '</td>';
    }).join('') +
      '<td><button class="btn small danger" onclick="' + delFn + '(\'' + coll + '\',\'' + esc(it[keyF]) + '\')">Suppr.</button></td></tr>';
  });
  return html + '</tbody></table>';
}

function appsFiltrees() {
  var d = state.data;
  var f = state.appFiltres || (state.appFiltres = { q: '', proc: '', si: '', th: '', scen: '' });
  var sort = state.appSort || (state.appSort = { col: 'nom_officiel', dir: 1 });
  var apps = (d.applications || []).slice();
  var q = (f.q || '').toLowerCase();
  apps = apps.filter(function (a) {
    // recherche sur nom officiel, alias ET éditeur
    if (q) {
      var hay = ((a.nom_officiel || '') + ' ' + (a.editeur || '') + ' ' + (a.alias || []).map(function (al) { return al.nom_local || ''; }).join(' ')).toLowerCase();
      if (hay.indexOf(q) < 0) return false;
    }
    if (f.proc && !LuoCalc.processusLies(d, a.id).some(function (p) { return p.processus_id === f.proc; })) return false;
    if (f.si && (a.si_operants || []).indexOf(f.si) < 0) return false;
    if (f.th && ((a.hebergement || {}).modes || []).indexOf(f.th) < 0) return false;
    if (f.scen && (a.scenarios_concernes || []).indexOf(f.scen) < 0) return false;
    return true;
  });
  var cols = {
    nom_officiel: function (a) { return (a.nom_officiel || '').toLowerCase(); },
    editeur: function (a) { return (a.editeur || '').toLowerCase(); },
    th: function (a) { return ((a.hebergement || {}).modes || []).map(function (m) { return (LuoCalc.HEB_MODE_LIB[m] || m).toLowerCase(); }).join('+'); },
    criticite: function (a) { return (a.criticite || {}).niveau || 0; },
    proc: function (a) { return LuoCalc.processusLies(d, a.id).length; },
    scen: function (a) { return (a.scenarios_concernes || []).length; }
  };
  var fn = cols[sort.col] || cols.nom_officiel;
  apps.sort(function (a, b) { var x = fn(a), y = fn(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.dir; });
  return apps;
}

function renderApplications() {
  var d = state.data, main = document.getElementById('main');
  var f = state.appFiltres || (state.appFiltres = { q: '', proc: '', si: '', th: '', scen: '' });
  var sort = state.appSort || (state.appSort = { col: 'nom_officiel', dir: 1 });
  var allTags = (d.scenarios || []).map(function (s) { return s.tag; }).filter(Boolean);
  var tagDl = '<datalist id="tags-list">' + allTags.map(function (t) { return '<option value="' + esc(t) + '">'; }).join('') + '</datalist>';
  function selFiltre(key, label, list, getId, getNom) {
    return '<select onchange="LuoUI.setFiltre(\'' + key + '\',this.value)"><option value="">' + esc(label) + '</option>' +
      list.map(function (x) { return '<option value="' + esc(getId(x)) + '"' + (f[key] === getId(x) ? ' selected' : '') + '>' + esc(getNom(x)) + '</option>'; }).join('') + '</select>';
  }
  var html = pageHead('Applications', 'Clic sur le nom = éditer en slide-over depuis la droite (comme Paramètres : la liste reste visible à gauche, re-clic sur le nom = fermer, clic à l\'extérieur = fermer). Suppression uniquement via le bouton Suppr. du tableau. Criticité révisable en ligne (1-4 + 💬 justification). Tri par clic sur les en-têtes ▲▼. Recherche sur nom, alias et éditeur (focus conservé).',
    tagDl +
    '<input type="text" id="q-app" placeholder="Rechercher (nom, alias, éditeur)…" value="' + esc(f.q) + '" oninput="LuoUI.setFiltreQ(this.value)">' +
    selFiltre('proc', 'Liées au processus…', d.processus_micro || [], function (m) { return m.id; }, function (m) { return m.nom; }) +
    selFiltre('si', 'SI…', d.systemes_information || [], function (s) { return s.id; }, function (s) { return s.nom; }) +
    selFiltre('th', 'Hébergement…', LuoCalc.HEB_MODES, function (t) { return t.id; }, function (t) { return t.nom; }) +
    selFiltre('scen', 'Tag scénario…', (d.scenarios || []).filter(function (s) { return s.tag; }), function (s) { return s.id; }, function (s) { return s.tag; }) +
    '<button class="btn primary" onclick="LuoUI.addApp()">+ Application</button>' +
    '<button class="btn" onclick="document.getElementById(\'csv-in\').click()">Import CSV</button>' +
    '<button class="btn" onclick="LuoUI.exportCSV()">Export CSV</button>' +
    '<input type="file" id="csv-in" accept=".csv" style="display:none" onchange="LuoUI.importCSV(this)">');
  html += '<div class="card" id="apps-table"></div>';
  main.innerHTML = html;
  renderAppsBody();
}

function renderAppsBody() {
  var d = state.data;
  var box = document.getElementById('apps-table');
  if (!box) return;
  var apps = appsFiltrees();
  var sort = state.appSort || (state.appSort = { col: 'nom_officiel', dir: 1 });
  var ed = state.editId && state.editId.coll === 'applications' ? state.editId.id : null;
  function th(col, label) {
    return '<th style="cursor:pointer;user-select:none" title="Trier" onclick="LuoUI.sortApps(\'' + col + '\')">' + esc(label) + (sort.col === col ? (sort.dir === 1 ? ' ▲' : ' ▼') : '') + '</th>';
  }
  if (!apps.length) { box.innerHTML = '<div class="empty">Aucune application (ou aucun résultat pour ces filtres).</div>'; return; }
  var html = '<table class="data"><thead><tr>' +
    th('nom_officiel', 'Nom officiel') + th('editeur', 'Éditeur') + th('th', 'Hébergement') + '<th>SI opérants</th>' +
    th('criticite', 'Criticité 1-4') + th('scen', 'Tags scénarios') + th('proc', 'Processus liés') + '<th></th></tr></thead><tbody>';
  apps.forEach(function (a) {
    var heb = a.hebergement || {};
    var thn = (heb.modes || []).length ? (heb.modes.map(function (m) { return LuoCalc.HEB_MODE_LIB[m] || m; }).join(' + ')) : '—';
    var sis = (a.si_operants || []).map(function (id) { var s = LuoCalc.byId(d, 'systemes_information', id); return s ? s.nom : id; }).join(', ');
    var cur = (a.criticite || {}).niveau || 0;
    var critBtns = [1, 2, 3, 4].map(function (n) {
      return '<button class="btn small dep-niv' + (cur === n ? ' on n' + n : '') + '" onclick="LuoUI.setCriticite(\'' + esc(a.id) + '\',' + n + ')">' + n + '</button>';
    }).join(' ');
    // chips tags avec ✕ de suppression en ligne ; la cellule wrappe (plusieurs lignes si besoin)
    var tags = (a.scenarios_concernes || []).map(function (sid) {
      var s = LuoCalc.byId(d, 'scenarios', sid);
      var t = s ? (s.tag || s.id) : sid;
      return '<span class="chip" style="background:#fef3c7;color:#92400e">#' + esc(t) +
        ' <a href="#" title="Retirer ce tag" onclick="LuoUI.removeTagInline(\'' + esc(a.id) + '\',\'' + esc(sid) + '\');return false" style="color:var(--danger);text-decoration:none;font-weight:800">✕</a></span>';
    }).join('');
    var tagInput = '<input class="tag-inline" list="tags-list" placeholder="+ tag ⏎" title="Ajouter un tag de scénario (Entrée)" onkeydown="if(event.key===\'Enter\'){LuoUI.addTagInline(\'' + esc(a.id) + '\',this.value);this.value=\'\';event.preventDefault();}">';
    var justif = (a.criticite || {}).justification || '';
    var jBtn = '<button class="btn small" title="Justification de la criticité' + (justif ? ' : ' + esc(justif) : ' (aucune — cliquez pour en saisir une)') + '" onclick="LuoUI.toggleCritJustif(\'' + esc(a.id) + '\')">💬' + (justif ? '•' : '') + '</button>';
    var jInput = state.critJustifOpen === a.id ? ' <input class="tag-inline" style="width:210px;flex-basis:210px" id="cj-' + esc(a.id) + '" value="' + esc(justif) + '" placeholder="justification de la criticité…" onkeydown="if(event.key===\'Enter\'){LuoUI.setCritJustifInline(\'' + esc(a.id) + '\',this.value);event.preventDefault();}">' : '';
    var pl = LuoCalc.processusLies(d, a.id).length;
    html += '<tr' + (ed === a.id ? ' class="editing"' : '') + '><td style="cursor:pointer" title="Éditer (slide-over)" onclick="LuoUI.editApp(\'' + esc(a.id) + '\')"><strong>' + esc(a.nom_officiel) + '</strong></td>' +
      '<td>' + esc(a.editeur || '—') + '</td><td>' + esc(thn) + '</td>' +
      '<td>' + esc(sis || '—') + '</td><td>' + critBtns + ' ' + jBtn + jInput + '</td><td><div class="tags-cell">' + tags + tagInput + '</div></td><td>' + pl + '</td>' +
      '<td><button class="btn small danger" onclick="LuoUI.del(\'applications\',\'' + esc(a.id) + '\')">Suppr.</button></td></tr>';
  });
  box.innerHTML = html + '</tbody></table>';
}

function parseCSV(text) {
  // séparateur ;, UTF-8, guillemets " "
  var rows = [], cur = [], field = '', inQ = false;
  for (var i = 0; i < text.length; i++) {
    var c = text[i];
    if (inQ) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
      else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ';') { cur.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      cur.push(field); field = '';
      if (cur.length > 1 || cur[0] !== '') rows.push(cur);
      cur = [];
    } else field += c;
  }
  if (field !== '' || cur.length) { cur.push(field); rows.push(cur); }
  return rows;
}

function importCSVRows(rows, d) {
  // v0.4 : réconciliation sur nom_officiel (plus de cmdb/actif) ; les absentes du CSV sont
  // supprimées (une application inactive dégage) et leurs dépendances nettoyées côté processus/plans
  var header = rows[0].map(function (c) { return c.trim(); });
  var idx = {};
  CSV_COLONNES.forEach(function (c, i) { idx[c] = header.indexOf(c) >= 0 ? header.indexOf(c) : i; });
  var ajoutes = 0, maj = 0, supprimees = 0;
  var vus = {};
  rows.slice(1).forEach(function (r) {
    var nom = (r[idx.nom_officiel] || '').trim();
    if (!nom) return;
    var key = nom.toLowerCase();
    vus[key] = true;
    var ex = (d.applications || []).filter(function (a) { return (a.nom_officiel || '').toLowerCase() === key; })[0];
    var modeTxt = (r[idx.hebergement_modes] || r[idx.hebergement_mode] || r[idx.type_hebergement] || '').trim();
    var modes = [];
    if (modeTxt) {
      modeTxt.split(/[|,]/).forEach(function (part) {
        var p = part.trim().toLowerCase();
        if (!p) return;
        var mm = LuoCalc.HEB_MODES.filter(function (x) { return x.id === p || x.nom.toLowerCase() === p; })[0];
        var id = mm ? mm.id : (['dc_propre', 'dc_externe', 'cloud'].indexOf(p) >= 0 ? p : 'autre');
        if (modes.indexOf(id) < 0) modes.push(id);
      });
    }

    var app = {
      nom_officiel: nom,
      editeur: (r[idx.editeur] || '').trim() || undefined,
      commentaire: (r[idx.commentaire] || r[idx.categorie] || '').trim() || undefined,
      hebergement: {
        modes: modes
      },
      si_operants: (r[idx.si_operants] || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean),
      criticite: { niveau: parseInt(r[idx.criticite_niveau], 10) || 1, justification: (r[idx.criticite_justification] || '').trim() }
    };
    if (ex) {
      ['nom_officiel', 'editeur', 'commentaire', 'hebergement', 'si_operants', 'criticite'].forEach(function (k) { ex[k] = app[k]; });
      maj++;
    } else {
      app.id = uid('app'); app.alias = []; app.scenarios_concernes = [];
      d.applications.push(app); ajoutes++;
    }
  });
  var idsSupp = (d.applications || []).filter(function (a) { return !vus[(a.nom_officiel || '').toLowerCase()]; }).map(function (a) { return a.id; });
  d.applications = (d.applications || []).filter(function (a) { return !!vus[(a.nom_officiel || '').toLowerCase()]; });
  supprimees = idsSupp.length;
    idsSupp.forEach(function (idSupp) {
    (d.processus_micro || []).forEach(function (m) {
      m.dependances_applications = (m.dependances_applications || []).filter(function (x) { return x.application_id !== idSupp; });
    });
    (d.plans_continuite || []).forEach(function (p) {
      Object.keys(p.par_processus || {}).forEach(function (pid) {
        (p.par_processus[pid].activites || []).forEach(function (a) { a.application_ids = (a.application_ids || []).filter(function (x) { return x !== idSupp; }); });
      });
    });
  });
  return { ajoutes: ajoutes, maj: maj, supprimees: supprimees };
}

function exportCSVRows(d) {
  var rows = [CSV_COLONNES.join(';')];
  (d.applications || []).forEach(function (a) {
    var heb = a.hebergement || {};
    var mode = (heb.modes || []).map(function (m) { return LuoCalc.HEB_MODE_LIB[m] || m; }).join('|');
    var cells = [
      a.nom_officiel, a.editeur || '', a.commentaire || '', mode,
      (a.si_operants || []).join('|'),
      a.criticite ? a.criticite.niveau : '', a.criticite ? (a.criticite.justification || '') : ''
    ];
    rows.push(cells.map(function (c) { c = String(c == null ? '' : c); return /[;"\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(';'));
  });
  return rows.join('\n');
}

/* ================= 9. Scénarios ========================================== */

function renderScenarios() {
  var d = state.data, main = document.getElementById('main');
  if (state.scenarioVueId) { renderScenarioVue(); return; }
  var html = pageHead('Scénarios de crise informatique', 'Chaque scénario déclare ses SI impactés, ses sites impactés et ses entités impactées.',
    '<button class="btn primary" onclick="LuoUI.addScenario()">+ Scénario</button>');
  var scs = d.scenarios || [];
  if (!scs.length) html += '<div class="card"><div class="empty">Aucun scénario. Le premier du catalogue : ransomware avec mise en sécurité du SI de gestion.</div></div>';
  scs.forEach(function (s) {
    var actif = s.id === state.scenarioId;
    var ed = state.editId && state.editId.coll === 'scenarios' ? state.editId.id : null;
    html += '<div class="card' + (ed === s.id ? ' editing' : '') + '" style="margin-top:14px;border-left:4px solid ' + (actif ? 'var(--accent)' : 'var(--line)') + '">' +
      '<div class="section-title"><span style="cursor:pointer" title="Éditer le scénario (clic sur le nom)" onclick="LuoUI.editScenario(\'' + esc(s.id) + '\')">' + esc(s.nom) + '</span> <span class="chip">' + esc(s.type) + '</span>' +
      (s.tag ? ' <span class="chip" style="background:#fef3c7;color:#92400e">#' + esc(s.tag) + '</span>' : '') +
      (actif ? ' <span class="chip">scénario courant</span>' : '') + '</div>' +
      '<dl class="kv">' +
      '<dt>SI impactés</dt><dd>' + (s.si_impactes || []).map(function (id) { var x = LuoCalc.byId(d, 'systemes_information', id); return esc(x ? x.nom : id); }).join(', ') + '</dd>' +
      '<dt>Sites impactés</dt><dd>' + (s.sites_impactes || []).map(function (id) { var x = LuoCalc.byId(d, 'sites', id); return esc(x ? x.nom + ' (' + (x.localisation || '') + ')' : id); }).join(', ') + '</dd>' +
      '<dt>Entités impactées</dt><dd>' + (s.entites_impactees || []).map(function (id) { var x = LuoCalc.byId(d, 'entites', id); return esc(x ? x.nom : id); }).join(', ') + '</dd>' +
      '<dt>Durée estimée</dt><dd>' + (s.duree_indisponibilite_estimee ? s.duree_indisponibilite_estimee.min_jours + '–' + s.duree_indisponibilite_estimee.max_jours + ' jours' : '—') + '</dd>' +
      '<dt>Postulats</dt><dd>' + (s.postulats || []).map(esc).join('<br>') + '</dd>' +
      '<dt>Applications impactées / concernées (cliquables)</dt><dd>' + (function () { var ids = appsImpactees(d, s); return ids.length ? ids.map(function (id) { var a = LuoCalc.byId(d, 'applications', id); return a ? '<a href="#" onclick="LuoUI.openAppDetail(\'' + esc(id) + '\');return false" style="color:var(--accent);font-weight:600">' + esc(a.nom_officiel) + '</a>' : esc(id); }).join(', ') : '—'; })() + '</dd>' +
      '</dl>' +
      '<div class="toolbar" style="margin-top:10px">' +
      '<button class="btn small" onclick="LuoUI.setScenario(\'' + esc(s.id) + '\');LuoUI.go(\'selection\')">Voir la sélection (matrice 4×4)</button>' +
      '<button class="btn small" onclick="LuoUI.scenarioVue(\'' + esc(s.id) + '\')">Voir par processus</button>' +
      '<button class="btn small danger" onclick="LuoUI.del(\'scenarios\',\'' + esc(s.id) + '\')">Suppr.</button></div></div>';
  });
  main.innerHTML = html;
}

/* ---- vue d'un scénario PAR PROCESSUS (décision DG « à traiter ») ---- */
function renderScenarioVue() {
  var d = state.data, main = document.getElementById('main');
  var s = LuoCalc.byId(d, 'scenarios', state.scenarioVueId);
  if (!s) { state.scenarioVueId = null; renderScenarios(); return; }
  var retenus = s.processus_retenus || [];
  var auto = LuoCalc.selectionPreselectionnee(d, s.id);
  var appsSc = appsImpactees(d, s);
  var html = pageHead('Scénario « ' + esc(s.nom) + ' » — vue par processus',
    'Décision DG : quels processus sont « à traiter » dans le PCA de ce scénario (note ≥ 9 présélectionnés auto). Ensuite, travail processus par processus avec les directions.',
    '<button class="btn" onclick="LuoUI.scenarioVue(null)">← Scénarios</button>' +
    '<button class="btn" onclick="LuoUI.editScenario(\'' + esc(s.id) + '\')">Éditer le scénario</button>' +
    '<button class="btn primary" onclick="LuoUI.addPlanForScenario(\'' + esc(s.id) + '\')">+ Plan PCA de ce scénario</button>');
  var micros = d.processus_micro || [];
  html += '<div class="card"><table class="data"><thead><tr><th>À traiter</th><th>Processus</th><th>Direction</th><th>Note</th><th>Apps impactées liées</th><th>Plan</th></tr></thead><tbody>';
  micros.forEach(function (m) {
    var n = LuoCalc.noteAffichee(d, m, s.id);
    var on = retenus.length ? retenus.indexOf(m.id) >= 0 : auto.indexOf(m.id) >= 0;
    var dir = LuoCalc.byId(d, 'directions', m.direction_id);
    var nbApps = appsSc.filter(function (aid) { return (m.dependances_applications || []).some(function (x) { return x.application_id === aid; }); }).length;
    var plan = (d.plans_continuite || []).filter(function (p) { return p.scenario_id === s.id && (p.processus_ids || []).indexOf(m.id) >= 0; })[0];
    html += '<tr><td><input type="checkbox" ' + (on ? 'checked' : '') + ' title="Retenir ce processus pour le PCA de ce scénario" onchange="LuoUI.toggleScenarioProc(\'' + esc(s.id) + '\',\'' + esc(m.id) + '\',this.checked)"></td>' +
      '<td><a href="#" onclick="LuoUI.openMicroDetail(\'' + esc(m.id) + '\');return false" style="color:var(--accent);font-weight:600">' + esc(m.nom) + '</a> <span class="chip">' + esc(m.id) + '</span></td>' +
      '<td>' + esc(dir ? dir.nom : '—') + '</td><td>' + notePill(n) + '</td><td>' + nbApps + '</td>' +
      '<td>' + (plan ? '<a href="#" onclick="LuoUI.openPlan(\'' + esc(plan.id) + '\');return false" style="color:var(--accent)">' + esc(plan.id) + '</a>' : '—') + '</td></tr>';
  });
  html += '</tbody></table></div>';
  main.innerHTML = html;
}

/* ================= 10. Plans de continuité (couple processus × scénario) === */

var WIZARD_STEPS = ['Processus concernés', 'Activités', 'Procédures', 'Actions récurrentes', 'Blocs complémentaires', 'Communication', 'Revue DG'];

function renderPlans() {
  var d = state.data, main = document.getElementById('main');
  if (state.planId && LuoCalc.byId(d, 'plans_continuite', state.planId)) { renderPlanWizard(); return; }
  var html = pageHead('Plans de continuité', 'Un plan par scénario, avec sélection des processus concernés (1re étape). Avancement calculé depuis les sections : par processus (activités, procédures, actions, blocs) + communication + revue DG (communes au plan).',
    '<button class="btn primary" onclick="LuoUI.addPlan()">+ Plan</button>' +
    '<button class="btn" onclick="LuoUI.printDeck()">Livrable 16:9 (imprimer/PDF)</button>');
  var plans = d.plans_continuite || [];
  if (!plans.length) html += '<div class="card"><div class="empty">Aucun plan. Créez-en un pour un couple processus / scénario.</div></div>';
  else {
    html += '<div class="card"><table class="data"><thead><tr><th>Plan</th><th>Processus</th><th>Scénario</th><th>Statut</th><th>Avancement</th><th></th></tr></thead><tbody>';
    plans.forEach(function (p) {
      var s = LuoCalc.byId(d, 'scenarios', p.scenario_id);
      var noms = (p.processus_ids || []).map(function (pid) { var m = LuoCalc.byId(d, 'processus_micro', pid); return m ? m.nom : pid; });
      html += '<tr><td>' + esc(p.id) + '</td><td title="' + esc(noms.join(', ')) + '">' + (p.processus_ids || []).length + ' processus</td><td>' + esc(s ? s.nom : p.scenario_id) + '</td>' +
        '<td><span class="badge status-' + esc(p.statut) + '">' + esc(p.statut || 'brouillon') + '</span></td><td>' + avBar(LuoCalc.avancementPlan(d, p)) + '</td>' +
        '<td><button class="btn small primary" onclick="LuoUI.openPlan(\'' + esc(p.id) + '\')">Ouvrir (assistant)</button></td></tr>';
    });
    html += '</tbody></table></div>';
  }
  main.innerHTML = html;
}

function renderPlanWizard() {
  var d = state.data, main = document.getElementById('main');
  var p = LuoCalc.byId(d, 'plans_continuite', state.planId);
  var s = LuoCalc.byId(d, 'scenarios', p.scenario_id);
  var step = Math.min(state.wizardStep, WIZARD_STEPS.length - 1);
  var html = pageHead('Plan ' + esc(p.id), esc(s ? s.nom : '') + ' · ' + (p.processus_ids || []).length + ' processus concernés',
    '<button class="btn" onclick="LuoUI.closePlan()">← Liste des plans</button>' +
    '<button class="btn" onclick="LuoUI.printDeck()">Livrable 16:9</button>');
  html += '<div class="card"><div class="wizard"><div class="wizard-steps">' +
    WIZARD_STEPS.map(function (w, i) {
      return '<button class="wstep' + (i === step ? ' active' : '') + '" onclick="LuoUI.wizardGo(' + i + ')">' + (i + 1) + '. ' + esc(w) + '</button>';
    }).join('') + '</div><div class="wizard-body">' + wizardBody(p, s, step) + '</div>' +
    '<div class="wizard-nav"><button class="btn" ' + (step === 0 ? 'disabled' : '') + ' onclick="LuoUI.wizardGo(' + (step - 1) + ')">← Précédent</button>' +
    '<span class="legend-inline">Avancement calculé : ' + LuoCalc.avancementPlan(d, p) + ' % · un écran, une section</span>' +
    '<button class="btn primary" ' + (step === WIZARD_STEPS.length - 1 ? 'disabled' : '') + ' onclick="LuoUI.wizardGo(' + (step + 1) + ')">Suivant →</button></div></div></div>';
  main.innerHTML = html;
}

function wizardBody(p, s, step) {
  var d = state.data;
  var pids = p.processus_ids || [];
  if (step === 0) { // 1re étape : processus (micro) concernés par le plan
    return '<div class="section-title">Processus (micro) concernés par ce plan</div>' +
      '<div class="legend-inline">Présélection : processus retenus du scénario (décision DG, vue « par processus »), sinon note ≥ 9 pour ce scénario. Cochez / décochez librement.</div>' +
      ((d.processus_micro || []).map(function (m) {
        var n = LuoCalc.noteAffichee(d, m, p.scenario_id);
        var on = pids.indexOf(m.id) >= 0;
        var dir = LuoCalc.byId(d, 'directions', m.direction_id);
        return '<label class="etape-check"><input type="checkbox" ' + (on ? 'checked' : '') +
          ' onchange="LuoUI.togglePlanProc(\'' + esc(p.id) + '\',\'' + esc(m.id) + '\',this.checked)">' +
          '<span class="grow"><strong>' + esc(m.nom) + '</strong> <span class="chip">' + esc(m.id) + '</span><br>' +
          '<span class="legend-inline">' + esc(dir ? dir.nom : '—') + ' · ' + notePill(n) + (n && n.valeur >= LuoCalc.SEUIL_PRESELECTION ? ' · présélection auto' : '') + '</span></span></label>';
      }).join('') || '<div class="empty">Aucun processus micro.</div>');
  }
  if (step >= 1 && step <= 4) { // étapes par processus : activités / procédures / actions / blocs
    if (!pids.length) return '<div class="empty">Aucun processus sélectionné — revenez à l\'étape 1 « Processus concernés ».</div>';
    return pids.map(function (pid) {
      var m = LuoCalc.byId(d, 'processus_micro', pid);
      var part = planPart(d, p, pid);
      return '<div class="card" style="margin-bottom:14px"><div class="section-title">' + esc(m ? m.nom : pid) + ' <span class="chip">' + esc(pid) + '</span></div>' +
        stepBody(p, pid, part, m, s, step) + '</div>';
    }).join('');
  }
  if (step === 5) { // communication : commune à tous les processus du plan
    var com = p.communication || { interne: {}, externe: {} };
    return '<div class="section-title">Communication interne et externe (commune au plan)</div>' +
      ['interne', 'externe'].map(function (volet) {
        var v = com[volet] || {};
        return '<div class="card" style="margin-bottom:12px"><strong>Volet ' + volet + '</strong>' +
          '<dl class="kv" style="margin-top:8px">' +
          '<dt>Reste opérationnel</dt><dd>' + (v.reste_operationnel || []).map(esc).join('<br>') + '</dd>' +
          '<dt>Plus opérationnel</dt><dd>' + (v.plus_operationnel || []).map(esc).join('<br>') + '</dd>' +
          '<dt>Modalités de sollicitation</dt><dd>' + esc(v.modalites_sollicitation || '—') + '</dd>' +
          '<dt>Référent</dt><dd>' + esc(v.referent ? v.referent.nom : '—') + '</dd></dl>' +
          '<div class="form-grid"><label class="field full">Reste opérationnel (un par ligne)<textarea id="com-' + volet + '-ok">' + (v.reste_operationnel || []).join('\n') + '</textarea></label>' +
          '<label class="field full">Plus opérationnel (un par ligne)<textarea id="com-' + volet + '-ko">' + (v.plus_operationnel || []).join('\n') + '</textarea></label>' +
          '<label class="field full">Modalités de sollicitation<input type="text" id="com-' + volet + '-mod" value="' + esc(v.modalites_sollicitation || '') + '"></label>' +
          '<label class="field">Référent communication<input type="text" id="com-' + volet + '-ref" value="' + esc(v.referent ? v.referent.nom : '') + '"></label></div>' +
          '<div class="toolbar"><button class="btn primary" onclick="LuoUI.saveCom(\'' + esc(p.id) + '\',\'' + volet + '\')">Enregistrer le volet ' + volet + '</button></div></div>';
      }).join('');
  }
  // step 6 : revue DG — toujours la dernière étape, commune au plan
  var rd = p.revue_dg || {};
  return '<div class="section-title">Revue DG — dernière étape du plan (commune aux processus)</div>' +
    '<div class="form-grid"><label class="field">Date de revue<input type="date" id="dg-date" value="' + esc(rd.date || '') + '"></label>' +
    '<label class="field">Validateur<input type="text" id="dg-val" value="' + esc(rd.validateur || '') + '"></label>' +
    '<label class="field full">Commentaire<input type="text" id="dg-com" value="' + esc(rd.commentaire || '') + '"></label></div>' +
    '<label class="etape-check"><input type="checkbox" id="dg-ok" ' + (rd.valide ? 'checked' : '') + '> <strong>Plan validé en revue DG</strong></label>' +
    '<div class="toolbar mt"><button class="btn primary" onclick="LuoUI.saveRevueDg(\'' + esc(p.id) + '\')">Enregistrer la revue DG</button></div>' +
    '<div class="section-title" style="margin-top:16px">Statut du plan</div>' +
    '<select onchange="LuoUI.setPlanStatut(\'' + esc(p.id) + '\',this.value)">' +
    ['brouillon', 'en_revue', 'valide', 'obsolete'].map(function (st) {
      return '<option ' + (p.statut === st ? 'selected' : '') + '>' + st + '</option>';
    }).join('') + '</select>' +
    '<div style="margin-top:12px">' + avBar(LuoCalc.avancementPlan(d, p)) + '</div>';
}

/* contenu d'une étape par processus (étapes 2 à 5 du wizard) */
function stepBody(p, pid, part, m, s, step) {
  var d = state.data;
  var sfx = '-' + pid;
  if (step === 1) { // activités en 4 modes
    var modes = ['maintenue', 'degradee', 'arrete', 'nouvelle'];
    return '<div class="section-title">Activités en crise</div>' +
      (part.activites || []).map(function (a, i) {
        return '<div class="list-row"><span class="badge mode-' + esc(a.mode) + '">' + esc(a.mode) + '</span> <span class="grow"><strong>' + esc(a.nom) + '</strong>' +
          (a.duree_arret_min_jours ? '<br><span class="legend-inline">arrêt min ' + a.duree_arret_min_jours + ' j</span>' : '') + '</span>' +
          '<button class="btn small danger" onclick="LuoUI.delPlanItem(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'activites\',' + i + ')">Suppr.</button></div>';
      }).join('') +
      '<div class="form-grid mt"><label class="field full">Nom de l\'activité<input type="text" id="act-nom' + sfx + '"></label>' +
      '<label class="field">Mode<select id="act-mode' + sfx + '" onchange="LuoUI.actModeChange(this.value,\'' + sfx + '\')">' + modes.map(function (md) { return '<option>' + md + '</option>'; }).join('') + '</select></label>' +
      '<label class="field" id="act-duree-wrap' + sfx + '" style="display:none">Durée d\'arrêt min (jours)<input type="number" id="act-duree' + sfx + '" min="0"></label></div>' +
      '<div class="toolbar mt"><button class="btn primary" onclick="LuoUI.addActivite(\'' + esc(p.id) + '\',\'' + esc(pid) + '\')">Ajouter l\'activité</button></div>';
  }
  if (step === 2) { // procédures mobilisées (clic sur le nom = éditer en slide-over)
    var lib = (m && m.bibliotheque_procedures) || [];
    var mob = part.procedures_mobilisees || [];
    return '<div class="section-title">Procédures mobilisées dans ce plan</div>' +
      '<div class="legend-inline">Bibliothèque du processus — toujours applicables ; clic sur le nom = éditer (slide-over). Une procédure peut être utile dans plusieurs scénarios (tags).</div>' +
      (lib.length ? lib.map(function (pr) {
        var scs = (pr.scenarios_concernees || []).length
          ? ' ' + pr.scenarios_concernees.map(function (sid) { var x = LuoCalc.byId(d, 'scenarios', sid); return '<span class="chip" style="background:#fef3c7;color:#92400e">#' + esc(x ? (x.tag || x.id) : sid) + '</span>'; }).join(' ')
          : ' <span class="legend-inline">tous scénarios</span>';
        return '<label class="etape-check"><input type="checkbox" ' + (mob.indexOf(pr.id) >= 0 ? 'checked' : '') +
          ' onchange="LuoUI.toggleProcMobilisee(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'' + esc(pr.id) + '\',this.checked)">' +
          '<span class="grow"><strong><a href="#" title="Éditer la procédure (slide-over)" onclick="LuoUI.openProcEditForm(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'' + esc(pr.id) + '\');return false" style="color:var(--accent)">' + esc(pr.nom) + '</a></strong> <span class="chip">' + esc(pr.id) + '</span> <span class="chip">' + esc(pr.statut || '') + '</span><br>' +
          '<span class="legend-inline">' + esc(pr.reference_document || '') + scs + '</span></span></label>';
      }).join('') : '<div class="empty">Aucune procédure dans la bibliothèque du processus.</div>') +
      '<div class="toolbar mt"><button class="btn primary" onclick="LuoUI.openProcForm(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'a_creer\')">+ Nouvelle procédure</button> ' +
      '<button class="btn" onclick="LuoUI.openProcForm(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'existante\')">+ Procédure existante</button></div>' +
      '<div class="legend-inline">Chaque bouton ouvre un panneau coulissant (slide-over) ; la procédure enregistrée est mobilisée d\'office dans ce plan.</div>';
  }
  if (step === 3) { // actions récurrentes mobilisées (clic sur le nom = éditer)
    var libA = (m && m.actions_recurrentes) || [];
    var mobA = part.actions_mobilisees || [];
    return '<div class="section-title">Actions récurrentes mobilisées dans ce plan</div>' +
      '<div class="legend-inline">Toujours applicables ; clic sur le nom = éditer (slide-over).</div>' +
      (libA.length ? libA.map(function (a) {
        var scs = (a.scenarios_concernees || []).length
          ? ' ' + a.scenarios_concernees.map(function (sid) { var x = LuoCalc.byId(d, 'scenarios', sid); return '<span class="chip" style="background:#fef3c7;color:#92400e">#' + esc(x ? (x.tag || x.id) : sid) + '</span>'; }).join(' ')
          : ' <span class="legend-inline">tous scénarios</span>';
        return '<label class="etape-check"><input type="checkbox" ' + (mobA.indexOf(a.id) >= 0 ? 'checked' : '') +
          ' onchange="LuoUI.toggleActionMobilisee(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'' + esc(a.id) + '\',this.checked)">' +
          '<span class="grow"><strong><a href="#" title="Éditer l\'action (slide-over)" onclick="LuoUI.openActEditForm(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'' + esc(a.id) + '\');return false" style="color:var(--accent)">' + esc(a.nom) + '</a></strong> <span class="chip">' + esc(a.id) + '</span><br>' +
          '<span class="legend-inline">fréquence : ' + esc(a.frequence) + ' · livrable : ' + esc(a.livrable || '—') + ' · prochaine échéance : ' + fmtDate(a.prochaine_echeance) + scs + '</span></span></label>';
      }).join('') : '<div class="empty">Aucune action récurrente dans la bibliothèque du processus.</div>') +
      '<div class="toolbar mt"><button class="btn primary" onclick="LuoUI.openActForm(\'' + esc(p.id) + '\',\'' + esc(pid) + '\')">+ Action récurrente</button></div>' +
      '<div class="legend-inline">Le bouton ouvre un panneau coulissant (slide-over) ; l\'action enregistrée est mobilisée d\'office dans ce plan.</div>';
  }
  // step 4 : blocs complémentaires suggérés selon le type du scénario
  var sug = LuoCalc.blocsSuggeres(s ? s.type : 'autre');
  var blocs = part.blocs_complementaires || [];
  var html = '<div class="section-title">Blocs complémentaires à vérifier — type de scénario : ' + esc(s ? s.type : '—') + '</div>' +
    '<div class="legend-inline">Spécifiques à ce couple (processus × scénario) : fichiers exportés, mots de passe, PC hors domaine… Exemple : un incendie sur un site ne requiert pas de PC hors domaine. Cochez « retenu » / « non retenu », puis remplissez les champs du bloc retenu.</div>';
  sug.forEach(function (t) {
    if (blocs.some(function (b) { return b.type === t; })) return;
    html += '<label class="etape-check"><input type="checkbox" onchange="LuoUI.toggleBloc(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'' + t + '\',this.checked)">' +
      '<span class="grow"><strong>' + esc(LuoCalc.BLOC_LIB[t]) + '</strong> <span class="legend-inline">suggéré par le type de scénario — non traité</span></span></label>';
  });
  blocs.forEach(function (b) {
    html += '<div class="card" style="margin:8px 0"><label class="etape-check"><input type="checkbox" ' + (b.actif ? 'checked' : '') +
      ' onchange="LuoUI.setBlocActif(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'' + esc(b.id) + '\',this.checked)">' +
      '<strong>' + esc(b.titre || LuoCalc.BLOC_LIB[b.type] || b.type) + '</strong> <span class="chip">' + (b.actif ? 'retenu' : 'non retenu') + '</span> ' +
      (b.type === 'autre' ? '<input type="text" value="' + esc(b.titre || '') + '" placeholder="Titre du bloc" onchange="LuoUI.setBlocTitre(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'' + esc(b.id) + '\',this.value)">' : '') +
      '<button class="btn small danger" onclick="LuoUI.delBloc(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'' + esc(b.id) + '\')">Suppr.</button></label>' +
      (b.actif ? '<div style="margin-top:8px">' +
        (b.champs || []).map(function (c, i) {
          return '<div class="list-row"><input type="text" style="width:240px" value="' + esc(c.cle) + '" onchange="LuoUI.setChampBloc(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'' + esc(b.id) + '\',' + i + ',\'cle\',this.value)">' +
            '<input type="text" class="grow" value="' + esc(c.valeur || '') + '" onchange="LuoUI.setChampBloc(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'' + esc(b.id) + '\',' + i + ',\'valeur\',this.value)">' +
            '<button class="btn small danger" onclick="LuoUI.delChampBloc(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'' + esc(b.id) + '\',' + i + ')">✕</button></div>';
        }).join('') +
        '<div class="form-grid mt"><label class="field">Clé<input type="text" id="bc-cle-' + esc(b.id) + '"></label>' +
        '<label class="field">Valeur<input type="text" id="bc-val-' + esc(b.id) + '"></label></div>' +
        '<div class="toolbar"><button class="btn primary" onclick="LuoUI.addChampBloc(\'' + esc(p.id) + '\',\'' + esc(pid) + '\',\'' + esc(b.id) + '\')">+ Ajouter un champ</button></div></div>'
        : '<div class="legend-inline" style="margin-top:6px">Bloc vérifié et non retenu pour ce plan.</div>') +
      '</div>';
  });
  html += '<div class="toolbar mt"><button class="btn" onclick="LuoUI.addBlocAutre(\'' + esc(p.id) + '\',\'' + esc(pid) + '\')">+ Bloc personnalisé</button></div>';
  return html;
}

/* ================= 11. Actions =========================================== */

function renderActions() {
  var d = state.data, main = document.getElementById('main');
  var html = pageHead('Actions et relances', 'Suivi par le RSSI en version locale (notifications locales).',
    '<button class="btn primary" onclick="LuoUI.addAction()">+ Action</button>');
  var acts = d.actions || [];
  if (!acts.length) html += '<div class="card"><div class="empty">Aucune action.</div></div>';
  else {
    html += '<div class="card"><table class="data"><thead><tr><th>Descriptif</th><th>Type</th><th>Processus</th><th>Acteur</th><th>Date cible</th><th>Statut</th><th></th></tr></thead><tbody>';
    acts.forEach(function (a) {
      var enRetard = a.statut !== 'fait' && a.statut !== 'annule' && a.date_cible && a.date_cible < today();
      var m = a.processus_id ? LuoCalc.byId(d, 'processus_micro', a.processus_id) : null;
      html += '<tr' + (enRetard ? ' style="background:#fef2f2"' : '') + '><td>' + esc(a.descriptif) + '</td><td>' + esc(a.type || '—') + '</td><td>' + esc(m ? m.nom : '—') + '</td><td>' + esc(a.acteur || '—') + '</td><td>' + fmtDate(a.date_cible) + (enRetard ? ' <span class="badge p1">en retard</span>' : '') + '</td>' +
        '<td><select onchange="LuoUI.setActionStatut(\'' + esc(a.id) + '\',this.value)">' +
        ['a_faire', 'en_cours', 'fait', 'annule'].map(function (st) { return '<option ' + (a.statut === st ? 'selected' : '') + '>' + st + '</option>'; }).join('') +
        '</select></td><td><button class="btn small danger" onclick="LuoUI.del(\'actions\',\'' + esc(a.id) + '\')">Suppr.</button></td></tr>';
    });
    html += '</tbody></table></div>';
  }
  main.innerHTML = html;
}

/* ================= 12. Données : import/export JSON, exemple ============= */

function renderDonnees() {
  var d = state.data, main = document.getElementById('main');
  var stats = Object.keys(d).map(function (k) {
    return Array.isArray(d[k]) ? '<tr><td>' + esc(k) + '</td><td>' + d[k].length + '</td></tr>' : '';
  }).join('');
  var html = pageHead('Données', 'Document JSON conforme au schéma v0.2 — source de vérité unique, stocké en local (IndexedDB).',
    '<button class="btn primary" onclick="LuoUI.exportJSON()">Export JSON</button>' +
    '<button class="btn" onclick="document.getElementById(\'json-in\').click()">Import JSON</button>' +
    '<input type="file" id="json-in" accept=".json,application/json" style="display:none" onchange="LuoUI.importJSON(this)">' +
    '<button class="btn" onclick="LuoUI.loadExemple()">Charger l\'exemple</button>' +
    '<button class="btn danger" onclick="LuoUI.reset()">Réinitialiser</button>');
  html += '<div class="card"><div class="section-title">Contenu courant (schéma ' + esc(d.version_schema || '?') + ')</div>' +
    '<table class="data"><tbody>' + stats + '</tbody></table>' +
    '<p class="legend-inline mt">Organisation : ' + esc(d.organisation ? d.organisation.nom : '—') + ' · référence PCA : ' + esc(d.organisation ? d.organisation.reference_pca : '—') + '</p>' +
    '<p class="legend-inline">Contrat : <code>schema/luo.schema.json</code> (JSON Schema 2020-12, v0.2). L\'export produit un document conforme, réimportable tel quel.</p></div>';
  main.innerHTML = html;
}

/* ================= 13. Livrable deck 16:9 (gabarit exécutif) ============= */

function buildDeck() {
  var d = state.data;
  var sc = LuoCalc.byId(d, 'scenarios', state.scenarioId);
  var eff = selectionEffective();
  var slides = '';
  // slide de synthèse
  var micros = d.processus_micro || [];
  var nbSel = micros.filter(function (m) { return eff[m.id]; }).length;
  var plans = d.plans_continuite || [];
  var avTotal = plans.length ? Math.round(plans.reduce(function (s, p) { return s + LuoCalc.avancementPlan(d, p); }, 0) / plans.length) : 0;
  slides += '<div class="slide"><h2>Luo — Synthèse PCA</h2><h3>' + esc(d.organisation.nom) + (sc ? ' — scénario : ' + esc(sc.nom) : '') + '</h3><div class="slide-body">' +
    '<table class="data"><tbody>' +
    '<tr><td>Processus sélectionnés « à traiter »</td><td><strong>' + nbSel + ' / ' + micros.length + '</strong></td></tr>' +
    '<tr><td>Plans de continuité</td><td>' + plans.length + '</td></tr>' +
    '<tr><td>Avancement global</td><td><strong>' + avTotal + ' %</strong></td></tr>' +
    '<tr><td>Applications actives</td><td>' + (d.applications || []).filter(function (a) { return a.actif !== false; }).length + '</td></tr>' +
    '</tbody></table></div></div>';
  // 1 slide par processus sélectionné (gabarit exécutif)
  micros.filter(function (m) { return eff[m.id]; }).forEach(function (m) {
    var n = sc ? LuoCalc.noteAffichee(d, m, sc.id) : null;
    var plan = plans.filter(function (p) { return (p.processus_ids || []).indexOf(m.id) >= 0 && (!sc || p.scenario_id === sc.id); })[0];
    var part = plan ? ((plan.par_processus || {})[m.id] || {}) : null;
    var acts = part ? (part.activites || []) : [];
    var dir = LuoCalc.byId(d, 'directions', m.direction_id);
    slides += '<div class="slide"><h2>' + esc(m.nom) + '</h2><h3>' + esc(dir ? dir.nom : '') + ' · priorité de service : ' + esc(m.priorite_service) + ' · note : ' + (n ? n.valeur + '/16' : '—') + (plan ? ' · avancement ' + LuoCalc.avancementPlan(d, plan) + ' %' : '') + (part && (part.blocs_complementaires || []).some(function (b) { return b.actif; }) ? ' · blocs : ' + esc((part.blocs_complementaires || []).filter(function (b) { return b.actif; }).map(function (b) { return b.titre || LuoCalc.BLOC_LIB[b.type] || b.type; }).join(', ')) : '') + '</h3><div class="slide-body"><table class="data"><thead><tr><th>Activité</th><th>Mode</th><th>Modalités</th></tr></thead><tbody>' +
      (acts.length ? acts.map(function (a) { return '<tr><td>' + esc(a.nom) + '</td><td><span class="badge mode-' + esc(a.mode) + '">' + esc(a.mode) + '</span></td><td>' + (a.duree_arret_min_jours ? 'arrêt min ' + a.duree_arret_min_jours + ' j' : '') + '</td></tr>'; }).join('') : '<tr><td colspan="3">Aucune activité définie (plan non construit).</td></tr>') +
      '</tbody></table></div></div>';
  });
  return slides;
}

function printDeck() {
  if (!state.scenarioId) { toast('Sélectionnez d\'abord un scénario (onglet Sélection ou Scénarios).'); return; }
  document.getElementById('print-root').innerHTML = buildDeck();
  window.print();
}

/* ================= 14. Actions utilisateur (LuoUI) ====================== */

// selection effective avec exclusions manuelles des présélectionnés
function selectionEffective() {
  var eff = {};
  LuoCalc.selectionPreselectionnee(state.data, state.scenarioId).forEach(function (id) {
    if (!state.exclusions[id]) eff[id] = true;
  });
  Object.keys(state.forces).forEach(function (id) { if (state.forces[id]) eff[id] = true; });
  return eff;
}
state.exclusions = {};

function field(id) { var el = document.getElementById(id); return el ? el.value : ''; }
function fieldChecked(id) { var el = document.getElementById(id); return el ? el.checked : false; }

var LuoUI = {
  go: function (tab) { state.tab = tab; if (tab !== 'plans') state.planId = null; if (tab !== 'scenarios') state.scenarioVueId = null; state.wizardStep = 0; render(); },
  setScenario: function (id) { state.scenarioId = id || null; render(); },
  setQuery: function (q) { state.appQuery = q; renderApplications(); },

  toggleCell: function (dep, urg) {
    var d = state.data, sc = LuoCalc.byId(d, 'scenarios', state.scenarioId);
    if (!sc) return;
    var eff = selectionEffective();
    var items = (d.processus_micro || []).filter(function (m) {
      var n = LuoCalc.noteAffichee(d, m, sc.id);
      return n && n.dep === dep && LuoCalc.urgenceDe(m.priorite_service) === urg;
    });
    if (!items.length) return;
    var allSel = items.every(function (m) { return eff[m.id]; });
    items.forEach(function (m) {
      var n = LuoCalc.noteAffichee(d, m, sc.id);
      if (allSel) {
        delete state.selection[m.id]; delete state.forces[m.id];
        if (n.valeur >= LuoCalc.SEUIL_PRESELECTION) state.exclusions[m.id] = true;
      } else {
        delete state.exclusions[m.id];
        state.selection[m.id] = true;
        if (n.valeur < LuoCalc.SEUIL_PRESELECTION) state.forces[m.id] = true;
      }
    });
    render();
  },
  toggleProc: function (id) {
    var d = state.data, sc = LuoCalc.byId(d, 'scenarios', state.scenarioId);
    var m = LuoCalc.byId(d, 'processus_micro', id);
    if (!m) return;
    var eff = selectionEffective();
    var n = sc ? LuoCalc.noteAffichee(d, m, sc.id) : null;
    if (eff[id]) {
      delete state.selection[id]; delete state.forces[id];
      if (n && n.valeur >= LuoCalc.SEUIL_PRESELECTION) state.exclusions[id] = true;
    } else {
      delete state.exclusions[id];
      state.selection[id] = true;
      if (n && n.valeur < LuoCalc.SEUIL_PRESELECTION) state.forces[id] = true;
    }
    render();
  },

  del: function (coll, id) {
    if (!confirm('Supprimer ' + id + ' de ' + coll + ' ?')) return;
    var keyF = KEYFIELD[coll] || 'id';
    state.data[coll] = (state.data[coll] || []).filter(function (x) { return x[keyF] !== id; });
    save();
    if (state.editId && state.editId.id === id) closeModal(); else render();
    toast('Supprimé : ' + id);
  },

  /* ---- ajouts simples (modales) ---- */
  addEntite: function () {
    modal('<h3>Nouvelle entité</h3><div class="form-grid">' +
      '<label class="field">code (identifiant)<input type="text" id="f-id" value="' + uid('ent') + '" placeholder="AGGLO"></label>' +
      '<label class="field">Nom<input type="text" id="f-nom"></label></div>' +
      '<div class="modal-actions"><button class="btn" onclick="closeModal()">Annuler</button>' +
      '<button class="btn primary" onclick="LuoUI.saveSimple(\'entites\',{code:LuoUI.f(\'f-id\'),nom:LuoUI.f(\'f-nom\'),active:true})">Créer</button></div>');
  },

  addSite: function () {
    modal('<h3>Nouveau site (localisation géographique)</h3><div class="form-grid">' +
      '<label class="field">id<input type="text" id="f-id" value="' + uid('site') + '"></label>' +
      '<label class="field">Nom<input type="text" id="f-nom" placeholder="DC Paris"></label>' +
      '<label class="field">Localisation (ville, pays)<input type="text" id="f-loc" placeholder="Paris, France"></label>' +
      '<label class="field">Tag (libre)<input type="text" id="f-tag" placeholder="DC, usine, local technique…"></label></div>' +
      '<div class="modal-actions"><button class="btn" onclick="closeModal()">Annuler</button>' +
      '<button class="btn primary" onclick="LuoUI.saveSimple(\'sites\',{id:LuoUI.f(\'f-id\'),nom:LuoUI.f(\'f-nom\'),localisation:LuoUI.f(\'f-loc\'),tag:LuoUI.f(\'f-tag\')})">Créer</button></div>');
  },

  addSI: function () {
    var opts = (state.data.sites || []).map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.nom) + '</option>'; }).join('');
    modal('<h3>Nouveau système d\'information</h3><div class="form-grid">' +
      '<label class="field">id (proposé)<input type="text" id="f-id" value="' + uid('si') + '"></label>' +
      '<label class="field">Nom<input type="text" id="f-nom" placeholder="Centre de supervision urbain"></label>' +
      '<label class="field">Description<input type="text" id="f-desc" placeholder="SI de vidéosurveillance urbaine, bâtiments…"></label>' +
      '<label class="field">Hébergement (sites)<select id="f-sites" multiple size="4">' + opts + '</select></label></div>' +
      '<div class="modal-actions"><button class="btn" onclick="closeModal()">Annuler</button>' +
      '<button class="btn primary" onclick="LuoUI.saveSI()">Créer</button></div>');
  },
  saveSI: function () {
    var sel = document.getElementById('f-sites');
    var sites = sel && sel.selectedOptions ? Array.prototype.map.call(sel.selectedOptions, function (o) { return o.value; }) : [];
    LuoUI.saveSimple('systemes_information', { id: field('f-id'), nom: field('f-nom'), description: field('f-desc') || undefined, hebergement: sites });
  },
  addDirection: function () {
    var opts = (state.data.entites || []).map(function (e) { return '<option value="' + esc(e.code) + '">' + esc(e.nom) + '</option>'; }).join('');
    modal('<h3>Nouvelle direction</h3><div class="form-grid">' +
      '<label class="field">id<input type="text" id="f-id" value="' + uid('dir') + '"></label>' +
      '<label class="field">Nom<input type="text" id="f-nom"></label>' +
      '<label class="field">Entité<select id="f-ent">' + opts + '</select></label></div>' +
      '<div class="modal-actions"><button class="btn" onclick="closeModal()">Annuler</button>' +
      '<button class="btn primary" onclick="LuoUI.saveSimple(\'directions\',{id:LuoUI.f(\'f-id\'),nom:LuoUI.f(\'f-nom\'),entite_id:LuoUI.f(\'f-ent\')})">Créer</button></div>');
  },
  addMacro: function () {
    var dopts = (state.data.directions || []).map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.nom) + '</option>'; }).join('');
    modal('<h3>Nouveau processus macro</h3><div class="form-grid">' +
      '<label class="field">id<input type="text" id="f-id" value="' + uid('mac') + '"></label>' +
      '<label class="field">Nom<input type="text" id="f-nom"></label>' +
      '<label class="field">Typologie ISO 9001<select id="f-typ"><option>pilotage</option><option>realisation</option><option>support</option><option>autre</option></select></label>' +
      '<label class="field">Sensibilité (1-4)<input type="number" id="f-sens" min="1" max="4" value="2"></label>' +
      '<label class="field">Direction opérante (support/pilotage transverse)<select id="f-dop"><option value="">(aucune)</option>' + dopts + '</select></label></div>' +
      '<div class="modal-actions"><button class="btn" onclick="closeModal()">Annuler</button>' +
      '<button class="btn primary" onclick="LuoUI.saveMacro()">Créer</button></div>');
  },
  saveMacro: function () {
    var obj = { id: field('f-id'), nom: field('f-nom'), typologie: field('f-typ'), niveau_sensibilite: parseInt(field('f-sens'), 10) || 2 };
    if (field('f-dop')) obj.direction_operante_id = field('f-dop');
    LuoUI.saveSimple('processus_macro', obj);
  },
  saveSimple: function (coll, obj) {
    var keyF = KEYFIELD[coll] || 'id';
    if (!obj[keyF] || !obj.nom) { toast(keyF + ' et nom requis'); return; }
    if (LuoCalc.byId(state.data, coll, obj[keyF])) { toast('Ce ' + keyF + ' existe déjà'); return; }
    state.data[coll] = state.data[coll] || [];
    state.data[coll].push(obj);
    save(); closeModal(); render(); toast('Créé : ' + obj.id);
  }
};

LuoUI.scenarioVue = function (id) { state.scenarioVueId = id || null; if (id) state.tab = 'scenarios'; render(); };
LuoUI.toggleScenarioProc = function (sceId, microId, on) {
  var d = state.data;
  var s = LuoCalc.byId(d, 'scenarios', sceId); if (!s) return;
  var retenus = s.processus_retenus || [];
  if (!retenus.length) retenus = LuoCalc.selectionPreselectionnee(d, sceId).slice(); // fige la présélection auto au 1er choix
  var i = retenus.indexOf(microId);
  if (on && i < 0) retenus.push(microId);
  if (!on && i >= 0) retenus.splice(i, 1);
  s.processus_retenus = retenus;
  save(); render();
};

/* ---- processus micro : création / édition (qualification) ---- */
function microForm(m) {
  var d = state.data;
  m = m || {};
  var macs = (d.processus_macro || []).map(function (x) { return '<option value="' + esc(x.id) + '"' + (m.macro_id === x.id ? ' selected' : '') + '>' + esc(x.nom) + '</option>'; }).join('');
  var dirs = (d.directions || []).map(function (x) { return '<option value="' + esc(x.id) + '"' + (m.direction_id === x.id ? ' selected' : '') + '>' + esc(x.nom) + '</option>'; }).join('');
  var prios = ['imperatif', '3_jours', '1_semaine', '1_mois', '1_trimestre'].map(function (p) { return '<option' + (m.priorite_service === p ? ' selected' : '') + '>' + p + '</option>'; }).join('');
  var typs = ['pilotage', 'realisation', 'support', 'autre'].map(function (t) { return '<option' + (m.typologie === t ? ' selected' : '') + '>' + t + '</option>'; }).join('');
  var ap = (d.processus_micro || []).filter(function (x) { return x.id !== m.id; }).map(function (x) {
    var sel = (m["s'appuie_sur"] || []).indexOf(x.id) >= 0 ? ' selected' : '';
    return '<option value="' + esc(x.id) + '"' + sel + '>' + esc(x.nom) + '</option>';
  }).join('');
  return '<div class="form-grid">' +
    '<label class="field">id<input type="text" id="f-id" value="' + esc(m.id || uid('mic')) + '"' + (m.id ? ' readonly' : '') + '></label>' +
    '<label class="field">Nom<input type="text" id="f-nom" value="' + esc(m.nom || '') + '"></label>' +
    '<label class="field">Processus macro<select id="f-macro"><option value="">(aucun)</option>' + macs + '</select></label>' +
    '<label class="field">Direction<select id="f-dir">' + dirs + '</select></label>' +
    '<label class="field">Priorité de service<select id="f-prio">' + prios + '</select></label>' +
    '<label class="field">Typologie ISO 9001<select id="f-typ"><option value="">(héritée du macro)</option>' + typs + '</select></label>' +
    '<label class="field full">S\'appuie sur (processus d\'autres directions, ex. DRH)<select id="f-ap" multiple size="4">' + ap + '</select></label></div>';
}

LuoUI.addMicro = function () {
  state.editId = { coll: 'processus_micro', id: null };
  var macZ = state.cartoMacroId ? LuoCalc.byId(state.data, 'processus_macro', state.cartoMacroId) : null; // v0.9.2 : en zoom, le macro est pre-selectionne
  modal('<h3>Nouveau processus micro' + (macZ ? ' — sous-processus de « ' + esc(macZ.nom) + ' »' : '') + '</h3>' + microForm(macZ ? { macro_id: macZ.id } : null) +
    '<div class="modal-actions"><button class="btn" onclick="closeModal()">Annuler</button>' +
    '<button class="btn primary" onclick="LuoUI.saveMicro()">Créer</button></div>');
  render();
};
LuoUI.addProcessus = function () { if (state.cartoMacroId) LuoUI.addMicro(); else LuoUI.addMacro(); }; // v0.9.2 : un seul « + Processus » (macro en vue principale, sous-processus en zoom)
LuoUI.editMicro = function (id) {
  var m = LuoCalc.byId(state.data, 'processus_micro', id);
  if (!m) return;
  state.editId = { coll: 'processus_micro', id: id };
  var d = state.data;
  // dépendances applications avec niveaux 1-4 cliquables
  var deps = (m.dependances_applications || []);
  var deja = {}; deps.forEach(function (x) { deja[x.application_id] = true; });
  var appOpts = (d.applications || []).filter(function (a) { return !deja[a.id]; }).map(function (a) {
    return '<option value="' + esc(a.id) + '">' + esc(a.nom_officiel) + ' (' + esc(a.id) + ')</option>';
  }).join('');
  var depRows = (d.applications || []).map(function (a) {
    var cur = deps.filter(function (x) { return x.application_id === a.id; })[0];
    var btns = [1, 2, 3, 4].map(function (n) {
      var on = cur && cur.niveau === n;
      return '<button class="btn small dep-niv' + (on ? ' on n' + n : '') + '" onclick="LuoUI.setDep(\'' + esc(id) + '\',\'' + esc(a.id) + '\',' + n + ')">' + n + '</button>';
    }).join(' ') + ' <button class="btn small danger" title="Retirer la liaison" onclick="LuoUI.setDep(\'' + esc(id) + '\',\'' + esc(a.id) + '\',0)">Suppr.</button>';
    return '<div class="list-row"><span class="grow">' + esc(a.nom_officiel) + '</span><span>' + btns + '</span></div>';
  }).join('');
  // note manuelle (proposition modifiable) pour le scénario courant
  var sc = LuoCalc.byId(d, 'scenarios', state.scenarioId);
  var stockee = sc ? (m.notes_par_scenario || []).filter(function (n) { return n.scenario_id === sc.id; })[0] : null;
  var noteCalc = sc ? LuoCalc.noteCalculee(d, m, sc) : null;
  modal('<h3>Processus micro : ' + esc(m.nom || id) + '</h3>' + microForm(m) +
    '<div class="section-title">Dépendances application par application (niveau 1-4, légende au clic)</div>' +
    '<p class="legend-inline">1 mineur · 2 faible · 3 significatif · 4 critique · Suppr. = retirer la liaison</p>' + depRows +
    '<div class="toolbar mt"><select id="add-app">' + (appOpts || '<option value="">(toutes les applications sont déjà liées)</option>') + '</select>' +
    '<button class="btn small primary" onclick="LuoUI.addDepFromProc(\'' + esc(id) + '\')">Lier l\'application sélectionnée</button></div>' +
    '<div class="section-title">Note du processus' + (sc ? ' — ' + esc(sc.nom) : '') + '</div>' +
    '<p class="legend-inline">Note calculée : ' + (noteCalc === null ? 'non impacté par ce scénario' : noteCalc + '/16 (dépendance ' + LuoCalc.dependanceTic(d, m, sc) + ' × urgence ' + LuoCalc.urgenceDe(m.priorite_service) + ')') +
    (stockee && stockee.modifie_manuellement ? ' · valeur atelier : ' + stockee.valeur + '/16' : '') + '</p>' +
    (sc ? '<div class="form-grid"><label class="field">Valeur affichée (modifiable en atelier)<input type="number" id="f-note" min="1" max="16" value="' + (stockee ? stockee.valeur : (noteCalc || '')) + '"></label>' +
    '<label class="field" style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="f-note-mod"' + (stockee && stockee.modifie_manuellement ? ' checked' : '') + '> modifiée manuellement</label></div>' : '') +
    '<div class="modal-actions"><button class="btn" onclick="closeModal()">Annuler</button>' +
    '<button class="btn primary" onclick="LuoUI.saveMicro(\'' + esc(id) + '\')">Enregistrer</button></div>');
  render(); // surligne le processus édité dans la cartographie
};
LuoUI.setDep = function (micId, appId, niveau) {
  var m = LuoCalc.byId(state.data, 'processus_micro', micId);
  if (!m) return;
  m.dependances_applications = m.dependances_applications || [];
  var cur = m.dependances_applications.filter(function (x) { return x.application_id === appId; })[0];
  if (niveau === 0) {
    m.dependances_applications = m.dependances_applications.filter(function (x) { return x.application_id !== appId; });
  } else if (cur) { cur.niveau = niveau; }
  else { m.dependances_applications.push({ application_id: appId, niveau: niveau, justification: '' }); }
  save();
  LuoUI.editMicro(micId);
};
LuoUI.saveMicro = function (id) {
  var d = state.data;
  var ex = id ? LuoCalc.byId(d, 'processus_micro', id) : null;
  var obj = ex || { id: field('f-id'), dependances_applications: [], notes_par_scenario: [] };
  obj.nom = field('f-nom');
  obj.macro_id = field('f-macro') || undefined;
  obj.direction_id = field('f-dir');
  obj.priorite_service = field('f-prio');
  var typ = field('f-typ'); if (typ) obj.typologie = typ; else delete obj.typologie;
  var sel = document.getElementById('f-ap');
  obj["s'appuie_sur"] = sel ? Array.prototype.map.call(sel.selectedOptions, function (o) { return o.value; }) : [];
  // note manuelle
  var sc = LuoCalc.byId(d, 'scenarios', state.scenarioId);
  var noteVal = field('f-note'), mod = fieldChecked('f-note-mod');
  if (sc && noteVal !== '') {
    obj.notes_par_scenario = obj.notes_par_scenario || [];
    var n = obj.notes_par_scenario.filter(function (x) { return x.scenario_id === sc.id; })[0];
    if (!n) { n = { scenario_id: sc.id }; obj.notes_par_scenario.push(n); }
    n.valeur = parseInt(noteVal, 10);
    n.dependance_tic = LuoCalc.dependanceTic(d, obj, sc) || 1;
    n.date_calcul = today();
    n.modifie_manuellement = mod;
  }
  if (!ex) d.processus_micro.push(obj);
  save(); closeModal(); render(); toast('Processus enregistré : ' + obj.id);
};

/* ---- applications ---- */
LuoUI.importCSV = function (input) {
  var f = input.files[0]; if (!f) return;
  var r = new FileReader();
  r.onload = function () {
    var rows = parseCSV(String(r.result));
    if (!rows.length) { toast('CSV vide'); return; }
    var res = importCSVRows(rows, state.data);
    save(); render();
    toast('Import CSV : ' + res.ajoutes + ' ajoutées, ' + res.maj + ' mises à jour, ' + res.supprimees + ' supprimées (absentes du fichier)');
  };
  r.readAsText(f, 'UTF-8');
  input.value = '';
};
LuoUI.exportCSV = function () {
  var blob = new Blob([exportCSVRows(state.data)], { type: 'text/csv;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'luo-applications-cmdb.csv'; a.click();
  toast('Export CSV (' + CSV_COLONNES.join(';') + ')');
};

/* ---- scénarios ---- */
LuoUI.addScenario = function () { LuoUI.editScenario(null); };
LuoUI.editScenario = function (id) {
  var d = state.data;
  var s = id ? LuoCalc.byId(d, 'scenarios', id) : null;
  state.editId = { coll: 'scenarios', id: s ? s.id : null };
  var siOpts = (d.systemes_information || []).map(function (x) { return '<option value="' + esc(x.id) + '"' + (s && (s.si_impactes || []).indexOf(x.id) >= 0 ? ' selected' : '') + '>' + esc(x.nom) + '</option>'; }).join('');
  var siteOpts = (d.sites || []).map(function (x) { return '<option value="' + esc(x.id) + '"' + (s && (s.sites_impactes || []).indexOf(x.id) >= 0 ? ' selected' : '') + '>' + esc(x.nom) + '</option>'; }).join('');
  var entOpts = (d.entites || []).map(function (x) { return '<option value="' + esc(x.code) + '"' + (s && (s.entites_impactees || []).indexOf(x.code) >= 0 ? ' selected' : '') + '>' + esc(x.nom) + '</option>'; }).join('');
  var appsHtml = '';
  if (s) {
    var ids = appsImpactees(d, s);
    appsHtml = '<div class="section-title">Applications concernées (' + ids.length + ', cliquables)</div>' +
      (ids.length ? ids.map(function (aid) {
        var a = LuoCalc.byId(d, 'applications', aid);
        return a ? '<div class="list-row"><a href="#" onclick="LuoUI.openAppDetail(\'' + esc(aid) + '\');return false" style="color:var(--accent);font-weight:600">' + esc(a.nom_officiel) + '</a></div>' : '';
      }).join('') : '<div class="empty">Aucune application concernée par ce scénario.</div>');
  }
  modal('<h3>' + (s ? 'Modifier le scénario' : 'Nouveau scénario') + '</h3><div class="form-grid">' +
    '<label class="field">id' + (s ? ' (lecture seule)' : ' (proposé)') + '<input type="text" id="f-id" value="' + esc(s ? s.id : uid('sce')) + '"' + (s ? ' readonly' : '') + '></label>' +
    '<label class="field">Nom<input type="text" id="f-nom" value="' + esc(s ? s.nom : '') + '" placeholder="Mise en sécurité du SI de gestion (ransomware)"></label>' +
    '<label class="field">Tag (nom court, ex. isol_si_gestion_ransom)<input type="text" id="f-tag" value="' + esc(s && s.tag || '') + '" placeholder="isol_si_gestion_ransom" pattern="[a-z0-9_]+"></label>' +
    '<label class="field">Type<select id="f-type">' + ['ransomware', 'ddos', 'panne_logicielle', 'coupure_electrique', 'coupure_reseau', 'incendie', 'sinistre_batiment', 'compromission_saas', 'autre'].map(function (t) { return '<option' + (s && s.type === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label>' +
    '<label class="field">Durée min (jours)<input type="number" id="f-min" value="' + (s && s.duree_indisponibilite_estimee ? s.duree_indisponibilite_estimee.min_jours : 3) + '"></label>' +
    '<label class="field">Durée max (jours)<input type="number" id="f-max" value="' + (s && s.duree_indisponibilite_estimee ? s.duree_indisponibilite_estimee.max_jours : 21) + '"></label>' +
    '<label class="field">SI impactés<select id="f-si" multiple size="4">' + siOpts + '</select></label>' +
    '<label class="field">Sites impactés<select id="f-sites" multiple size="4">' + siteOpts + '</select></label>' +
    '<label class="field">Entités impactées<select id="f-ent" multiple size="4">' + entOpts + '</select></label>' +
    '<label class="field full">Postulats (un par ligne)<textarea id="f-post">' + (s ? (s.postulats || []).join('\n') : 'Messagerie interne indisponible\nAccès Internet maintenu') + '</textarea></label></div>' + appsHtml +
    '<div class="modal-actions"><button class="btn" onclick="closeModal()">Annuler</button>' +
    '<button class="btn primary" onclick="LuoUI.saveScenario(' + (s ? '\'' + esc(s.id) + '\'' : 'null') + ')">Enregistrer</button></div>');
  render(); // surligne la carte du scénario édité
};
LuoUI.saveScenario = function (id) {
  function multi(fid) { var s = document.getElementById(fid); return s && s.selectedOptions ? Array.prototype.map.call(s.selectedOptions, function (o) { return o.value; }) : []; }
  var d = state.data;
  var ex = id ? LuoCalc.byId(d, 'scenarios', id) : null;
  var tag = field('f-tag').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_');
  var obj = ex || { id: field('f-id') };
  obj.nom = field('f-nom');
  if (tag) obj.tag = tag; else delete obj.tag;
  obj.type = field('f-type');
  obj.si_impactes = multi('f-si'); obj.sites_impactes = multi('f-sites'); obj.entites_impactees = multi('f-ent');
  obj.duree_indisponibilite_estimee = { min_jours: parseInt(field('f-min'), 10) || 0, max_jours: parseInt(field('f-max'), 10) || 0 };
  obj.postulats = field('f-post').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
  obj.mesures_si_attendues = obj.mesures_si_attendues || [];
  if (!ex) { d.scenarios.push(obj); if (!state.scenarioId) state.scenarioId = obj.id; }
  save(); closeModal(); render(); toast('Scénario enregistré : ' + obj.nom + (tag ? ' #' + tag : ''));
};

/* ---- plans ---- */
/* ---- plans v0.9 : multi-processus (par_processus), communication/revue DG communes ---- */
function createPlan(sceId) {
  var d = state.data;
  var sc = LuoCalc.byId(d, 'scenarios', sceId);
  var pids = (sc && (sc.processus_retenus || []).length) ? sc.processus_retenus.slice() : LuoCalc.selectionPreselectionnee(d, sceId);
  var plan = { id: uid('pca'), scenario_id: sceId, statut: 'brouillon', processus_ids: pids, par_processus: {}, communication: { interne: {}, externe: {} }, revue_dg: { valide: false } };
  pids.forEach(function (pid) { planPart(d, plan, pid); });
  d.plans_continuite.push(plan);
  return plan;
}
LuoUI.addPlan = function () {
  var d = state.data;
  var sOpts = (d.scenarios || []).map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.nom) + '</option>'; }).join('');
  modal('<h3>Nouveau plan de continuité</h3><div class="form-grid">' +
    '<label class="field">Scénario<select id="f-sce">' + sOpts + '</select></label></div>' +
    '<div class="legend-inline">Les processus « à traiter » seront présélectionnés (processus retenus du scénario, sinon note ≥ 9) — ajustable à l\'étape 1 du plan.</div>' +
    '<div class="modal-actions"><button class="btn" onclick="closeModal()">Annuler</button>' +
    '<button class="btn primary" onclick="LuoUI.savePlan()">Créer</button></div>');
};
LuoUI.savePlan = function () {
  var sce = field('f-sce');
  if (!sce) { toast('Scénario requis'); return; }
  var plan = createPlan(sce);
  save(); closeModal();
  state.planId = plan.id; state.wizardStep = 0; state.tab = 'plans'; render();
  toast('Plan créé : ' + plan.id + ' (' + plan.processus_ids.length + ' processus présélectionnés)');
};
LuoUI.addPlanForScenario = function (sceId) {
  var plan = createPlan(sceId);
  save();
  state.planId = plan.id; state.wizardStep = 0; state.tab = 'plans'; render();
  toast('Plan créé : ' + plan.id + ' — allez dans l\'onglet Plans');
};
LuoUI.openPlan = function (id) { state.planId = id; state.wizardStep = 0; state.tab = 'plans'; render(); };
LuoUI.closePlan = function () { state.planId = null; render(); };
LuoUI.wizardGo = function (i) { state.wizardStep = i; render(); };
LuoUI.setPlanStatut = function (planId, statut) {
  var p = LuoCalc.byId(state.data, 'plans_continuite', planId); if (!p) return;
  p.statut = statut; save(); render();
};
LuoUI.togglePlanProc = function (planId, microId, on) { // étape 1 : processus concernés par le plan
  var d = state.data;
  var p = LuoCalc.byId(d, 'plans_continuite', planId); if (!p) return;
  p.processus_ids = p.processus_ids || [];
  var i = p.processus_ids.indexOf(microId);
  if (on && i < 0) { p.processus_ids.push(microId); planPart(d, p, microId); }
  if (!on && i >= 0) p.processus_ids.splice(i, 1);
  save(); render();
};
LuoUI.delPlanItem = function (planId, pid, key, idx) {
  var p = LuoCalc.byId(state.data, 'plans_continuite', planId); if (!p) return;
  var part = (p.par_processus || {})[pid]; if (!part || !part[key]) return;
  part[key].splice(idx, 1); save(); render();
};
LuoUI.addActivite = function (planId, pid) {
  var d = state.data;
  var p = LuoCalc.byId(d, 'plans_continuite', planId); if (!p) return;
  var part = planPart(d, p, pid);
  var nom = field('act-nom-' + pid); if (!nom) { toast('Nom requis'); return; }
  var a = { nom: nom, mode: field('act-mode-' + pid) };
  if (a.mode === 'arrete') { var dd = field('act-duree-' + pid); if (dd) a.duree_arret_min_jours = parseInt(dd, 10); }
  part.activites = part.activites || []; part.activites.push(a); save(); render();
};
LuoUI.actModeChange = function (mode, sfx) {
  var w = document.getElementById('act-duree-wrap' + (sfx || ''));
  if (w) w.style.display = (mode === 'arrete' ? '' : 'none'); // durée d'arrêt seulement si mode = arrêté
};
LuoUI.toggleProcMobilisee = function (planId, pid, procId, on) {
  var d = state.data;
  var p = LuoCalc.byId(d, 'plans_continuite', planId); if (!p) return;
  var part = planPart(d, p, pid);
  part.procedures_mobilisees = part.procedures_mobilisees || [];
  var i = part.procedures_mobilisees.indexOf(procId);
  if (on && i < 0) part.procedures_mobilisees.push(procId);
  if (!on && i >= 0) part.procedures_mobilisees.splice(i, 1);
  save(); render();
};
LuoUI.toggleActionMobilisee = function (planId, pid, actId, on) {
  var d = state.data;
  var p = LuoCalc.byId(d, 'plans_continuite', planId); if (!p) return;
  var part = planPart(d, p, pid);
  part.actions_mobilisees = part.actions_mobilisees || [];
  var i = part.actions_mobilisees.indexOf(actId);
  if (on && i < 0) part.actions_mobilisees.push(actId);
  if (!on && i >= 0) part.actions_mobilisees.splice(i, 1);
  save(); render();
};

/* ---- tags scénarios dans les formulaires slide-over (même système que les apps) ---- */
function tagBoxHtml(which, tags, d) {
  var allTags = (d.scenarios || []).map(function (s) { return s.tag; }).filter(Boolean);
  var dl = '<datalist id="dl-' + which + '">' + allTags.map(function (t) { return '<option value="' + esc(t) + '">'; }).join('') + '</datalist>';
  return '<div id="' + which + '-tags-box" class="tags-cell">' +
    (tags.length ? tags.map(function (t) {
      return '<span class="chip" style="background:#fef3c7;color:#92400e">#' + esc(t) +
        ' <a href="#" title="Retirer ce tag" onclick="LuoUI.tagDel(\'' + which + '\',\'' + esc(t) + '\');return false" style="color:var(--danger);text-decoration:none;font-weight:800">✕</a></span>';
    }).join('') : '<span class="legend-inline">aucun tag = tous les scénarios</span>') +
    '<input type="text" id="' + which + '-tag-in" list="dl-' + which + '" placeholder="+ tag scénario ⏎" style="min-width:220px" onkeydown="if(event.key===\'Enter\'){LuoUI.tagAdd(\'' + which + '\');event.preventDefault();}">' + dl + '</div>';
}
LuoUI.tagAdd = function (which) {
  var t = field(which + '-tag-in');
  var norm = (t || '').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  if (!norm) return;
  var arr = state['pending_' + which] = state['pending_' + which] || [];
  if (arr.indexOf(norm) < 0) arr.push(norm);
  var box = document.getElementById(which + '-tags-box');
  if (box) box.innerHTML = tagBoxHtml(which, arr, state.data);
};
LuoUI.tagDel = function (which, tag) {
  state['pending_' + which] = (state['pending_' + which] || []).filter(function (t) { return t !== tag; });
  var box = document.getElementById(which + '-tags-box');
  if (box) box.innerHTML = tagBoxHtml(which, state['pending_' + which], state.data);
};

/* ---- formulaire slide-over procédure (création / édition) ---- */
function procFormHtml(planId, pid, statut, ex) {
  var d = state.data;
  var tags = ex ? (ex.scenarios_concernees || []).map(function (sid) { var x = LuoCalc.byId(d, 'scenarios', sid); return x && x.tag ? x.tag : null; }).filter(Boolean) : (state.pending_pr || []);
  if (ex) state.pending_pr = tags.slice();
  return '<h3>' + (ex ? 'Modifier la procédure — ' + esc(ex.id) : (statut === 'existante' ? 'Procédure existante' : 'Nouvelle procédure')) +
    ' <button class="btn small" title="Fermer" onclick="closeModal()">✕</button></h3>' +
    '<div class="form-grid">' +
    '<label class="field">Id' + (ex ? ' (lecture seule)' : ' (éditable)') + '<input type="text" id="pr-id" value="' + esc(ex ? ex.id : uid('proc')) + '"' + (ex ? ' readonly' : '') + '></label>' +
    '<label class="field full">Nom de la procédure<input type="text" id="pr-nom" value="' + esc(ex ? ex.nom : '') + '"></label>' +
    '<label class="field full">Référence (classeur rouge…)<input type="text" id="pr-ref" value="' + esc(ex && ex.reference_document || '') + '"></label>' +
    '<label class="field">Responsable MAJ<input type="text" id="pr-maj" value="' + esc(ex && ex.responsable_maj || '') + '"></label>' +
    '<label class="field">Fréquence MAJ<input type="text" id="pr-freq" value="' + esc(ex && ex.frequence_maj || '') + '" placeholder="Mensuelle (le 24)"></label>' +
    '<div style="grid-column:1/-1"><span class="legend-inline">Utile aussi dans les scénarios (vide = tous) — système de tags :</span>' +
    '<div style="margin-top:6px">' + tagBoxHtml('pr', state.pending_pr || [], d) + '</div></div></div>' +
    (ex ? '<div class="toolbar mt"><button class="btn" onclick="LuoUI.openActFromProc(\'' + esc(planId) + '\',\'' + esc(pid) + '\')" title="Prévoir la mise à jour de cette procédure en action récurrente">➜ Créer l\'action récurrente de MAJ</button></div>' : '') +
    '<div class="modal-actions">' +
    (ex ? '<button class="btn danger" onclick="LuoUI.delProcedureLib(\'' + esc(planId) + '\',\'' + esc(pid) + '\',\'' + esc(ex.id) + '\')">Suppr.</button>' : '') +
    '<button class="btn" onclick="closeModal()">Annuler</button>' +
    '<button class="btn primary" onclick="LuoUI.saveProcedureLib(\'' + esc(planId) + '\',\'' + esc(pid) + '\',\'' + statut + '\',' + (ex ? '\'' + esc(ex.id) + '\'' : 'null') + ')">Enregistrer</button></div>';
}
LuoUI.openProcForm = function (planId, pid, statut) { state.pending_pr = []; modal(procFormHtml(planId, pid, statut, null)); };
LuoUI.openProcEditForm = function (planId, pid, procId) { // clic sur le nom d'une procédure mobilisée
  var d = state.data;
  var m = LuoCalc.byId(d, 'processus_micro', pid);
  var ex = m && (m.bibliotheque_procedures || []).filter(function (x) { return x.id === procId; })[0];
  if (!ex) return;
  modal(procFormHtml(planId, pid, ex.statut || 'existante', ex));
};
LuoUI.saveProcedureLib = function (planId, pid, statut, exId) {
  var d = state.data;
  var p = LuoCalc.byId(d, 'plans_continuite', planId); if (!p) return;
  var m = LuoCalc.byId(d, 'processus_micro', pid); if (!m) return;
  var part = planPart(d, p, pid);
  m.bibliotheque_procedures = m.bibliotheque_procedures || [];
  var scIds = [];
  (state.pending_pr || []).forEach(function (t) { var sid = LuoCalc.resolveTag(d, t); if (sid) scIds.push(sid); });
  var ex = exId ? m.bibliotheque_procedures.filter(function (x) { return x.id === exId; })[0] : null;
  var nom = field('pr-nom'); if (!nom) { toast('Nom requis'); return; }
  if (ex) { // édition : mise à jour en place (id inchangé)
    ex.nom = nom; ex.statut = statut;
    ex.reference_document = field('pr-ref') || undefined;
    ex.responsable_maj = field('pr-maj') || undefined;
    ex.frequence_maj = field('pr-freq') || undefined;
    ex.scenarios_concernees = scIds;
  } else {
    var id = (field('pr-id') || '').trim() || uid('proc');
    if (/\s/.test(id)) { toast('L\'id ne doit pas contenir d\'espace'); return; }
    if (m.bibliotheque_procedures.some(function (x) { return x.id === id; })) { toast('Cet id de procédure existe déjà'); return; }
    m.bibliotheque_procedures.push({
      id: id, nom: nom, statut: statut,
      reference_document: field('pr-ref') || undefined,
      responsable_maj: field('pr-maj') || undefined,
      frequence_maj: field('pr-freq') || undefined,
      scenarios_concernees: scIds
    });
    part.procedures_mobilisees = part.procedures_mobilisees || [];
    part.procedures_mobilisees.push(id); // mobilisée d'office dans ce plan
  }
  state.pending_pr = [];
  save(); closeModal(); render();
  toast(ex ? 'Procédure modifiée : ' + ex.id : 'Procédure enregistrée : ' + id + ' (mobilisée dans ce plan)');
};
LuoUI.delProcedureLib = function (planId, pid, procId) {
  var d = state.data;
  var m = LuoCalc.byId(d, 'processus_micro', pid); if (!m) return;
  var ex = (m.bibliotheque_procedures || []).filter(function (x) { return x.id === procId; })[0];
  if (!ex) return;
  var util = 0;
  (d.plans_continuite || []).forEach(function (pl) {
    var part = (pl.par_processus || {})[pid];
    if (part && (part.procedures_mobilisees || []).indexOf(procId) >= 0) util++;
  });
  if (!confirm('Supprimer la procédure « ' + ex.nom + ' » (' + procId + ') de la bibliothèque ? Utilisée dans ' + util + ' plan(s) — elle y sera retirée.')) return;
  m.bibliotheque_procedures = m.bibliotheque_procedures.filter(function (x) { return x.id !== procId; });
  (d.plans_continuite || []).forEach(function (pl) {
    var part = (pl.par_processus || {})[pid];
    if (part && part.procedures_mobilisees) part.procedures_mobilisees = part.procedures_mobilisees.filter(function (x) { return x !== procId; });
  });
  save(); closeModal(); render(); toast('Procédure supprimée : ' + procId);
};

/* ---- formulaire slide-over action récurrente (création / édition) ---- */
function actFormHtml(planId, pid, ex, prefill) {
  var d = state.data;
  var tags = ex ? (ex.scenarios_concernees || []).map(function (sid) { var x = LuoCalc.byId(d, 'scenarios', sid); return x && x.tag ? x.tag : null; }).filter(Boolean) : (state.pending_ar || []);
  if (ex) state.pending_ar = tags.slice();
  prefill = prefill || {};
  return '<h3>' + (ex ? 'Modifier l\'action récurrente — ' + esc(ex.id) : 'Nouvelle action récurrente') + ' <button class="btn small" title="Fermer" onclick="closeModal()">✕</button></h3>' +
    '<div class="form-grid">' +
    '<label class="field">Id' + (ex ? ' (lecture seule)' : ' (éditable)') + '<input type="text" id="ar-id" value="' + esc(ex ? ex.id : uid('ar')) + '"' + (ex ? ' readonly' : '') + '></label>' +
    '<label class="field full">Nom<input type="text" id="ar-nom" value="' + esc(ex ? ex.nom : (prefill.nom || '')) + '"></label>' +
    '<label class="field">Fréquence<input type="text" id="ar-freq" value="' + esc(ex ? ex.frequence : (prefill.frequence || '')) + '" placeholder="Mensuelle (le 24)"></label>' +
    '<label class="field">Responsable<input type="text" id="ar-resp" value="' + esc(ex && ex.responsable || '') + '"></label>' +
    '<label class="field">Livrable<input type="text" id="ar-liv" value="' + esc(ex && ex.livrable || '') + '"></label>' +
    '<label class="field">Prochaine échéance<input type="date" id="ar-ech" value="' + esc(ex && ex.prochaine_echeance || '') + '"></label>' +
    '<div style="grid-column:1/-1"><span class="legend-inline">Utile aussi dans les scénarios (vide = tous) — système de tags :</span>' +
    '<div style="margin-top:6px">' + tagBoxHtml('ar', state.pending_ar || [], d) + '</div></div></div>' +
    '<div class="modal-actions">' +
    (ex ? '<button class="btn danger" onclick="LuoUI.delActionLib(\'' + esc(planId) + '\',\'' + esc(pid) + '\',\'' + esc(ex.id) + '\')">Suppr.</button>' : '') +
    '<button class="btn" onclick="closeModal()">Annuler</button>' +
    '<button class="btn primary" onclick="LuoUI.saveActionRecLib(\'' + esc(planId) + '\',\'' + esc(pid) + '\',' + (ex ? '\'' + esc(ex.id) + '\'' : 'null') + ')">Enregistrer</button></div>';
}
LuoUI.openActForm = function (planId, pid) { state.pending_ar = []; modal(actFormHtml(planId, pid, null)); };
LuoUI.openActEditForm = function (planId, pid, actId) {
  var d = state.data;
  var m = LuoCalc.byId(d, 'processus_micro', pid);
  var ex = m && (m.actions_recurrentes || []).filter(function (x) { return x.id === actId; })[0];
  if (!ex) return;
  modal(actFormHtml(planId, pid, ex));
};
LuoUI.openActFromProc = function (planId, pid) { // depuis une procédure : prévoir sa MAJ en action récurrente
  var pre = { nom: 'MAJ — ' + (field('pr-nom') || ''), frequence: field('pr-freq') || '' };
  state.pending_ar = [];
  modal(actFormHtml(planId, pid, null, pre));
};
LuoUI.saveActionRecLib = function (planId, pid, exId) {
  var d = state.data;
  var p = LuoCalc.byId(d, 'plans_continuite', planId); if (!p) return;
  var m = LuoCalc.byId(d, 'processus_micro', pid); if (!m) return;
  var part = planPart(d, p, pid);
  m.actions_recurrentes = m.actions_recurrentes || [];
  var scIds = [];
  (state.pending_ar || []).forEach(function (t) { var sid = LuoCalc.resolveTag(d, t); if (sid) scIds.push(sid); });
  var ex = exId ? m.actions_recurrentes.filter(function (x) { return x.id === exId; })[0] : null;
  var nom = field('ar-nom'), freq = field('ar-freq');
  if (!nom || !freq) { toast('Nom et fréquence requis'); return; }
  if (ex) {
    ex.nom = nom; ex.frequence = freq;
    ex.responsable = field('ar-resp') || undefined;
    ex.livrable = field('ar-liv') || undefined;
    ex.prochaine_echeance = field('ar-ech') || undefined;
    ex.scenarios_concernees = scIds;
  } else {
    var id = (field('ar-id') || '').trim() || uid('ar');
    if (/\s/.test(id)) { toast('L\'id ne doit pas contenir d\'espace'); return; }
    if (m.actions_recurrentes.some(function (x) { return x.id === id; })) { toast('Cet id existe déjà'); return; }
    m.actions_recurrentes.push({
      id: id, nom: nom, frequence: freq,
      responsable: field('ar-resp') || undefined,
      livrable: field('ar-liv') || undefined,
      prochaine_echeance: field('ar-ech') || undefined,
      scenarios_concernees: scIds
    });
    part.actions_mobilisees = part.actions_mobilisees || [];
    part.actions_mobilisees.push(id);
  }
  state.pending_ar = [];
  save(); closeModal(); render();
  toast(ex ? 'Action modifiée : ' + ex.id : 'Action récurrente enregistrée : ' + id + ' (mobilisée dans ce plan)');
};
LuoUI.delActionLib = function (planId, pid, actId) {
  var d = state.data;
  var m = LuoCalc.byId(d, 'processus_micro', pid); if (!m) return;
  var ex = (m.actions_recurrentes || []).filter(function (x) { return x.id === actId; })[0];
  if (!ex) return;
  var util = 0;
  (d.plans_continuite || []).forEach(function (pl) {
    var part = (pl.par_processus || {})[pid];
    if (part && (part.actions_mobilisees || []).indexOf(actId) >= 0) util++;
  });
  if (!confirm('Supprimer l\'action « ' + ex.nom + ' » (' + actId + ') ? Utilisée dans ' + util + ' plan(s) — elle y sera retirée.')) return;
  m.actions_recurrentes = m.actions_recurrentes.filter(function (x) { return x.id !== actId; });
  (d.plans_continuite || []).forEach(function (pl) {
    var part = (pl.par_processus || {})[pid];
    if (part && part.actions_mobilisees) part.actions_mobilisees = part.actions_mobilisees.filter(function (x) { return x !== actId; });
  });
  save(); closeModal(); render(); toast('Action supprimée : ' + actId);
};

/* ---- blocs complémentaires (par processus) ---- */
LuoUI.toggleBloc = function (planId, pid, type, on) {
  var d = state.data;
  var p = LuoCalc.byId(d, 'plans_continuite', planId); if (!p) return;
  var part = planPart(d, p, pid);
  part.blocs_complementaires = part.blocs_complementaires || [];
  var b = part.blocs_complementaires.filter(function (x) { return x.type === type; })[0];
  if (!b) {
    b = { id: uid('bloc'), type: type, titre: LuoCalc.BLOC_LIB[type] || type, actif: !!on,
      champs: on ? (LuoCalc.BLOC_CHAMPS_DEFAUT[type] || []).map(function (c) { return { cle: c.cle, valeur: c.valeur }; }) : [] };
    part.blocs_complementaires.push(b);
  } else b.actif = !!on;
  save(); render();
};
LuoUI.setBlocActif = function (planId, pid, blocId, on) {
  var p = LuoCalc.byId(state.data, 'plans_continuite', planId); if (!p) return;
  var part = (p.par_processus || {})[pid]; if (!part) return;
  var b = (part.blocs_complementaires || []).filter(function (x) { return x.id === blocId; })[0];
  if (!b) return;
  b.actif = !!on; save(); render();
};
LuoUI.setBlocTitre = function (planId, pid, blocId, titre) {
  var p = LuoCalc.byId(state.data, 'plans_continuite', planId); if (!p) return;
  var part = (p.par_processus || {})[pid]; if (!part) return;
  var b = (part.blocs_complementaires || []).filter(function (x) { return x.id === blocId; })[0];
  if (b) { b.titre = titre; save(); }
};
LuoUI.delBloc = function (planId, pid, blocId) {
  var p = LuoCalc.byId(state.data, 'plans_continuite', planId); if (!p) return;
  var part = (p.par_processus || {})[pid]; if (!part) return;
  part.blocs_complementaires = (part.blocs_complementaires || []).filter(function (x) { return x.id !== blocId; });
  save(); render();
};
LuoUI.addBlocAutre = function (planId, pid) {
  var d = state.data;
  var p = LuoCalc.byId(d, 'plans_continuite', planId); if (!p) return;
  var part = planPart(d, p, pid);
  part.blocs_complementaires = part.blocs_complementaires || [];
  part.blocs_complementaires.push({ id: uid('bloc'), type: 'autre', titre: 'Nouveau bloc', actif: true, champs: [] });
  save(); render();
};
LuoUI.addChampBloc = function (planId, pid, blocId) {
  var p = LuoCalc.byId(state.data, 'plans_continuite', planId); if (!p) return;
  var part = (p.par_processus || {})[pid]; if (!part) return;
  var b = (part.blocs_complementaires || []).filter(function (x) { return x.id === blocId; })[0]; if (!b) return;
  var cle = field('bc-cle-' + blocId), val = field('bc-val-' + blocId);
  if (!cle && !val) { toast('Clé ou valeur requise'); return; }
  b.champs = b.champs || [];
  b.champs.push({ cle: cle || 'Champ', valeur: val });
  save(); render();
};
LuoUI.setChampBloc = function (planId, pid, blocId, i, key, val) {
  var p = LuoCalc.byId(state.data, 'plans_continuite', planId); if (!p) return;
  var part = (p.par_processus || {})[pid]; if (!part) return;
  var b = (part.blocs_complementaires || []).filter(function (x) { return x.id === blocId; })[0];
  if (b && b.champs && b.champs[i]) { b.champs[i][key] = val; save(); }
};
LuoUI.delChampBloc = function (planId, pid, blocId, i) {
  var p = LuoCalc.byId(state.data, 'plans_continuite', planId); if (!p) return;
  var part = (p.par_processus || {})[pid]; if (!part) return;
  var b = (part.blocs_complementaires || []).filter(function (x) { return x.id === blocId; })[0];
  if (b && b.champs) { b.champs.splice(i, 1); save(); render(); }
};

/* ---- communication + revue DG : communes au plan ---- */
LuoUI.saveCom = function (planId, volet) {
  var p = LuoCalc.byId(state.data, 'plans_continuite', planId); if (!p) return;
  p.communication = p.communication || { interne: {}, externe: {} };
  var v = p.communication[volet] = p.communication[volet] || {};
  v.reste_operationnel = field('com-' + volet + '-ok').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
  v.plus_operationnel = field('com-' + volet + '-ko').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
  v.modalites_sollicitation = field('com-' + volet + '-mod');
  var ref = field('com-' + volet + '-ref'); if (ref) v.referent = { nom: ref };
  save(); render(); toast('Volet ' + volet + ' enregistré');
};
LuoUI.saveRevueDg = function (planId) {
  var p = LuoCalc.byId(state.data, 'plans_continuite', planId); if (!p) return;
  p.revue_dg = {
    valide: fieldChecked('dg-ok'),
    date: field('dg-date') || undefined,
    validateur: field('dg-val') || undefined,
    commentaire: field('dg-com') || undefined
  };
  save(); render(); toast('Revue DG enregistrée');
};
/* ---- actions ---- */
LuoUI.addAction = function () {
  var d = state.data;
  var mOpts = (d.processus_micro || []).map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(x.nom) + '</option>'; }).join('');
  modal('<h3>Nouvelle action</h3><div class="form-grid">' +
    '<label class="field full">Descriptif<input type="text" id="f-desc"></label>' +
    '<label class="field">Type<select id="f-type"><option>construction</option><option>recherche</option><option>revalidation</option><option>test</option><option>autre</option></select></label>' +
    '<label class="field">Processus<select id="f-proc"><option value="">(aucun)</option>' + mOpts + '</select></label>' +
    '<label class="field">Acteur<input type="text" id="f-acteur" value="RSSI"></label>' +
    '<label class="field">Date cible<input type="date" id="f-date"></label></div>' +
    '<div class="modal-actions"><button class="btn" onclick="closeModal()">Annuler</button>' +
    '<button class="btn primary" onclick="LuoUI.saveAction()">Créer</button></div>');
};
LuoUI.saveAction = function () {
  var desc = field('f-desc'); if (!desc) { toast('Descriptif requis'); return; }
  state.data.actions.push({
    id: uid('act'), descriptif: desc, type: field('f-type'),
    processus_id: field('f-proc') || undefined, acteur: field('f-acteur'),
    date_cible: field('f-date') || undefined, statut: 'a_faire'
  });
  save(); closeModal(); render(); toast('Action créée');
};
LuoUI.setActionStatut = function (id, statut) {
  var a = LuoCalc.byId(state.data, 'actions', id); if (!a) return;
  a.statut = statut; save(); render();
};

/* ---- données : JSON ---- */
LuoUI.exportJSON = function () {
  var blob = new Blob([JSON.stringify(state.data, null, 2)], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'luo-export-' + today() + '.json'; a.click();
  toast('Export JSON conforme au schéma ' + state.data.version_schema);
};
LuoUI.importJSON = function (input) {
  var f = input.files[0]; if (!f) return;
  var r = new FileReader();
  r.onload = function () {
    try {
      var doc = JSON.parse(String(r.result));
      if (!doc.version_schema) throw new Error('version_schema absente');
      doc = migrateData(doc);
      state.data = doc; state.planId = null; save(); render();
      toast('Import OK — schéma ' + doc.version_schema + ' (' + (doc.processus_micro || []).length + ' processus)');
    } catch (e) { toast('Import refusé : ' + e.message); }
  };
  r.readAsText(f, 'UTF-8');
  input.value = '';
};
LuoUI.loadExemple = function () {
  if (!window.LUO_EXEMPLE) { toast('exemple-donnees.js introuvable'); return; }
  state.data = JSON.parse(JSON.stringify(window.LUO_EXEMPLE));
  if (!state.scenarioId && state.data.scenarios.length) state.scenarioId = state.data.scenarios[0].id;
  save(); render(); toast('Exemple chargé (schéma ' + state.data.version_schema + ')');
};
LuoUI.reset = function () {
  if (!confirm('Réinitialiser toutes les données locales ?')) return;
  state.data = defaultData(); state.planId = null; state.scenarioId = null; save(); render(); toast('Données réinitialisées');
};

LuoUI.printDeck = printDeck;

/* ================= 7b. Cartographie graphique (vue par entité) ========== */

var TYPO_BANDS = [
  ['pilotage', 'Piloter', '#7c3aed'],
  ['realisation', 'Réaliser — valeur pour l\'usager', '#0891b2'],
  ['support', 'Support', '#d97706'],
  ['autre', 'Autre', '#64748b']
];

function dirsDeEntite(d, ent) {
  return (d.directions || []).filter(function (x) { return x.entite_id === ent; }).map(function (x) { return x.id; });
}
function macrosVisibles(d) {
  var macros = d.processus_macro || [];
  if (state.entiteId === 'toutes') return macros;
  var dirsEnt = dirsDeEntite(d, state.entiteId);
  var microsEnt = (d.processus_micro || []).filter(function (m) { return dirsEnt.indexOf(m.direction_id) >= 0; }).map(function (m) { return m.macro_id; });
  return macros.filter(function (mac) {
    if (mac.direction_operante_id) return dirsEnt.indexOf(mac.direction_operante_id) >= 0; // transverse opéré dans l\'entité
    return microsEnt.indexOf(mac.id) >= 0;
  });
}
function microsDeMacro(d, macId) {
  var ms = (d.processus_micro || []).filter(function (m) { return m.macro_id === macId; });
  if (state.entiteId === 'toutes') return ms;
  var dirsEnt = dirsDeEntite(d, state.entiteId);
  return ms.filter(function (m) { return dirsEnt.indexOf(m.direction_id) >= 0; });
}

function renderCartographie() {
  var d = state.data, main = document.getElementById('main');
  if (state.cartoVue === 'liste') { renderCartoListe(); return; }
  var entites = d.entites || [];
  var tabs = '<button class="entite-tab' + (state.entiteId === 'toutes' ? ' active' : '') + '" onclick="LuoUI.setEntite(\'toutes\')">Toutes entités</button>' +
    entites.map(function (e) {
      return '<button class="entite-tab' + (state.entiteId === e.code ? ' active' : '') + '" onclick="LuoUI.setEntite(\'' + esc(e.code) + '\')">' + esc(e.nom) + '</button>';
    }).join('');
  var entNom = state.entiteId !== 'toutes' ? ((LuoCalc.byId(d, 'entites', state.entiteId) || {}).nom || '') : '';
  var html = pageHead('Cartographie des processus' + (entNom ? ' — ' + esc(entNom) : ''),
    'Vue graphique par entité. Clic sur une tuile = déplier ses processus micro ; clic sur un micro = détail et activités. Entourage rouge = sélectionné « à traiter ».',
    '<span class="entite-tabs">' + tabs + '</span>' +
    '<button class="btn small" onclick="LuoUI.setCartoVue(\'liste\')">Vue liste</button>' +
    '<button class="btn" onclick="LuoUI.addEntite()">+ Entité</button>' +
    '<button class="btn" onclick="LuoUI.addSite()">+ Site</button>' +
    '<button class="btn" onclick="LuoUI.addSI()">+ SI</button>' +
    '<button class="btn" onclick="LuoUI.addDirection()">+ Direction</button>' +
    '<button class="btn primary" onclick="LuoUI.addMacro()">+ Macro</button>' +
    '<button class="btn primary" onclick="LuoUI.addMicro()">+ Micro</button>');
  var eff = selectionEffective();
  var macros = macrosVisibles(d);
  html += '<div class="carto-map">' +
    '<div class="carto-side left">Besoins des directions utilisatrices · Orientations</div>' +
    '<div class="carto-side right">Valeur produite pour les usagers</div>';
  if (!macros.length) html += '<div class="empty">Aucun processus macro pour cette entité — ajoutez-en avec « + Macro ».</div>';
  TYPO_BANDS.forEach(function (band) {
    var typ = band[0], label = band[1], color = band[2];
    var list = macros.filter(function (m) { return (m.typologie || 'autre') === typ; });
    if (!list.length) return;
    var transverses = list.filter(function (m) { return !!m.direction_operante_id; });
    var propres = list.filter(function (m) { return !m.direction_operante_id; });
    function tile(m) {
      var ms = microsDeMacro(d, m.id);
      var selCount = ms.filter(function (x) { return eff[x.id]; }).length;
      return '<div class="carto-tile typ-' + typ + (state.macroOuvert === m.id ? ' ouverte' : '') + '" onclick="LuoUI.toggleMacro(\'' + esc(m.id) + '\')">' +
        '<span class="code">' + esc(m.id) + '</span>' +
        '<span class="label">' + esc(m.nom) + '</span>' +
        '<span class="meta">sensibilité ' + (m.niveau_sensibilite || '—') + ' · ' + ms.length + ' micro' + (selCount ? ' · ' + selCount + ' sélectionné(s)' : '') + '</span></div>';
    }
    function subrow(m) {
      if (state.macroOuvert !== m.id) return '';
      var ms = microsDeMacro(d, m.id);
      if (!ms.length) return '<div class="carto-subrow"><span class="legend-inline">Aucun processus micro rattaché — ajoutez-en avec « + Micro ».</span></div>';
      return '<div class="carto-subrow">' + ms.map(function (mm) {
        var dir = LuoCalc.byId(d, 'directions', mm.direction_id);
        var n = state.scenarioId ? LuoCalc.noteAffichee(d, mm, state.scenarioId) : null;
        return '<div class="carto-sub' + (eff[mm.id] ? ' selectionne' : '') + '" onclick="LuoUI.openMicroDetail(\'' + esc(mm.id) + '\')">' +
          '<span class="code">' + esc(mm.id) + ' · ' + esc(dir ? dir.nom : '—') + '</span>' +
          '<span class="label">' + esc(mm.nom) + '</span>' +
          '<span class="meta">' + esc(mm.priorite_service) + ' · ' + notePill(n) + '</span></div>';
      }).join('') + '</div>';
    }
    html += '<div class="carto-band"><span class="dot" style="background:' + color + '"></span>' + esc(label) + '</div>';
    if (propres.length) {
      html += '<div class="carto-row">' + propres.map(tile).join('') + '</div>';
      propres.forEach(function (m) { html += subrow(m); });
    }
    if (transverses.length) {
      html += '<div class="carto-dashed"><div class="carto-band"><span class="dot" style="background:' + color + '"></span>' + esc(label) + ' — transverses</div>' +
        '<div class="carto-row">' + transverses.map(tile).join('') + '</div>';
      transverses.forEach(function (m) { html += subrow(m); });
      html += '</div>';
    }
  });
  html += '</div>';
  html += '<div class="carto-legend"><span><span class="dot" style="background:#7c3aed"></span>pilotage</span><span><span class="dot" style="background:#0891b2"></span>réalisation</span><span><span class="dot" style="background:#d97706"></span>support</span><span><span class="dot" style="background:var(--danger)"></span>sélectionné « à traiter »</span></div>';
  main.innerHTML = html;
}

LuoUI.setEntite = function (id) { state.entiteId = id; state.macroOuvert = null; render(); };
LuoUI.setCartoVue = function (v) { state.cartoVue = v; render(); };
LuoUI.setCartoDir = function (v) { state.cartoDir = v || 'toutes'; state.cartoMacroId = null; render(); };
LuoUI.setCartoMacro = function (id) { state.cartoMacroId = id || null; render(); }; // zoom cartographie sur un processus
LuoUI.toggleMacro = function (id) { state.macroOuvert = (state.macroOuvert === id ? null : id); render(); };

LuoUI.openMicroDetail = function (id) {
  var d = state.data;
  var m = LuoCalc.byId(d, 'processus_micro', id);
  if (!m) return;
  state.editId = { coll: 'processus_micro', id: id };
  var dir = LuoCalc.byId(d, 'directions', m.direction_id);
  var mac = m.macro_id ? LuoCalc.byId(d, 'processus_macro', m.macro_id) : null;
  var sc = LuoCalc.byId(d, 'scenarios', state.scenarioId);
  var n = sc ? LuoCalc.noteAffichee(d, m, sc.id) : null;
  var deps = (m.dependances_applications || []).map(function (x) {
    var a = LuoCalc.byId(d, 'applications', x.application_id);
    return esc(a ? a.nom_officiel : x.application_id) + ' — niveau ' + x.niveau + ' ' + esc(LuoCalc.NIVEAU_LIB[x.niveau] || '');
  }).join('<br>') || '—';
  var ap = (m["s'appuie_sur"] || []).map(function (x) { var p = LuoCalc.byId(d, 'processus_micro', x); return esc(p ? p.nom : x); }).join(', ') || '—';
  var plans = (d.plans_continuite || []).filter(function (p) { return (p.processus_ids || []).indexOf(id) >= 0; });
  var planSc = sc ? plans.filter(function (p) { return p.scenario_id === sc.id; })[0] : plans[0];
  var partSc = planSc ? ((planSc.par_processus || {})[id] || {}) : null;
  var acts = partSc ? (partSc.activites || []) : [];
  var actHtml = acts.length ? acts.map(function (a) {
    return '<div class="list-row"><span class="badge mode-' + esc(a.mode) + '">' + esc(a.mode) + '</span> <span class="grow"><strong>' + esc(a.nom) + '</strong>' + (a.duree_arret_min_jours ? '<br><span class="legend-inline">arrêt min ' + a.duree_arret_min_jours + ' j</span>' : '') + '</span></div>';
  }).join('') : '<div class="empty">Aucune activité définie' + (planSc ? ' pour ce plan' : '') + '.</div>';
  modal('<h3>' + esc(m.nom) + '</h3>' +
    '<dl class="kv">' +
    '<dt>id</dt><dd>' + esc(m.id) + '</dd>' +
    '<dt>Macro</dt><dd>' + esc(mac ? mac.nom : '—') + '</dd>' +
    '<dt>Direction</dt><dd>' + esc(dir ? dir.nom : '—') + '</dd>' +
    '<dt>Typologie</dt><dd>' + esc(m.typologie || (mac ? mac.typologie : '—')) + '</dd>' +
    '<dt>Priorité de service</dt><dd>' + esc(m.priorite_service) + '</dd>' +
    '<dt>Note' + (sc ? ' — ' + esc(sc.nom.slice(0, 40)) + '…' : '') + '</dt><dd>' + notePill(n) + '</dd>' +
    '<dt>S\'appuie sur</dt><dd>' + ap + '</dd>' +
    '<dt>Dépendances applis</dt><dd>' + deps + '</dd>' +
    '</dl>' +
    '<div class="section-title">Activités du processus' + (planSc ? ' — plan ' + esc(planSc.id) : '') + '</div>' + actHtml +
    '<div class="modal-actions">' +
    (planSc ? '<button class="btn primary" onclick="LuoUI.openPlan(\'' + esc(planSc.id) + '\')">Ouvrir le plan</button>' : '') +
    '<button class="btn" onclick="LuoUI.editMicro(\'' + esc(m.id) + '\')">Éditer</button>' +
    '<button class="btn danger" onclick="LuoUI.del(\'processus_micro\',\'' + esc(m.id) + '\');closeModal()">Supprimer</button>' +
    '<button class="btn" onclick="closeModal()">Fermer</button></div>');
  render(); // surligne le processus édité dans la cartographie
};

/* ================= 7c. Cartographie : 2 niveaux (macro -> sous-processus) ===
   v0.9.2 : vue principale = tuiles des processus MACRO (clic sur la tuile / le nom
   = zoom sur ses sous-processus ; ✎ = éditer). Vue zoom = sous-processus du macro
   (clic = fiche, ✎ = éditer) + matrice 4x4 à gauche + analyse des scénarios en
   dessous. Un seul « + Processus » : macro en vue principale, sous-processus en
   zoom. Entités / sites / SI se gèrent dans Paramètres (plus de + Site / + SI ici).
   ========================================================================== */

function cartoTypologie(d, m) {
  if (m.typologie) return m.typologie;
  var mac = m.macro_id ? LuoCalc.byId(d, 'processus_macro', m.macro_id) : null;
  return (mac && mac.typologie) || 'autre';
}
function cartoTransverse(d, m) {
  var mac = m.macro_id ? LuoCalc.byId(d, 'processus_macro', m.macro_id) : null;
  return !!(mac && mac.direction_operante_id);
}
function cartoMacroTransverse(mac) { return !!mac.direction_operante_id; }

/* matrice 4x4 dépendance TIC × urgence (note = produit) — partagée : page Sélection + vue zoom processus */
function matriceInnerHtml(d, micros, eff, sc) {
  var cells = {};
  micros.forEach(function (m) {
    var n = LuoCalc.noteAffichee(d, m, sc.id);
    if (!n) return;
    var urg = LuoCalc.urgenceDe(m.priorite_service);
    var key = n.dep + '-' + urg;
    (cells[key] = cells[key] || []).push({ m: m, note: n });
  });
  var html = '<div class="section-title">Matrice dépendance × urgence (note = produit)</div>';
  html += '<table class="matrice"><thead><tr><th>dépendance TIC ↓ / urgence →</th>' +
    [4, 3, 2, 1].map(function (u) { return '<th>urg. ' + u + '</th>'; }).join('') + '</tr></thead><tbody>';
  [4, 3, 2, 1].forEach(function (dep) {
    html += '<tr><th>dép. ' + dep + ' ' + esc(LuoCalc.NIVEAU_LIB[dep]) + '</th>';
    [4, 3, 2, 1].forEach(function (urg) {
      var note = dep * urg;
      var cls = note >= 12 ? 'n12' : note >= 9 ? 'n9' : note >= 6 ? 'n6' : 'n1';
      var items = cells[dep + '-' + urg] || [];
      var sel = items.length && items.every(function (it) { return eff[it.m.id]; });
      html += '<td class="' + cls + (sel ? ' selectionnee' : '') + '" onclick="LuoUI.toggleCell(' + dep + ',' + urg + ')">' +
        '<span class="cell-note">' + note + '</span>' +
        '<span class="cell-noms">' + items.map(function (it) { return esc(it.m.nom) + (state.forces[it.m.id] ? ' <span class="force">forcé</span>' : ''); }).join('<br>') + '</span></td>';
    });
    html += '</tr>';
  });
  html += '</tbody></table>';
  html += '<p class="legend-inline">Rouge ≥ 12 (prioritaire) · orange 9-11 (présélectionné) · jaune 6-8 · gris &lt; 6. Clic sur une case = (dé)sélectionne tous les processus de la case.</p>';
  return html;
}

/* analyse de tous les scénarios définis, croisée avec les sous-processus du macro zoomé */
function analyseScenariosHtml(d, mac, micros) {
  var scs = d.scenarios || [];
  var html = '<div class="card" style="margin-top:16px"><div class="section-title">Analyse des scénarios relatifs à « ' + esc(mac.nom) + ' » (' + micros.length + ' sous-processus)</div>';
  if (!scs.length) { html += '<div class="empty">Aucun scénario défini (onglet Scénarios).</div></div>'; return html; }
  html += '<table class="data"><thead><tr><th>Scénario</th><th>Type</th><th>Impacts (SI / sites)</th><th>Apps impactées</th><th>Sous-processus : note + décision DG « à traiter »</th><th>Plans</th></tr></thead><tbody>';
  scs.forEach(function (s) {
    var imp = LuoCalc.appsImpactees(d, s);
    var retenus = s.processus_retenus || [];
    var lig = micros.map(function (m) {
      var n = LuoCalc.noteAffichee(d, m, s.id);
      var plan = (d.plans_continuite || []).filter(function (p) { return p.scenario_id === s.id && (p.processus_ids || []).indexOf(m.id) >= 0; })[0];
      return esc(m.nom) + ' ' + notePill(n) + (retenus.indexOf(m.id) >= 0 ? ' <span class="chip">à traiter</span>' : '') +
        (plan ? ' <a href="#" onclick="LuoUI.openPlan(\'' + esc(plan.id) + '\');return false" style="color:var(--accent);font-weight:600">plan</a>' : '');
    }).join('<br>') || '<span class="legend-inline">—</span>';
    var si = (s.si_impactes || []).length, st = (s.sites_impactes || []).length;
    var impTxt = (si ? si + ' SI' : '') + (si && st ? ' · ' : '') + (st ? st + ' site(s)' : '') || '—';
    var nbPlans = (d.plans_continuite || []).filter(function (p) {
      return p.scenario_id === s.id && (p.processus_ids || []).some(function (pid) { return micros.some(function (m) { return m.id === pid; }); });
    }).length;
    html += '<tr><td><a href="#" onclick="LuoUI.scenarioVue(\'' + esc(s.id) + '\');return false" style="color:var(--accent);font-weight:600">' + esc(s.nom) + '</a> <span class="chip">#' + esc(s.tag || s.id) + '</span></td>' +
      '<td>' + esc(s.type || '—') + '</td><td>' + impTxt + '</td><td>' + imp.length + '</td><td>' + lig + '</td><td>' + nbPlans + '</td></tr>';
  });
  html += '</tbody></table></div>';
  return html;
}

function renderCartographie() {
  var d = state.data, main = document.getElementById('main');
  if (state.cartoVue === 'liste') { renderCartoListe(); return; }
  var entites = d.entites || [];
  var tabs = '<button class="entite-tab' + (state.entiteId === 'toutes' ? ' active' : '') + '" onclick="LuoUI.setEntite(\'toutes\')">Toutes entités</button>' +
    entites.map(function (e) {
      return '<span style="display:inline-flex;gap:3px;align-items:center"><button class="entite-tab' + (state.entiteId === e.code ? ' active' : '') + '" onclick="LuoUI.setEntite(\'' + esc(e.code) + '\')">' + esc(e.nom) + '</button>' +
        '<button class="btn small" title="Renommer l\'entité (code éditable)" onclick="LuoUI.editSimple(\'entites\',\'' + esc(e.code) + '\')">✎</button></span>';
    }).join('');
  var entNom = state.entiteId !== 'toutes' ? ((LuoCalc.byId(d, 'entites', state.entiteId) || {}).nom || '') : '';
  var macZoom = state.cartoMacroId ? LuoCalc.byId(d, 'processus_macro', state.cartoMacroId) : null;
  var dirOpts = '<option value="toutes"' + (state.cartoDir === 'toutes' ? ' selected' : '') + '>Toutes les directions</option>' +
    (d.directions || []).map(function (x) { return '<option value="' + esc(x.id) + '"' + (state.cartoDir === x.id ? ' selected' : '') + '>' + esc(x.nom) + '</option>'; }).join('');
  var macOpts = '<option value="">Tous les processus</option>' +
    (d.processus_macro || []).map(function (x) { return '<option value="' + esc(x.id) + '"' + (state.cartoMacroId === x.id ? ' selected' : '') + '>' + esc(x.nom) + '</option>'; }).join('');
  var html = pageHead(
    macZoom ? 'Cartographie du processus — ' + esc(macZoom.nom) : 'Cartographie des processus' + (entNom && !macZoom ? ' — ' + esc(entNom) : ''),
    macZoom
      ? 'Zoom sur « ' + esc(macZoom.nom) + ' » : sous-processus uniquement (toutes entités confondues). Clic sur un sous-processus = sa fiche · ✎ = éditer · « + Processus » en ajoute un à ce processus. Matrice à gauche, analyse des scénarios en dessous.'
      : 'Vue graphique par entité et par direction. Clic sur un processus macro = sa cartographie (ses sous-processus) · ✎ = éditer · « + Processus » ajoute un processus macro. Entourage rouge = sélectionné « à traiter ». Entités, sites et SI se gèrent dans Paramètres.',
    (macZoom ? '<button class="btn small" onclick="LuoUI.setCartoMacro(\'\')">← Toute la cartographie</button>' : '') +
    (macZoom ? '' : '<span class="entite-tabs">' + tabs + '</span>') +
    '<label class="legend-inline">Direction <select onchange="LuoUI.setCartoDir(this.value)">' + dirOpts + '</select></label>' +
    '<label class="legend-inline">Processus <select onchange="LuoUI.setCartoMacro(this.value)">' + macOpts + '</select></label>' +
    (macZoom ? scenarioSelect() : '') +
    '<button class="btn small" onclick="LuoUI.setCartoVue(\'liste\')">Vue liste</button>' +
    '<button class="btn" onclick="LuoUI.addDirection()">+ Direction</button>' +
    '<button class="btn primary" onclick="LuoUI.addProcessus()">+ Processus</button>');
  var eff = selectionEffective();

  function tileMacro(mac) {
    var ms = (d.processus_micro || []).filter(function (m) { return m.macro_id === mac.id; });
    var typ = mac.typologie || 'autre';
    var ed = state.editId && state.editId.coll === 'processus_macro' ? state.editId.id : null;
    var dop = mac.direction_operante_id ? LuoCalc.byId(d, 'directions', mac.direction_operante_id) : null;
    return '<div class="carto-tile typ-' + typ + (ed === mac.id ? ' editing' : '') + '" title="Clic = cartographie des sous-processus de ce processus" onclick="LuoUI.setCartoMacro(\'' + esc(mac.id) + '\')">' +
      '<button class="btn small tile-edit" title="Éditer le processus macro" onclick="event.stopPropagation();LuoUI.editSimple(\'processus_macro\',\'' + esc(mac.id) + '\');return false">✎</button>' +
      '<span class="code">' + esc(mac.id) + '</span>' +
      '<span class="label">' + esc(mac.nom) + '</span>' +
      '<span class="meta">' + ms.length + ' sous-processus' + (dop ? ' · opéré par ' + esc(dop.nom) : '') + ' · sensibilité ' + (mac.niveau_sensibilite || '—') + '</span></div>';
  }
  function tileMicro(m) {
    var dir = LuoCalc.byId(d, 'directions', m.direction_id);
    var mac = m.macro_id ? LuoCalc.byId(d, 'processus_macro', m.macro_id) : null;
    var n = state.scenarioId ? LuoCalc.noteAffichee(d, m, state.scenarioId) : null;
    var typ = cartoTypologie(d, m);
    var ed = state.editId && state.editId.coll === 'processus_micro' ? state.editId.id : null;
    return '<div class="carto-tile typ-' + typ + (eff[m.id] ? ' selectionnee' : '') + (ed === m.id ? ' editing' : '') + '" title="Clic = fiche du processus" onclick="LuoUI.openMicroDetail(\'' + esc(m.id) + '\')">' +
      '<button class="btn small tile-edit" title="Éditer le sous-processus" onclick="event.stopPropagation();LuoUI.editMicro(\'' + esc(m.id) + '\');return false">✎</button>' +
      '<span class="code">' + esc(m.id) + (mac ? ' · ' + esc(mac.nom) : '') + '</span>' +
      '<span class="label">' + esc(m.nom) + '</span>' +
      '<span class="meta">' + esc(dir ? dir.nom : '—') + ' · ' + esc(m.priorite_service) + ' · ' + notePill(n) + '</span></div>';
  }

  if (!macZoom) {
    // vue principale : une tuile par processus macro (+ bande « Sans macro » pour les orphelins)
    var macros = macrosVisibles(d);
    if (state.cartoDir !== 'toutes') macros = macros.filter(function (mac) {
      if (cartoMacroTransverse(mac)) return true; // mutualisé = visible dans toutes les directions
      return (d.processus_micro || []).some(function (m) { return m.macro_id === mac.id && m.direction_id === state.cartoDir; });
    });
    html += '<div class="carto-map">' +
      '<div class="carto-side left">Besoins des directions utilisatrices · Orientations</div>' +
      '<div class="carto-side right">Valeur produite pour les usagers</div>';
    if (!macros.length) html += '<div class="empty">Aucun processus macro pour cette entité — ajoutez-en avec « + Processus », ou chargez le modèle type (onglet Données).</div>';
    TYPO_BANDS.forEach(function (band) {
      var typ = band[0], label = band[1], color = band[2];
      var list = macros.filter(function (mac) { return (mac.typologie || 'autre') === typ; });
      if (!list.length) return;
      var transverses = list.filter(cartoMacroTransverse);
      var propres = list.filter(function (mac) { return !cartoMacroTransverse(mac); });
      html += '<div class="carto-band"><span class="dot" style="background:' + color + '"></span>' + esc(label) + '</div>';
      if (propres.length) html += '<div class="carto-row">' + propres.map(tileMacro).join('') + '</div>';
      if (transverses.length) {
        html += '<div class="carto-dashed"><div class="carto-band"><span class="dot" style="background:' + color + '"></span>' + esc(label) + ' — transverses</div>' +
          '<div class="carto-row">' + transverses.map(tileMacro).join('') + '</div></div>';
      }
    });
    var orphelins = (d.processus_micro || []).filter(function (m) {
      if (m.macro_id && LuoCalc.byId(d, 'processus_macro', m.macro_id)) return false;
      if (state.entiteId !== 'toutes' && dirsDeEntite(d, state.entiteId).indexOf(m.direction_id) < 0) return false;
      if (state.cartoDir !== 'toutes' && m.direction_id !== state.cartoDir) return false;
      return true;
    });
    if (orphelins.length) html += '<div class="carto-band"><span class="dot" style="background:#64748b"></span>Sans macro</div><div class="carto-row">' + orphelins.map(tileMicro).join('') + '</div>';
    html += '</div>';
    html += '<div class="carto-legend"><span><span class="dot" style="background:#7c3aed"></span>pilotage</span><span><span class="dot" style="background:#0891b2"></span>réalisation</span><span><span class="dot" style="background:#d97706"></span>support</span><span><span class="dot" style="background:#64748b"></span>sans macro</span><span><span class="dot" style="background:var(--danger)"></span>sélectionné « à traiter »</span></div>';
  } else {
    // vue zoom : sous-processus du macro (toutes entités confondues) + matrice à gauche + analyse des scénarios en dessous
    var micros = (d.processus_micro || []).filter(function (m) { return m.macro_id === macZoom.id; });
    if (state.cartoDir !== 'toutes') micros = micros.filter(function (m) { return m.direction_id === state.cartoDir || cartoTransverse(d, m); });
    var sc = LuoCalc.byId(d, 'scenarios', state.scenarioId);
    html += '<div class="sel-grid"><div class="card">' +
      (sc ? matriceInnerHtml(d, micros, eff, sc) : '<div class="section-title">Matrice dépendance × urgence</div><div class="empty">Créez d\'abord un scénario (onglet Scénarios), puis revenez ici.</div>') +
      '</div>';
    html += '<div class="card"><div class="section-title">Sous-processus de « ' + esc(macZoom.nom) + ' » (clic = fiche · ✎ = éditer)</div>';
    if (!micros.length) html += '<div class="empty">Aucun sous-processus pour « ' + esc(macZoom.nom) + ' » — ajoutez-en avec « + Processus ».</div>';
    TYPO_BANDS.forEach(function (band) {
      var typ = band[0], label = band[1], color = band[2];
      var list = micros.filter(function (m) { return cartoTypologie(d, m) === typ; });
      if (!list.length) return;
      html += '<div class="carto-band"><span class="dot" style="background:' + color + '"></span>' + esc(label) + '</div><div class="carto-row">' + list.map(tileMicro).join('') + '</div>';
    });
    html += '</div></div>';
    html += analyseScenariosHtml(d, macZoom, micros);
  }
  main.innerHTML = html;
}


/* ================= 7d. Édition simple (renommer entité, site, SI, ...) === */

var EDIT_FIELDS = {
  entites: [['nom', 'Nom', 'text'], ['active', 'Active', 'checkbox']], // le code = identifiant, édité via le champ clé
  sites: [['nom', 'Nom', 'text'], ['localisation', 'Localisation (ville, pays)', 'text'], ['tag', 'Tag (libre)', 'text']],
  directions: [['nom', 'Nom', 'text'], ['entite_id', 'Entité (code)', 'coll:entites']],
  systemes_information: [['nom', 'Nom', 'text'], ['description', 'Description', 'text'], ['hebergement', 'Hébergement (sites)', 'coll-multi:sites']],
  processus_macro: [['nom', 'Nom', 'text'], ['typologie', 'Typologie', 'select', ['pilotage', 'realisation', 'support', 'autre']], ['niveau_sensibilite', 'Sensibilité (1-4)', 'number']],
};


LuoUI.editSimple = function (coll, id) {
  var d = state.data; var it = LuoCalc.byId(d, coll, id); if (!it) return;
  var keyF = KEYFIELD[coll] || 'id';
  state.editId = { coll: coll, id: id };
  var fields = EDIT_FIELDS[coll] || [['nom', 'Nom', 'text']];
  var body = '<label class="field">' + esc(keyF) + ' (éditable, propagé aux références)<input type="text" id="e-id" value="' + esc(it[keyF]) + '"></label>' + fields.map(function (f) {
    var key = f[0], label = f[1], type = f[2], opts = f[3];
    var val = it[key];
    if (type === 'checkbox') return '<label class="field" style="flex-direction:row;gap:6px;align-items:center"><input type="checkbox" id="e-' + key + '"' + (val ? ' checked' : '') + '> ' + esc(label) + '</label>';
    if (type === 'select') return '<label class="field">' + esc(label) + '<select id="e-' + key + '">' + opts.map(function (o) { return '<option' + (val === o ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></label>';
    if (type && type.indexOf('coll-multi:') === 0) {
      var mc = type.slice(11), mlist = d[mc] || [], mcur = it[key] || [];
      return '<label class="field">' + esc(label) + '<select id="e-' + key + '" multiple size="4">' + mlist.map(function (e) { return '<option value="' + esc(e.id) + '"' + (mcur.indexOf(e.id) >= 0 ? ' selected' : '') + '>' + esc(e.nom) + '</option>'; }).join('') + '</select></label>';
    }
    if (type && type.indexOf('coll:') === 0) {
      var collName = type.slice(5);
      var list = d[collName] || [];
      var kT = KEYFIELD[collName] || 'id';
      return '<label class="field">' + esc(label) + '<select id="e-' + key + '"><option value="">(aucun)</option>' + list.map(function (e) { return '<option value="' + esc(e[kT]) + '"' + (val === e[kT] ? ' selected' : '') + '>' + esc(e.nom) + '</option>'; }).join('') + '</select></label>';
    }
    return '<label class="field">' + esc(label) + '<input type="' + (type || 'text') + '" id="e-' + key + '" value="' + esc(val == null ? '' : val) + '"></label>';
  }).join('');
  modal('<h3>Modifier — ' + esc(it.nom || id) + '</h3><div class="form-grid">' + body + '</div>' +
    '<div class="modal-actions"><button class="btn" onclick="closeModal()">Annuler</button>' +
    '<button class="btn primary" onclick="LuoUI.saveSimpleEdit(\'' + coll + '\',\'' + esc(id) + '\')">Enregistrer</button></div>');
  render(); // surligne la ligne éditée dans la liste (le panneau reste ouvert : modal-root est séparé)
};
LuoUI.saveSimpleEdit = function (coll, id) {
  var d = state.data; var it = LuoCalc.byId(d, coll, id); if (!it) return;
  var elId = document.getElementById('e-id');
  var newId = elId ? elId.value.trim() : id;
  if (!newId) { toast('id requis'); return; }
  if (/\s/.test(newId)) { toast('L\'id ne doit pas contenir d\'espace'); return; }
  if (newId !== id && LuoCalc.byId(d, coll, newId)) { toast('Cet id existe déjà'); return; }
  (EDIT_FIELDS[coll] || [['nom', 'Nom', 'text']]).forEach(function (f) {
    var key = f[0], type = f[2];
    var el = document.getElementById('e-' + key);
    if (!el) return;
    if (type === 'checkbox') it[key] = el.checked;
    else if (type && type.indexOf('coll-multi:') === 0) it[key] = el.selectedOptions ? Array.prototype.map.call(el.selectedOptions, function (o) { return o.value; }) : [];
    else if (type === 'number') { var v = parseInt(el.value, 10); if (v) it[key] = v; else delete it[key]; }
    else it[key] = el.value || undefined;
  });
  if (newId !== id) renameId(d, coll, id, newId); // propage le renommage aux références
  save(); closeModal(); render(); toast('Enregistré : ' + newId);
};


/* ================= 8b. Fiche application : processus liés + tags scénarios */

/* ---- fiche application : vue + liaison processus dans les deux sens ---- */
/* L'édition d'une application se fait en SLIDE-OVER (comme Paramètres) : la liste
   reste visible à gauche, la ligne éditée est surlignée, re-clic = fermer.
   openAppDetail : lien depuis un scénario -> on bascule sur l'onglet Applications et
   on ouvre le slide-over sur l'application. */
function refreshAppPanel(appId) {
  renderAppsBody();
  if (state.editId && state.editId.coll === 'applications' && state.editId.id === appId) {
    var a = LuoCalc.byId(state.data, 'applications', appId);
    if (a) modal(appFormHtml(a)); // panneau ouvert : on le re-rend avec les données à jour
  }
}
LuoUI.openAppDetail = function (appId) {
  if (state.tab !== 'applications') { state.tab = 'applications'; render(); }
  state.editId = { coll: 'applications', id: appId };
  var a = LuoCalc.byId(state.data, 'applications', appId);
  if (a) modal(appFormHtml(a));
  renderAppsBody();
};


LuoUI.addProcFromApp = function (appId) {
  var procId = field('add-proc');
  if (!procId) { toast('Sélectionnez un processus'); return; }
  var m = LuoCalc.byId(state.data, 'processus_micro', procId);
  if (!m) return;
  m.dependances_applications = m.dependances_applications || [];
  if (!m.dependances_applications.some(function (x) { return x.application_id === appId; })) {
    m.dependances_applications.push({ application_id: appId, niveau: 3, justification: '' });
  }
  save(); refreshAppPanel(appId); toast('Processus lié (niveau 3 par défaut, éditable)');
};

/* ---- édition complète d'une application ---- */
LuoUI.addApp = function () { state.editId = { coll: 'applications', id: null }; modal(appFormHtml(null)); renderAppsBody(); };

/* ---- contenu du formulaire app (rendu dans le slide-over) ---- */
function appFormHtml(a) {
  var d = state.data;
  var appId = a ? a.id : null;
  var heb = (a && a.hebergement) || {};
  var editeurs = [];
  (d.applications || []).forEach(function (x) { if (x.editeur && editeurs.indexOf(x.editeur) < 0) editeurs.push(x.editeur); });
  var datalist = '<datalist id="editeurs-list">' + editeurs.map(function (e) { return '<option value="' + esc(e) + '">'; }).join('') + '</datalist>';
  var aliasRows = (d.entites || []).map(function (e) {
    var cur = ((a && a.alias) || []).filter(function (al) { return al.entite_id === e.code; })[0];
    return '<div class="list-row"><span style="min-width:170px">' + esc(e.nom) + '</span><input type="text" id="alias-' + esc(e.code) + '" style="flex:1;min-width:0" value="' + esc(cur ? cur.nom_local : '') + '" placeholder="Nom local chez ' + esc(e.nom) + '"></div>';
  }).join('');
  var siOpts = (d.systemes_information || []).map(function (s) {
    var on = a && (a.si_operants || []).indexOf(s.id) >= 0;
    return '<option value="' + esc(s.id) + '"' + (on ? ' selected' : '') + '>' + esc(s.nom) + '</option>';
  }).join('');
  // sections processus liés + tags
  var relHtml = '';
  if (a) {
    var pl = LuoCalc.processusLies(d, appId);
    var plRows = pl.length ? pl.map(function (p) {
      var btns = [1, 2, 3, 4].map(function (n) {
        var on = p.niveau === n;
        return '<button class="btn small dep-niv' + (on ? ' on n' + n : '') + '" onclick="LuoUI.setDepFromApp(\'' + esc(appId) + '\',\'' + esc(p.processus_id) + '\',' + n + ')">' + n + '</button>';
      }).join(' ') + ' <button class="btn small danger" title="Retirer la liaison" onclick="LuoUI.setDepFromApp(\'' + esc(appId) + '\',\'' + esc(p.processus_id) + '\',0)">Suppr.</button>';
      return '<div class="list-row"><span class="grow"><strong>' + esc(p.nom) + '</strong><br><span class="legend-inline">' + esc(p.processus_id) + '</span></span><span>' + btns + '</span></div>';
    }).join('') : '<div class="empty">Aucun processus lié.</div>';
    var dejaLies = {}; pl.forEach(function (p) { dejaLies[p.processus_id] = true; });
    var procOpts = (d.processus_micro || []).filter(function (m) { return !dejaLies[m.id]; }).map(function (m) {
      return '<option value="' + esc(m.id) + '">' + esc(m.nom) + ' (' + esc(m.id) + ')</option>';
    }).join('');
    var tagsHtml = (a.scenarios_concernes || []).map(function (sid) {
      var s = LuoCalc.byId(d, 'scenarios', sid);
      if (!s) return '';
      return '<span class="chip" style="background:#fef3c7;color:#92400e">#' + esc(s.tag || s.id) + ' <a href="#" title="Retirer ce tag" onclick="LuoUI.removeTagApp(\'' + esc(appId) + '\',\'' + esc(sid) + '\');return false" style="color:var(--danger);text-decoration:none;font-weight:800">✕</a></span>';
    }).join('');
    var allTags = (d.scenarios || []).map(function (s) { return s.tag; }).filter(Boolean);
    var tagDl = '<datalist id="tags-list-panel">' + allTags.map(function (t) { return '<option value="' + esc(t) + '">'; }).join('') + '</datalist>';
    relHtml = '<div class="section-title">Processus liés (niveau de dépendance du processus à l\'application)</div>' + plRows +
      '<div class="toolbar mt"><select id="add-proc">' + (procOpts || '<option value="">(tous les processus sont déjà liés)</option>') + '</select>' +
      '<button class="btn small primary" onclick="LuoUI.addProcFromApp(\'' + esc(appId) + '\')">Lier le processus sélectionné</button></div>' +
      '<div class="section-title">Scénarios de crise concernés (tags)</div>' +
      '<div class="tags-cell" style="margin-bottom:8px">' + (tagsHtml || '<span class="legend-inline">aucun tag</span>') + '</div>' +
      '<div class="toolbar"><input type="text" id="tag-in" list="tags-list-panel" placeholder="tag du scénario (ex. isol_si_gestion_ransom) + Entrée" style="min-width:320px" onkeydown="if(event.key===\'Enter\'){LuoUI.addTagApp(\'' + esc(appId) + '\');event.preventDefault();}">' + tagDl +
      '<span class="legend-inline">le tag crée le scénario s\'il n\'existe pas</span></div>';
  }
  return '<h3>' + (a ? 'Modifier l\'application — ' + esc(a.nom_officiel) : 'Nouvelle application') +
    ' <button class="btn small" title="Fermer" onclick="closeModal()">✕</button></h3>' +
    '<div class="form-grid">' +
    '<label class="field">id<input type="text" id="f-id" value="' + esc(a ? a.id : uid('app')) + '"></label>' +
    // volet alias = accordéon natif <details>, placé AU-DESSUS de Nom officiel
    (a ? '<details class="acc" style="grid-column:1/-1"><summary>Alias (' + ((a.alias || []).length) + ')</summary><div style="margin-top:8px">' + (aliasRows || '<div class="empty">Aucune entité — onglet Paramètres.</div>') + '</div></details>' : '') +
    '<label class="field">Nom officiel<input type="text" id="f-nom" value="' + esc(a ? a.nom_officiel : '') + '"></label>' +
    '<label class="field">Éditeur<input type="text" id="f-ed" list="editeurs-list" value="' + esc((a && a.editeur) || '') + '">' + datalist + '</label>' +
    '<label class="field">Commentaire<input type="text" id="f-com" value="' + esc((a && a.commentaire) || '') + '"></label>' +
    '<label class="field">Hébergement (1..n modes — ex. cloud + interne pour l\'authentification)<select id="f-mode" multiple size="3">' + LuoCalc.HEB_MODES.map(function (m) {
      return '<option value="' + m.id + '"' + ((heb.modes || []).indexOf(m.id) >= 0 ? ' selected' : '') + '>' + esc(m.nom) + '</option>';
    }).join('') + '</select></label>' +
    '<label class="field">SI opérants (menu déroulant — l\'hébergement physique se déduit par héritage via ces SI)<select id="f-si" multiple size="4">' + siOpts + '</select></label>' +
    '<label class="field full">Criticité (1-4)<input type="hidden" id="f-crit" value="' + (a && a.criticite ? a.criticite.niveau : 3) + '"><span id="crit-btns">' + [1, 2, 3, 4].map(function (n) {
      var cur = a && a.criticite ? a.criticite.niveau : 3;
      return '<button type="button" class="btn small dep-niv' + (cur === n ? ' on n' + n : '') + '" title="' + n + ' ' + LuoCalc.NIVEAU_LIB[n] + '" onclick="LuoUI.setCritForm(' + n + ')">' + n + '</button>';
    }).join(' ') + '</span></label>' +
    '<label class="field full">Justification criticité<input type="text" id="f-crit-j" value="' + esc(a && a.criticite ? a.criticite.justification || '' : '') + '"></label>' +
    '</div>' +
    '' +
    relHtml +
    // PAS de bouton Supprimer ici : la suppression se fait depuis le tableau (bouton Suppr.)
    '<div class="modal-actions"><button class="btn" onclick="closeModal()">Annuler</button>' +
    '<button class="btn primary" onclick="LuoUI.saveApp(' + (a ? '\'' + esc(a.id) + '\'' : 'null') + ')">Enregistrer</button></div>';
}

LuoUI.editApp = function (appId) {
  var cur = state.editId;
  if (cur && cur.coll === 'applications' && cur.id === (appId || null)) { closeModal(); return; } // re-clic sur le nom = fermer
  state.editId = { coll: 'applications', id: appId || null };
  var a = appId ? LuoCalc.byId(state.data, 'applications', appId) : null;
  modal(appFormHtml(a));
  renderAppsBody(); // surligne la ligne éditée dans le tableau (liste visible à gauche du slide-over)
};


LuoUI.saveApp = function (oldId) {
  var d = state.data;
  var newId = field('f-id').trim();
  var nom = field('f-nom').trim();
  if (!newId || !nom) { toast('id et nom officiel requis'); return; }
  if (/\s/.test(newId)) { toast('L\'id ne doit pas contenir d\'espace'); return; }
  if (LuoCalc.byId(d, 'applications', newId) && newId !== oldId) { toast('Cet id existe déjà'); return; }
  var a = oldId ? LuoCalc.byId(d, 'applications', oldId) : null;
  if (!a) { a = { id: newId, alias: [], scenarios_concernes: [] }; d.applications.push(a); }
  else if (newId !== oldId) { renameId(d, 'applications', oldId, newId); }
  a.nom_officiel = nom;
  a.editeur = field('f-ed').trim() || undefined;
  a.commentaire = field('f-com').trim() || undefined;
  var elMode = document.getElementById('f-mode');
  a.hebergement = {
    modes: elMode && elMode.selectedOptions ? Array.prototype.map.call(elMode.selectedOptions, function (o) { return o.value; }) : []
  };
  var elSi = document.getElementById('f-si');
  a.si_operants = elSi && elSi.selectedOptions ? Array.prototype.map.call(elSi.selectedOptions, function (o) { return o.value; }) : [];
  a.criticite = { niveau: parseInt(field('f-crit'), 10) || 1, justification: field('f-crit-j').trim() };
  a.alias = (d.entites || []).map(function (e) {
    var v = field('alias-' + e.code).trim();
    return v ? { entite_id: e.code, nom_local: v } : null;
  }).filter(Boolean);
  delete a.processus_lies; // dérivé, recalculé à l'affichage
  save(); closeModal();
  toast('Application enregistrée : ' + a.id);
};

function renameId(d, coll, oldId, newId) {
  // renomme l'id et propage la nouvelle valeur dans toutes les références
  // (champs se terminant par _id, tableaux d'ids : si_impactes, scenarios_concernes, etc.)
  if (!newId || newId === oldId || /\s/.test(newId)) return;
  var it = LuoCalc.byId(d, coll, oldId);
  if (!it) return;
  it[KEYFIELD[coll] || 'id'] = newId;
  (function walk(o) {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(walk); return; }
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (typeof v === 'string') { if (v === oldId && (k === 'id' || k === 'code' || /_id$/.test(k))) o[k] = newId; }
      else if (Array.isArray(v)) { v.forEach(function (x, i) { if (x === oldId) v[i] = newId; else walk(x); }); }
      else walk(v);
    });
  })(d);
}

LuoUI.addDepFromProc = function (procId) {
  var appId = field('add-app');
  if (!appId) { toast('Sélectionnez une application'); return; }
  var m = LuoCalc.byId(state.data, 'processus_micro', procId);
  if (!m) return;
  m.dependances_applications = m.dependances_applications || [];
  if (!m.dependances_applications.some(function (x) { return x.application_id === appId; })) {
    m.dependances_applications.push({ application_id: appId, niveau: 3, justification: '' });
  }
  save(); LuoUI.editMicro(procId); toast('Application liée (niveau 3 par défaut, éditable)');
};

LuoUI.setDepFromApp = function (appId, procId, niveau) {
  var m = LuoCalc.byId(state.data, 'processus_micro', procId);
  if (!m) return;
  m.dependances_applications = m.dependances_applications || [];
  var cur = m.dependances_applications.filter(function (x) { return x.application_id === appId; })[0];
  if (niveau === 0) m.dependances_applications = m.dependances_applications.filter(function (x) { return x.application_id !== appId; });
  else if (cur) cur.niveau = niveau;
  else m.dependances_applications.push({ application_id: appId, niveau: niveau, justification: '' });
  save();
  refreshAppPanel(appId);
};

LuoUI.toggleScenarioApp = function (appId, scenarioId, on) {
  var a = LuoCalc.byId(state.data, 'applications', appId);
  if (!a) return;
  a.scenarios_concernes = a.scenarios_concernes || [];
  var i = a.scenarios_concernes.indexOf(scenarioId);
  if (on && i < 0) a.scenarios_concernes.push(scenarioId);
  if (!on && i >= 0) a.scenarios_concernes.splice(i, 1);
  save(); render();
  toast(on ? 'Scénario tagué « concerné »' : 'Tag retiré');
};

/* ================= 7f. Onglet Paramètres (entités, sites, SI, types d\'hébergement) ============ */

function secTitle(titre, addBtn) {
  // bouton + collé au titre de la section (et non poussé à droite)
  return '<div class="section-title">' + esc(titre) +
    ' <button class="btn small primary" style="margin-left:8px" title="Ajouter" onclick="' + addBtn + '">+</button></div>';
}

function renderParametres() {
  var d = state.data, main = document.getElementById('main');
  function fmtSites(key, it) {
    if (key === 'hebergement') return (it[key] || []).map(function (id) { var s = LuoCalc.byId(d, 'sites', id); return s ? s.nom : id; }).join(', ') || null;
    return it[key];
  }
  var html = pageHead('Paramètres', 'Référentiels : entités, sites, SI conceptuels. Clic sur le nom = éditer (panneau coulissant, id éditable dans le panneau). Bouton + collé au titre de chaque section. Les modes d\'hébergement (DC en propre / DC externe / cloud) sont un choix fixe côté application — plus de référentiel de types.',
    '');
  html += '<div class="card">' + secTitle('Entités (code = identifiant)', 'LuoUI.addEntite()') + tableSimple(d.entites, [['code', 'Code'], ['nom', 'Nom'], ['active', 'Active']], 'entites', 'LuoUI.del') + '</div>';
  html += '<div class="card" style="margin-top:16px">' + secTitle('Sites (localisation géographique, tag libre)', 'LuoUI.addSite()') + tableSimple(d.sites, [['nom', 'Nom'], ['localisation', 'Localisation'], ['tag', 'Tag (libre)']], 'sites', 'LuoUI.del') + '</div>';
  html += '<div class="card" style="margin-top:16px">' + secTitle('Systèmes d\'information (SI conceptuels)', 'LuoUI.addSI()') + tableSimple(d.systemes_information, [['nom', 'Nom'], ['description', 'Description'], ['hebergement', 'Hébergement (sites)']], 'systemes_information', 'LuoUI.del', fmtSites) + '</div>';
  main.innerHTML = html;
}



/* tag de scénario : nom court (ex. isol_si_gestion_ransom) ; résout ou crée le scénario */
function resolveTag(d, tag) {
  tag = (tag || '').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
  if (!tag) return null;
  var ex = (d.scenarios || []).filter(function (s) { return (s.tag || '').toLowerCase() === tag; })[0];
  if (ex) return ex.id;
  var id = 'sce-' + tag.replace(/_/g, '-');
  d.scenarios = d.scenarios || [];
  d.scenarios.push({ id: id, nom: tag, tag: tag, type: 'autre', postulats: [], si_impactes: [], sites_impactes: [], entites_impactees: [], mesures_si_attendues: [] });
  return id;
}

LuoUI.addTagApp = function (appId) {
  var t = field('tag-in');
  if (!t) return;
  var d = state.data;
  var sid = resolveTag(d, t);
  var a = LuoCalc.byId(d, 'applications', appId);
  if (!a || !sid) return;
  a.scenarios_concernes = a.scenarios_concernes || [];
  if (a.scenarios_concernes.indexOf(sid) < 0) a.scenarios_concernes.push(sid);
  save(); refreshAppPanel(appId);
  toast('Tag ajouté : #' + t);
};
LuoUI.removeTagApp = function (appId, sid) {
  var a = LuoCalc.byId(state.data, 'applications', appId);
  if (!a) return;
  a.scenarios_concernes = (a.scenarios_concernes || []).filter(function (x) { return x !== sid; });
  save(); refreshAppPanel(appId);
};

LuoUI.toggleCritJustif = function (appId) {
  state.critJustifOpen = state.critJustifOpen === appId ? null : appId;
  renderAppsBody();
  var el = document.getElementById('cj-' + appId);
  if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
};
LuoUI.setCritJustifInline = function (appId, v) {
  var a = LuoCalc.byId(state.data, 'applications', appId);
  if (!a) return;
  a.criticite = a.criticite || {};
  a.criticite.justification = (v || '').trim();
  state.critJustifOpen = null;
  save(); refreshAppPanel(appId); // bulle 💬• + panneau sans F5
  toast('Justification enregistrée');
};
LuoUI.sortApps = function (col) {
  var s = state.appSort || (state.appSort = { col: 'nom_officiel', dir: 1 });
  if (s.col === col) s.dir = -s.dir; else { s.col = col; s.dir = 1; }
  render();
};
LuoUI.setFiltre = function (key, val) {
  state.appFiltres = state.appFiltres || { q: '', proc: '', si: '', th: '', scen: '' };
  state.appFiltres[key] = val;
  renderApplications();
};
LuoUI.setFiltreQ = function (v) {
  state.appFiltres = state.appFiltres || { q: '' };
  state.appFiltres.q = v;
  renderAppsBody(); // ne recrée pas le champ de recherche -> le focus est conservé
  var el = document.getElementById('q-app');
  if (el) { el.focus(); el.setSelectionRange(v.length, v.length); }
};
LuoUI.setCritForm = function (n) {
  var el = document.getElementById('f-crit');
  if (el) el.value = String(n);
  var box = document.getElementById('crit-btns');
  if (box && box.querySelectorAll) Array.prototype.forEach.call(box.querySelectorAll('button'), function (b) {
    var on = parseInt(b.textContent, 10) === n;
    b.className = 'btn small dep-niv' + (on ? ' on n' + n : '');
  });
};
LuoUI.setCriticite = function (appId, n) {
  var a = LuoCalc.byId(state.data, 'applications', appId);
  if (!a) return;
  a.criticite = a.criticite || {};
  a.criticite.niveau = n;
  save(); renderAppsBody();
};
LuoUI.addTagInline = function (appId, tag) {
  if (!tag) return;
  var d = state.data;
  var sid = resolveTag(d, tag);
  var a = LuoCalc.byId(d, 'applications', appId);
  if (!a || !sid) return;
  a.scenarios_concernes = a.scenarios_concernes || [];
  if (a.scenarios_concernes.indexOf(sid) < 0) a.scenarios_concernes.push(sid);
  save(); refreshAppPanel(appId); // tableau + panneau mis à jour sans F5
  toast('Tag ajouté : #' + tag);
};
LuoUI.removeTagInline = function (appId, sid) {
  var a = LuoCalc.byId(state.data, 'applications', appId);
  if (!a) return;
  a.scenarios_concernes = (a.scenarios_concernes || []).filter(function (x) { return x !== sid; });
  save(); refreshAppPanel(appId); // le tag disparaît du tableau et du panneau sans F5
  toast('Tag retiré');
};

/* ================= 15. Init ============================================= */

LuoUI.f = field; // exposé pour les handlers inline (onclick="...LuoUI.f('f-id')...") qui lisent les champs du formulaire
window.LuoUI = LuoUI;
window.closeModal = closeModal;
document.querySelectorAll('#tabs .tab').forEach(function (t) {
  t.addEventListener('click', function () { LuoUI.go(t.dataset.tab); });
});
load().then(function () {
  if (!state.data) {
    if (window.LUO_EXEMPLE) {
      state.data = JSON.parse(JSON.stringify(window.LUO_EXEMPLE));
      save();
      toast('Données exemple chargées (schéma ' + state.data.version_schema + ') — onglet Données pour réinitialiser');
    } else { state.data = defaultData(); save(); }
  }
  if (!state.scenarioId && (state.data.scenarios || []).length) state.scenarioId = state.data.scenarios[0].id;
  render();
});

})();
