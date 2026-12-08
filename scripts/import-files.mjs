import { constants } from 'node:fs';
import { copyFile, mkdir } from 'node:fs/promises';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';
import {
  assert, extensionOf, publicFile, publicRoot, readCatalog, repositoryFileLimit, root,
  sha256, statOrMissing, walk, writeCatalog,
} from './catalog.mjs';

async function ensureDirectory(...parts) {
  let path = publicRoot;
  for (const part of parts) {
    path = join(path, part);
    await mkdir(path).catch((error) => { if (error.code !== 'EEXIST') throw error; });
    assert((await statOrMissing(path))?.isDirectory(), `Expected a regular directory: ${part}`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const sources = args.filter((arg) => arg !== '--dry-run');
  assert(sources.length <= 1, 'Usage: node scripts/import-files.mjs [source-directory] [--dry-run]');
  const source = sources[0] ? resolve(sources[0]) : join(root, 'files');
  const insideSource = relative(publicRoot, source);
  assert(insideSource === '..' || insideSource.startsWith(`..${sep}`) || isAbsolute(insideSource),
    'Choose a source directory outside public/');
  assert((await statOrMissing(source))?.isDirectory(), 'Source directory is missing or is not a regular directory.');
  const catalog = await readCatalog();
  const today = new Date().toISOString().slice(0, 10);
  let imported = 0;
  let skipped = 0;

  for await (const { relative: sourcePath, regular } of walk(source)) {
    const filename = basename(sourcePath);
    const extension = extensionOf(filename);
    if (!regular || !extension || /^[.]|[\\/:"<>|?*#%]/.test(filename)) {
      console.warn(`Skipped unsupported file: ${sourcePath}`);
      skipped++;
      continue;
    }

    // Product aliases can span separators; the remaining suffix must start at a boundary.
    const stem = filename.slice(0, -extension.length - 1).toLowerCase();
    const matches = catalog.tools.filter((tool) => Object.hasOwn(tool.packageMetadata ?? {}, filename)
      || (tool.aliases ?? []).some((alias) =>
        new RegExp(`^${alias.split('').join('[ ._-]*')}(?=$|[ ._0-9-])`).test(stem)));
    if (matches.length !== 1) {
      console.warn(`${matches.length ? `Ambiguous (${matches.map((tool) => tool.id).join(', ')})` : 'Unmatched'}: ${sourcePath}`);
      skipped++;
      continue;
    }

    const [tool] = matches;
    if (tool.publisherOnly) {
      console.warn(`Publisher link only: ${sourcePath}`);
      skipped++;
      continue;
    }
    const original = join(source, sourcePath);
    const size = (await statOrMissing(original)).size;
    if (!size || size > repositoryFileLimit) {
      console.warn(`${size ? 'Too large for Git; configure a Release asset' : 'Empty file'}: ${sourcePath}`);
      skipped++;
      continue;
    }
    const path = `files/${tool.id}/${filename}`;
    const originalHash = await sha256(original);
    const current = await publicFile(path);
    if (current && await sha256(current) !== originalHash) {
      console.warn(`Filename conflict; existing file preserved: ${path}`);
      skipped++;
      continue;
    }
    const downloads = tool.downloads ??= [];
    let duplicate = false;
    for (const entry of downloads.filter((entry) => entry.downloadType === 'local')) {
      const existing = await publicFile(entry.path);
      if (existing && await sha256(existing) === originalHash) {
        console.log(`Already imported: ${sourcePath} (${entry.filename})`);
        duplicate = true;
        break;
      }
    }
    if (duplicate) continue;

    console.log(`${dryRun ? 'Would import' : 'Importing'}: ${sourcePath} → ${path}`);
    imported++;
    if (dryRun) continue;
    await ensureDirectory('files', tool.id);
    if (!current) await copyFile(original, join(publicRoot, path), constants.COPYFILE_EXCL);
    const entry = downloads.find((entry) => entry.downloadType === 'local' && entry.path === path);
    if (!entry) {
      const metadata = tool.packageMetadata?.[filename];
      downloads.push({ filename, path, downloadType: 'local', addedAt: today,
        version: metadata?.version ?? null, architecture: metadata?.architecture ?? null });
      await writeCatalog(catalog);
    }
  }
  console.log(`${imported} ${dryRun ? 'eligible' : 'imported'}, ${skipped} skipped.`);
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
