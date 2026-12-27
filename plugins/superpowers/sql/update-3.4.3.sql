-- Schema history only. GLPI's Migration API applies this change.
ALTER TABLE glpi_plugin_superpowers_spam_events
    ADD COLUMN hold_message_id BIGINT UNSIGNED GENERATED ALWAYS AS (CASE WHEN action = 'hold' THEN CAST(JSON_EXTRACT(details, '$.message') AS UNSIGNED) END) STORED,
    ADD INDEX idx_hold_message (hold_message_id);
