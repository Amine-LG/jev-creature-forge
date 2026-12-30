"""Animals nobody offers freely, sculpted here from their anatomy: a smooth distance field, in tenths of the height, then cut like every other animal. No scan, no licence.
python shaped.py NAME OUT_DIR      Coordinates in the fields are (side, forward, up)."""
import sys
import cut_parts, dogs
from sculpt import Field, sm, ss, cutout, np


def chain(S, d, pts, k): return sm(d, np.minimum.reduce([S.rod(a, b, ra, rb) for (*a, ra), (*b, rb) in zip(pts, pts[1:])]), k)
def claws(S, d, at, n, wide, long, r, down=.5, k=.05):
    x, f, z = at
    for i in range(n): c = x + (i - (n - 1) / 2) * wide; m = (c + (i - (n - 1) / 2) * wide * .15, f + long * .6, z + long * .10); d = sm(sm(d, S.rod((c, f, z), m, r, r * .8), k), S.rod(m, (m[0], f + long, z - long * down), r * .8, r * .25), .02)
    return d


def elephant(S):
    d = sm(S.ball((0, -.9, 6.6), (2.45, 4.6, 2.9)), S.ball((.45, -4.0, 7.2), (1.75, 2.1, 2.35)), 1.2); d = sm(d, S.ball((.45, 2.5, 7.3), (1.65, 2.0, 2.45)), 1.2); d = sm(d, S.rod((0, 2.6, 7.6), (0, 6.2, 8.0), 2.0, 1.55), 1.0)
    d = chain(S, d, [(1.15, -4.1, 6.4, 1.45), (1.25, -3.6, 3.9, .98), (1.25, -4.1, 1.9, .80), (1.25, -4.05, .45, .92)], .7); d = chain(S, d, [(1.15, 2.7, 6.4, 1.35), (1.25, 2.8, 3.9, .92), (1.25, 2.7, 1.8, .76), (1.25, 2.85, .45, .92)], .7)
    d = chain(S, d, [(0, -5.7, 8.3, .42), (0, -6.6, 6.9, .22), (0, -6.8, 4.6, .15), (0, -6.8, 3.4, .20), (0, -6.8, 2.7, .08)], .35); d = sm(d, S.ball((0, 7.2, 7.8), (1.2, 1.2, 1.5)), .5)
    for s, f in ((-.55, .95), (0, 1.02), (.55, .95)):
        for z in (-4.05, 2.85): d = sm(d, S.ball((1.25 + s, z + f * .82, .28), (.26, .16, .24)), .04)          # toenails
    return np.maximum(d, -S.z)


def sloth(S):
    d = sm(S.ball((0, -.9, 3.6), (1.75, 1.75, 2.6)), S.ball((0, .1, 5.9), (1.35, 1.35, 1.7)), 1.2); d = sm(d, S.rod((0, .4, 6.8), (0, 1.3, 8.3), 1.05, .95), .5)
    d = sm(d, S.ball((0, 1.75, 8.75), (1.18, 1.10, 1.12)), .25); d = sm(d, S.ball((0, 2.52, 8.40), (.70, .48, .50)), .30); d = sm(d, S.ball((0, 2.95, 8.58), (.26, .13, .16)), .06); d = sm(d, S.ball((.42, 2.50, 9.02), (.42, .30, .30)), .15)
    d = cutout(d, S.ball((.12, 3.06, 8.56), (.06, .06, .06)), .03); d = cutout(d, np.maximum.reduce([np.abs(S.z - 8.16 - .42 * S.ax ** 2) - .04, S.ax - .74, 2.2 - S.f, -d - .16]), .04)          # nostrils and the smile
    d = chain(S, d, [(1.15, .4, 6.4, .72), (1.75, 1.6, 3.9, .52), (1.75, 2.9, 1.3, .42), (1.72, 3.1, .55, .40)], .45); d = chain(S, d, [(1.1, -1.0, 2.5, .95), (1.75, 1.1, 2.5, .62), (1.65, .4, .7, .46), (1.65, 1.2, .40, .40)], .45)
    d = claws(S, d, (1.72, 3.25, .45), 3, .30, 2.0, .17, .20); d = claws(S, d, (1.65, 1.4, .36), 3, .27, 1.3, .15, .22); return np.maximum(sm(d, S.rod((0, -2.3, 2.2), (0, -2.9, 2.0), .3, .2), .2), -S.z)


def mole(S):
    d = sm(S.ball((0, -1.6, 5.2), (3.6, 5.6, 4.2)), S.ball((0, 2.6, 5.2), (3.2, 4.2, 3.7)), 2.0); d = sm(d, S.rod((0, 5.0, 5.0), (0, 8.6, 4.4), 2.5, 1.1), 1.2); d = sm(d, S.rod((0, 8.4, 4.4), (0, 10.4, 4.0), .95, .55), .6); d = sm(d, S.ball((0, 10.5, 4.0), (.62, .35, .52)), .1)
    d = cutout(d, S.ball((.24, 10.85, 4.05), (.13, .2, .13)), .05); d = cutout(d, S.ball((0, 9.6, 3.2), (.9, 1.3, .07)), .08); d = sm(d, S.ball((.78, 7.9, 5.35), (.22, .25, .22)), .15)
    d = sm(d, S.rod((1.8, 4.4, 3.6), (3.4, 5.3, 2.4), 1.5, 1.0), .8); d = sm(d, S.ball((4.1, 5.8, 1.7), (1.35, 1.05, 1.35)), .4)          # the spade of a hand, its palm turned out
    for i in range(5): a = -1.0 + .5 * i; d = sm(d, S.rod((4.4 + .5 * np.cos(a), 5.9 + .9 * np.sin(a) + .4, 1.1), (5.2 + .9 * np.cos(a), 6.4 + 1.7 * np.sin(a), .45), .30, .10), .10)
    d = chain(S, d, [(1.7, -4.6, 3.4, 1.5), (2.7, -3.9, 2.0, .85), (2.7, -4.9, .6, .55), (2.8, -3.6, .45, .5)], .7); d = claws(S, d, (2.8, -3.5, .45), 4, .30, .9, .16, .2); return np.maximum(sm(d, S.rod((0, -6.8, 4.8), (0, -9.4, 5.6), .65, .28), .5), -S.z)


def armadillo(S):
    arch = lambda f, z0: np.where(True, 0, 0); d = S.ball((0, -.6, 5.6), (3.7, 6.1, 4.1)); r = np.arctan2(S.z - 1.5, S.f + .6); waist = ss(-3.4, -2.6, S.f) * ss(2.9, 2.1, S.f)
    band = np.abs(((S.f + .25 * np.abs(S.x) * .3) / .62) % 1 - .5) * 2; top = ss(3.2, 4.0, S.z); d = d - .16 * top + waist * top * .20 * ss(.70, 1., band); d = d + top * .16 * np.exp(-((S.f + 3.2) / .13) ** 2) + top * .16 * np.exp(-((S.f - 2.7) / .13) ** 2)          # nine bands between two shields
    d = sm(np.maximum(d, 2.9 - S.z), S.ball((0, -.5, 4.6), (2.9, 5.3, 2.7)), .15)
    d = sm(d, S.rod((0, 4.2, 5.0), (0, 6.6, 5.4), 1.9, 1.45), .5); d = sm(d, S.rod((0, 6.6, 5.5), (0, 8.6, 4.9), 1.45, .95), .5); d = sm(d, S.rod((0, 8.4, 4.9), (0, 11.3, 3.9), .92, .42), .5); d = sm(d, S.ball((0, 11.4, 3.9), (.40, .22, .36)), .06); d = cutout(d, S.ball((.16, 11.62, 3.92), (.09, .12, .09)), .03); d = cutout(d, S.ball((0, 10.4, 3.62), (.8, 1.2, .05)), .05)
    ear = np.maximum(S.ball((.85, 6.5, 8.3), (.62, .28, 1.75)), -S.ball((.95, 6.95, 8.5), (.42, .36, 1.35))); d = sm(d, ear, .15); d = sm(d, S.ball((.98, 7.9, 5.75), (.22, .3, .25)), .15)
    d = chain(S, d, [(1.7, -4.0, 3.6, 1.5), (2.2, -3.2, 2.2, .95), (2.2, -4.0, .7, .55), (2.2, -3.0, .5, .55)], .5); d = chain(S, d, [(1.7, 3.0, 3.6, 1.2), (2.1, 2.8, 2.0, .8), (2.1, 3.2, .8, .55), (2.1, 3.7, .5, .5)], .5); d = claws(S, d, (2.2, -2.8, .5), 4, .30, 1.0, .17, .3); d = claws(S, d, (2.1, 3.8, .5), 4, .28, 1.3, .17, .3)
    t = S.rod((0, -5.8, 4.4), (0, -9.0, 2.4), 1.15, .72); u = S.rod((0, -9.0, 2.4), (0, -13.5, 1.2), .72, .18); ring = .09 * ss(.6, 1., np.abs((S.f / .62) % 1 - .5) * 2); return np.maximum(sm(d, sm(t, u, .2) + ring, .3), -S.z)


def pangolin(S):
    spine = [(0, -4.5, 5.6, 2.5), (0, -1.0, 6.4, 3.0), (0, 2.6, 5.6, 2.35), (0, 5.2, 5.0, 1.55), (0, 7.2, 4.6, 1.15)]; tail = [(0, -4.5, 5.2, 2.5), (0, -8.0, 3.6, 2.0), (0, -12.0, 2.0, 1.35), (0, -16.0, 1.2, .55)]
    d = sm(np.minimum.reduce([S.rod(a[:3], b[:3], a[3], b[3], 1.0) for a, b in zip(spine, spine[1:])]), np.minimum.reduce([S.rod(a[:3], b[:3], a[3], b[3], .85) for a, b in zip(tail, tail[1:])]), 1.0)
    d = chain(S, d, [(1.6, -4.0, 4.2, 1.7), (2.1, -3.2, 2.6, 1.15), (2.1, -3.9, .8, .75), (2.1, -3.0, .55, .65)], .6); d = chain(S, d, [(1.4, 3.2, 4.2, 1.4), (1.9, 3.2, 2.4, 1.0), (1.9, 3.6, .9, .7), (1.9, 4.1, .55, .6)], .6)
    row = S.f / 1.05; col = np.arctan2(S.x, S.z - 3.4) * 3.2; n = np.floor(row); q = row - n; side = np.abs(((col + .5 * (n % 2)) % 1) - .5) * 2; m = np.floor(row + .55 * (1 - side ** 2)); back = 1 - ((row + .55 * (1 - side ** 2)) - m); over = ss(2.0, 3.2, S.z + .35 * np.maximum(0, -S.f - 5)) * ss(5.5, 4.3, S.f)          # overlapping scales, their points to the tail
    d = d - .30 * over * back ** 1.0 * (1 - .35 * side ** 4) + .05 * over
    d = sm(d, S.rod((0, 7.0, 4.6), (0, 8.6, 4.4), 1.08, .85), .3); d = sm(d, S.rod((0, 8.5, 4.4), (0, 10.8, 3.6), .82, .40), .4); d = sm(d, S.ball((0, 10.9, 3.58), (.38, .22, .33)), .06); d = cutout(d, S.ball((.15, 11.12, 3.6), (.08, .1, .08)), .03); d = cutout(d, S.ball((0, 10.2, 3.26), (.6, .8, .05)), .05); d = sm(d, S.ball((.88, 7.4, 4.9), (.16, .30, .42)), .1); d = sm(d, S.ball((.80, 8.5, 4.75), (.2, .26, .22)), .12)
    d = claws(S, d, (2.1, -2.8, .5), 3, .42, 1.0, .2, .3); d = claws(S, d, (1.9, 4.2, .5), 3, .40, 1.7, .22, .28); return np.maximum(d, -S.z)


def made(f, lo, hi, h):
    def go(): S = Field(lo, hi, h); v, t = S.mesh(f(S)); print(f.__name__, "field", S.d.shape, len(v)); return v[:, [0, 2, 1]], t[:, ::-1]
    return go


leg = dict(femur=1.2, tibia=.8, metatarsus=.5, hindpaw=.55, humerus=1.1, radius=.7, metacarpus=.5, forepaw=.55)
SHAPED = dict(
    elephant=dict(field=made(elephant, (-4, -8, -.4), (4, 9, 11), .11), donor="elephant", tall=10.0, face=False,
        J=dict(pelvis=(7.6, -4.4), spine1=(7.6, -2.9), spine2=(7.4, -.9), spine3=(7.4, 1.2), neck1=(7.7, 3.2), neck2=(7.8, 4.4), head=(8.0, 5.5), nose=(7.6, 8.0), scapula=(7.8, 2.4), tail1=(8.2, -5.8), tail2=(6.9, -6.6), tail3=(5.4, -6.75), tail4=(4.0, -6.8), end=(2.7, -6.8),
               hip=(6.8, -4.1), knee=(4.0, -3.6), hock=(1.8, -4.1), ball=(.6, -4.0), toe=(.15, -3.3), shoulder=(6.6, 2.7), elbow=(4.0, 2.8), wrist=(1.8, 2.7), palm=(.6, 2.85), finger=(.15, 3.6)), thick=dict(femur=1.6, tibia=1.05, metatarsus=.95, hindpaw=.95, humerus=1.5, radius=1.0, metacarpus=.95, forepaw=.95, belly=3.0), tube=.45),
    sloth=dict(field=made(sloth, (-3.2, -3.6, -.3), (3.2, 5.9, 10.3), .065), donor="sloth", tall=9.9, tail=False, thin=60000,
        J=dict(pelvis=(2.6, -1.2), spine1=(3.4, -1.0), spine2=(4.6, -.6), spine3=(5.8, -.1), neck1=(6.8, .4), neck2=(7.6, .9), head=(8.4, 1.4), nose=(8.5, 3.3), scapula=(6.4, .1), tail1=(1.0, -3.4), tail2=(.9, -3.6), tail3=(.8, -3.8), tail4=(.7, -4.0), end=(.6, -4.2),
               hip=(2.6, -.9), knee=(2.5, 1.1), hock=(.75, .4), ball=(.4, 1.2), toe=(.3, 2.1), shoulder=(6.3, .5), elbow=(3.9, 1.6), wrist=(1.3, 2.9), palm=(.6, 3.15), finger=(.35, 4.4)), thick={**leg, "belly": 2.2},
        tube=.3, mask=((.36, 9.04, 2.75), (.62, 8.95, 2.58), (.98, 8.62, 2.10), (1.12, 8.38, 1.80)), eye=(.47, 9.02, 2.68), r=.15, nose=(0, 8.58, 3.02), nr=.25, mouth=((.72, 8.38, 2.62), (.42, 8.23, 2.88), (0, 8.16, 3.0)), ear=((1.12, 8.9, 1.5), (1.2, 9.0, 1.45)), flap=None, cone=.05, skull=1.1, open=(1., 0, .3), drop=False),
    mole=dict(field=made(mole, (-7.2, -10, -.3), (7.2, 11.4, 9.9), .15), donor="mole", tall=9.5,
        J=dict(pelvis=(5.2, -4.6), spine1=(5.6, -3.0), spine2=(5.8, -.8), spine3=(5.6, 1.6), neck1=(5.4, 3.8), neck2=(5.2, 5.0), head=(5.1, 6.2), nose=(4.0, 10.6), scapula=(5.4, 3.0), tail1=(4.8, -6.9), tail2=(5.0, -7.6), tail3=(5.2, -8.2), tail4=(5.4, -8.8), end=(5.6, -9.5),
               hip=(3.4, -4.6), knee=(2.0, -3.9), hock=(.7, -4.9), ball=(.45, -3.6), toe=(.3, -2.7), shoulder=(1.8, 3.8, 4.3), elbow=(2.8, 3.0, 4.9), wrist=(3.6, 2.2, 5.4), palm=(4.3, 1.6, 5.9), finger=(5.4, .7, 6.5)), thick={**leg, "belly": 3.0, "forepaw": 1.4, "metacarpus": 1.4, "radius": 1.2, "humerus": 1.5},
        tube=.8, eye=(.80, 5.35, 8.05), r=.16, nose=(0, 4.0, 10.5), nr=.70, mouth=((.7, 3.2, 8.7), (.5, 3.2, 9.6), (0, 3.4, 10.4)), ear=((2.2, 6.2, 6.0), (2.4, 6.4, 5.9)), flap=None, cone=.05, skull=2.0, open=(1., 0, .3), drop=False),
    armadillo=dict(field=made(armadillo, (-4.6, -14, -.3), (4.6, 12, 10.4), .115), donor="armadillo", tall=9.8, thin=70000,
        J=dict(pelvis=(5.6, -4.4), spine1=(6.0, -2.9), spine2=(6.2, -.9), spine3=(6.0, 1.4), neck1=(5.4, 3.8), neck2=(5.3, 5.0), head=(5.5, 6.2), nose=(3.9, 11.3), scapula=(5.8, 2.6), tail1=(4.2, -6.2), tail2=(2.9, -8.2), tail3=(2.1, -10.0), tail4=(1.6, -12.0), end=(1.2, -13.6),
               hip=(3.6, -4.0), knee=(2.2, -3.2), hock=(.8, -4.0), ball=(.5, -3.0), toe=(.3, -2.0), shoulder=(3.6, 3.0), elbow=(2.0, 2.8), wrist=(.8, 3.2), palm=(.5, 3.7), finger=(.3, 4.9)), thick={**leg, "belly": 3.6},
        tube=1.2, eye=(1.0, 5.78, 7.98), r=.20, nose=(0, 3.9, 11.4), nr=.42, mouth=((.7, 3.75, 9.4), (.45, 3.62, 10.4), (0, 3.62, 11.3)), ear=((.85, 7.0, 6.5), (.90, 9.9, 6.5)), flap=None, cone=.75, skull=1.4, open=(0, 0, 1.), drop=False),
    pangolin=dict(field=made(pangolin, (-4.2, -17, -.3), (4.2, 12, 10.2), .115), donor="pangolin", tall=9.6, thin=60000,
        J=dict(pelvis=(5.6, -4.4), spine1=(6.0, -2.9), spine2=(6.3, -1.0), spine3=(6.0, 1.2), neck1=(5.3, 3.8), neck2=(5.0, 5.4), head=(4.7, 7.0), nose=(3.6, 10.8), scapula=(5.6, 2.6), tail1=(4.6, -6.6), tail2=(3.2, -9.0), tail3=(2.2, -11.4), tail4=(1.6, -13.8), end=(1.1, -16.4),
               hip=(4.2, -4.0), knee=(2.6, -3.2), hock=(.9, -3.9), ball=(.55, -3.0), toe=(.3, -2.0), shoulder=(4.2, 3.2), elbow=(2.4, 3.2), wrist=(.9, 3.6), palm=(.55, 4.1), finger=(.3, 5.6)), thick={**leg, "belly": 3.4, "femur": 1.7, "tibia": 1.2},
        tube=2.6, eye=(.84, 4.78, 8.60), r=.17, nose=(0, 3.58, 10.85), nr=.40, mouth=((.6, 3.40, 9.6), (.4, 3.26, 10.3), (0, 3.28, 10.9)), ear=((.88, 4.9, 7.4), (1.05, 5.2, 7.4)), flap=None, cone=.35, skull=1.1, open=(1., 0, .2), drop=False),
)
if __name__ == "__main__": cut_parts.OUT = sys.argv[2].rstrip("/") + "/"; dogs.make(sys.argv[1], None, SHAPED[sys.argv[1]])
