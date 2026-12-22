// Rebuild the country table and model links from the same records as the editor.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { brazilBiomes, brazilSource, countryCatalog, countrySource } from '../src/index.js'
import { countryPlants, countryPhotos } from '../src/plants/countries/index.js'
import { collections, countryPalettes } from '../editor/catalog.js'

const starting = {
  usa: 213,
  canada: 95,
  mexico: 49,
  australia: 116,
  japan: 62,
  china: 62,
  colombia: 52,
  india: 41,
  'south-africa': 40,
  uk: 34,
  brazil: 30,
  madagascar: 5,
  ecuador: 1,
  chile: 25,
  czechia: 0,
  'new-zealand': 22,
}
const url = (key, species) =>
  'https://samg-coder.github.io/ProcThreeTree/?' +
  new URLSearchParams(species ? { collection: key, species } : { collection: key })
const link = (name, href) => '[' + name + '](' + href + ')'
const row = (...fields) => '| ' + fields.join(' | ') + ' |'
const table = [
  '| Collection | Starting count | Minimum | Current | Kew native | New models |',
  '| --- | ---: | ---: | ---: | ---: | ---: |',
]
const guides = []
const biomeRows = []
const brazilGuide = []
const galleries = { madagascar: [], ecuador: [], 'new-zealand': [] }
for (const [key, { label, plants }] of Object.entries(brazilBiomes)) {
  const added = countryPlants.filter((p) => p.country === 'brazil' && p.region.startsWith(label))
  const habitats = Object.entries(countryPalettes).filter(([, g]) =>
    added.some((p) => g.names.includes(p.name)),
  )
  const slug = key.slice('brazil-'.length)
  biomeRows.push(
    row(link(label, '#' + slug), added.length, link(plants.length, url(key, added[0].name))),
  )
  brazilGuide.push(
    '## ' + label,
    '',
    habitats
      .map(([k, g]) => link(g.label.split(' / ')[1] + ' (' + g.names.length + ')', url(k, g.names[0])))
      .join(' · '),
    '',
    '![' + label + ' plants at full detail](../images/brazil-' + slug.replace('-forest', '') + '.webp)',
    '',
    '<details>',
    '<summary>Compare ' + added.length + ' presets with the reference material</summary>',
    '',
    '| Model | Kew | Brazil | Reference | What to compare |',
    '| --- | --- | --- | --- | --- |',
  )
  for (const { name, latin } of added) {
    const [provider, photo, note] = countryPhotos[name]
    const [group] = habitats.find(([, g]) => g.names.includes(name))
    const source = brazilSource(latin)
    if (!source || !countrySource(latin) || !plants.some((p) => p.name === name))
      throw Error('Check Brazil record for ' + latin)
    brazilGuide.push(
      row(
        link(name, url(group, name)),
        link('*' + latin + '*', countrySource(latin)),
        link('Flora', source),
        link(provider, photo),
        note,
      ),
    )
  }
  brazilGuide.push('', '</details>', '')
}
for (const [key, { label, plants, native, target }] of Object.entries(countryCatalog)) {
  const added = countryPlants.filter((p) => p.country === key)
  const anchor = label.toLowerCase().replaceAll(' ', '-')
  table.push(
    row(
      link(label, key === 'brazil' || galleries[key] ? key + '.md' : '#' + anchor),
      starting[key] ?? '–',
      target,
      link(plants.length, url(key)),
      link(native.length, url(key + '-native')),
      added.length,
    ),
  )
  if (key === 'brazil') continue
  const palettes = Object.entries(countryPalettes).filter(([, group]) =>
    added.some((p) => group.names.includes(p.name)),
  )
  if (galleries[key]) {
    const guide = galleries[key]
    guide.push('| Group | New models |', '| --- | ---: |')
    for (const [, { label, names }] of palettes) {
      const section = label.split(' / ')[1]
      guide.push(row(link(section, '#' + section.toLowerCase().replaceAll(' ', '-')), names.length))
    }
    guide.push('')
    for (const [group, { label, names }] of palettes) {
      const section = label.split(' / ')[1]
      const image = group + '.webp'
      if (!existsSync('docs/images/' + image)) throw Error('Missing gallery ' + image)
      guide.push(
        '### ' + section,
        '',
        link('Open all ' + names.length + ' presets', url(group, names[0])),
        '',
        '![' + section + ' at full detail](../images/' + image + ')',
        '',
        '<details>',
        '<summary>Compare models, native ranges and reference photos</summary>',
        '',
        '| Model | Botanical name and native range | Reference | What to compare |',
        '| --- | --- | --- | --- |',
      )
      for (const name of names) {
        const { latin } = added.find((p) => p.name === name)
        const [provider, photo, note] = countryPhotos[name]
        const source = countrySource(latin)
        if (!source || !native.some((p) => p.name === name))
          throw Error('Check ' + label + ' record for ' + latin)
        guide.push(
          row(
            link(name, url(group, name)),
            link('*' + latin + '*', source),
            link(provider, photo),
            note,
          ),
        )
      }
      guide.push('', '</details>', '')
    }
    continue
  }
  // The Chile photo plate covers the three new trees and three existing
  // models. Keep the additions column and its filter limited to new IDs.
  const palette = key === 'chile' ? 'southern-chile' : null
  const models = palette
    ? Object.keys(collections[palette]).map((name) => {
        const plant = native.find((entry) => entry.name === name)
        return { name, latin: plant.botanicalName, alias: plant.alias }
      })
    : added
  guides.push(
    '## ' + label,
    '',
    palettes
      .map(([groupKey, { label, names }]) => {
        const habitat = label.split(' / ')[1]
        return link(habitat + ' (' + names.length + ')', url(groupKey, names[0]))
      })
      .join(' · '),
    '',
    ...(palette
      ? [
          link('Open Southern Chile (6)', url(palette, 'Coigüe')) +
            ' under **Regional palettes**. Coigüe, Ulmo and Tepa have new models. Alerce, Canelo and Avellano chileno keep their original IDs and seeds.',
          '',
          'Use the scientific names to distinguish Coigüe (*Nothofagus nitida*) from *Nothofagus dombeyi*, and Tepa (*Laureliopsis philippiana*) from *Laurelia sempervirens*. The individual views fit each crown to its frame. Foliage and flowers use the editor’s canopy scale.',
          '',
        ]
      : []),
    palette
      ? '![Six Southern Chile trees with foliage and Ulmo flower details](../images/country-chile.webp)'
      : '![' + label + ' additions at Full detail](../images/country-' + key + '.webp)',
    '',
    ...(key === 'south-africa'
      ? ['[Compare the 200 additional trees, leaf shapes and bark samples](south-africa.md)', '']
      : []),
    '<details>',
    '<summary>Open the ' + models.length + ' models and their references</summary>',
    '',
    '| Model | Botanical name and native range | Reference | What to compare |',
    '| --- | --- | --- | --- |',
  )
  for (const { name, latin, alias } of models) {
    const [provider, photo, note] = countryPhotos[name]
    const group = palette ?? palettes.find(([, g]) => g.names.includes(name))[0]
    const source = countrySource(latin)
    const horticultural = key === 'uk' && (latin.includes("'") || latin === 'Morus alba × rubra')
    if (!source && !horticultural) throw Error('Missing Kew identifier for ' + latin)
    const display = alias ?? name
    const botany = palette
      ? ' · ' +
        link(
          'Flora Arbórea de Chile',
          'https://www.chilebosque.cl/fac/fac_' + latin.toLowerCase().replace(' ', '_') + '.html',
        )
      : ''
    guides.push(
      row(
        link(display, url(group, display)),
        source ? link('*' + latin + '*', source) : '*' + latin + '* (garden selection)',
        link(provider, photo) + botany,
        note,
      ),
    )
  }
  guides.push('', '</details>', '')
}
function update(file, content) {
  const previous = readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
  const start = previous.indexOf('## Coverage\n')
  const end = previous.indexOf('## Range data\n')
  if (start < 0 || end <= start) throw Error('Missing Coverage or Range data heading')
  const text =
    previous.slice(0, start) + ['## Coverage', '', ...content].join('\n') + '\n' + previous.slice(end)
  if (process.argv.includes('--check')) {
    if (text !== previous)
      throw Error('Refresh country totals and links with node scripts/country-guide.js')
  } else writeFileSync(file, text)
}
update('docs/library/countries.md', [...table, '', ...guides])
for (const [country, guide] of Object.entries(galleries)) update('docs/library/' + country + '.md', guide)
update('docs/library/brazil.md', [
  '| Biome | New models | All recorded plants |',
  '| --- | ---: | ---: |',
  ...biomeRows,
  '',
  ...brazilGuide,
])
