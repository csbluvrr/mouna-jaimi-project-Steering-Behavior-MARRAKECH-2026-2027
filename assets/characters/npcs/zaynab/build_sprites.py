# Portrait de dialogue de Zaynab (48x48) construit a partir de sa pose de face (JPEG fourni).
# Le sprite qui marche dans le parc est dessine a la main dans pixel_sprite.py.
# 1. Detoure le fond blanc (remplissage depuis les bords : les reflets blancs internes sont conserves)
# 2. Recadre la tete, reduit en 48x48 (moyenne ponderee par l'alpha) et adoucit les ombres (pastel)
# 3. Palette de 20 couleurs + contour prune-brun d'1 px, comme les autres personnages
# Usage : python build_sprites.py <dossier_zaynab> <dossier_guests>
import sys, collections
from PIL import Image, ImageEnhance
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
FRONT = 'WhatsApp Image 2026-11-29 at 14.30.49.jpeg'
OUTLINE = (92, 58, 66)


def cutout(path):
    im = np.array(Image.open(path).convert('RGB')).astype(int)
    h, w, _ = im.shape
    bg = (im > 228).all(axis=2)
    mask = np.zeros((h, w), bool)
    q = collections.deque()
    for x in range(w):
        q.append((0, x)); q.append((h - 1, x))
    for y in range(h):
        q.append((y, 0)); q.append((y, w - 1))
    while q:
        y, x = q.popleft()
        if not (0 <= y < h and 0 <= x < w) or mask[y, x] or not bg[y, x]:
            continue
        mask[y, x] = True
        q.extend(((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)))
    img = Image.fromarray(np.dstack([im, np.where(mask, 0, 255)]).astype(np.uint8), 'RGBA')
    rgb = ImageEnhance.Sharpness(img.convert('RGB')).enhance(2.0)
    img = Image.merge('RGBA', (*rgb.split(), img.split()[3]))
    return img.crop(img.getbbox())


def shrink(img, w, h):
    a = np.array(img).astype(float)
    pre = a.copy()
    pre[..., :3] *= a[..., 3:4] / 255.0
    s = np.array(Image.fromarray(pre.astype(np.uint8), 'RGBA').resize((w, h), Image.BOX)).astype(float)
    alpha = s[..., 3]
    rgb = np.where(alpha[..., None] > 0, s[..., :3] * 255.0 / np.maximum(alpha[..., None], 1), 0)
    return np.dstack([np.clip(rgb, 0, 255), np.where(alpha > 105, 255, 0)]).astype(np.uint8)


def pastel(arr):
    rgb = (arr[..., :3].astype(float) / 255.0) ** 0.8
    rgb = rgb * 0.94 + np.array([1.0, 0.92, 0.84]) * 0.06
    arr[..., :3] = np.clip(rgb * 255, 0, 255).astype(np.uint8)
    return arr


def quantize(arr, colors):
    alpha = arr[..., 3].copy()
    q = np.array(Image.fromarray(arr[..., :3], 'RGB').quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.NONE).convert('RGB'))
    out = np.dstack([q, alpha])
    out[alpha == 0] = 0
    return out


def add_outline(arr):
    opaque = arr[..., 3] > 0
    edge = np.zeros_like(opaque)
    edge[1:, :] |= opaque[:-1, :]; edge[:-1, :] |= opaque[1:, :]
    edge[:, 1:] |= opaque[:, :-1]; edge[:, :-1] |= opaque[:, 1:]
    out = arr.copy()
    out[edge & ~opaque] = (*OUTLINE, 255)
    return out


front = cutout(f'{SRC}/{FRONT}')
head = front.crop((0, 0, front.width, front.width))
portrait = add_outline(quantize(pastel(shrink(head, 48, 48)), 20))
Image.fromarray(portrait, 'RGBA').save(f'{OUT}/portrait_zaynab.png')
print('portrait_zaynab.png 48x48')
