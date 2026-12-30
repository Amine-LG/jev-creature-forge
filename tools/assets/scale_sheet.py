"""The relief of a very fine sculpture as a picture, for a thinner copy of its skin: how far each corner stands above the smoothed skin, laid out flat.
The same two grey squares as tools/assets/sheet.py: above how light (raised places a little lighter, creases dark), below how high."""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter


class Sheet:
    def __init__(self, size): self.n = size; self.h, self.c, self.w = (np.zeros((size, size)) for _ in range(3)); self.boxes = []

    def lay(self, box, uv, high, shade):
        """box: (left, top, wide, tall) in shares of the picture. uv: 0 to 1 inside it. Every corner leaves its height there; what lies between is filled in."""
        x0, y0, bw, bh = [int(round(q * self.n)) for q in box]; ok = ((uv >= 0) & (uv <= 1)).all(1); X, Y = (uv[ok, 0] * (bw - 1)), (uv[ok, 1] * (bh - 1)); H, C, N = (np.zeros((bh, bw)) for _ in range(3)); i, j = X.astype(int), Y.astype(int); fx, fy = X - i, Y - j
        for dx, dy, k in ((0, 0, (1 - fx) * (1 - fy)), (1, 0, fx * (1 - fy)), (0, 1, (1 - fx) * fy), (1, 1, fx * fy)): a, b = np.minimum(j + dy, bh - 1), np.minimum(i + dx, bw - 1); np.add.at(H, (a, b), k * high[ok]); np.add.at(C, (a, b), k * shade[ok]); np.add.at(N, (a, b), k)
        out, tone, have = np.zeros((bh, bw)), np.zeros((bh, bw)), np.zeros((bh, bw))
        for s in (0, .7, 1.5, 4, 12, 40):          # fine where there are many corners, coarser where there are few
            h, c, n = (q if not s else gaussian_filter(q, s) for q in (H, C, N)); share = np.clip(n / .35, 0, 1) * (1 - have); d = np.maximum(n, 1e-9); out += share * h / d; tone += share * c / d; have += share
        self.h[y0:y0 + bh, x0:x0 + bw] = out; self.c[y0:y0 + bh, x0:x0 + bw] = tone; self.boxes.append((x0, y0, bw, bh))

    def at(self, box, uv, bare):
        """Where the corners of a part lie in the picture; bare ones (teeth, the mouth) all lie on one empty spot."""
        x0, y0, bw, bh = box; p = np.stack([x0 + uv[:, 0].clip(.004, .996) * bw, y0 + uv[:, 1].clip(.006, .994) * bh], 1); p[bare] = (.999, .999); return p

    def save(self, folder, name, sizes=((1024, ""), (384, "lite/")), deep=.9, light=.45):
        s = np.percentile(np.abs(self.h), 98.5) or 1; h = np.clip(self.h / s, -1, 1) * deep; crease = np.where(h < 0, h, h * .45); tone = np.clip(crease * light + self.c, -1, 1); k = max(2, self.n // 250); h[-k:, -k:] = 0; tone[-k:, -k:] = 0; g = lambda x: Image.fromarray(np.uint8(np.clip(128 + 127 * x, 0, 255)))
        for size, sub in sizes:
            os.makedirs(os.path.join(folder, sub), exist_ok=True); im = Image.new("L", (size, size * 2)); im.paste(g(tone).resize((size, size), Image.LANCZOS), (0, 0)); im.paste(g(h).resize((size, size), Image.LANCZOS), (0, size)); f = os.path.join(folder, sub, name + ".webp"); im.save(f, quality=82, method=6); print(f, os.path.getsize(f) // 1024, "KB")
