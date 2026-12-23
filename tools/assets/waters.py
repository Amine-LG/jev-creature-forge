"""Heads and bodies of animals that live in water: bony fish, sharks, rays, whales, crabs, squid, jellyfish. Sculpted by rule from
cross-sections; no scan, no licence.   python waters.py [head_fish|trunk_shark|...] OUT_DIR      (then: node tools/assets/lite.mjs head_fish ...)
Written x to the side, f forward, z up. A head's neck bone runs from f 0 to .06; its rows there repeat the rows of the body it was made for,
so that a fish has no neck: the back runs straight into the skull."""
import sys
import numpy as np
import cut_parts
from cut_parts import *
from arthropods import along, finish, limb
from beasts import plate, tilted
from sculpt import Field, cutout, sm, ss

line = lambda pts, f: np.interp(f, [p[0] for p in pts], [p[1] for p in pts])


def section(rows, f):
    """Top, bottom and half width of the body at f, the same smooth curve the loft uses."""
    from scipy.interpolate import PchipInterpolator as P; R = np.array(rows, float); return [float(P(R[:, 0], R[:, k])(np.clip(f, R[0, 0], R[-1, 0]))) for k in (1, 2, 3)]


def field(rows, h, room):
    """A grid around the rows; room: (half width, forward, top, bottom) that must fit as well."""
    R = np.array(rows, float); w, fw, up, low = room; w = max(R[:, 3].max(), w) + .025; return Field((-w, R[0, 0] - .02, min(R[:, 2].min(), low) - .025), (w, max(R[-1, 0], fw) + .03, max(R[:, 1].max(), up) + .025), h)


def head(name, rows, eye, er, gaze, n=2.0, mouth=None, under=None, gill=None, slits=(), nostril=None, hole=(.0050, .0075, .0045), add=None, last=None, teeth=(), joints=(0, .06, None), h=.0052, rim=.16, sink=.55, lips=.0028, at=None, ears=None, room=(0, -9, -9, 9), **meta):
    """rows: (f, top, bottom, half width). mouth: line of the closed mouth seen from the side, corner first, with half its opening and the
    depth of the cut. ears: a cupped plate at a point, a and b its half length and half width, e1 where it points, e2 where it opens. under: a mouth on the underside, a crescent. gill: the edge of a gill cover. slits: open gill slits."""
    S = field(rows, h, room); d0 = d = S.loft(rows, n); tip = rows[-1][0]; n0, n1, n2 = joints; n2 = n2 or tip
    if gill:
        zc = gill.get("z", 0); e = S.f - (gill["f"] + gill.get("bow", 2.2) * (S.z - zc) ** 2); tall = 1 - ss(gill["tall"] * .8, gill["tall"], np.abs(S.z - zc))
        d = d - gill.get("step", .010) * ss(-.0055, .0045, e) * np.exp(-np.maximum(e, 0) / .055) * tall + .006 * np.exp(-((e + .006) / .005) ** 2) * tall
        e2 = S.f - (gill["f"] + .055 + 1.2 * (S.z - zc) ** 2); d = d + .0022 * np.exp(-(e2 / .004) ** 2) * tall                                   # the cheek plate in front of the cover
    if add: d = add(S, d)
    for f in slits: zc, tall, lean = -.012, .046, .22; e = S.f - f - lean * (S.z - zc); d = cutout(d, np.maximum(np.maximum(np.abs(e) - .0048, np.abs(S.z - zc) - tall * (1 - .3 * (f - slits[0]) / .08)), -(d0 + .013)), .0025)
    if mouth:
        zl, gp = line(mouth["line"], S.f), line(mouth["gap"], S.f); away = np.abs(S.z - zl) - gp; front = ss(mouth["line"][0][0] - .004, mouth["line"][0][0] + .010, S.f)
        d = d - lips * np.exp(-((away - .005) / .0055) ** 2) * front; d = cutout(d, np.maximum(away, -(d0 + mouth.get("depth", .018))), .0032)
    if under:
        fm = under["f"] - under["curve"] * S.ax ** 2; e = np.abs(S.f - fm) - under["gap"] * (1 - .6 * (S.ax / under["half"]) ** 2).clip(0); d = d - .002 * np.exp(-((e - .005) / .005) ** 2) * (S.z < under["z"]); d = cutout(d, np.maximum(np.maximum(e, S.ax - under["half"]), np.maximum(S.z - under["z"], -(d0 + .022))), .004)
    if last: d = last(S, d)
    if ears: ec, e1, e2 = [np.array(ears[k], float) for k in ("at", "e1", "e2")]; e1, e2 = e1 / np.linalg.norm(e1), e2 - e1 * (e2 @ e1) / (e1 @ e1); e2 /= np.linalg.norm(e2); d = sm(d, plate(S, ec, ears["a"], ears["b"], ears.get("thick", .0075), e1, e2), .010); d = cutout(d, tilted(S, ec + e1 * ears["a"] * .18 + e2 * ears.get("thick", .0075) * 1.35, (ears["a"] * .66, ears.get("thick", .0075) * 1.15, ears["b"] * .62), e1, e2), .005)
    if nostril is not None: d = cutout(d, S.ball(nostril, list(hole)), .003)
    B = [("neck2", -1, (0, n0, 0), (0, n1, 0)), ("head", 0, (0, n1, 0), (0, n2, 0))]; more = dict(horn=(.022, (n1 + n2) * .42, section(rows, (n1 + n2) * .42)[0] - .006))
    if eye:
        f, z = eye; t, b, w = section(rows, f); q = min(.98, abs(z - (t + b) / 2) / max((t - b) / 2, 1e-3)); x = w * (1 - q ** n) ** (1 / n) if at is None else at; gaze = np.array(gaze, float); gaze /= np.linalg.norm(gaze); c = np.array([x, f, z]) - gaze * er * sink
        d = sm(d, S.ring(c + gaze * er * .30, gaze, er * .98, er * rim), er * .35); d = cutout(d, S.rod(c, c + gaze * er * 3, er * .92, er * 1.10), er * .15); d = np.maximum(d, er * .975 - np.sqrt((S.ax - c[0]) ** 2 + (S.f - c[1]) ** 2 + (S.z - c[2]) ** 2)); eye = c; more.update(eye=c, eyeRadius=er, gaze=gaze, squint=.0)
    ex, ef = (eye[0], eye[1]) if eye is not None else (.03, (n1 + n2) / 2); B += [("ear.L", 1, (ex, ef - .05, .03), (ex + .02, ef - .06, .05)), ("ear.R", 1, (-ex, ef - .05, .03), (-ex - .02, ef - .06, .05))]
    if ears: root = ec - e1 * ears["a"] * .75; B[-2:] = [("ear.L", 1, root, ec + e1 * ears["a"]), ("ear.R", 1, root * [-1, 1, 1], (ec + e1 * ears["a"]) * [-1, 1, 1])]
    def flap(x, f, z):
        if not ears: return np.zeros(len(f))
        q = np.stack([x, f, z], 1) - ec; return ss(-ears["a"] * .62, -ears["a"] * .30, q @ e1) * (1 - ss(1.12, 1.35, np.sqrt((q @ e1 / ears["a"]) ** 2 + (q @ np.cross(e1, e2) / ears["b"]) ** 2 + (q @ e2 / .030) ** 2)))
    def weigh(x, f, z): W = np.zeros((len(f), 4)); W[:, 1] = ss(n0 + (n1 - n0) * .4, n1 + .02, f); W[:, 0] = 1 - W[:, 1]; fl = flap(x, f, z); W[:, :2] *= (1 - fl)[:, None]; W[:, 2] = fl; return W
    def paint(x, f, z, nr):
        fl = flap(x, f, z)
        if ears: r = skin(x, f, z, nr); front = ss(-.1, .4, nr @ e2 * 1.0); return {**{k: v * (1 - fl) for k, v in r.items()}, "ear_in": fl * front, "ear_out": fl * (1 - front)}
        return skin(x, f, z, nr)
    def skin(x, f, z, nr):
        hd = ss(n1 - .015, n1 + .015, f); ring = np.zeros(len(f)); lip = np.zeros(len(f)); low = ss(.15, .6, -nr[:, 2])
        if eye is not None: ed = np.linalg.norm(np.stack([x, f, z], 1) - eye, axis=1); ring = hd * (1 - ss(er * 1.22, er * 1.6, ed))
        if mouth: f0 = mouth["line"][0][0]; zl = line(mouth["line"], f); q = np.abs(z - zl) - line(mouth["gap"], f); lip = hd * (1 - ring) * ss(f0 - .006, f0 + .012, f) * (1 - ss(.006, .012, q)); k = ss(f0 - .06, f0, f); low = ss(-.003, .003, zl - z) * k + low * (1 - k)
        if under: q = np.abs(f - under["f"] + under["curve"] * x ** 2); lip = hd * (z < under["z"]) * (x < under["half"] * 1.05) * (1 - ss(.007, .013, q))
        rest = (hd - ring - lip).clip(0); ch = rest * low; r = rest - ch; top = ss(.40, .85, nr[:, 2]); sn = ss((n1 + n2) * .55, (n1 + n2) * .72, f); up, dn = ss(.2, .7, nr[:, 2]), ss(.2, .7, -nr[:, 2])
        return dict(eyering=ring, lip=lip, chin=ch, bridge=r * sn * top, muzzle=r * sn * (1 - top), forehead=r * (1 - sn) * top, cheek=r * (1 - sn) * (1 - top), nape=(1 - hd) * up, throat=(1 - hd) * dn, ruff=(1 - hd) * (1 - up - dn).clip(0))
    finish(name, S, d, B, weigh, paint, {"kind": "head", "donor": name.split("_")[1], "height": .75, **more, **meta}, teeth, soft=.5, ivory=True)


def trunk(name, rows, knots, fore, hind, n=2.0, z=0, add=None, h=.0085, blades=None, wings=None, room=(0, -9, -9, 9), soft=.05, meta={}):
    """A body: rows as for a head. knots: the seven ends of the six spine bones. z lifts an animal that stands on legs."""
    S = field(rows, h, room); d = S.loft(rows, n); d = add(S, d) if add else d; mid = lambda f: sum(section(rows, f)[:2]) / 2 * float(1 - ss(knots[3], knots[4], f)); J = [(0, f, mid(f)) for f in knots]
    B = [(q, i - 1, J[i], J[i + 1]) for i, q in enumerate(("pelvis", "spine1", "spine2", "chest", "neck1", "neck2"))]; w0, w1 = blades or ((fore[0] * .3, fore[1], fore[2]), fore)
    B += [("scapula.L", 3, w0, w1), ("scapula.R", 3, (-w0[0], *w0[1:]), (-w1[0], *w1[1:]))]
    def weigh(x, f, z):
        W = np.hstack([along(f, knots, soft), np.zeros((len(f), 2))])
        if wings: k = ss(wings[0], wings[1], x); W *= (1 - k)[:, None]; W[:, 6] = k
        return W
    def paint(x, f, z, nr): up, dn = ss(.15, .65, nr[:, 2]), ss(.30, .75, -nr[:, 2]); nk = ss(knots[4], knots[5], f); return dict(saddle=up * (1 - nk), nape=up * nk, belly=dn * (1 - nk), throat=dn * nk, flank=(1 - up - dn).clip(0))
    up = lambda p: (p[0], p[1], p[2] + z)
    if z: S.lo = S.lo + np.array([0, 0, z]); S.z = S.z + z
    finish(name, S, d, [(a, b, up(p), up(q)) for a, b, p, q in B], lambda x, f, zz: weigh(x, f, zz - z), lambda x, f, zz, nr: paint(x, f, zz - z, nr), {"kind": "trunk", "donor": name.split("_")[1], "sockets": dict(fore=up(fore), hind=up(hind), tail=up(J[0]), head=up((0, knots[5], 0))), **meta}, soft=.5)


T, H = {}, {}
# --- bony fish
T["fish"] = lambda: trunk("trunk_fish", [(-.36, .030, -.026, .013), (-.30, .046, -.042, .021), (-.18, .092, -.088, .042), (-.05, .134, -.132, .062), (.08, .156, -.158, .076), (.18, .154, -.158, .081), (.26, .140, -.142, .080), (.32, .127, -.129, .0755), (.36, .108, -.110, .062), (.39, .080, -.082, .045)], [-.32, -.18, -.04, .10, .22, .26, .32], (.074, .235, -.065), (.040, .06, -.135))
H["fish"] = lambda: head("head_fish", [(-.04, .124, -.126, .068), (0, .140, -.142, .080), (.06, .127, -.129, .0755), (.12, .115, -.117, .073), (.18, .097, -.097, .066), (.24, .072, -.072, .054), (.29, .044, -.050, .040), (.32, .024, -.036, .028), (.338, .008, -.026, .016), (.344, -.004, -.018, .006)], (.232, .026), .0200, (.97, .20, .06), mouth=dict(line=[(.272, -.034), (.31, -.018), (.35, -.008)], gap=[(.268, -.004), (.285, .0022), (.35, .0055)]), gill=dict(f=.088, z=-.012, tall=.115), nostril=(.026, .298, .026))
T["goldfish"] = lambda: trunk("trunk_goldfish", [(-.24, .040, -.036, .018), (-.19, .062, -.058, .032), (-.10, .122, -.128, .072), (.01, .172, -.188, .108), (.11, .184, -.198, .116), (.19, .170, -.176, .104), (.26, .142, -.144, .082), (.32, .127, -.129, .0755), (.36, .108, -.110, .062), (.39, .080, -.082, .045)], [-.21, -.11, -.01, .10, .20, .26, .32], (.090, .22, -.075), (.050, .02, -.16), meta=dict(donor="fish"))
T["eel"] = lambda: trunk("trunk_eel", [(-.52, .046, -.040, .028), (-.34, .054, -.050, .036), (-.06, .050, -.049, .036), (.16, .061, -.060, .045), (.26, .058, -.057, .044), (.32, .056, -.054, .043), (.38, .048, -.046, .036)], [-.48, -.27, -.06, .10, .22, .26, .32], (.043, .22, -.016), (.036, -.10, -.03))
H["eel"] = lambda: head("head_eel", [(-.04, .050, -.049, .038), (0, .058, -.057, .044), (.06, .056, -.054, .043), (.12, .056, -.050, .046), (.17, .049, -.040, .041), (.22, .032, -.030, .029), (.262, .017, -.022, .020), (.280, .008, -.016, .012), (.286, .000, -.010, .005)], (.205, .022), .0092, (.93, .30, .22), n=2.2, h=.0042, mouth=dict(line=[(.150, -.020), (.20, -.012), (.29, -.004)], gap=[(.145, -.004), (.165, .0025), (.24, .0055), (.29, .0075)], depth=.016), nostril=(.010, .272, .008), hole=(.0035, .0045, .0035), add=lambda S, d: cutout(d, S.ball((.046, .075, -.008), (.012, .009, .012)), .004),
    teeth=[((.021 - .0035 * i, .222 + .013 * i, .001), (.023 - .0035 * i, .224 + .013 * i, -.011), .0028, [0, -.001, 0], 1, True) for i in range(5)] + [((.021 - .0035 * i, .218 + .013 * i, -.014), (.023 - .0035 * i, .220 + .013 * i, -.003), .0026, [0, -.001, 0], 1, True) for i in range(5)])
T["puffer"] = lambda: trunk("trunk_puffer", [(-.25, .026, -.022, .018), (-.21, .052, -.046, .044), (-.15, .108, -.110, .102), (-.06, .141, -.158, .143), (.04, .194, -.226, .196), (.12, .186, -.216, .192), (.17, .172, -.190, .180), (.23, .148, -.152, .156), (.27, .116, -.116, .122)], [-.23, -.14, -.05, .04, .12, .17, .23], (.182, .11, -.01), (.09, -.08, -.14))
H["puffer"] = lambda: head("head_puffer", [(-.04, .153, -.175, .159), (0, .172, -.190, .180), (.06, .148, -.152, .156), (.11, .124, -.120, .132), (.16, .092, -.086, .100), (.20, .060, -.060, .066), (.228, .036, -.040, .042), (.243, .018, -.026, .026), (.249, .004, -.014, .010)], (.118, .062), .0285, (.86, .36, .32), mouth=dict(line=[(.222, -.006), (.255, -.005)], gap=[(.216, -.003), (.232, .0030), (.255, .0050)]), lips=.007, nostril=(.026, .205, .040), sink=.42)
T["angler"] = lambda: trunk("trunk_angler", [(-.25, .036, -.030, .018), (-.19, .062, -.056, .040), (-.10, .116, -.114, .086), (.0, .160, -.168, .130), (.08, .176, -.190, .152), (.14, .176, -.194, .158), (.20, .168, -.190, .154), (.24, .140, -.160, .130)], [-.23, -.14, -.05, .03, .09, .14, .20], (.145, .06, -.05), (.07, -.02, -.16))
H["angler"] = lambda: head("head_angler", [(-.04, .148, -.163, .132), (0, .176, -.194, .158), (.06, .168, -.190, .154), (.12, .146, -.186, .144), (.18, .108, -.176, .124), (.22, .070, -.162, .102), (.245, .038, -.146, .078), (.262, .006, -.128, .048), (.268, -.030, -.108, .020)], (.140, .098), .0145, (.80, .40, .42), n=2.2, mouth=dict(line=[(.075, -.090), (.14, -.066), (.20, -.046), (.28, -.024)], gap=[(.070, -.008), (.090, .008), (.15, .032), (.21, .050), (.28, .058)], depth=.075), lips=.006,
    teeth=[((x, f, z + g - .004), (x * .96, f + .006, z + g - L), .0056, [0, -.008, 0], 1, True) for x, f, z, g, L in ((.010, .246, -.034, .056, .050), (.034, .240, -.036, .054, .060), (.060, .226, -.040, .052, .042), (.081, .204, -.046, .046, .054), (.099, .176, -.054, .040, .036))] + [((x, f, z - g + .002), (x * .96, f + .006, z - g + L), .0060, [0, -.010, 0], 1, True) for x, f, z, g, L in ((.018, .246, -.034, .058, .066), (.044, .236, -.037, .056, .048), (.068, .218, -.042, .050, .070), (.090, .192, -.050, .044, .046), (.107, .162, -.058, .036, .052))])


def plates(S, d, step, a):
    """The bony rings of a seahorse, crossed by ridges along the body."""
    return d - a * np.abs(np.cos(np.pi * S.f / step)) ** 10 - a * .9 * np.abs(np.cos(3.5 * np.arctan2(S.ax, S.z + .02))) ** 12


def crown(S, d): d = np.where(S.f < .06, plates(S, d, .036, .0040), d); return sm(sm(d, S.rod((0, .075, .045), (0, .062, .092), .016, .009), .012), S.rod((.0, .062, .088), (.018, .066, .098), .006, .004), .006)


T["seahorse"] = lambda: trunk("trunk_seahorse", [(-.32, .030, -.030, .026), (-.20, .044, -.052, .038), (-.08, .058, -.088, .056), (.02, .064, -.104, .064), (.10, .062, -.092, .060), (.18, .054, -.064, .048), (.26, .046, -.046, .040), (.32, .043, -.043, .039), (.36, .036, -.036, .034)], [-.30, -.18, -.06, .06, .17, .26, .32], (.056, .12, .0), (.040, -.12, -.04), h=.0068, add=lambda S, d: plates(S, d, .036, .0055), meta=dict(upright=True))
H["seahorse"] = lambda: head("head_seahorse", [(-.04, .039, -.039, .034), (0, .045, -.045, .040), (.06, .050, -.043, .041), (.10, .060, -.044, .046), (.145, .052, -.040, .042), (.175, .028, -.030, .026), (.20, .015, -.023, .0165), (.28, .012, -.020, .0150), (.315, .018, -.025, .0195), (.330, .012, -.020, .014), (.335, .002, -.010, .006)], (.128, .012), .0150, (.95, .22, .16), h=.0044, mouth=dict(line=[(.312, -.006), (.34, .000)], gap=[(.306, -.003), (.318, .0025), (.34, .0048)]), room=(0, -9, .12, 9), add=crown)
# --- sharks and rays
SHARK = [(0, .106, -.112, .100), (.06, .099, -.105, .095), (.14, .090, -.093, .089), (.21, .078, -.076, .080), (.28, .058, -.052, .066), (.34, .037, -.026, .047), (.385, .020, -.008, .027), (.405, .012, -.001, .013), (.411, .007, .003, .005)]
T["shark"] = lambda: trunk("trunk_shark", [(-.46, .028, -.022, .022), (-.32, .056, -.048, .046), (-.16, .100, -.096, .086), (0, .128, -.128, .112), (.12, .130, -.134, .118), (.24, .106, -.112, .100), (.30, .099, -.105, .095), (.36, .080, -.086, .078)], [-.42, -.24, -.06, .08, .18, .24, .30], (.088, .17, -.058), (.050, -.16, -.066))
H["shark"] = lambda: head("head_shark", [(-.04, .092, -.098, .087)] + SHARK, (.262, .016), .0125, (.97, .20, .08), n=2.1, under=dict(f=.292, curve=13.0, gap=.0085, half=.062, z=-.012), slits=(.066, .088, .110, .132, .154), nostril=(.026, .352, -.006), rim=.12)
H["hammerhead"] = lambda: head("head_hammerhead", donor="shark", rows=[(-.04, .092, -.098, .087)] + SHARK[:4] + [(.27, .056, -.050, .066), (.32, .036, -.024, .052), (.35, .018, -.010, .036), (.36, .008, -.002, .014)], eye=(.292, .008), er=.0125, gaze=(.95, .30, .05), n=2.1, at=.196, under=dict(f=.262, curve=13.0, gap=.0080, half=.058, z=-.012), slits=(.064, .085, .106, .127, .148), room=(.23, .37, -9, 9), rim=.12, add=lambda S, d: sm(d, plate(S, (.092, .312, .008), .104, .038, .0165, (1, -.19, 0), (0, 0, 1)), .030))


def disc(S, d, w=((-.30, .02), (-.22, .10), (-.10, .24), (.02, .37), (.09, .435), (.13, .43), (.20, .30), (.28, .16), (.34, .09), (.38, .05)), lift=.07):
    """Wings that are one with the body: a wide sheet, thick along the spine, thin and a little raised at the tips."""
    from scipy.interpolate import PchipInterpolator as P; W = np.array(w); span = P(W[:, 0], W[:, 1])(np.clip(S.f, W[0, 0], W[-1, 0])); H = np.array(((-.30, .026), (-.10, .050), (.10, .062), (.24, .052), (.36, .030))); rise = lift * (S.ax / .42) ** 2; body = np.exp(-(S.ax / .125) ** 2) * P(H[:, 0], H[:, 1])(np.clip(S.f, -.30, .36)); thick = .0145 + .010 * (1 - (S.ax / np.maximum(span, .01)).clip(0, 1)) + body; a = np.abs(S.z - rise - body * .25) - thick; b = np.maximum((S.ax - span) * .72, np.maximum(-.31 - S.f, S.f - .345)); return -sm(-a, -b, .016)


T["ray"] = lambda: trunk("trunk_ray", [(-.30, .036, -.026, .02), (-.10, .06, -.05, .20), (.10, .07, -.05, .40), (.24, .06, -.045, .20), (.36, .03, -.03, .05)], [-.27, -.15, -.03, .08, .16, .22, .28], (.150, .10, .0), (.080, -.16, -.01), room=(.46, .38, .15, 9), add=disc, blades=((.10, .08, .01), (.40, .09, .06)), wings=(.12, .34), h=.0080)
H["ray"] = lambda: head("head_ray", [(-.04, .055, -.042, .101), (0, .064, -.048, .118), (.06, .058, -.044, .112), (.11, .046, -.036, .100), (.15, .030, -.026, .080), (.18, .014, -.016, .050), (.192, .004, -.008, .018)], (.078, .044), .0135, (.72, .28, .60), n=2.0, sink=.10, h=.0048, under=dict(f=.105, curve=3.0, gap=.0055, half=.040, z=-.010), room=(0, -9, .08, 9), add=lambda S, d: sm(cutout(d, S.ball((.074, .038, .052), (.010, .012, .008)), .004), S.ball((.068, .078, .038), (.026, .032, .022)), .012), at=.078, rim=.14)
H["manta"] = lambda: head("head_manta", donor="ray", rows=[(-.04, .055, -.042, .101), (0, .064, -.048, .120), (.06, .058, -.044, .122), (.11, .046, -.036, .120), (.145, .028, -.026, .108), (.160, .010, -.012, .080)], eye=(.100, .006), er=.0150, gaze=(.95, .28, .08), n=2.4, h=.0052, mouth=dict(line=[(.118, -.006), (.17, -.006)], gap=[(.112, -.004), (.128, .006), (.17, .012)], depth=.05), room=(.15, .285, -9, -.05), last=lambda S, d: sm(d, sm(S.rod((.098, .12, .0), (.104, .20, -.010), .022, .017, 1.6), S.rod((.104, .20, -.010), (.086, .265, -.030), .017, .010, 1.6), .012), .018))
# --- whales
WHALE = [(.0, .134, -.172, .156), (.06, .126, -.170, .152), (.16, .102, -.162, .146), (.28, .070, -.138, .124), (.38, .038, -.098, .090), (.43, .016, -.066, .058), (.452, .000, -.044, .030), (.460, -.010, -.034, .012)]


def pleats(S, d, f0, f1): return d + .0055 * np.maximum(0, np.cos(2 * np.pi * S.ax / .0235)) ** 4 * ss(.050, .085, -S.z) * ss(f0 - .03, f0 + .03, S.f) * (1 - ss(f1 - .06, f1, S.f))
def blow(S, d, f, z): return cutout(sm(d, S.ball((.0, f, z - .012), (.026, .034, .018)), .012), S.ball((.0, f, z + .003), (.013, .0065, .012)), .004)


T["dolphin"] = lambda: trunk("trunk_dolphin", [(-.48, .028, -.026, .017), (-.34, .056, -.054, .036), (-.18, .094, -.096, .074), (-.02, .118, -.122, .106), (.10, .121, -.126, .115), (.20, .113, -.116, .109), (.26, .106, -.107, .103), (.32, .088, -.088, .086)], [-.44, -.26, -.08, .05, .15, .20, .26], (.092, .13, -.062), (.050, -.20, -.05))
H["dolphin"] = lambda: head("head_dolphin", [(-.04, .098, -.102, .094), (0, .113, -.116, .109), (.06, .106, -.107, .103), (.12, .098, -.088, .092), (.165, .080, -.066, .076), (.192, .054, -.053, .058), (.212, .016, -.046, .043), (.25, .006, -.039, .035), (.31, -.002, -.034, .029), (.335, -.010, -.029, .018), (.342, -.016, -.022, .007)], (.142, -.014), .0098, (.97, .18, -.02), n=2.05, mouth=dict(line=[(.135, -.036), (.165, -.030), (.24, -.018), (.345, -.017)], gap=[(.130, -.004), (.150, .0022), (.345, .0030)], depth=.012), add=lambda S, d: blow(S, d, .085, .102), rim=.22, h=.0048)
H["orca"] = lambda: head("head_orca", donor="dolphin", rows=[(-.04, .098, -.102, .094), (0, .113, -.116, .109), (.06, .107, -.109, .104), (.13, .097, -.094, .095), (.20, .080, -.074, .080), (.26, .054, -.054, .061), (.295, .028, -.040, .042), (.312, .008, -.030, .024), (.319, -.008, -.022, .008)], eye=(.182, -.012), er=.0105, gaze=(.95, .28, -.02), mouth=dict(line=[(.170, -.040), (.21, -.030), (.26, -.018), (.33, -.014)], gap=[(.165, -.004), (.185, .0024), (.33, .0040)], depth=.014), add=lambda S, d: blow(S, d, .085, .103), rim=.22)
T["whale"] = lambda: trunk("trunk_whale", [(-.54, .032, -.028, .024), (-.38, .064, -.062, .052), (-.20, .108, -.120, .104), (-.02, .135, -.160, .144), (.12, .140, -.178, .160), (.20, .134, -.172, .156), (.26, .126, -.170, .152), (.32, .100, -.140, .120)], [-.50, -.30, -.10, .04, .15, .20, .26], (.128, .13, -.085), (.060, -.22, -.06), add=lambda S, d: pleats(S, d, -.02, .5))
H["whale"] = lambda: head("head_whale", [(-.04, .116, -.148, .134)] + WHALE, (.150, -.052), .0100, (.97, .15, -.05), n=2.2, mouth=dict(line=[(.120, -.074), (.150, -.030), (.20, -.006), (.32, -.004), (.47, -.022)], gap=[(.112, -.005), (.135, .0026), (.47, .0045)], depth=.016), add=lambda S, d: blow(S, pleats(S, sm(d, S.rod((0, .12, .108), (0, .42, .020), .012, .005), .016), 0, .44), .100, .118), h=.0062, rim=.22)
H["seal"] = lambda: head("head_seal", [(-.04, .069, -.071, .069), (0, .078, -.079, .078), (.06, .076, -.074, .077), (.12, .081, -.068, .085), (.165, .072, -.062, .078), (.205, .044, -.058, .058), (.238, .020, -.054, .047), (.260, .004, -.047, .037), (.272, -.010, -.038, .022), (.277, -.020, -.030, .008)], (.182, .024), .0165, (.66, .68, .28), n=2.1, h=.0046, mouth=dict(line=[(.205, -.040), (.24, -.036), (.28, -.032)], gap=[(.200, -.004), (.215, .0018), (.28, .0030)], depth=.012), nostril=(.0095, .268, -.006), hole=(.0035, .006, .0055), add=lambda S, d: sm(d, S.ball((.020, .248, -.020), (.022, .024, .017)), .010), sink=.62, rim=.22)


# --- crabs and lobsters
def crusty(S, d, groove): return d - .0035 * np.maximum(0, np.sin(S.ax * 95) * np.sin(S.f * 88)) ** 2 * ss(.0, .03, S.z) + .006 * np.exp(-(groove / .006) ** 2) * ss(.01, .03, S.z)


def shell(S, d):
    d = crusty(S, d, np.minimum(np.abs(S.ax - .085 - .25 * np.abs(S.f + .01)), np.abs(S.f + .03 - .3 * S.ax ** 2) + 9 * (S.ax > .10)))
    for a in np.linspace(.35, 1.32, 7): x, f = .335 * np.sin(a) ** .8, .045 + .165 * np.cos(a); d = sm(d, S.rod((x * .93, f * .95, .002), (x * 1.06, f * 1.06 + .008, .008), .014, .003), .006)          # blunt teeth round the front rim
    return d


def stalk(S, d, a, b, r): return sm(d, sm(S.rod(a, b, r, r * .72), S.ball(b, r * 1.12), .006), .010)


T["crab"] = lambda: trunk("trunk_crab", [(-.205, .018, -.026, .090), (-.18, .044, -.044, .145), (-.11, .072, -.060, .230), (-.02, .086, -.068, .300), (.07, .084, -.066, .335), (.13, .072, -.060, .322), (.18, .052, -.050, .255), (.212, .030, -.036, .160), (.225, .010, -.020, .090)], [-.19, -.11, -.03, .05, .12, .16, .20], (.270, .085, -.034), (.185, -.12, -.034), n=2.15, z=.25, h=.0082, room=(.375, .26, -9, 9), add=shell, blades=((.06, .10, -.01), (.270, .085, -.034)))
H["crab"] = lambda: head("head_crab", [(-.04, .037, -.037, .092), (0, .040, -.042, .105), (.05, .030, -.036, .092), (.08, .018, -.028, .070), (.095, .004, -.014, .035)], (.096, .066), .0155, (.30, .80, .35), n=2.3, at=.040, sink=-.30, rim=.10, h=.0046, joints=(0, .04, .095), room=(0, .14, .10, -.07), add=lambda S, d: sm(stalk(S, d, (.026, .066, .012), (.037, .092, .052), .0125), sm(S.rod((.013, .078, -.014), (.012, .092, -.036), .013, .010), S.rod((.036, .072, -.012), (.031, .086, -.034), .012, .009), .004), .006))
T["lobster"] = lambda: trunk("trunk_lobster", [(-.235, .050, -.046, .056), (-.20, .068, -.052, .068), (-.08, .084, -.058, .080), (.06, .086, -.058, .082), (.16, .074, -.052, .070), (.22, .058, -.044, .056), (.26, .040, -.034, .042)], [-.22, -.13, -.04, .06, .14, .18, .22], (.068, .13, -.030), (.062, -.12, -.034), n=2.2, z=.17, h=.0075, add=lambda S, d: crusty(S, d, np.minimum(np.abs(S.f - .045 + .9 * S.ax - .3 * S.z), S.ax * 1.4 + 9 * (S.f > .03))))
H["lobster"] = lambda: head("head_lobster", [(-.04, .047, -.037, .046), (0, .050, -.042, .050), (.05, .038, -.034, .040), (.09, .024, -.024, .026), (.115, .010, -.012, .012)], (.088, .046), .0125, (.72, .60, .30), n=2.2, at=.048, sink=-.30, rim=.10, h=.0042, joints=(0, .04, .11), room=(.065, .20, .07, -.065), add=lambda S, d: sm(sm(stalk(S, d, (.026, .066, .014), (.044, .085, .036), .0100), S.rod((0, .05, .030), (0, .185, .046), .013, .002), .008), S.rod((.016, .070, -.020), (.012, .098, -.050), .012, .007), .006))
# --- squid and jellyfish
T["squid"] = lambda: trunk("trunk_squid", [(-.50, .006, -.006, .006), (-.46, .022, -.022, .023), (-.34, .060, -.058, .062), (-.16, .092, -.088, .094), (.02, .102, -.098, .104), (.14, .098, -.094, .100), (.185, .096, -.092, .098), (.205, .080, -.076, .082)], [-.46, -.30, -.12, .04, .10, .14, .20], (.095, .10, -.02), (.060, -.30, -.0), h=.0080)
H["squid"] = lambda: head("head_squid", [(-.06, .042, -.040, .042), (0, .056, -.054, .058), (.05, .062, -.058, .070), (.10, .064, -.060, .078), (.15, .054, -.052, .062), (.19, .048, -.046, .050), (.215, .040, -.040, .042), (.225, .020, -.020, .022)], (.100, .006), .0300, (.97, .18, .10), sink=.62, rim=.12, h=.0050)


def jelly():
    """A bell: a dome that is hollow below, its rim in eight soft lobes, hanging on a short stem."""
    S = Field((-.26, -.26, -.17), (.26, .26, .25), .0082); r = np.hypot(S.x, S.f); a = np.arctan2(S.f, S.x); q = np.sqrt((r / .225) ** 2 + (np.maximum(S.z + .02, 0) / .235) ** 2 + (np.minimum(S.z + .02, 0) / .5) ** 2); q2 = np.sqrt((r / .190) ** 2 + ((S.z + .075) / .205) ** 2); rim = -.075 + .012 * np.cos(a * 8)
    d = sm(np.maximum(cutout((q - 1) * .205, (q2 - 1) * .185, .012), (rim - S.z) * .9), S.rod((0, 0, -.14), (0, 0, .15), .042, .055), .03)
    B = [("neck2", -1, (0, 0, -.12), (0, 0, -.05)), ("head", 0, (0, 0, -.05), (0, .02, .20)), ("ear.L", 1, (.10, 0, .05), (.2, 0, .0)), ("ear.R", 1, (-.10, 0, .05), (-.2, 0, .0))]
    def weigh(x, f, z): W = np.zeros((len(f), 4)); core = 1 - ss(.045, .07, np.hypot(x, f)); W[:, 0] = core * (1 - ss(-.09, -.03, z)); W[:, 1] = 1 - W[:, 0]; return W
    def paint(x, f, z, n): inner = ss(.0, .3, -n[:, 2]); edge = 1 - ss(-.06, -.02, z); return dict(forehead=(1 - inner) * (1 - edge), lip=edge * (1 - inner), chin=inner)
    finish("head_jelly", S, d, B, weigh, paint, dict(kind="head", donor="jelly", height=.75, cut=.06, horn=(.03, 0, .20), groom=lambda x, f, z: np.stack([0 * x, f, -1 + 0 * x], 1)), soft=.5)


H["jelly"] = jelly
def frills(S, d): r = np.hypot(S.x, S.z); a = np.arctan2(S.z, S.x); t = ss(-.40, .05, S.f); R = (.020 + .030 * t) * (1 + .42 * np.cos(4 * a + S.f * 9)) * (1 + .10 * np.sin(S.f * 75)); return np.maximum((r - R) * .62, np.maximum(-.41 - S.f, S.f - .16))
T["jelly"] = lambda: trunk("trunk_jelly", [(-.42, .055, -.055, .055), (.0, .075, -.075, .075), (.17, .075, -.075, .075)], [-.38, -.26, -.14, -.02, .06, .08, .14], (.045, -.02, 0), (.030, -.26, 0), add=frills, h=.0078, meta=dict(upright=True))


def claw():
    """A crab's arm: three hinged segments, then a swollen hand whose lower finger is one with it and whose upper finger closes on it, both with blunt teeth."""
    J = [0, .08, .30, .42, .64, .92]; S = Field((-.095, -.05, -.115), (.095, .98, .145), .0056); rows = [(-.03, .02, -.02, .018)]
    for (a, b), (r0, r1), sw in zip(zip(J, J[1:4]), [(.042, .042), (.040, .047), (.046, .044)], (.004, .012, .012)):
        for t in (.05, .16, .38, .62, .86, .95): r = r0 + (r1 - r0) * t + sw * np.sin(np.pi * t) ** .8 - (.28 * r0 if t in (.05, .95) else 0); rows.append((a + (b - a) * t, r, -r, r * .88))
    d = S.loft(rows, 2.3); hand = S.loft([(.415, .026, -.026, .024), (.44, .046, -.044, .038), (.50, .080, -.074, .054), (.57, .096, -.086, .062), (.63, .090, -.082, .058), (.68, .050, -.072, .046), (.72, .010, -.064, .034)], 2.2); d = sm(d, hand, .008)
    def finger(pts, k=.012):
        g = None
        for a, b in zip(pts, pts[1:]): r = S.rod((0, a[0], a[1]), (0, b[0], b[1]), a[2], b[2], 1.25); g = r if g is None else sm(g, r, k)
        return g
    d = sm(d, finger([(.64, -.046, .042), (.74, -.050, .034), (.83, -.034, .023), (.905, .002, .009)]), .018); up = finger([(.63, .066, .034), (.70, .094, .034), (.79, .094, .027), (.87, .062, .017), (.920, .018, .007)]); d = sm(d, up, .005)
    for f, z, r in ((.735, .058, .012), (.775, .060, .010), (.815, .056, .009), (.735, -.018, .012), (.775, -.014, .010), (.815, -.008, .009), (.850, -.002, .007)): d = sm(d, S.ball((0, f, z), (r * .9, r, r * .9)), .005)
    d = d - .0032 * np.maximum(0, np.sin(S.x * 110 + 1) * np.sin(S.f * 90) * np.sin(S.z * 100 + .5)) * ss(.44, .50, S.f)
    limb("arm_pincer", S, d, J, ("coxa", "merus", "carpus", "palm", "fingers"), [], .0)


def tail_lobster():
    """Rings laid over each other like roof tiles; the fan at the end is grown by the assembler."""
    S = Field((-.09, -.50, -.10), (.09, .06, .10), .0062); f = S.f; seg = .062; k = np.floor(-f / seg); u = (-f / seg) - k; at = lambda v: np.interp(-f, [-.05, 0, .10, .30, .44], v); w = at([.046, .060, .062, .050, .034]); up = at([.044, .056, .058, .046, .030]); s = 1 + .10 * u * ss(.0, .02, -f)
    q = np.sqrt((S.ax / (w * s)) ** 2 + (np.where(S.z > 0, S.z / (up * s), S.z / (up * .62))) ** 2); d = np.maximum((q - 1) * up * .8, np.maximum(-.455 - f, f - .04)); K = [.02, -.08, -.17, -.26, -.35, -.45]
    for i in range(6): d = sm(d, S.ball((float(np.interp(seg * (i + .5), [0, .10, .30, .44], [.060, .062, .050, .034])) * .95, -seg * (i + .6), -.022), (.010, .020, .024)), .008)
    B = [(f"tail{i + 1}", i - 1, (0, K[i], 0), (0, K[i + 1], 0)) for i in range(5)]
    def paint(x, f, z, n): up = ss(.0, .5, n[:, 2]); dn = ss(.3, .7, -n[:, 2]); return dict(saddle=up * .5, tail=(1 - dn) - up * .5, belly=dn)
    finish("tail_lobster", S, d, B, lambda x, f, z: along(-f, [-k for k in K], .022), paint, dict(kind="tail", donor="lobster"), soft=.45)


ALL = {**{f"trunk_{k}": v for k, v in T.items()}, **{f"head_{k}": v for k, v in H.items()}, "tail_lobster": tail_lobster, "arm_pincer": claw}
if __name__ == "__main__":
    import time
    cut_parts.OUT = sys.argv[-1].rstrip("/") + "/"
    for n in sys.argv[1:-1] or ALL: t = time.time(); ALL[n](); print(n, round(time.time() - t, 1), "s", flush=True)
