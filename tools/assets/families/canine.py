"""Canine family: source landmarks on the base sculpt and wolf measurements.

Wolf side-view numbers are pixels read from a square side photograph (withers at
y=300, ground at y=1165); widths are metres from published skull and body
measurements and front photographs. See ASSETS.md for the sources.
"""
import numpy as np
from warp import Pairs, frame, part_map, curve_map

M = 0.75 / 865                       # metres per pixel for a 0.75 m wolf


def P(x, y, side=0.0):
    """Photo pixel (x, y) and lateral metres -> metres; the animal faces -Y."""
    return np.array([side, -(x - 600) * M, (1165 - y) * M])


def nearest(v, p):
    return v[np.argmin(np.linalg.norm(v - np.asarray(p), axis=1))]


def midline(v, lo, hi, top, zlim=None, w=.012):
    """Mid-line contour z(y) of the source between two y values."""
    out = []
    for y in np.arange(lo, hi + 1e-9, .025):
        q = v[(np.abs(v[:, 0]) < w) & (np.abs(v[:, 1] - y) < .012)]
        if zlim: q = q[(q[:, 2] > zlim[0]) & (q[:, 2] < zlim[1])]
        if len(q): out.append((0., y, q[:, 2].max() if top else q[:, 2].min()))
    return np.array(out)


def resample(points, n):
    points = np.asarray(points, float)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
    return np.stack([np.interp(np.linspace(0, d[-1], n), d, points[:, k]) for k in range(points.shape[1])], 1)


def wolf_pairs(v, fur=1.0):
    """fur: how much of the photographed coat depth to remove to reach the skin."""
    L = Pairs()
    F = lambda px: px * fur
    # Trunk mid-lines: source y maps linearly to photo x between shoulder and hip.
    X = lambda y: 930 + (y + .30) / .38 * -700
    top_px = np.array([(150, 398), (200, 352), (300, 322), (400, 309), (500, 306), (600, 309), (700, 314), (800, 306), (880, 299), (950, 276), (1000, 241), (1050, 200)])
    for s in midline(v, -.375, .12, True):
        x = X(s[1]); y = np.interp(x, top_px[:, 0], top_px[:, 1]); L.add("back", s, P(x, y + F(13)))
    low_px = np.array([(395, 598), (430, 612), (500, 640), (600, 655), (700, 668), (800, 677), (870, 682), (960, 672)])
    for s in midline(v, -.29, .02, False, (.3, .5)):
        x = X(s[1]); y = np.interp(x, low_px[:, 0], low_px[:, 1]); L.add("belly", s, P(x, y - F(16)))
    # Front of chest and throat.
    chest = [(-.36, .40), (-.42, .435), (-.48, .452)]
    for (sy, sz), d in zip(chest, [(1062, 590), (1078, 500), (1150, 415)]):
        L.add("chest", nearest(v[np.abs(v[:, 0]) < .02], (0, sy, sz)), P(*d) + [0, F(22) * M, 0])
    # Trunk half widths at the widest height.
    for sy, width, zpx in [(-.33, .088, 500), (-.27, .098, 500), (-.20, .104, 500), (-.12, .102, 490), (-.04, .088, 470), (.04, .088, 470), (.10, .078, 460)]:
        q = v[(np.abs(v[:, 1] - sy) < .012) & (v[:, 2] > .45) & (v[:, 2] < .68)]
        s = q[np.argmax(q[:, 0])]
        L.add("width", s, P(X(sy), zpx, width))
        t = q[np.abs(q[:, 2] - .652) < .012]; r = t[np.argmax(t[:, 0])] if len(t) else s
        L.add("width", r, P(X(sy), np.interp(X(sy), top_px[:, 0], top_px[:, 1]) + 45, width * .62))
    # Neck: round crest and full sides (the ruff itself is hair, not flesh).
    for sy, x, ytop, ylow, w in [(-.40, 1000, 241, 560, .078), (-.45, 1055, 197, 470, .070), (-.50, 1105, 156, 420, .066), (-.55, 1150, 130, 385, .064)]:
        q = v[(np.abs(v[:, 1] - sy) < .016) & (v[:, 2] < .69) & (v[:, 2] > .44) & (v[:, 0] > 0) & (v[:, 0] < .125)]
        c = (q[:, 2].max() + q[:, 2].min()) / 2; mid = (ytop + ylow) / 2; half = (ylow - ytop) / 2
        for ang in ((35, 65, 95, 125) if sy > -.48 else (95, 125)):
            t = np.radians(ang); r = np.array([np.sin(t), np.cos(t)])
            k = q[np.argmax((q[:, 0] / .14) * r[0] + ((q[:, 2] - c) / .13) * r[1])]
            L.add("neck", k, P(x, mid - np.cos(t) * (half - F(24)), np.sin(t) * w))
    # Fore leg: (source z, source y front, back) -> photo (y, x front, back), outer, inner metres.
    fore = [(.35, -.362, -.237, 690, 985, 868, .094, .034), (.30, -.347, -.255, 770, 968, 878, .088, .036),
            (.25, -.337, -.272, 850, 962, 884, .083, .037), (.20, -.335, -.280, 930, 960, 891, .081, .036),
            (.158, -.335, -.279, 1008, 964, 890, .083, .033), (.10, -.348, -.300, 1068, 966, 908, .083, .036)]
    hind = [(.34, .050, .149, 755, 268, 140, .092, .045), (.30, .085, .160, 835, 192, 100, .087, .046),
            (.26, .106, .1745, 900, 140, 47, .083, .046), (.20, .120, .170, 958, 110, 40, .080, .044),
            (.15, .115, .164, 1012, 98, 43, .079, .042), (.10, .100, .155, 1068, 97, 49, .080, .040)]
    for table, tag, shift in ((fore, "foreleg", 0), (hind, "hindleg", 38)):
        for z, a, b, py, xa, xb, outer, inner in table:
            mid = (a + b) / 2
            q = v[(np.abs(v[:, 2] - z) < .008) & (v[:, 0] > .02) & (v[:, 1] > a - .02) & (v[:, 1] < b + .02)]
            fy, by, ox, ix = q[np.argmin(q[:, 1])], q[np.argmax(q[:, 1])], q[np.argmax(q[:, 0])], q[np.argmin(q[:, 0])]
            cx = (outer + inner) / 2; trim = F(4)
            L.add(tag, fy, P(xa + shift - trim, py, cx)); L.add(tag, by, P(xb + shift + trim, py, cx))
            L.add(tag, ox, P((xa + xb) / 2 + shift, py, outer - F(4) * M)); L.add(tag, ix, P((xa + xb) / 2 + shift, py, inner + F(4) * M))
    # Thigh: buttock line and flank fold.
    for (sy, sz), d, w in [((.143, .45), (132, 520), .06), ((.139, .39), (146, 660), .066), ((.0, .372), (345, 668), .072), ((-.04, .385), (402, 604), .062)]:
        q = v[v[:, 0] > .05]; L.add("thigh", nearest(q, (.1, sy, sz)), P(d[0] + 20, d[1], w))
    L.add("thigh", nearest(v, (.16, .02, .47)), P(270, 560, .100))
    # Paws: rigid-like block maps keep toes, pads and claws intact.
    for lo, hi, centre, tag in ((-.48, -.29, (.104, -.375), (998, 0)), (0.0, .16, (.104, .078), (112 + 38, 0))):
        q = v[(v[:, 2] < .062) & (v[:, 0] > .02) & (v[:, 1] > lo) & (v[:, 1] < hi)]
        q = q[:: max(1, len(q) // 60)]
        d = np.stack([(q[:, 0] - centre[0]) * .72 + (.058 if lo < -.2 else .060), (q[:, 1] - centre[1]) * .80 + P(tag[0], 0)[1], q[:, 2] * .84], 1)
        L.add("paw", q, d)
    # Tail: lay it along the hanging line of the photograph.
    q = v[(v[:, 1] > .19)]; q = q[:: len(q) // 90]
    q = q[q[:, 0] >= 0]
    s = (q[:, 1] - .15) / (.85 - .15)
    centre = np.stack([np.zeros(len(q)), q[:, 1], np.interp(q[:, 1], [.15, .3, .5, .7, .845], [.56, .52, .485, .485, .525])], 1)
    curve = [P(172, 412), P(130, 452), P(104, 530), P(92, 640), P(84, 740), P(78, 850)]
    L.add("tail", q, curve_map(q, s, centre, curve, np.interp(s, [0, .15, .5, .8, 1], [.62, .42, .50, .52, .45])))
    head(v, L, F)
    return L


def head(v, L, F):
    mid = v[np.abs(v[:, 0]) < .012]
    # Profile, nose to nape.
    prof = [((-.850, .522), (1447, 320)), ((-.843, .538), (1436, 303)), ((-.82, .551), (1417, 292)), ((-.795, .563), (1396, 279)), ((-.775, .582), (1368, 253)),
            ((-.763, .605), (1345, 218)), ((-.750, .633), (1334, 186)), ((-.725, .664), (1312, 153)), ((-.69, .690), (1286, 128)), ((-.655, .712), (1255, 115)),
            ((-.60, .733), (1215, 117)), ((-.53, .725), (1168, 128)), ((-.45, .70), (1110, 160))]
    for (y, z), d in prof:
        s = nearest(mid[mid[:, 2] > .515], (0, y, z)); L.add("profile", s, P(d[0] - F(4), d[1] + F(6)))
    under = [((-.832, .499), (1428, 343)), ((-.815, .485), (1410, 356)), ((-.79, .474), (1384, 364)), ((-.74, .473), (1335, 354)), ((-.68, .476), (1285, 345)), ((-.60, .479), (1232, 346)), ((-.53, .468), (1195, 385))]
    for (y, z), d in under:
        s = nearest(mid[mid[:, 2] < .51], (0, y, z)); L.add("jaw", s, P(d[0], d[1] - F(6)))
    # Muzzle sides, cheeks, skull. Widths follow wolf skulls plus lips and muscle.
    side = [((.024, -.835, .515), (1434, 320), .0205), ((.022, -.838, .530), (1434, 306), .0150), ((.045, -.80, .51), (1398, 325), .0315), ((.060, -.765, .52), (1350, 318), .0365),
            ((.030, -.80, .548), (1398, 292), .0185), ((.035, -.77, .572), (1364, 264), .0235), ((.030, -.79, .482), (1390, 352), .024),
            ((.105, -.735, .54), (1312, 272), .0435), ((.135, -.70, .545), (1280, 262), .064), ((.152, -.655, .56), (1238, 245), .082),
            ((.110, -.66, .50), (1245, 318), .056), ((.075, -.72, .487), (1318, 335), .040),
            ((.035, -.75, .632), (1333, 190), .016), ((.05, -.715, .665), (1306, 160), .032), ((.110, -.69, .640), (1272, 180), .059), ((.14, -.60, .58), (1195, 230), .074)]
    for s, d, w in side:
        L.add("face", nearest(v, s), P(d[0], d[1], w))
    # Eye opening: walk the real lid rim (an open edge loop) and lay it on an almond.
    rim = RIM - RIM.mean(0)
    u, _, vt = np.linalg.svd(rim); ax = vt[0] * np.sign(vt[0][0]); up = np.cross(vt[2], ax); up *= np.sign(up[2])
    s1, s2 = rim @ ax, rim @ up
    s1, s2 = s1 / np.abs(s1).max(), s2 / np.abs(s2).max()
    # inner corner -> outer corner: outward, back and up, as in a wolf's oblique eye
    centre, along, lift = P(1317, 213, .0365), np.array([.0122, .0108, .0030]), np.array([-.0008, .0010, .0080])
    L.add("eye", RIM[::3], centre + s1[::3, None] * along + s2[::3, None] * lift)
    # Ears: the same cup, re-cut to a short, upright, rounded-triangular wolf ear.
    q = v[(v[:, 0] > .075) & (v[:, 2] > .70) & (v[:, 1] > -.70) & (v[:, 1] < -.45)]
    q = q[:: max(1, len(q) // 90)]
    src = frame((.170, -.575, .665), (.345 - .170, -.02, 1.0 - .665), (1, 0, -.52))
    dst = frame(P(1216, 150, .058), np.array([.034, .004, .064]), np.array([1.0, -.75, -.18]))
    L.add("ear", q, part_map(q, src, dst, (.315, .30, .27)))


RIM = None


EYE = (np.array([.0725, -.6935, .591]), .0545)      # the sculpt's own eyeball


def use_mesh(v, f):
    """Find the left eyelid rim: where outward skin folds over into the socket."""
    global RIM
    c, r = EYE
    tri = [t for q in f for q in [[i for i in q if i >= 0]] for t in [(q[0], q[k], q[k + 1]) for k in range(1, len(q) - 1)]]
    tri = np.array(tri); n = np.cross(v[tri[:, 1]] - v[tri[:, 0]], v[tri[:, 2]] - v[tri[:, 0]])
    m = v[tri].mean(1); near = np.linalg.norm(m - c, axis=1) < r * 1.35
    inward = np.einsum("ij,ij->i", n, m - c) < 0
    a, b = set(tri[near & inward].ravel()), set(tri[near & ~inward].ravel())
    idx = np.array(sorted(a & b)); p = v[idx]
    # Order around the opening and keep the outermost loop per angle.
    d = p - c; view = np.array([.35, -.93, .1]); view /= np.linalg.norm(view)
    side = np.cross([0, 0, 1], view); side /= np.linalg.norm(side); up = np.cross(view, side)
    ang = np.arctan2(d @ up, d @ side); keep = {}
    for k in np.argsort(-(d @ view)):
        keep.setdefault(int((ang[k] + np.pi) / (2 * np.pi) * 48), k)
    RIM = p[[keep[k] for k in sorted(keep)]]
    return idx


JOINTS = {   # wolf rest pose, photo pixels and metres to the side
    "pelvis": P(232, 420), "spine1": P(380, 385), "spine2": P(530, 385), "spine3": P(690, 390), "chest": P(850, 390),
    "neck1": P(965, 370), "neck2": P(1065, 285), "head": P(1165, 205), "jaw": P(1240, 285), "nose": P(1430, 315),
    "ear": P(1220, 150, .056), "ear_tip": P(1231, 46, .090), "eye": P(1314, 212, .033),
    "scapula": P(885, 345, .050), "shoulder": P(1005, 515, .070), "elbow": P(915, 655, .066), "carpus": P(925, 1010, .058), "fetlock": P(945, 1115, .058), "toe": P(1040, 1150, .058),
    "hip": P(238, 455, .055), "stifle": P(335, 660, .070), "hock": P(118, 912, .064), "metatarsus": P(112, 1115, .060), "hindtoe": P(200, 1150, .060),
    "tail1": P(165, 415), "tail2": P(112, 500), "tail3": P(94, 620), "tail4": P(84, 740), "tail5": P(78, 850),
}


def landmarks():
    """What the generic proportion axes need to know about this body plan."""
    J = JOINTS
    spine = np.array([P(-200, 425), P(232, 425), P(530, 440), P(850, 440), P(965, 400), P(1065, 300), P(1165, 215), P(1430, 310)])[::-1]

    def centre(p, part):
        c = p.copy(); c[:, 0] = 0
        if part in ("torso", "neck"):
            c[:, 2] = np.interp(p[:, 1], spine[:, 1], spine[:, 2]); return c
        if part == "tail":
            ch = np.array([J[f"tail{i}"] for i in range(1, 6)]); c[:, 1] = np.interp(-p[:, 2], -ch[:, 2], ch[:, 1]); return c
        side = np.sign(p[:, 0]); fore = np.array([J[k] for k in ("shoulder", "elbow", "carpus", "fetlock")]); hind = np.array([J[k] for k in ("hip", "stifle", "hock", "metatarsus")])
        for m, ch in ((p[:, 1] < 0, fore), (p[:, 1] >= 0, hind)):
            for k in (0, 1): c[m, k] = np.interp(-p[m, 2], -ch[:, 2], ch[:, k])
        c[:, 0] *= side; return c
    return dict(J=J, G=dict(h=.75, paw_top=.055, elbow_z=.46, stop=P(1345, 235), centre=centre, tail=np.array([J[f"tail{i}"] for i in range(1, 6)])))


GAZE = np.array([.66, -.74, .10])       # axis of the orbit: about 42 degrees outward
EXTRAS = dict(height=.75, eyeRadius=.0125, stance="digitigrade", socket=dict(neck=["neck1", "neck2"], tail="tail1"))
