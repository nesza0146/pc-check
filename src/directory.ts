import { copyChecksum } from './clipboard';
import { localUrl } from './config';
import { downloadable, downloadAction, websiteLink } from './downloads';
import { categoryIcons, icon } from './icons';
import type { Download, Tool } from './types';

function appIcon(tool: Tool): HTMLElement {
  const frame = document.createElement('span');
  frame.className = 'app-icon';
  frame.dataset.category = tool.category;
  const fallback = icon(tool.glyph ?? categoryIcons[tool.category] ?? 'box');
  if (tool.icon) {
    const img = document.createElement('img');
    img.src = localUrl(tool.icon);
    img.alt = '';
    img.width = 32;
    img.height = 32;
    frame.classList.add('original');
    img.addEventListener('error', () => {
      frame.classList.remove('original');
      img.replaceWith(fallback);
    }, { once: true });
    frame.append(img);
  } else {
    frame.append(fallback);
  }
  return frame;
}

function detailsFor(tool: Tool, download?: Download): DocumentFragment {
  const content = document.createDocumentFragment();
  const description = document.createElement('p');
  description.textContent = tool.fullDescription ?? tool.description;
  const fields = document.createElement('dl');
  const website = tool.website ?? tool.downloads.find((entry) => entry.downloadType === 'external' && !entry.direct)?.path;

  function field(label: string, value: string | HTMLElement | null | undefined, technical = false): void {
    if (!value) return;
    const group = document.createElement('div');
    const term = document.createElement('dt');
    const definition = document.createElement('dd');
    term.textContent = label;
    definition.append(value);
    definition.classList.toggle('technical', technical);
    group.append(term, definition);
    fields.append(group);
  }

  field('Developer', tool.developer);
  field('Operating systems', tool.platform);
  field('Architecture', download?.architecture ?? tool.architecture, true);
  field('Version', download?.version ?? tool.version, true);
  field('License', tool.license);
  const publisher = tool.downloads.some((entry) => entry.downloadType === 'external');
  const availability = download?.downloadType === 'local' ? 'Hosted on PC Check'
    : download?.downloadType === 'release' ? 'GitHub Release asset'
    : publisher ? 'From the publisher' : 'Unavailable';
  field('Availability', availability);
  if (website) field('Website', websiteLink(website));
  field('Original filename', download?.filename, true);
  if (download?.size != null) {
    field('File size', `${download.displaySize} (${download.size.toLocaleString('en-US')} bytes)`, true);
  }
  if (download?.sha256) {
    const checksum = document.createElement('span');
    const value = document.createElement('code');
    value.textContent = download.sha256;
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'icon-button';
    copy.title = 'Copy SHA-256';
    copy.setAttribute('aria-label', `Copy SHA-256 for ${download.filename}`);
    copy.append(icon('copy'));
    const hash = download.sha256;
    copy.addEventListener('click', () => void copyChecksum(hash));
    checksum.className = 'checksum';
    checksum.append(value, copy);
    field('SHA-256', checksum);
    fields.lastElementChild?.classList.add('wide-field');
  }
  content.append(description, fields);
  if (tool.notes) {
    const notes = document.createElement('p');
    notes.className = 'detail-notes';
    notes.textContent = tool.notes;
    content.append(notes);
  }
  return content;
}

export function createRows(tool: Tool, onSelection: (control: HTMLSelectElement) => void) {
  const packages = downloadable(tool);
  let download = packages[0];
  const row = document.createElement('tr');
  row.className = 'tool-row';
  const application = row.insertCell();
  const identity = document.createElement('div');
  identity.className = 'tool-identity';
  const text = document.createElement('div');
  const name = document.createElement('div');
  name.className = 'tool-name';
  name.textContent = tool.name;
  const description = document.createElement('p');
  description.className = 'tool-description';
  description.textContent = tool.description;
  text.append(name, description);
  identity.append(appIcon(tool), text);
  application.append(identity);

  const version = row.insertCell();
  const size = row.insertCell();
  const format = row.insertCell();
  for (const cell of [version, size, format]) cell.className = 'metadata technical';
  const actions = document.createElement('div');
  actions.className = 'row-actions';
  const action = document.createElement('div');
  action.className = 'primary-action';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'icon-button details-toggle';
  toggle.title = 'Toggle details';
  toggle.setAttribute('aria-label', `Details for ${tool.name}`);
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', `details-${tool.id}`);
  toggle.append(icon('chevron-down'));
  const actionCell = row.insertCell();
  actionCell.className = 'action-cell';
  actions.append(action, toggle);
  actionCell.append(actions);

  const detailRow = document.createElement('tr');
  detailRow.className = 'detail-row';
  detailRow.hidden = true;
  detailRow.id = `details-${tool.id}`;
  const details = detailRow.insertCell();
  details.colSpan = 5;
  const detailContent = document.createElement('div');
  detailContent.className = 'detail-content';
  details.append(detailContent);
  toggle.addEventListener('click', () => {
    detailRow.hidden = !detailRow.hidden;
    toggle.setAttribute('aria-expanded', String(!detailRow.hidden));
    if (!detailRow.hidden) detailContent.replaceChildren(detailsFor(tool, download));
  });

  function updateDownload(): void {
    version.textContent = download?.version ?? tool.version ?? '—';
    size.textContent = download?.displaySize ?? '—';
    const type = document.createElement('span');
    type.className = download?.extension ? 'file-type' : '';
    type.textContent = download?.extension?.toUpperCase() ?? '—';
    format.replaceChildren(type);
    action.replaceChildren(downloadAction(tool, download));
    if (download?.filename) action.title = download.filename;
    if (!detailRow.hidden) detailContent.replaceChildren(detailsFor(tool, download));
  }

  if (packages.length > 1) {
    const picker = document.createElement('select');
    picker.className = 'package-select';
    picker.setAttribute('aria-label', `Download variant for ${tool.name}`);
    packages.forEach((entry, index) => {
      const label = [entry.filename, entry.architecture, entry.version && `v${entry.version}`].filter(Boolean).join(' · ');
      picker.add(new Option(label, String(index)));
    });
    picker.addEventListener('change', () => {
      download = packages[picker.selectedIndex];
      updateDownload();
      onSelection(picker);
    });
    text.append(picker);
  }

  updateDownload();
  return { row, detailRow, selectedDownload: () => download };
}
