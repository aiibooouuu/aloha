
import { randomBytes } from 'node:crypto';

const CHALLENGE_BYTES = 32;
const CHALLENGE_EXPIRY_MS = 5 * 60 * 1000;

export type AuthChallenge = {
challenge: string;
deviceId: string;
expiresAt: number;
};

const challenges = new Map<string, AuthChallenge>();

// Generate a cryptographically secure challenge
export const createChallenge = (deviceId: string): AuthChallenge => {
const challenge = randomBytes(CHALLENGE_BYTES).toString('hex');

const authChallenge: AuthChallenge = {
    challenge,
    deviceId,
    expiresAt: Date.now() + CHALLENGE_EXPIRY_MS,
};

challenges.set(challenge, authChallenge);

return authChallenge;
};

// Retrieve and validate a challenge
export const getChallenge = (
challenge: string,
deviceId: string
): AuthChallenge | null => {
const stored = challenges.get(challenge);

if (!stored) {
    return null;
}

if (stored.deviceId !== deviceId) {
    return null;
}

if (Date.now() > stored.expiresAt) {
    challenges.delete(challenge);
    return null;
}

return stored;
};

// Consume a challenge after successful verification
export const consumeChallenge = (challenge: string): boolean => {
return challenges.delete(challenge);
};
