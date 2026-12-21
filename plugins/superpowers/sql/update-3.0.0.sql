ALTER TABLE glpi_plugin_superpowers_logs
    ADD COLUMN sender_email VARCHAR(255) NULL;

CREATE TABLE IF NOT EXISTS glpi_plugin_superpowers_readmarks (
    users_id INT UNSIGNED NOT NULL,
    tickets_id INT UNSIGNED NOT NULL,
    event_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (users_id, tickets_id),
    KEY ticket (tickets_id)
) ENGINE=InnoDB;
