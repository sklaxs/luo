// Donnees exemple Luo (schema v0.9.2) - genere depuis schema/exemple-donnees.json
// Entites : Agglomeration (code AGGLO) et Ville centre (code VC)
window.LUO_EXEMPLE = {
  "version_schema": "0.9.2",
  "organisation": {
    "nom": "Organisation exemple",
    "reference_pca": "Classeur rouge"
  },
  "entites": [
    {
      "nom": "Agglom\u00e9ration",
      "code": "AGGLO",
      "active": true
    },
    {
      "nom": "Ville centre",
      "code": "VC",
      "active": true
    }
  ],
  "systemes_information": [
    {
      "id": "si-gestion",
      "nom": "SI de gestion",
      "hebergement": [
        "dc-paris",
        "dc-lyon"
      ]
    },
    {
      "id": "si-indus",
      "nom": "SI industriel",
      "hebergement": [
        "site-usine-nord"
      ]
    }
  ],
  "sites": [
    {
      "id": "dc-paris",
      "nom": "DC Paris",
      "localisation": "Paris, France",
      "tag": "DC"
    },
    {
      "id": "dc-lyon",
      "nom": "DC Lyon",
      "localisation": "Lyon, France",
      "tag": "DC"
    },
    {
      "id": "site-usine-nord",
      "nom": "Usine nord",
      "localisation": "Nord, France",
      "tag": "usine"
    }
  ],
  "directions": [
    {
      "id": "dir-rh-a",
      "nom": "Direction RH - Agglom\u00e9ration",
      "entite_id": "AGGLO",
      "directeur": {
        "nom": "Durand",
        "fonction": "Directrice RH"
      }
    },
    {
      "id": "dir-eau-b",
      "nom": "Direction eau et assainissement - Ville centre",
      "entite_id": "VC",
      "directeur": {
        "nom": "Le Goff",
        "fonction": "Directeur"
      }
    },
    {
      "id": "dir-jur-a",
      "nom": "Direction affaires generales et juridiques - Agglom\u00e9ration",
      "entite_id": "AGGLO",
      "directeur": {
        "nom": "Roche",
        "fonction": "Directrice"
      }
    }
  ],
  "applications": [
    {
      "id": "app-paie",
      "nom_officiel": "Silae Paie",
      "alias": [
        {
          "entite_id": "AGGLO",
          "nom_local": "Portail paie Agglo"
        },
        {
          "entite_id": "VC",
          "nom_local": "Espace paie Ville centre"
        }
      ],
      "editeur": "Silae",
      "si_operants": [
        "si-gestion"
      ],
      "criticite": {
        "niveau": 4,
        "justification": "Production mensuelle des bulletins et virements."
      },
      "disponibilite": {
        "horaires_habituels": "7h-20h",
        "jours": "lundi-dimanche",
        "periodes_critiques": [
          {
            "description": "Edition des paies",
            "mois_debut": 1,
            "mois_fin": 12,
            "jours_mois": [
              25,
              26
            ]
          }
        ]
      },
      "scenarios_concernes": [
        "sce-rw-gestion"
      ],
      "hebergement": {
        "modes": [
          "cloud",
          "dc_propre"
        ]
      },
      "commentaire": "SaaS paie (cloud) + authentification interne en DC propre"
    },
    {
      "id": "app-scada",
      "nom_officiel": "SCADA production eau",
      "alias": [],
      "editeur": "Editeur supervision",
      "si_operants": [
        "si-indus"
      ],
      "criticite": {
        "niveau": 4,
        "justification": "Conduite de la production d'eau potable."
      },
      "scenarios_concernes": [
        "sce-rw-indus"
      ],
      "hebergement": {
        "modes": [
          "dc_propre"
        ]
      },
      "commentaire": "supervision industrielle"
    }
  ],
  "processus_macro": [
    {
      "id": "mac-paie",
      "nom": "Gestion de la paie",
      "description": "Production des elements variables, calcul, validation et virement des paies.",
      "validation": {
        "date": "2026-10-02",
        "validateur": "Direction generale"
      },
      "niveau_sensibilite": 4,
      "typologie": "support"
    },
    {
      "id": "mac-eau",
      "nom": "Production et distribution d'eau potable",
      "description": "Pompage, traitement, distribution, controle qualite.",
      "validation": {
        "date": "2026-10-02",
        "validateur": "Direction generale"
      },
      "niveau_sensibilite": 4,
      "typologie": "realisation"
    },
    {
      "id": "mac-rh",
      "nom": "Gestion des ressources humaines",
      "description": "Processus macro transverse de support, opere par la DRH ; les directions metier s'y appuient via leurs processus locaux (s'appuie_sur).",
      "validation": {
        "date": "2026-10-02",
        "validateur": "Direction generale"
      },
      "niveau_sensibilite": 2,
      "typologie": "support",
      "direction_operante_id": "dir-rh-a"
    }
  ],
  "processus_micro": [
    {
      "id": "mic-paie-a",
      "nom": "Paie entite A",
      "macro_id": "mac-paie",
      "direction_id": "dir-rh-a",
      "priorite_service": "imperatif",
      "typologie": "support",
      "referent_interne": {
        "personne": {
          "nom": "Martin",
          "fonction": "Responsable paie",
          "email": "martin@exemple.fr"
        },
        "date_validation": "2026-11-10",
        "prochaine_revalidation": "2027-11-10"
      },
      "points_contact_usager": [
        {
          "type": "physique",
          "libelle": "Bureau RH, batiment administratif, 2e etage",
          "localisation": "Si\u00e8ge entite A"
        },
        {
          "type": "telephone_portable",
          "libelle": "Portable du service RH (astreinte)"
        }
      ],
      "dependances_applications": [
        {
          "application_id": "app-paie",
          "niveau": 4,
          "justification": "Calcul et edition des bulletins impossibles autrement.",
          "periodes_renforcement": [
            {
              "description": "Edition des paies",
              "mois_debut": 1,
              "mois_fin": 12,
              "jours_mois": [
                25,
                26
              ]
            }
          ]
        }
      ],
      "notes_par_scenario": [
        {
          "scenario_id": "sce-rw-gestion",
          "dependance_tic": 4,
          "valeur": 16,
          "date_calcul": "2026-11-15",
          "modifie_manuellement": false
        }
      ],
      "bibliotheque_procedures": [
        {
          "nom": "Procedure d'export des donnees de paie",
          "statut": "a_creer",
          "reference_document": "Classeur rouge RH, onglet exports",
          "responsable_maj": "Martin",
          "frequence_maj": "Mensuelle, le 24",
          "id": "proc-pca-paie-a-rw-1",
          "scenarios_concernees": [
            "sce-rw-gestion",
            "sce-rw-indus"
          ]
        }
      ],
      "actions_recurrentes": [
        {
          "nom": "Export mensuel des donnees de paie vers PC hors domaine",
          "frequence": "Mensuelle (le 24)",
          "responsable": "Martin",
          "livrable": "Fichier chiffre sur PC hors domaine RH",
          "derniere_execution": "2026-11-14",
          "prochaine_echeance": "2026-12-14",
          "id": "ar-pca-paie-a-rw-1",
          "scenarios_concernees": []
        }
      ]
    },
    {
      "id": "mic-eau-b",
      "nom": "Conduite production eau",
      "macro_id": "mac-eau",
      "direction_id": "dir-eau-b",
      "priorite_service": "imperatif",
      "typologie": "realisation",
      "referent_interne": {
        "personne": {
          "nom": "Peron",
          "fonction": "Chef de centre",
          "telephone": "06 00 00 00 00"
        },
        "date_validation": "2026-11-12",
        "prochaine_revalidation": "2027-11-12"
      },
      "points_contact_usager": [
        {
          "type": "telephone_portable",
          "libelle": "Astreinte exploitation 24/7"
        }
      ],
      "dependances_applications": [
        {
          "application_id": "app-scada",
          "niveau": 4,
          "justification": "Supervision et conduite des organes de production."
        }
      ]
    },
    {
      "id": "mic-rh-a",
      "nom": "Gestion des absences et conges",
      "macro_id": "mac-rh",
      "direction_id": "dir-rh-a",
      "priorite_service": "1_semaine",
      "typologie": "support",
      "dependances_applications": []
    },
    {
      "id": "mic-absences-jur",
      "nom": "Declaration des absences - direction juridique",
      "direction_id": "dir-jur-a",
      "priorite_service": "3_jours",
      "typologie": "support",
      "s'appuie_sur": [
        "mic-rh-a"
      ],
      "dependances_applications": [],
      "macro_id": "mac-rh"
    }
  ],
  "scenarios": [
    {
      "id": "sce-rw-gestion",
      "nom": "Mise en securite du SI de gestion consecutive a un ransomware",
      "type": "ransomware",
      "description": "Ransomware detecte sur le SI de gestion. Mise en securite : coupure des echanges reseaux du SI de gestion, le temps de l'investigation, pour eviter la propagation et preserver les preuves.",
      "postulats": [
        "Messagerie interne indisponible",
        "Gestionnaire de mots de passe interne inaccessible",
        "Acces Internet maintenu depuis les reseaux non compromises",
        "SI industriel, geographique et batimentaire non impactes"
      ],
      "si_impactes": [
        "si-gestion"
      ],
      "sites_impactes": [
        "dc-paris",
        "dc-lyon"
      ],
      "entites_impactees": [
        "AGGLO",
        "VC"
      ],
      "duree_indisponibilite_estimee": {
        "min_jours": 3,
        "max_jours": 21
      },
      "mesures_si_attendues": [
        {
          "nom": "Restauration des sauvegardes saines",
          "description": "Plan de remediation par la direction informatique et ses prestataires.",
          "prerequis_metier": [
            "Listing des applications a retablir en priorite par processus"
          ]
        },
        {
          "nom": "Mise a disposition de PC hors domaine reconfigurees",
          "prerequis_metier": [
            "Donnees exportees a jour",
            "Mots de passe exportes ou memorises"
          ]
        }
      ],
      "tag": "isol_si_gestion_ransom",
      "processus_retenus": [
        "mic-paie-a",
        "mic-rh-a"
      ]
    },
    {
      "id": "sce-rw-indus",
      "nom": "Mise en securite du SI industriel consecutive a un ransomware",
      "type": "ransomware",
      "description": "Ransomware detecte sur le SI industriel. Conduite en mode manuel, SI de gestion maintenu.",
      "postulats": [
        "SI de gestion operationnel : messagerie et gestionnaire de mots de passe disponibles",
        "Postes de gestion disponibles pour piloter la crise",
        "Supervision indisponible jusqu'a remediation"
      ],
      "si_impactes": [
        "si-indus"
      ],
      "sites_impactes": [
        "site-usine-nord"
      ],
      "entites_impactees": [
        "VC"
      ],
      "duree_indisponibilite_estimee": {
        "min_jours": 2,
        "max_jours": 14
      },
      "mesures_si_attendues": [
        {
          "nom": "Analyse forensique et remediation du SI industriel",
          "prerequis_metier": [
            "Dossier papier par installation (plans, configurations)",
            "Procedures de conduite manuelle testees",
            "Releves manuels journaliers des grandeurs de conduite",
            "Moyens de communication hors bande operables"
          ]
        }
      ],
      "tag": "isol_si_indus_ransom"
    },
    {
      "id": "sce-incendie-dc-paris",
      "nom": "Incendie du data center Paris",
      "type": "incendie",
      "tag": "incendie_dc_paris",
      "description": "Incendie dans le DC Paris : tous les SI h\u00e9berg\u00e9s sur ce site sont indisponibles (d\u00e9rivation par localisation d'h\u00e9bergement).",
      "postulats": [
        "DC Lyon reste op\u00e9rationnel",
        "Acc\u00e8s Internet maintenu depuis les r\u00e9seaux non sinistr\u00e9s"
      ],
      "si_impactes": [],
      "sites_impactes": [
        "dc-paris"
      ],
      "entites_impactees": [
        "AGGLO",
        "VC"
      ],
      "duree_indisponibilite_estimee": {
        "min_jours": 5,
        "max_jours": 30
      },
      "mesures_si_attendues": [
        {
          "nom": "Bascule sur le DC de Lyon",
          "prerequis_metier": [
            "Exports \u00e0 jour sur PC hors domaine"
          ]
        }
      ]
    }
  ],
  "plans_continuite": [
    {
      "id": "pca-paie-a-rw",
      "scenario_id": "sce-rw-gestion",
      "statut": "valide",
      "communication": {
        "interne": {
          "reste_operationnel": [
            "Paie calculee et viree aux dates prevues"
          ],
          "plus_operationnel": [
            "Transmission des bulletins numeriques"
          ],
          "modalites_sollicitation": "Accueil RH au siege, portable d'astreinte",
          "referent": {
            "nom": "Durand"
          },
          "suppleant": {
            "nom": "Martin"
          }
        },
        "externe": {
          "reste_operationnel": [
            "Virements aux prestataires"
          ],
          "plus_operationnel": [],
          "modalites_sollicitation": "Standard entite A",
          "referent": {
            "nom": "Durand"
          }
        }
      },
      "revue_dg": {
        "date": "2026-11-20",
        "validateur": "Direction generale",
        "valide": true,
        "commentaire": "Revu en comite de direction."
      },
      "processus_ids": [
        "mic-paie-a"
      ],
      "par_processus": {
        "mic-paie-a": {
          "activites": [
            {
              "nom": "Collecte des elements variables",
              "mode": "degradee",
              "application_ids": [
                "app-paie"
              ]
            },
            {
              "nom": "Edition et virement des paies",
              "mode": "maintenue",
              "application_ids": [
                "app-paie"
              ]
            },
            {
              "nom": "Transmission des bulletins aux agents",
              "mode": "arrete",
              "duree_arret_min_jours": 10,
              "urgence_retablissement": 2
            }
          ],
          "procedures_mobilisees": [
            "proc-pca-paie-a-rw-1"
          ],
          "actions_mobilisees": [
            "ar-pca-paie-a-rw-1"
          ],
          "blocs_complementaires": [
            {
              "id": "bloc-pca-paie-a-rw-fichiers_exportes",
              "type": "fichiers_exportes",
              "titre": "Fichiers \u00e0 exporter",
              "actif": true,
              "champs": [
                {
                  "cle": "Listing agents",
                  "valeur": "Matricule, nom, service, IBAN masque \u2014 CSV \u2014 Mensuelle \u2014 PC hors domaine RH \u2014 Martin"
                }
              ]
            },
            {
              "id": "bloc-pca-paie-a-rw-mots_de_passe",
              "type": "mots_de_passe",
              "titre": "Mots de passe",
              "actif": true,
              "champs": [
                {
                  "cle": "Silae Paie",
                  "valeur": "export \u2014 KeePass direction \u2014 Durand"
                }
              ]
            },
            {
              "id": "bloc-pca-paie-a-rw-pc_hors_domaine",
              "type": "pc_hors_domaine",
              "titre": "PC hors domaine",
              "actif": true,
              "champs": [
                {
                  "cle": "PC-RH-01 (Martin)",
                  "valeur": "Bureau RH, coffre ferme \u2014 LibreOffice, lecteur PDF, pas de domaine \u2014 Exports mensuels de paie"
                }
              ]
            },
            {
              "id": "bloc-pca-paie-a-rw-autre",
              "type": "autre",
              "titre": "Relocalisation des agents (si site indisponible)",
              "actif": false,
              "champs": []
            }
          ]
        }
      }
    }
  ],
  "actions": [
    {
      "id": "act-1",
      "descriptif": "Rediger la procedure d'export des donnees de paie et la deposer au classeur rouge RH.",
      "type": "construction",
      "processus_id": "mic-paie-a",
      "plan_id": "pca-paie-a-rw",
      "referent": {
        "nom": "Martin"
      },
      "acteur": "RSSI",
      "date_cible": "2026-11-30",
      "statut": "en_cours",
      "recurrence": {
        "frequence": "Ponctuelle puis revalidation annuelle",
        "relances": [
          {
            "delai_jours": 7,
            "canal": "notification_locale"
          }
        ]
      }
    },
    {
      "id": "act-2",
      "descriptif": "Challenger la definition du plan de continuite paie avec le referent interne.",
      "type": "revalidation",
      "processus_id": "mic-paie-a",
      "acteur": "RSSI",
      "date_cible": "2027-11-10",
      "statut": "a_faire",
      "recurrence": {
        "frequence": "Annuelle",
        "relances": [
          {
            "delai_jours": 30,
            "canal": "email"
          }
        ]
      }
    }
  ],
  "utilisateurs": [
    {
      "id": "usr-rssi",
      "nom": "Anthony GUILLERM",
      "email": "anthony.guillerm@exemple.fr",
      "role": "rssi"
    },
    {
      "id": "usr-board-vc",
      "nom": "Membre du board Ville centre",
      "email": "board-vc@exemple.fr",
      "role": "board",
      "entites_autorisees": [
        "VC"
      ]
    },
    {
      "id": "usr-dir-eau",
      "nom": "Le Goff",
      "email": "legoff@exemple.fr",
      "role": "directeur",
      "directions_autorisees": [
        "dir-eau-b"
      ]
    }
  ]
};
