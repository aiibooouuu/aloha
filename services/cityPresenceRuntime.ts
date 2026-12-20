/**
 * Real wiring for the City presence service: HTTP API, auth session, V3 identity, local storage.
 * Reuses the existing authService (no second auth path) and the existing V3 identity (never regenerated).
 */
import { NETWORK_CONFIG } from '@/constants/network';
import { getDeviceIdentityV3 } from '@/crypto/deviceIdentityV3';
import { authenticateDevice, getCurrentSession } from '@/services/authService';
import { clearAuthSession } from '@/storage/session';
import { createAsyncStorageCounterStore, loadPresenceSharing } from '@/services/cityPresence';

import { createCityPresenceService } from './cityPresenceService';
import type { EncryptedPresenceRecord, PresenceApi } from './cityPresenceProtocol';

async function getToken(): Promise<string> {
  const session = await getCurrentSession();
  if (session) return session.token;
  return (await authenticateDevice()).token;
}

async function refreshToken(): Promise<string> {
  await clearAuthSession();
  return (await authenticateDevice()).token;
}

async function call(method: 'GET' | 'PUT', path: string, body?: unknown) {
  const attempt = async (token: string) => {
    const response = await fetch(`${NETWORK_CONFIG.apiUrl}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const data: unknown = await response.json().catch(() => null);
    return { status: response.status, data };
  };

  let result = await attempt(await getToken());
  if (result.status === 401) result = await attempt(await refreshToken()); // expired session: re-auth once
  return result;
}

const api: PresenceApi = {
  async put(friendDeviceId, body) {
    const { status } = await call('PUT', `/presence/${friendDeviceId}`, body);
    return { status };
  },
  async getAll() {
    const { status, data } = await call('GET', '/presence');
    if (status !== 200 || !data || typeof data !== 'object' || !Array.isArray((data as { presence?: unknown }).presence)) {
      throw new Error(`Could not load friends presence (${status}).`);
    }
    return (data as { presence: EncryptedPresenceRecord[] }).presence;
  },
};

export function createCityPresenceRuntime() {
  return createCityPresenceService({
    api,
    counters: createAsyncStorageCounterStore(),
    isSharingEnabled: loadPresenceSharing,
    getIdentity: async () => {
      const identity = await getDeviceIdentityV3();
      return identity ? { deviceId: identity.deviceId, x25519PrivateKey: identity.x25519PrivateKey } : null;
    },
  });
}