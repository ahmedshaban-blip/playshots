"""Builds public/frame-<device>.png from openbezels device specs (MIT).

Geometry comes from the spec, not from hand-tuned constants: body size, corner
radius, screen inset, screen corner radius, rim and cutout. The screen opening
stays transparent so the compositor's screenshot shows through it.
"""
import json, sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops

OUT_W = 1600
SS = 2
# specular highlight band near each side edge, as a fraction of body width
HILITE = [(0.000, 0.62), (0.008, 0.78), (0.016, 1.12), (0.024, 1.0), (0.034, 0.86), (0.05, 0.8)]

def hexc(s, a=255):
    s = s.lstrip('#')
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), a)

def shade(c, k):
    return tuple(max(0, min(255, int(round(v * k)))) for v in c[:3]) + (c[3],)

def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(4))

def build(spec_path, finish_index, out_path):
    spec = json.load(open(spec_path))
    body = spec['body']
    screen = spec['screen']
    ins = spec['screenInset']
    S = (OUT_W / body['width']) * SS
    PX = lambda v: int(round(v * S))
    W, H = PX(body['width']), PX(body['height'])
    size = (W, H)

    def rrect(draw, box, radius, **kw):
        draw.rounded_rectangle([PX(box[0]), PX(box[1]), PX(box[2]), PX(box[3])],
                               radius=PX(radius), **kw)

    img = Image.new('RGBA', size, (0, 0, 0, 0))
    silhouette = Image.new('L', size, 0)
    rrect(ImageDraw.Draw(silhouette), (0, 0, body['width'], body['height']), body['cornerRadius'], fill=255)

    finish = spec['finishes'][finish_index]
    stops = [(g['at'], g['color']) for g in finish['edgeGradient']]
    band = Image.new('RGBA', size, (0, 0, 0, 0))
    bd = ImageDraw.Draw(band)
    for x in range(size[0]):
        t = x / (size[0] - 1)
        col = hexc(stops[-1][1])
        for i in range(len(stops) - 1):
            t0, c0 = stops[i]
            t1, c1 = stops[i + 1]
            if t0 <= t <= t1:
                col = lerp(hexc(c0), hexc(c1), (t - t0) / max(1e-6, t1 - t0))
                break
        # specular rim: brighten close to each side edge, mirrored on the right
        edge = min(t, 1 - t)
        gain = 1.0
        for i in range(len(HILITE) - 1):
            a0, g0 = HILITE[i]
            a1, g1 = HILITE[i + 1]
            if a0 <= edge <= a1:
                gain = g0 + (g1 - g0) * (edge - a0) / max(1e-6, a1 - a0)
                break
        col = tuple(min(255, int(round(c * gain))) for c in col[:3]) + (255,)
        bd.line([(x, 0), (x, size[1])], fill=col)
    img.paste(band, (0, 0), silhouette)

    rim = spec['rim']
    bezel = Image.new('RGBA', size, (0, 0, 0, 0))
    bz = ImageDraw.Draw(bezel)
    rrect(bz, (rim, rim, body['width'] - rim, body['height'] - rim),
          body['cornerRadius'] - rim, fill=hexc(spec['bezelColor']))
    bmask = Image.new('L', size, 0)
    rrect(ImageDraw.Draw(bmask), (rim, rim, body['width'] - rim, body['height'] - rim),
          body['cornerRadius'] - rim, fill=255)
    img.paste(bezel, (0, 0), bmask)

    # buttons, protruding past the body edge
    for btn in spec.get('buttons', []):
        p = btn.get('protrusion', 0)
        if not p:
            continue
        y0 = btn['offset']
        y1 = y0 + btn['length']
        if btn['side'] == 'left':
            box = (-p, y0, p + rim, y1)
        else:
            box = (body['width'] - rim - p, y0, body['width'] + p, y1)
        layer = Image.new('RGBA', size, (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        r = min(12, (y1 - y0) / 2)
        rrect(ld, box, r, fill=shade(hexc(finish['bodyColor']), 0.5))
        rrect(ld, (box[0] + p * 0.25, box[1] + p * 0.5, box[2] - p * 0.25, box[3] - p * 0.5),
              r * 0.8, fill=shade(hexc(finish['bodyColor']), 0.62))
        img.alpha_composite(layer)

    # clear the screen opening to full transparency
    opening = Image.new('L', size, 255)
    rrect(ImageDraw.Draw(opening),
          (ins['left'], ins['top'], body['width'] - ins['right'], body['height'] - ins['bottom']),
          spec['screenCornerRadius'], fill=0)
    img.putalpha(ImageChops.multiply(img.getchannel('A'), opening))

    # cutout (island / punch hole) sits on the glass, so it stays in the frame
    cut = spec.get('cutout')
    if cut:
        layer = Image.new('RGBA', size, (0, 0, 0, 0))
        cd = ImageDraw.Draw(layer)
        if cut['type'] == 'island':
            x0 = (body['width'] - cut['width']) / 2
            rrect(cd, (x0, ins['top'] + cut['top'], x0 + cut['width'], ins['top'] + cut['top'] + cut['height']),
                  cut['height'] / 2, fill=(2, 3, 5, 255))
            lx = x0 + cut['width'] - cut['height'] * 0.62
            ly = ins['top'] + cut['top'] + cut['height'] / 2
            lr = cut['height'] * 0.3
            rrect(cd, (lx - lr, ly - lr, lx + lr, ly + lr), lr, fill=(18, 24, 34, 255))
            rrect(cd, (lx - lr + 6, ly - lr + 6, lx + lr - 6, ly + lr - 6), lr - 6, fill=(6, 9, 15, 255))
        else:
            cx = body['width'] / 2
            r = cut['diameter'] / 2
            cy = ins['top'] + cut['top'] + r
            rrect(cd, (cx - r, cy - r, cx + r, cy + r), r, fill=(3, 4, 6, 255))
        img.alpha_composite(layer)

    # inner glass edge
    glass = Image.new('RGBA', size, (0, 0, 0, 0))
    rrect(ImageDraw.Draw(glass),
          (ins['left'] + 1, ins['top'] + 1, body['width'] - ins['right'] - 1, body['height'] - ins['bottom'] - 1),
          spec['screenCornerRadius'] - 1, outline=(255, 255, 255, 38), width=2)
    img.alpha_composite(glass)

    out = img.resize((OUT_W, int(round(OUT_W * body['height'] / body['width']))), Image.LANCZOS)
    out.save(out_path)
    print(out_path, out.size, 'screen aspect', round(screen['height'] / screen['width'], 4),
          'body aspect', round(body['height'] / body['width'], 4),
          'inset/width', round(ins['left'] / body['width'], 5),
          'radius/width', round(spec['screenCornerRadius'] / body['width'], 5))

build('specs/iphone-17-pro.json', 0, 'public/frame-iphone.png')
build('specs/pixel-10-pro.json', 0, 'public/frame-pixel.png')
