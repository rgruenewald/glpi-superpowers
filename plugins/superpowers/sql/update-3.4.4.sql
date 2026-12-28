-- Schema history only. GLPI's Migration API applies this change.
ALTER TABLE glpi_plugin_superpowers_spam_cursors
    ADD COLUMN cycle_max_uid INT UNSIGNED NOT NULL DEFAULT 0;
