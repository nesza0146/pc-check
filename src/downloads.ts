import { localUrl } from './config';
import { icon } from './icons';
import { notify } from './notifications';
import type { Download, Tool } from './types';

export function downloadable(tool: Tool): Download[] {
  return tool.downloads.filter((download) => download.available && download.path && download.filename);
}

export function websiteLink(url: string, label = 'Official website'): HTMLAnchorElement {
  const link = document.createElement('a');
  link.href = url;
  link.className = 'text-link';
  link.append(`${label} `, icon('external-link'));
  return link;
}

export function downloadAction(tool: Tool, download?: Download): HTMLElement {
  if (download?.path && download.filename) {
    const link = document.createElement('a');
    const local = download.downloadType === 'local';
    link.className = 'button download';
    link.href = local ? localUrl(download.path) : download.path;
    if (local) link.download = download.filename;
    link.setAttribute('aria-label', `Download ${tool.name}: ${download.filename}`);
    link.append(icon('download'), 'Download');
    link.addEventListener('click', () => notify(`Download requested: ${download.filename}`));
    return link;
  }

  const publisher = tool.downloads.find((entry) => entry.downloadType === 'external' && !entry.direct)?.path;
  if (publisher) {
    const link = websiteLink(publisher, 'Publisher');
    link.className = 'button secondary publisher';
    link.setAttribute('aria-label', `Open publisher download page for ${tool.name}`);
    return link;
  }

  const wrapper = document.createElement('div');
  wrapper.className = 'unavailable';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button secondary';
  button.disabled = true;
  button.append(icon('download'), 'Download');
  const status = document.createElement('small');
  status.textContent = 'Unavailable';
  wrapper.append(button, status);
  return wrapper;
}
