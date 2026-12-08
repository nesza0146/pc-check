import type { Tool } from './types';

export function searchIndex(tool: Tool, category: string): string {
  return [
    tool.name, tool.description, tool.fullDescription, tool.developer, tool.platform, category,
    ...tool.downloads.flatMap((download) => [download.filename, download.extension, download.architecture]),
  ].filter(Boolean).join(' ').toLowerCase();
}

export function searchTerms(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

export function bindSearch(onSearch: (value: string) => void): (value: string) => void {
  const input = document.querySelector<HTMLInputElement>('#search')!;
  const clear = document.querySelector<HTMLButtonElement>('#clear-search')!;
  const shortcut = document.querySelector<HTMLElement>('#search-key')!;

  function update(): void {
    clear.hidden = input.value === '';
    shortcut.hidden = !clear.hidden;
    onSearch(input.value);
  }

  input.addEventListener('input', update);
  clear.addEventListener('click', () => {
    input.value = '';
    update();
    input.focus();
  });
  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey && !event.altKey && event.key.toLowerCase() === 'k' && !input.disabled) {
      event.preventDefault();
      input.focus();
      input.select();
    }
    if (event.key === 'Escape' && (document.activeElement === input || document.activeElement === clear)) {
      if (input.value) {
        event.preventDefault();
        clear.click();
      } else {
        input.blur();
      }
    }
  });
  return (value) => {
    input.value = value;
    update();
  };
}
