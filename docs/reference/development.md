# Test and deploy the project

## Edit the docs

Pages are markdown files in `docs/tutorials`, `guides`, `scenes`, `engines`, `library` and `reference`. Add a new page to `docs/site/pages.json` with a title, a description of 40 to 170 characters and its topics, then run `npm run docs:index` to refresh the folder list. Open `dist/docs/index.html` after `npm run docs` to preview the site. Put pictures in `docs/images` as WebP.

## Studio languages

`editor/locales/en-US.json` maps stable keys to the English source labels. Run
`node scripts/studio-strings.js` after changing Studio text. For labels assembled from
parts that the scanner cannot infer, add the complete phrase with numbered placeholders
to the script. Update every other JSON pack with the same keys and placeholders.
From catalog ID 1737 onward, new plant labels use `asset.<id>.name` and
`asset.<id>.note`. A shared phrase keeps its existing key.

Studio includes English, Spanish, Simplified Chinese, Japanese, German, Brazilian
Portuguese, French, Korean, Italian, Polish, Filipino, Hindi, Indonesian, Vietnamese,
Bengali, Russian and Ukrainian. **Workspace → Settings → Language**
defaults to the first supported browser language, falling back to English. A saved
selection overrides browser preferences until you choose **Automatic**.

Studio translates text nodes and presentation attributes when rendering. Keep search terms,
select values, filenames and project data in their original form. Set `translate="no"` on
literal text such as a user-defined name. For native dialogs, import `t` from
`editor/locales/index.js`: `t('ui.save')` follows the active language and
`t('message.0_of_1', [2, 7], 'JP')` overrides it for one call.

Run `node --test test/languages.test.js` for key and placeholder checks. Run
`npm run build` followed by `npm run test:languages` for catalog and offline editor tests.

## Testing and deployment

![Mesh, depth-blended impostor and 100 instanced trees](../images/comparison.webp)

Use Chromium on PATH or set the `CHROME` environment variable to its executable. Browser tests use a temporary profile with SwiftShader and write images to `dist/test/`.

| Command | Coverage |
| --- | --- |
| `npm run library:stats` | Refresh preset geometry counts after changing a generator or species. CI checks the committed index with `-- --check`. |
| `npm test` | Deterministic geometry, materials, atlas allocation and worker behaviour |
| `ENTRY=test/bark-light.js npm run test:gpu` | Render the same oak under three light directions and check the response |
| `npm run test:gpu` | PBR channel export, mesh and impostor comparison, depth, lighting, LOD, instancing, seven atlas methods and bundle round trips |
| `npm run build` then `npm run test:trace` | WebGL2 path tracing, sky and ground changes, HDR import, pause, PNG and species switching |
| `npm run build` then `npm run test:editor` and `npm run test:panels` | Desktop workspace, mobile drawers, library sorting, rapid edits, exports and impostor baking |
| `npm run build` then `npm run test:scene` | Scene Designer editing, hanging plants, terrain, save/reopen, Play/Stop, the exported ZIP player and Legacy Terrain |
| `npm run build` then `npm run test:shader` | Live graph editing, preview lights, all nine examples, WebMCP, PBR channels, geometry and export checks |
| `npm run build` then `npm run test:sprites` | Desktop and mobile sprite previews, RPG Maker sheets, wind loops, lighting maps, directional strips and frame sequences |
| `npm run build` then `npm run test:forest` | Forest filters, model reuse, meshlet ZIP, recipe loading, theme and Mobile preview |
| `npm run build` then `npm run test:exports` | Round-trip mesh exports and whole-plant geometry. Run `test:formats` or one of `test:models-1`, `test:models-2` and `test:models-3` to repeat a single browser job. |
| `npm run build` then `npm run test:bridge` | Four local editor channels, Studio downloads and binary transfers |
| `npm run build` then `npm run guide:shots` | Capture the current Shape, LOD and Export screens with Chrome in `docs/images/screens` |
| `npm run build` then `npm run release:pack` | Package smoke test, plugin kits, sample oak, offline guide and SHA-256 checksums in `dist/site/` |
| `npm run docs` | Build the docs into `dist/docs`. Fails on a missing link, image or section. |
| `npm run test:guide` after packaging | Docs search, filters, navigation, images and layout at four widths in Chromium |

For GitHub Pages, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. The [workflow](../../.github/workflows/pages.yml) runs the unit and editor checks on pull requests and pushes to `main`. The workflow publishes a successful build on `main`. To redeploy, select **Actions → TreeGen Studio → Run workflow** on `main`. The site includes a self-contained editor, offline ZIP, module archive and checksums. After deployment the workflow downloads the public files and checks their SHA-256 hashes against the build. Browser test images stay out of the deployment.

For a release, update the package version, lockfile, README links and release notes in `CHANGELOG.md`. Refresh the fallback with `npm run build:pages`. A push to main with the exact commit subject `Release vX.Y.Z` matching the package version creates a GitHub release after the public files pass verification. Regular pushes and manual deployments only update Pages.

### Branch publishing fallback

The development entry point is `editor/index.html`. Use `npm run dev` for local edits. The root `index.html` is a generated, self-contained snapshot. It lets Pages serve a working editor even if the repository is configured to publish directly from the root of `main` while the workflow runs. Run `npm run build:pages` to refresh the snapshot for a release. The Pages workflow always publishes its fresh build. Choosing **GitHub Actions** as the only source prevents competing deployments and keeps the offline ZIP available through updates.
