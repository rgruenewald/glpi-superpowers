-- Reference DDL. The installer checks existing types and data before changing fields.
ALTER TABLE glpi_plugin_superpowers_logs
    MODIFY id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    MODIFY tickets_id INT UNSIGNED NOT NULL,
    MODIFY users_id INT UNSIGNED NOT NULL,
    MODIFY sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    MODIFY followups_id INT UNSIGNED NULL;

ALTER TABLE glpi_plugin_superpowers_reply_policies
    MODIFY id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    MODIFY entities_id INT UNSIGNED NOT NULL DEFAULT 0,
    MODIFY profiles_id INT UNSIGNED NULL;

ALTER TABLE glpi_plugin_superpowers_configs
    MODIFY entities_id INT UNSIGNED NOT NULL,
    MODIFY notificationtemplates_id INT UNSIGNED NULL;
