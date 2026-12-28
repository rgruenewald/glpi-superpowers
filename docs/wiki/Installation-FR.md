# Installation et mises à jour

[Accueil](https://github.com/rgruenewald/glpi-superpowers/wiki/Home) · [Guide d’administration](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR) · [Dépannage](https://github.com/rgruenewald/glpi-superpowers/wiki/Troubleshooting-FR)

[English](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-EN) · [Deutsch](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-DE) · [Español](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-ES) · [Italiano](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-IT) · [Português (Brasil)](https://github.com/rgruenewald/glpi-superpowers/wiki/Installation-PT-BR)

Ce guide s’adresse aux administrateurs de GLPI qui souhaitent installer, mettre à jour ou supprimer **GLPI Superpowers 3.x**.

## Prérequis

- **GLPI 12.0.x** et **PHP ≥ 8.3**, dans la plage de versions prise en charge par GLPI.
- Une sauvegarde récente de la base de données, de la configuration, des fichiers des plugins et des documents de GLPI.
- N’exécutez pas de plugins aux fonctions similaires en parallèle avec GLPI Superpowers.

> Superpowers n’importe pas les données des anciens plugins autonomes. Avant l’installation, sauvegardez la base de données, la configuration, les fichiers des plugins et les documents. **Désactivez les anciens plugins sans les désinstaller.** La désinstallation peut supprimer des données. Ne renommez pas leurs répertoires.

---

## Option A : installation depuis la Marketplace GLPI (selon disponibilité)

Vérifiez si la Marketplace propose **GLPI Superpowers** pour votre version de GLPI. Sinon, utilisez le paquet de l’option B.

1. Connectez-vous à GLPI en tant qu’administrateur et ouvrez **Configuration → Plugins → Marketplace**.
2. Recherchez **GLPI Superpowers**.
3. Cliquez sur **Télécharger / Installer**, puis sur **Activer**.
4. Ouvrez **Configuration → Plugins → GLPI Superpowers**. Les sept modules sont **désactivés** au départ. Activez uniquement les modules et les profils dont vous avez besoin, puis rechargez les pages ouvertes.

---

## Option B : installation manuelle à partir d’un paquet publié sur GitHub

Utilisez un [paquet de version](https://github.com/rgruenewald/glpi-superpowers/releases) et non une archive brute du dépôt.

1. Téléchargez `superpowers-<version>.tar.gz` et comparez sa somme de contrôle SHA-256 à celle indiquée dans `SHA256SUMS`.
2. Décompressez l’archive dans le répertoire `plugins/` (ou `marketplace/`) de GLPI. GLPI doit y trouver directement `superpowers/setup.php`. N’imbriquez pas deux répertoires `superpowers/` et n’ajoutez pas de numéro de version au nom du répertoire.
3. Appliquez vos règles habituelles de propriété et de droits d’accès : le serveur web doit pouvoir lire les fichiers, mais ne donnez jamais à tous le droit d’écriture. Node.js, npm et Composer ne sont pas nécessaires. L’archive contient les fichiers d’exécution et les traductions compilées.

Arborescence attendue :

```text
<glpi>/plugins/superpowers/
├── setup.php
├── hook.php
├── src/
├── inc/
├── front/
├── ajax/
├── templates/
├── public/
├── locales/
└── sql/
```

4. Installez et activez le plugin dans **Configuration → Plugins** ou utilisez la ligne de commande de GLPI avec le compte du serveur web (remplacez `ADMIN` par l’identifiant d’un administrateur) :

   ```bash
   php bin/console plugin:install superpowers --username=ADMIN
   php bin/console plugin:activate superpowers
   ```

5. Ouvrez **Configuration → Plugins → GLPI Superpowers** (`front/config.php`) et activez les modules nécessaires en suivant le [guide d’administration](https://github.com/rgruenewald/glpi-superpowers/wiki/Administrator-Guide-FR).

---

## Vérifications après installation (recommandées avant la mise en production)

Testez chaque module activé avec un ticket fictif et une boîte de test que vous contrôlez :

- **Navigation et apparence / Espace de travail des tickets** : vérifiez que les profils sélectionnés voient bien l’en-tête, les groupes de la barre latérale, la liste de travail et la vue détaillée prévus et que les droits GLPI sur les entités et les tickets restent respectés.
- **Base de connaissances** : ouvrez un article de test avec un profil autorisé. Si les aperçus de recherche sont activés, vérifiez que les filtres d’articles restreignent l’arborescence et les résultats sans modifier l’entité active dans GLPI.
- **Ticketmailer** : configurez et testez d’abord les paramètres SMTP de GLPI. Avec un profil autorisé de l’interface centrale, vérifiez que vous pouvez envoyer un courriel de test, que **À** contient par défaut les demandeurs et **Cc** les observateurs, que le message arrive une seule fois dans la boîte de test et que le suivi public ajouté à l’historique ne déclenche **pas** de deuxième courriel de notification de GLPI.
- **Dans le ticket uniquement** (si activé) : publiez une réponse de test. Vérifiez qu’elle apparaît dans l’historique sans créer d’entrée dans le journal des envois.
- **Notes internes** : vérifiez qu’en passant de **Courriel** à **Note interne** et inversement, le volet de rédaction conserve les deux textes séparément. Les notifications de GLPI pour les suivis privés s’appliquent toujours aux notes internes.
- **Notifications des agents** : vérifiez la tâche cron ou l’action automatique qui traite la file de notifications de GLPI. Avant de généraliser le déploiement, testez les notifications avec un seul profil abonné et une seule entité.

---

## Mettre à jour GLPI Superpowers

1. Consultez les [notes de version](https://github.com/rgruenewald/glpi-superpowers/wiki/Version-Notes-FR) et le [journal des modifications](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/CHANGELOG.md).
2. Sauvegardez la base de données et les fichiers du plugin.
3. Si la **Marketplace GLPI** propose une mise à jour, vous pouvez l’y installer. Sinon, désactivez le plugin, remplacez `plugins/superpowers/` par le contenu de la nouvelle archive, lancez **Mettre à jour** si GLPI vous le demande, puis réactivez le plugin.
4. Si des traductions manquent, videz le cache de GLPI. Rechargez les sessions ouvertes et vérifiez rapidement le bon fonctionnement du plugin.

> **Ne cliquez jamais sur Désinstaller pendant une mise à jour.** La désinstallation supprime toutes les tables du plugin.

---

## Désactiver ou désinstaller ?

- **Désactiver** : suspend l’intégration à l’interface et les points d’accroche, mais conserve toute la configuration, les préférences des utilisateurs et les tables d’audit de Ticketmailer.
- **Désinstaller** : **supprime définitivement toutes les tables du plugin**, y compris les paramètres des modules, les préférences de notification des utilisateurs et le journal d’audit de Ticketmailer (`glpi_plugin_superpowers_logs`). Exportez ou sauvegardez au préalable les données d’audit à conserver. Les suivis de tickets et les documents de GLPI restent intacts.

---

## Environnement de développement local

Pour contribuer au projet, vous pouvez lancer un environnement isolé avec Docker, MariaDB et Mailpit depuis la racine du dépôt (`scripts/dev worktree start`). Consultez le [guide de contribution](https://github.com/rgruenewald/glpi-superpowers/blob/main/CONTRIBUTING.md) et le [guide d’installation du dépôt](https://github.com/rgruenewald/glpi-superpowers/blob/main/plugins/superpowers/docs/INSTALLATION.md). Ces environnements de développement ne sont pas destinés à la production.
