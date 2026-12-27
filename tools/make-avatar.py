"""生成一张演示用的头像：粉色渐变 + 白色爱心。"""

import os

from PIL import Image, ImageDraw, ImageFilter

S = 512
OUT = os.path.join(os.path.dirname(__file__), "shots", "avatar-sample.jpg")

img = Image.new("RGB", (S, S))
px = img.load()
c1, c2 = (255, 176, 203), (255, 226, 238)
for y in range(S):
    for x in range(S):
        t = (x + y) / (2 * S)
        px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))

glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse([S * 0.1, S * 0.06, S * 0.9, S * 0.86], fill=(255, 255, 255, 80))
img.paste(glow.filter(ImageFilter.GaussianBlur(60)), (0, 0), glow.filter(ImageFilter.GaussianBlur(60)))

d = ImageDraw.Draw(img, "RGBA")
cx, cy = S / 2, S / 2 + 8
r = S * 0.135
color = (255, 255, 255, 238)
d.ellipse([cx - r * 2, cy - r * 1.15, cx, cy + r * 0.85], fill=color)
d.ellipse([cx, cy - r * 1.15, cx + r * 2, cy + r * 0.85], fill=color)
d.polygon([(cx - r * 1.96, cy + r * 0.05), (cx + r * 1.96, cy + r * 0.05), (cx, cy + r * 2.15)], fill=color)

img = img.filter(ImageFilter.GaussianBlur(0.6))
img.save(OUT, quality=92)
print("avatar saved ->", OUT)
