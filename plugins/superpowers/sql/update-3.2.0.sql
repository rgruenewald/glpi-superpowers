CREATE TABLE IF NOT EXISTS glpi_plugin_superpowers_senders (
    tickets_id INT UNSIGNED NOT NULL,
    followups_id INT UNSIGNED NOT NULL DEFAULT 0,
    email VARCHAR(254) NOT NULL,
    PRIMARY KEY (tickets_id, followups_id),
    KEY followup (followups_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
