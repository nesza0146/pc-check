import '@fontsource-variable/inter/index.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import './styles/main.css';
import { loadCatalog } from './config';
import { createRows } from './directory';
import { filterDirectory, type Filters } from './filters';
import { categoryIcons, icon, setIcon } from './icons';
import { bindSearch, searchIndex } from './search';
import type { Catalog } from './types';

function showUpdate(updatedAt?: string): void {
  if (!updatedAt) return;
  const date = new Date(updatedAt);
  if (Number.isNaN(date.valueOf())) return;
  const update = document.querySelector<HTMLElement>('#repository-update')!;
  const time = update.querySelector('time')!;
  time.dateTime = updatedAt;
  time.textContent = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
  update.hidden = false;
}

function mountDirectory(catalog: Catalog): void {
  const nav = document.querySelector<HTMLElement>('#categories')!;
  const mobile = document.querySelector<HTMLSelectElement>('#mobile-category')!;
  const sort = document.querySelector<HTMLSelectElement>('#sort')!;
  const available = document.querySelector<HTMLInputElement>('#available-only')!;
  const body = document.querySelector<HTMLTableSectionElement>('#directory')!;
  const results = document.querySelector<HTMLElement>('#results')!;
  const empty = document.querySelector<HTMLElement>('#empty')!;
  const search = document.querySelector<HTMLInputElement>('#search')!;
  const heading = document.querySelector<HTMLElement>('#category-heading')!;
  const crumb = document.querySelector<HTMLElement>('#breadcrumb-category')!;
  const categories = [{ id: 'all', name: 'All Tools' }, ...catalog.categories];
  const names = new Map(categories.map(({ id, name }) => [id, name]));
  const buttons = new Map<string, HTMLButtonElement>();
  const filters: Filters = { category: 'all', query: '', availableOnly: false, sort: 'directory' };

  const entries = catalog.tools.map((tool) => ({
    tool,
    search: searchIndex(tool, names.get(tool.category) ?? tool.category),
    ...createRows(tool, (control) => {
      if (filters.sort === 'size') {
        render();
        control.focus({ preventScroll: true });
      }
    }),
  }));

  function render(): void {
    const matches = filterDirectory(entries, filters);
    const categoryName = names.get(filters.category) ?? 'All Tools';
    const scopeCount = entries.filter(({ tool }) => filters.category === 'all' || tool.category === filters.category).length;
    heading.textContent = categoryName;
    crumb.textContent = categoryName;
    const count = document.createElement('strong');
    count.textContent = String(matches.length);
    const label = matches.length === scopeCount
      ? (scopeCount === 1 ? 'application' : 'applications')
      : `of ${scopeCount} applications`;
    results.replaceChildren(count, ` ${label}`);
    body.replaceChildren(...matches.flatMap(({ row, detailRow }) => [row, detailRow]));
    empty.hidden = matches.length > 0;
  }

  function selectCategory(id: string): void {
    filters.category = id;
    mobile.value = id;
    buttons.forEach((button, key) => button.setAttribute('aria-pressed', String(key === id)));
    render();
  }

  for (const { id, name } of categories) {
    const total = id === 'all' ? entries.length : entries.filter(({ tool }) => tool.category === id).length;
    const button = document.createElement('button');
    const label = document.createElement('span');
    const count = document.createElement('span');
    button.type = 'button';
    label.textContent = name;
    count.textContent = String(total);
    count.className = 'category-count technical';
    button.append(icon(categoryIcons[id] ?? 'folder'), label, count);
    button.addEventListener('click', () => selectCategory(id));
    buttons.set(id, button);
    nav.append(button);
    mobile.add(new Option(`${name} (${total})`, id));
  }

  for (const control of [mobile, sort, available, search]) control.disabled = false;
  mobile.addEventListener('change', () => selectCategory(mobile.value));
  sort.addEventListener('change', () => { filters.sort = sort.value; render(); });
  available.addEventListener('change', () => { filters.availableOnly = available.checked; render(); });

  const setSearch = bindSearch((query) => { filters.query = query; render(); });
  document.querySelector('#reset-filters')?.addEventListener('click', () => {
    available.checked = false;
    filters.availableOnly = false;
    setSearch('');
    selectCategory('all');
    search.focus();
  });
  selectCategory('all');
  const initialQuery = new URLSearchParams(location.hash.slice(1)).get('q');
  if (initialQuery) setSearch(initialQuery);
}

async function main(): Promise<void> {
  document.querySelectorAll<HTMLElement>('[data-icon]').forEach((element) => {
    setIcon(element, element.dataset.icon ?? 'box');
  });
  const directory = document.querySelector('#directory');
  if (!directory) {
    bindSearch(() => {});
    document.querySelector<HTMLFormElement>('form.search')?.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = document.querySelector<HTMLInputElement>('#search')!.value.trim();
      location.href = `./index.html${value ? `#${new URLSearchParams({ q: value })}` : ''}`;
    });
  }

  try {
    const catalog = await loadCatalog();
    showUpdate(catalog.updatedAt);
    if (directory) mountDirectory(catalog);
  } catch (error) {
    console.error(error);
    if (!directory) return;
    document.querySelector('#results')!.textContent = 'Directory unavailable';
    document.querySelector<HTMLElement>('#empty')!.hidden = false;
    document.querySelector('#empty-title')!.textContent = 'The directory could not be loaded.';
    document.querySelector('#empty-message')!.textContent = 'Reload the page to try again.';
    document.querySelector<HTMLButtonElement>('#reset-filters')!.hidden = true;
  }
}

void main();
