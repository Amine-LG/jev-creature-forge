"""Hard-bodied animals sculpted by code: the round abdomen, front body and jaws of a spider, a jointed leg, and an arm that ends in pincers.
No scan, no licence.   python arthropods.py [trunk|head|leg|arm ...] OUT_DIR      (then: node tools/assets/lite.mjs trunk_arachnid ...)
Written x to the side, f forward, z up; a leg is sculpted straight along f and bent at its joints by the assembler."""
import sys
import numpy as np
import cut_parts
from cut_parts import *
from sculpt import N24, Field, cone, cutout, sm, ss, unpinch
from scipy.ndimage import gaussian_filter


def finish(name, S, d, bones, weigh, paint, extra, spikes=(), soft=.6, cut=None, ivory=False):
    """Mesh a field, dress it with bones, groom, shade and regions, add closed spikes, write the part."""
    d = gaussian_filter(d, soft); d = np.maximum(d, cut) if cut is not None else d; v, tri = unpinch(*S.mesh(d)); _, lab = connected_components(adjacency(len(v), edges(tri))); keep = lab == np.bincount(lab).argmax(); new = np.cumsum(keep) - 1; tri = new[tri[keep[tri].all(1)]]; v = v[keep]; n = len(v)
    nr = np.stack([S.read(k, v) for k in np.gradient(d, S.h)], 1); nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9); ao = np.ones(n)
    for r, w in ((S.h * 1.6, .30), (S.h * 3.5, .30), (S.h * 7, .25)): ao -= w * np.clip(1 - S.read(d, v + nr * r) / r, 0, 1)
    x, f, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; W = weigh(x, f, z); r = paint(x, f, z, nr); R = np.stack([r.get(k, np.zeros(n)) for k in N24], 1); R /= np.maximum(R.sum(1, keepdims=True), 1e-6); dir_ = extra.pop("groom", lambda x, f, z: np.tile([0, -1., -.15], (n, 1)))(x, f, z)
    V, T, at, total = [v], [tri], [dict(W=W, ao=ao.clip(.15, 1), R=R, cap=np.zeros(n), claw=np.zeros(n), dir=dir_)], n
    for root, tip, rad, back, bone, both in spikes:
        for s in (1, -1) if both else (1,):
            p, q = cone(np.array(root) * [s, 1, 1], np.array(tip) * [s, 1, 1], rad, back); k = len(p); V.append(p); T.append(q + total); total += k; l = np.zeros((k, 24)); l[:, N24.index("lip" if ivory else "nose")] = 1; w = np.zeros((k, W.shape[1])); w[:, bone] = 1; at.append(dict(W=w, ao=np.full(k, .95), R=l, cap=np.zeros(k), claw=np.full(k, -1.0 if ivory else 1.0), dir=np.tile([0, 1., 0], (k, 1))))
    v, tri = np.vstack(V), np.vstack(T); A = {k: np.concatenate([q[k] for q in at]) for k in at[0]}; A["dir"] = A["dir"] * [1, -1, 1]; out = lambda p: [float(p[0]), -float(p[1]), float(p[2])]
    B = [dict(i=i, name=b[0], parent=b[1], head=out(b[2]), tail=out(b[3])) for i, b in enumerate(bones)]; extra = {k: (out(x) if k in {"eye", "gaze", "horn"} else {a: out(b) for a, b in x.items()} if k == "sockets" else x) for k, x in extra.items()}
    write(name, v * [1, -1, 1], tri[:, ::-1], A, B, {"donor": "arachnid", "height": .75, **extra})


def along(t, knots, soft):
    """Weights of bones laid end to end: each hands over to the next within `soft` of the joint."""
    W = np.zeros((len(t), len(knots) - 1)); W[:, 0] = 1
    for i, k in enumerate(knots[1:-1]): s = ss(k - soft, k + soft, t); W[:, i + 1] = s; W[:, :i + 1] *= (1 - s)[:, None]
    return W


SPINE = [("pelvis", -1, (0, -.52, .43), (0, -.30, .45)), ("spine1", 0, (0, -.30, .45), (0, -.09, .42)), ("spine2", 1, (0, -.09, .42), (0, .00, .40)), ("chest", 2, (0, .00, .40), (0, .15, .41)), ("neck1", 3, (0, .15, .41), (0, .22, .41)), ("neck2", 4, (0, .22, .41), (0, .29, .41)), ("scapula.L", 3, (.05, .10, .40), (.12, .10, .39)), ("scapula.R", 3, (-.05, .10, .40), (-.12, .10, .39))]


def body(S):
    """Abdomen, narrow waist and front body, with the head end of the shield, in one field."""
    ab = S.loft([(-.80, .47, .40, .012), (-.77, .52, .35, .070), (-.68, .605, .29, .150), (-.54, .665, .255, .205), (-.40, .665, .265, .215), (-.27, .610, .300, .185), (-.16, .530, .345, .115), (-.10, .460, .380, .050)], 2.15)
    ab = sm(ab, S.rod([.018, -.76, .40], [.030, -.86, .385], .017, .008), .02)                                                                                   # spinnerets
    ce = S.loft([(-.09, .425, .375, .030), (-.05, .455, .335, .088), (.03, .490, .310, .148), (.11, .502, .305, .165), (.19, .500, .315, .145), (.26, .502, .335, .108), (.33, .488, .355, .085), (.365, .455, .375, .055)], 2.35)
    for a in (.55, 1.0, 1.5, 2.05): ce = cutout(ce, S.rod([.035, .07, .530], [.035 + .16 * np.sin(a), .07 + .15 * np.cos(a), .455], .013, .009), .020)                # furrows that run out to each leg
    ce = cutout(ce, S.ball([0, .055, .505], [.012, .030, .018]), .02); ce = sm(ce, S.ball([0, .30, .478], [.068, .060, .036]), .03)                                   # the pit, the raised brow
    for a in (.62, 1.18, 1.78, 2.36): ce = sm(ce, S.ball([.128 * np.sin(a) + .012, .075 + .125 * np.cos(a), .362], [.048, .040, .036]), .022)                       # sockets of the legs
    return sm(ab, sm(ce, S.rod([0, -.13, .418], [0, -.03, .408], .036, .040), .02), .022)


def trunk(name="trunk_arachnid", end=None):
    S = Field((-.26, -.90, .20), (.26, .42, .72), .0085); d = body(S); d = d if end is None else -sm(-d, end - S.f, .07); knots = [-.80, -.30, -.12, -.02, .15, .22, .40]
    def weigh(x, f, z): return np.hstack([along(f, knots, .03), np.zeros((len(f), 2))])
    def paint(x, f, z, n):
        up = ss(.10, .60, n[:, 2]); low = ss(.25, .75, -n[:, 2]); ab = 1 - ss(-.12, -.08, f); mid = ab * up * (1 - ss(.045, .085, x)); return dict(saddle=ab * up - mid, nape=mid + (1 - ab) * up, flank=ab * (1 - up - low).clip(0), belly=low, ruff=(1 - ab) * (1 - up - low).clip(0), tail=.6 * ab * (1 - ss(-.80, -.70, f)))
    finish(name, S, d, SPINE, weigh, paint, dict(kind="trunk", sockets=dict(fore=(.105, .195, .375), hind=(.095, -.045, .370), tail=(0, -.77, .47), head=(0, .29, .41))), cut=S.f - .30)


def head():
    S = Field((-.17, .16, .16), (.17, .66, .56), .0055); d = body(S); eye, er, gaze = np.array([.0245, .352, .487]), .0165, np.array([.22, .93, .30]); gaze /= np.linalg.norm(gaze)
    jaw = sm(S.rod([.040, .335, .425], [.044, .420, .400], .040, .046), S.rod([.044, .420, .400], [.040, .435, .315], .044, .024), .02); d = sm(d, jaw, .012); d = cutout(d, S.ball([0, .42, .37], [.0035, .12, .11]), .008)       # two heavy jaws, side by side
    seg = [((.082, .300, .372), (.125, .370, .400), .025, .024), ((.125, .370, .400), (.136, .470, .420), .024, .023), ((.136, .470, .420), (.132, .535, .372), .021, .022), ((.132, .535, .372), (.118, .580, .300), .023, .015)]
    for a, b, r0, r1 in seg: d = sm(d, S.rod(a, b, r0, r1), .007)                                                                                             # feelers
    d = sm(d, S.ring(eye + gaze * er * .25, gaze, er * 1.05, .0040), .005); d = np.maximum(d, er * .975 - np.sqrt((S.ax - eye[0]) ** 2 + (S.f - eye[1]) ** 2 + (S.z - eye[2]) ** 2))
    B = [("neck2", -1, (0, .22, .41), (0, .29, .41)), ("head", 0, (0, .29, .41), (0, .43, .40)), ("ear.L", 1, (.05, .30, .47), (.07, .29, .50)), ("ear.R", 1, (-.05, .30, .47), (-.07, .29, .50))]
    def weigh(x, f, z): W = np.zeros((len(f), 4)); W[:, 1] = ss(.255, .315, f); W[:, 0] = 1 - W[:, 1]; return W
    def paint(x, f, z, n):
        hd = ss(.27, .33, f); up = ss(.10, .60, n[:, 2]); low = ss(.25, .75, -n[:, 2]); ed = np.linalg.norm(np.stack([x, f, z], 1) - eye, axis=1); lid = hd * (1 - ss(er * 1.15, er * 1.6, ed)); ring = hd * (1 - ss(er * 1.6, er * 2.4, ed)) * (1 - lid); feel = ss(.088, .100, x) * hd; jw = hd * (1 - feel) * ss(.355, .385, f) * (1 - ss(.445, .465, z)); rest = (hd - lid - ring - feel - jw).clip(0)
        return dict(lid=lid, eyering=ring, leg_upper=feel, muzzle=jw * .8, chin=jw * .2, forehead=rest * up, cheek=rest * (1 - up), nape=(1 - hd) * up, belly=(1 - hd) * low, ruff=(1 - hd) * (1 - up - low).clip(0))
    fangs = [((.036, .440, .322), (.026, .425, .238), .0135, [0, -.020, 0], 1, True)]
    finish("head_arachnid", S, d, B, weigh, paint, dict(kind="head", eye=eye, eyeRadius=er, gaze=gaze, squint=.0, horn=(.035, .30, .505)), fangs, soft=.5, cut=.215 - S.f)


JOINTS = [0, .09, .43, .55, .83, 1.10, 1.25]; NAMES = ("coxa", "femur", "patella", "tibia", "metatarsus", "tarsus")
def limb(name, S, d, joints, names, spikes, fine, soft=.45):
    B = [(k + ".L", i - 1, (0, joints[i], 0), (0, joints[i + 1], 0)) for i, k in enumerate(names)]
    def weigh(x, f, z): return along(f, joints, .010)
    def paint(x, f, z, n):
        gap = sum(np.exp(-((f - k) / .010) ** 2) for k in joints[1:-1]).clip(0, 1); t = f / joints[-1]; up, tip = 1 - ss(.36, .50, t), ss(.80, .94, t); return dict(leg_upper=up * (1 - gap), leg_lower=(1 - up - tip).clip(0) * (1 - gap), paw=tip * (1 - gap), belly=gap * .5, leg_lower2=0 * f, pad=gap * .5)
    finish(name, S, d, B, weigh, paint, dict(kind="hard", groom=lambda x, f, z: np.stack([0 * f, 1 + 0 * f, .25 * np.sign(z)], 1)), spikes, soft)


def leg():
    S = Field((-.075, -.05, -.075), (.075, 1.31, .075), .0052); rows = []; ends = [(.050, .046), (.052, .040), (.041, .037), (.036, .029), (.028, .020), (.020, .013)]; swell = (.004, .014, .008, .008, .004, .004)
    for (a, b), (r0, r1), sw in zip(zip(JOINTS, JOINTS[1:]), ends, swell):                                                                                     # each segment swells and pinches in at its joint
        for t in (.04, .14, .35, .60, .86, .96): r = r0 + (r1 - r0) * t + sw * np.sin(np.pi * t) ** .8 - (.30 * min(r0, r1) if t in (.04, .96) else 0); rows.append((a + (b - a) * t, r * 1.06, -r * .94, r * .86))
    rows = [(-.035, .020, -.020, .018)] + rows; d = S.loft(rows, 2.3)
    for k, r in zip(JOINTS[2:5], (.030, .027, .021)): d = sm(d, S.ball([r * .72, k, r * .55], [.010, .017, .010]), .008)                                        # knobs on both sides of the hinge
    spikes = [((.010 * s, f, .9 * h), (.030 * s, f + .045, 2.0 * h), .0042, [0, 0, 0], b, False) for f, h, s, b in ((.62, .030, 1, 3), (.72, .028, -1, 3), (.79, .028, 1, 3), (.92, .021, -1, 4), (1.02, .019, 1, 4), (.66, -.030, -1, 3), (.86, -.024, 1, 4), (.98, -.020, -1, 4))] + [((.006, 1.235, -.002), (.012, 1.290, -.022), .0060, [0, 0, -.006], 5, True)]
    limb("fore_arthropod", S, d, JOINTS, NAMES, spikes, .0)


def arm():
    J = [0, .08, .32, .44, .62, .86]; S = Field((-.13, -.05, -.10), (.13, .92, .10), .0055); rows = [(-.03, .02, -.02, .018)]
    for (a, b), (r0, r1), sw in zip(zip(J, J[1:4]), [(.044, .042), (.040, .044), (.044, .040)], (.004, .012, .014)):
        for t in (.05, .16, .38, .62, .86, .95): r = r0 + (r1 - r0) * t + sw * np.sin(np.pi * t) ** .8 - (.28 * r0 if t in (.05, .95) else 0); rows.append((a + (b - a) * t, r, -r, r * .92))
    d = S.loft(rows, 2.4)
    def off(c, r): r = np.asarray(r, float); q = np.sqrt(((S.x - c[0]) / r[0]) ** 2 + ((S.f - c[1]) / r[1]) ** 2 + ((S.z - c[2]) / r[2]) ** 2); return (q - 1) * r.min()
    def bar(a, b, ra, rb, flat=1.25): a, b = np.array(a, float), np.array(b, float); e = b - a; t = np.clip(((S.x - a[0]) * e[0] + (S.f - a[1]) * e[1] + (S.z - a[2]) * e[2]) / (e @ e), 0, 1); return np.sqrt((S.x - a[0] - e[0] * t) ** 2 + (S.f - a[1] - e[1] * t) ** 2 + ((S.z - a[2] - e[2] * t) * flat) ** 2) - (ra + (rb - ra) * t)
    palm = off((.004, .545, 0), (.082, .125, .058)); palm = sm(palm, bar((0, .43, 0), (0, .50, 0), .034, .045, 1.0), .02); d = sm(d, palm, .012)
    for pts in ([(.052, .60, 0, .036), (.080, .70, 0, .029), (.070, .79, 0, .020), (.026, .865, 0, .008)], [(-.040, .61, 0, .030), (-.070, .69, 0, .025), (-.064, .78, 0, .018), (-.022, .850, 0, .007)]):   # two fingers that curve towards each other
        for a, b in zip(pts, pts[1:]): d = sm(d, bar(a[:3], b[:3], a[3], b[3]), .008)
    teeth = [((.046 * s, f, 0), (.020 * s, f, 0), .0085, [0, 0, 0], 4, False) for s, f in ((1, .70), (1, .75), (-1, .72), (-1, .77), (1, .80))]
    limb("arm_pincer", S, d, J, ("coxa", "merus", "carpus", "palm", "fingers"), teeth, .0)


if __name__ == "__main__":
    want = [a for a in sys.argv[1:] if a in {"trunk", "barrel", "head", "leg", "arm"}] or ["trunk", "barrel", "head", "leg"]; cut_parts.OUT = sys.argv[-1].rstrip("/") + "/"
    for k in want: dict(trunk=trunk, barrel=lambda: trunk("barrel_arachnid", .20), head=head, leg=leg, arm=arm)[k]()          # arm_pincer is now sculpted in waters.py (claw)
