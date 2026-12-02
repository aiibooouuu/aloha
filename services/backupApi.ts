
/**
 * Aloha Backup API
 *
 * Handles communication with the Fastify backup endpoints.
 *
 * Responsibilities:
 * - Upload encrypted backups.
 * - Retrieve encrypted backups.
 * - Attach authentication tokens.
 * - Handle expired sessions and missing backups.
 *
 * Encryption and signing remain in backupManager.ts.
 */

import { NETWORK_CONFIG } from '@/constants/network';
import {
  clearAuthSession,
  getAuthSession,
} from '@/storage/session';
import type { BackupUpload } from '@/crypto/backupManager';

// --------------------------------------------------
// Types
// --------------------------------------------------

export type RemoteBackup = {
  version: number;
  ciphertext: string;
  nonce: string;
  signature: string;
  updated_at: string;
};

type UploadResponse = {
  status: 'backup_saved';
  version: number;
};

type RetrieveResponse = {
  backup: RemoteBackup;
};

// --------------------------------------------------
// API errors
// --------------------------------------------------

export class BackupApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'BackupApiError';
  }
}

// --------------------------------------------------
// Authenticated request helper
// --------------------------------------------------

async function backupRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T | null> {
  const session = await getAuthSession();

  if (!session) {
    throw new BackupApiError(
      'Authentication required. Please sign in again.',
      401,
    );
  }

  let response: Response;

  try {
    response = await fetch(
      `${NETWORK_CONFIG.apiUrl}/backups${path}`,
      {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
          ...options.headers,
        },
      },
    );
  } catch {
    throw new Error(
      'Could not connect to the Aloha backup server. Check your network connection.',
    );
  }

  if (response.status === 404 && options.method === 'GET') {
    return null;
  }

  const result: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      result &&
      typeof result === 'object' &&
      'error' in result &&
      typeof result.error === 'string'
        ? result.error
        : 'Backup request failed.';

    if (response.status === 401) {
      await clearAuthSession();
    }

    throw new BackupApiError(message, response.status);
  }

  return result as T;
}

// --------------------------------------------------
// Upload backup
// --------------------------------------------------

export async function uploadBackup(
  backup: BackupUpload,
): Promise<number> {
  const result = await backupRequest<UploadResponse>(
    '',
    {
      method: 'PUT',
      body: JSON.stringify(backup),
    },
  );

  if (
    !result ||
    result.status !== 'backup_saved' ||
    result.version !== backup.version
  ) {
    throw new Error(
      'The server returned an invalid backup upload response.',
    );
  }

  return result.version;
}

// --------------------------------------------------
// Retrieve backup
// --------------------------------------------------

export async function getRemoteBackup(): Promise<RemoteBackup | null> {
  const result = await backupRequest<RetrieveResponse>(
    '',
    {
      method: 'GET',
    },
  );

  if (!result) {
    return null;
  }

  const backup = result.backup;

  if (
    !backup ||
    !Number.isSafeInteger(backup.version) ||
    backup.version < 1 ||
    typeof backup.ciphertext !== 'string' ||
    typeof backup.nonce !== 'string' ||
    typeof backup.signature !== 'string' ||
    typeof backup.updated_at !== 'string'
  ) {
    throw new Error(
      'The server returned an invalid backup.',
    );
  }

  return backup;
}
