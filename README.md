# EPR Manager

Socle de la plateforme de gestion de l’organisation Ensemble – PROGRÈS – RÉUSSITE.

## Technologies

- Next.js 15 avec App Router
- TypeScript
- Tailwind CSS
- React

## Démarrage local

```bash
npm install
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000).

## Vérification TypeScript

```bash
npm run typecheck
```

## Tests unitaires

```bash
npm run test:unit
```

## Autorisations

Le contrôle des permissions refuse l’accès par défaut. Les rôles et les droits sont vérifiés dans un périmètre et une période
donnés ; l’héritage vers les sous-périmètres est désactivé sauf activation explicite sur l’attribution et le droit. Un refus
applicable prévaut sur une autorisation. La matrice des droits par rôle et par module reste à valider avant son branchement
aux services métier et à Supabase RLS.

Règle financière initiale : l’Organisateur général peut enregistrer une collecte en attente ; le Trésorier général la valide et
émet le reçu officiel. Le Trésorier peut aussi enregistrer les paiements qu’il collecte. Ces droits sont limités à l’édition ; ils
n’accordent pas à l’Organisateur de droits sur les dépenses, remboursements ou clôtures.

La matrice financière donne à l’Organisateur un droit limité à l’enregistrement provisoire des paiements ; seul le Trésorier
valide ces paiements, émet les reçus officiels et enregistre ses propres encaissements. Le Président et le Secrétaire général
ont chacun un droit distinct d’approbation des dépenses, tandis que le Trésorier peut exécuter une dépense déjà approuvée.
L’application serveur doit obligatoirement vérifier et tracer les deux accords écrits avant exécution : une permission
individuelle ne constitue pas à elle seule une co-approbation. Le Vice-président dispose d’un accès de consultation et
d’inspection sans droit d’écriture. La clôture suit Trésorier (préparation), SG (vérification), VP (inspection), Président
(examen) ; remboursements, seuils et verrouillage restent à confirmer.

Pour les rôles, l’Organisateur général peut attribuer et révoquer les rôles opérationnels `ENC_I`, `ENC_E` et `COL` dans ses
projets et éditions. Le Président et le Secrétaire général gèrent les rôles institutionnels et le rôle privilégié
`ADMIN_TECH`. Les rôles `MEM`, `PAR` et `STU` relèvent de parcours d’adhésion ou de rattachement dédiés, pas de cette
matrice d’attribution. Les héritages de périmètre restent soumis aux règles générales ci-dessus.

La matrice initiale du domaine projets autorise l’Organisateur général à créer des projets/éditions, préparer leur lancement,
gérer les ajustements courants et préparer les clôtures ou demandes de réouverture. Les changements majeurs et transitions
d’édition nécessitent un vote du bureau ; les droits de vote ne permettent pas à un membre seul d’exécuter la transition. Le
quorum, les majorités et l’autorité exacte de validation des transitions restent à définir avant leur implémentation.

La matrice initiale de gouvernance réserve au Secrétaire général la préparation et l’administration des réunions et des
procès-verbaux. Les rôles du bureau peuvent consulter les informations de gouvernance, proposer des décisions et participer
aux délibérations. Le droit de voter reste refusé tant que l’électorat n’est pas défini. Aucun rôle n’obtient seul le droit de
valider un procès-verbal ou d’administrer un scrutin ; l’accès aux dossiers disciplinaires et aux résultats individuels de vote
reste refusé par défaut. Les règles de scrutin, la validation des PV et les personnes habilitées à consulter les dossiers
disciplinaires doivent être confirmées avant leur implémentation.

Dans le domaine Élèves, l’Organisateur général peut consulter et gérer les inscriptions à l’édition exacte. Un parent peut
initier une demande de rattachement, mais cela ne révèle aucune donnée sur un élève ; la consultation parentale reste bloquée
tant que le lien vérifié et les autorisations de l’édition ne sont pas contrôlés par une règle relationnelle dédiée côté serveur et
RLS. Aucun droit de recherche libre par numéro d’inscription n’est accordé.

Dans le domaine Pédagogie, les encadreurs internes et externes peuvent gérer exercices/corrections et saisir des résultats
uniquement dans leur groupe affecté ; l’Organisateur général peut gérer le programme, valider les résultats et en autoriser la
publication dans l’édition. Le parent ne reçoit aucun accès aux résultats via cette matrice seule : rattachement vérifié,
publication active et contrôle RLS restent obligatoires. L’accès aux difficultés pédagogiques est limité aux encadreurs affectés ;
les règles de calcul, le validateur et les personnes pouvant autoriser la publication restent à confirmer.

Dans le domaine RH, l’Organisateur général gère les dossiers et affectations des encadreurs, les remplacements, les campagnes
d’évaluation et les propositions de rémunération externe, dans le périmètre projet/édition/groupe. Les encadreurs ne consultent
que leurs affectations actives ; les affectations des encadreurs internes comme externes doivent avoir une date de fin. Une
proposition de rémunération n’autorise ni approbation ni paiement. Les plaintes et dossiers RH restent refusés par défaut tant
qu’un contrôle d’accès individuel au dossier et une exclusion des conflits d’intérêts ne sont pas définis.

Dans le domaine Présences, les membres du bureau peuvent lire et enregistrer le pointage dans le périmètre exact de l’édition
ou du groupe. Les encadreurs affectés peuvent consulter le pointage de leur groupe, sans droit de correction ou de validation
implicite. La validation des justificatifs, les corrections après clôture et le rattachement d’un justificatif parental à un enfant
restent bloqués jusqu’à définition des règles et vérification relationnelle côté serveur/RLS. Les corrections doivent conserver
leur motif et les anciennes/nouvelles valeurs ; aucun pointage ne déclenche seul une sanction.

Dans le domaine Communication, le bureau peut créer des sujets internes et des annonces ciblées ; les encadreurs affectés
peuvent lire et répondre sans créer de sujet ni modérer. La modération et la gestion des fils sont réservées à l’Organisateur,
au Président et au Secrétaire général, avec historique conservé. Les parents disposent uniquement du dépôt administratif et
du suivi de leurs propres demandes ; aucune messagerie directe parent-encadreur n’est permise. L’attribution des demandes à
un agent doit être vérifiée côté serveur : la liste des agents habilités et le traitement des signalements sensibles restent à
définir.

Dans le domaine Documents, les documents résident dans un stockage privé et les liens métier ne remplacent jamais le contrôle
d’accès. Le Secrétaire général et l’Organisateur peuvent déposer/classer les documents de leur périmètre ; les encadreurs
peuvent déposer des pièces liées à leurs activités affectées. La validation est distincte du dépôt. Les documents financiers
sont limités aux acteurs financiers et institutionnels habilités. Les droits de lecture parentale et l’émission d’URL signées
ne sont pas accordés par la matrice seule : ils exigent une vérification relationnelle et d’autorisation côté serveur, un lien
temporaire, ainsi que les contrôles de fichier requis.

Dans le domaine Notifications, chaque utilisateur peut consulter ses notifications, gérer ses préférences et ses abonnements
push uniquement pour son propre compte ; cette propriété doit être vérifiée côté serveur/RLS. L’envoi relève des événements
métier authentifiés et idempotents, jamais d’un droit utilisateur de diffusion. Les alertes urgentes ne sont pas retardées par
les heures silencieuses. SMS/WhatsApp restent désactivés tant que fournisseurs, secrets et coûts ne sont pas approuvés ; les
préférences personnelles ne peuvent pas activer un canal externe.

Dans le domaine Audit, la matrice de départ réserve la consultation et la revue des journaux au Président, au Secrétaire
général et au Vice-président, selon leur mandat. Aucun d’eux ne peut modifier, supprimer ou exporter les traces depuis cette
matrice ; l’administration technique ne donne pas de lecture métier automatique. L’export de preuves, la conservation et
l’accès aux événements les plus sensibles doivent être définis avant l’implémentation. Les journaux ne doivent jamais
contenir de secrets d’authentification.

La matrice consolidée agrège les droits des domaines validés pour les périmètres de travail fournis. Elle déduplique les
entrées et vérifie les contradictions allow/deny. Gouvernance, responsables légaux, mineurs et matrice finale des actions
sensibles sont arbitrés. Des seuils financiers provisoires sont proposés pour l’ERD, mais restent non appliqués au runtime jusqu’à confirmation explicite. Aucun schéma SQL, aucune migration et
aucune règle RLS ne doivent être produits tant que ces décisions ne sont pas arbitrées. Les cinq D0 sont désormais arbitrés pour la phase de conception ; les seuils financiers restent des propositions provisoires non appliquées au runtime.

Dans le domaine Synchronisation, une opération hors ligne n’est acceptée que si l’appareil est autorisé, non révoqué et
rattaché à l’utilisateur authentifié, si son UUID client est valide, et si le serveur confirme à nouveau le droit et le
périmètre exacts de l’opération. Le lot initial hors ligne est limité au pointage et à l’enregistrement provisoire des
paiements ; les droits sensibles, décisions et résultats publiés ne sont jamais synchronisés par écrasement. Cette vérification
ne remplace pas l’idempotence persistante (contrainte unique/transaction côté serveur), la résolution historisée des conflits
ou la purge du cache d’un appareil révoqué, qui restent à implémenter.

Workflows métier initiaux : le cycle de l’édition passe par brouillon, préparation, active, suspendue, terminée en attente de
clôture, clôturée et archivée. Les transitions collectives exigent un vote de bureau ; une clôture reste bloquée tant qu’une
avance est non liquidée ou qu’une pièce de clôture manque. Les dépenses exigent un motif, une pièce justificative et deux
accords écrits distincts, du Président et du Secrétaire général, avant toute exécution par le Trésorier. Les modèles sont
documentés dans [project-workflow.ts](/home/landry/projet/epr-manager/src/modules/authorization/domain/project-workflow.ts)
et [expense-workflow.ts](/home/landry/projet/epr-manager/src/modules/authorization/domain/expense-workflow.ts).

Les workflows opérationnels suivants sont également définis dans
[operational-workflows.ts](/home/landry/projet/epr-manager/src/modules/authorization/domain/operational-workflows.ts) :
inscription avec contrôle anti-doublon, pièces et groupe compatible ; rattachement parent soumis à une vérification
sécurisée et administrative ; paiement provisoire avec clé d’idempotence puis rapprochement et reçu ; justificatif d’absence
soumis par un responsable vérifié puis décidé motivément par un acteur habilité.

Le premier lot relationnel documenté couvre Core, Identity, Projects et Students dans
[relational-model.ts](/home/landry/projet/epr-manager/src/modules/authorization/domain/relational-model.ts). Il distingue les
UUID techniques, les références métier uniques dans leur périmètre, les relations explicites N–N et les sources de vérité.
La migration du premier lot est créée dans le dossier Supabase, mais aucune base locale ou distante n’a été modifiée. Docker n’est pas disponible dans cet environnement, donc l’exécution PostgreSQL locale de cette migration reste à faire sur une instance Supabase démarrée.

Le second lot relationnel couvre Pedagogy, HR, Attendance et Finance. Il sépare les résultats individuels, affectations
bornées, historiques de présence/RH et opérations financières. `finance.financial_transaction` reste la seule source de
vérité des mouvements ; paiement, dépense et reçu sont des objets métier reliés explicitement. Les suppressions physiques
restent interdites sur les données historiques et financières.

Le lot relationnel final couvre Governance, Communication, Documents, Notifications, Audit et Sync. Les procès-verbaux,
messages et documents sont versionnés ; les participations aux scrutins secrets restent séparées du choix. La livraison
notificationnelle passe par une outbox transactionnelle, les appareils/outils hors ligne par des opérations UUID et conflits
historiques, tandis que les journaux d’audit restent non supprimables selon cette modélisation. Ce dernier registre doit
encore être confronté aux D0, puis transformé en ERD/contraintes avant toute migration.

Décision provisoire — Mineurs : dossiers actifs conservés 1 an après dernière activité et archives 3 ans, en attendant
l’avis juridique définitif. L’anonymisation suit une vérification finale ; la suppression physique reste interdite pour
finance, gouvernance et audit, et limitée aux données non historiques hors obligations légales. Les accès sont réservés
au bureau, aux encadreurs affectés et au responsable actif vérifié. La politique est implémentée dans
[minor-data-policy.ts](/home/landry/projet/epr-manager/src/modules/authorization/domain/minor-data-policy.ts).

Décision confirmée — Responsables légaux : un seul responsable légal actif par enfant. Aucun changement n’est autorisé
pendant un désaccord ; une preuve officielle ou une invitation sécurisée approuvée est requise pour remplacer le responsable.
La révocation intervient après avis du Secrétariat général, sans effacer l’historique. Ces règles restent à confronter à
l’avis juridique avant production.

Décision confirmée — Gouvernance : quorum ordinaire et renforcé à deux tiers des membres du bureau ; majorité absolue des
membres présents ; abstentions comptées dans le quorum mais non dans les voix exprimées ; voix prépondérante du Président
en cas d’égalité ; discipline soumise au vote du bureau après procédure contradictoire ; destitution à deux tiers des voix
expresses. Ces règles sont implémentées dans [governance-voting.ts](/home/landry/projet/epr-manager/src/modules/authorization/domain/governance-voting.ts).

Décision confirmée — Actions sensibles : validation opérationnelle par l’Organisateur, validation institutionnelle par
Président/Secrétaire général, publication pédagogique après autorisation de l’Organisateur, exports réservés à l’Organisateur,
Président et Secrétaire général, administration technique sans droit métier par défaut avec élévation temporaire approuvée
en cas d’incident.

Décision provisoire — Finances : aucun seuil numérique n’est fixé tant qu’un plan financier n’existe pas. Une dépense
urgente exige les accords écrits du Président et du Secrétaire général, puis l’exécution par le Trésorier et l’information
ultérieure du bureau. L’Organisateur général ne peut ni approuver, ni exécuter, ni clôturer une dépense. La politique est
implémentée dans [finance-threshold-policy.ts](/home/landry/projet/epr-manager/src/modules/authorization/domain/finance-threshold-policy.ts).

Les contraintes critiques et la première spécification RLS sont enregistrées dans
[rls-design.ts](/home/landry/projet/epr-manager/src/modules/authorization/domain/rls-design.ts). Elles couvrent les unicités
par périmètre, la séparation choix/participation du vote secret, l’interdiction de modifier directement les mouvements
financiers ou les journaux d’audit, le rattachement parent vérifié, l’affectation active des encadreurs et l’idempotence hors
ligne. Cette spécification reste avant SQL : elle n’exécute aucune migration tant que l’ERD détaillé n’est pas validé.

Le troisième lot SQL réversible couvre Finance, Communication, Documents, Notifications, Audit et Sync dans [20261127180000_03_finance_communication_documents_notifications_audit_sync.sql](supabase/migrations/20261127180000_03_finance_communication_documents_notifications_audit_sync.sql), avec son rollback dans [20261127180000_03_finance_communication_documents_notifications_audit_sync.down.sql](supabase/rollback/20261127180000_03_finance_communication_documents_notifications_audit_sync.down.sql). Il contient le journal financier central, paiements/reçus/dépenses/remboursements/avances, fils et demandes parentales, fichiers privés et versions, outbox, audits immuables et opérations d’appareil hors ligne. Les mutations financières directes, suppressions d’audit et accès hors propriété sont refusés par RLS.

Le second lot SQL réversible couvre Governance, Pedagogy, HR et Attendance dans [20261127171000_02_governance_pedagogy_hr_attendance.sql](supabase/migrations/20261127171000_02_governance_pedagogy_hr_attendance.sql), avec son rollback dans [20261127171000_02_governance_pedagogy_hr_attendance.down.sql](supabase/rollback/20261127171000_02_governance_pedagogy_hr_attendance.down.sql). Il comprend réunions/PV/votes/discipline, évaluations, affectations encadreurs, séances, présences, justificatifs et historiques. Les dossiers disciplinaires sont refusés par défaut.

Le premier lot SQL réversible est dans [20261127170000_01_core_identity_projects_students.sql](supabase/migrations/20261127170000_01_core_identity_projects_students.sql), avec son rollback dans [20261127170000_01_core_identity_projects_students.down.sql](supabase/rollback/20261127170000_01_core_identity_projects_students.down.sql). Il couvre Core, Identity, Projects et Students : clés UUID, références métier, rattachement parent, contraintes de validité, RLS initiale et données temporaires. La migration n’est pas encore appliquée à une base distante.

Les scripts de rollback sont conservés dans `supabase/rollback/` et ne sont pas exécutés automatiquement par Supabase CLI.

## Tests RLS Supabase

Après démarrage de Supabase, un seed reproductible charge une organisation, cinq profils de démonstration,
un élève, son responsable vérifié et une édition. Les tests pgTAP positifs/négatifs sont dans
[supabase/tests/rls_first_lot.test.sql](supabase/tests/rls_first_lot.test.sql). Ils peuvent être exécutés avec :

```bash
npm run db:reset
npm run db:test
```

Les tests vérifient notamment qu’un parent ne voit que son enfant lié, qu’un membre ordinaire ne voit aucun dossier élève
et qu’un président peut lire les profils du périmètre organisationnel.

## Espaces par rôle

Après connexion, `/dashboard` présente les rôles et périmètres encore valides du compte. Si un seul contexte est disponible,
l’utilisateur entre directement dans son espace ; sinon, il choisit explicitement le rôle et le périmètre à ouvrir.
`/dashboard/space` vérifie de nouveau cette attribution avant d’afficher un accueil et une navigation propres au rôle.
Les parcours non encore développés sont signalés et ne sont pas présentés comme des liens actifs. Les pages métier et RLS
restent responsables de contrôler chaque lecture et écriture ; la sélection d’un espace n’ajoute aucun droit.

La spécification enrichie de réalisation, les parcours et les critères d’acceptation sont décrits dans
[EPR_Manager_Specification_Approfondie_Realisation_Ecrans_ILLUSTREE.pdf](EPR_Manager_Specification_Approfondie_Realisation_Ecrans_ILLUSTREE.pdf).
Le document de conception initial [EPR_Manager_Conception_Detaillee_Ecrans_Par_Espace.pdf](EPR_Manager_Conception_Detaillee_Ecrans_Par_Espace.pdf)
reste une référence complémentaire pour les intentions visuelles.
Le socle d’authentification comprend `/login`, `/auth/callback`, `/auth/signout` et le middleware qui protège `/dashboard`.

### Présidence

L’espace organisationnel de la Présidence couvre les parcours PRE-01 à PRE-05 : tableau de bord (`/dashboard/presidency`), dossiers d’arbitrage (`/dashboard/presidency/cases`), gouvernance (`/dashboard/presidency/governance`), projets et éditions (`/dashboard/presidency/projects`) et supervision financière (`/dashboard/presidency/reports`). Les listes et indicateurs reposent sur les lignes accessibles via RLS ; si une source échoue, aucun indicateur partiel n’est présenté. Les opérations d’arbitrage passent par des RPC contrôlées côté serveur, avec historique, audit et notifications ; les décisions du bureau restent consultées sans validation individuelle par la Présidence. Les rapports sont limités aux données disponibles et ne constituent pas un budget.

La migration locale [20261128102000_11_presidency_workflows.sql](supabase/migrations/20261128102000_11_presidency_workflows.sql) ajoute le registre des dossiers d’arbitrage, les workflows et les droits de lecture nécessaires ; son rollback est dans [20261128102000_11_presidency_workflows.down.sql](supabase/rollback/20261128102000_11_presidency_workflows.down.sql). Elle a été appliquée au projet Supabase lié avec les migrations suivantes. Pour la tester localement, démarrer Supabase puis exécuter `npm run db:reset`.

### Vice-présidence

L’espace Vice-présidence couvre les parcours VP-01 à VP-04 pour une édition attribuée au rôle `VP` : tableau d’inspection (`/dashboard/vice-presidency`), détail recette/dépense et justificatifs, avances et budgets (`/dashboard/vice-presidency/advances`), historique des constats (`/dashboard/vice-presidency/history`). Les transactions restent en lecture seule ; les constats et demandes d’explication utilisent un workflow séparé, idempotent, notifié et audité, sans modifier la comptabilité. Un destinataire peut répondre via `/dashboard/inspection-response` ; l’accès est vérifié par RLS et RPC.

Les listes d’opérations sont plafonnées à 100 lignes, les avances/budgets à 200, l’historique à 200 dossiers. Les exports CSV sont bornés et neutralisent les formules. Le modèle de lignes budgétaires est un read model local consultable par VP et TG ; aucun budget n’est inventé et l’espace VP ne permet pas de le créer ou de l’autoriser. Les champs d’échéance et de reliquat des avances sont facultatifs tant que les données ne sont pas renseignées. Les pièces utilisent des liens signés de courte durée et sont liées à l’édition de l’avance/dépense par RLS.

La migration locale [20261128103000_12_vice_presidency_inspections.sql](supabase/migrations/20261128103000_12_vice_presidency_inspections.sql) ajoute les lectures, le read model budgétaire et le registre d’inspection ; son rollback est [20261128103000_12_vice_presidency_inspections.down.sql](supabase/rollback/20261128103000_12_vice_presidency_inspections.down.sql). Elle a été appliquée au projet Supabase lié.

### Secrétariat général

L’espace Secrétariat général couvre les parcours SG-01 à SG-06 : tableau de bord, réunions, procès-verbaux, décisions, demandes administratives et archives institutionnelles. Les mutations passent par des RPC idempotentes, avec historique, audit et notifications. Les PV sont versionnés ; une version validée est immuable et une sortie imprimable/PDF est disponible depuis l’écran SG-03.

SG-06 permet au rôle `SG` de créer un document interne ou restreint, déposer PDF/JPEG/PNG jusqu’à 10 Mo, ajouter une nouvelle version, classer/restreindre/archiver un document et ouvrir un lien signé de courte durée. Les catégories `finance`, `hr` et `discipline` restent hors du périmètre SG. Les versions conservent leur chemin privé, leur taille, leur type MIME et leur empreinte SHA-256. La migration locale [20261128104000_13_secretariat_workflows.sql](supabase/migrations/20261128104000_13_secretariat_workflows.sql) contient les tables d’événements, les RPC et les politiques RLS associées ; son rollback est [20261128104000_13_secretariat_workflows.down.sql](supabase/rollback/20261128104000_13_secretariat_workflows.down.sql). Elle a été appliquée au projet Supabase lié.

### Trésorerie générale

L’espace Trésorerie couvre TG-01 à TG-07 sous `/dashboard/treasury` : pilotage, enregistrement/rapprochement des paiements et reçus imprimables, exécution des dépenses, avances, consultation/export des budgets et circuit de clôture. L’enregistrement d’un paiement reste provisoire ; le reçu officiel n’est émis qu’au rapprochement. L’exécution d’une dépense exige les accords écrits du Président et du Secrétaire général, deux personnes distinctes et un montant approuvé identique ; la preuve d’exécution est tracée. Les avances ne peuvent être versées que si elles sont autorisées ; la liquidation exige que dépenses justifiées et reliquat retourné égalent l’avance, et le retour est une transaction séparée.

Les accords financiers et étapes de clôture sont accessibles aux rôles concernés sur l’édition exacte. Les clôtures suivent TG → SG → VP → Présidence et calculent un état à partir du journal, sans verrouillage comptable. Les budgets restent en lecture/export des enveloppes actives existantes ; aucun montant ni seuil n’est créé ici. Les remboursements de paiements restent désactivés tant que leurs règles ne sont pas confirmées. Les références textuelles restent disponibles et les rôles TG peuvent aussi téléverser des justificatifs PDF/JPEG/PNG (10 Mo maximum) pour les dépenses, avances et clôtures. Les fichiers restent dans le bucket privé ; leur consultation requiert un rôle autorisé sur la même édition et passe par un lien signé de courte durée.

La migration locale [20261128105000_14_treasury_workflows.sql](supabase/migrations/20261128105000_14_treasury_workflows.sql) ajoute les champs financiers, événements audités, rapprochements, approbations, avances régularisées, clôtures et politiques RLS ; son rollback est [20261128105000_14_treasury_workflows.down.sql](supabase/rollback/20261128105000_14_treasury_workflows.down.sql). La migration [20261128110000_15_treasury_evidence.sql](supabase/migrations/20261128110000_15_treasury_evidence.sql) ajoute le rattachement et le téléversement sécurisé des pièces ; son rollback refuse de supprimer des justificatifs déjà liés. La migration [20261128111000_16_fix_treasury_reconciliation.sql](supabase/migrations/20261128111000_16_fix_treasury_reconciliation.sql) puis [20261128112000_17_fix_treasury_receipt_scope.sql](supabase/migrations/20261128112000_17_fix_treasury_receipt_scope.sql) corrigent les ambiguïtés de nom détectées par le lint SQL. Les migrations 14 à 16 sont appliquées au projet Supabase lié ; la migration 17 est en attente d’autorisation avant application.

## Inscriptions membres

La page publique `/inscription` permet de déposer une demande d’adhésion. La demande passe par `soumise`,
`en_verification`, puis `approuvee` ou `rejetee`. Seul l’Organisateur général peut examiner et approuver la demande
dans `/dashboard/members` ; l’approbation envoie un lien Supabase Auth à l’adresse de la demande. Après confirmation
de cette adresse, le callback associe le compte, crée son profil et attribue le rôle `MEM`. Le rejet exige un motif
explicite. Aucun profil ni rôle membre n’est créé avant l’activation du compte.

## Projets & éditions

Le tableau `/dashboard/projects` liste les projets et éditions accessibles par RLS. L’Organisateur général peut créer un
projet à l’échelle de son organisation ; un Organisateur attribué au périmètre projet peut ensuite créer une édition en
brouillon. Les politiques d’écriture et de lecture correspondantes sont dans
[20261127184000_06_project_creation_policies.sql](supabase/migrations/20261127184000_06_project_creation_policies.sql).
Les transitions d’état d’une édition restent soumises au workflow et aux décisions du bureau.

## Élèves & inscriptions

La page `/dashboard/students` affiche uniquement les dossiers autorisés par RLS. L’Organisateur affecté à une édition
peut créer un brouillon d’inscription pour un élève déjà enregistré dans la même organisation. Le brouillon reste hors
validation tant que le doublon, les pièces obligatoires et la compatibilité du groupe ne sont pas confirmés. Les politiques
correspondantes sont dans
[20261127185000_07_student_registration_creation.sql](supabase/migrations/20261127185000_07_student_registration_creation.sql).

## Pédagogie

La page `/dashboard/pedagogy` affiche les évaluations accessibles selon les rôles et périmètres actifs. L’Organisateur
peut préparer une évaluation en brouillon dans une édition et un groupe autorisés. La saisie des résultats reste réservée
aux encadreurs affectés au groupe, tandis que la publication n’est pas accordée par cette opération. Les politiques sont
dans [20261127186000_08_pedagogy_assessment_creation.sql](supabase/migrations/20261127186000_08_pedagogy_assessment_creation.sql).

## Présences

La page `/dashboard/attendance` permet aux rôles du bureau habilités de planifier une séance, l’ouvrir, enregistrer les
pointages autorisés puis la clôturer dans une édition exacte. Les encadreurs peuvent consulter leurs groupes affectés, mais
les corrections, justificatifs, validations après clôture et modifications historiques restent bloqués par les règles
confirmées. Les politiques d’écriture sont dans
[20261127187000_09_attendance_recording.sql](supabase/migrations/20261127187000_09_attendance_recording.sql).

## Finance

La page `/dashboard/finance` permet au Trésorier ou à l’Organisateur autorisé d’enregistrer un paiement provisoire pour
une inscription active. La fonction atomique vérifie l’édition et le rôle, crée le mouvement et le paiement avec une clé
d’idempotence, sans émettre de reçu. Le rapprochement et le reçu officiel restent réservés au workflow financier séparé.
La migration est [20261128101000_10_provisional_payment_recording.sql](supabase/migrations/20261128101000_10_provisional_payment_recording.sql).

## Intégration Supabase

Installer Docker ou Podman avec le moteur démarré, puis exécuter dans [epr-manager](/home/landry/projet/epr-manager) :

```bash
npm run db:start
npm run db:reset
npm run db:status
```

Après `db:status`, copier les valeurs locales dans `.env.local` à partir de [.env.example](.env.example). Les scripts
n’enregistrent aucune clé distante et aucune migration n’est appliquée sans démarrage explicite de Supabase. Les migrations
locales sont appliquées dans l’ordre par `supabase db reset`; `npm run db:push` sert uniquement à pousser les migrations vers
un projet lié explicitement.

Configurer `NEXT_PUBLIC_EPR_ORGANIZATION_ID` avec l’UUID de l’organisation active et `SUPABASE_SERVICE_ROLE_KEY`
avec la clé service-role du projet. Cette dernière est réservée au serveur et ne doit jamais être exposée au navigateur.
Dans Supabase Auth, activer la confirmation des emails et autoriser l’URL de redirection de l’application suivie de
`/auth/callback` (en local, par exemple `http://localhost:3000/auth/callback`). Les demandes approuvées reçoivent un lien
de connexion/activation ; l’activation peut aussi être redemandée sur `/inscription/activer`.

Le client navigateur est disponible dans [client.ts](src/lib/supabase/client.ts) et le client serveur dans
[server.ts](src/lib/supabase/server.ts). Le schéma `public` reste séparé des 16 schémas métier configurés dans
[supabase/config.toml](supabase/config.toml).

Une porte de préparation est disponible dans
[design-readiness.ts](/home/landry/projet/epr-manager/src/modules/authorization/domain/design-readiness.ts). Elle bloque
l’ERD, la RLS et les migrations tant que des arbitrages D0 restent ouverts. Ils sont désormais résolus pour la conception. Les workflows peuvent continuer à être
précisés sans contredire les décisions institutionnelles non confirmées.
