# PC Check

Static directory for authorized PC inspection and Minecraft screensharing. `public/tools.json` is the catalog; the TypeScript interface renders its categories, applications and download variants.

## Run locally

Use Node.js 24 LTS:

```powershell
npm ci
npm run dev
```

`npm run build` validates the catalog and its local files, calculates their SHA-256 digests and sizes, type-checks TypeScript, and writes the Pages artifact to `dist/`. Run `npm run preview` to serve that artifact locally.

## Add or update files

The original `files/` directory is ignored by Git. GitHub Actions uses only the approved single copy under `public/files/` and does not run the importer.

1. Make sure the file is unmodified and its license permits hosting. In `public/tools.json`, add or update the tool and set its `aliases` to lowercase alphanumeric product names used in its filenames. `packageMetadata` can supply verified versions and architectures by exact filename and can also match an exact filename. Set `publisherOnly: true` for software that must stay on the publisher’s site.
2. Run the importer against a folder of approved files. It scans subdirectories, skips ambiguous or unidentified files, and never overwrites an existing file with different contents. Omit the argument to use the project’s `files/` directory.
   ```powershell
   npm run import -- "C:\path with spaces\approved-files" --dry-run
   npm run import -- "C:\path with spaces\approved-files"
   npm run build
   ```
3. Review and commit `public/tools.json`, the imported packages under `public/files/`, and any supporting icons or notices. To remove an offering, remove its catalog download entry and the corresponding public copy. Keep the original in `files/`.

Local downloads use `files/<tool-id>/<original-filename>` paths. Unlisted public files and broken configured paths fail a production build. Use `npm run metadata` to regenerate the manifest without failing on missing or empty configured packages; those entries appear as unavailable.

For files above GitHub’s 100 MiB Git limit, upload the approved file to a public GitHub Release and set a `release` download entry with its original `filename`, exact `size` in bytes, verified `sha256` and direct `path` (`https://github.com/<owner>/<repo>/releases/download/<tag>/<filename>`). The build validates the entry without downloading remote assets. Use an `external` entry with an official HTTPS `path` for publisher-only listings. For a direct publisher download, also set `direct: true` and `filename`. Size and checksum are left unset for mutable publisher URLs. A tool with no usable download or publisher entry has a disabled download button; an optional `website` still appears in its details.

The supplied Process Explorer, Process Monitor and Autoruns packages stay in the original local folder. Their [Sysinternals license](https://learn.microsoft.com/en-us/sysinternals/license-terms) restricts public redistribution, so the Download buttons link directly to Microsoft’s ZIP files. Everything’s publisher icon comes from voidtools.com; the ExecutedProgramsList and LastActivityView icons come from their NirSoft product pages. Other apps use bundled Lucide icons.

## Deploy to GitHub Pages

In the [`nesza0146/pc-check` repository](https://github.com/nesza0146/pc-check), set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. Push the project to `main`. The workflow builds and deploys to [nesza0146.github.io/pc-check/](https://nesza0146.github.io/pc-check/). Pages settings also support a custom domain; the site uses relative asset and download URLs, so that requires no Vite change. To roll back a deployment, revert the release commit on `main` and let the workflow redeploy.
