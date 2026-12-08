import { searchTerms } from './search';
import type { Download, Tool } from './types';

export interface DirectoryEntry {
  tool: Tool;
  search: string;
  selectedDownload(): Download | undefined;
}

export interface Filters {
  category: string;
  query: string;
  availableOnly: boolean;
  sort: string;
}

const byName = (a: DirectoryEntry, b: DirectoryEntry) => a.tool.name.localeCompare(b.tool.name, 'en');

function added(entry: DirectoryEntry): string {
  return [entry.tool.addedAt ?? '', ...entry.tool.downloads.map((download) => download.addedAt ?? '')].sort().at(-1) ?? '';
}

export function filterDirectory<Entry extends DirectoryEntry>(entries: Entry[], filters: Filters): Entry[] {
  const terms = searchTerms(filters.query);
  const matches = entries.filter(({ tool, search }) =>
    (filters.category === 'all' || tool.category === filters.category)
    && (!filters.availableOnly || tool.available)
    && terms.every((term) => search.includes(term)));

  switch (filters.sort) {
    case 'name': return matches.sort(byName);
    case 'size': return matches.sort((a, b) =>
      (a.selectedDownload()?.size ?? Infinity) - (b.selectedDownload()?.size ?? Infinity) || byName(a, b));
    case 'recent': return matches.sort((a, b) => added(b).localeCompare(added(a)));
    default: return matches;
  }
}
