import type { Catalog } from './types';

export function localUrl(path: string): string {
  return `./${path.split('/').map(encodeURIComponent).join('/')}`;
}

export async function loadCatalog(): Promise<Catalog> {
  const response = await fetch(localUrl('tools.json'));
  if (!response.ok) throw new Error(`Could not load directory (${response.status})`);
  const catalog: Catalog = await response.json();
  if (!Array.isArray(catalog.tools) || !Array.isArray(catalog.categories)) {
    throw new Error('Invalid directory manifest');
  }
  return catalog;
}
