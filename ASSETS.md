# Where the shapes come from

Every sculpted part is listed in `static/assets3d/credits.json`, which the download reads. Same list for people:

| Source | Author | Licence | Parts |
|---|---|---|---|
| [Fennec Fox](https://sketchfab.com/3d-models/fennec-fox-32bdd73dbf4949c28e56fe350d036033) | yanix | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | barrel_canine, fore_canine, head_canine, hind_canine, tail_canine, trunk_canine |
| [Free strong lioness - 4k](https://sketchfab.com/3d-models/free-strong-lioness-4k-84d56e6cfcf247cb8fe468312f371677) | Pedro B. Goulart | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | barrel_feline, fore_feline, head_feline, hind_feline, tail_feline, trunk_feline |
| [deer_full body](https://sketchfab.com/3d-models/deer-full-body-2205809f7e61444db62640b2d02c89f3) | zcxsad1 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | antler, barrel_ungulate, fore_ungulate, head_ungulate, hind_ungulate, tail_ungulate, trunk_ungulate |
| [FREE Horse 3D model](https://sketchfab.com/3d-models/free-horse-3d-model-e4ebd72418bb4256b04d0adca6324cdd) | DinoReplicas | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | barrel_equine, fore_equine, head_equine, hind_equine, tail_equine, trunk_equine |
| [Sculpting Shack - Bear](https://sketchfab.com/3d-models/sculpting-shack-bear-9501ebf9f3f54176a7d2863b6f912be7) | Pat Crandley | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | barrel_bear, fore_bear, head_bear, hind_bear, tail_bear, trunk_bear |
| [MakeHuman base mesh](https://github.com/makehumancommunity/makehuman) | The MakeHuman community | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | bust_human, bust_woman, fore_human, fore_woman, head_human, head_woman, hind_human, hind_woman, trunk_human, trunk_woman |
| [Barn owl](https://sketchfab.com/3d-models/barn-owl-0e65de5934db4f0eae02835ba7227dcc) | Virtual Museums of Małopolska | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | head_owl, trunk_owl |
| [Octopus Tentacle](https://sketchfab.com/3d-models/octopus-tentacle-3227ddffbf3c4ade8825df70ccc17f2e) | Daniel Gryningstjerna | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | arm_octopus |

All were modified: re-meshed, cut into parts, reshaped, re-posed, joined and re-coloured.

Made by this project, no outside source (animals that live in water): `tools/assets/waters.py` sculpts from cross-sections `head_angler`, `head_crab`, `head_dolphin`, `head_eel`, `head_fish`, `head_hammerhead`, `head_jelly`, `head_lobster`, `head_manta`, `head_orca`, `head_puffer`, `head_ray`, `head_seahorse`, `head_seal`, `head_shark`, `head_squid`, `head_whale`, `tail_lobster`, `trunk_angler`, `trunk_crab`, `trunk_dolphin`, `trunk_eel`, `trunk_fish`, `trunk_goldfish`, `trunk_jelly`, `trunk_lobster`, `trunk_puffer`, `trunk_ray`, `trunk_seahorse`, `trunk_shark`, `trunk_squid`, `trunk_whale`, and `arm_pincer`; `tools/assets/kin.py` sculpts `head_ape`, `head_bovine` and `head_pig` the same way; `tools/assets/beasts.py bare` makes `head_elephant_bare`, the face of an elephant without its trunk. Fins, feelers, lures, arms of a squid and threads of a jellyfish are grown while the body is built (`static/forge3d/assembly/fins.js`, `feelers.js`).

Made by this project, no outside source: the insects, frogs, chameleons, axolotls, snails and octopus bodies, the heads and feet of birds and bats, and the bodies nobody has seen (stilt, lantern, prism, maw, coral). Code models them while the creature is built: `static/forge3d/assembly/registry.js` lists them.

Made by this project, no outside source: `tentacle`, `flipper`, `stalk`, `head_dinosaur` (`tools/assets/sculpt.py` sculpts the dinosaur head), `trunk_arachnid`, `barrel_arachnid`, `head_arachnid`, `fore_arthropod` and `arm_pincer` (`tools/assets/arthropods.py` sculpts the hard-bodied animals), `head_serpent`, `head_crocodile`, `head_turtle`, `head_elephant`, `trunk_serpent`, `trunk_turtle`, `trunk_penguin`, `arm_trunk`, `arm_snout`, `arm_ear` and `trunk_shell` (`tools/assets/beasts.py`) and the wings, horns, antlers and sting (`static/forge3d/skin/extras.js`).

`head_owl` is the barn owl scan with a new face, also from `tools/assets/sculpt.py`. The page loads the light copies in `static/assets3d/lite`, made by `node tools/assets/lite.mjs`.

## Photographs used only by High

Loaded only when somebody chooses High, one sky and one ground at a time. All from [Poly Haven](https://polyhaven.com), all [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/); changed here: the sun turned down, the brightness evened, the horizon veiled, the ground tinted.

| File | Poly Haven asset |
| --- | --- |
| env/meadow.hdr | Meadow |
| env/near_the_river_01.hdr | Near The River 01 |
| env/goegap.hdr | Goegap |
| env/snowy_forest_path_01.hdr | Snowy Forest Path 01 |
| env/kiara_7_late-afternoon.hdr | Kiara 7 Late-Afternoon |
| ground/snow.jpg | snow_02 |
| ground/leaves.jpg | brown_mud_leaves_01 |
| ground/mud.jpg | brown_mud_03 |
| ground/sand.jpg | sandy_gravel_02 |
| ground/rock.jpg | rocks_ground_02 |

[three.js](https://threejs.org) r188 (`static/vendor/three`, MIT licence) draws High. Its parts are unpacked by [meshoptimizer](https://github.com/zeux/meshoptimizer), Copyright 2016-2026 Arseny Kapoulkine, MIT licence, whose text stands beside the file.

## Letters

[Bricolage Grotesque](https://github.com/ateliertriay/bricolage), Copyright 2022 The Bricolage Grotesque Project Authors, [SIL Open Font License 1.1](https://openfontlicense.org). Latin subset, unchanged. The licence stands next to the file in `static/ui/fonts`.

## May all of this be published?

Yes. The licences of the seven models were checked again at their source on 23 December 2026.

- **The code** and the shapes made by this project: [MIT](LICENSE).
- **CC0** (MakeHuman, the barn owl, Poly Haven) asks for nothing.
- **CC BY 4.0** (the other scans) asks for the author, the source, the licence and a note that it was changed. All four are above, in `static/assets3d/credits.json`, in the page's credits and inside every downloaded creature. The MIT licence of this project does not replace it: whoever passes these parts on keeps the credits.
- **MIT and the Open Font License** ask that their text stays with the files, and it does.
- **Facts from Wikipedia**: the measurements in `backend/species.json` and the sentences quoted in `tools/species` come from Wikipedia pages and stay under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each one names its page and revision.
- **Pictures** in `static/parts`, `static/gallery` and `docs` are drawn by this app from the parts above, so the same credits hold for them.
- **Sounds and music** are computed in the browser (`static/sound`). There are no sound files.

- **Icons, the tab icon and the link preview** were drawn for this project. On 23 December 2026 all their lines were compared with nine well-known icon sets (Lucide, Feather, Tabler, Heroicons, Iconoir, Phosphor, Bootstrap, Remix and Ionicons): none is the same.

Jev is a product of TypeSafe. This is an independent project, not affiliated with TypeSafe.
