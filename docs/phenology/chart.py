"""Draw both succession calendars with Python 3 and Pillow."""
import json
from datetime import date
from pathlib import Path
from PIL import Image, ImageColor, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
DATA = json.loads((ROOT / 'michigan-phenology.json').read_text())
BED = json.loads((ROOT.parent / 'beds/oudolf-backyard.json').read_text())
GUILDS = ['grasses/sedges', 'prairie forbs', 'woodland forbs', 'ferns', 'wetland', 'shrubs', 'trees']
INK, PAPER = '#223c34', '#faf8f1'
LEFT, RIGHT = 350, 1810


def font(size, bold=False):
    for name in (('Arial Bold.ttf', 'DejaVuSans-Bold.ttf') if bold else ('Arial.ttf', 'DejaVuSans.ttf')):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    raise OSError('Install Arial or DejaVu Sans for the charts')


def x(day):
    return LEFT + 4 * ((day - 60) % 365)


def chart(ids, title, filename):
    groups = {g: [] for g in GUILDS}
    for i in ids:
        groups[DATA[i]['guild']].append(i)
    height = 160 + 34 * len(ids) + 40 * sum(bool(v) for v in groups.values())
    image = Image.new('RGB', (RIGHT + 30, height), PAPER)
    d = ImageDraw.Draw(image)
    label, small, heading = font(18), font(15), font(16, True)
    d.text((28, 19), title, INK, font(36, True))
    d.text((30, 73), f'DETROIT   /   ZONE 6A     +     {len(ids)} PLANTS     /     TYPICAL YEAR', INK, heading)
    d.rounded_rectangle((580, 74, 618, 87), 5, '#ae75aa')
    d.line((599, 74, 599, 87), INK, 2)
    d.text((630, 71), 'Bloom / pollen by colour (tick = peak)', INK, label)
    for pos, color, text in [(970, '#dfcda6', 'Fruit / heads / fertile fronds'),
                             (1300, '#b9c1af', 'Winter structure')]:
        d.rectangle((pos, 77, pos+38, 83), color)
        d.text((pos+50, 71), text, INK, label)
    d.ellipse((1550, 75, 1561, 86), '#c15e35')
    d.text((1575, 71), 'Peak foliage colour', INK, label)
    y = 118
    for guild, members in groups.items():
        if not members:
            continue
        bottom = y + 40 + 34 * len(members)
        d.rectangle((24, y, RIGHT, y+36), INK)
        d.text((36, y+9), guild.upper(), PAPER, heading)
        for month in [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2]:
            first = date(2025, month, 1)
            start = x(first.timetuple().tm_yday)
            d.text((start+12, y+9), first.strftime('%b').upper(), PAPER, heading)
            d.line((start, y+37, start, bottom), '#dcdace')
        y += 40
        for i in sorted(members, key=lambda i: (DATA[i]['bloom_start'] or DATA[i]['emerge'], i)):
            r = DATA[i]
            d.text((34, y+8), i, '#6c766e', small)
            d.text((89, y+6), r['name'].replace(' (Michigan)', ''), INK, label)
            d.line((25, y+32, RIGHT, y+32), '#e9e5d9')
            if r['winter_habit'] != 'collapses':
                d.rectangle((x(r['senesce'] or 305), y+23, RIGHT, y+28), '#b9c1af')
            color = r['flower_colour_hex'] or r['winter_colour_hex']
            tint = tuple((v + 218) // 2 for v in ImageColor.getrgb(color))
            d.rectangle((x(r['seed_start']), y+15, x(r['seed_persist_until'])+3, y+21), tint, '#b5aa91')
            if r['bloom_start']:
                d.rounded_rectangle((x(r['bloom_start']), y+4, x(r['bloom_end'])+3, y+17), 5, color, '#877d68')
                peak = x(r['bloom_peak'])
                d.line((peak, y+5, peak, y+16), INK, 2)
            peak = x(r['fall_colour_peak'])
            d.ellipse((peak-5, y+18, peak+5, y+28), r['fall_colour_hex'])
            y += 34
    image.save(ROOT / filename)
    print(filename, len(ids), image.size)


if __name__ == '__main__':
    chart(DATA, 'Michigan natives   /   Seasonal succession', 'bloom-chart.png')
    chart({str(p['id']) for p in BED['config']['placements']}, 'Back garden   /   Seasonal succession',
          'bloom-chart-backyard.png')
