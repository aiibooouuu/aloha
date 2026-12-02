
import { createBackupPayload } from '@/storage/backupPayload';
import { validateBackupPayload } from '@/storage/backupValidation';
import type { BackupPayload } from '@/types/backup';

export async function createValidatedBackupPayload(): Promise<BackupPayload> {
  const payload = await createBackupPayload();

  if (!validateBackupPayload(payload)) {
    throw new Error(
      'Backup validation failed. Your local data has not been changed.',
    );
  }

  return payload;
}
