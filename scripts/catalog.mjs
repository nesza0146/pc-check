import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const publicRoot = join(root, 'public');
const catalogPath = join(publicRoot, 'tools.json');
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const formats = /\.(exe|msi|msix|msixbundle|zip|7z|rar|jar|cab|appx|appxbundle|dmg|pkg|appimage|deb|rpm|tar\.gz|tar\.xz|tar\.bz2|tgz)$/i;
export const extensionOf = (name) => name.match(formats)?.[1].toLowerCase() ?? null;
export const repositoryFileLimit = 100 * 1024 ** 2;

export function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function safeSegment(segment) {
  return typeof segment === 'string' && !/^[.]|[ .]$|[\\/:"<>|?*#%\x00-\x1f]/.test(segment)
    && segment.length > 0 && !/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment);
}

function httpsUrl(value, label) {
  const url = new URL(value);
  assert(url.protocol === 'https:' && !url.username && !url.password, `Expected a public HTTPS URL: ${label}`);
  return url;
}

export async function readCatalog() {
  const catalog = JSON.parse(await readFile(catalogPath, 'utf8'));
  const categories = new Set(['all']);
  const tools = new Set();
  for (const category of catalog.categories) {
    assert(typeof category.id === 'string' && slug.test(category.id) && !categories.has(category.id)
      && typeof category.name === 'string' && category.name.trim(), `Invalid or duplicate category: ${category.id}`);
    categories.add(category.id);
  }
  for (const tool of catalog.tools) {
    assert(typeof tool.id === 'string' && slug.test(tool.id) && !tools.has(tool.id), `Invalid or duplicate application ID: ${tool.id}`);
    tools.add(tool.id);
    assert(tool.category !== 'all' && categories.has(tool.category), `Unknown category for ${tool.id}`);
    for (const field of ['name', 'description', 'fullDescription', 'developer', 'platform', 'architecture', 'version', 'license', 'notes']) {
      if (['name', 'description'].includes(field) || tool[field] != null) {
        assert(typeof tool[field] === 'string' && tool[field].trim(), `Invalid ${field} for ${tool.id}`);
      }
    }
    if (tool.website != null) httpsUrl(tool.website, tool.id);
    if (tool.icon != null) {
      const parts = tool.icon.split('/');
      assert(parts.length === 3 && parts[0] === 'assets' && parts[1] === 'icons' && safeSegment(parts[2])
        && /\.(png|svg|webp|ico)$/i.test(parts[2]), `Invalid icon path for ${tool.id}`);
    }
    for (const alias of tool.aliases ?? []) {
      assert(/^[a-z0-9]+$/.test(alias), `Invalid import alias for ${tool.id}: ${alias}`);
    }
    for (const date of [tool.addedAt, ...(tool.downloads ?? []).map((download) => download.addedAt)]) {
      if (date != null) assert(/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)), `Invalid added date for ${tool.id}`);
    }
    for (const download of tool.downloads ?? []) {
      const { filename, path, downloadType } = download;
      if (downloadType === 'unavailable') continue;
      if (downloadType === 'external') {
        const url = httpsUrl(path, tool.id);
        if (download.direct) {
          assert(safeSegment(filename) && extensionOf(filename) && decodeURIComponent(url.pathname.split('/').at(-1)) === filename,
            `Expected a direct publisher URL ending in the original filename: ${tool.id}`);
        }
        continue;
      }
      assert(!tool.publisherOnly, `${tool.id} is configured for publisher links only`);
      assert(safeSegment(filename) && extensionOf(filename), `Invalid download filename for ${tool.id}: ${filename}`);
      if (downloadType === 'local') {
        assert(path === `files/${tool.id}/${filename}`, `Invalid local download path for ${tool.id}: ${path}`);
      } else {
        assert(downloadType === 'release', `Unknown download type for ${tool.id}`);
        const url = httpsUrl(path, tool.id);
        const asset = url.pathname.match(/^\/[^/]+\/[^/]+\/releases\/download\/[^/]+\/([^/]+)$/);
        assert(url.host === 'github.com' && asset && decodeURIComponent(asset[1]) === filename,
          `Expected a GitHub Release asset URL ending in ${filename}`);
        assert(Number.isSafeInteger(download.size) && download.size > 0 && /^[a-f0-9]{64}$/i.test(download.sha256),
          `Set the verified size and SHA-256 for Release asset ${filename}`);
      }
    }
  }
  return catalog;
}

export async function statOrMissing(path) {
  try {
    return await lstat(path);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

export async function publicFile(path) {
  let current = publicRoot;
  assert((await lstat(current)).isDirectory(), 'Expected public/ to be a regular directory');
  const parts = path.split('/');
  for (const [index, segment] of parts.entries()) {
    assert(safeSegment(segment), `Unsafe file path: ${path}`);
    current = join(current, segment);
    const stat = await statOrMissing(current);
    if (!stat) return null;
    const expectedType = index === parts.length - 1 ? stat.isFile() : stat.isDirectory();
    assert(expectedType, `Expected a regular file or directory at ${path}; symbolic links are not allowed`);
  }
  return current;
}

export async function* walk(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
    const relative = `${prefix}${entry.name}`;
    if (entry.isDirectory()) yield* walk(join(directory, entry.name), `${relative}/`);
    else yield { relative, regular: entry.isFile() };
  }
}

export async function sha256(path) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest('hex');
}

export async function writeCatalog(catalog) {
  const text = `${JSON.stringify(catalog, null, 2)}\n`;
  if (text === await readFile(catalogPath, 'utf8')) return;
  const temp = join(root, `.catalog-${randomUUID()}.tmp`);
  try {
    await writeFile(temp, text, { flag: 'wx' });
    await rename(temp, catalogPath);
  } finally {
    await rm(temp, { force: true });
  }
}
