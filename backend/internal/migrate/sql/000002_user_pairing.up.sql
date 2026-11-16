ALTER TABLE users
  ADD COLUMN partner_id BIGINT UNSIGNED NULL,
  ADD COLUMN pairing_code CHAR(6) NULL,
  ADD COLUMN pairing_expires_at DATETIME(3) NULL,
  ADD COLUMN pairing_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN pairing_retry_at DATETIME(3) NULL,
  ADD UNIQUE KEY uq_users_partner_id (partner_id),
  ADD UNIQUE KEY uq_users_pairing_code (pairing_code),
  ADD CONSTRAINT fk_users_partner FOREIGN KEY (partner_id) REFERENCES users(id);
