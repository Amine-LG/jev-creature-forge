"""The sculptor's own picture of the skin, kept as detail only: folds, wrinkles, nose leather, lash lines, without its colours.
python tools/assets/sheet.py MODEL.glb MATERIAL NAME [flip]     writes static/assets3d/detail/NAME.webp and detail/lite/NAME.webp
Grey, two squares on top of each other: above, how much lighter or darker each place is than its surroundings (128 = the same, 2 stops each way);
below, how high the skin stands there (from the normal map when the model has one, else from the shading of the picture)."""
import sys, os, io
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from raw import pieces, picture
STOPS = 2.0


def tone(im, wide):
    """Light and dark against the surroundings. wide: how far the surroundings reach, in pixels."""
    a = np.asarray(im.convert("RGB"), float) / 255; l = np.maximum((a ** 2.2) @ [.3, .55, .15], .004); g = np.log2(l); return np.clip(g - gaussian_filter(g, wide, mode="wrap"), -STOPS, STOPS)


def height(im, wide):
    """The surface whose slopes a normal map tells, without its slow swells."""
    a = np.asarray(im.convert("RGB"), float) / 127.5 - 1; z = np.maximum(a[..., 2], .2); gx, gy = -a[..., 0] / z, a[..., 1] / z; n, m = gx.shape; u, v = np.meshgrid(np.fft.fftfreq(m) * 2 * np.pi, np.fft.fftfreq(n) * 2 * np.pi); q = u * u + v * v; q[0, 0] = 1
    H = np.real(np.fft.ifft2((-1j * u * np.fft.fft2(gx) - 1j * v * np.fft.fft2(gy)) / q)); return H - gaussian_filter(H, wide, mode="wrap")


def make(path, material, name, out, sizes=((1024, ""), (384, "lite/")), wide=1 / 40):
    P, j, raw = pieces(path); m = next(i for i, q in enumerate(j["materials"]) if q.get("name") == material); c = Image.open(io.BytesIO(picture(j, raw, m, "baseColorTexture"))); nb = picture(j, raw, m, "normalTexture"); t = tone(c, c.width * wide); h = height(Image.open(io.BytesIO(nb)), 4096 * wide) if nb else t
    s = np.percentile(np.abs(h), 99) or 1; h = np.clip(h / s, -1, 1); g = lambda x: np.uint8(np.clip(128 + 127 * x, 0, 255)); A, B = Image.fromarray(g(t / STOPS)), Image.fromarray(g(h))
    for size, folder in sizes:
        os.makedirs(out + folder, exist_ok=True); im = Image.new("L", (size, size * 2)); im.paste(A.resize((size, size), Image.LANCZOS), (0, 0)); im.paste(B.resize((size, size), Image.LANCZOS), (0, size)); im.save(f"{out}{folder}{name}.webp", quality=82, method=6); print(f"{out}{folder}{name}.webp", os.path.getsize(f"{out}{folder}{name}.webp") // 1024, "KB")


if __name__ == "__main__": make(sys.argv[1], sys.argv[2], sys.argv[3], "static/assets3d/detail/")
