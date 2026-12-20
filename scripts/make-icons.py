"""One-off placeholder icon generator (not part of the npm build). Needs Pillow.
Usage: python3 scripts/make-icons.py   -> writes public/icons/*.png"""
from PIL import Image, ImageDraw, ImageFont
import glob, os

INK4 = (0x23, 0x40, 0x8C)
FONTS = ['/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'] + glob.glob('/usr/share/fonts/**/*Serif*Bold*.ttf', recursive=True)
font_path = next(f for f in FONTS if os.path.exists(f))

def icon(size, glyph_frac):
    img = Image.new('RGB', (size, size), INK4)
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(font_path, int(size * glyph_frac))
    d.text((size / 2, size / 2), 'A', font=font, fill='white', anchor='mm')
    return img

os.makedirs('public/icons', exist_ok=True)
for s in (180, 192, 512):
    icon(s, 0.62).save(f'public/icons/icon-{s}.png')
# Maskable: glyph well inside the central 80% safe zone.
icon(512, 0.46).save('public/icons/icon-maskable-512.png')
