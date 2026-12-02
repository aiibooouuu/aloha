
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { restoreBackup } from './backupRestoreCoordinator';

const mocks = vi.hoisted(() => {
const storage = new Map<string, string>();

return {
    storage,

    asyncStorage: {
    getItem: vi.fn(async (key: string) => storage.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
        storage.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
        storage.delete(key);
    }),
    },

    prepareBackupRestore: vi.fn(),
    getDeviceIdentityV3: vi.fn(),
    restoreDeviceIdentityV3: vi.fn(),
    restoreDiaryEntries: vi.fn(),
    restoreDailyHistory: vi.fn(),
    restoreBackupPreferences: vi.fn(),
    restoreFriends: vi.fn(),

    deriveBackupEncryptionKey: vi.fn(),
    deriveBackupRecoverySigningKey: vi.fn(),

    saveBackupEncryptionKey: vi.fn(),
    getBackupEncryptionKey: vi.fn(),
    removeBackupEncryptionKey: vi.fn(),

    saveRecoverySigningPrivateKey: vi.fn(),
    getRecoverySigningPrivateKey: vi.fn(),
    removeRecoverySigningPrivateKey: vi.fn(),

    getX25519PrivateKey: vi.fn(),
    saveX25519PrivateKey: vi.fn(),
    removeX25519PrivateKey: vi.fn(),

    getEd25519PrivateKey: vi.fn(),
    saveEd25519PrivateKey: vi.fn(),
    removeEd25519PrivateKey: vi.fn(),

    clearAuthSession: vi.fn(),
    authenticateRestoredDevice: vi.fn(),
};
});

vi.mock('@react-native-async-storage/async-storage', () => ({
default: mocks.asyncStorage,
}));

vi.mock('@/services/backupRestoreService', () => ({
prepareBackupRestore: mocks.prepareBackupRestore,
}));

vi.mock('@/crypto/backupKeyDerivation', () => ({
deriveBackupEncryptionKey: mocks.deriveBackupEncryptionKey,
deriveBackupRecoverySigningKey: mocks.deriveBackupRecoverySigningKey,
}));

vi.mock('@/crypto/deviceIdentityV3', () => ({
getDeviceIdentityV3: mocks.getDeviceIdentityV3,
restoreDeviceIdentityV3: mocks.restoreDeviceIdentityV3,
}));

vi.mock('@/storage/diary', () => ({
restoreDiaryEntries: mocks.restoreDiaryEntries,
}));

vi.mock('@/storage/storage', () => ({
STORAGE_KEYS: {
    profile: '@aloha/profile',
    dailyHistory: '@aloha/daily-history',
    friends: '@aloha/friends',
    themeMode: '@aloha:themeMode',
    homeMode: '@aloha/home-mode',
    identityV3: '@aloha/identity-v3',
},
restoreDailyHistory: mocks.restoreDailyHistory,
restoreBackupPreferences: mocks.restoreBackupPreferences,
}));

vi.mock('@/storage/friends', () => ({
restoreFriends: mocks.restoreFriends,
}));

vi.mock('@/storage/backupKeyStorage', () => ({
saveBackupEncryptionKey: mocks.saveBackupEncryptionKey,
getBackupEncryptionKey: mocks.getBackupEncryptionKey,
removeBackupEncryptionKey: mocks.removeBackupEncryptionKey,
saveRecoverySigningPrivateKey: mocks.saveRecoverySigningPrivateKey,
getRecoverySigningPrivateKey: mocks.getRecoverySigningPrivateKey,
removeRecoverySigningPrivateKey: mocks.removeRecoverySigningPrivateKey,
}));

vi.mock('@/storage/secureIdentity', () => ({
getX25519PrivateKey: mocks.getX25519PrivateKey,
saveX25519PrivateKey: mocks.saveX25519PrivateKey,
removeX25519PrivateKey: mocks.removeX25519PrivateKey,
getEd25519PrivateKey: mocks.getEd25519PrivateKey,
saveEd25519PrivateKey: mocks.saveEd25519PrivateKey,
removeEd25519PrivateKey: mocks.removeEd25519PrivateKey,
}));

vi.mock('@/storage/session', () => ({
clearAuthSession: mocks.clearAuthSession,
}));

vi.mock('@/services/authService', () => ({
authenticateRestoredDevice: mocks.authenticateRestoredDevice,
}));

const testPayload = {
schemaVersion: 1,
createdAt: '2026-11-29T12:00:00.000Z',
identity: {
    deviceId: 'aloha_0123456789abcdef0123456789abcdef',
    x25519PublicKey: 'a'.repeat(64),
    ed25519PublicKey: 'b'.repeat(64),
    x25519PrivateKey: 'c'.repeat(64),
    ed25519PrivateKey: 'd'.repeat(64),
    createdAt: '2026-11-29T12:00:00.000Z',
},
profile: {
    name: 'Test User',
    avatarSeed: 'test-seed',
    createdAt: '2026-11-29T12:00:00.000Z',
},
diaryEntries: [],
dailyHistory: [],
friends: [],
preferences: {
    themeMode: 'system',
    homeMode: 'default',
},
};

function configureSuccessfulRestore() {
mocks.prepareBackupRestore.mockResolvedValue(testPayload);
mocks.getDeviceIdentityV3.mockResolvedValue(null);

mocks.getX25519PrivateKey.mockResolvedValue(null);
mocks.getEd25519PrivateKey.mockResolvedValue(null);
mocks.getBackupEncryptionKey.mockResolvedValue(null);
mocks.getRecoverySigningPrivateKey.mockResolvedValue(null);

mocks.deriveBackupEncryptionKey.mockReturnValue('test-encryption-key');
mocks.deriveBackupRecoverySigningKey.mockReturnValue({
    privateKey: 'test-recovery-private-key',
    publicKey: 'test-recovery-public-key',
});

mocks.restoreDeviceIdentityV3.mockResolvedValue(undefined);
mocks.restoreDiaryEntries.mockResolvedValue(undefined);
mocks.restoreDailyHistory.mockResolvedValue(undefined);
mocks.restoreBackupPreferences.mockResolvedValue(undefined);
mocks.restoreFriends.mockResolvedValue(undefined);

mocks.saveBackupEncryptionKey.mockResolvedValue(undefined);
mocks.saveRecoverySigningPrivateKey.mockResolvedValue(undefined);

mocks.clearAuthSession.mockResolvedValue(undefined);
mocks.authenticateRestoredDevice.mockResolvedValue({
    deviceId: testPayload.identity.deviceId,
    token: 'test-session-token',
    expiresAt: '2027-01-01T00:00:00.000Z',
});
}

describe('backupRestoreCoordinator', () => {
beforeEach(() => {
    vi.clearAllMocks();
    mocks.storage.clear();
    configureSuccessfulRestore();
});

it('restores local data and authenticates the recovered identity', async () => {
    const result = await restoreBackup(
    '  abandon ability able about above absent absorb abstract absurd abuse access accident  ',
    );

    expect(result).toEqual({
    status: 'restored',
    deviceId: testPayload.identity.deviceId,
    authenticated: true,
    });

    expect(mocks.prepareBackupRestore).toHaveBeenCalledWith(
    'abandon ability able about above absent absorb abstract absurd abuse access accident',
    );

    expect(mocks.restoreDeviceIdentityV3).toHaveBeenCalledWith(
    testPayload.identity,
    );

    expect(mocks.clearAuthSession).toHaveBeenCalledOnce();
    expect(mocks.authenticateRestoredDevice).toHaveBeenCalledOnce();
});

it('preserves restored data when server authentication fails', async () => {
    mocks.authenticateRestoredDevice.mockRejectedValue(
    new Error('Server unavailable'),
    );

    const result = await restoreBackup(
    'abandon ability able about above absent absorb abstract absurd abuse access accident',
    );

    expect(result).toEqual({
    status: 'restored',
    deviceId: testPayload.identity.deviceId,
    authenticated: false,
    authenticationError: 'Server unavailable',
    });

    expect(mocks.restoreDeviceIdentityV3).toHaveBeenCalledOnce();
    expect(mocks.clearAuthSession).toHaveBeenCalledOnce();
});

it('does not modify local data when recovery verification fails', async () => {
    mocks.prepareBackupRestore.mockRejectedValue(
    new Error('Invalid recovery phrase'),
    );

    await expect(
    restoreBackup('invalid recovery phrase'),
    ).rejects.toThrow('Invalid recovery phrase');

    expect(mocks.restoreDeviceIdentityV3).not.toHaveBeenCalled();
    expect(mocks.clearAuthSession).not.toHaveBeenCalled();
    expect(mocks.authenticateRestoredDevice).not.toHaveBeenCalled();
});

it('refuses to overwrite a different existing identity', async () => {
    mocks.getDeviceIdentityV3.mockResolvedValue({
    deviceId: 'aloha_ffffffffffffffffffffffffffffffff',
    x25519PublicKey: 'e'.repeat(64),
    ed25519PublicKey: 'f'.repeat(64),
    });

    await expect(
    restoreBackup(
        'abandon ability able about above absent absorb abstract absurd abuse access accident',
    ),
    ).rejects.toThrow('A different Aloha identity already exists');

    expect(mocks.restoreDeviceIdentityV3).not.toHaveBeenCalled();
    expect(mocks.clearAuthSession).not.toHaveBeenCalled();
});

it('rolls back local storage when restoration fails', async () => {
    mocks.storage.set('@aloha/profile', 'previous-profile');

    mocks.restoreDiaryEntries.mockRejectedValueOnce(
    new Error('Diary storage failed'),
    );

    await expect(
    restoreBackup(
        'abandon ability able about above absent absorb abstract absurd abuse access accident',
    ),
    ).rejects.toThrow('Diary storage failed');

    expect(
    mocks.storage.get('@aloha/profile'),
    ).toBe('previous-profile');

    expect(mocks.clearAuthSession).not.toHaveBeenCalled();
    expect(mocks.authenticateRestoredDevice).not.toHaveBeenCalled();
});

it('releases the restore lock after a failed attempt', async () => {
    mocks.prepareBackupRestore
    .mockRejectedValueOnce(new Error('Temporary failure'))
    .mockResolvedValueOnce(testPayload);

    await expect(
    restoreBackup('abandon ability able about above absent absorb abstract absurd abuse access accident'),
    ).rejects.toThrow('Temporary failure');

    const result = await restoreBackup(
    'abandon ability able about above absent absorb abstract absurd abuse access accident',
    );

    expect(result.authenticated).toBe(true);
});

it('rolls back local data when clearing the old session fails', async () => {
  mocks.storage.set('@aloha/profile', 'previous-profile');

  mocks.clearAuthSession.mockRejectedValue(
    new Error('Session storage unavailable'),
  );

  await expect(
    restoreBackup(
      'abandon ability able about above absent absorb abstract absurd abuse access accident',
    ),
  ).rejects.toThrow('Session storage unavailable');

  expect(mocks.storage.get('@aloha/profile')).toBe('previous-profile');
  expect(mocks.authenticateRestoredDevice).not.toHaveBeenCalled();
});

it('reports an explicit error when rollback is incomplete', async () => {
  mocks.storage.set('@aloha/profile', 'previous-profile');

  let writeCount = 0;

  mocks.asyncStorage.setItem.mockImplementation(
    async (key: string, value: string) => {
      writeCount += 1;

      // First write restores the new profile.
      // Second write attempts to roll back the old profile.
      if (writeCount === 2) {
        throw new Error('Rollback storage unavailable');
      }

      mocks.storage.set(key, value);
    },
  );

  mocks.restoreDiaryEntries.mockRejectedValue(
    new Error('Diary storage failed'),
  );

  await expect(
    restoreBackup(
      'abandon ability able about above absent absorb abstract absurd abuse access accident',
    ),
  ).rejects.toThrow('Backup restoration failed, and rollback was incomplete');
});

it('prevents two restorations from running simultaneously', async () => {
  let resolvePreparation!: (payload: typeof testPayload) => void;

  mocks.prepareBackupRestore.mockReturnValue(
    new Promise((resolve) => {
      resolvePreparation = resolve;
    }),
  );

  const firstRestore = restoreBackup(
    'abandon ability able about above absent absorb abstract absurd abuse access accident',
  );

  // Allow the first restore to enter its pending preparation.
  await Promise.resolve();

  await expect(
    restoreBackup(
      'abandon ability able about above absent absorb abstract absurd abuse access accident',
    ),
  ).rejects.toThrow('A backup restoration is already running');

  resolvePreparation(testPayload);

  const result = await firstRestore;

  expect(result.authenticated).toBe(true);
});


});
