-- sql/uninstall.sql — drop plugin tables.
DROP TABLE IF EXISTS glpi_plugin_superpowers_senders;
DROP TABLE IF EXISTS glpi_plugin_superpowers_readmarks;
DROP TABLE IF EXISTS glpi_plugin_superpowers_configs;
DROP TABLE IF EXISTS glpi_plugin_superpowers_reply_policies;
DROP TABLE IF EXISTS glpi_plugin_superpowers_logs;
DROP TABLE IF EXISTS glpi_plugin_superpowers_spam_cursors;
DROP TABLE IF EXISTS glpi_plugin_superpowers_spam_messages;
DROP TABLE IF EXISTS glpi_plugin_superpowers_spam_sources;
DROP TABLE IF EXISTS glpi_plugin_superpowers_spam_entries;
DROP TABLE IF EXISTS glpi_plugin_superpowers_spam_events;
DROP TABLE IF EXISTS glpi_plugin_superpowers_spam_state;
