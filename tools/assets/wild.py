"""Small and middling wild mammals, each cut from its own calm sculpture; places are read off by eye as in dogs.py, in tenths of the height of the sculpture.
python tools/assets/wild.py NAME MODEL.glb OUT_DIR"""
from dogs import *
WILD = dict(
    # "Rabbit" by Dakota.Hinkle, CC BY 4.0: a round back higher than the shoulders, great folded hind legs, long feet flat on the ground, long ears.
    rabbit=dict(donor="rabbit", skin=["Object_7"], tall=8.0,
        J=dict(pelvis=(6.0, -3.0), spine1=(6.4, -1.6), spine2=(6.4, .5), spine3=(6.0, 2.5), neck1=(5.6, 4.6), neck2=(5.3, 6.0), head=(5.4, 7.6), nose=(4.2, 11.0), scapula=(5.8, 3.4), tail1=(2.0, -4.9), tail2=(2.4, -5.4), tail3=(3.0, -5.6), tail4=(3.7, -5.75), end=(4.4, -5.85),
               hip=(4.6, -2.6), knee=(3.2, .1), hock=(1.0, -3.0), ball=(.6, 1.0), toe=(.3, 2.6), shoulder=(4.2, 3.4), elbow=(1.4, 4.4), wrist=(1.0, 6.4), palm=(.9, 7.1), finger=(.8, 7.9)),
        thick=dict(femur=1.8, tibia=1.0, metatarsus=.5, hindpaw=.5, humerus=1.0, radius=.55, metacarpus=.5, forepaw=.5, belly=2.4),
        tube=.55, eye=(.92, 5.85, 9.38), r=.36, nose=(0, 4.35, 11.05), nr=.42, mouth=((.75, 3.80, 10.2), (.45, 3.85, 10.7), (0, 3.95, 11.05)), ear=((.62, 6.75, 7.9), (2.4, 9.9, 3.9)), flap=None, cone=1.15, skull=1.4, open=(.8, -.2, -.3), drop=False),
    # "Kangaroo" by Devilmaryart, CC BY 4.0: great hind legs on long flat feet, small arms, a tail as thick as a leg. Its carved hair is smoothed away.
    kangaroo=dict(donor="kangaroo", skin=None, tall=7.6, middle=-.05, thin=60000, calm=14, zoom=2.0,
        J=dict(pelvis=(5.8, -1.3), spine1=(6.3, -.7), spine2=(6.5, .2), spine3=(6.7, 1.1), neck1=(7.1, 2.1), neck2=(7.9, 2.8), head=(8.6, 3.3), nose=(8.3, 4.75), scapula=(7.0, 1.4), tail1=(4.9, -1.7), tail2=(3.4, -2.7), tail3=(1.8, -3.8), tail4=(.7, -4.9), end=(.4, -7.8),
               hip=(5.2, -.4), knee=(4.0, .9), hock=(.6, -.2), ball=(.4, 1.7), toe=(.15, 2.9), shoulder=(.85, 6.6, 1.55), elbow=(1.05, 5.15, 1.5), wrist=(.88, 4.55, 2.25), palm=(.78, 4.15, 2.15), finger=(.70, 3.65, 1.95)),
        thick=dict(femur=1.4, tibia=.75, metatarsus=.5, hindpaw=.5, humerus=.42, radius=.36, metacarpus=.36, forepaw=.36, belly=3.4, arms=True),
        tube=1.3, eye=(.32, 8.68, 4.02), r=.15, nose=(0, 8.32, 4.72), nr=.17, mouth=((.36, 8.12, 4.1), (.24, 8.06, 4.5), (0, 8.12, 4.68)), ear=((.38, 9.15, 3.2), (.88, 9.95, 3.32)), flap=None, cone=.46, skull=.55, open=(-.3, 0, 1.), drop=False),
    # "Cow frame test" by Nyilonelycompany, CC BY 4.0: a heavy calm cow. Its head looked aside; one half is kept and mirrored. Udder and horns are left out: a bull has none, and the forge grows its own horns.
    cow=dict(donor="cow", skin=["Object_7"], tall=10.0, turn=(35, 5.4, 4.4, 6.4, 4.2), plain=(-7.0, -3.8, 4.1, 1.7, .95), fringe=(7.6, 6.7, .8),
        J=dict(pelvis=(8.6, -6.3), spine1=(8.6, -4.5), spine2=(8.3, -2.0), spine3=(8.1, .8), neck1=(7.8, 3.4), neck2=(7.4, 4.8), head=(7.7, 6.3), nose=(5.0, 9.1), scapula=(8.4, 2.2), tail1=(9.3, -7.7), tail2=(8.0, -8.45), tail3=(6.0, -8.6), tail4=(4.0, -8.65), end=(1.9, -8.6),
               hip=(6.9, -6.6), knee=(5.2, -5.6), hock=(3.2, -7.5), ball=(.9, -7.0), toe=(.15, -6.2), shoulder=(5.9, 3.3), elbow=(4.5, 2.5), wrist=(2.7, 3.05), palm=(.9, 3.0), finger=(.15, 3.7)),
        thick=dict(femur=1.6, tibia=.95, metatarsus=.55, hindpaw=.6, humerus=1.15, radius=.7, metacarpus=.55, forepaw=.6, belly=3.0),
        tube=.5, eye=(.93, 6.95, 7.75), r=.26, nose=(0, 5.0, 9.05), nr=.55, mouth=((.60, 4.80, 7.9), (.50, 4.60, 8.5), (0, 4.62, 8.95)), ear=((1.15, 7.85, 6.6), (2.55, 8.15, 5.8)), flap=None, cone=.75, skull=1.1, open=(.2, -.1, 1.), drop=False, horn=(.95, 8.40, 6.9)),
    # "camel" by omarme37, CC BY 4.0: the animal under its cloth and saddle, which are loose pieces and stay behind. The jaw is closed and the front legs are set straight.
    camel=dict(donor="camel", skin=None, tall=10.0, humps=((.75, .65, -.45),), faces="x", ahead=1.54, plumb=(4.9, 5.6, -1.6, ((0, .5, 1, 2, 3, 4, 5), (.8, .7, .55, .2, -.05, .5, .85)), ((0, .5, 1, 2, 3, 4, 5), (.95, .85, .78, .75, .75, .8, .88))), shut=(8.98, 5.75, 27, 8.4, ((5.7, 6.1, 6.6), (9.03, 9.0, 8.98))),
        J=dict(pelvis=(7.6, -4.6), spine1=(7.5, -3.4), spine2=(7.5, -2.0), spine3=(7.4, -.2), neck1=(6.8, 1.7), neck2=(7.0, 3.5), head=(9.2, 4.6), nose=(9.2, 6.3), scapula=(7.4, .5), tail1=(7.2, -5.4), tail2=(6.5, -5.55), tail3=(5.8, -5.7), tail4=(5.2, -5.75), end=(4.5, -5.75),
               hip=(6.7, -4.7), knee=(4.6, -4.6), hock=(2.9, -5.5), ball=(.6, -4.95), toe=(.1, -4.2), shoulder=(6.2, 1.0), elbow=(4.9, .85), wrist=(2.9, .78), palm=(.6, .9), finger=(.1, 1.5)),
        thick=dict(femur=1.1, tibia=.65, metatarsus=.42, hindpaw=.55, humerus=.95, radius=.6, metacarpus=.42, forepaw=.55, belly=2.6),
        tube=.3, eye=(.43, 9.52, 5.2), r=.13, nose=(0, 9.35, 6.4), nr=.22, mouth=((.40, 9.02, 5.9), (.30, 9.0, 6.25), (0, 9.02, 6.48)), ear=((.36, 9.70, 4.25), (.44, 9.98, 4.12)), flap=None, cone=.75, skull=.52, open=(.3, 0, 1.), drop=False),
    # "Free Gorilla" by Filip, CC BY 4.0: knuckles on the ground, knees bent, a high crest on the head. It has no tail: the four places only close the rump.
    gorilla=dict(donor="gorilla", skin=None, tall=10.0, tail=False,
        J=dict(pelvis=(3.2, -.9), spine1=(4.2, -.4), spine2=(5.4, .1), spine3=(6.6, .5), neck1=(7.7, 1.1), neck2=(8.1, 1.5), head=(8.6, 2.0), nose=(7.9, 3.3), scapula=(7.3, .9), tail1=(2.0, -2.6), tail2=(1.8, -2.8), tail3=(1.6, -3.0), tail4=(1.4, -3.2), end=(1.2, -3.4),
               hip=(2.8, -.7), knee=(2.9, 1.5), hock=(.6, -.4), ball=(.35, .9), toe=(.12, 1.6), shoulder=(7.0, 1.1), elbow=(4.2, 2.4), wrist=(1.4, 3.5), palm=(.85, 3.95), finger=(.15, 4.2)),
        thick=dict(femur=1.1, tibia=.7, metatarsus=.45, hindpaw=.45, humerus=1.1, radius=.8, metacarpus=.6, forepaw=.6, belly=2.2),
        tube=.3, eye=(.32, 8.50, 2.98), r=.15, nose=(0, 8.0, 3.35), nr=.30, mouth=((.42, 7.55, 3.0), (.24, 7.53, 3.28), (0, 7.53, 3.38)), ear=((.84, 8.65, 2.15), (.95, 8.92, 2.15)), flap=None, cone=.32, skull=.85, open=(1., 0, .3), drop=False),
)
WILD["bactrian"] = {**WILD["camel"], "humps": ((-2.7, .9, .25), (-.75, .6, -.75), (.75, .75, 1.05))}          # the same animal with its second hump: only the trunk is used
if __name__ == "__main__": cut_parts.OUT = sys.argv[3].rstrip("/") + "/"; make(sys.argv[1], sys.argv[2], WILD[sys.argv[1]])
