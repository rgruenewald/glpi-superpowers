-- Only for the disposable release-check database, never production.
ALTER TABLE glpi_plugin_superpowers_spam_cursors DROP COLUMN cycle_max_uid;
INSERT INTO glpi_plugin_superpowers_spam_cursors (id, binding, validity, last_uid)
  VALUES (42, REPEAT('a',64), 100, 4294967295);
ALTER TABLE glpi_plugin_superpowers_logs
  MODIFY id BIGINT NOT NULL AUTO_INCREMENT, MODIFY tickets_id INT NOT NULL,
  MODIFY users_id INT NOT NULL, MODIFY sent_at DATETIME NOT NULL,
  MODIFY followups_id INT NULL;
ALTER TABLE glpi_plugin_superpowers_configs
  MODIFY entities_id INT NOT NULL, MODIFY notificationtemplates_id INT NULL;
ALTER TABLE glpi_plugin_superpowers_reply_policies
  MODIFY id INT NOT NULL AUTO_INCREMENT, MODIFY entities_id INT NOT NULL DEFAULT 0,
  MODIFY profiles_id INT NULL;
INSERT INTO glpi_plugin_superpowers_logs (id, tickets_id, users_id, sent_at, subject, recipients_to, status, followups_id)
  VALUES (42, 7, 9, '2025-01-15 12:34:56', 'schema-fixture', '[]', 'sent', 17);
