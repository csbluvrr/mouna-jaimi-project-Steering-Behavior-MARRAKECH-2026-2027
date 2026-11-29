# Convertit les 4 poses JPEG de Zaynab en sprites pixel-art transparents (+ un portrait).
import sys, collections
from PIL import Image, ImageEnhance
import numpy as np

src_dir, out_dir, preview = sys.argv[1], sys.argv[2], sys.argv[3]
files = {
    'front': 'WhatsApp Image 2026-11-29 at 14.30.49.jpeg',
    'side':  'WhatsApp Image 2026-11-29 at 14.30.4dd9.jpeg',
    'back':  'WhatsApp Image 2026-11-29 at 14.awt30.49.jpeg',
    'wave':  'WhatsApp Image 2026-11-29 at 14dddd.30.49.jpeg',
}
CELL_W, CELL_H, FIG_H = 32, 44, 41

def cutout(path):
    im = np.array(Image.open(path).convert('RGB')).astype(int)
    h, w, _ = im.shape
    bg = (im > 228).all(axis=2)
    mask = np.zeros((h, w), bool)
    q = collections.deque()
    for x in range(w):
        for y in (0, h - 1):
            if bg[y, x]: q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if bg[y, x]: q.append((y, x))
    while q:
        y, x = q.popleft()
        if mask[y, x] or not bg[y, x]: continue
        mask[y, x] = True
        if y > 0: q.append((y - 1, x))
        if y < h - 1: q.append((y + 1, x))
        if x > 0: q.append((y, x - 1))
        if x < w - 1: q.append((y, x + 1))
    rgba = np.dstack([im, np.where(mask, 0, 255)]).astype(np.uint8)
    img = Image.fromarray(rgba, 'RGBA')
    rgb = ImageEnhance.Sharpness(img.convert('RGB')).enhance(2.2)
    rgb = ImageEnhance.Contrast(rgb).enhance(1.12)
    img = Image.merge('RGBA', (*rgb.split(), img.split()[3]))
    return img.crop(img.getbbox())

def pixelize(img, target_h):
    scale = target_h / img.height
    tw = max(1, round(img.width * scale))
    # Moyenne pondérée par l'alpha pour ne pas mélanger le blanc du fond aux contours
    a = np.array(img).astype(float)
    pre = a.copy(); pre[..., :3] *= a[..., 3:4] / 255.0
    small = Image.fromarray(pre.astype(np.uint8), 'RGBA').resize((tw, target_h), Image.BOX)
    s = np.array(small).astype(float)
    alpha = s[..., 3]
    rgb = np.where(alpha[..., None] > 0, s[..., :3] * 255.0 / np.maximum(alpha[..., None], 1), 0)
    out = np.dstack([np.clip(rgb, 0, 255), np.where(alpha > 110, 255, 0)]).astype(np.uint8)
    o = Image.fromarray(out, 'RGBA')
    # Palette réduite pour un rendu pixel-art propre
    rgb_q = o.convert('RGB').quantize(colors=22, method=Image.MEDIANCUT).convert('RGB')
    final = np.dstack([np.array(rgb_q), np.array(o)[..., 3]])
    return Image.fromarray(final.astype(np.uint8), 'RGBA')

poses = {k: pixelize(cutout(f'{src_dir}/{v}'), FIG_H) for k, v in files.items()}
sheet = Image.new('RGBA', (CELL_W * 4, CELL_H), (0, 0, 0, 0))
for i, k in enumerate(['front', 'side', 'back', 'wave']):
    p = poses[k]
    if p.width > CELL_W:
        p = p.crop(((p.width - CELL_W) // 2, 0, (p.width - CELL_W) // 2 + CELL_W, p.height))
    sheet.paste(p, (i * CELL_W + (CELL_W - p.width) // 2, CELL_H - 1 - p.height), p)
    print(k, p.size)
# Contour sombre d'1 px autour de la silhouette (comme les autres sprites du jeu)
arr = np.array(sheet)
opaque = arr[..., 3] > 0
edge = np.zeros_like(opaque)
edge[1:, :] |= opaque[:-1, :]; edge[:-1, :] |= opaque[1:, :]
edge[:, 1:] |= opaque[:, :-1]; edge[:, :-1] |= opaque[:, 1:]
# pas de contour entre deux cases de la planche
for c in range(1, 4):
    edge[:, c * CELL_W - 1:c * CELL_W + 1] &= opaque[:, c * CELL_W - 1:c * CELL_W + 1]
outline = edge & ~opaque
arr[outline] = (58, 36, 40, 255)
sheet = Image.fromarray(arr, 'RGBA')
sheet.save(f'{out_dir}/zaynab_sheet.png')

# Portrait de dialogue : tête de la pose "wave", recadrée et réduite (48x48)
wave = cutout(f'{src_dir}/{files["front"]}')
head = wave.crop((0, 0, wave.width, int(wave.width * 1.0)))
side = max(head.width, head.height)
sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.paste(head, ((side - head.width) // 2, 0), head)
portrait = pixelize(sq, 48)
portrait.save(f'{out_dir}/portrait_zaynab.png')

pv = Image.new('RGBA', (sheet.width * 6 + 48 * 4 + 20, max(sheet.height * 6, 192)), (170, 214, 124, 255))
pv.paste(sheet.resize((sheet.width * 6, sheet.height * 6), Image.NEAREST), (0, 0), sheet.resize((sheet.width * 6, sheet.height * 6), Image.NEAREST))
pr = portrait.resize((192, 192), Image.NEAREST); pv.paste(pr, (sheet.width * 6 + 20, 0), pr)
pv.save(preview)
