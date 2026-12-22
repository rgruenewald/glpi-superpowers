# Dépannage

[Accueil](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Guide d’administration](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Fehlerbehebung-DE) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-PT-BR)

## Commencez par vérifier le résultat de l’envoi

Consultez les deux colonnes du **Journal des envois de courriels**. Une erreur du navigateur ou l’absence de suivi ne prouve pas l’échec de l’envoi SMTP. Ni **Note interne** ni **Dans le ticket uniquement** ne crée d’entrée dans ce journal. Après une interruption, vérifiez l’historique et, si vous avez choisi **Résolu**, la solution avant d’enregistrer à nouveau.

| Envoi (SMTP) | Historique | Étape suivante |
| --- | --- | --- |
| Non confirmé | En attente | Vérifiez le résultat avec un administrateur avant toute nouvelle tentative. |
| Échec | Non enregistré | Examinez l’erreur d’envoi et corrigez sa cause. |
| Envoyé | Enregistré | Le serveur de messagerie a accepté le courriel. Si un avertissement concernant le statut s’est affiché, vérifiez séparément le statut du ticket. |
| Envoyé | En attente ou échec | **Ne renvoyez pas le message.** Vérifiez l’historique et les documents du ticket. |

Un envoi SMTP réussi signifie que le serveur a accepté le message. Il ne garantit pas la remise en boîte de réception et ne vaut pas accusé de lecture. Après un plantage, une interruption de requête ou un résultat ambigu, vérifiez l’envoi auprès du système de messagerie avant toute nouvelle tentative manuelle. Ticketmailer ne relance pas automatiquement les opérations partiellement échouées.

Avec **Nouveau courriel**, le ticket peut déjà exister même si l’envoi n’a jamais commencé. Vérifiez d’abord son identifiant ou recherchez-le par objet et heure de création. Ne créez pas d’autre ticket tant que le résultat reste incertain. L’absence d’entrée dans le journal ne suffit pas pour conclure.

## Action de réponse absente ou accès refusé

1. Vérifiez que GLPI Superpowers et son module Ticketmailer sont activés et compatibles avec GLPI 12.0.x, PHP ≥ 8.3 et les prérequis de l’environnement GLPI.
2. Vérifiez l’utilisation de l’interface centrale, le droit UPDATE sur les tickets pour le profil actif, l’accès à l’entité, les droits de lecture et de modification de ce ticket et le droit d’ajouter un suivi.
3. Vérifiez la politique de réponse de l’entité et du profil ainsi que la visibilité globale des boutons. Si Ticketmailer est prioritaire ou si l’action native Répondre est redirigée, le bouton distinct peut disparaître.
4. Rechargez la page après toute modification des droits ou de la configuration. Modifier la visibilité ne contourne pas les droits.

Pour envoyer une solution par courriel, choisissez **Statut après l’action → Résolu** dans le volet de rédaction. Ticketmailer n’a pas de bouton Solution distinct. Si **Résolu** est indisponible, vérifiez les droits de changement de statut, les champs obligatoires et si le ticket est déjà résolu ou clos. Ne modifiez pas les droits du profil pour contourner une restriction légitime du cycle de vie.

## Créer un ticket ouvre un courriel ou bloque la création

Vérifiez **Création de tickets** pour l’entité et le profil actifs, et non la politique de réponse. En mode **Ticketmailer uniquement**, passez par **Créer un ticket**, pas par un élément lié ni par le Kanban. Vérifiez l’expéditeur, l’adresse du champ À et les champs obligatoires des **Détails du ticket**. Si le gabarit ne peut pas être appliqué, demandez à un administrateur de vérifier la catégorie et le gabarit. Après une erreur SMTP, recherchez le ticket existant avant de réessayer.

## Formulaire refusé avant l’envoi

- **Destinataire incorrect** : utilisez des adresses valides et les séparateurs indiqués dans la documentation. Une entrée mal formée entraîne le rejet de toute la requête ; elle n’est pas simplement ignorée. Limitez les champs À, Cc et Cci à 50 entrées au total.
- **Aucun destinataire** : les réponses à un ticket acceptent À, Cc ou Cci. Une nouvelle conversation nécessite un destinataire dans À.
- **Objet ou corps obligatoire** : indiquez un objet explicite et un message non vide. Même les champs masqués doivent contenir des valeurs valides.
- **Source de suivi indisponible** : choisissez une source active qui autorise les suivis ou effacez cette sélection facultative.
- **Statut du ticket modifié** : rechargez le formulaire, vérifiez l’état actuel et sélectionnez à nouveau la transition souhaitée. Un formulaire obsolète n’est pas envoyé.
- **Avertissement de boîte aux lettres** : vérifiez l’identifiant du collecteur actif correspondant. Ne confirmez la dérogation que si vous souhaitez vraiment lui envoyer le message.
- **Pièce jointe trop volumineuse ou inaccessible** : réduisez la taille totale, vérifiez les limites de téléversement de GLPI et de PHP ainsi que l’accès au document sélectionné. Les documents supprimés ou illisibles ne sont pas réutilisables.

## Échec SMTP ou message jamais reçu

Vérifiez l’hôte et le port SMTP, les paramètres TLS et d’authentification de GLPI ainsi que la configuration de l’expéditeur de l’entité. Ticketmailer n’a pas d’identifiants distincts. Consultez l’erreur d’audit et les journaux de GLPI et du serveur de messagerie pour distinguer les problèmes de connexion, d’authentification, de politique d’expéditeur et de filtrage en aval.

Ne publiez ni identifiants, ni jetons, ni messages clients complets, ni listes de destinataires non anonymisées dans un rapport de bogue. Un envoi SMTP réussi suivi d’un filtrage antispam ou d’un avis de non-remise tardif n’est pas un échec d’envoi SMTP.

## Message envoyé, mais ticket incomplet

Sélectionnez l’objet dans le journal des envois et consultez les **Détails techniques** :

- **Création du suivi** : le message a été envoyé même si aucune entrée ne figure dans l’historique.
- **Rattachement des documents** : le suivi existe peut-être déjà. Depuis la version 2.6.2, le journal d’audit conserve le lien vers ce suivi même si le rattachement échoue.
- **Changement de statut** : l’envoi ou la création de la note peut avoir réussi sans que le statut demandé ait été appliqué. Vérifiez le statut actuel du ticket et les droits liés au cycle de vie.

Corrigez ou documentez les éléments manquants dans GLPI en suivant les procédures autorisées habituelles. **Ne cliquez pas à nouveau sur Envoyer uniquement pour créer un suivi, rattacher un document ou changer le statut.** Pour une nouvelle conversation, vérifiez aussi si le ticket existe déjà avant d’en créer un autre.

## Pièce jointe envoyée mais absente des choix lors d’une réponse ultérieure

Depuis la version 2.6.2, les nouveaux fichiers téléversés sont enregistrés après l’envoi comme documents sélectionnables du ticket. Les mises à jour ne reprennent pas rétroactivement les anciens fichiers. Vérifiez l’accès au document, la lisibilité du fichier et le lien vers le suivi dans le journal des envois.

## Contenu, statut ou notifications inattendus

- Vérifiez les valeurs par défaut de l’entité et les préférences personnelles pour le modèle, la signature et le statut En attente.
- Si **En attente** est présélectionné, choisissez **Inchangé** pour conserver le statut actuel.
- Sans transition explicite, les versions 2.6.1 et ultérieures conservent le statut pour les réponses et les notes. Les versions antérieures peuvent se comporter autrement.
- Un modèle de solution insère du texte au niveau du curseur. Seul **Statut après l’action → Résolu** demande le passage à ce statut.
- Les suivis de courriels désactivent l’envoi des notifications natives. Les notes internes peuvent toujours déclencher les notifications natives des suivis privés.
- Les adresses Cci sont volontairement visibles en entier dans l’historique et le journal d’audit. Consultez les [règles de confidentialité](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR#confidentialité-conservation-et-désinstallation).

## Signaler un bogue

Indiquez les versions du plugin, de GLPI et de PHP, le profil et l’entité actifs, les étapes de reproduction avec des données fictives, les résultats attendu et obtenu, l’identifiant et le statut de l’entrée d’audit et si l’envoi SMTP a eu lieu. Utilisez [GitHub Issues](https://github.com/rgruenewald/glpi-superpowers/issues). Pour un problème de sécurité, suivez la [politique de sécurité](https://github.com/rgruenewald/glpi-superpowers/blob/main/SECURITY.md) au lieu de publier des informations sensibles.
