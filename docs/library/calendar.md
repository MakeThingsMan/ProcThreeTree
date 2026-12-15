# Detroit planting calendar

The calendar describes how 103 plants change through a typical southeast Michigan year. It drives optional seasonal geometry and colour, not just bloom labels. Omit `phenology` to keep the original undated model. See the [visual scorecard](scorecard.md) for the current review of each species.

## Try a date

In TreeGen Studio, select a calendar species, open **Shape**, turn on **Planting calendar** and set **Day of year**. Compare May 1 (121), July 10 (191), October 20 (293) and January 15 (15). Turn the calendar off to remove the date. The control is hidden for plants outside the calendar.

For a bed, put `phenology` on the bed configuration, not on every instance:

```js
import { planForest } from '../../src/index.js'

const bed = planForest({}, {
  species: ['Prairie Dropseed', 'Common Milkweed'], count: 12,
  phenology: { day: 121, cutback: 79 },
})
```

The planner offsets biological timing by up to six days so neighbors need not flower together. `cutback: true` means day 79 (March 20); a number selects another spring day. Omit it or use `false` to leave last year's stems. Maintenance runs on the shared site date, not the offset plant date. It affects supported standing stems and thatch from the cut through day 189, not woody pruning. A single specimen can take `phenology: { day: 191 }` directly.

## What changes

- Meadow forbs bolt from crowns, flower and retain heads, pods or capsules. Grasses and sedges can keep last year's thatch while new blades emerge.
- Woodland ephemerals can disappear by midsummer. Other groundcovers retain sterile shoots; ferns unfurl fronds rather than bloom.
- Wetland plants include fans, emergent stems and floating leaves. A dormant rhizome may be entirely below the water plane.
- Woody crowns keep their framework. Leaf, flower and fruit clocks can overlap or cross New Year. Evergreens change tint rather than dropping the whole canopy.

These are visual approximations at planting scale. Some transitions are abrupt, and individual recipes can extend the display of old fruit beyond the calendar window. A blank winter crown or a missed short bloom on a sampled date need not indicate missing data. Leaf close-ups and new texture work are deferred.

## Add a species

1. Keep the catalog ID stable and match the recipe name exactly. Add a record to [the calendar](../phenology/michigan-phenology.json) using the schema below, including sources, confidence and a winter habit.
2. In `src/phenology.js`, choose an existing growth pattern or add a dated branch in `seasonalRecipe`. Use `p.season` in the relevant plant renderer for special organs. Don't consume random numbers or change geometry on the undated path.
3. Update the coverage list and expected count in `test/phenology.test.js`. Test emergence, peak, seed retention across New Year and dormancy. Compare the same seed undated, dated and planted in a group; verify the original undated output is unchanged. Run `npm test`, `npm run test:forest` and `npm run build`, then update the scorecard and charts.

## Schema

`michigan-phenology.json` maps decimal catalog IDs to records. It covers 1444–1535 and eleven existing library species. No preset reads these data by default. Dates are inclusive **1–365**, Jan 1 = 1, using a non-leap year. For leap years map Feb 29 to Feb 28 and subtract one after February. The chart runs from day 60 through day 59 of the following year.

| Fields | Meaning |
| --- | --- |
| `name`, `taxon`, `guild` | Catalog common and scientific names, and one display group per row (not a habitat constraint). |
| `emerge`, `leafout_full` | First shoots or first bud break, then full leaf area. An evergreen's new flush does not replace its whole canopy. |
| `bud_start`, `bloom_start`, `bloom_peak`, `bloom_end` | Visible developing flower buds, opening, strongest display, last typical flowers. Grasses and sedges use emerging inflorescences and anthesis; cedar uses pollen cones. All four null for ferns. Buds can precede full leaves. |
| `seed_start`, `seed_persist_until` | Visible developing fruit, pods, cones or heads through last conspicuous display, not seed viability. An end in Jan–Feb means next year (add 365 before comparing). May overlap bloom. Ferns use fertile fronds, not seeds. Witch hazel (1530) shows the previous year's fruit before autumn bloom. Assume successful pollination and fruit-bearing plants where applicable. |
| `fall_colour_start`, `fall_colour_peak`, `senesce` | Onset, strongest foliage change, then dead or shed leaves. For ephemerals this happens in spring or summer. For evergreen and semi-evergreen habits use winter tint or old leaf change and null whole-plant senescence. Dead beech leaves may remain attached. |
| `flower_colour_hex`, `fall_colour_hex`, `fall_colour_note`, `winter_colour_hex` | sRGB #RRGGBB display swatches and short foliage description. Flower swatch null on ferns. Winter swatch represents residual stems, bark, litter or retained foliage, not snow. |
| `winter_habit` | `standing-tan`, `standing-dark-seedheads`, `collapses`, `evergreen`, `semi-evergreen`, `woody-bare`, `woody-persistent-fruit` or `woody-evergreen`. Assumes no autumn cutback. |
| `height_progression` | Estimated fractions of mature height at `emerge_plus_14`, `emerge_plus_30` and `bloom_start` (null for ferns). Sort by date, not key order. Established woody frames stay at 1. |
| `month_notes`, `confidence`, `sources` | Month summary, evidence grade for seasonal timing, and URL list. Day values are estimates even at high confidence. |

## Succession charts

[Full calendar](../phenology/bloom-chart.png) · [Back garden](../phenology/bloom-chart-backyard.png). Run `python3 -I docs/phenology/chart.py` from the repository root with Pillow and Arial or DejaVu Sans available. The original chart shows 22 plants. Regenerating it now uses the 25 distinct placement IDs in `docs/beds/oudolf-backyard.json`. Within guilds rows follow bloom onset (emergence for ferns). A dark tick marks peak bloom, a pale band marks reproductive structures and a dot marks peak foliage colour. The bottom strip shows retained structure after senescence, or from November for evergreens. No strip implies collapse, not plant death.

## How to read the estimates

Typical established plants near Detroit, 42.4° N, zone 6a. These are planning dates, not a station record or a forecast. Allow several weeks for weather, shade and site moisture. Michigan Flora Online is first for identity, habitat and seasonal remarks where available, **not** a complete monthly bloom table. Search subsequent guides by taxon: Wildtype's Mason cultural guide supplies most bloom windows, checked where possible against Detroit Abloom and Bloomfield Township. Bloom bars show likely local display within broad nursery windows rather than every possible flowering day. For rattlesnake master, Detroit Abloom and NC State agree on summer; we did not use Wildtype's Sep–Oct. Serviceberry uses the local genus window plus NC State for the species. Michigan Flora includes black chokeberry under *Aronia prunifolia*; the catalog and NC State distinguish *A. melanocarpa*.

NC State Extension fills gaps for habit and broad season, using later northern spring timing rather than North Carolina first flowers. Prairie Moon's Minnesota July–October envelope for dwarf blazing star is narrowed to late July–September with an August peak, not a uniform latitude offset. No Illinois dates were imported. High = corroborated local window or explicit Michigan phenophase with supporting guide; med = one useful regional window or broad season with supporting description; low = weaker transfer, taxonomy or limited evidence for the main display. Check 1463, 1483, 1498, 1505, 1506 and 1514 locally first.

Exact starts, peaks, visible fruit duration, leaf change, colours and height curves are modeling choices, not measurements from the links. Bud lead is about one to two weeks; growth profiles distinguish spring ephemerals, cool- and warm-season grasses, tall summer stems and woody crowns. Winter retention is particularly sensitive to birds, snow and wind. Use the habit separately from fruit retention: a grass can still stand after seed dispersal.
