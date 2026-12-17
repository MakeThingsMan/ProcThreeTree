import { plant, canopy, bush, flower, grass } from './recipe.js'
import { crown } from '../regions.js'
import { simple } from '../profiles.js'
import { plants as bells } from './uk-bells.js'
import { plants as greens } from './uk-greens.js'
import { plants as hedges } from './uk-hedges.js'
import { plants as meadow } from './uk-meadow.js'
import { plants as spires } from './uk-spires.js'
import { plants as umbels } from './uk-umbels.js'

// A planting palette, not a native-range claim. Keep the original UK groups intact.
const wildlifeFarm = [...bells, ...greens, ...hedges, ...meadow, ...spires, ...umbels].map((p) => ({
  ...p,
  region: 'Wildlife farm',
  traits: p.traits + ' wildlife farm',
}))

// Approximate UK flowering windows (first and last day of the requested months).
// Shrubs also specify the display period and colour of the ripe fruit.
const windows = {
  1538: [1, 59], 1539: [182, 273], 1540: [121, 243], 1541: [182, 212],
  1542: [152, 273], 1543: [91, 151, 152, 212, '#394584'], 1544: [121, 212],
  1545: [91, 212], 1546: [121, 212], 1547: [121, 243], 1548: [121, 243],
  1549: [182, 273], 1550: [182, 304], 1551: [213, 304], 1552: [121, 273],
  1553: [121, 212], 1554: [182, 243], 1555: [91, 151], 1556: [60, 151],
  1557: [91, 334], 1558: [121, 181, 244, 314, '#d63363'],
  1559: [121, 181, 213, 290, '#322441'], 1560: [91, 120, 230, 350, '#ff9014'],
  1561: [91, 181], 1562: [152, 243], 1563: [152, 243], 1564: [182, 273],
  1565: [182, 243], 1566: [121, 181], 1567: [182, 243],
}
export const farmCalendar = Object.fromEntries(wildlifeFarm.map(({ id, name, recipe }) => {
  const [start, end, fruit, until, colour] = windows[id]
  const bulb = id === 1538 || id === 1555
  const emerge = fruit ? 68 : Math.max(1, start - 70)
  const senesce = bulb ? end + 54 : Math.max(321, end + 7)
  return [id, {
    name, emerge, leafout_full: emerge + 30, bud_start: start - 14,
    bloom_start: start, bloom_peak: Math.round((start + end) / 2), bloom_end: end,
    flower_colour_hex: id === 1560 ? '#aba15c' : recipe.tips,
    seed_start: fruit, seed_persist_until: until, fruitColour: colour,
    fruit: colour && { berries: recipe.berries ?? (id === 1543 ? 2 : 3), nodes: recipe.nodes ?? 3 },
    fall_colour_start: senesce - 42, fall_colour_peak: senesce - 16,
    fall_colour_hex: id === 1558 ? '#be3238' : '#c79b44', senesce,
    winter_habit: fruit ? 'woody-deciduous' : id === 1567 ? 'standing' : 'collapses',
    winter_colour_hex: '#94774a',
    height_progression: { emerge_plus_14: bulb ? .92 : .31, emerge_plus_30: 1, bloom_start: 1 },
  }]
}))

// prettier-ignore
export const uk = [
  plant(1085, 'Bay Willow', 'Salix pentandra', 'Woodland floor',
    'wetland bog woodland riparian', 'deciduous glossy rounded',
    'Look for a broad crown of upright branches with glossy pointed leaves and a strongly ridged mature trunk.',
    canopy('Broadleaf',[8.964,.312,.194,.538,.817,16,7,.496,.585,.244],
      ['lance',.249,1.392,'#3a6026','#9eaf42'],
      ['fine','#827c73',1.428,.771,.446],
      crown(.74,[.747,.963,.994,.726,.357],.145,1.153),simple(.189,'pointed',11,17))),
  plant(1086, 'Guelder Rose', 'Viburnum opulus', 'Woodland floor',
    'woodland hedge damp streambank', 'deciduous white flowering lobed',
    'Compare the three-lobed leaves with flat clusters of small cream flowers surrounded by larger white marginal florets.',
    bush([3.248,.614,14,.316,'#3c6d2c','#fffef5','bloom','lacecap',.711],{width:.469,lobes:3,depth:.417,tooth:.087},{forks:6,start:.173,twist:.549,bark:'#877264',barkType:'fine'})),
  plant(1087, 'Ramsons', 'Allium ursinum', 'Woodland floor',
    'woodland moist shade groundcover', 'perennial white spring edible',
    'Inspect the broad pointed leaves arising in pairs and the loose umbels of white six-pointed stars.',
    flower(.286,.761,'#477536','#fffefb','starGlobe',14,.14,'#bdc171',7,.552,.121,.784)),
  plant(1088, 'Primrose', 'Primula vulgaris', 'Woodland floor',
    'woodland shade hedge groundcover', 'perennial spring yellow rosette',
    'Look for separate low stems with pale yellow flowers and darker centres above wrinkled basal leaves.',
    flower(.139,.765,'#628632','#fff3ad','primrose',5,.203,'#edab19',9,.488,.157,.558)),
  plant(1089, 'Bell Heather', 'Erica cinerea', 'Heath and meadow',
    'heath moorland dry scrub', 'evergreen magenta bells',
    'Trace the short upright purple flower clusters interspersed with narrow dark leaves over a spreading woody base.',
    bush([.477,.679,17,.258,'#424f2b','#ba3486','bloom','bells',.656],simple(.091,'strap',3),{forks:6,start:.113,bellScale:1.746,bellSpike:true,bark:'#714932',barkType:'fine',twist:.573})),
  plant(1090, 'Common Rock Rose', 'Helianthemum nummularium', 'Heath and meadow',
    'limestone grassland rocky scrub', 'evergreen yellow flowering creeping',
    'Compare the prostrate stems, small paired oval leaves and open five-petalled yellow flowers.',
    bush([.287,.754,13,.267,'#5d7346','#ffdb14','bloom','single',.491],simple(.209,'ellipse',6),{architecture:'prostrate',forks:4,flowerScale:1.336,twist:.62,bark:'#876444',barkType:'scaly'})),
  plant(1091, 'Meadow Buttercup', 'Ranunculus acris', 'Heath and meadow',
    'grassland meadow pasture', 'perennial yellow divided',
    'Check the long slender stems, deeply divided leaves and glossy five-petalled yellow cups.',
    flower(.534,.539,'#527428','#ffdd11','buttercup',5,.058,'#e5a01b',12,.153,.03,.859)),
  plant(1092, 'Sweet Vernal Grass', 'Anthoxanthum odoratum', 'Heath and meadow',
    'grassland meadow pasture', 'perennial tufted golden',
    'Compare the compact tuft, narrow arching blades and short golden spikes on fine, upright stems.',
    grass(.486,.441,'#729146','#b69d48','spike',289,.0071,.565,.116,21,.157)),
  ...wildlifeFarm,
]
