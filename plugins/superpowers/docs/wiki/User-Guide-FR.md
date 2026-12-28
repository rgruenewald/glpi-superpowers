<!-- markdownlint-disable MD013 -->

# Guide d’utilisation : courriels et notes internes (Ticketmailer)

[Accueil](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Espace de travail des tickets](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-FR) · [Dépannage](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-FR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Benutzerhandbuch-DE) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-PT-BR)

Avec **Ticketmailer**, vous pouvez répondre aux clients par courriel, engager une nouvelle conversation par courriel ou rédiger une note interne pour votre équipe sans quitter GLPI.

> **À savoir :** les boutons et les options visibles dépendent de vos droits et de la configuration de GLPI Superpowers choisie par votre administrateur.

## Prise en main : répondre à un ticket

1. Ouvrez un ticket et cliquez sur **Répondre** (ou **Répondre par courriel** ou l’action native **Répondre**).
2. Vérifiez les destinataires (**À**, **Cc**, **Cci**) et l’**Objet**.
3. Rédigez le message et joignez les fichiers nécessaires au destinataire.
4. Vérifiez le **Statut après l’action** : vous pouvez par exemple conserver le statut actuel, passer à **En attente** ou marquer le ticket comme **Résolu**.
5. Cliquez une seule fois sur **Envoyer**. Le courriel envoyé apparaît directement dans la conversation du ticket.

> **Attention aux Cci :** les destinataires du courriel ne voient pas les adresses en **Cci**, **mais toute personne de votre organisation qui peut ouvrir ce ticket peut consulter la liste complète des Cci** dans l’historique du ticket et le journal des envois. N’utilisez pas les Cci pour des adresses qui doivent rester confidentielles vis-à-vis des collègues ayant accès au ticket.

---

## Marquer comme indésirable

Dans Ticketmailer ou via l’action rapide facultative de Ticket Workspace, vérifiez le ticket et l’expéditeur. Les deux options disponibles sont cochées. Décochez l’une pour mettre uniquement ce ticket à la corbeille ou bloquer uniquement cette adresse pour tous les collecteurs filtrés. Confirmez. Les autres tickets ne changent pas. Vérifiez l’adresse From avant de confirmer. En cas de transfert, il s’agit de la personne qui transfère le message et non de l’adresse citée.

Sélectionnez au maximum 50 tickets à la fois.

Filtrez par nom. Selon vos droits, les liens ouvrent les utilisateurs et les entités. La quarantaine indique l’objet et la date de suppression. L’aperçu texte ne charge ni images ni pièces jointes et ne libère pas le message. Il peut manquer pour les messages volumineux ou endommagés.

Cliquez sur un titre pour trier. Combinez les filtres avec les entonnoirs. Réinitialiser efface les filtres de l’onglet.

![Marquer comme indésirable](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/spam-mark-en.png)

Dans **Assistance → Protection antispam**, les agents peuvent bloquer ou débloquer toute adresse. Recherchez une adresse ou un domaine, filtrez par agent, entité ou date et consultez les correspondances, l’historique et les blocages retirés. Le déblocage concerne les futurs courriels. Un message bloqué ne crée ni ticket ni réponse automatique. Avec accès à l’entité et à tous ses tickets, libérez un message une fois. GLPI applique les règles et crée un ticket ou ajoute une réponse autorisée à un ticket ouvert. Les cas incertains restent en quarantaine. Le blocage reste actif. Les limites de pièces jointes de GLPI restent applicables.

## Publier une réponse publique sans courriel

Si l’option **Réponse publique sans courriel** est activée, ouvrez **Répondre** et choisissez **Courriel** (par défaut) ou **Dans le ticket uniquement**. Les deux modes partagent le texte et les nouveaux fichiers téléversés. Les destinataires, l’objet, les options d’envoi, l’historique et les fichiers du ticket sélectionnés ne s’appliquent qu’au courriel. Vous les retrouvez en revenant à ce mode. Supprimez les images intégrées avant la publication. Vérifiez le statut, puis choisissez **Publier une réponse publique sans courriel**. Avec **Résolu**, choisissez plutôt **Enregistrer la solution publique sans envoyer de courriel**. Cette action enregistre une solution, pas une deuxième réponse.

Le texte est **visible par les lecteurs du ticket**. Aucun courriel ni aucune entrée du journal des envois ne sont créés. Pour les informations privées, utilisez **Note interne**. La commande **Envoyer** exige toujours un destinataire. En cas d’interruption, vérifiez le ticket avant de réessayer.

## 1. Rédiger une réponse par courriel

Cliquez sur **Répondre** pour ouvrir l’éditeur de courriel dans le ticket. Vous pouvez ainsi lire la conversation tout en rédigeant votre réponse.

![Volet de rédaction de Ticketmailer dans un ticket GLPI avec les champs À, Cc et Cci, la balise de l’objet, l’éditeur de texte enrichi, les pièces jointes, les modèles et le statut après l’action](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-reply-en.png)

- Besoin de plus de place ? Déplacez le séparateur ou utilisez **−** pour réduire l’éditeur pendant que vous consultez un autre élément du ticket.
- Cliquez sur **×** (ou **Abandonner les modifications**) pour effacer votre message inachevé après confirmation.
- **Remarque :** les messages non envoyés ne sont pas enregistrés comme brouillons. Si vous rechargez ou quittez la page avant l’envoi, le texte saisi sera perdu.

### Choisir les destinataires

- Le champ **À** contient automatiquement les demandeurs du ticket.
- Le champ **Cc** contient automatiquement les observateurs du ticket.
- Les techniciens chargés du ticket ne sont **pas** ajoutés automatiquement.
- Cliquez sur **+ Cc** ou **+ Cci** pour ajouter d’autres destinataires.

Vous pouvez saisir jusqu’à **50 destinataires** au total (À, Cc et Cci confondus) :

- **Collègues et utilisateurs de GLPI** : saisissez au moins deux lettres d’un nom, d’un identifiant ou d’une adresse électronique et choisissez parmi les suggestions.
- **Personnes externes** : saisissez ou collez directement une adresse électronique. Séparez plusieurs adresses par des virgules, des points-virgules ou des retours à la ligne.
- Cliquez sur la **×** de la pastille d’une adresse pour la retirer.

En cas de faute de frappe dans une adresse, GLPI la met en évidence et vous demande de la corriger avant l’envoi. Aucune adresse n’est écartée sans avertissement.

### Objet et rattachement des réponses au bon ticket

À côté du champ de l’objet, une petite balise comme **`[GLPI #123]`** aide le collecteur de GLPI à rattacher les réponses entrantes à ce ticket. Ticketmailer ne relève pas lui-même le courrier entrant.

N’activez **Options d’envoi → Envoyer sans l’identifiant du ticket** que si vous souhaitez démarrer un fil de discussion distinct. **Les réponses à ce message risquent d’ouvrir un nouveau ticket.**

### Utiliser les modèles et les articles de la base de connaissances

Placez le curseur dans votre réponse ou votre note privée et ouvrez **Modèles et base de connaissances**. **Tous** recherche à la fois dans les modèles de réponse, les modèles de solution et les articles de la base de connaissances. Sans terme de recherche, GLPI suggère des articles d’après le titre du ticket. Si une seule source est disponible, aucun filtre n’est nécessaire. Un signe plus après le nombre de résultats indique que vous pouvez en charger davantage.

Le filtrage conserve votre terme de recherche. Cliquez sur un résultat ou utilisez les touches fléchées pour en afficher un aperçu. **Échap** ferme la fenêtre de sélection sans rien modifier. Seul **Insérer** ajoute du texte au niveau du curseur, sans changer le statut du ticket. Vérifiez que le contenu convient au destinataire avant l’envoi.

Les résultats sont regroupés par source. L’aperçu indique l’entité lorsque GLPI la fournit. Pour les modèles portant le même nom, l’entité apparaît aussi dans la liste.

**Créer du contenu** : **+ Nouveau** n’affiche que les actions autorisées. Si une seule action est disponible, son formulaire s’ouvre directement. Pour un modèle, sélectionnez l’entité et saisissez un titre et un texte. Si possible, l’entité du ticket est présélectionnée. **Enregistrer** crée uniquement le modèle. **Enregistrer et insérer** l’insère aussi au niveau du curseur. Aucune de ces actions ne change le statut ni n’envoie de message.

Choisissez **À partir de la réponse en cours** ou **À partir de la note privée en cours** pour partir de votre brouillon. Cette option est masquée si le brouillon est vide. Si vous avez sélectionné un passage avant d’ouvrir la fenêtre, choisissez un type de modèle ou d’article sous **Sélection**, **Réponse entière** ou **Note privée entière**. Les notes privées exigent une confirmation. Relisez le texte brut et supprimez les données confidentielles et personnelles. **Enregistrer** crée le modèle sans insérer à nouveau le texte. **Retour à la recherche** réaffiche les résultats précédents.

Les **articles de la base de connaissances** sont enregistrés sans public cible et ne sont pas marqués comme FAQ. Utilisez **Ouvrir l’article** pour gérer sa visibilité dans GLPI. Selon vos droits, l’aperçu permet de modifier l’article dans un nouvel onglet ou de **Signaler une erreur** en enregistrant un commentaire sur l’article. Les lecteurs ayant accès aux commentaires peuvent le consulter. Cette action n’ouvre pas de ticket et ne garantit pas l’envoi d’une notification.

---

## 2. Joindre des fichiers et inclure l’historique du ticket

Les nouveaux fichiers sont réservés à cette réponse. Passé un délai de 24 heures après son ouverture, le prochain nettoyage supprime les fichiers inutilisés. Les pièces jointes envoyées restent disponibles.

L’aperçu et le courriel excluent les copies de l’historique marquées automatiquement dans les réponses précédentes. Les citations manuelles, les anciens textes non marqués et les messages complets du ticket sont conservés.

### Ajouter de nouveaux fichiers ou des captures d’écran

- Cliquez sur **Joindre des fichiers** ou déposez les fichiers dans la zone de téléversement.
- Pour insérer une image directement dans le texte, collez une capture d’écran ou utilisez le bouton d’insertion d’image de l’éditeur.
- Après l’envoi, les fichiers téléversés sont automatiquement enregistrés dans le ticket. Vous ou vos collègues pourrez les réutiliser dans de prochaines réponses.

### Réutiliser les fichiers du ticket

Dans **Fichiers du ticket**, survolez un fichier texte brut ou une image prise en charge, ou placez le focus dessus au clavier pour afficher un aperçu. Sélectionnez les fichiers et appuyez sur **Échap** pour fermer la fenêtre de sélection.

Utilisez **Fichiers du ticket** pour joindre des fichiers déjà téléversés dans ce ticket ou ses réponses publiques. Les fichiers des notes internes privées n’apparaissent **jamais** ici : vous ne risquez donc pas de les envoyer par erreur à un client depuis cette liste.

### Inclure la conversation précédente

Activez **Inclure l’historique** pour citer les échanges publics précédents sous votre message.

- Les notes internes privées et leurs pièces jointes ne sont **jamais** incluses.
- Relisez tout de même la conversation avant d’activer cette option : une ancienne réponse publique peut contenir des informations que vous ne souhaitez pas partager avec de nouveaux destinataires.

---

## 3. Rédiger une note interne

Vous souhaitez laisser une note réservée à votre équipe ? Cliquez sur **Note interne** au bas du ticket ou passez en mode **Note interne** dans l’éditeur.

![Éditeur de note interne intégré à un ticket GLPI avec l’avis de confidentialité et le bouton Ajouter une note interne](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-note-en.png)

- Les notes internes ne comportent **aucun champ de destinataire** et ne sont **jamais envoyées aux clients**.
- Un bandeau jaune rappelle que seuls les utilisateurs autorisés peuvent lire la note.
- Tant que le ticket reste ouvert, vous pouvez passer de **Courriel** à **Note interne** et inversement. Les deux textes restent séparés.
- Cliquez sur **Ajouter une note interne** pour l’enregistrer dans l’historique.

> **Remarque :** les règles habituelles de GLPI pour les notes privées s’appliquent. Selon la configuration de GLPI dans votre organisation, les collègues qui suivent le ticket peuvent recevoir une notification standard de GLPI concernant votre note.

---

## 4. Choisir le statut du ticket

Avant de cliquer sur **Envoyer** ou **Ajouter une note interne**, vérifiez le **Statut après l’action** :

- **Statut actuel / Inchangé** : conserve le statut actuel du ticket.
- **En attente** : utile si vous attendez une réponse du client. Votre administrateur peut présélectionner ce statut pour les courriels.
- **En cours** : indique que le traitement est en cours, si vos droits le permettent.
- **Résolu** : pour un courriel, Ticketmailer n’enregistre la solution qu’après l’envoi du message et son inscription dans l’historique. Si GLPI signale un échec du changement de statut, vérifiez et corrigez le statut du ticket séparément. **Ne renvoyez pas le courriel.**

Si une autre personne a changé le statut pendant votre saisie, GLPI vous demandera d’abord de recharger la page pour éviter d’écraser sa modification.

---

## 5. Avertissement concernant la boîte aux lettres de GLPI

Ticketmailer vous avertit si un destinataire correspond à l’adresse de connexion d’un collecteur GLPI actif. Un message envoyé à cette boîte risque de revenir dans GLPI et de créer une boucle. Ce contrôle ne détecte ni les alias, ni les transferts, ni les boîtes dont l’identifiant n’est pas une adresse électronique.

1. Vérifiez à nouveau l’adresse et retirez-la si vous l’avez ajoutée par erreur.
2. Ne confirmez la dérogation et l’envoi que si vous souhaitez vraiment écrire à cette adresse.

---

## 6. Vérifier si votre courriel a été envoyé

Cliquez une seule fois sur **Envoyer** et attendez la confirmation. L’envoi est immédiat, sans nouvelle tentative automatique en arrière-plan.

En cas de doute, ouvrez l’onglet **Journal des envois de courriels** du ticket :

| Résultat | Signification | Que faire ? |
| --- | --- | --- |
| **Non confirmé** | L’envoi n’est pas confirmé. | Vérifiez avec votre administrateur avant de réessayer. |
| **Envoyé / Enregistré** | Votre courriel a été remis au serveur de messagerie et ajouté à l’historique du ticket. | Si un avertissement concernant le statut s’est affiché, vérifiez séparément le statut du ticket. |
| **Échec** | Le courriel n’a pas pu être envoyé. | Consultez le message d’erreur ou demandez de l’aide à votre administrateur. |
| **Envoyé / En attente** ou **Envoyé / Échec** | Le serveur de messagerie a accepté votre message, mais son inscription dans l’historique est encore en attente ou incomplète. | **Ne cliquez pas à nouveau sur Envoyer**, sinon le client recevra deux fois le courriel. Demandez à votre administrateur de vérifier le ticket. |

---

## 7. Rédiger un nouveau courriel sans ticket existant

Vous souhaitez prendre contact avec quelqu’un et créer un ticket en même temps ?

![Page Nouveau courriel de GLPI avec choix de l’entité expéditrice, champs À, Cc et Cci, objet, éditeur de texte enrichi et zone de dépôt des pièces jointes](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/ticketmailer-new-email-en.png)

1. Cliquez sur **Nouveau courriel** dans la barre de navigation supérieure ou sur **Assistance → Nouveau courriel**. *Si votre administrateur a activé **Ticketmailer uniquement**, cliquez simplement sur **Créer un ticket**.*
2. Choisissez l’**Expéditeur** (le service ou l’entité au nom duquel vous écrivez).
3. Saisissez au moins un destinataire dans **À**, rédigez un objet et un message, puis joignez les fichiers nécessaires.
4. Vérifiez la signature et cliquez une seule fois sur **Créer le ticket et envoyer**.

GLPI crée automatiquement le ticket, associe les destinataires du champ **À** comme demandeurs et ceux du champ **Cc** comme observateurs, puis envoie votre courriel comme premier message. Avant l’envoi, vous pouvez à tout moment cliquer sur **Annuler** pour quitter la page sans créer de ticket.

---

## Besoin d’aide ?

- [Guide de l’espace de travail des tickets](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-FR) : files de tickets, filtres, liste de travail, tâches et documents.
- [Notifications des agents](https://github.com/rgruenewald/glpi-superpowers/wiki/Agentnotifications-FR) : activation des alertes personnelles par courriel sur l’activité des tickets.
- [Dépannage](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-FR) : que faire si un bouton manque ou si l’envoi échoue ?
- [Guide d’administration](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR) : référence de configuration pour les administrateurs informatiques.
