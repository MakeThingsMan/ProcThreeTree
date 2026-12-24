// node scripts/spawn.js [folder]   builds the TreeGen mod for spawn.co, by default into dist/spawn/treegen.
// The generator, the model list and the wind data come from src/. plugins/spawn holds only what is Spawn's own.
import { build } from 'esbuild'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const plugin = join(root, 'plugins/spawn')
const out = resolve(process.argv[2] ?? join(root, 'dist/spawn/treegen'))
mkdirSync(out, { recursive: true })

// Spawn runs game code with no web page. Take each Three.js class from its own source file.
const three = join(root, 'node_modules/three/src')
const where = {}
function walk(folder) {
  for (const file of readdirSync(folder)) {
    const path = join(folder, file)
    if (statSync(path).isDirectory()) {
      if (!/nodes|webxr|webgl/.test(file)) walk(path)
    } else if (file.endsWith('.js') && !file.startsWith('Three'))
      for (const m of readFileSync(path, 'utf8').matchAll(
        /export\s*\{([^}]*)\}|export\s+(?:const|class|function)\s+(\w+)/g,
      ))
        for (const n of (m[1] ?? m[2]).split(',')) {
          const name = n
            .trim()
            .split(/\s+as\s+/)
            .pop()
          if (name) where[name] ??= path
        }
  }
}
for (const folder of [
  'core',
  'math',
  'textures',
  'objects',
  'materials',
  'geometries',
  'extras',
  'cameras',
  'scenes',
  'lights',
  'animation',
])
  walk(join(three, folder))
for (const m of readFileSync(join(three, 'constants.js'), 'utf8').matchAll(/export const (\w+)/g))
  where[m[1]] = join(three, 'constants.js')

const quiet = {
  name: 'quiet',
  setup(b) {
    b.onLoad({ filter: /src[\\/]impostor\.js$/ }, () => ({
      contents: 'export const createImpostor = null, impostorSystems = []',
    }))
    b.onLoad({ filter: /three[\\/]src[\\/]utils\.js$/ }, ({ path }) => ({
      contents: readFileSync(path, 'utf8').replace(
        /return document\.createElementNS\([^;]*;/,
        'return null;',
      ),
    }))
  },
}
const slim = {
  name: 'three',
  setup(b) {
    b.onResolve({ filter: /^three$/ }, () => ({ path: 'three', namespace: 'slim' }))
    b.onLoad({ filter: /.*/, namespace: 'slim' }, () => ({
      resolveDir: three,
      contents: Object.entries(where)
        .filter(([name]) => !/Loader|Renderer|WebGL|WebXR|Audio|Video|Helper|Controls|Timer/.test(name))
        .map(([name, path]) => `export { ${name} } from ${JSON.stringify(path)}`)
        .join('\n'),
    }))
  },
}
await build({
  absWorkingDir: root,
  entryPoints: [join(plugin, 'generator.js')],
  bundle: true,
  minify: true,
  format: 'esm',
  outfile: join(out, 'generator.js'),
  logLevel: 'error',
  legalComments: 'none',
  plugins: [quiet, slim],
})

for (const file of readdirSync(join(plugin, 'mod')))
  copyFileSync(join(plugin, 'mod', file), join(out, file))

// The menu's list, and the same list for people who write their own game code.
const { assetCatalog } = await import(pathToFileURL(join(root, 'src/catalog.js')))
const sheets = JSON.parse(readFileSync(join(plugin, 'sheets.json'), 'utf8'))
if (sheets.length * 144 < assetCatalog.length)
  throw Error('Upload new library sheets and list them in sheets.json')
const kinds = [...new Set(assetCatalog.map((a) => a.kind))]
const forms = [...new Set(assetCatalog.flatMap((a) => a.variants))]
const rows = assetCatalog.map((a) => [
  a.id,
  a.name,
  a.botanicalName ?? '',
  kinds.indexOf(a.kind),
  +(a.height ?? 1).toFixed(2),
  a.variants.map((v) => forms.indexOf(v)).join(' '),
  a.tags.filter((t) => t !== 'tree' && t !== 'global' && t !== a.kind).join(' '),
])
if (rows.some((r) => /[|\n`$\\]/.test(r.join('')))) throw Error('A name holds a separator')
writeFileSync(
  join(out, 'catalog.js'),
  `// The library's list: number, name, botanical name, kind, height in meters, forms, words to find it by. Built from TreeGen's catalogue.
export const sheets = ${JSON.stringify(sheets)};
export const kinds = ${JSON.stringify(kinds)};
export const forms = ${JSON.stringify(forms)};
const text = \`${rows.map((r) => r.join('|')).join('\n')}\`;
export const catalog = text.split("\\n").map((line, i) => { const [id, name, latin, kind, height, own, words] = line.split("|"); return { i, id: +id, name, latin, kind: kinds[+kind], height: +height, forms: own ? own.split(" ").map((n) => forms[+n]) : [], find: (name + " " + latin + " " + kinds[+kind] + " " + words).toLowerCase() }; });
`,
)
writeFileSync(
  join(out, 'models.md'),
  `# TreeGen models\n\nPut the number in a thing's \`mods/treegen/tree: { model, variant, seed }\`. \`variant\` counts from 0 in the order of its forms.\n\n| Model | Number | Kind | Height | Forms |\n|---|---|---|---|---|\n` +
    assetCatalog
      .map(
        (a) =>
          `| ${a.name} | ${a.id} | ${a.kind} | ${+(a.height ?? 1).toFixed(2)} m | ${a.variants.join(', ')} |`,
      )
      .join('\n') +
    '\n',
)
console.log(`${rows.length} models → ${out}`)
