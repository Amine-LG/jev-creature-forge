"""Heads of land animals that no scan in this project gives us: apes, cattle, pigs. Sculpted from cross-sections by the same rules as
the heads in waters.py; no scan, no licence.   python kin.py [head_ape|head_bovine|head_pig] OUT_DIR     (then lite.mjs)"""
import sys
import numpy as np
import cut_parts
from beasts import plate
from sculpt import sm
from waters import head


def ape():
    """A round skull with a heavy brow over close eyes, a flat nose, and jaws that push forward under it."""
    rows = [(-.06, .070, -.075, .062), (0, .098, -.080, .070), (.05, .126, -.078, .084), (.10, .134, -.084, .092), (.145, .118, -.100, .090), (.172, .070, -.118, .080), (.196, .020, -.128, .068), (.218, -.012, -.128, .056), (.236, -.034, -.116, .044), (.246, -.056, -.092, .024)]
    def add(S, d):
        for x in (.0, .020, .040, .058): d = sm(d, S.ball((x, .176 - x * x * 5.5, .058 - x * .10), (.017, .017, .013)), .012)                     # the brow, one bar from temple to temple
        d = sm(d, S.ball((.062, .150, -.020), (.024, .026, .030)), .02); d = sm(d, S.ball((0, .200, -.004), (.013, .018, .016)), .012)                   # cheekbones, the bridge of a flat nose
        return sm(d, S.ball((.0165, .210, -.022), (.014, .013, .012)), .008)
    head("head_ape", rows, (.170, .022), .0118, (.20, .97, .02), n=2.1, at=.0330, add=add, sink=.62, rim=.20, h=.0046, nostril=(.0145, .225, -.026), hole=(.0072, .0090, .0055), lips=.0045,
         mouth=dict(line=[(.185, -.094), (.212, -.080), (.250, -.074)], gap=[(.185, .0008), (.212, .0022), (.250, .0024)], depth=.012), ears=dict(at=(.108, .070, .020), a=.030, b=.021, e1=(.70, -.42, .28), e2=(.35, .90, 0), thick=.0062), horn=(.030, .10, .128), room=(.150, -9, -9, 9))


def bovine():
    """A long broad head that hangs a little, flat in front, with a wide wet muzzle and ears that stand out to the side."""
    drop = lambda f: -.34 * max(0, f); rows = [(f, t + drop(f), b + drop(f), w) for f, t, b, w in [(-.06, .080, -.105, .066), (0, .098, -.112, .072), (.05, .114, -.112, .088), (.10, .118, -.112, .098), (.15, .108, -.108, .098), (.20, .088, -.098, .084), (.25, .072, -.086, .072), (.30, .062, -.080, .070), (.340, .054, -.076, .077), (.372, .036, -.066, .072), (.388, .010, -.042, .048)]]
    def add(S, d): d = sm(d, S.ball((.040, .060, .100), (.040, .034, .024)), .03); return sm(d, S.ball((.070, .185, -.085), (.024, .056, .034)), .03)
    head("head_bovine", rows, (.150, .012), .0165, (.86, .48, .10), n=2.5, add=add, rim=.20, sink=.50, h=.0058, nostril=(.044, .378, -.108), hole=(.0140, .0140, .0100), lips=.0035,
         mouth=dict(line=[(.250, -.146), (.32, -.166), (.40, -.176)], gap=[(.250, .0008), (.32, .0028), (.40, .0034)], depth=.014), ears=dict(at=(.134, .052, .040), a=.070, b=.033, e1=(.94, -.22, .10), e2=(.18, .92, -.20), thick=.0075), horn=(.070, .065, .112), room=(.235, -9, -9, 9))


def pig():
    """A wedge of a head that ends in a flat round disc with two open nostrils; ears like leaves, tipped forward."""
    drop = lambda f: -.22 * max(0, f); rows = [(f, t + drop(f), b + drop(f), w) for f, t, b, w in [(-.06, .092, -.115, .088), (0, .112, -.128, .100), (.06, .124, -.130, .112), (.12, .108, -.122, .106), (.17, .070, -.112, .090), (.215, .044, -.098, .070), (.255, .032, -.082, .058), (.290, .030, -.070, .052), (.302, .022, -.062, .046)]]
    def last(S, d): u = np.array([0, .975, -.22]); c = np.array([0, .302, -.084]); return sm(d, plate(S, c, .058, .050, .017, (1, 0, 0), u), .006)
    head("head_pig", rows, (.150, .024), .0118, (.72, .66, .16), n=2.2, last=last, rim=.26, sink=.48, h=.0052, nostril=(.0205, .322, -.086), hole=(.0098, .0170, .0135), lips=.0035,
         mouth=dict(line=[(.170, -.106), (.23, -.124), (.30, -.134)], gap=[(.170, .0008), (.23, .0028), (.30, .0030)], depth=.014), ears=dict(at=(.082, .062, .150), a=.066, b=.040, e1=(.42, .30, .80), e2=(.10, .90, -.35), thick=.0075), horn=(.040, .06, .120), room=(.05, .37, .22, -.17))


ALL = {"head_ape": ape, "head_bovine": bovine, "head_pig": pig}
if __name__ == "__main__":
    import time
    cut_parts.OUT = sys.argv[-1].rstrip("/") + "/"
    for n in sys.argv[1:-1] or ALL: t = time.time(); ALL[n](); print(n, round(time.time() - t, 1), "s", flush=True)
