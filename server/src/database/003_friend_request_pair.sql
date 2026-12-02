DROP INDEX IF EXISTS idx_friend_requests_pending_pair;

CREATE UNIQUE INDEX idx_friend_requests_pending_pair
ON friend_requests (
    LEAST(sender_id, recipient_id),
    GREATEST(sender_id, recipient_id)
)
WHERE status = 'pending';