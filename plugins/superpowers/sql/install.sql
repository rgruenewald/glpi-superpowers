-- sql/install.sql — v2 schema for superpowers.
-- Idempotent: CREATE TABLE IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS glpi_plugin_superpowers_logs (
    id                        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    tickets_id                INT UNSIGNED NOT NULL,
    users_id                  INT UNSIGNED NOT NULL,
    sent_at                   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    subject           VARCHAR(255) NOT NULL,
    body_html         MEDIUMTEXT,
    body_text         MEDIUMTEXT,
    recipients_to     MEDIUMTEXT   NOT NULL,
    recipients_cc     MEDIUMTEXT,
    recipients_bcc    MEDIUMTEXT,
    attachments       MEDIUMTEXT,
    inline_images     MEDIUMTEXT,
    status            ENUM('pending','sent','failed') NOT NULL,
    error_message     TEXT,
    remote_msg_id     VARCHAR(255),
    followups_id              INT UNSIGNED NULL,
    timeline_status   ENUM('pending','recorded','failed') NOT NULL DEFAULT 'pending',
    timeline_error    TEXT         NULL,
    mailbox_override  TINYINT      NOT NULL DEFAULT 0,
    mailbox_matches   MEDIUMTEXT   NULL,
    new_conversation  TINYINT      NOT NULL DEFAULT 0,
    sender_email      VARCHAR(255) NULL,
    PRIMARY KEY (id),
    INDEX idx_ticket_sent (tickets_id, sent_at),
    INDEX idx_user        (users_id),
    INDEX idx_followup    (followups_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Minimal reply policy: entity + optional profile → mode.
CREATE TABLE IF NOT EXISTS glpi_plugin_superpowers_reply_policies (
    id                        INT UNSIGNED NOT NULL AUTO_INCREMENT,
    entities_id               INT UNSIGNED NOT NULL DEFAULT 0,
    profiles_id               INT UNSIGNED NULL,
    mode         ENUM('available','promoted','hide_native') NOT NULL DEFAULT 'available',
    PRIMARY KEY (id),
    UNIQUE KEY uq_entity_profile (entities_id, profiles_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- A cursor of zero covers the initial request; no message text is retained.
CREATE TABLE IF NOT EXISTS glpi_plugin_superpowers_readmarks (
    users_id INT UNSIGNED NOT NULL,
    tickets_id INT UNSIGNED NOT NULL,
    event_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (users_id, tickets_id),
    KEY ticket (tickets_id)
) ENGINE=InnoDB;

-- Per-entity compose preferences. Global defaults use entities_id = 0.
CREATE TABLE IF NOT EXISTS glpi_plugin_superpowers_senders (
    tickets_id INT UNSIGNED NOT NULL,
    followups_id INT UNSIGNED NOT NULL DEFAULT 0,
    email VARCHAR(254) NOT NULL,
    PRIMARY KEY (tickets_id, followups_id),
    KEY followup (followups_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS glpi_plugin_superpowers_configs (
    entities_id               INT UNSIGNED NOT NULL,
    subject_prefix           VARCHAR(255) NOT NULL DEFAULT '[##ticket.id##]',
    notificationtemplates_id  INT UNSIGNED NULL,
    signature_html           MEDIUMTEXT   NULL,
    set_waiting              TINYINT      NOT NULL DEFAULT 1,
    timeline_newest_first    TINYINT      NOT NULL DEFAULT 1,
    open_reply_on_ticket     TINYINT      NOT NULL DEFAULT 1,
    recipient_autocomplete_show_email TINYINT NOT NULL DEFAULT 1,
    hide_native_answer       TINYINT      NOT NULL DEFAULT 0,
    PRIMARY KEY (entities_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS glpi_plugin_superpowers_spam_state (
    id INT UNSIGNED NOT NULL,
    signing_key TEXT NOT NULL,
    sequence_no BIGINT UNSIGNED NOT NULL DEFAULT 0,
    seal CHAR(64) NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS glpi_plugin_superpowers_spam_events (
    id BIGINT UNSIGNED NOT NULL,
    event_time BIGINT UNSIGNED NOT NULL,
    users_id INT UNSIGNED NOT NULL,
    entities_id INT UNSIGNED NOT NULL,
    tickets_id INT UNSIGNED NOT NULL,
    action VARCHAR(32) NOT NULL,
    details TEXT NOT NULL,
    seal CHAR(64) NOT NULL,
    hold_message_id BIGINT UNSIGNED GENERATED ALWAYS AS (CASE WHEN action = 'hold' THEN CAST(JSON_EXTRACT(details, '$.message') AS UNSIGNED) END) STORED,
    PRIMARY KEY (id),
    KEY idx_hold_message (hold_message_id),
    KEY actor (users_id, event_time),
    KEY ticket (tickets_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS glpi_plugin_superpowers_spam_entries (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    kind VARCHAR(16) NOT NULL,
    target VARCHAR(254) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    users_id INT UNSIGNED NOT NULL,
    entities_id INT UNSIGNED NOT NULL,
    tickets_id INT UNSIGNED NOT NULL DEFAULT 0,
    created_at BIGINT UNSIGNED NOT NULL,
    reason VARCHAR(255) NOT NULL,
    hits BIGINT UNSIGNED NOT NULL DEFAULT 0,
    last_hit BIGINT UNSIGNED DEFAULT NULL,
    removed_at BIGINT UNSIGNED DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY entry (kind, target),
    KEY recent (removed_at, last_hit)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS glpi_plugin_superpowers_spam_sources (
    id INT UNSIGNED NOT NULL,
    mailcollectors_id INT UNSIGNED NOT NULL,
    entities_id INT UNSIGNED NOT NULL,
    sender VARCHAR(254) NOT NULL,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS glpi_plugin_superpowers_spam_messages (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    fingerprint CHAR(64) NOT NULL,
    binding CHAR(64) NOT NULL,
    archive_folder TEXT NULL,
    mailcollectors_id INT UNSIGNED NOT NULL,
    entities_id INT UNSIGNED NOT NULL,
    sender VARCHAR(254) NOT NULL,
    received_at BIGINT UNSIGNED NOT NULL,
    state VARCHAR(16) NOT NULL,
    payload LONGTEXT NULL,
    checksum CHAR(64) NOT NULL,
    tickets_id INT UNSIGNED DEFAULT NULL,
    followups_id INT UNSIGNED DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY delivery (fingerprint),
    KEY retention (state, received_at),
    KEY scope (entities_id, state)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS glpi_plugin_superpowers_spam_cursors (
    id INT UNSIGNED NOT NULL,
    binding CHAR(64) NOT NULL,
    validity BIGINT UNSIGNED NOT NULL,
    last_uid BIGINT UNSIGNED NOT NULL,
    cycle_max_uid INT UNSIGNED NOT NULL DEFAULT 0,
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
