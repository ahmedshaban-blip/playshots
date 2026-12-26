"""Builds public/device-frame.png: a 1600x3355 transparent iPhone-style frame.

Geometry is expressed in the 1240x2600 units the renderer uses, so the screen
opening stays exactly where draw-device.ts expects it (44 unit bezel, 120 radius).
"""
from PIL import Image, ImageDraw, ImageFilter, ImageChops

W, H = 1240, 2680
OUT_W = 1600
SS = 2  # supersample factor
S = (OUT_W / W) * SS  # units -> pixels
PX = lambda v: int(round(v * S))

def rrect(draw, box, radius, fill=None, outline=None, width=1):
    draw.rounded_rectangle([PX(box[0]), PX(box[1]), PX(box[2]), PX(box[3])], radius=PX(radius),
                           fill=fill, outline=outline, width=max(1, PX(width)))

def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(len(a)))

def hexc(s, a=255):
    s = s.lstrip('#')
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), a)

size = (PX(W), PX(H))
img = Image.new('RGBA', size, (0, 0, 0, 0))

# --- metal band: horizontal gradient with a narrow specular line near each edge
STOPS = [
    (0.000, '#39414b'),
    (0.012, '#5b636d'),
    (0.020, '#c8d2dc'),
    (0.026, '#f4f8fc'),
    (0.032, '#dfe7ef'),
    (0.038, '#98a1ab'),
    (0.060, '#4a525c'),
    (0.140, '#454d57'),
    (0.500, '#3b424b'),
    (0.860, '#454d57'),
    (0.938, '#98a1ab'),
    (0.962, '#dfe7ef'),
    (0.974, '#f4f8fc'),
    (0.980, '#c8d2dc'),
    (0.988, '#5b636d'),
    (1.000, '#39414b'),
]
band = Image.new('RGBA', size, (0, 0, 0, 0))
bd = ImageDraw.Draw(band)
for x in range(size[0]):
    t = x / (size[0] - 1)
    for i in range(len(STOPS) - 1):
        t0, c0 = STOPS[i]
        t1, c1 = STOPS[i + 1]
        if t0 <= t <= t1:
            col = lerp(hexc(c0), hexc(c1), (t - t0) / max(1e-6, t1 - t0))
            break
    else:
        col = hexc(STOPS[-1][1])
    bd.line([(x, 0), (x, size[1])], fill=col)

silhouette = Image.new('L', size, 0)
rrect(ImageDraw.Draw(silhouette), (0, 0, W, H), 168, fill=255)
img.paste(band, (0, 0), silhouette)

# --- inner bezel (near black, slightly lighter at the bottom like glass)
bezel = Image.new('RGBA', size, (0, 0, 0, 0))
bz = ImageDraw.Draw(bezel)
rrect(bz, (20, 20, W - 20, H - 20), 148, fill=hexc('#07090c'))
for y in range(PX(20), PX(H - 20)):
    t = (y - PX(20)) / max(1, PX(H - 40))
    if t > 0.6:
        bz.line([(0, y), (size[0], y)], fill=(18, 21, 26, int(70 * (t - 0.6) / 0.4)))
bezel_mask = Image.new('L', size, 0)
rrect(ImageDraw.Draw(bezel_mask), (20, 20, W - 20, H - 20), 148, fill=255)
img.paste(bezel, (0, 0), bezel_mask)

# --- side buttons, protruding past the band
def button(y0, y1, side):
    x0, x1 = (0, 13) if side == 'left' else (W - 13, W)
    layer = Image.new('RGBA', size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    rrect(d, (x0, y0, x1, y1), 7, fill=hexc('#39404a'))
    rrect(d, (x0 + 1, y0 + 3, x1 - 2, y0 + 12), 5, fill=(198, 210, 222, 150))
    rrect(d, (x0 + 1, y1 - 14, x1 - 2, y1 - 3), 5, fill=(12, 15, 20, 160))
    img.alpha_composite(layer)

button(470, 590, 'left')    # action button
button(650, 830, 'left')    # volume up
button(870, 1050, 'left')   # volume down
button(700, 940, 'right')   # power

# --- antenna lines across the band
lines = Image.new('RGBA', size, (0, 0, 0, 0))
ld = ImageDraw.Draw(lines)
for y in (330, 2270):
    ld.line([(0, PX(y)), (PX(30), PX(y))], fill=(255, 255, 255, 60), width=max(1, PX(2)))
    ld.line([(PX(W - 30), PX(y)), (size[0], PX(y))], fill=(255, 255, 255, 60), width=max(1, PX(2)))
img.alpha_composite(lines)

# --- camera island over the glass (drawn after the cutout so it survives it)
island = Image.new('RGBA', size, (0, 0, 0, 0))
idr = ImageDraw.Draw(island)
iw, ih = 300, 92
ix, iy = (W - iw) / 2, 78
rrect(idr, (ix, iy, ix + iw, iy + ih), ih / 2, fill=(2, 3, 5, 255))
# lens at the right end of the island
lx, ly, lr = ix + iw - 52, iy + ih / 2, 26
rrect(idr, (lx - lr, ly - lr, lx + lr, ly + lr), lr, fill=(20, 26, 36, 255))
rrect(idr, (lx - lr + 6, ly - lr + 6, lx + lr - 6, ly + lr - 6), lr - 6, fill=(8, 12, 20, 255))
rrect(idr, (lx - 9, ly - 9, lx - 1, ly - 1), 6, fill=(120, 160, 220, 190))
screen_mask = Image.new('L', size, 255)
rrect(ImageDraw.Draw(screen_mask), (36, 36, W - 36, H - 36), 108, fill=0)
img.putalpha(ImageChops.multiply(img.getchannel('A'), screen_mask))

img.alpha_composite(island)

# --- glass: thin light edge inside the opening and a soft shadow under the top bezel
glass = Image.new('RGBA', size, (0, 0, 0, 0))
gd = ImageDraw.Draw(glass)
rrect(gd, (37, 37, W - 37, H - 37), 107, outline=(255, 255, 255, 38), width=2)
for i in range(PX(22)):
    a = int(34 * (1 - i / PX(22)) ** 2)
    gd.line([(0, PX(38) + i), (size[0], PX(38) + i)], fill=(0, 0, 0, a))
opening = ImageChops.invert(screen_mask)
glass.putalpha(ImageChops.multiply(glass.getchannel('A'), opening))
img.alpha_composite(glass)

# --- outer rim light, kept inside the silhouette
rim = Image.new('RGBA', size, (0, 0, 0, 0))
rd = ImageDraw.Draw(rim)
rrect(rd, (1, 1, W - 1, H - 1), 167, outline=(255, 255, 255, 90), width=2)
rim = rim.filter(ImageFilter.GaussianBlur(PX(1.2)))
img.alpha_composite(Image.composite(rim, Image.new('RGBA', size, (0, 0, 0, 0)), silhouette))

img = img.resize((OUT_W, int(round(OUT_W * H / W))), Image.LANCZOS)
img.save('public/device-frame.png')
print('wrote', img.size)
