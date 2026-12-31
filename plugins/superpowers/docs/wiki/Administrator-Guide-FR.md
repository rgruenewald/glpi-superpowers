# Guide d’administration

[Accueil](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Installation](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-FR) · [Guide d’utilisation](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-FR) · [Dépannage](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-FR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Administratorhandbuch-DE) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-PT-BR)

Ce guide technique décrit la configuration de **GLPI Superpowers 4.x** pour les administrateurs de GLPI 12.0.x (PHP ≥ 8.3).

---

Le plugin utilise la langue choisie dans vos préférences GLPI. Il est disponible en français, en allemand, en anglais, en espagnol, en italien et en portugais du Brésil. Pour les autres langues, il utilise l’anglais. Aucun réglage supplémentaire n’est nécessaire dans le plugin.

## Configurer les modules

Avec le droit `UPDATE` sur la configuration, ouvrez **Configuration → Plugins → GLPI Superpowers** (`front/config.php`). À la première installation, les **huit modules** sont **désactivés**.

![Sept modules, seul Ticket Workspace est actif](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/module-hub-en.png)

- Cliquez sur une vignette pour configurer ses options. Son interrupteur active ou désactive immédiatement le module.
- La désactivation suspend les points d’accroche et l’interface du module, mais conserve tous les paramètres. Rechargez les pages ouvertes dans le navigateur après toute modification des modules.
- **Configuration requise** signifie que le module est désactivé. Activer une vue, une fonction de navigation ou la personnalisation de l’identité visuelle active le module correspondant si toutes les conditions sont réunies.
- Activer le mini-tableau de bord suffit à activer l’espace de travail des tickets. Désactiver le module dans la vue d’ensemble ne modifie pas le réglage global du tableau de bord GLPI.
- Modifier des fonctions existantes ou des profils ne suffit pas à activer un module. Utilisez l’interrupteur dans la vue d’ensemble des modules. Sur les pages de détail, vous pouvez aussi sélectionner **Actif** ou **Inactif** à côté du titre.
- Si vous choisissez une fonction sans profil associé, la liste des profils s’ouvre. Sélectionner le premier profil enregistre les deux choix ensemble. Le retrait du dernier profil exige une confirmation : la fonction revient au mode GLPI standard ou le module se désactive s’il ne reste aucune fonction utilisable.
- La sélection des profils détermine **uniquement la disponibilité de l’interface**. Elle n’accorde aucun droit GLPI sur les tickets, les entités ou les recherches.

### Performances

Sur la page d’accueil et la liste des tickets, GLPI regroupe les mises à jour en attente lorsque le tableau de bord redevient visible. Activez le rafraîchissement automatique dans GLPI comme d’habitude. Le chargement initial, les actions manuelles et la recherche restent inchangés.

Si vous changez de profil ou d’entité dans un autre onglet, rechargez cette page. Le nouveau profil peut ne pas avoir accès au tableau de bord précédent.

**Liste des tickets Workspace : intervalle après une minute d’inactivité (secondes)**: La valeur par défaut est de 15 secondes. Avec 30, 60 ou 120 secondes, la liste (recherches enregistrées comprises) vérifie si une actualisation est due au retour dans l’onglet ou au déplacement du pointeur. La modification et la sélection suspendent toujours l’actualisation. Avec ces intervalles plus longs, l’actualisation est aussi suspendue lorsque les résultats ont le focus clavier. La section active dépliée du menu vertical ne suffit pas à la suspendre.

Si l’agrandissement de la fenêtre ouvre automatiquement la barre latérale de Workspace, celle-ci ne demande les recherches de tickets enregistrées qu’une seule fois. GLPI compte les résultats comme d’habitude.

Le diagnostic vérifie PHP OPcache et le mode débogage de la session. La mesure locale facultative couvre aussi les détails des tickets, la recherche globale et la base de connaissances. Mesurer localement le chargement pour tous les utilisateurs. Une fois le module actif, rechargez l’accueil et ouvrez « Chargement » en bas de page (administrateurs uniquement). Aucun stockage ni envoi.

Les deux durées partent du début de la navigation. Ne les additionnez pas. Le décompte inclut les fichiers en cache et peut être incomplet. Ces valeurs ne disent pas quand la page est devenue utilisable. Comparez plusieurs rechargements de la même page avec le même profil et un cache comparable. La désactivation prend effet au prochain chargement complet. `window.superpowersTiming`: `responseMs`, `loadMs`, `resources`.

À 30, 60 ou 120 secondes, les requêtes automatiques sont aussi suspendues quand la liste est hors écran. Le script de recherche ou des champs de détail est préchargé selon la vue. Avec la mesure locale, `performance.getEntriesByName("superpowers:workspace-ready")[0]?.startTime` dans la console du navigateur donne les millisecondes depuis la navigation jusqu’au premier contrôle réussi : le champ de recherche ou le bouton des détails est initialisé, visible et accessible en son centre. Sinon, aucune valeur ne figure. Ce contrôle ne mesure ni la page entière ni le délai de réponse à un clic.

Seule la page des paramètres de performance vérifie si PHP OPcache est plein, si PHP peut écrire dans le répertoire du cache local de GLPI, si le journal général des requêtes est activé et si des actions automatiques sont en attente en mode GLPI. Une action en attente n’est pas forcément en retard. Vérifiez le planificateur système avant de passer au mode CLI. Le contrôle ne teste ni les caches distants ni l’exécution CLI. Si les droits ou les informations manquent, le statut reste inconnu.

### Navigation et apparence

- **Menu et disposition** : choisissez la position du menu central de GLPI (`À gauche` ou `En haut`). Ce choix modifie la valeur par défaut du système GLPI. Les préférences personnelles restent prioritaires.
- **En-tête et navigation** : choisissez **Superpowers** ou **GLPI standard** par profil.
  - Le mode **Compact** regroupe les raccourcis épinglés, la recherche globale (`Ctrl+K` / `⌘K`) et **Nouveau courriel** sur une ligne en haut de page. Le mode **Étendu** conserve une deuxième ligne.
  - Épinglez des raccourcis du menu principal de GLPI avec **+** et réorganisez-les par glisser-déposer (`Alt + ←/→`). Seules les entrées autorisées par le profil apparaissent. **Menu GLPI** donne toujours accès au menu natif.
- **Logo et couleurs** : téléversez un logo PNG, JPG ou WebP de 2 Mo maximum ou importez-le une fois depuis une URL HTTPS directe. Seule une copie locale redimensionnée au format PNG est conservée. Choisissez un cadre rectangulaire, arrondi ou circulaire et configurez les palettes du **mode clair** et du **mode sombre**. Des avertissements signalent les problèmes de contraste.
- **Page d’accueil et liens** : définissez séparément par profil la destination du logo et la page d’accueil des agents à la première ouverture de chaque session (`Vue d’ensemble des tickets` ou `GLPI standard`). Pour la **Vue d’ensemble des tickets**, GLPI Superpowers utilise le premier choix disponible : recherche personnelle par défaut de l’agent, recherche partagée configurée, préréglage de filtre configuré ou liste standard des tickets. Les liens directs vers les tickets ouvrent toujours le ticket concerné.

### Règles de tickets

Les modifications des règles sont enregistrées immédiatement. Activez le module séparément. Elles s’appliquent côté serveur à toutes les entités, indépendamment de Ticket Workspace. Par défaut, GLPI reste inchangé.
![Règles pour la date d’ouverture, les réponses des observateurs, la clôture et le refus](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticket-rules-en.png)


- Protégez la date d’ouverture après création. Les exceptions suivent le profil actif sans accorder de droits.
- Les réponses publiques des observateurs sans autre rôle peuvent maintenir le ticket en attente ou reprendre le traitement (Nouveau sans attribution). Les notes privées sont exclues.
- Sélectionnez les types de solutions à clôturer immédiatement, sans modifier le délai de l’entité.
- Pour un refus explicite dans le formulaire GLPI, sélectionnez les types de solutions et le statut cible : Nouveau, En cours ou Clos. Les attributions restent inchangées. Sans sélection ou pour une simple réponse, GLPI décide. Un ticket clos ne propose plus le refus.

### Guides des autres modules

- [Espace de travail des tickets](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-FR#pour-les-administrateurs) : barre latérale de la vue d’ensemble, préréglages de filtres standard, groupes de recherches au format JSON, détails du ticket et transfert contrôlé entre entités.
- [Base de connaissances](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-FR#pour-les-administrateurs) : vue de lecture simplifiée des articles et des FAQ.
- [Notifications des agents](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-FR#pour-les-administrateurs) : alertes sur abonnement mises en file d’attente pour les événements des tickets et modèles GLPI.

---

## Protection antispam

Comme Super-Admin, activez la protection et suspendez la collecte. Réservez un collecteur GLPI avec port explicite, **Superpowers IMAP**, TLS avec validation du certificat, UIDPLUS et From comme demandeur. Avant les règles contradictoires ou dynamiques, créez une règle dont le seul critère est l’égalité avec ce collecteur. Affectez l’entité uniquement dans GLPI. Les nouveaux collecteurs Superpowers IMAP sont filtrés par défaut. Excluez les collecteurs sous **Exceptions**. Revérifiez les exceptions après tout changement de boîte ou d’entité. Un routage ambigu arrête la collecte. Les collecteurs IMAP ordinaires ignorent le filtre. Utilisez des dossiers distincts pour les messages entrants, acceptés et refusés. Chaque lot vérifie tout le journal d’audit. Surveillez la durée de collecte à mesure que le journal grandit.

Utilisez uniquement des règles de refus sans réponse. Suspendez la collecte avant de modifier les règles. Les messages en quarantaine comptent dans la limite de collecte commune. Si le journal mailgate signale un import interrompu, suspendez le collecteur. Comparez UIDVALIDITY et UID avec la boîte et vérifiez les tickets et suivis avant toute récupération manuelle. Le message reste dans la boîte sans nouvel import automatique.

Chaque cycle de collecte traite les messages présents au début du cycle. Les nouveaux messages attendent le cycle suivant. La collecte peut ainsi réexaminer les messages illisibles même si de nouveaux courriels arrivent en continu.

Les exceptions sont enregistrées automatiquement. Superpowers utilise From sans l’authentifier. Filtrez les usurpations sur votre serveur de messagerie. Les réponses directes des participants autorisés par GLPI sur un ticket ouvert de la même entité échappent au blocage. Le numéro de ticket ne suffit pas.

Seuls les Super-Admins gèrent les domaines, la protection prioritaire, la restauration, la suppression définitive et l’audit séparé. Une chaîne endommagée bloque les écritures du journal. Une restauration complète de la base est indétectable localement. Surveillez **SpamRetention** : les originaux chiffrés, même libérés, sont supprimés après 30 jours par défaut (1–365). Suspendez la collecte et vérifiez les imports en attente avant de désactiver le module. GLPI collecte ensuite sans filtre. Revenez à IMAP avant de désactiver le plugin entier. La désinstallation supprime les données du plugin.

Seuls les super-admins peuvent gérer les motifs avec astérisque dans les deux listes. La protection est prioritaire. Exemples pour un domaine, un préfixe, les sous-domaines et différentes extensions : `*@example.org`, `news-*@example.org`, `*@*.example.org`, `*@example.*`.

Les super-admins règlent la durée de conservation dans la quarantaine.

![Expéditeurs bloqués](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/spam-list-en.png)

## Ticketmailer : périmètre et droits

Ticketmailer est un **client d’envoi de courriels associé aux tickets**, pas une boîte de réception ni une file de notifications. Il ne propose ni lecteur IMAP, ni stockage persistant des brouillons, ni file d’envoi, ni paramètres SMTP distincts. Les réponses entrantes passent par vos collecteurs GLPI existants.

- **Envoi de réponses** : nécessite l’interface centrale, l’accès à l’entité, les droits `READ` et `UPDATE` sur le ticket, le droit de créer un suivi et un profil autorisé par la politique de réponse.
- **Nouveau courriel à l’initiative de l’agent** : nécessite l’interface centrale et les droits `CREATE`, `READ` et `UPDATE` sur les tickets dans l’entité expéditrice choisie.
- **Audit et pièces jointes** : la consultation du journal des envois ou des détails d’un message et le téléchargement des pièces jointes enregistrées nécessitent `Ticket::canViewItem()`.
- **Administration** : nécessite le droit `UPDATE` sur la configuration de GLPI.

---

## Envoi et choix de l’expéditeur

- Configurez et testez SMTP dans les paramètres de messagerie de GLPI. Ticketmailer envoie directement les courriels rédigés via `GLPIMailer`, **jamais** via la file de notifications de GLPI.
- Chaque envoi validé donne lieu à **une seule tentative SMTP**, sans nouvelle tentative automatique.
- **Réponses** : l’adresse et le nom du champ `From` proviennent de l’entité du ticket.
- **Nouveau courriel** : l’utilisateur choisit une entité expéditrice autorisée. Elle détermine l’adresse `From`, l’entité du ticket, le modèle et la signature sans modifier l’entité active de l’utilisateur dans GLPI.

---

## Modèles par entité, signatures et politique de réponse

Dans **Ticketmailer → Réponses et historique**, sélectionnez les profils de l’interface centrale autorisés à utiliser Ticketmailer. Les autres profils conservent les actions natives de GLPI sur les tickets.

Au besoin, activez **Réponse publique sans courriel** dans cette section. Cette option est désactivée à la première installation.

Dans **Actions et champs**, vous pouvez épingler **Solution** et **Demander une validation**. Ces deux options sont désactivées par défaut. Seules les actions autorisées par GLPI pour le ticket et non masquées dans les détails du ticket peuvent apparaître. **Entités parentes dans la liste des expéditeurs** affiche le chemin de l’entité sans modifier les expéditeurs disponibles.

Dans **Modèle par entité** et **Création de tickets**, les résultats s’actualisent à mesure que vous saisissez du texte. La recherche couvre toutes les entités accessibles et affiche jusqu’à 20 résultats par page. Modifier un modèle actualise automatiquement le modèle appliqué à l’entité et aux entités enfants visibles qui en héritent.

| Paramètre | Fonction |
| --- | --- |
| **Modèle de notification** | Fournit l’objet initial et une signature modifiable sans activer l’envoi par le moteur de notifications. |
| **Signature** | Signature en texte enrichi nettoyé avec les variables prises en charge. Si elle est vide, la recherche remonte la hiérarchie des entités. |
| **Présélectionner « En attente » pour les réponses** | Règle par défaut **Statut après l’action** sur **En attente** lorsque ce statut est autorisé. |
| **Entrée la plus récente en premier** | Détermine l’ordre d’affichage de l’historique. |
| **Politique de réponse par profil** | Définit la politique de réponse du profil. |

### Ordre de priorité des politiques de réponse

Ordre d’évaluation : **entité et profil exacts** → **valeur par défaut de l’entité** → **valeur globale par défaut (`Disponible`)**.

Les trois valeurs enregistrées `Disponible`, `Prioritaire` et `Masquer la réponse native` sont conservées pour des raisons de compatibilité. Elles ne modifient pas l’affichage du bouton de réponse.

L’option **Afficher le bouton « Répondre »** est activée par défaut. Les personnes autorisées à répondre avec Ticketmailer voient son bouton **Répondre** à la place de l’entrée native du menu de GLPI. Désactivez cette option pour conserver l’entrée native. La politique de réponse ne modifie pas ce réglage.

---

## Mode de création manuelle des tickets

Dans **Ticketmailer → Création de tickets**, définissez la **Valeur globale par défaut** pour les entités existantes et nouvelles. Le réglage initial est **GLPI standard**. Les réglages spécifiques existants sont conservés : le profil prime sur l’entité, qui prime sur la valeur globale. Pour supprimer un réglage spécifique, sélectionnez **Valeur globale par défaut** pour l’entité ou **Valeur par défaut de l’entité** pour le profil.

- **`GLPI standard` (par défaut)** : conserve deux actions distinctes, **Créer un ticket** de GLPI et **Nouveau courriel**.
- **`Ticketmailer uniquement`** : redirige **Créer un ticket** de l’interface centrale et **Ajouter** de la liste des tickets vers le formulaire de Ticketmailer (`front/new.php`). Bloque la création via le formulaire natif de l’interface centrale et la création rapide du Kanban. L’interface simplifiée, les collecteurs, les API et la création automatique restent inchangés.
  - *Avant l’activation* : testez d’abord avec un seul profil les adresses d’expédition, SMTP, les droits de création, de lecture et de modification des tickets et les champs obligatoires des gabarits de tickets.

---

## Destinataires, protection des boîtes aux lettres et règles de l’historique

- **Valeurs par défaut** : demandeurs → `À` ; observateurs → `Cc`. Les agents chargés du ticket ne sont **pas** ajoutés automatiquement. Limite : **50 entrées au total** dans `À`, `Cc` et `Cci`. Pour une réponse, vous pouvez renseigner le seul champ Cci. **Nouveau courriel** exige au moins un destinataire dans `À`. Le serveur refuse les entrées mal formées.
- **Protection des boîtes aux lettres (non exhaustive)** : les adresses normalisées des destinataires sont comparées aux adresses valides des collecteurs actifs dans `glpi_mailcollectors.login`. Une correspondance exige une dérogation explicite protégée contre les attaques CSRF. Les alias, les transferts et les identifiants de collecteur autres que des adresses électroniques ne sont **pas** détectés.
- **Historique et `_disablenotif=1`** : après un envoi SMTP réussi, un seul `ITILFollowup` public est créé avec `_disablenotif=1` pour éviter que GLPI n’envoie un deuxième courriel de notification.
- **Notes internes** : le même volet accueille le formulaire natif de suivi privé `ITILFollowup` de GLPI, sans passer par l’envoi SMTP ni l’audit de Ticketmailer. **Les notifications natives des suivis privés continuent de s’appliquer.**
- **Pièces jointes** : les fichiers téléversés et envoyés sont enregistrés dans `GLPI_PLUGIN_DOC_DIR/superpowers/` et rattachés au ticket comme documents GLPI, sans notification de rattachement. Les URL de téléchargement imposent le contrôle `Ticket::canViewItem()`.
- **Résultats incomplets** : l’envoi (`status=sent`) et l’enregistrement dans l’historique (`timeline_status=recorded`) sont suivis séparément. Si SMTP réussit mais que la création du suivi ou le rattachement des documents échoue, le résultat est **incomplet** et aucune nouvelle tentative SMTP n’a lieu.

---

## Confidentialité, conservation et désinstallation

> **Visibilité volontaire des Cci :** les adresses Cci complètes sont enregistrées et visibles par **toute personne disposant du droit de lecture du ticket**, dans le suivi de l’historique comme dans les détails sécurisés de l’audit. Elles sont omises uniquement des en-têtes visibles `To` et `CC` du courriel envoyé. Examinez ce point avec les responsables des données avant le déploiement.

- **Données enregistrées** : la base de données de GLPI contient les listes de destinataires, l’objet, le corps du message nettoyé en HTML ou en texte brut, les métadonnées des pièces jointes, les résultats d’audit (`glpi_plugin_superpowers_logs`), la configuration des modules et les préférences des utilisateurs. Les fichiers envoyés sont conservés sous `GLPI_PLUGIN_DOC_DIR/superpowers/` et dans les documents GLPI. Incluez la base et les fichiers dans vos sauvegardes. Aucun mécanisme de purge automatique n’est intégré.
- **Désactivation ou désinstallation** : la désactivation conserve toutes les tables. La désinstallation **supprime toutes les tables du plugin, y compris le journal d’audit**. Exportez au préalable l’historique d’audit à conserver. Voir [Installation et mises à jour](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-FR).
