import { lstat } from 'node:fs/promises';
import { join } from 'node:path';
import {
  assert, extensionOf, publicFile, publicRoot, readCatalog, repositoryFileLimit,
  sha256, statOrMissing, walk, writeCatalog,
} from './catalog.mjs';

function formatSize(bytes) {
  let value = bytes;
  for (const unit of ['B', 'KB', 'MB', 'GB']) {
    if (value < 1000 || unit === 'GB') {
      return `${value.toLocaleString('en-US', { maximumFractionDigits: unit === 'B' ? 0 : 2 })} ${unit}`;
    }
    value /= 1000;
  }
}

async function main() {
  const strict = process.argv.includes('--strict');
  const catalog = await readCatalog();
  const paths = new Set();
  const localFiles = new Set();
  for (const tool of catalog.tools) {
    if (tool.icon && !(await publicFile(tool.icon))) throw new Error(`Missing icon for ${tool.id}: ${tool.icon}`);
    tool.downloads ??= [];
    for (const download of tool.downloads) {
      const { path, filename, downloadType } = download;
      download.extension = filename ? extensionOf(filename) : null;
      if (downloadType === 'local') {
        const caseInsensitivePath = path.toLowerCase();
        assert(!paths.has(caseInsensitivePath), `Duplicate local download: ${path}`);
        paths.add(caseInsensitivePath);
        localFiles.add(path);
        const file = await publicFile(path);
        const size = file ? (await lstat(file)).size : null;
        if (!size) {
          if (strict) throw new Error(`Missing or empty configured download: ${path}`);
          console.warn(`Missing or empty configured download: ${path}`);
        }
        assert(size <= repositoryFileLimit, `${path} exceeds 100 MiB; use a Release asset`);
        download.size = size || null;
        download.sha256 = size ? await sha256(file) : null;
        download.available = Boolean(size);
      } else if (downloadType === 'release') {
        download.sha256 = download.sha256.toLowerCase();
        download.available = true;
      } else {
        download.size = null;
        download.sha256 = null;
        download.available = downloadType === 'external' && download.direct === true;
      }
      download.displaySize = download.size ? formatSize(download.size) : null;
    }
    tool.available = tool.downloads.some((download) => download.available);
  }

  const downloadRoot = join(publicRoot, 'files');
  const directory = await statOrMissing(downloadRoot);
  if (directory) {
    assert(directory.isDirectory(), 'Expected public/files to be a regular directory');
    for await (const { relative, regular } of walk(downloadRoot)) {
      assert(regular && localFiles.has(`files/${relative}`), `Unregistered public download: files/${relative}`);
    }
  }
  const updated = process.env.REPOSITORY_UPDATED;
  if (updated) catalog.updatedAt = new Date(updated).toISOString().slice(0, 10);
  await writeCatalog(catalog);
  console.log(`Validated ${catalog.tools.length} tools and ${localFiles.size} configured local files.`);
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
