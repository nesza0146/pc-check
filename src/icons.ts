import activity from 'lucide-static/icons/activity.svg?raw';
import arrowDownUp from 'lucide-static/icons/arrow-down-up.svg?raw';
import box from 'lucide-static/icons/box.svg?raw';
import check from 'lucide-static/icons/check.svg?raw';
import chevronDown from 'lucide-static/icons/chevron-down.svg?raw';
import chevronRight from 'lucide-static/icons/chevron-right.svg?raw';
import copy from 'lucide-static/icons/copy.svg?raw';
import cpu from 'lucide-static/icons/cpu.svg?raw';
import download from 'lucide-static/icons/download.svg?raw';
import externalLink from 'lucide-static/icons/external-link.svg?raw';
import fileSearch from 'lucide-static/icons/file-search.svg?raw';
import fingerprint from 'lucide-static/icons/fingerprint.svg?raw';
import folder from 'lucide-static/icons/folder.svg?raw';
import history from 'lucide-static/icons/history.svg?raw';
import layoutGrid from 'lucide-static/icons/layout-grid.svg?raw';
import listFilter from 'lucide-static/icons/list-filter.svg?raw';
import power from 'lucide-static/icons/power.svg?raw';
import search from 'lucide-static/icons/search.svg?raw';
import shieldCheck from 'lucide-static/icons/shield-check.svg?raw';
import x from 'lucide-static/icons/x.svg?raw';

const icons = new Map(Object.entries({
  activity, box, check, copy, cpu, download, fingerprint, folder, history, power, search, x,
  'arrow-down-up': arrowDownUp, 'chevron-down': chevronDown, 'chevron-right': chevronRight,
  'external-link': externalLink, 'file-search': fileSearch, 'layout-grid': layoutGrid,
  'list-filter': listFilter, 'shield-check': shieldCheck,
}));

export const categoryIcons: Record<string, string> = {
  all: 'layout-grid',
  'process-analysis': 'activity',
  'file-analysis': 'file-search',
  'windows-forensics': 'history',
  'custom-utilities': 'cpu',
};

export function setIcon(element: HTMLElement, name: string): void {
  // Only trusted, bundled Lucide SVGs are inserted as markup.
  element.innerHTML = icons.get(name) ?? box;
  element.querySelector('svg')?.setAttribute('aria-hidden', 'true');
}

export function icon(name: string): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = 'icon';
  setIcon(element, name);
  return element;
}
