# Notifications des agents

[Accueil](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Espace de travail des tickets](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-FR) · [Guide d’administration](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-DE) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-PT-BR)

Le module **Notifications des agents** permet à chaque agent d’assistance de choisir les événements pour lesquels il souhaite recevoir une courte alerte par courriel : nouveau ticket, réponse d’un client, nouvelle attribution, etc.

---

## Pour les agents : activer les alertes par courriel

Toutes les notifications sont **désactivées par défaut**. Vous ne recevez que les alertes que vous activez explicitement.

1. Cliquez sur votre avatar en haut à droite et ouvrez **Préférences** (paramètres personnels).
2. Ouvrez l’onglet **Notifications des tickets**.
3. Pour chaque entité (service), activez les alertes souhaitées :
   - **Nouveaux tickets** : un ticket vient d’être créé.
   - **Réponses aux tickets non attribués** : un client répond à un ticket qui n’est encore attribué à aucun agent en particulier.
   - **Réponses aux tickets attribués** : un client répond à un ticket qui vous est attribué.
   - **Attributions de tickets** : un ticket vient de vous être attribué.

Les modifications prennent effet immédiatement. Les entités enfants héritent automatiquement des paramètres de leur entité parente, sauf si vous définissez des paramètres spécifiques.

Si vous modifiez des options différentes dans plusieurs fenêtres, les deux modifications sont conservées. En cas de conflit, aucune modification de cette tentative n’est enregistrée. Rechargez la page et vérifiez les paramètres avant de réessayer.

**Modifier plusieurs entités** : le nombre à côté de chaque entité indique combien des quatre alertes sont actives. Ouvrez **Modifier les notifications de plusieurs entités**, sélectionnez les entités et choisissez un préréglage. Seule la commande **Appliquer le préréglage** remplace les quatre réglages. Choisissez entre vos attributions et les réponses à vos tickets, ou les nouveaux tickets et les réponses aux tickets non attribués. **Utiliser les paramètres hérités** supprime vos réglages spécifiques. Sans réglage parent, les alertes restent alors désactivées. L’option **TOUTES** désactive les alertes de toutes les entités affichées, même sans sélection. Les règles natives de GLPI ne changent pas.

![Onglet Notifications des tickets dans les préférences personnelles de GLPI, avec les quatre types de notifications activables par entité](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/agent-notifications-prefs-en.png)

**Ce que vous recevrez :**
- Par défaut, le message contient une courte alerte et un lien vers le ticket. Le texte dépend du modèle. Le module ne fournit **ni texte du ticket ni pièces jointes**.
- Le module exclut vos propres actions, les notes privées et les réponses des personnes qui peuvent modifier les tickets ou disposent d’un profil d’agent admissible dans l’entité du ticket.
- Pour recevoir les alertes d’attribution personnelle et les réponses des clients à vos tickets, les notifications doivent aussi être activées pour votre attribution dans le ticket. Même sans notifications, l’attribution reste prise en compte. Pour les réponses des clients, les tickets attribués uniquement à un groupe sont considérés comme **non attribués**.

---

## Pour les administrateurs

Le module Notifications des agents utilise **la file d’attente native des notifications de GLPI** et n’envoie jamais les courriels rédigés dans Ticketmailer.

### 1. Activer le module et sélectionner les profils

1. Vérifiez la configuration de la messagerie de GLPI et la tâche cron ou l’action automatique de traitement des notifications en attente.
2. Avec le droit de modifier la configuration, ouvrez **Configuration → Plugins → GLPI Superpowers**.
3. Ouvrez la vignette **Notifications des agents** et sélectionnez uniquement les profils de l’interface centrale autorisés à consulter les tickets entrants.
4. Attendez la confirmation **Enregistré**, activez le module **Notifications des agents**, rechargez les pages ouvertes et, le cas échéant, redémarrez les processus de traitement de longue durée.

La sélection d’un profil donne accès à l’onglet **Notifications des tickets** dans les préférences des utilisateurs concernés sans les abonner automatiquement. Si vous désactivez temporairement un profil ou le module, les préférences existantes sont conservées.

> **Risque de doublons :** le module fonctionne indépendamment des règles de notification natives de GLPI et ne les modifie jamais. Si ces règles envoient des courriels pour les mêmes événements, les agents abonnés peuvent recevoir deux alertes. Vérifiez les règles existantes avant le déploiement.

### 2. Personnaliser les modèles de courriel

GLPI Superpowers crée quatre modèles de notification de ticket dans GLPI, un par événement. Pour chaque événement, choisissez un modèle et cliquez sur **Modifier le modèle** pour personnaliser dans GLPI les traductions de l’objet et des versions texte brut et HTML.

- **Balises prises en charge** : `##ticket.id##` et `##ticket.url##` (ou aucune). Par conception, le corps du ticket, les notes et les pièces jointes ne sont jamais transmis à ces modèles.
- **Langue** : les alertes suivent la langue GLPI du destinataire. Les modèles fournis sont disponibles en français, en allemand, en anglais, en espagnol, en italien et en portugais du Brésil. Une traduction régionale personnalisée est prioritaire, par exemple le français du Canada avant le français de France. En l’absence de traduction correspondante, la version par défaut du modèle s’applique (anglais à l’installation). Sans modèle utilisable, le destinataire reçoit une courte alerte avec un lien vers le ticket.
- **Modèles partagés** : modifier un modèle utilisé aussi par les règles natives de GLPI affecte les deux usages. Pour personnaliser un seul événement, dupliquez d’abord le modèle.
- **Mises à jour et désinstallation** : les mises à jour conservent les modifications des modèles. La désactivation conserve les paramètres et préférences. La désinstallation supprime les paramètres du plugin et les préférences des utilisateurs, mais conserve les modèles GLPI et les messages déjà en attente.
