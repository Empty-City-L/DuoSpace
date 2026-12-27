"""生成几张柔和的演示照片（渐变 + 光斑 + 颗粒），用于种子数据。"""

import os
import random

from PIL import Image, ImageDraw, ImageFilter

OUT = os.path.join(os.path.dirname(__file__), "seed-images")
os.makedirs(OUT, exist_ok=True)

PALETTES = [
    ((247, 178, 103), (244, 132, 95), (196, 91, 138)),   # 海边日落
    ((142, 124, 195), (215, 143, 187), (247, 197, 159)), # 黄昏
    ((63, 127, 166), (127, 200, 217), (242, 232, 207)),  # 海
    ((201, 111, 74), (232, 168, 124), (246, 214, 189)),  # 秋天
    ((43, 45, 92), (106, 76, 147), (209, 123, 136)),     # 夜色
    ((106, 153, 78), (167, 201, 87), (242, 232, 207)),   # 春天
]

W, H = 1400, 1050


def gradient(c1, c2, c3):
    img = Image.new("RGB", (W, H))
    px = img.load()
    for y in range(H):
        for x in range(0, W, 2):
            t = (x / W) * 0.55 + (y / H) * 0.45
            if t < 0.5:
                k = t / 0.5
                col = tuple(int(c1[i] + (c2[i] - c1[i]) * k) for i in range(3))
            else:
                k = (t - 0.5) / 0.5
                col = tuple(int(c2[i] + (c3[i] - c2[i]) * k) for i in range(3))
            px[x, y] = col
            if x + 1 < W:
                px[x + 1, y] = col
    return img


def add_glow(img, warm=True):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    r = random.randint(90, 150)
    cx = random.randint(int(W * 0.55), int(W * 0.9))
    cy = random.randint(int(H * 0.15), int(H * 0.42))
    color = (255, 236, 200) if warm else (220, 235, 255)
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=color + (230,))
    layer = layer.filter(ImageFilter.GaussianBlur(48))
    img.paste(layer, (0, 0), layer)
    return img


def add_bokeh(img):
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    for _ in range(22):
        r = random.randint(24, 140)
        x = random.randint(-r, W + r)
        y = random.randint(-r, H + r)
        alpha = random.randint(20, 70)
        color = random.choice([(255, 255, 255), (255, 226, 210), (255, 243, 220), (225, 235, 255)])
        draw.ellipse([x - r, y - r, x + r, y + r], outline=color + (alpha,), width=max(2, r // 12))
        draw.ellipse([x - r, y - r, x + r, y + r], fill=color + (alpha // 4,))
    layer = layer.filter(ImageFilter.GaussianBlur(9))
    img.paste(layer, (0, 0), layer)
    return img


def add_vignette(img):
    mask = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(mask)
    d.ellipse([-W * 0.15, -H * 0.2, W * 1.15, H * 1.2], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(140))
    dark = Image.new("RGB", (W, H), (40, 24, 40))
    return Image.composite(img, Image.blend(img, dark, 0.3), mask)


def add_grain(img):
    noise = Image.effect_noise((W, H), 14).convert("L")
    grain = Image.merge("RGB", (noise, noise, noise))
    return Image.blend(img, grain, 0.045)


random.seed(11)
for i in range(6):
    c1, c2, c3 = PALETTES[i]
    img = gradient(c1, c2, c3)
    img = add_glow(img, warm=i not in (2, 4))
    img = add_bokeh(img)
    img = add_vignette(img)
    img = add_grain(img)
    img = img.filter(ImageFilter.GaussianBlur(0.5))
    img.save(os.path.join(OUT, f"photo{i + 1}.jpg"), quality=90)

print("generated", len(os.listdir(OUT)), "images ->", OUT)
