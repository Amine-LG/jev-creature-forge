"""Heads and bodies the scans do not hold, sculpted by code: a snake's head and front body, a crocodile's, a turtle's, an elephant's head.
No scan, no licence.   python beasts.py [serpent|snake|crocodile|turtle|shell|penguin|elephant|trunk|snout ...] OUT_DIR      (then: node tools/assets/lite.mjs head_serpent ...)
Written x to the side, f forward, z up, the neck coming in from behind along f."""
import sys
import numpy as np
import cut_parts
from cut_parts import *
from arthropods import along, finish
from sculpt import Field, cutout, sm, ss


def tilted(S, c, r, e1, e2):
    """A squashed ball with its own axes: e1 outward, e2 through its thickness, the third upward."""
    e1, e2 = np.array(e1, float) / np.linalg.norm(e1), np.array(e2, float) / np.linalg.norm(e2); e3 = np.cross(e1, e2); P = [S.ax - c[0], S.f - c[1], S.z - c[2]]; q = [sum(a * p for a, p in zip(e, P)) for e in (e1, e2, e3)]; k = np.sqrt(sum((v / w) ** 2 for v, w in zip(q, r))); g = np.sqrt(sum((v / w ** 2) ** 2 for v, w in zip(q, r))); return k * (k - 1) / np.maximum(g, 1e-6)


def plate(S, c, a, b, thick, e1, e2):
    """An oval plate of even thickness with a round edge: an ear, a rim. a runs along e1, b along the third axis, e2 is through it."""
    e1, e2 = np.array(e1, float) / np.linalg.norm(e1), np.array(e2, float) / np.linalg.norm(e2); e3 = np.cross(e1, e2); P = [S.ax - c[0], S.f - c[1], S.z - c[2]]; u, t, w = [sum(k * p for k, p in zip(e, P)) for e in (e1, e2, e3)]
    k = np.sqrt((u / a) ** 2 + (w / b) ** 2); g = np.maximum(np.sqrt((u / a ** 2) ** 2 + (w / b ** 2) ** 2), 1e-6); edge = k * (k - 1) / g + thick; return np.sqrt(np.maximum(edge, 0) ** 2 + t ** 2) + np.minimum(edge, 0) * .02 - thick


def reptile(name, upper, lower, neck, eye, er, gaze, line, nostril, joints, teeth=(), knobs=(), h=.0045, horny=False, height=.75):
    """A scaled head: skull and lower jaw swept forward as two rounded boxes, a slit between them, an eye under a brow."""
    eye, gaze = np.array(eye, float), np.array(gaze, float); gaze /= np.linalg.norm(gaze); end = max(r[0] for r in upper); wide = max(max(r[3] for r in upper), max(r[3] for r in neck)); S = Field((-wide - .03, neck[0][0] - .02, min(min(r[2] for r in lower), min(r[2] for r in neck)) - .02), (wide + .03, end + .03, max(max(r[1] for r in upper), max(r[1] for r in neck), eye[2] + er) + .03), h)
    d = sm(S.loft(upper, 2.5), S.loft(lower, 2.4), .0024); n0, n1, n2 = joints; d = sm(d, S.loft(neck, 2.1), .022)
    for c, r in knobs: d = sm(d, S.ball(c, r), min(np.min(r), .02))
    d = sm(d, S.ring(eye + gaze * er * .25, gaze, er * 1.06, er * .26), er * .4); d = cutout(d, S.rod(eye, eye + gaze * er * 3, er * .88, er * 1.05), er * .18); d = np.maximum(d, er * .975 - np.sqrt((S.ax - eye[0]) ** 2 + (S.f - eye[1]) ** 2 + (S.z - eye[2]) ** 2)); d = cutout(d, S.ball(nostril, [.0055, .0080, .0050]), .004)
    B = [("neck2", -1, (0, n0, 0), (0, n1, 0)), ("head", 0, (0, n1, 0), (0, n2, 0)), ("ear.L", 1, (eye[0], n1, .03), (eye[0] + .02, n1, .05)), ("ear.R", 1, (-eye[0], n1, .03), (-eye[0] - .02, n1, .05))]; L = np.array(line)
    def weigh(x, f, z): W = np.zeros((len(f), 4)); W[:, 1] = ss(n0 + (n1 - n0) * .55, n1 + (n1 - n0) * .15, f); W[:, 0] = 1 - W[:, 1]; return W
    def paint(x, f, z, n):
        hd = ss(n1 - .02, n1 + .03, f); zl = np.interp(f, L[:, 0], L[:, 1]); ed = np.linalg.norm(np.stack([x, f, z], 1) - eye, axis=1); lid = hd * (1 - ss(er * 1.12, er * 1.5, ed)); ring = hd * (1 - ss(er * 1.6, er * 2.4, ed)) * (1 - lid); lip = hd * (1 - lid - ring) * ss(L[0, 0], L[0, 0] + .03, f) * (1 - ss(.004, .009, np.abs(z - zl))); nose = hd * (1 - ss(.008, .014, np.sqrt((x - nostril[0]) ** 2 + (f - nostril[1]) ** 2 + (z - nostril[2]) ** 2))); rest = (hd - lid - ring - lip - nose).clip(0); low = rest * (1 - ss(-.004, .004, z - zl)); top = ss(.45, .85, n[:, 2]); snout = ss(eye[1] + er, eye[1] + er * 3, f); r = rest - low; up = ss(.2, .7, n[:, 2]); dn = ss(.2, .7, -n[:, 2])
        out = dict(lid=lid, eyering=ring, lip=lip, nose=nose, chin=low, bridge=r * snout * top, muzzle=r * snout * (1 - top), forehead=r * (1 - snout) * top, cheek=r * (1 - snout) * (1 - top), nape=(1 - hd) * up, throat=(1 - hd) * dn, ruff=(1 - hd) * (1 - up - dn).clip(0))
        if horny: k = ss(eye[1] + er * 1.6, eye[1] + er * 2.4, f) * hd; out = {q: v * (1 - k) for q, v in out.items()}; out["nose"] = out["nose"] + k
        return out
    finish(name, S, d, B, weigh, paint, dict(kind="head", donor=name.split("_")[1], height=height, eye=eye, eyeRadius=er, gaze=gaze, squint=.0, horn=(.022, n1 + .06, max(r[1] for r in upper) - .004)), teeth, soft=.5, ivory=True)


def serpent():
    up = [(.10, .046, -.010, .040), (.15, .053, -.012, .064), (.20, .055, -.013, .076), (.26, .051, -.012, .068), (.32, .043, -.010, .052), (.37, .032, -.008, .041), (.405, .018, -.007, .028), (.418, .006, -.004, .012)]; lo = [(.12, -.014, -.046, .044), (.18, -.016, -.050, .070), (.25, -.015, -.044, .063), (.32, -.012, -.034, .047), (.38, -.010, -.026, .034), (.408, -.008, -.018, .018)]
    reptile("head_serpent", up, lo, [(-.03, .048, -.044, .046), (.05, .047, -.045, .046), (.14, .046, -.044, .050)], (.0500, .300, .0255), .0125, (.86, .46, .20), [(.18, -.0145), (.25, -.0135), (.32, -.011), (.42, -.006)], (.014, .398, .012), (0, .12, .41), (), [((.044, .30, .041), (.013, .034, .008)), ((.040, .19, .012), (.036, .050, .036))])


def crocodile():
    up = [(.10, .062, -.020, .058), (.16, .070, -.022, .088), (.22, .070, -.022, .096), (.28, .060, -.020, .082), (.34, .046, -.018, .074), (.44, .037, -.016, .068), (.54, .033, -.015, .063), (.62, .034, -.014, .064), (.665, .038, -.013, .060), (.695, .028, -.011, .044), (.708, .010, -.006, .020)]; lo = [(.12, -.024, -.064, .062), (.20, -.026, -.066, .088), (.28, -.024, -.056, .074), (.36, -.021, -.048, .068), (.48, -.019, -.043, .061), (.60, -.017, -.040, .056), (.67, -.015, -.034, .049), (.692, -.013, -.024, .030)]; w = lambda rows, f: np.interp(f, [r[0] for r in rows], [r[3] for r in rows]); teeth = []
    for i in range(15): f = .335 + .0235 * i; teeth.append(((w(up, f) * .90, f, -.012), (w(up, f) * .97, f, -.034 - .012 * (i % 4 == 1)), .0058, [0, -.002, 0], 1, True))
    for i in range(14): f = .347 + .0235 * i; teeth.append(((w(lo, f) * .98, f, -.022), (w(lo, f) * 1.10, f, .004 + .010 * (i % 5 == 2)), .0054, [0, -.002, 0], 1, True))
    reptile("head_crocodile", up, lo, [(-.03, .066, -.062, .070), (.05, .066, -.064, .074), (.15, .066, -.062, .080)], (.0510, .285, .0670), .0140, (.88, .40, .25), [(.20, -.024), (.30, -.021), (.45, -.0175), (.60, -.0155), (.71, -.0095)], (.014, .672, .036), (0, .13, .69), teeth, [((.046, .285, .068), (.020, .030, .018)), ((.040, .22, .058), (.028, .05, .022)), ((.020, .672, .030), (.020, .022, .010))])


def turtle():
    up = [(.10, .052, -.010, .046), (.15, .060, -.012, .058), (.20, .061, -.012, .060), (.25, .053, -.012, .050), (.29, .038, -.016, .036), (.315, .020, -.026, .020), (.324, .000, -.030, .009)]; lo = [(.12, -.015, -.048, .044), (.18, -.016, -.048, .054), (.24, -.016, -.040, .043), (.285, -.020, -.034, .028), (.300, -.024, -.032, .014)]
    reptile("head_turtle", up, lo, [(-.03, .044, -.050, .046), (.05, .042, -.048, .044), (.13, .044, -.046, .046)], (.0490, .235, .0240), .0150, (.88, .44, .14), [(.17, -.0145), (.24, -.0140), (.29, -.018), (.33, -.028)], (.009, .306, .010), (0, .11, .31), (), [((.040, .20, .040), (.022, .050, .014))], horny=True)


def snake():
    """The front third of a snake: a deep, flat-bellied length of spine that carries the head."""
    S = Field((-.10, -.08, -.09), (.10, .70, .09), .0062); d = S.loft([(-.05, .050, -.044, .046), (.02, .062, -.054, .060), (.15, .066, -.056, .064), (.32, .062, -.053, .060), (.50, .052, -.047, .050), (.68, .047, -.044, .046)], 2.15); k = [0, .13, .26, .39, .52, .60, .68]
    B = [(n, i - 1, (0, k[i], 0), (0, k[i + 1], 0)) for i, n in enumerate(("pelvis", "spine1", "spine2", "chest", "neck1", "neck2"))] + [("scapula.L", 3, (.02, .45, 0), (.05, .45, 0)), ("scapula.R", 3, (-.02, .45, 0), (-.05, .45, 0))]
    def paint(x, f, z, n): up, dn = ss(.2, .7, n[:, 2]), ss(.45, .8, -n[:, 2]); return dict(saddle=up, belly=dn, flank=(1 - up - dn).clip(0))
    finish("trunk_serpent", S, d, B, lambda x, f, z: np.hstack([along(f, k, .05), np.zeros((len(f), 2))]), paint, dict(kind="trunk", donor="serpent", sockets=dict(fore=(.045, .45, -.02), hind=(.045, .06, -.02), tail=(0, .0, 0), head=(0, .66, 0))))


def turtle_body():
    """A low body under a domed shell of plates: the rim overhangs the legs, the belly plate is flat."""
    S = Field((-.36, -.44, .16), (.36, .62, .64), .0085); rows = [(-.37, .345, .315, .030), (-.33, .395, .290, .125), (-.22, .485, .262, .225), (-.06, .548, .250, .282), (.08, .545, .250, .284), (.20, .492, .262, .242), (.29, .420, .286, .165), (.335, .360, .312, .070)]; d = S.loft(rows, 2.1)
    d = sm(d, tilted(S, (0, -.02, .335), (.338, .030, .385), (1, 0, 0), (0, 0, 1)), .035); X, F = S.ax, S.f; near = np.full(np.broadcast(X, F, S.z).shape, 9.0)
    side = .105 + .020 * np.cos(F * 24); near = np.minimum(near, np.abs(X - side)); inner, outer = X < side, X >= side
    for q in (-.265, -.135, -.005, .125, .245): near = np.where(inner, np.minimum(near, np.abs(F - q)), near)
    for q in (-.200, -.070, .060, .190): near = np.where(outer, np.minimum(near, np.abs(F - q - (X - .1) * q * .9)), near)
    k = np.sqrt((X / .285) ** 2 + ((F + .02) / .325) ** 2); near = np.where(k > 1, 9, near); near = np.minimum(near, np.abs(k - 1) * .29); a = np.arctan2(X, F + .02) * 11 / np.pi; near = np.where(k > 1, np.minimum(near, np.abs(a - np.round(a)) * .09), near)
    up = ss(.330, .352, S.z + 0 * X); d = d + .0105 * np.exp(-(near / .0095) ** 2) * up; d = d - .0045 * ss(.018, .05, near) * up                                                              # grooves between plates that swell a little
    d = sm(d, S.loft([(.10, .420, .285, .085), (.28, .412, .292, .075), (.42, .425, .325, .055), (.56, .440, .345, .048)], 2.1), .016)
    for f, x in ((.20, .19), (-.22, .17)): d = sm(d, S.ball([x, f, .300], [.075, .085, .055]), .02)
    kn = [(-.34, .33), (-.18, .35), (-.02, .36), (.12, .36), (.26, .355), (.40, .375), (.52, .392)]; B = [(n, i - 1, (0, *kn[i]), (0, *kn[i + 1])) for i, n in enumerate(("pelvis", "spine1", "spine2", "chest", "neck1", "neck2"))] + [("scapula.L", 3, (.05, .20, .33), (.18, .20, .31)), ("scapula.R", 3, (-.05, .20, .33), (-.18, .20, .31))]
    def paint(x, f, z, n): nk = ss(.30, .36, f) * (1 - ss(.16, .22, x)); shell = (1 - nk) * ss(.322, .336, z); dn = (1 - nk - shell).clip(0); up = ss(-.2, .5, n[:, 2]); return dict(saddle=shell, belly=dn, nape=nk * up, throat=nk * (1 - up))
    finish("trunk_turtle", S, d, B, lambda x, f, z: np.hstack([along(f, [-.34, -.18, -.02, .12, .30, .40, .52], .04), np.zeros((len(f), 2))]), paint, dict(kind="trunk", donor="turtle", sockets=dict(fore=(.205, .215, .300), hind=(.180, -.225, .300), tail=(0, -.33, .325), head=(0, .52, .39))))


def penguin():
    """A spindle of a body, written lying down and stood up by the plan: the back is up, the belly down, the tail end first."""
    S = Field((-.24, -.44, -.24), (.24, .62, .18), .0085); d = S.loft([(-.40, .035, .000, .020), (-.36, .062, -.050, .070), (-.27, .098, -.130, .138), (-.13, .118, -.182, .178), (.02, .120, -.188, .184), (.16, .108, -.158, .166), (.27, .094, -.118, .134), (.36, .086, -.094, .106), (.46, .082, -.084, .094), (.58, .080, -.080, .090)], 2.15); k = [-.36, -.20, -.02, .14, .28, .40, .52]
    B = [(n, i - 1, (0, k[i], -.02), (0, k[i + 1], -.02 if i < 3 else -.01)) for i, n in enumerate(("pelvis", "spine1", "spine2", "chest", "neck1", "neck2"))] + [("scapula.L", 3, (.05, .22, .02), (.13, .22, .0)), ("scapula.R", 3, (-.05, .22, .02), (-.13, .22, .0))]
    def paint(x, f, z, n): side = np.arctan2(x, z + .02); back = 1 - ss(1.35, 1.75, side); nk = ss(.27, .34, f); dn = 1 - back; return dict(saddle=back * (1 - nk), nape=back * nk, throat=dn * nk, belly=dn * (1 - nk))
    finish("trunk_penguin", S, d, B, lambda x, f, z: np.hstack([along(f, k, .05), np.zeros((len(f), 2))]), paint, dict(kind="trunk", donor="penguin", sockets=dict(fore=(.142, .235, .012), hind=(.080, -.300, -.050), tail=(0, -.37, .025), head=(0, .52, 0))))


def elephant(bare=False):
    """bare: the same skull when its trunk has been taken away, closed by a broad blunt muzzle with nostrils and a mouth of its own."""
    S = Field((-.51, -.08, -.80), (.51, .66, .34), .0105); eye, er, gaze = np.array([.1180, .300, .035]), .0150, np.array([.90, .42, .02]); gaze /= np.linalg.norm(gaze)
    d = S.loft([(-.03, .155, -.150, .135), (.05, .165, -.150, .140), (.13, .215, -.145, .150), (.21, .235, -.125, .150), (.28, .200, -.105, .130), (.34, .120, -.110, .098), (.385, .030, -.110, .070)], 2.2)
    for c, r in (((.055, .19, .200), (.062, .080, .048)), ((.092, .215, -.050), (.062, .095, .080)), ((.070, .335, -.075), (.036, .050, .055))): d = sm(d, S.ball(c, r), .04)
    path = [(.325, -.010, .088), (.385, -.090, .080), (.425, -.200, .068), (.440, -.330, .056), (.438, -.460, .047), (.440, -.580, .040), (.465, -.670, .034), (.520, -.722, .030), (.580, -.730, .026)] if not bare else [(.300, -.010, .092), (.360, -.070, .088), (.405, -.105, .078), (.432, -.118, .070)]
    for (f0, z0, r0), (f1, z1, r1) in zip(path, path[1:]):
        for t0, t1 in ((0, .5), (.5, 1)): a = (0, f0 + (f1 - f0) * t0, z0 + (z1 - z0) * t0); b = (0, f0 + (f1 - f0) * t1, z0 + (z1 - z0) * t1); d = sm(d, S.rod(a, b, r0 + (r1 - r0) * t0, r0 + (r1 - r0) * t1), .012)
    s = np.clip(-(S.z + .05) / .62, 0, 1) * (not bare); d = d + .0030 * np.sin(S.z * 155 + S.f * 70) * ss(.03, .12, s) * ss(.30, .36, S.f) * (1 - ss(.94, 1, s))                                  # the folds across the trunk
    d = cutout(d, S.rod((.012, .575, -.733), (.012, .620, -.736), .009, .010), .006) if not bare else cutout(d, S.rod((.030, .470, -.082), (.040, .520, -.066), .012, .016), .010); d = sm(d, S.rod((0, .16, -.115), (0, .315, -.185) if not bare else (0, .395, -.168), .062, .026 if not bare else .046), .035)                          # two holes at the tip, the jaw
    if bare: zl = np.interp(S.f, [.24, .33, .50], [-.176, -.158, -.150]); d = d - .004 * np.exp(-((np.abs(S.z - zl) - .008) / .008) ** 2) * ss(.26, .31, S.f); d = cutout(d, np.maximum(np.maximum(np.abs(S.z - zl) - .0045, .27 - S.f), -(d + .022)), .005)          # the line of the mouth
    e1, e2 = (np.cos(.36), -np.sin(.36), -.06), (np.sin(.36), np.cos(.36), 0); ear = plate(S, (.290, .165, .000), .185, .235, .0165, e1, e2); d = sm(d, ear, .018)
    d = sm(d, tilted(S, (.135, .150, .060), (.060, .030, .110), e1, e2), .03); d = sm(d, S.ring(eye + gaze * er * .2, gaze, er * 1.1, .0060), .009); d = np.maximum(d, er * .975 - np.sqrt((S.ax - eye[0]) ** 2 + (S.f - eye[1]) ** 2 + (S.z - eye[2]) ** 2))
    knots = [(.36, -.05), (.425, -.20), (.440, -.35), (.439, -.50), (.460, -.65), (.590, -.730)]; B = [("neck2", -1, (0, 0, 0), (0, .10, .02)), ("head", 0, (0, .10, .02), (0, .36, -.02)), ("ear.L", 1, (.140, .150, .03), (.42, -.04, -.02)), ("ear.R", 1, (-.140, .150, .03), (-.42, -.04, -.02))] + [(f"nose{i + 1}", 1 if not i else 3 + i, (0, *a), (0, *b)) for i, (a, b) in enumerate(zip(knots, knots[1:]))]; K = np.array(knots); cum = np.r_[0, np.cumsum(np.linalg.norm(np.diff(K, axis=0), axis=1))]
    def reach(x, f, z):
        best, at = np.full(len(f), 9.0), np.zeros(len(f))
        for i, (a, b) in enumerate(zip(K, K[1:])): u = b - a; t = np.clip(((f - a[0]) * u[0] + (z - a[1]) * u[1]) / (u @ u), 0, 1); q = np.sqrt(x ** 2 + (f - a[0] - u[0] * t) ** 2 + (z - a[1] - u[1] * t) ** 2); m = q < best; best = np.where(m, q, best); at = np.where(m, cum[i] + t * np.linalg.norm(u), at)
        return best, at
    def weigh(x, f, z):
        W = np.zeros((len(f), 9)); W[:, 1] = ss(.03, .13, f); W[:, 0] = 1 - W[:, 1]; best, at = reach(x, f, z); on = ss(.02, .10, at) * (1 - ss(.085, .110, best)) * ss(.31, .36, f) * (not bare); T = along(at, list(cum), .035); fl = ss(.165, .225, x) * (1 - on); W[:, :2] *= (1 - on - fl).clip(0)[:, None]; W[:, 2] = fl; W[:, 4:] = T * on[:, None]; return W                                      # finish() mirrors the ear below
    def paint(x, f, z, n):
        hd = ss(.05, .13, f); best, at = reach(x, f, z); on = ss(.02, .08, at) * (1 - ss(.085, .11, best)) * ss(.31, .36, f) * (not bare); snout = bare * ss(.36, .42, f); fl = ss(.165, .20, x) * (1 - on); ed = np.linalg.norm(np.stack([x, f, z], 1) - eye, axis=1); lid = (1 - ss(er * 1.2, er * 1.8, ed)); ring = (1 - ss(er * 1.8, er * 2.8, ed)) * (1 - lid); rest = (hd - on - fl - lid - ring).clip(0); up = ss(.3, .8, n[:, 2]); low = rest * ss(.09, .14, -z) * (1 - up); neck = (1 - hd) * (1 - fl); front = ss(.0, .4, n[:, 1])
        lip = bare * hd * ss(.28, .32, f) * (1 - ss(.012, .020, np.abs(z - np.interp(f, [.24, .33, .50], [-.176, -.158, -.150])))); nostril = bare * (1 - ss(.018, .028, np.sqrt((x - .032) ** 2 + (f - .485) ** 2 + (z + .078) ** 2))); rest = rest * (1 - lip) * (1 - nostril) * (1 - snout); low = low * (1 - lip) * (1 - snout); on = on + snout * (1 - lip) * (1 - nostril)
        return dict(lip=lip, nose=nostril, ear_in=fl * front, ear_out=fl * (1 - front), lid=lid, eyering=ring, bridge=on * .5, muzzle=on * .5, forehead=(rest - low) * ss(.06, .12, z), cheek=(rest - low) * (1 - ss(.06, .12, z)), chin=low, nape=neck * up, throat=neck * (1 - up) * ss(0, .1, -z), ruff=neck * (1 - up) * (1 - ss(0, .1, -z)))
    tusk = [((.066, .335, -.105), (.090, .560, -.175), .0200, [0, .020, .075], 1, True)]
    finish("head_elephant_bare" if bare else "head_elephant", S, d, B, weigh, paint, dict(kind="head", donor="elephant", height=.75, eye=eye, eyeRadius=er, gaze=gaze, squint=.0, horn=(.05, .20, .235)), tusk, soft=.6, ivory=True)


def nose(name, path, joints, folds, tip, slit=None):
    """A nose that any head can grow: the root is wide and open to the face it joins, the rest tapers along the curve (f, z, radius)."""
    P = np.array(path); r = P[:, 2].max(); S = Field((-r - .03, P[0, 0] - r - .02, P[:, 1].min() - .06), (r + .03, P[:, 0].max() + .07, P[:, 1].max() + r + .03), .0062); d = None
    fine = np.linspace(0, len(P) - 1, (len(P) - 1) * 3 + 1); Q = np.stack([np.interp(fine, np.arange(len(P)), P[:, i]) for i in range(3)], 1); Q[1:-1, :2] = (Q[:-2, :2] + 2 * Q[1:-1, :2] + Q[2:, :2]) / 4
    for a, b in zip(Q, Q[1:]): q = S.rod((0, a[0], a[1]), (0, b[0], b[1]), a[2], b[2]); d = q if d is None else sm(d, q, .010)
    K = np.array(joints, float); cum = np.r_[0, np.cumsum(np.linalg.norm(np.diff(K, axis=0), axis=1))]
    def reach(f, z):
        best, at = np.full(np.shape(f), 9.0), np.zeros(np.shape(f))
        for i, (a, b) in enumerate(zip(K, K[1:])): u = b - a; t = np.clip(((f - a[0]) * u[0] + (z - a[1]) * u[1]) / (u @ u), 0, 1); q = (f - a[0] - u[0] * t) ** 2 + (z - a[1] - u[1] * t) ** 2; m = q < best; best = np.where(m, q, best); at = np.where(m, cum[i] + t * np.linalg.norm(u), at)
        return at
    s = reach(S.f + 0 * S.ax + 0 * S.z, S.z + 0 * S.ax + 0 * S.f) / cum[-1]
    if folds: d = d + .0030 * np.sin(s * folds) * ss(.10, .20, s) * (1 - ss(.92, 1, s))
    end, back = Q[-1], Q[-3]; u = np.array([end[0] - back[0], end[1] - back[1]]); u /= np.linalg.norm(u); e = end[:2] + u * end[2]; d = cutout(d, S.rod((tip, e[0] - u[0] * .035, e[1] - u[1] * .035 + .004), (tip, e[0] + u[0] * .02, e[1] + u[1] * .02 + .004), tip * .72, tip * .85), .004)
    if slit: d = cutout(d, S.ball((0, end[0] + .01, end[1] - end[2] * .45), (end[2] * .9, .075, .0035)), .004)
    B = [(f"nose{i + 1}", i - 1, (0, *a), (0, *b)) for i, (a, b) in enumerate(zip(K, K[1:]))]
    def paint(x, f, z, n): q = reach(f, z) / cum[-1]; t = ss(.93, .99, q); up = ss(-.2, .5, n[:, 2] + n[:, 1] * .6); return dict(nose=t, bridge=(1 - t) * up, muzzle=(1 - t) * (1 - up))
    finish(name, S, d, B, lambda x, f, z: along(reach(f, z), list(cum), .035), paint, dict(kind="nose", donor=name.split("_")[1], height=.75), soft=.5)


def trunk_nose(): nose("arm_trunk", [(-.07, .015, .100), (.0, .0, .096), (.05, -.06, .084), (.088, -.17, .069), (.103, -.30, .057), (.102, -.43, .048), (.104, -.55, .041), (.128, -.64, .035), (.180, -.69, .031), (.240, -.700, .027)], [(0, 0), (.075, -.15), (.103, -.30), (.102, -.45), (.115, -.61), (.262, -.700)], 175, .012)
def snout(): nose("arm_snout", [(-.07, .015, .100), (.0, .0, .094), (.08, -.015, .074), (.18, -.045, .056), (.28, -.080, .045), (.37, -.118, .037), (.42, -.142, .031)], [(0, 0), (.20, -.05), (.44, -.150)], 0, .0095, True)


def dome():
    """The shell alone, for any back: a dome of plates on a rim, hollow side closed. Its rim lies at z = 0."""
    S = Field((-.37, -.42, -.10), (.37, .42, .27), .0085); X, F = S.ax, S.f; d = S.loft([(-.37, .015, -.020, .030), (-.33, .068, -.040, .125), (-.22, .160, -.055, .225), (-.06, .222, -.060, .282), (.08, .220, -.060, .284), (.20, .166, -.055, .242), (.29, .096, -.040, .165), (.335, .034, -.020, .070)], 2.1); d = sm(d, tilted(S, (0, -.01, .0), (.338, .030, .385), (1, 0, 0), (0, 0, 1)), .035); near = np.full(np.broadcast(X, F, S.z).shape, 9.0)
    side = .105 + .020 * np.cos(F * 24); near = np.minimum(near, np.abs(X - side)); inner, outer = X < side, X >= side
    for q in (-.265, -.135, -.005, .125, .245): near = np.where(inner, np.minimum(near, np.abs(F - q)), near)
    for q in (-.200, -.070, .060, .190): near = np.where(outer, np.minimum(near, np.abs(F - q - (X - .1) * q * .9)), near)
    k = np.sqrt((X / .285) ** 2 + ((F + .01) / .325) ** 2); near = np.where(k > 1, 9, near); near = np.minimum(near, np.abs(k - 1) * .29); a = np.arctan2(X, F + .01) * 11 / np.pi; near = np.where(k > 1, np.minimum(near, np.abs(a - np.round(a)) * .09), near); up = ss(-.004, .018, S.z + 0 * X); d = d + .0110 * np.exp(-(near / .0095) ** 2) * up - .0050 * ss(.018, .05, near) * up
    finish("trunk_shell", S, d, [("shell", -1, (0, -.3, 0), (0, .3, 0))], lambda x, f, z: np.ones((len(f), 1)), lambda x, f, z, n: dict(saddle=np.ones(len(f))), dict(kind="shell", donor="turtle", height=.75), soft=.5)


def great_ear():
    """One elephant's ear on its stalk: wide at the top, a lobe hanging to a point, thin, with a soft wave and raised veins behind."""
    S = Field((-.12, -.14, -.34), (.44, .10, .25), .0060); X, Z = S.x, S.z; wave = .020 * np.sin(X * 17 + Z * 9) * ss(.10, .34, X) - .16 * X ** 2 - .10 * np.clip(-Z, 0, 1) ** 1.5; T = S.f - wave
    oval = lambda cx, cz, a, b: (lambda k, g: k * (k - 1) / np.maximum(g, 1e-6))(np.sqrt(((X - cx) / a) ** 2 + ((Z - cz) / b) ** 2), np.sqrt(((X - cx) / a ** 2) ** 2 + ((Z - cz) / b ** 2) ** 2)); e = sm(oval(.205, .045, .190, .165), oval(.145, -.120, .125, .165), .06) + .011; d = np.sqrt(np.maximum(e, 0) ** 2 + T ** 2) + np.minimum(e, 0) * .02 - (.0115 + .008 * (1 - ss(.0, .16, X)))
    d = sm(d, tilted(S, (.0, -.005, .0), (.090, .036, .095), (1, 0, 0), (0, 1, 0)), .03)
    for a in (-1.25, -.75, -.25, .25, .70): r = np.abs(-np.sin(a) * X + np.cos(a) * (Z + .02)); d = d - .0030 * np.exp(-(r / .008) ** 2) * ss(.04, .10, X) * (T < 0)
    finish("arm_ear", S, d, [("ear", -1, (0, 0, 0), (.30, -.02, 0))], lambda x, f, z: np.ones((len(f), 1)), lambda x, f, z, n: dict(ear_in=ss(.0, .4, n[:, 1]), ear_out=1 - ss(.0, .4, n[:, 1])), dict(kind="ear", donor="elephant", height=.75), soft=.5)


if __name__ == "__main__":
    KIND = dict(serpent=serpent, crocodile=crocodile, turtle=turtle, snake=snake, elephant=elephant, bare=lambda: elephant(True), shell=turtle_body, penguin=penguin, trunk=trunk_nose, snout=snout, dome=dome, ear=great_ear); want = [a for a in sys.argv[1:] if a in KIND] or list(KIND); cut_parts.OUT = sys.argv[-1].rstrip("/") + "/"
    for k in want: KIND[k]()
