# Run 151: store icon + banner from the real in-game render raw/f0.png (no dog). Logo: "NUMER" + white sword as I + "A".
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R = "/workspace/numera/screenshots/store/"
src = Image.open(R + "raw/g0.png").convert("RGB")
# trim the tree-trunk sliver on the left edge, keep 16:9
src = src.crop((48, 27, 1600, 900))
F = "/usr/share/fonts/truetype/sand-box/google/Cormorant SC/CormorantSC-Bold.ttf"

def logo(w, size):
    font = ImageFont.truetype(F, size)
    parts = ["NUMER", None, "A"]
    sw = int(size * 0.32)
    widths = [font.getbbox(p)[2] if p else sw for p in parts]
    gap = int(size * 0.04)
    tot = sum(widths) + gap * 2
    lay = Image.new("RGBA", (tot + 40, int(size * 1.6)), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    x = 20
    base = int(size * 0.2)
    for p, wd in zip(parts, widths):
        if p:
            d.text((x, base), p, font=font, fill=(236, 196, 92, 255))
        else:
            cx = x + wd // 2
            top = base + int(size * 0.05)
            bot = base + int(size * 1.05)
            d.polygon([(cx, top - int(size * 0.12)), (cx + sw * 0.18, top + size * 0.05), (cx + sw * 0.18, bot - size * 0.3), (cx - sw * 0.18, bot - size * 0.3), (cx - sw * 0.18, top + size * 0.05)], fill=(250, 250, 255, 255))
            gy = bot - size * 0.3
            d.rectangle([cx - sw * 0.5, gy, cx + sw * 0.5, gy + size * 0.07], fill=(250, 250, 255, 255))
            d.rectangle([cx - sw * 0.1, gy + size * 0.07, cx + sw * 0.1, bot], fill=(250, 250, 255, 255))
            d.ellipse([cx - sw * 0.17, bot - sw * 0.05, cx + sw * 0.17, bot + sw * 0.29], fill=(250, 250, 255, 255))
        x += wd + gap
    sh = lay.split()[3].filter(ImageFilter.GaussianBlur(size * 0.05))
    shadow = Image.new("RGBA", lay.size, (40, 20, 30, 0)); shadow.putalpha(sh.point(lambda v: int(v * 0.6)))
    out = Image.new("RGBA", lay.size, (0, 0, 0, 0))
    out.alpha_composite(shadow, (4, 6)); out.alpha_composite(lay)
    return out

# Banner 1920x1080 and clean 1600x900
b = src.resize((1920, 1080), Image.LANCZOS)
b.resize((1600, 900), Image.LANCZOS).save(R + "numeria-banner-clean-1600x900.png")
L = logo(1920, 150)
b = b.convert("RGBA"); b.alpha_composite(L, ((1920 - L.width) // 2, 40))
b.convert("RGB").save(R + "numeria-banner-1920x1080.png")
# Icon: square on the rider
W, H = src.size
x0 = int(W * 0.225)
ic = src.crop((x0, 0, x0 + H, H)).resize((1024, 1024), Image.LANCZOS)
ic.save(R + "numeria-icon-1024.png")
