from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H = 1200, 630
img = Image.new('RGB', (W, H), '#fff7f5')
px = img.load()

# 对角渐变
c1 = (255, 249, 247)
c2 = (255, 233, 242)
c3 = (241, 230, 255)
for y in range(H):
    for x in range(0, W, 2):
        t = min(1, (x / W) * 0.55 + (y / H) * 0.65)
        if t < 0.55:
            k = t / 0.55
            col = tuple(int(c1[i] + (c2[i] - c1[i]) * k) for i in range(3))
        else:
            k = (t - 0.55) / 0.45
            col = tuple(int(c2[i] + (c3[i] - c2[i]) * k) for i in range(3))
        px[x, y] = col
        px[x + 1, y] = col

# 柔光圆
glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse((-160, -180, 520, 420), fill=(255, 205, 225, 120))
gd.ellipse((820, -140, 1380, 380), fill=(226, 210, 255, 120))
gd.ellipse((330, 420, 900, 780), fill=(255, 220, 205, 90))
glow = glow.filter(ImageFilter.GaussianBlur(80))
img = Image.alpha_composite(img.convert('RGBA'), glow)

draw = ImageDraw.Draw(img)
bold = ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', 78)
mid = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 30)
small = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 19)
tiny = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 17)


def spaced(d, xy, text, font, fill, gap=5):
    x, y = xy
    for ch in text:
        d.text((x, y), ch, font=font, fill=fill)
        x += d.textlength(ch, font=font) + gap


# 左侧文字
spaced(draw, (88, 146), 'OUR LITTLE UNIVERSE', small, (176, 106, 131), 3)
draw.text((84, 188), '有一封只给你的信', font=bold, fill=(61, 43, 51))
draw.text((90, 318), '推开门，就到家了。', font=mid, fill=(138, 107, 117))
draw.line((90, 384, 250, 384), fill=(232, 74, 122, 120), width=2)
draw.text((90, 408), '一起走过的日子，都收在这里。', font=tiny, fill=(160, 126, 140))

# 右侧信封阴影
shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
sd = ImageDraw.Draw(shadow)
sd.rounded_rectangle((752, 214, 1148, 484), radius=26, fill=(180, 60, 100, 70))
shadow = shadow.filter(ImageFilter.GaussianBlur(24))
img = Image.alpha_composite(img, shadow)
draw = ImageDraw.Draw(img)

# 信封
draw.rounded_rectangle((750, 190, 1146, 460), radius=26, fill=(255, 195, 215))
draw.polygon([(750, 190), (948, 344), (1146, 190)], fill=(255, 222, 233))
draw.polygon([(750, 330), (948, 430), (1146, 330), (1146, 460), (750, 460)], fill=(255, 178, 204))
draw.ellipse((902, 300, 994, 392), fill=(226, 60, 108))
# 白色爱心
hx, hy = 948, 338
draw.ellipse((hx - 30, hy - 26, hx, hy + 4), fill=(255, 255, 255))
draw.ellipse((hx, hy - 26, hx + 30, hy + 4), fill=(255, 255, 255))
draw.polygon([(hx - 28, hy - 4), (hx + 28, hy - 4), (hx, hy + 30)], fill=(255, 255, 255))

spaced(draw, (784, 402), 'TO YOU', small, (138, 58, 85), 3)
draw.text((780, 426), 'from 小罗', font=tiny, fill=(150, 82, 106))

# 小花瓣
for (x, y, s, a) in [(690, 120, 16, 90), (705, 520, 12, 80), (120, 540, 14, 70), (1080, 540, 18, 70)]:
    petal = Image.new('RGBA', (s * 3, s * 3), (0, 0, 0, 0))
    pd = ImageDraw.Draw(petal)
    pd.ellipse((s, 0, s * 2, s), fill=(255, 150, 185, a))
    pd.ellipse((0, s, s, s * 2), fill=(255, 150, 185, a))
    pd.ellipse((s * 2, s, s * 3, s * 2), fill=(255, 150, 185, a))
    pd.ellipse((s, s * 2, s * 2, s * 3), fill=(255, 150, 185, a))
    img.alpha_composite(petal, (x, y))

img.convert('RGB').save('public/welcome-og.png', quality=92)
print('saved', img.size)
