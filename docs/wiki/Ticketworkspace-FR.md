# Espace de travail des tickets

[Accueil](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Courriels et notes internes](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-FR) · [Guide d’administration](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-DE) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Ticketworkspace-PT-BR)

L’**Espace de travail des tickets** facilite la recherche, le tri et le traitement des tickets, aussi bien dans la vue d’ensemble que dans chaque ticket.

*Vous préférez une visite rapide en vidéo ? [Découvrez le parcours interactif d’une minute (commentaire en anglais)](https://github.com/user-attachments/assets/6ac4fc8b-823d-446f-b460-5f7150508c83).*

---

## Pour les agents : gérer les tickets au quotidien

### 1. Trouver des tickets dans la vue d’ensemble

![Vue d’ensemble des tickets avec barre de navigation supérieure compacte, recherches enregistrées regroupées dans la barre latérale gauche, filtres rapides et liste de tickets épurée](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/workspace-overview-en.png)

#### Barre latérale des recherches enregistrées

À gauche de la liste des tickets, les filtres sont regroupés dans des sections repliables avec des compteurs actualisés en temps réel, par exemple **Mes tickets**, **Tous les tickets**, **À surveiller** et **Archives**.

- Cliquez sur un filtre pour changer immédiatement de vue.
- Utilisez **Rechercher un filtre** pour retrouver rapidement un filtre dans une longue liste.
- Repliez la barre latérale avec le bouton en haut à droite ou faites glisser son bord droit pour la redimensionner. Un double-clic sur le bord rétablit la largeur initiale. Votre navigateur mémorise la largeur et les groupes repliés.

#### Recherche rapide, filtres, tri et regroupement

- **Recherche globale (`Ctrl+K` / `⌘K`)** : accédez directement à un ticket ou à une entrée du menu depuis l’en-tête compact.
- **Champ de recherche** : la loupe lance une nouvelle recherche parmi tous les tickets non supprimés que vous pouvez consulter. L’entonnoir restreint la recherche en cours sur toutes les pages. Saisissez `123` ou `#123` pour trouver précisément le ticket 123. Les autres termes sont recherchés dans le titre et la description. Cliquez sur **×** pour effacer la recherche.
- **Filtres rapides** : affinez la liste actuelle par statut, attribution, demandeur, priorité ou période. Cliquez sur la **×** de la pastille d’un filtre actif pour le retirer ou sur la **×** de la barre d’outils pour effacer tous les filtres rapides. Si possible, les filtres rapides et le tri actualisent uniquement la liste des résultats.
- **Sélecteur d’entité** : filtrez par service ou par entité avec **Rechercher une entité**. Cliquez sur **×** pour afficher toutes les entités auxquelles vous avez accès.
- **Trier et regrouper** : triez selon le champ de votre choix (un deuxième clic inverse l’ordre) ou regroupez les tickets par statut, entité, attribution, demandeur, priorité, catégorie ou date. Cliquez sur le titre d’un groupe pour le replier ou le déplier. Si votre navigateur ne peut pas enregistrer les préférences, le tri conserve le regroupement et l’affichage des statuts. Après la réinitialisation de la recherche, GLPI peut appliquer le regroupement de la session en cours dès le premier chargement.
- **Enregistrer votre recherche** : appliquez vos filtres, cliquez sur l’**étoile** à côté du champ de recherche, donnez un nom à la recherche et cliquez sur **Enregistrer**. Elle apparaît sous **Mes recherches**. Cliquez sur l’étoile de la ligne pour en faire votre vue par défaut ou sur la corbeille pour supprimer une recherche personnelle. Aucun ticket n’est supprimé.

#### Liste des tickets et aperçu rapide

- Survolez la ligne d’un ticket, placez-vous dessus avec la touche Tab ou touchez-la sur un écran tactile pour afficher un aperçu de la description et des principales informations sans ouvrir le ticket. Appuyez sur **Échap** pour fermer l’aperçu.
- Cliquez sur une ligne pour ouvrir le ticket. Par défaut, la colonne du statut affiche **Icône et texte**. Utilisez **Affichage du statut** pour afficher uniquement le texte, uniquement l’icône ou, si l’option est disponible, l’icône avant l’objet. Votre préférence enregistrée est prioritaire.
- Utilisez le pied de page pour modifier le nombre de tickets par page ou passer d’une page à l’autre.

---

#### Actions rapides dans la liste des tickets

La barre agit sur les tickets sélectionnés. Le menu **…** de la ligne et le crayon ne concernent que ce ticket. Les actions sont classées par ordre alphabétique dans chaque groupe. Par défaut, le transfert et la corbeille figurent dans la barre, la note interne sous **…**. Les dispositions enregistrées sont conservées. Pour signaler un spam, activez la protection antispam et placez l’action dans la barre depuis les paramètres de la liste. Elle apparaît aussi dans le menu de la ligne selon vos droits. Vérifiez les numéros avant de confirmer.

- **Me l’attribuer** vous attribue le ticket si GLPI le permet. Les affectations existantes sont conservées. Rechargez la page si quelqu’un d’autre a modifié le ticket avant vous.

Cliquez sur une image pour l’agrandir. Déplacez les actions entre groupes ou utilisez la liste et les flèches. Le tri alphabétique concerne chaque groupe. L’aperçu affiche la nouvelle barre.

![Deux tickets sélectionnés et le menu distinct du ticket 7](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/quick-actions-en.png)

Superpowers vérifie chaque ticket pour l’auto-attribution, les notes internes et les transferts. L’aperçu indique le statut final et les attributions conservées. Vérifiez les changements non confirmés avant de réessayer. GLPI affiche les résultats des autres actions. L’aperçu signale aussi la perte éventuelle de la catégorie.

Dans **Ticket Workspace → Vue d’ensemble des tickets**, activez séparément la barre, le menu et la modification des champs, limitez les profils et réorganisez ou masquez les actions. Ces trois options sont désactivées par défaut. Les droits GLPI et les restrictions de transfert restent applicables.

### 2. Travailler dans un ticket

Chaque en-tête indique le type, la date et l’heure, puis l’auteur. Une icône et un libellé distinguent les e-mails reçus et envoyés. Survolez une adresse pour en connaître la source. Si la vue détaillée de Workspace est active, Superpowers conserve l’adresse du champ « De » de chaque nouveau courriel importé jusqu’à la suppression définitive de l’entrée ou du ticket. Elle ne prouve pas l’identité. Le demandeur actuel et l’adresse du profil sont indiqués séparément. Sans indication fiable, l’expéditeur des anciennes réponses reste inconnu.

Les vues **Non lus** et **Réponse requise** de la barre latérale couvrent tous les tickets que vous pouvez consulter dans les entités sélectionnées. Les filtres rapides restreignent la recherche en cours sur toutes les pages. L’absence de compteur ne signifie pas qu’il n’y a aucun résultat.

- Lorsque vous ouvrez un ticket et que le dernier message pertinent devient visible dans l’onglet actif, le ticket est marqué comme lu pour vous. Utilisez l’enveloppe pour le marquer à nouveau comme non lu. Afficher un aperçu, vous attribuer le ticket ou recharger la page ne le marque pas comme lu. Le rouvrir peut le marquer comme lu. Les filtres de lecture personnels nécessitent l’accès à la vue personnalisée des détails du ticket. Un nouveau message public d’un autre participant identifié marque à nouveau le ticket comme non lu. Seuls les identifiants de l’utilisateur, du ticket et de l’événement sont enregistrés, pas le contenu du message.
- **Réponse requise** affiche les demandes initiales ouvertes et les réponses de clients qui attendent une réponse. **Aucune réponse publique pour le moment** limite cette sélection aux tickets qui n’ont jamais reçu de réponse publique de l’équipe. Les entrées automatiques anonymes et les notes internes ne comptent pas. La demande initiale compte si son auteur est un demandeur. Le filtre considère les demandeurs comme des clients. Les réponses des personnes chargées du ticket et les envois confirmés de Ticketmailer comptent comme des réponses de l’équipe. Les rôles ambigus, les auteurs inconnus et les notes privées ne comptent pas comme des réponses de clients. Les rôles dépendent des attributions actuelles. Il n’est pas toujours possible de distinguer les actions automatiques effectuées avec un compte personnel.
- **Réponses de clients non lues** inclut les tickets ouverts comportant une réponse de client que vous n’avez pas lue, même si l’équipe a répondu depuis.
- **En attente d’une réponse** exige le statut En attente et une réponse de l’équipe comme dernier suivi public. **Échéance aujourd’hui** vérifie la date limite de résolution. Les filtres de tâches utilisent quant à eux le début planifié de vos propres tâches ouvertes. Un avis signale les réponses de clients reçues depuis la dernière modification de la tâche.
- Dans **Options du ticket → Affichage du ticket**, **Compact** réduit les espacements, **Grand** agrandit le texte des messages et les libellés des champs et **Standard** rétablit la vue d’origine. Lorsque la mémorisation des préférences est activée, le navigateur conserve ce choix par utilisateur. Dans **Détails du ticket**, les administrateurs peuvent ajouter un lien HTTPS vers le manuel pour chaque langue : français, allemand, anglais, espagnol, italien et portugais du Brésil. Le guide rapide utilise le lien correspondant à votre langue dans GLPI ou, à défaut, le lien anglais s’il est renseigné.

Utilisez **Options du ticket** en haut à droite pour accéder aux vues du ticket, aux éléments liés et à l’aide. Le menu à trois points en bas contient les actions du ticket.

Dans **Options du ticket → Affichage et aide → Prise en main**, choisissez un sujet ou utilisez **Suivant** pour parcourir six conseils rapides. **Fermer** ou **Échap** termine la visite. Vous pouvez la relancer à tout moment.

**Prévoir un suivi** : ouvrez une tâche et choisissez **Planifier une date**. Les raccourcis fixent le début à 15 h aujourd’hui (uniquement avant 15 h) ou à 9 h demain, dans trois jours, dans une ou deux semaines ou dans un mois. Si le jour n’existe pas le mois suivant, le dernier jour de ce mois est retenu. Vérifiez la date, l’heure, la durée et la personne chargée de la tâche avant d’enregistrer. Vous pouvez aussi saisir une date personnalisée. **Supprimer la planification** conserve la tâche. Les tâches terminées disparaissent de la liste des tâches ouvertes.

**Texte non envoyé** : tant que la vue du ticket reste ouverte, Ticketmailer conserve séparément le texte du courriel et celui de la note interne lorsque vous changez de mode ou masquez l’éditeur. **Abandonner les modifications** efface les deux textes. Aucune récupération n’est possible après un changement de ticket, un rechargement, la fermeture de l’onglet ou un plantage. Rien n’est envoyé automatiquement.

![Vue détaillée d’un ticket avec le volet Liste de travail ouvert à gauche, l’historique de la conversation au centre et la barre latérale Détails à droite](https://raw.githubusercontent.com/wiki/rgruenewald/glpi-superpowers/images/v3/workspace-worklist-en.png)

#### Parcourir les tickets avec la liste de travail

Ouvrez un ticket depuis la vue d’ensemble et cliquez sur **Liste de travail** en haut à gauche de l’en-tête.

- Lorsqu’elle est disponible, la liste de travail remplace les flèches de pagination. Choisissez **Tickets** pour revenir à la vue d’ensemble complète. La carte **Tâches ouvertes** remplace l’icône de liste supplémentaire tant qu’elle est visible.
- Utilisez l’épingle pour détacher du bas de la page le formulaire de réponse, de note privée, de tâche ou de document. Il défile alors avec l’historique. Cliquez à nouveau pour l’épingler.
- Les filtres de l’historique affichent d’abord les éléments **Actifs**, puis les **Inactifs**, par ordre alphabétique dans chaque groupe. **…** regroupe les autres actions du ticket.
- Pour une tâche, utilisez **Statut après l’action** pour choisir de passer ou non le ticket à **En attente**. Dans les navigateurs compatibles, choisissez **Capture d’écran** et sélectionnez une source pour joindre une capture à une réponse, une note privée ou une tâche. Vérifiez son contenu avant de la partager.
- La liste de travail affiche jusqu’à 100 tickets de la page de résultats actuelle. Vous pouvez ainsi passer au ticket suivant sans revenir à la liste.
- Dans le volet, recherchez un ticket par numéro ou par titre, filtrez par statut, attribution ou priorité élevée, triez ou regroupez les tickets. La recherche tient compte des filtres actifs et ne parcourt que la page de résultats actuelle. La saisie déplie la section des résultats. Effacer la recherche rétablit son état précédent, déplié ou replié. Si aucun résultat ne correspond, **Rechercher dans la vue d’ensemble des tickets** lance une nouvelle recherche avec le même terme dans un nouvel onglet et laisse votre brouillon dans l’onglet d’origine.
- **Ouverts récemment** répertorie jusqu’à dix tickets que vous avez ouverts pendant cette session. Les recherches et les filtres ne modifient pas cette liste. Tant qu’elle est dépliée, ses tickets ne sont pas répétés dans les résultats. Si le message **Tous les résultats figurent ci-dessus** s’affiche, recherchez les tickets correspondants dans cette liste.
- **Avant de changer de ticket** : Ticketmailer ne conserve pas de brouillons persistants. Si vous devez terminer votre message plus tard, ouvrez le ticket suivant dans un nouvel onglet.

#### Modifier les détails du ticket

- Cliquez sur le **titre du ticket** pour le modifier sur place. **Entrée** enregistre, **Échap** annule.
- Utilisez le bouton en haut à droite de l’en-tête pour afficher ou masquer la barre latérale **Détails**. Faites glisser son bord pour la redimensionner.
- **Enregistrement automatique** : les modifications des champs du ticket (statut, priorité, catégorie, personnes, etc.) sont enregistrées automatiquement. Vérifiez la confirmation dans l’en-tête. Les réponses, notes internes, tâches, documents et solutions ne sont enregistrés que lorsque vous cliquez sur leur bouton d’enregistrement ou d’envoi.
- Les journaux techniques des modifications sont masqués par défaut pour faciliter la lecture de la conversation. Affichez-les à tout moment dans **Filtre de la chronologie → Historique**.

#### Réponses, tâches, documents et transferts

- **Répondre et Note interne** : rédigez un courriel ou une note privée directement sous l’historique. Utilisez **−** pour réduire l’éditeur et **×** pour abandonner la saisie. Consultez le [guide des courriels et notes internes](https://github.com/rgruenewald/glpi-superpowers/wiki/User-Guide-FR).
- **Tâche** : les nouvelles tâches sont privées par défaut. Ajoutez une description et, si nécessaire, choisissez **Planifier une date** pour définir le début et la durée. Cliquez sur une ligne dans **Tâches ouvertes** pour modifier la tâche.
- **Document** : déposez un fichier dans la zone de téléversement, choisissez sa visibilité et sa catégorie, puis cliquez sur **Ajouter un document**.
- **Transférer le ticket (si vous y êtes autorisé)** : cliquez sur **Entité** dans la barre latérale Détails, choisissez une entité de destination, ajoutez si nécessaire une note privée de transmission et confirmez. L’aperçu indique le nombre d’attributions conservées et le statut final. Les techniciens autorisés à prendre en charge des tickets dans les deux entités et les groupes attribuables dans l’entité de destination restent affectés. Le statut ne passe à **Nouveau** que si aucune attribution ne subsiste.

---

**Courriels transférés :** activez la suggestion dans les détails du ticket (désactivée par défaut). Si l’en-tête est clair, les agents autorisés peuvent ignorer l’adresse ou confirmer l’ajout d’un demandeur. Vérifiez l’adresse et l’historique : le texte ne prouve pas l’identité, les notifications sont activées et le compte lié peut obtenir un accès. Sans compte unique, lisible et admissible, seule l’adresse est ajoutée. Les demandeurs existants restent en place.

**Transferts :** marquez les destinations avec l’étoile. Si la mémorisation est active, le navigateur conserve par utilisateur les favoris et les cinq dernières destinations utilisées avec succès. Seules les destinations disponibles apparaissent, sans doublons. L’aperçu reste obligatoire.

## Pour les administrateurs

Ouvrez **Configuration → Plugins → GLPI Superpowers**, cliquez sur la vignette **Espace de travail des tickets**, configurez les onglets ci-dessous et activez le module avec son interrupteur. Rechargez les pages ouvertes après toute modification.

### Accès et vues

- La **Vue d’ensemble des tickets** et les **Détails du ticket** se configurent séparément. Dans chaque onglet, choisissez **Espace de travail des tickets** ou **GLPI standard** et sélectionnez les profils admissibles de l’interface centrale. GLPI continue de contrôler les droits de lecture des tickets.
- Revenir à **GLPI standard** ou désactiver le module conserve tous les groupes de recherches, les préréglages et les profils associés.
- Configurez la barre de navigation supérieure compacte, les raccourcis, le logo et la page d’accueil des agents dans [Navigation et apparence](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR#configurer-les-modules).

### Barre latérale de la vue d’ensemble et filtres standard

- Dans **Vue d’ensemble des tickets → Barre latérale**, configurez la présentation compacte, les onglets, les compteurs en temps réel, le seuil d’affichage de la recherche de filtres (8 entrées par défaut) et la mémorisation de la largeur et de la visibilité par navigateur.
- **Afficher le mini-tableau de bord** affiche ou masque la barre colorée des statuts de GLPI au-dessus de la liste des tickets. Cette option modifie la valeur par défaut du système GLPI, mais les préférences personnelles restent prioritaires. L’activer suffit à mettre en service l’espace de travail des tickets même si les deux vues utilisent les réglages par défaut de GLPI. Désactiver la dernière fonction exige une confirmation. L’interrupteur du module dans la vue d’ensemble ne modifie pas le tableau de bord.
- **Filtres de recherche** : activez ou désactivez chacun des quatre groupes de préréglages ou des 26 préréglages intégrés. Au départ, 13 sont activés et *Clos* est désactivé. Faites glisser les poignées ou utilisez `Alt + ↑/↓` pour réorganiser les entrées d’un groupe.
- **Recherches GLPI partagées** : faites glisser les recherches de tickets enregistrées et partagées dans GLPI ou utilisez **+** pour les affecter à des groupes prédéfinis ou personnalisés. **×** supprime uniquement l’association au groupe.
  - **Attention** : dans **Gérer les recherches GLPI partagées**, **Supprimer définitivement** efface la recherche partagée et ses alertes pour tous les utilisateurs. Cette opération exige le droit de suppression définitive et ne touche pas aux tickets.
  - Vous pouvez aussi modifier les **Filtres de recherche (JSON)** directement. Les modifications valides sont enregistrées automatiquement. Chaque identifiant de recherche ne peut appartenir qu’à un seul groupe :

    ```json
    {"groups":[{"label":"Support","ids":[101,102]}]}
    ```

### Détails du ticket et transfert contrôlé

- Dans **Espace de travail des tickets → Détails du ticket**, configurez la liste de travail, la présentation de l’historique, le caractère privé par défaut des tâches, la disposition de la barre d’actions (bouton direct, menu **…** ou action masquée), ainsi que l’ordre et la visibilité des groupes de champs. Les champs obligatoires et les erreurs de validation restent toujours accessibles.
- **Transfert de tickets** : aucun profil n’est autorisé par défaut. Sélectionnez explicitement les profils de l’interface centrale autorisés à transférer des tickets ouverts vers des entités hors de leur périmètre de lecture. Ce choix n’accorde aucun droit de lecture supplémentaire sur les entités de destination. Examinez les actifs, contrats, fournisseurs, OLA ou SLA liés avant d’autoriser les transferts entre entités.
