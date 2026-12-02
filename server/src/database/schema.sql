
-- ============================================
-- ALOHA V3 - INITIAL DATABASE SCHEMA
-- ============================================

-- 1. USERS
-- Public identity information only.
-- Private keys must NEVER reach the server.

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    display_name VARCHAR(50) NOT NULL,
    x25519_public_key CHAR(64) NOT NULL,
    ed25519_public_key CHAR(64) NOT NULL,
    blobtar_seed TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT users_x25519_key_length
        CHECK (x25519_public_key ~ '^[0-9a-fA-F]{64}$'),

    CONSTRAINT users_ed25519_key_length
        CHECK (ed25519_public_key ~ '^[0-9a-fA-F]{64}$')
);


-- 2. FRIEND REQUESTS
-- Stores requests between registered users.

CREATE TABLE IF NOT EXISTS friend_requests (
    id UUID PRIMARY KEY,
    sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT friend_requests_different_users
        CHECK (sender_id <> recipient_id),

    CONSTRAINT friend_requests_valid_status
        CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled'))
);

CREATE INDEX IF NOT EXISTS idx_friend_requests_recipient
    ON friend_requests(recipient_id, created_at DESC)
    WHERE status = 'pending';

CREATE UNIQUE INDEX IF NOT EXISTS idx_friend_requests_pending_pair
    ON friend_requests(sender_id, recipient_id)
    WHERE status = 'pending';


-- 3. FRIENDSHIPS
-- A friendship is stored as an ordered pair.
-- Smaller user ID is always user_a.

CREATE TABLE IF NOT EXISTS friendships (
    user_a TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_b TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (user_a, user_b),

    CONSTRAINT friendships_different_users
        CHECK (user_a < user_b)
);

CREATE INDEX IF NOT EXISTS idx_friendships_user_b
    ON friendships(user_b);


-- 4. PRESENCE
-- Stores encrypted presence only.
-- The server cannot read mood or action.

CREATE TABLE IF NOT EXISTS presence (
    owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    viewer_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ciphertext TEXT NOT NULL,
    nonce VARCHAR(48) NOT NULL,
    counter BIGINT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (owner_id, viewer_id),

    CONSTRAINT presence_different_users
        CHECK (owner_id <> viewer_id),

    CONSTRAINT presence_valid_counter
        CHECK (counter >= 0)
);

CREATE INDEX IF NOT EXISTS idx_presence_expiry
    ON presence(expires_at);


-- 5. PENDING SENDS
-- One-shot encrypted gestures.
-- No free-text messages are stored.

CREATE TABLE IF NOT EXISTS pending_sends (
    id UUID PRIMARY KEY,
    sender_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ciphertext TEXT NOT NULL,
    nonce VARCHAR(48) NOT NULL,
    counter BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),

    CONSTRAINT pending_sends_different_users
        CHECK (sender_id <> recipient_id),

    CONSTRAINT pending_sends_valid_counter
        CHECK (counter >= 0)
);

CREATE INDEX IF NOT EXISTS idx_pending_sends_recipient
    ON pending_sends(recipient_id, created_at);


-- 6. ENCRYPTED BACKUPS
-- Backup payload is encrypted on the client.
-- The server stores ciphertext and signature metadata.

CREATE TABLE IF NOT EXISTS backups (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    ciphertext TEXT NOT NULL,
    nonce VARCHAR(48) NOT NULL,
    signature TEXT NOT NULL,
    version BIGINT NOT NULL DEFAULT 1,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT backups_valid_version
        CHECK (version > 0)
);


-- ============================================
-- END OF INITIAL SCHEMA
-- ============================================
