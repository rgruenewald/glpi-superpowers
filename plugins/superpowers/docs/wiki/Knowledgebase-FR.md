# Base de connaissances

[Accueil](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Guide d’administration](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-DE) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Knowledgebase-PT-BR)

Le module **Base de connaissances** facilite la lecture des articles et des FAQ sans modifier les textes enregistrés, la procédure de modification ni les droits d’accès.

## Pour les lecteurs

La page d’accueil ajoute un champ de recherche et des raccourcis au-dessus de l’article d’accueil existant. **Mes favoris** reprend vos favoris GLPI. **Ouverts récemment** affiche jusqu’à six articles consultés dans cet onglet, à condition qu’ils soient chargés dans l’arborescence actuelle. Les listes vides ne s’affichent pas. Utilisez **Arborescence des articles** pour afficher ou masquer la navigation de GLPI.

Le bouton **Arborescence des articles** se trouve tout à gauche de la barre d’outils. Juste à côté, **Tous les articles** ramène à la vue d’ensemble sans filtre d’article actif. Dans le menu à trois points **Options des articles**, **Gestion des articles** ouvre la liste GLPI avec les critères de recherche avancée. **Actions** présente les commandes disponibles par ordre alphabétique. **Visibilité** indique l’entité et le réglage des sous-entités. Utilisez **Afficher l’article d’accueil** pour déplier un article d’accueil vide, sans pièce jointe ni sous-article. Le contenu existant reste visible.

L’étoile à côté du **titre de l’article** ajoute l’article à vos favoris ou l’en retire. Les commandes **Partager** et **Modifier** apparaissent à côté si vos droits le permettent. Le menu à trois points près du titre regroupe les autres commandes sous **Activité**, **Accès et publication** et **Gestion**, par ordre alphabétique dans chaque groupe.

Les filtres de la barre d’outils restreignent à la fois l’arborescence, les raccourcis et les résultats de la recherche avec aperçu. L’article ouvert reste lisible.

- **Tous**, **Internes** ou **FAQ** : un article interne est un article non marqué comme FAQ. Ce marqueur ne détermine pas à lui seul les droits d’accès. Seuls les lecteurs ayant accès aux articles internes peuvent choisir le type.
- **Entité** : ouvrez **Toutes les entités** pour rechercher une entité par son nom ou la sélectionner dans l’arborescence. Ce même menu permet d’inclure les sous-entités. Il n’apparaît que si plusieurs entités sont actives. Ce choix ne modifie ni l’entité active dans GLPI ni les droits de partage.
- L’étoile **Favoris uniquement** limite les résultats à vos favoris GLPI. Une étoile pleine indique que le filtre est actif.

Sélectionnez **Tous** pour supprimer le filtre de type d’article. Utilisez la croix sous le champ de recherche pour retirer les filtres d’entité et de favoris. **Réinitialiser les filtres** efface tous les filtres. Ils s’appliquent dans cet onglet tant que le profil et les entités actives restent les mêmes.

Saisissez votre recherche au-dessus de l’article. L’aperçu apparaît après une courte pause ou dès que vous sélectionnez **Rechercher**. La recherche reprend les résultats de GLPI et affiche un extrait du texte. Sélectionnez un résultat avec les touches fléchées et appuyez sur Entrée ou choisissez **Ouvrir l’article**. **Retour aux résultats** relance la requête précédente. Échap ferme la recherche. Pour permettre le retour aux résultats, le navigateur conserve dans l’onglet la requête et l’identifiant de l’article, mais pas son texte. Si le stockage du navigateur est bloqué, les articles récents et le retour aux résultats peuvent être indisponibles.

Cliquez sur une image sans lien ou choisissez **Agrandir l’image** sous le texte. Échap ferme l’image. Dépliez au besoin les sections vides consacrées aux documents et aux éléments liés.

- Si l’article commence déjà par un titre principal (`H1`), le titre GLPI qui ferait doublon au-dessus est automatiquement masqué. Sinon, le titre standard reste visible.
- Les informations sur la dernière mise à jour et les liens vers les auteurs passent sous le texte pour donner la priorité au contenu.
- La modification des articles, leur contenu et les droits d’accès restent strictement inchangés.

## Pour les administrateurs

Dans la vue des articles **Superpowers**, ces réglages s’appliquent à tous les profils sélectionnés, dans la base de connaissances comme dans les FAQ. Les huit options sont activées par défaut. Le passage à **GLPI standard** conserve vos choix pour plus tard.

- **Page d’accueil** : choisissez séparément d’afficher les favoris, les articles ouverts récemment et les articles à parcourir. Si vous désactivez les articles récents, Superpowers cesse d’enregistrer les identifiants des articles dans l’historique de lecture de cette vue.
- **Recherche et navigation** : activez séparément la recherche avec aperçu et le bouton d’arborescence des articles. La recherche avec aperçu remplace le champ de recherche de la barre latérale. Les filtres d’articles de la barre d’outils en dépendent. Désactiver les aperçus retire ces filtres et rétablit la recherche GLPI dans la barre latérale. Désactiver la mémorisation des termes de recherche dans l’onglet supprime **Retour aux résultats**, mais conserve les aperçus.
- **Lecture des articles** : choisissez de replier ou non les sections vides des documents et des éléments liés et d’agrandir ou non les images sans lien au clic.

Rechargez les articles ouverts après toute modification.

1. Avec le droit de modifier la configuration, ouvrez **Configuration → Plugins → GLPI Superpowers**.
2. Ouvrez la vignette **Base de connaissances**, choisissez la vue des articles **Superpowers** et sélectionnez les profils concernés.
3. Activez le module **Base de connaissances** et rechargez les pages d’articles ou de FAQ ouvertes.

Revenir à **GLPI standard** ou désactiver le module rétablit immédiatement la présentation d’origine et conserve les profils sélectionnés ainsi que tous les articles.
