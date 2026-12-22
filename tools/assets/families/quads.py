"""Joints and landmarks of the sculpted quadrupeds, read off orthographic grids (tools/assets/grid_views.py).

Points are (y, z) or (x, y, z) in the sculpt's own units; `scale` takes them to metres at the
withers height of the named animal. Everything else is derived in build_quad.py.
"""
LION = dict(
    base="lion_base", y0=39.6, scale=1.10 / .98, height=1.10, eye_radius=.0185, gaze=(.40, -.90, .14), stance="digitigrade", pupil="round",
    J=dict(nose=(0, -.945, .985), head=(0, -.66, 1.03), neck1=(0, -.36, .90), chest=(0, -.24, .86), spine3=(0, .0, .89), spine2=(0, .2, .90), spine1=(0, .42, .90), pelvis=(0, .58, .88),
           tail1=(0, .66, .905), tail2=(0, .85, .80), tail3=(0, 1.02, .63), tail4=(0, 1.15, .42), tail5=(0, 1.33, .29), ear=(.095, -.72, 1.08), ear_tip=(.135, -.745, 1.17),
           scapula=(.08, -.28, .94), shoulder=(.13, -.36, .70), elbow=(.14, -.21, .55), carpus=(.13, -.285, .17), fetlock=(.13, -.30, .065), toe=(.13, -.41, .02),
           hip=(.09, .52, .78), stifle=(.13, .45, .50), hock=(.13, .80, .32), metatarsus=(.13, .79, .075), hindtoe=(.13, .67, .02)),
    eye=(.0615, -.852, 1.028), stop=(0, -.85, 1.06), nosepad=((0, -.952, .957), (.031, .030, .0185)), ear_facing=(.35, -.93, .1), ear_floor=1.06, seat=(.063, -.838, 1.0255), lid_rim=1.42,
    lip=[(0, -.955, .950), (0, -.948, .937), (.03, -.940, .935), (.050, -.930, .919), (.058, -.900, .911), (.062, -.870, .917), (.068, -.855, .933)], mouth_z=.915, brow_z=.975, muzzle_front=.45, mane=None, paw_top=.09, pads=True, squint=.10, eye_in=.93, horn=(.045, -.75, 1.13))
DEER = dict(
    base="deer_base", y0=0, scale=1.20 / .885, height=1.20, eye_radius=.0165, gaze=(.88, -.45, .10), stance="unguligrade", pupil="horizontal",
    J=dict(nose=(0, -.64, .90), head=(0, -.40, .935), neck1=(0, -.23, .76), chest=(0, -.13, .74), spine3=(0, .02, .80), spine2=(0, .17, .79), spine1=(0, .33, .80), pelvis=(0, .45, .80),
           tail1=(0, .592, .80), tail2=(0, .607, .785), tail3=(0, .617, .765), tail4=(0, .626, .745), tail5=(0, .635, .725), ear=(.062, -.395, 1.0), ear_tip=(.158, -.345, 1.052),
           scapula=(.06, -.10, .83), shoulder=(.09, -.20, .62), elbow=(.10, -.09, .54), carpus=(.105, -.115, .30), fetlock=(.115, -.113, .075), toe=(.115, -.165, .02),
           hip=(.07, .46, .74), stifle=(.115, .42, .53), hock=(.11, .59, .355), metatarsus=(.12, .597, .075), hindtoe=(.12, .565, .02)),
    eye=(.0555, -.492, .984), stop=(0, -.53, .99), nosepad=((0, -.634, .905), (.022, .018, .014)), ear_facing=(.25, -.95, .15), ear_floor=.97,
    lip=[(.026, -.572, .888), (.024, -.60, .884), (.014, -.63, .884), (0, -.637, .884)], mouth_z=.885, brow_z=.985, muzzle_front=.55, mane=None, paw_top=.075, hoof_z=.034, pads=False, relax=((-.30, .60), .56), squint=.10, eye_in=.86, horn=(.035, -.432, 1.045))
HORSE = dict(
    base="horse_base", y0=0, scale=1.55 / 1.84, height=1.55, eye_radius=.0215, gaze=(.90, -.42, .08), stance="unguligrade", pupil="horizontal",
    J=dict(nose=(0, -1.39, 1.93), head=(0, -.92, 2.12), neck1=(0, -.50, 1.62), chest=(0, -.30, 1.55), spine3=(0, .0, 1.60), spine2=(0, .35, 1.60), spine1=(0, .70, 1.66), pelvis=(0, .95, 1.68),
           tail1=(0, 1.10, 1.77), tail2=(0, 1.23, 1.70), tail3=(0, 1.33, 1.58), tail4=(0, 1.385, 1.46), tail5=(0, 1.43, 1.32), ear=(.08, -.96, 2.29), ear_tip=(.135, -1.03, 2.415),
           scapula=(.10, -.28, 1.78), shoulder=(.17, -.50, 1.35), elbow=(.20, -.28, 1.15), carpus=(.20, -.32, .66), fetlock=(.21, -.30, .20), toe=(.21, -.42, .04),
           hip=(.15, .95, 1.5), stifle=(.24, .85, 1.10), hock=(.22, 1.33, .68), metatarsus=(.22, 1.36, .22), hindtoe=(.22, 1.24, .04)),
    eye=(.112, -1.113, 2.123), stop=(0, -1.16, 2.18), nosepad=((0, -1.38, 1.93), (.0, .0, .0)), ear_facing=(.45, -.85, .1), ear_floor=2.24,
    lip=[(.045, -1.27, 1.835), (.045, -1.32, 1.832), (.03, -1.37, 1.835), (0, -1.385, 1.84)], mouth_z=1.835, brow_z=2.12, muzzle_front=.6, mane=.020, paw_top=.20, hoof_z=.092, pads=False, relax=((-.45, 1.2), 1.22), squint=.10, eye_in=.86, horn=(.06, -1.05, 2.27))
ALL = dict(feline=LION, ungulate=DEER, equine=HORSE)
BEAR = dict(
    base="bear_base", y0=0, scale=1.10, height=1.10, eye_radius=.0385, gaze=(.45, -.88, .08), stance="plantigrade", pupil="round",
    J=dict(nose=(0, -.80, .655), head=(0, -.50, .80), neck1=(0, -.33, .74), chest=(0, -.18, .72), spine3=(0, -.02, .78), spine2=(0, .15, .77), spine1=(0, .32, .77), pelvis=(0, .47, .76),
           tail1=(0, .74, .66), tail2=(0, .765, .62), tail3=(0, .775, .58), tail4=(0, .785, .54), tail5=(0, .79, .50), ear=(.115, -.50, .865), ear_tip=(.14, -.515, .92),
           scapula=(.10, -.17, .88), shoulder=(.19, -.27, .58), elbow=(.23, -.10, .42), carpus=(.235, -.135, .15), fetlock=(.24, -.17, .06), toe=(.25, -.29, .025),
           hip=(.14, .47, .66), stifle=(.26, .40, .40), hock=(.29, .52, .11), metatarsus=(.30, .38, .045), hindtoe=(.30, .285, .025)),
    eye=(.0613, -.6506, .767), globe=(.0613, -.6506, .767), lid_rim=1.10, stop=(0, -.66, .80), nosepad=((0, -.80, .645), (.046, .040, .034)), ear_facing=(.2, -.97, .1), ear_floor=.855,
    lip=[(0, -.79, .608), (.03, -.775, .604), (.045, -.74, .600), (.052, -.70, .607), (.055, -.655, .615)], mouth_z=.61, brow_z=.74, muzzle_front=.35, mane=None, paw_top=.10, pads=True, squint=.16, horn=(.075, -.545, .895))
ALL["bear"] = BEAR
