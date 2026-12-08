import { notify } from './notifications';

export async function copyChecksum(value: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
    notify('SHA-256 checksum copied.');
  } catch {
    notify('Couldn’t copy automatically. Select the checksum and copy it manually.');
  }
}
