ALTER TABLE users
  MODIFY COLUMN partner_id BIGINT UNSIGNED NULL COMMENT '搭档的用户 ID，未配对时为空',
  MODIFY COLUMN pairing_code CHAR(6) NULL COMMENT '用于配对的 6 位数字邀请码',
  MODIFY COLUMN pairing_expires_at DATETIME(3) NULL COMMENT '配对邀请码的过期时间',
  MODIFY COLUMN pairing_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '当前限流窗口内提交邀请码的次数',
  MODIFY COLUMN pairing_retry_at DATETIME(3) NULL COMMENT '当前提交邀请码限流窗口的结束时间';
