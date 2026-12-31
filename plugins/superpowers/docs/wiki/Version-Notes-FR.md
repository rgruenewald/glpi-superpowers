# Notes de version

[Accueil](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Versions publiées](https://github.com/rgruenewald/glpi-superpowers/releases) · [Journal complet des modifications](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/CHANGELOG.md)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Versionshinweise-DE) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-PT-BR)

Ces notes présentent les changements qui concernent les utilisateurs et les administrateurs depuis le wiki précédent, consacré à la version 2.4.0. Elles ne remplacent ni les fichiers publiés avec chaque version ni le journal complet des modifications. Vérifiez la version installée avant de compter sur une fonctionnalité qui n’a pas encore été publiée.

## GLPI Superpowers 4.2.0

Les filtres rapides et le tri mettent à jour la liste des tickets sans recharger la page lorsque c’est possible. Après un enregistrement, la vue du ticket ne demande que les nouvelles entrées du journal. Après la mise à jour depuis la version 4.1.0, rechargez les onglets ouverts. Vos paramètres sont conservés.

## GLPI Superpowers 4.1.0

La liste de travail et l’éditeur de courriels utilisent les mêmes icônes pour les statuts des tickets. Les interrupteurs sont plus contrastés dans les thèmes clairs et sombres. Après la mise à jour depuis la version 4.0.0, rechargez les onglets ouverts. Vos paramètres sont conservés.

## GLPI Superpowers 3.4.0

Le module facultatif de règles protège la date d’ouverture et gère les réponses des observateurs, la clôture et les refus de solution. Ticket Workspace ajoute des actions rapides facultatives, des destinations favorites et des suggestions de demandeurs à confirmer.

La protection antispam facultative place les messages bloqués en quarantaine. Elle ne filtre que les collecteurs Superpowers IMAP. Libérer un message ne lève pas le blocage.

## À paraître : réponses dans le volet de rédaction du ticket

Les courriels et les notes privées de GLPI partagent le même volet, mais leurs textes restent séparés. Sélectionnez **Dans le ticket uniquement** au lieu de **Courriel**, puis confirmez la publication de la réponse ou de la solution. Choisissez le statut séparément. Pour envoyer une solution, choisissez **Résolu** en mode Courriel plutôt que de chercher un bouton Solution de Ticketmailer.

## GLPI Superpowers 3.0.0

GLPI Superpowers nécessite GLPI 12.0.x et PHP 8.3 ou une version ultérieure prise en charge par GLPI. Ticketmailer est l’un des cinq modules, tous désactivés à la première installation.

Les notes qui suivent concernent les versions antérieures de Ticketmailer.

## 2.11.0 : création manuelle de tickets

Les administrateurs peuvent confier la création manuelle à Ticketmailer par entité et par profil de l’interface centrale. Le mode standard de GLPI reste le choix par défaut. Le formulaire de rédaction inclut désormais les détails du ticket et vérifie les gabarits de tickets GLPI. Aucune migration du schéma n’est nécessaire.

## Code source de la version 2.9.0 : chargement différé et éditeur intégré

Consultez les **versions publiées** pour connaître les paquets disponibles. Le code source de la version 2.9.0 apporte les changements suivants :

- À l’ouverture d’un ticket, seul le formulaire de courriel est préchargé, s’il est disponible. Les formulaires de solution et de note interne ainsi que leurs éditeurs se chargent à la demande. Le premier clic peut donc entraîner un délai.
- Si vous commencez par une note interne, la validation des destinataires n’intervient qu’au passage en mode Courriel.
- Sur les écrans larges, l’éditeur de courriel s’affiche à côté de l’historique du ticket. Déplacez le séparateur à la souris ou avec les touches fléchées. Un double-clic ou la touche Entrée rétablit sa position par défaut. Sur les écrans étroits, basculez entre Historique et Brouillon. Si la disposition n’est pas prise en charge, une boîte de dialogue s’ouvre.
- Masquer l’éditeur et Abandonner les modifications ne s’appliquent qu’à la page en cours. Ces commandes n’enregistrent pas de brouillon persistant.
- Le journal des envois distingue l’envoi SMTP de l’enregistrement dans l’historique. Ne renvoyez pas un courriel déjà envoyé pour rétablir une entrée manquante.

## 2.8.0 : droits d’envoi et destinataires

L’envoi nécessite un profil de l’interface centrale autorisé à modifier les tickets. L’interface simplifiée conserve les réponses natives. Les champs À, Cc et Cci acceptent 50 entrées au total. Sur les petits écrans, les actions du ticket sont regroupées.

## 2.7.x : GLPI 12 et nouveaux tickets

GLPI 12 est devenu la plateforme principale en version 2.7.0. La version 2.7.1 corrige une erreur de chargement sous GLPI 11. Depuis la version 2.7.2, **Nouveau courriel** inscrit un simple point dans la description pour satisfaire aux règles qui la rendent obligatoire. Le corps du message figure dans l’historique.

## 2.6.2 : pièces jointes envoyées

Après un envoi réussi, les nouveaux fichiers téléversés deviennent des documents réutilisables du ticket. Les documents existants ne sont pas dupliqués et les anciens fichiers ne sont pas ajoutés rétroactivement. Le rattachement automatique ne déclenche pas de notifications natives. En cas d’échec, la référence existante du suivi est conservée et l’envoi SMTP n’est pas répété.

## 2.6.1 : maintien du statut et contrôles du cycle de vie

- Sans changement explicite, les réponses et notes internes conservent le statut du ticket, y compris pour les tickets résolus ou clos si GLPI autorise encore les échanges.
- Les droits GLPI sur les suivis, les transitions du cycle de vie et les champs obligatoires de résolution sont vérifiés avant l’envoi SMTP ou la création d’une note.
- Le statut Résolu reste visible mais grisé s’il n’est pas disponible. Un formulaire fondé sur un statut obsolète est refusé.
- Si le changement de statut échoue après l’envoi, l’erreur est signalée sans renvoyer le courriel.

## 2.6.0 : enrichissement du formulaire de note interne

Selon les droits GLPI, les notes internes peuvent inclure des pièces jointes, une source de suivi et un changement explicite de statut. Le formulaire propose des modèles de suivi, de tâche et de solution. Insérer le texte d’un modèle ne crée pas de tâche et ne résout pas le ticket. Les notifications natives des suivis privés restent distinctes de l’envoi des courriels rédigés.

## 2.5.0 : configuration de l’interface

Les administrateurs peuvent configurer les libellés, les icônes, les infobulles et la visibilité des boutons et champs de rédaction. L’action native Répondre peut ouvrir Ticketmailer. Les paramètres de visibilité ne contournent ni les droits ni les validations côté serveur.

## 2.4.0 : version de référence de la documentation

Les captures d’écran illustrent cette génération du formulaire de rédaction. Les droits actuels, la validation du statut et la conservation des pièces jointes peuvent différer de ce que montrent les captures. En cas de divergence, le texte de ces pages fait foi.
