ALTER TABLE users DROP FOREIGN KEY fk_users_partner;
ALTER TABLE users
  DROP INDEX uq_users_partner_id,
  DROP INDEX uq_users_pairing_code,
  DROP COLUMN partner_id,
  DROP COLUMN pairing_code,
  DROP COLUMN pairing_expires_at,
  DROP COLUMN pairing_attempts,
  DROP COLUMN pairing_retry_at;
