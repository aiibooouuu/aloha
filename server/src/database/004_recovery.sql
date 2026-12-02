
-- ============================================
-- ALOHA V3: BACKUP RECOVERY
-- Migration: 004_recovery.sql
-- ============================================

-- 1. Store the recovery signing public key.
-- The private key is derived locally from the
-- recovery phrase and is never uploaded.

ALTER TABLE users
ADD COLUMN IF NOT EXISTS recovery_ed25519_public_key TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS
idx_users_recovery_public_key
ON users (recovery_ed25519_public_key)
WHERE recovery_ed25519_public_key IS NOT NULL;


-- 2. Persistent, one-time recovery challenges.
-- Only the SHA-256 hash is stored.

CREATE TABLE IF NOT EXISTS recovery_challenges (
    id BIGSERIAL PRIMARY KEY,
    user_id TEXT NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
    challenge_hash CHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS
idx_recovery_challenges_user
ON recovery_challenges (user_id);

CREATE INDEX IF NOT EXISTS
idx_recovery_challenges_expiry
ON recovery_challenges (expires_at);


-- 3. Separate restricted recovery sessions.
-- These are NOT normal authenticated sessions.

CREATE TABLE IF NOT EXISTS recovery_sessions (
    id BIGSERIAL PRIMARY KEY,
    token_hash CHAR(64) NOT NULL UNIQUE,
    user_id TEXT NOT NULL
        REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS
idx_recovery_sessions_user
ON recovery_sessions (user_id);

CREATE INDEX IF NOT EXISTS
idx_recovery_sessions_expiry
ON recovery_sessions (expires_at);
