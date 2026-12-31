# The questions Jev is asked

Written by `tools/docs/questions.py` from the code that asks them (`backend/questions.py`, `backend/edits.py`); `tests/test_docs.py` fails when this file and that code differ. Do not edit it by hand: `python tools/docs/questions.py > docs/questions.md`. Who decides what: [ARCHITECTURE.md](../ARCHITECTURE.md).

- All questions of one round go out in one call. A round that has nothing to ask makes no call.
- Which questions of a round are asked depends on the answers before it, so no creature gets all of them.
- A question with a single possible answer is not asked. The tree shows it as a code rule.
- Questions in several wordings get the options in another order each time. The average of the answers counts.
- *italics* stand for words that code fills in. Options from the library are named by their file, so the file says what is on offer today.
- A yes or no question is sent to Jev as `noul`, every other one as `choice`.

## Round 1: What is asked for

Jev reads: `description`.

**`kind`** · 2 wordings

> Somebody reads `description` and draws the one it speaks of. What must the drawing show?
>
> *also:* Going by what somebody would draw after reading `description`, what does it ask for?

Options: "An animal of a kind people know, also when somebody's grandmother, boss or neighbour is said to be one, one that has a human job, a toy or a machine in the shape of such an animal, one that is made of another material, such as glass or wood, or one that is only described and has to be guessed" / "A person, also one with a strange job, a story, a fear or magic powers" / "A being everybody knows from tales, such as a dragon, a ghost or a troll" / "One body with parts of two or more different animals or people" / "A living being of a kind nobody has ever seen or named" / "A thing, a plant, food, a machine or a building, also when it walks, talks, wants or holds something, and when somebody or something is in it or on it" / "A feeling, a thought, a time, a place or an event, which has no body of its own".

**`tells`** · 1 wording

> Does `description` tell something about the creature that nobody can see on its body: a trouble, a wish, a fear, a job, a habit or a story?

Options: "Yes: it tells such a thing" / "No: it only says what it is, what it looks like or where it is".

**`riddle`** · 1 wording

> Does one have to know a story, an event, a famous name, a book, a saying or a symbol to tell which animal, person or being `description` speaks of?

Options: "Yes: it is a certain one that people know, and the words do not say which kind of animal or person it is" / "No: the words say which kind of animal, person or thing it is, or they mean no certain one".

**`who`** · 2 wordings

> `description` is a riddle about one creature that people know from history, science, a fable, a film, a book, a saying or a symbol. Who is it? Not somebody it beats, meets, serves, frightens or belongs to.
>
> *also:* Remember who did or suffered what `description` tells, or what people call by that name. Words such as mother, hero, passenger, messenger, companion or celebrity may well mean an animal. Which animal, person or being is the answer?

Options: "Nobody that people know, or no creature at all" / entries of `library/meant.json` and the names in `library/groups.json`

**`group_1`** · 1 wording

> To which kind belongs the first animal or person that `description` names? A trunk, a beak or a shell names none. Only when no animal and no person is named, as in a riddle: which kind is meant?

Options: "None: it is no animal and no person. Also when one is only met, hunted, eaten, feared or guarded by it" / entries of `library/groups.json`

**`group_2`** · 1 wording

> Which kind is the second animal or person that gives the creature in `description` a part of its body, even if it is of the same kind as another one? "Fox tail" names a fox.

Options: "There is no second one. Also when another one is only met, owned, ridden, hunted, eaten or feared, and when only a part is mentioned, such as wings or horns, and not whose it is" / entries of `library/groups.json`

**`group_3`** · 1 wording

> Which kind is the third animal or person that gives the creature in `description` a part of its body, even if it is of the same kind as another one? "Fox tail" names a fox.

Options: "There is no third one. Also when another one is only met, owned, ridden, hunted, eaten or feared, and when only a part is mentioned, such as wings or horns, and not whose it is" / entries of `library/groups.json`

**`purpose`** · 3 wordings

> What is the creature in `description` there to do?
>
> *also:* If the creature in `description` were alive, what would it do all day long?
>
> *also:* Which task fits the words of `description` best?

Options: entries of `library/purposes.json`

**`feeling`** · 3 wordings

> How should people feel when they meet the creature in `description`?
>
> *also:* Somebody turns a corner and stands before the creature in `description`. What do they feel?
>
> *also:* Which feeling lies in the words of `description`?

Options: entries of `library/feelings.json`

**`feature`** · 3 wordings

> What about the creature in `description` should nobody forget?
>
> *also:* What would people tell others first after they have met the creature in `description`?
>
> *also:* What would a drawing of the creature in `description` have to show above all?

Options: entries of `library/features.json`

**`believable`** · 3 wordings

> What must people believe about the creature in `description`?
>
> *also:* What would people have to think of the creature in `description`, or else it would be the wrong one?
>
> *also:* Which of these is most true of what `description` speaks of?

Options: entries of `library/beliefs.json`

**`speaks_head` … one each for: head, muzzle, beak, trunk, tusks, eyes, ears, horns, mane, neck, body, belly, legs, feet, tail, wings, shell, fin, back, coat, clothes** · 1 wording

> Does `description` itself say anything about the creature's *part*?

Options: "No: these words do not mention this part" / "Yes: that it has this part, or what it is like" / "Yes: that it does not have this part".

**`speaks_arms`** · 1 wording

> Does `description` itself say anything about the creature's arms, hands, tentacles, or the pincers of a crab or a scorpion (paws, claws, hooves and feet that an animal walks on are its feet, not these)?

Options: "No: these words do not mention this part" / "Yes: that it has this part, or what it is like" / "Yes: that it does not have this part".

**`flies`** · 1 wording

> Does `description` itself say that the creature is flying, or can fly?

Options: "No: these words do not say so, even when its kind can fly by nature" / "Yes: it flies, hovers, soars or is up in the air".

**`number_1` … one each for: 1, 2** · 1 wording

> What does "*number*" count in `description`?

Options: The parts that can be counted (`library/parts.json`) / "Something else, or nothing".


## Round 2: How it lives

Jev reads: `description`, `creature.it_is_there_to`, `creature.people_should_feel`, `creature.nobody_should_forget`, `creature.people_must_believe`.

**`animal_1`** · 1 wording

> Which of these is the first animal or person that the creature in `description` is or is made from, or the most usual kind of it, or else the one most like it?

Options: The members of the group that won, with a close second group (`library/groups.json`).

**`animal_1_same`** · 1 wording

> Is the first animal or person of `description` really one of these: *the members of that group*?

Options: "Yes, by this name or by a more general one" / "No, it is another one".

**`colour_head` … one each for: head, muzzle, beak, trunk, tusks, eyes, ears, horns, mane, neck, body, belly, arms, legs, tail, wings, shell, fin, back, coat, clothes** · 1 wording

> Which colour does `description` give to the creature's *part*?

Options: "`description` does not say which colour, or it gives a colour only to clothes or to a thing that the creature wears or holds, or only to its hair, beard, moustache, eyes, ears or nose" / entries of `library/colours.json`

**`made_head` … one each for: head, muzzle, beak, trunk, tusks, eyes, ears, horns, mane, neck, body, belly, arms, legs, feet, tail, wings, shell, fin, back, coat** · 1 wording

> What does `description` say the creature's *part* is made of, covered with or overgrown with?

Options: "`description` does not say what it is made of, or it speaks only of hair, a beard or a moustache" / entries of `library/skins.json` and `library/growths.json`

**`size_head` … one each for: head, muzzle, beak, tusks, eyes, ears, horns, belly, feet, wings, shell, fin, back** · 1 wording

> How *big/long* does `description` say the creature's *part* is?

Options: "`description` does not say how big" / "Small" / "Big" / "Very big".

**`kind_head` … one each for: head, eyes, crown, neck, arms, legs, tail, back** · 1 wording

> Every animal and person has the *part* of its own kind. Does `description` say that this creature has another one instead, and which of these is it?

Options: "Its own: `description` says nothing else, or only how it feels, what it does with it, or its colour, size, hair or age" / the shapes of this part that can sit on the body (the `library/*.json` of the part).

**`size_trunk` … one each for: trunk, mane, neck, body, arms, legs, tail, coat** · 1 wording

> How *big/long* does `description` say the creature's *part* is?

Options: "`description` does not say how long" / "Short" / "Long" / "Very long".

**`colour_feet`** · 1 wording

> Which colour does `description` give to the creature's feet, paws, hooves or a bird's talons: what it stands on, or to the socks or shoes on them?

Options: "`description` does not say which colour, or it gives a colour only to other clothes or to a thing that the creature wears or holds" / entries of `library/colours.json`

**`named_colour`** · 1 wording

> Which colour is named in `description` for the creature, even if only inside the name of its kind?

Options: "No colour is named, or only one of clothes or of a thing" / entries of `library/colours.json`

**`pattern_coat`** · 1 wording

> Which pattern does `description` itself give to the creature's coat?

Options: "`description` does not say which pattern, or it is the one its kind has by nature" / entries of `library/patterns.json`

**`pattern_colour`** · 1 wording

> Which colour does `description` give to the creature's spots or stripes?

Options: "`description` names no colour for spots or stripes" / entries of `library/colours.json`

**`stands`** · 3 wordings

> How should `creature` hold itself up, to do what it is there for?
>
> *also:* Think of what `description` is about, as a living body. How does it stand there?
>
> *also:* In which of these ways would `creature` make people feel what they should feel?

Options: entries of what `library/bodies.json` says in `stands`

**`moves`** · 1 wording

> How should `creature` get from place to place?

Options: entries of what `library/bodies.json` says in `moves`

**`size`** · 1 wording

> How big is `creature`?

Options: entries of `library/sizes.json`

**`weight`** · 1 wording

> How heavily is `creature` built?

Options: entries of `library/weights.json`

**`senses`** · 1 wording

> How should `creature` notice what happens around it?

Options: entries of what `library/bodies.json` says in `senses`

**`animal_1_same`** · 1 wording

> Is the first animal or person of `description` really one of these: *the members of that group*?

Options: "Yes, by this name or by a more general one" / "No, it is another one".

**`stance`** · 1 wording

> Do the words of `description` themselves say how the creature holds itself up, other than its kind does by nature?

Options: "No: they do not say it, or it is the natural way of its kind" / entries of what `library/bodies.json` says in `stands`

**`age`** · 1 wording

> How old does `creature` look?

Options: entries of `library/ages.json`

**`temper`** · 1 wording

> Which temper does `creature` have?

Options: entries of `library/tempers.json`

**`voice`** · 1 wording

> Which voice does `creature` have?

Options: entries of `library/voices.json`

**`movement`** · 1 wording

> How does `creature` carry itself when it moves?

Options: entries of `library/movements.json`

**`dance`** · 1 wording

> If `creature` had to dance, which dance would be most like it?

Options: entries of `library/dances.json`

**`habitat`** · 1 wording

> Where is `creature` at home?

Options: entries of `library/habitats.json`

**`expression`** · 1 wording

> Do the words of `description` themselves say what the animal feels or does with its face right now? If so, which face does it make?

Options: "The words say nothing about it: the calm face that its kind has by nature" / entries of `library/expressions.json`

**`usual_size`** · 1 wording

> Does `description` say how big the creature is as a whole, against others of its kind?

Options: "No" / "Smaller than usual" / "Bigger than usual" / "Many times bigger than usual".

**`usual_weight`** · 1 wording

> Does `description` say how heavily the creature is built, against others of its kind?

Options: "No" / "Thinner than usual" / "Heavier or stronger than usual".

**`outfit`** · 1 wording

> If `creature` wears clothes, which clothes would it wear, thinking of what `description` says it is and does?

Options: entries of `library/garments.json`

**`outfit_stuff`** · 1 wording

> If `creature` wears clothes, what are they made of, thinking of what `description` says it is and does?

Options: "Plain woven cloth" / "Leather" / "Silk, with a soft shine" / "Metal".

**`worn_head` … one each for: head, face, neck, body, hand** · 1 wording

> What does `creature` *do*? What `description` names counts first. Otherwise, is there something that those like it really use nearly every day for what `description` says they are or do, and that is hardly ever seen on others?

Options: "Nothing: `description` names nothing of this kind, and those like it have nothing there or something else each time" / "A knight's steel helmet with a red plume, to protect its head in a fight" / "A tall black top hat, to look important at a great occasion" / "A round black bowler hat, to look proper and respectable" / "A soft flat cap with a short peak, to keep off the weather at work" / "A golden crown set with jewels, to show that it rules" / "A striped paper party hat with a tuft on top, to celebrate" / "A tall pointed wizard's hat with a wide brim and little stars, to work magic" / "A gnome's soft pointed felt cap with a rolled rim, its tip hanging down, to keep its ears warm at home" / "A tall white chef's hat with a puffed top, to cook" / "A yellow plastic hard hat, to protect its head at work" / "Big headphones over the head, to listen to music" / "A three-cornered hat with a gold edge, to command at sea" / "A cloth tied tight over the head, to keep hair and sweat out of the eyes" / "A soft flat beret, worn to one side, to look like an artist" / "A headset with a little microphone before the mouth, to talk and listen while the hands work" / "A round glass space helmet on a white collar, to breathe where there is no air" / "A white wig with rows of rolled curls, to look like the law itself".

**`names_head` … one each for: head, face, neck, body, hand** · 1 wording

> Does `description` itself say that the creature has something to *do*?

Options: "Yes: `description` names such a thing, whatever kind it is" / "No: `description` names nothing of the kind".

**`beyond`** · 1 wording

> The creature in `description` can get all parts of animals and people, any colour and material, clothes, plants, ice, fire, light, and: knight's helmet, top hat, bowler, flat cap, crown, party hat, wizard's hat, pointed cap, chef's hat, hard hat, headphones, dark glasses, round glasses, monocle, moustache, bow tie, tie, scarf, medal, walking stick, wrench, fishing rod, rolled fire hose, umbrella, lantern, briefcase, eye patch, three-cornered hat, bandana, beret, headset, space helmet, judge's wig, stethoscope, sash, sword, cape, backpack, magnifying glass, bucket, book, alarm clock, phone, cup, letter, balloon, bunch of flowers. Which word of `description` names an object that an artist would have to draw on the creature or in its hands, and that is not among these?

Options: "None: everything it should have can be made, or the words only tell what it is, does, feels, likes or where it lives" / ""thing"" / ""two"".

**`on_it`** · 1 wording

> Does `description` itself say that an object is on the creature: that it wears it, holds it, carries it, plays or uses it, rides on it, or has it in place of a part of its body?

Options: "Yes: the object is on the creature, as in a robe, a lamp in its hand, or keys for teeth" / "No: `description` names no object, or only one that it wants, waits for, makes, takes, guards, sees, uses at its work, or is".

**`closest`** · 1 wording

> If `description` gives the creature an object that is not in this list, which thing of the list is most like that object and used for the same, so that people would still see what is meant?

Options: "Nothing in this list is like it" / "Knight's helmet" / "Top hat" / "Bowler" / "Flat cap" / "Crown" / "Party hat" / "Wizard's hat" / "Pointed cap" / "Chef's hat" / "Hard hat" / "Headphones" / "Dark glasses" / "Round glasses" / "Monocle" / "Moustache" / "Bow tie" / "Tie" / "Scarf" / "Medal" / "Walking stick" / "Wrench" / "Fishing rod" / "Rolled fire hose" / "Umbrella" / "Lantern" / "Briefcase" / "Eye patch" / "Three-cornered hat" / "Bandana" / "Beret" / "Headset" / "Space helmet" / "Judge's wig" / "Stethoscope" / "Sash" / "Sword" / "Cape" / "Backpack" / "Magnifying glass" / "Bucket" / "Book" / "Alarm clock" / "Phone" / "Cup" / "Letter" / "Balloon" / "Bunch of flowers".

**`in_place`** · 1 wording

> Is there an object in `description` that takes the place of a part of the creature's body? Of which part?

Options: "No: no object stands in place of a part" / "In place of its head or face" / "In place of its snout, mouth or nose" / "In place of its beak" / "In place of its trunk, the long nose of an elephant" / "In place of its tusks" / "In place of its eyes" / "In place of its ears" / "In place of its horns, antlers or feelers" / "In place of its mane or the hair on its head" / "In place of its neck or throat" / "In place of its body, from chest to hips" / "In place of its belly" / "In place of its arms, hands or tentacles, or the claws and pincers it grips with" / "In place of its legs" / "In place of its feet, paws, hooves or a bird's talons: what it stands on" / "In place of its tail, or the sting at its end" / "In place of its wings" / "In place of its shell, hump or quills on its back" / "In place of its fins, flippers or a sail on its back" / "In place of its spikes, spines or plates along its back" / "In place of its fur, feathers or skin all over, or its colour or material as a whole" / "In place of its clothes".

**`tint_head` … one each for: head, neck, hand** · 1 wording

> If `creature` had a *thing*, which colour would it be?

Options: "The usual colour of such a thing" / entries of `library/colours.json`

**`name`** · 1 wording

> Which of these names fits `creature` best?

Options: 16 names that code draws from `library/names.json` (`backend/card.py`), the same ones for the same words.

**`rate_danger`** · 1 wording

> How dangerous would `creature` be to a person who meets it?

Options: "Not at all: a child could sit next to it" / "It might scratch or nip" / "Best kept at a distance" / "It could seriously hurt someone" / "Nobody would come back".

**`rate_cuddly`** · 1 wording

> How much would people want to cuddle `creature`?

Options: "Nobody would touch it" / "Only on a dare" / "A careful pat, perhaps" / "Most people would like to" / "Impossible to stop hugging it".

**`rate_lunch`** · 1 wording

> How likely is `creature` to steal someone's lunch?

Options: "It would never think of it" / "Only if starving" / "If nobody is looking" / "Very likely" / "The lunch is already gone".

**`rate_stare`** · 1 wording

> How well would `creature` do in a staring contest?

Options: "It looks away at once, or cannot see" / "It gets distracted quickly" / "It wins some" / "It wins most" / "It has never blinked".

**`rate_guest`** · 1 wording

> How much would `creature` damage a tidy living room in one evening?

Options: "It would leave it tidier" / "Some hair on the sofa" / "A broken vase" / "The furniture is gone" / "There is no living room any more".

**`animal_2`** · 1 wording

> Which of these is the second animal or person that the creature in `description` is or is made from, or the most usual kind of it, or else the one most like it?

Options: The members of the group that won, with a close second group (`library/groups.json`).

**`animal_2_same`** · 1 wording

> Is the second animal or person of `description` really one of these: *the members of that group*?

Options: "Yes, by this name or by a more general one" / "No, it is another one".

**`whose_head` … one each for: head, tail** · 1 wording

> Whose *part* does `description` give to the creature?

Options: "`description` does not say whose" / "That of the first animal or person it names" / "That of the second animal or person it names".

**`rest`** · 1 wording

> Does one animal or person of `description` have the whole body, except for single parts that come from another one?

Options: "No: they are mixed, crossed or half and half, or no part is named" / "Yes: the body is that of the first one, and the words name what comes from another" / "Yes: the body is that of the second one, and the words name what comes from another".

**`stands`** · 1 wording

> How does the creature in `description` hold itself up?

Options: entries of what `library/bodies.json` says in `stands`

**`thing`** · 2 wordings

> The thing in `description` comes to life. Which of these shapes is most like it, so that people see at once what it is?
>
> *also:* Somebody turns `description` into one single thing with a face. Which shape does that thing have?

Options: entries of `library/things.json`

**`stands`** · 1 wording

> If `description` were a living body, how would it hold itself up?

Options: entries of what `library/bodies.json` says in `stands`

**`kind_head` … one each for: head, eyes, crown, neck, arms, legs, tail, back** · 1 wording

> Which of these does `description` describe as the creature's *part*?

Options: "`description` does not say what it looks like, or it is none of these" / the shapes of this part that can sit on the body (the `library/*.json` of the part).

**`animal_1`** · 1 wording

> Think of the story, the event, the experiment, the saying or the symbol that `description` speaks of. Which of these is it about?

Options: The members of the group that won, with a close second group (`library/groups.json`).


## Round 3: Its body, and what each part is for

Jev reads: `description`, `creature.it_is_there_to`, `creature.people_should_feel`, `creature.nobody_should_forget`, `creature.people_must_believe`, `creature.how_it_stands`, `creature.how_it_moves`, `creature.how_it_notices_the_world`, `creature.how_big_it_is`, `creature.how_heavily_it_is_built`, `creature.it_is_made_from`, `it_is`.

**`body`** · 3 wordings

> Which of these bodies suits `creature` best?
>
> *also:* An artist turns `description` into one living body. In which of these would people recognise what it is about?
>
> *also:* Which of these bodies makes people feel and think what `description` is about?

Options: entries of `library/bodies.json`

**`job_head` … one each for: head, neck, eyes, mouth, crown, arms, legs, tail, back** · 1 wording

> What should the *part* of `creature` be able to do, above all?

Options: The jobs (`good_for`) that the shapes of this part can do (the `library/*.json` of the part), and "none at all" where a body can be without it.

**`colour`** · 1 wording

> Which colour covers most of the body of the animal in `description` in real life?

Options: entries of `library/colours.json`

**`second_colour`** · 1 wording

> Which other colour is the animal in `description` known for in real life: that of its spots, its stripes or its belly?

Options: entries of `library/colours.json`

**`pattern`** · 1 wording

> Which pattern does the animal in `description` have in real life?

Options: entries of `library/patterns.json`

**`skin`** · 1 wording

> What covers the body of the animal in `description` in real life?

Options: entries of `library/skins.json`

**`lacks_1`** · 1 wording

> What does the animal in `description` have that a *stand-in animal* does not have?

Options: "Nothing of these" / entries of `library/traits.json`

**`joined`** · 1 wording

> How are the animals or people in `description` joined into one body?

Options: "One half on top of another: the upper body of one rises from the lower body of another. Not for a single borrowed head, wing or tail" / "One body with whole parts exchanged, such as the head, the wings, the limbs or the tail. Each part is recognisably from one of them" / "Mixed all the way through: no single part is recognisably from one of them".

**`known_1` … one each for: 1, 2** · 1 wording

> Which part shows people at once that the creature in `description` is partly *the animal*?

Options: The parts this animal has: "Its *part*".

**`whose_head` … one each for: head, body, arms, legs, tail** · 1 wording

> Whose *part* should the creature in `description` have?

Options: "That of *the animal*" for each animal that has this part.

**`age`** · 1 wording

> How old does `creature` look?

Options: entries of `library/ages.json`

**`temper`** · 1 wording

> Which temper does `creature` have?

Options: entries of `library/tempers.json`

**`voice`** · 1 wording

> Which voice does `creature` have?

Options: entries of `library/voices.json`

**`movement`** · 1 wording

> How does `creature` carry itself when it moves?

Options: entries of `library/movements.json`

**`dance`** · 1 wording

> If `creature` had to dance, which dance would be most like it?

Options: entries of `library/dances.json`

**`habitat`** · 1 wording

> Where is `creature` at home?

Options: entries of `library/habitats.json`

**`expression`** · 1 wording

> Which face does `creature` make, in the situation it is in?

Options: "None: only the face that its kind has by nature" / entries of `library/expressions.json`

**`usual_size`** · 1 wording

> Does `description` say how tall the person is, next to others of the same kind?

Options: "No, it does not say" / "Short" / "Tall" / "Many times taller than anybody".

**`flesh`** · 1 wording

> Does `description` say how much flesh is on the person's body?

Options: "No, it does not say" / "Very thin: skin and bones" / "Slim or slender" / "Plump, chubby or stout" / "Fat, heavy, obese" / "Enormously fat".

**`strength`** · 1 wording

> Does `description` say how strong the person's body is?

Options: "No, it does not say" / "Weak or frail, without muscles" / "Athletic or fit" / "Muscular, strong or powerful" / "A bodybuilder or strongman: bulging muscles everywhere".

**`figure`** · 1 wording

> Does `description` say anything else about the build of the person?

Options: "No, it does not say" / "A big belly" / "Broad: wide shoulders and a wide chest" / "Narrow or lanky: a thin frame" / "Wide hips" / "Long legs" / "Short legs" / "Long arms" / "Hunched: a bent back" / "A big head" / "Big hands" / "Big feet".

**`years`** · 1 wording

> In any language, a girl, a boy or a kid is a child. Do the words of `description` say or clearly mean how old the person is?

Options: "No, it does not say" / "A baby, not yet two" / "A small child of about four" / "A child of about nine" / "A teenager" / "A young adult" / "A grown person" / "Middle-aged" / "Old" / "Very old" / "Two ages at once: the words call one person both a baby or a child and old".

**`sex`** · 1 wording

> In many languages the form of a word says it already: una enfermera, une danseuse and eine Lehrerin are women, un enfermero and un danseur are men. Does `description` say whether the person is a man or a woman, a boy or a girl?

Options: "No, it does not say" / "A man or a boy" / entries of the names in `library/groups.json`

**`known_skin`** · 1 wording

> Does `description` name one certain person, real or invented, whom many people know by sight? Which skin does that person have?

Options: The parts this animal has: "Its *part*".

**`known_flesh`** · 1 wording

> Does `description` name one certain person, real or invented, whom many people know by sight? How much flesh is on that person's body?

Options: The parts this animal has: "Its *part*".

**`known_height`** · 1 wording

> Does `description` name one certain person, real or invented, whom many people know by sight? How tall is that person?

Options: The parts this animal has: "Its *part*".

**`known_years`** · 1 wording

> Does `description` name one certain person, real or invented, whom many people know by sight? At which age do people picture that person?

Options: The parts this animal has: "Its *part*".

**`known_sex`** · 1 wording

> Does `description` name one certain person, real or invented, whom many people know by sight? Is that person a man or a woman?

Options: The parts this animal has: "Its *part*".

**`outfit`** · 1 wording

> If `creature` wears clothes, which clothes would it wear, thinking of what `description` says it is and does?

Options: entries of `library/garments.json`

**`outfit_stuff`** · 1 wording

> If `creature` wears clothes, what are they made of, thinking of what `description` says it is and does?

Options: "Plain woven cloth" / "Leather" / "Silk, with a soft shine" / "Metal".

**`garment`** · 1 wording

> Which colour should the clothes of `creature` have, thinking of what it does and where it lives?

Options: "Any colour would do: `description` tells of no work, place or custom that has a colour of its own" / entries of `library/colours.json`

**`worn_head` … one each for: head, face, neck, body, hand** · 1 wording

> What does `creature` *do*? What `description` names counts first. Otherwise, is there something that those like it really use nearly every day for what `description` says they are or do, and that is hardly ever seen on others?

Options: "Nothing: `description` names nothing of this kind, and those like it have nothing there or something else each time" / "A knight's steel helmet with a red plume, to protect its head in a fight" / "A tall black top hat, to look important at a great occasion" / "A round black bowler hat, to look proper and respectable" / "A soft flat cap with a short peak, to keep off the weather at work" / "A golden crown set with jewels, to show that it rules" / "A striped paper party hat with a tuft on top, to celebrate" / "A tall pointed wizard's hat with a wide brim and little stars, to work magic" / "A gnome's soft pointed felt cap with a rolled rim, its tip hanging down, to keep its ears warm at home" / "A tall white chef's hat with a puffed top, to cook" / "A yellow plastic hard hat, to protect its head at work" / "Big headphones over the head, to listen to music" / "A three-cornered hat with a gold edge, to command at sea" / "A cloth tied tight over the head, to keep hair and sweat out of the eyes" / "A soft flat beret, worn to one side, to look like an artist" / "A headset with a little microphone before the mouth, to talk and listen while the hands work" / "A round glass space helmet on a white collar, to breathe where there is no air" / "A white wig with rows of rolled curls, to look like the law itself".

**`names_head` … one each for: head, face, neck, body, hand** · 1 wording

> Does `description` itself say that the creature has something to *do*?

Options: "Yes: `description` names such a thing, whatever kind it is" / "No: `description` names nothing of the kind".

**`beyond`** · 1 wording

> The creature in `description` can get all parts of animals and people, any colour and material, clothes, plants, ice, fire, light, and: knight's helmet, top hat, bowler, flat cap, crown, party hat, wizard's hat, pointed cap, chef's hat, hard hat, headphones, dark glasses, round glasses, monocle, moustache, bow tie, tie, scarf, medal, walking stick, wrench, fishing rod, rolled fire hose, umbrella, lantern, briefcase, eye patch, three-cornered hat, bandana, beret, headset, space helmet, judge's wig, stethoscope, sash, sword, cape, backpack, magnifying glass, bucket, book, alarm clock, phone, cup, letter, balloon, bunch of flowers. Which word of `description` names an object that an artist would have to draw on the creature or in its hands, and that is not among these?

Options: "None: everything it should have can be made, or the words only tell what it is, does, feels, likes or where it lives" / ""thing"" / ""two"".

**`on_it`** · 1 wording

> Does `description` itself say that an object is on the creature: that it wears it, holds it, carries it, plays or uses it, rides on it, or has it in place of a part of its body?

Options: "Yes: the object is on the creature, as in a robe, a lamp in its hand, or keys for teeth" / "No: `description` names no object, or only one that it wants, waits for, makes, takes, guards, sees, uses at its work, or is".

**`closest`** · 1 wording

> If `description` gives the creature an object that is not in this list, which thing of the list is most like that object and used for the same, so that people would still see what is meant?

Options: "Nothing in this list is like it" / "Knight's helmet" / "Top hat" / "Bowler" / "Flat cap" / "Crown" / "Party hat" / "Wizard's hat" / "Pointed cap" / "Chef's hat" / "Hard hat" / "Headphones" / "Dark glasses" / "Round glasses" / "Monocle" / "Moustache" / "Bow tie" / "Tie" / "Scarf" / "Medal" / "Walking stick" / "Wrench" / "Fishing rod" / "Rolled fire hose" / "Umbrella" / "Lantern" / "Briefcase" / "Eye patch" / "Three-cornered hat" / "Bandana" / "Beret" / "Headset" / "Space helmet" / "Judge's wig" / "Stethoscope" / "Sash" / "Sword" / "Cape" / "Backpack" / "Magnifying glass" / "Bucket" / "Book" / "Alarm clock" / "Phone" / "Cup" / "Letter" / "Balloon" / "Bunch of flowers".

**`in_place`** · 1 wording

> Is there an object in `description` that takes the place of a part of the creature's body? Of which part?

Options: "No: no object stands in place of a part" / "In place of its head or face" / "In place of its tail, or the sting at its end".

**`clue`** · 1 wording

> `description` tells of a trouble, a wish, a job or a habit that nobody can see on the creature's body. A cartoonist who may not write a word adds one single thing to the creature, so that people guess it and smile. Which thing helps most?

Options: "Nothing of this helps: the body and the face say it already" / "Knight's helmet: makes people think of knights, battle, courage" / "Top hat: makes people think of wealth, ceremony, a stage magician" / "Bowler: makes people think of a clerk, old city streets, good manners" / "Flat cap: makes people think of honest work, the countryside, a grandfather" / "Crown: makes people think of kings and queens, power, winning" / "Party hat: makes people think of a birthday, a party, silliness" / "Wizard's hat: makes people think of wizards and witches, spells, old secrets" / "Pointed cap: makes people think of gnomes, winter evenings, a garden" / "Chef's hat: makes people think of a kitchen, food, a baker" / "Hard hat: makes people think of building sites, an engineer, digging" / "Headphones: makes people think of music, a disc jockey, being young" / "Dark glasses: makes people think of coolness, secrets, a bodyguard" / "Round glasses: makes people think of learning, teachers, old age" / "Monocle: makes people think of old money, a judge of things, disapproval" / "Moustache: makes people think of age, dignity, a disguise" / "Bow tie: makes people think of waiters, weddings, cleverness" / "Tie: makes people think of business, a promotion, rules" / "Scarf: makes people think of winter, comfort, a student" / "Medal: makes people think of victory, heroes, pride" / "Walking stick: makes people think of old age, a gentleman, long journeys" / "Wrench: makes people think of a mechanic, a plumber, engines" / "Fishing rod: makes people think of a fisherman, catching fish, bait" / "Rolled fire hose: makes people think of firefighters, water, rescue" / "Umbrella: makes people think of rain, caution, a city" / "Lantern: makes people think of night, a guide, a watchman" / "Briefcase: makes people think of an office, a lawyer, business" / "Eye patch: makes people think of a pirate, old fights, danger" / "Three-cornered hat: makes people think of a pirate captain, old sailing ships, highwaymen" / "Bandana: makes people think of a pirate, hard work, rebels" / "Beret: makes people think of painters, a quiet café, soldiers off duty" / "Headset: makes people think of a pilot, a call centre, a sports commentator" / "Space helmet: makes people think of astronauts, rockets, the moon" / "Judge's wig: makes people think of judges, a courtroom, old customs" / "Stethoscope: makes people think of doctors, nurses, a hospital" / "Sash: makes people think of pirates, a mayor, a dancer" / "Sword: makes people think of knights and pirates, a guard, adventure" / "Cape: makes people think of heroes, royalty, magic and night" / "Backpack: makes people think of a hiker, a schoolchild, an explorer" / "Magnifying glass: makes people think of a detective, clues, a collector" / "Bucket: makes people think of a gardener, cleaning, a farm" / "Book: makes people think of a teacher, a scholar, old stories" / "Alarm clock: makes people think of mornings, being late, waiting" / "Phone: makes people think of messages, being always reachable, today" / "Cup: makes people think of breakfast, a break, tired people" / "Letter: makes people think of post, an apology, bad or good news" / "Balloon: makes people think of a birthday, joy, childhood" / "Bunch of flowers: makes people think of love, a wedding, spring".

**`tint_head` … one each for: head, neck, hand** · 1 wording

> If `creature` had a *thing*, which colour would it be?

Options: "The usual colour of such a thing" / entries of `library/colours.json`

**`hair`** · 1 wording

> If `creature` has a human head, how is its hair, going by what `description` says it is and does?

Options: "No hair: a bare head" / entries of `library/hair.json`

**`beard`** · 1 wording

> If `creature` has a human head, does it have a beard?

Options: "No beard" / entries of `library/hair.json`

**`hair_colour`** · 1 wording

> If `creature` has a human head, which colour is its hair?

Options: "Dark brown" / "Light brown" / "Blond" / "Ginger" / "Auburn" / "Grey" / entries of `library/colours.json`

**`name`** · 1 wording

> Which of these names fits `creature` best?

Options: 16 names that code draws from `library/names.json` (`backend/card.py`), the same ones for the same words.

**`rate_danger`** · 1 wording

> How dangerous would `creature` be to a person who meets it?

Options: "Not at all: a child could sit next to it" / "It might scratch or nip" / "Best kept at a distance" / "It could seriously hurt someone" / "Nobody would come back".

**`rate_cuddly`** · 1 wording

> How much would people want to cuddle `creature`?

Options: "Nobody would touch it" / "Only on a dare" / "A careful pat, perhaps" / "Most people would like to" / "Impossible to stop hugging it".

**`rate_lunch`** · 1 wording

> How likely is `creature` to steal someone's lunch?

Options: "It would never think of it" / "Only if starving" / "If nobody is looking" / "Very likely" / "The lunch is already gone".

**`rate_stare`** · 1 wording

> How well would `creature` do in a staring contest?

Options: "It looks away at once, or cannot see" / "It gets distracted quickly" / "It wins some" / "It wins most" / "It has never blinked".

**`rate_guest`** · 1 wording

> How much would `creature` damage a tidy living room in one evening?

Options: "It would leave it tidier" / "Some hair on the sofa" / "A broken vase" / "The furniture is gone" / "There is no living room any more".

**`body`** · 1 wording

> Which body does it have?

Options: entries of `library/bodies.json`

**`skin`** · 1 wording

> What is the thing in `description` itself made of, so that people know it at once? Not the animals or people that are in it or that lend it a part.

Options: entries of `library/skins.json`

**`colour`** · 1 wording

> Which colour has most of the thing in `description`, or which one do people think of with it?

Options: entries of `library/colours.json`

**`second_colour`** · 1 wording

> Which second colour belongs to the thing in `description`?

Options: entries of `library/colours.json`

**`pattern`** · 1 wording

> Which pattern is on the thing in `description`?

Options: entries of `library/patterns.json`

**`growth`** · 2 wordings

> Is there something on the body of `creature` that a stranger would miss if it were left out? If so, what?
>
> *also:* Which of these does the body of `creature` need, so that a stranger does not miss something about it?

Options: entries of `library/growths.json`

**`machine_stature`** · 1 wording

> How is the machine in `description` built?

Options: the options of this place in `library/machines.json`.

**`machine_skull`** · 1 wording

> Which head suits the machine in `description` best?

Options: the options of this place in `library/machines.json`.

**`machine_neck`** · 1 wording

> How long is the neck of the machine in `description`?

Options: the options of this place in `library/machines.json`.

**`machine_lights`** · 1 wording

> The face of the machine in `description` is a dark window with lights in it that show what it feels. Which lights suit it best?

Options: the options of this place in `library/machines.json`.

**`machine_glow`** · 1 wording

> Which colour has the light in the eyes of the machine in `description`?

Options: the options of this place in `library/machines.json`.

**`machine_face`** · 1 wording

> What sits in the face of the machine in `description`, under its eyes?

Options: the options of this place in `library/machines.json`.

**`machine_crown`** · 1 wording

> What stands on top of the head of the machine in `description`?

Options: the options of this place in `library/machines.json`.

**`machine_sides`** · 1 wording

> What sits at the sides of the head of the machine in `description`, where others have ears?

Options: the options of this place in `library/machines.json`.

**`machine_sign`** · 1 wording

> Which raised sign does the machine in `description` wear on its forehead, if its words speak of one or clearly mean one?

Options: the options of this place in `library/machines.json`.

**`machine_chest`** · 1 wording

> Which body suits the machine in `description` best?

Options: the options of this place in `library/machines.json`.

**`machine_gauge`** · 1 wording

> What is on the chest of the machine in `description`?

Options: the options of this place in `library/machines.json`.

**`machine_pack`** · 1 wording

> What is on the back of the machine in `description`?

Options: the options of this place in `library/machines.json`.

**`machine_tail`** · 1 wording

> Which tail does the machine in `description` have?

Options: the options of this place in `library/machines.json`.

**`machine_ride`** · 1 wording

> What does the machine in `description` move on?

Options: the options of this place in `library/machines.json`.

**`machine_fingers`** · 1 wording

> Which hands does the machine in `description` need for what it does?

Options: the options of this place in `library/machines.json`.

**`machine_finish`** · 1 wording

> What does the surface of the machine in `description` look like?

Options: the options of this place in `library/machines.json`.

**`colour`** · 1 wording

> The machine in `description` gets a coat of paint. Which colour suits its character, its work or its story best, so that people remember it? The gray of bare metal only if `description` speaks of bare metal.

Options: entries of `library/colours.json`

**`second_colour`** · 1 wording

> The machine in `description` is painted in one colour. Which second colour do its boots, its belt and its small parts get, one that stands out and suits its character?

Options: entries of `library/colours.json`

**`worn_head` … one each for: head, face, neck, body, hand** · 1 wording

> What does `creature` *do*? What `description` names counts first. Otherwise, is there something that those like it really use nearly every day for what `description` says they are or do, and that is hardly ever seen on others? What is built into the machine itself, such as an aerial, horns, a key, a rocket or a sign, is not worn.

Options: "Nothing: `description` names nothing of this kind, and those like it have nothing there or something else each time" / "A knight's steel helmet with a red plume, to protect its head in a fight" / "A tall black top hat, to look important at a great occasion" / "A round black bowler hat, to look proper and respectable" / "A soft flat cap with a short peak, to keep off the weather at work" / "A golden crown set with jewels, to show that it rules" / "A striped paper party hat with a tuft on top, to celebrate" / "A tall pointed wizard's hat with a wide brim and little stars, to work magic" / "A gnome's soft pointed felt cap with a rolled rim, its tip hanging down, to keep its ears warm at home" / "A tall white chef's hat with a puffed top, to cook" / "A yellow plastic hard hat, to protect its head at work" / "Big headphones over the head, to listen to music" / "A three-cornered hat with a gold edge, to command at sea" / "A cloth tied tight over the head, to keep hair and sweat out of the eyes" / "A soft flat beret, worn to one side, to look like an artist" / "A headset with a little microphone before the mouth, to talk and listen while the hands work" / "A round glass space helmet on a white collar, to breathe where there is no air" / "A white wig with rows of rolled curls, to look like the law itself".

**`beyond`** · 1 wording

> The creature in `description` can get all parts of animals and people, any colour and material, clothes, plants, ice, fire, light, and: knight's helmet, top hat, bowler, flat cap, crown, party hat, wizard's hat, pointed cap, chef's hat, hard hat, headphones, dark glasses, round glasses, monocle, moustache, bow tie, tie, scarf, medal, walking stick, wrench, fishing rod, rolled fire hose, umbrella, lantern, briefcase, eye patch, three-cornered hat, bandana, beret, headset, space helmet, judge's wig, stethoscope, sash, sword, cape, backpack, magnifying glass, bucket, book, alarm clock, phone, cup, letter, balloon, bunch of flowers. Which word of `description` names an object that an artist would have to draw on the creature or in its hands, and that is not among these? It is a machine. These can be built into it, and are then neither worn nor missing: hooked beak; broad flat bill; long muzzle; long trunk made of rings; round flat nose; small round nose; big lower jaw full of teeth; one round shiny red nose; wide brush moustache; one springy wire; two springy wires; warning light in a cage; small dish; tall pointed tip of a rocket; big sun; one shining star; two tall upright ears; jet of water; tall round chimney; two wide branching antlers; one single long straight horn; propeller; glowing ring; light bulb in its socket; row of upright plates; two big round eyes in domes on top of its head; curved brass horn; big soft round ears; little flag of a letter box; two small bent horns; two fins; two round ears; two huge thin ears; two long ears; mane of plates all round its face; two big bolts; long flowing mane of bright cords; sun of many rays; shining star; rosette of loops; whale; ring; an eight lying on its side; square blocks piled up; flash of lightning; heart; cogwheel; moon; print of a paw; snowflake; leaf; drop of water or oil; note of music; crown; round dial; three signal lamps in a row; loudspeaker behind bars; face of a clock; round window; grille of upright bars; small screen; nine coloured buttons to press; big key to wind it up; two rocket tubes; one huge rocket; cape of thin plates; thick woolly collar round its neck; two wings of metal plates; two wings of skin; four long clear wings; high dome of plates; stiff needles all over its back; two dark panels; two bottles of gas; round shell winding into a spiral; four broad painted wings; thick tail of rings; cable; brush; tail of hard rings; long fall of loose cords; thin tail of many joints; long heavy tail; great wheel of long plates; tail of rings; stiff tail; small round woolly ball; screw of a ship; thick bushy tail; one big wheel; it floats in the air above a glowing ring; two legs; long body and the four legs of a horse; long body and the four legs of a lion; six thin legs; eight thin legs; two broad tracks; four wheels; eight long arms without bones; two thick fingers and a thumb; three round fingers and a thumb; four thin fingers and a thumb; hooves; two big pincers; broad paws; hook; two horseshoe magnets; two big round boxing gloves; two broad shovels; arms; pointed spiral drill.

Options: "None: everything it should have can be made, or the words only tell what it is, does, feels, likes or where it lives" / ""thing"" / ""two"".

**`colour_coat`** · 1 wording

> Which colour does everybody know the one in `description` for, or does its name tell, though others of its kind have another? `it_is` says which kind it is, and what such ones are known for in stories.

Options: "None: it looks like the others of its kind, or nobody knows its colour" / entries of `library/colours.json`


## Round 4: Shapes, surface and character

Jev reads: `description`, `creature.it_is_there_to`, `creature.people_should_feel`, `creature.nobody_should_forget`, `creature.people_must_believe`, `creature.how_it_stands`, `creature.how_it_moves`, `creature.how_it_notices_the_world`, `creature.how_big_it_is`, `creature.how_heavily_it_is_built`, `creature.its_body`.

**`shape_head` … one each for: head, neck, eyes, crown, legs, tail, back, arms** · 3 wordings

> The *part* of `creature` should above all *job*. Which of these does that best and suits `creature`?
>
> *also:* An artist turns `description` into a living body. Which *part* would tell people most about it?
>
> *also:* Which *part* would people remember, because it says what `description` is about?

Options: the shapes of this part that can sit on the body (the `library/*.json` of the part), and "none at all" where that is possible.

**`skin`** · 1 wording

> What should the body of `creature` be covered with or made of, so that people see what it is there for and feel what they should feel?

Options: entries of `library/skins.json`

**`colour`** · 1 wording

> Which colour should most of `creature` have, so that people feel what they should feel?

Options: entries of `library/colours.json`

**`second_colour`** · 1 wording

> Which second colour should `creature` have on its details, one that people remember?

Options: entries of `library/colours.json`

**`pattern`** · 1 wording

> Which pattern suits the body of `creature` best?

Options: entries of `library/patterns.json`

**`growth`** · 2 wordings

> Is there something on the body of `creature` that a stranger would miss if it were left out? If so, what?
>
> *also:* Which of these does the body of `creature` need, so that a stranger does not miss something about it?

Options: entries of `library/growths.json`

**`age`** · 1 wording

> How old does `creature` look?

Options: entries of `library/ages.json`

**`temper`** · 1 wording

> Which temper does `creature` have?

Options: entries of `library/tempers.json`

**`voice`** · 1 wording

> Which voice does `creature` have?

Options: entries of `library/voices.json`

**`movement`** · 1 wording

> How does `creature` carry itself when it moves?

Options: entries of `library/movements.json`

**`dance`** · 1 wording

> If `creature` had to dance, which dance would be most like it?

Options: entries of `library/dances.json`

**`habitat`** · 1 wording

> Where is `creature` at home?

Options: entries of `library/habitats.json`

**`expression`** · 1 wording

> Which face does `creature` make, in the situation it is in?

Options: "None: only the face that its kind has by nature" / entries of `library/expressions.json`

**`outfit`** · 1 wording

> If `creature` wears clothes, which clothes would it wear, thinking of what `description` says it is and does?

Options: entries of `library/garments.json`

**`outfit_stuff`** · 1 wording

> If `creature` wears clothes, what are they made of, thinking of what `description` says it is and does?

Options: "Plain woven cloth" / "Leather" / "Silk, with a soft shine" / "Metal".

**`hair`** · 1 wording

> If `creature` has a human head, how is its hair, going by what `description` says it is and does?

Options: "No hair: a bare head" / entries of `library/hair.json`

**`beard`** · 1 wording

> If `creature` has a human head, does it have a beard?

Options: "No beard" / entries of `library/hair.json`

**`hair_colour`** · 1 wording

> If `creature` has a human head, which colour is its hair?

Options: "Dark brown" / "Light brown" / "Blond" / "Ginger" / "Auburn" / "Grey" / entries of `library/colours.json`

**`usual_size`** · 1 wording

> Does `description` say how tall the person is, next to others of the same kind?

Options: "No, it does not say" / "Short" / "Tall" / "Many times taller than anybody".

**`flesh`** · 1 wording

> Does `description` say how much flesh is on the person's body?

Options: "No, it does not say" / "Very thin: skin and bones" / "Slim or slender" / "Plump, chubby or stout" / "Fat, heavy, obese" / "Enormously fat".

**`strength`** · 1 wording

> Does `description` say how strong the person's body is?

Options: "No, it does not say" / "Weak or frail, without muscles" / "Athletic or fit" / "Muscular, strong or powerful" / "A bodybuilder or strongman: bulging muscles everywhere".

**`figure`** · 1 wording

> Does `description` say anything else about the build of the person?

Options: "No, it does not say" / "A big belly" / "Broad: wide shoulders and a wide chest" / "Narrow or lanky: a thin frame" / "Wide hips" / "Long legs" / "Short legs" / "Long arms" / "Hunched: a bent back" / "A big head" / "Big hands" / "Big feet".

**`years`** · 1 wording

> In any language, a girl, a boy or a kid is a child. Do the words of `description` say or clearly mean how old the person is?

Options: "No, it does not say" / "A baby, not yet two" / "A small child of about four" / "A child of about nine" / "A teenager" / "A young adult" / "A grown person" / "Middle-aged" / "Old" / "Very old" / "Two ages at once: the words call one person both a baby or a child and old".

**`sex`** · 1 wording

> In many languages the form of a word says it already: una enfermera, une danseuse and eine Lehrerin are women, un enfermero and un danseur are men. Does `description` say whether the person is a man or a woman, a boy or a girl?

Options: "No, it does not say" / "A man or a boy" / entries of the names in `library/groups.json`

**`known_skin`** · 1 wording

> Does `description` name one certain person, real or invented, whom many people know by sight? Which skin does that person have?

Options: The parts this animal has: "Its *part*".

**`known_flesh`** · 1 wording

> Does `description` name one certain person, real or invented, whom many people know by sight? How much flesh is on that person's body?

Options: The parts this animal has: "Its *part*".

**`known_height`** · 1 wording

> Does `description` name one certain person, real or invented, whom many people know by sight? How tall is that person?

Options: The parts this animal has: "Its *part*".

**`known_years`** · 1 wording

> Does `description` name one certain person, real or invented, whom many people know by sight? At which age do people picture that person?

Options: The parts this animal has: "Its *part*".

**`known_sex`** · 1 wording

> Does `description` name one certain person, real or invented, whom many people know by sight? Is that person a man or a woman?

Options: The parts this animal has: "Its *part*".

**`name`** · 1 wording

> Which of these names fits `creature` best?

Options: 16 names that code draws from `library/names.json` (`backend/card.py`), the same ones for the same words.

**`rate_danger`** · 1 wording

> How dangerous would `creature` be to a person who meets it?

Options: "Not at all: a child could sit next to it" / "It might scratch or nip" / "Best kept at a distance" / "It could seriously hurt someone" / "Nobody would come back".

**`rate_cuddly`** · 1 wording

> How much would people want to cuddle `creature`?

Options: "Nobody would touch it" / "Only on a dare" / "A careful pat, perhaps" / "Most people would like to" / "Impossible to stop hugging it".

**`rate_lunch`** · 1 wording

> How likely is `creature` to steal someone's lunch?

Options: "It would never think of it" / "Only if starving" / "If nobody is looking" / "Very likely" / "The lunch is already gone".

**`rate_stare`** · 1 wording

> How well would `creature` do in a staring contest?

Options: "It looks away at once, or cannot see" / "It gets distracted quickly" / "It wins some" / "It wins most" / "It has never blinked".

**`rate_guest`** · 1 wording

> How much would `creature` damage a tidy living room in one evening?

Options: "It would leave it tidier" / "Some hair on the sofa" / "A broken vase" / "The furniture is gone" / "There is no living room any more".

**`other_head` … one each for: head, neck, eyes, crown, legs, tail, back** · 2 wordings

> Suppose `creature` had this body: "*body*". The *part* of `creature` should above all *job*. Which of these does that best and suits `creature`?
>
> *also:* Suppose `creature` had this body: "*body*". An artist turns `description` into a living body. Which *part* would tell people most about it?

Options: the shapes of this part that can sit on the body (the `library/*.json` of the part), and "none at all" where that is possible.

**`garment`** · 1 wording

> Which colour should the clothes of `creature` have, thinking of what it does and where it lives?

Options: entries of `library/colours.json`


## Round 5: Three complete designs

Jev reads: `description`, `creature.it_is_there_to`, `creature.people_should_feel`, `creature.nobody_should_forget`, `creature.people_must_believe`, `creature.how_it_stands`, `creature.how_it_moves`, `creature.how_it_notices_the_world`, `creature.how_big_it_is`, `creature.how_heavily_it_is_built`, `creature.its_size`, `creature.its_age`, `creature.its_temper`, `creature.where_it_lives`, `design_one`, `design_two`.

**`design`** · 3 wordings

> Which of these creatures comes closest to `description`, does what it is there for and makes people feel what they should?
>
> *also:* A stranger sees only one of these creatures. For which would they come closest to saying `description`?
>
> *also:* Which of these creatures would an artist be proud to call `description`?

Options: The up to three complete designs, each told in words from the library.

**`habitat_fits`** · 1 wording

> Does `creature` really belong in this place: "*where it is at home*"?

Options: "Yes" / "No, it belongs somewhere else".

**`worn_head` … one each for: head, face, neck, body, hand** · 1 wording

> What does `creature` *do*? What `description` names counts first. Otherwise, is there something that those like it really use nearly every day for what `description` says they are or do, and that is hardly ever seen on others?

Options: "Nothing: `description` names nothing of this kind, and those like it have nothing there or something else each time" / "A knight's steel helmet with a red plume, to protect its head in a fight" / "A tall black top hat, to look important at a great occasion" / "A round black bowler hat, to look proper and respectable" / "A soft flat cap with a short peak, to keep off the weather at work" / "A golden crown set with jewels, to show that it rules" / "A striped paper party hat with a tuft on top, to celebrate" / "A tall pointed wizard's hat with a wide brim and little stars, to work magic" / "A gnome's soft pointed felt cap with a rolled rim, its tip hanging down, to keep its ears warm at home" / "A tall white chef's hat with a puffed top, to cook" / "A yellow plastic hard hat, to protect its head at work" / "Big headphones over the head, to listen to music" / "A three-cornered hat with a gold edge, to command at sea" / "A cloth tied tight over the head, to keep hair and sweat out of the eyes" / "A soft flat beret, worn to one side, to look like an artist" / "A headset with a little microphone before the mouth, to talk and listen while the hands work" / "A round glass space helmet on a white collar, to breathe where there is no air" / "A white wig with rows of rolled curls, to look like the law itself".

**`names_head` … one each for: head, face, neck, body, hand** · 1 wording

> Does `description` itself say that the creature has something to *do*?

Options: "Yes: `description` names such a thing, whatever kind it is" / "No: `description` names nothing of the kind".

**`beyond`** · 1 wording

> The creature in `description` can get all parts of animals and people, any colour and material, clothes, plants, ice, fire, light, and: knight's helmet, top hat, bowler, flat cap, crown, party hat, wizard's hat, pointed cap, chef's hat, hard hat, headphones, dark glasses, round glasses, monocle, moustache, bow tie, tie, scarf, medal, walking stick, wrench, fishing rod, rolled fire hose, umbrella, lantern, briefcase, eye patch, three-cornered hat, bandana, beret, headset, space helmet, judge's wig, stethoscope, sash, sword, cape, backpack, magnifying glass, bucket, book, alarm clock, phone, cup, letter, balloon, bunch of flowers. Which word of `description` names an object that an artist would have to draw on the creature or in its hands, and that is not among these?

Options: "None: everything it should have can be made, or the words only tell what it is, does, feels, likes or where it lives" / ""thing"" / ""two"".

**`on_it`** · 1 wording

> Does `description` itself say that an object is on the creature: that it wears it, holds it, carries it, plays or uses it, rides on it, or has it in place of a part of its body?

Options: "Yes: the object is on the creature, as in a robe, a lamp in its hand, or keys for teeth" / "No: `description` names no object, or only one that it wants, waits for, makes, takes, guards, sees, uses at its work, or is".

**`closest`** · 1 wording

> If `description` gives the creature an object that is not in this list, which thing of the list is most like that object and used for the same, so that people would still see what is meant?

Options: "Nothing in this list is like it" / "Knight's helmet" / "Top hat" / "Bowler" / "Flat cap" / "Crown" / "Party hat" / "Wizard's hat" / "Pointed cap" / "Chef's hat" / "Hard hat" / "Headphones" / "Dark glasses" / "Round glasses" / "Monocle" / "Moustache" / "Bow tie" / "Tie" / "Scarf" / "Medal" / "Walking stick" / "Wrench" / "Fishing rod" / "Rolled fire hose" / "Umbrella" / "Lantern" / "Briefcase" / "Eye patch" / "Three-cornered hat" / "Bandana" / "Beret" / "Headset" / "Space helmet" / "Judge's wig" / "Stethoscope" / "Sash" / "Sword" / "Cape" / "Backpack" / "Magnifying glass" / "Bucket" / "Book" / "Alarm clock" / "Phone" / "Cup" / "Letter" / "Balloon" / "Bunch of flowers".

**`in_place`** · 1 wording

> Is there an object in `description` that takes the place of a part of the creature's body? Of which part?

Options: "No: no object stands in place of a part" / "In place of its head or face" / "In place of its snout, mouth or nose" / "In place of its beak" / "In place of its trunk, the long nose of an elephant" / "In place of its tusks" / "In place of its eyes" / "In place of its ears" / "In place of its horns, antlers or feelers" / "In place of its mane or the hair on its head" / "In place of its neck or throat" / "In place of its body, from chest to hips" / "In place of its belly" / "In place of its arms, hands or tentacles, or the claws and pincers it grips with" / "In place of its legs" / "In place of its feet, paws, hooves or a bird's talons: what it stands on" / "In place of its tail, or the sting at its end" / "In place of its wings" / "In place of its shell, hump or quills on its back" / "In place of its fins, flippers or a sail on its back" / "In place of its spikes, spines or plates along its back" / "In place of its fur, feathers or skin all over, or its colour or material as a whole" / "In place of its clothes".

**`clue`** · 1 wording

> `description` tells of a trouble, a wish, a job or a habit that nobody can see on the creature's body. A cartoonist who may not write a word adds one single thing to the creature, so that people guess it and smile. Which thing helps most?

Options: "Nothing of this helps: the body and the face say it already" / "Knight's helmet: makes people think of knights, battle, courage" / "Top hat: makes people think of wealth, ceremony, a stage magician" / "Bowler: makes people think of a clerk, old city streets, good manners" / "Flat cap: makes people think of honest work, the countryside, a grandfather" / "Crown: makes people think of kings and queens, power, winning" / "Party hat: makes people think of a birthday, a party, silliness" / "Wizard's hat: makes people think of wizards and witches, spells, old secrets" / "Pointed cap: makes people think of gnomes, winter evenings, a garden" / "Chef's hat: makes people think of a kitchen, food, a baker" / "Hard hat: makes people think of building sites, an engineer, digging" / "Headphones: makes people think of music, a disc jockey, being young" / "Dark glasses: makes people think of coolness, secrets, a bodyguard" / "Round glasses: makes people think of learning, teachers, old age" / "Monocle: makes people think of old money, a judge of things, disapproval" / "Moustache: makes people think of age, dignity, a disguise" / "Bow tie: makes people think of waiters, weddings, cleverness" / "Tie: makes people think of business, a promotion, rules" / "Scarf: makes people think of winter, comfort, a student" / "Medal: makes people think of victory, heroes, pride" / "Walking stick: makes people think of old age, a gentleman, long journeys" / "Wrench: makes people think of a mechanic, a plumber, engines" / "Fishing rod: makes people think of a fisherman, catching fish, bait" / "Rolled fire hose: makes people think of firefighters, water, rescue" / "Umbrella: makes people think of rain, caution, a city" / "Lantern: makes people think of night, a guide, a watchman" / "Briefcase: makes people think of an office, a lawyer, business" / "Eye patch: makes people think of a pirate, old fights, danger" / "Three-cornered hat: makes people think of a pirate captain, old sailing ships, highwaymen" / "Bandana: makes people think of a pirate, hard work, rebels" / "Beret: makes people think of painters, a quiet café, soldiers off duty" / "Headset: makes people think of a pilot, a call centre, a sports commentator" / "Space helmet: makes people think of astronauts, rockets, the moon" / "Judge's wig: makes people think of judges, a courtroom, old customs" / "Stethoscope: makes people think of doctors, nurses, a hospital" / "Sash: makes people think of pirates, a mayor, a dancer" / "Sword: makes people think of knights and pirates, a guard, adventure" / "Cape: makes people think of heroes, royalty, magic and night" / "Backpack: makes people think of a hiker, a schoolchild, an explorer" / "Magnifying glass: makes people think of a detective, clues, a collector" / "Bucket: makes people think of a gardener, cleaning, a farm" / "Book: makes people think of a teacher, a scholar, old stories" / "Alarm clock: makes people think of mornings, being late, waiting" / "Phone: makes people think of messages, being always reachable, today" / "Cup: makes people think of breakfast, a break, tired people" / "Letter: makes people think of post, an apology, bad or good news" / "Balloon: makes people think of a birthday, joy, childhood" / "Bunch of flowers: makes people think of love, a wedding, spring".

**`tint_head` … one each for: head, neck, hand** · 1 wording

> If `creature` had a *thing*, which colour would it be?

Options: "The usual colour of such a thing" / entries of `library/colours.json`

**`surprise`** · 2 wordings

> Which of these creatures is the most surprising one and still right for `description`?
>
> *also:* Which of these creatures would nobody have expected, although it says very well what `description` is about?

Options: The up to three complete designs, each told in words from the library.

**`against_one` … one each for: one, two** · 1 wording

> Look at `design_*n*`. Does one part of it go against what `description` is about, what it is there for or what people should feel?

Options: "No: everything goes together" / "Yes, *part*: *what it is*", one for each part of that design.


## Round 6: Does it hold together?

Jev reads: `description`, `creature.it_is_there_to`, `creature.people_should_feel`, `creature.nobody_should_forget`, `creature.people_must_believe`, `creature.how_it_stands`, `creature.how_big_it_is`, `creature.how_heavily_it_is_built`, `creature.its_size`, `creature.its_age`, `creature.its_temper`, `creature.where_it_lives`, `creature.what_it_looks_like`.

**`again_shape_head`** · 1 wording

> One thing about `creature` did not go with the rest: *that part*. Which of these goes best with everything else about it?

Options: The options that this part was chosen from in round 4.


## An edit

Jev reads: `request`, `creature_now`, `what_it_should_become`, `tapped_part`. `what_it_was_made_for`, `what_it_should_become` and `tapped_part` are there only when they are known.

### What your words touch

Asked for every edit.

**`has_head` … one each for: head, beak, eyes, ears, mane, back, legs, feet, arms, tail, wings, horns, trunk, tusks, shell, fin** · 1 wording

> After `request`, should the creature have *part*?

Options: "`request` does not mention head or face" / "Yes: `request` gives it this part, or says what this part should be like" / "No: `request` takes this part away".

**`has_muzzle` … one each for: muzzle, neck, body, belly** · 1 wording

> Does `request` speak of the creature's *part*?

Options: "No: `request` does not mention its snout, mouth or nose" / "Yes: it says what this part should be like" / "Yes: this part should be gone".

**`made_back`** · 1 wording

> What should the creature's spikes, spines or plates along its back be made of or covered with after `request`?

Options: "`request` names no material or covering for this part" / "Nothing any more: `request` takes off what grows or lies on it" / "What such an animal is naturally made of: `request` takes a material away" / entries of `library/skins.json` and `library/growths.json`

**`has_coat`** · 1 wording

> Does `request` speak of the whole creature, or of its fur, feathers or skin all over?

Options: "No: only of single parts, or of something else" / "Yes: of the whole creature or its whole coat" / "Yes: its fur or feathers should be gone".

**`whole`** · 1 wording

> Should the whole creature become another animal or person?

Options: "No: `request` is about a part, a colour, a material, a size, a feeling or a place" / "Yes: the first animal or person `request` names, whatever else it says" / "Yes: the second animal or person `request` names" / "Yes: a mixture of the two animals or persons `request` names".

**`first`** · 1 wording

> Which animal or person does `request` name first? When it is not in the list, which one has the body most like it?

Options: "`request` names no animal or person" / "A dwarf" / "A gnome" / "An elf" / "A giant" / "An ogre" / "A troll" / "A goblin" / "A fairy" / "A ghost or a spirit" / "A gorgon such as Medusa" / entries of the measured animals (`backend/species.json`) and the names in `library/groups.json`

**`second`** · 1 wording

> Which animal or person does `request` name second? When it is not in the list, which one has the body most like it?

Options: "`request` names no second animal or person" / "A dwarf" / "A gnome" / "An elf" / "A giant" / "An ogre" / "A troll" / "A goblin" / "A fairy" / "A ghost or a spirit" / "A gorgon such as Medusa" / entries of the measured animals (`backend/species.json`) and the names in `library/groups.json`

**`remake`** · 1 wording

> What does `request` do with the body of the creature as a whole?

Options: "Nothing like that: it is about a part such as its head, face, hands, legs or tail, about a colour, a covering, a size, a weight, a feeling, clothes or a place, or it names an animal, a person or a thing for all of it to become" / "It gives the whole creature another outline, named as a shape: round, square, flat, long, pointed, a star, a heart or the like" / "It gives it the body of an animal or a person that `request` names, and not a single part of one: "a horse's body"" / "It wants all of it to be different, new or something else, and leaves open what it should be".

**`scale`** · 1 wording

> How big should the creature as a whole be after `request`?

Options: "`request` says nothing about the size of the whole creature" / "A little bigger than now" / "Bigger than now" / "Much bigger than now, or several times as big" / "A little smaller than now" / "Smaller than now" / "Much smaller than now" / "Big" / "Very big or enormous" / "Small" / "Tiny, as small as a mouse or an insect" / "Gigantic, as big as a house or a mountain".

**`weight`** · 1 wording

> How fat, thin or strong should the creature be after `request`?

Options: "`request` says nothing about its weight or build" / "Thinner, leaner or bonier" / "Very thin" / "Heavier, fatter or rounder" / "Very fat" / "Stronger or more muscular".

**`age`** · 1 wording

> How old should the creature be after `request`?

Options: "`request` says nothing about its age" / entries of `library/ages.json`

**`pattern`** · 1 wording

> Which pattern should the creature have after `request`?

Options: "`request` says nothing about stripes, spots or a pattern" / entries of `library/patterns.json`

**`place`** · 1 wording

> Which of these comes closest to the place where the creature should stand after `request`?

Options: "`request` names no place, climate or season" / entries of `library/habitats.json`

**`skin_state`** · 1 wording

> In which condition should the creature's skin or coat be after `request`?

Options: "`request` says nothing about scars, wounds or water" / "Scarred or wounded" / "Wet or soaked" / "Dry again".

**`flies`** · 1 wording

> Should the creature be up in the air after `request`?

Options: "`request` says nothing about flying, hovering, taking off or landing" / "Yes: it should fly, hover, take off or be in the sky" / "No: it should land, come down or stop flying".

**`wearing`** · 1 wording

> After `request`, should what the creature wears on its head, face or neck, or holds in its hand, be another than now: a hat, a helmet, a crown, glasses, a moustache, a tie, a scarf, a medal, headphones, an umbrella, a bag? What it wears and holds now is in `creature_now`.

Options: "`request` does not speak of such a thing" / "Yes: `request` gives it such a thing, or says which one or which colour it should be" / "No: `request` takes such a thing away, or wants it put down or gone".

**`wears`** · 1 wording

> What should the creature wear on its body after `request`?

Options: "`request` does not speak of clothes; hats, glasses, socks, shoes and things in the hand do not count" / "Clothes, such as a shirt, a jacket, a dress, a robe or a cape" / "No clothes: `request` takes them off".

**`hair`** · 1 wording

> Which hair on its head should the creature have after `request`?

Options: "`request` does not speak of its hair" / "No hair" / entries of `library/hair.json`

**`beard`** · 1 wording

> Which beard should the creature have after `request`?

Options: "`request` does not speak of its beard" / "No beard" / entries of `library/hair.json`

**`hair_colour`** · 1 wording

> Which colour should the hair or beard of the creature be after `request`?

Options: "`request` names no colour for hair or beard" / "Grey" / "Light brown" / "Dark brown" / "Blond" / "Ginger" / "Auburn" / entries of `library/colours.json`

**`thing`** · 1 wording

> Does `request` ask for a thing that is neither a part of a body nor clothes, or for something inside its mouth? Which of these comes closest to it?

Options: "No: `request` asks for no such thing" / "Another thing, such as a sword, glasses, wheels or a bag: nothing here comes close" / entries of `library/stand_ins.json`

**`purpose`** · 1 wording

> After `request`, what should the creature be there to do?

Options: entries of `library/purposes.json`

**`feeling`** · 1 wording

> After `request`, how should people feel when they meet the creature?

Options: entries of `library/feelings.json`

**`feature`** · 1 wording

> After `request`, what about the creature should nobody forget?

Options: entries of `library/features.json`

**`believable`** · 1 wording

> After `request`, what must people believe about the creature?

Options: entries of `library/beliefs.json`

**`feeling_too`** · 1 wording

> Does `request` want two feelings at once, such as dangerous but still sweet? Which feeling should people have besides the strongest one?

Options: "No: `request` wants one feeling only" / entries of `library/feelings.json`

**`turns`** · 1 wording

> Does `request` say that the creature should become something? If so, can the creature in `creature_now` be that as it is, or does it take the body of another living thing?

Options: "No: `request` does not say what it should become or be" / "It can be that as it is: a job, a rank, a title, a trade or a character in a story, such as a sailor, a nurse, a mayor or a villain" / "It takes another body: another animal or kind of being, or a man instead of a woman or the other way round".

**`turns_again`** · 1 wording

> A costume designer and a sculptor read `request`. Whose work is it to turn the creature in `creature_now` into what it asks for?

Options: "The sculptor's: it asks for another animal, another kind of being or the other sex, so the body itself is made anew" / "The costume designer's: it asks for a calling, a position or a character, so the same one is dressed and equipped for it" / "Neither: `request` does not turn it into anybody".

**`reach`** · 1 wording

> How much of the creature in `creature_now` has to be swapped for another shape before people see what `request` asks for?

Options: "Nothing: its eyes, expression, colours, skin, size, temper or the place around it can show it" / "One part, such as its head, its horns, its legs or its tail" / "Several parts: it has to become clearly another shape".

**`about`** · 1 wording

> What is `request` about?

Options: "How the creature looks, feels, what it is, what it wears or where it is" / "Only what the creature does: how it moves, stands, sounds or behaves" / "Not about a creature at all".

**`first_fits`** · 1 wording

> Is the animal or person that `request` names first itself one of these: *every measured animal*, a human being?

Options: "Yes, or `request` names no first one" / "No: it is another kind of animal or being, and only similar to one of these".

**`second_fits`** · 1 wording

> Is the animal or person that `request` names second itself one of these: *every measured animal*, a human being?

Options: "Yes, or `request` names no second one" / "No: it is another kind of animal or being, and only similar to one of these".

**`open`** · 1 wording

> Does `request` leave open what should change? It does when it names a feeling, a character or a judgment (such as scarier, cuter, more royal or better), or only tells what has happened to the creature, where it goes, or what it has learned or found out, without saying what exactly should look different.

Options: "Yes: a feeling, a character, a judgment or an event, and what should change is left open" / "No: everything it asks for is a part, a number, a size, a colour, a material, an animal, an age, clothes, a place, or that it should fly or land".

**`fresh`** · 1 wording

> Is `request` a change to the creature in `creature_now`, or does it describe another creature altogether?

Options: "Another creature altogether: `request` reads as the whole description of a new one, with what it is and often what it does or where it lives, and does not speak of "it"" / "A change to this creature: a part, a look, a feeling, something that happened to it, or what it should turn into".


### How it should be

Asked about the parts and things the words touched. When the words leave open what should change, also which entry of the library shows it. When they give the creature a role, what tells that role.

**`count_head` … one each for: head, eyes, legs, arms, tail, wings, horns** · 1 wording

> How many *parts* should the creature have after `request`? What it has now is in `creature_now`.

Options: "`request` says nothing about their number" / "None" / "One" / "Two" / "Three" / "Four" / "Five" / "Six" / "Seven" / "Eight" / "Nine" / "Ten" / "Eleven" / "Twelve" / "More than twelve".

**`size_head` … one each for: head, muzzle, beak, eyes, ears, belly, back, feet, wings, horns, tusks, shell, fin** · 1 wording

> How *big/long* should the creature's *part* be after `request`?

Options: "`request` says nothing about how big this part should be" / "A little bigger than now" / "Bigger than now" / "Much bigger than now, or several times as big" / "A little smaller than now" / "Smaller than now" / "Much smaller than now" / "Big" / "Very big or enormous" / "Small or tiny".

**`whose_head` … one each for: head, muzzle, beak, eyes, ears, neck, mane, body, belly, back, legs, feet, arms, tail, wings, horns, trunk, tusks, shell, fin, coat** · 1 wording

> Whose *part* should the creature have after `request`?

Options: "`request` names no animal or person for it, or keeps its own" / "That of the first animal or person `request` names, also when only the kind is named, as in "cat ears" or "a human face"" / "That of the second animal or person `request` names" / "That of a third animal or person `request` names".

**`colour_head` … one each for: head, muzzle, beak, eyes, ears, neck, mane, body, belly, back, legs, feet, arms, tail, wings, horns, trunk, tusks, shell, fin, coat** · 1 wording

> Which colour should the creature's *part* have after `request`?

Options: "`request` says nothing about the colour of this part" / "A darker shade than now" / "A lighter or paler shade than now" / "Its natural colour again: `request` takes a colour away" / entries of `library/colours.json`

**`made_head` … one each for: head, muzzle, beak, eyes, ears, neck, mane, body, belly, legs, feet, arms, tail, wings, horns, trunk, tusks, shell, fin, coat** · 1 wording

> What should the creature's *part* be made of or covered with after `request`?

Options: "`request` names no material or covering for this part" / "Nothing any more: `request` takes off what grows or lies on it" / "What such an animal is naturally made of: `request` takes a material away" / entries of `library/skins.json` and `library/growths.json`

**`size_neck` … one each for: neck, mane, body, legs, arms, tail, trunk, coat** · 1 wording

> How *big/long* should the creature's *part* be after `request`?

Options: "`request` says nothing about how long this part should be" / "A little longer than now" / "Longer than now" / "Much longer than now, or several times as long" / "A little shorter than now" / "Shorter than now" / "Much shorter than now" / "Long" / "Very long or enormous" / "Short or tiny".

**`pattern_colour`** · 1 wording

> Which colour should the creature's stripes or spots have after `request`?

Options: "`request` names no colour for stripes or spots" / entries of `library/colours.json`

**`wears_colour`** · 1 wording

> Which colour should the creature's clothes have after `request`?

Options: "`request` names no colour for clothes, or only one for socks or shoes" / entries of `library/colours.json`

**`wears_kind`** · 1 wording

> Which kind of clothes should the creature wear after `request`?

Options: "`request` names no kind of clothes" / entries of `library/garments.json`

**`wears_stuff`** · 1 wording

> What should the creature's clothes be made of after `request`?

Options: "`request` does not say what clothes are made of" / "Plain woven cloth" / "Leather" / "Silk, with a soft shine" / "Metal".

**`kind_head` … one each for: head, neck, eyes, crown, arms, legs, tail, back** · 1 wording

> Which of these does `request` describe as the creature's *part*?

Options: "`request` does not say what it looks like, or it is none of these" / the shapes of this part that can sit on the body (the `library/*.json` of the part).

**`worn_add`** · 1 wording

> `request` speaks of something the creature should wear or hold. Which of these is it, or comes closest? When `request` does not say which kind, which one suits the creature in `creature_now` best? A thing it wears already is the answer only when `request` asks for that very thing in another colour.

Options: "Something else: `request` names a thing that none of these comes close to" / entries of `library/worn.json`

**`worn_tint`** · 1 wording

> Which colour should the thing on its head, face, neck or in its hand have after `request`?

Options: "`request` names no colour for it" / entries of `library/colours.json`

**`shape_head` … one each for: head, neck, eyes, crown, arms, legs, tail, back** · 1 wording

> The creature should become what `request` asks for, or show what has happened to it, as in `what_it_should_become`. Does its *part* have to change so that people see that, and to which of these?

Options: "Leave it as it is" / the shapes of this part that can sit on the body (the `library/*.json` of the part), and "none at all" where that is possible.

**`skin`** · 1 wording

> The creature should become what `request` asks for, or show what has happened to it, as in `what_it_should_become`. Does what covers its body have to change so that people see that, and to which of these?

Options: "Leave it as it is" / entries of `library/skins.json`

**`colour`** · 1 wording

> The creature should become what `request` asks for, or show what has happened to it, as in `what_it_should_become`. Does the main colour of its body have to change so that people see that, and to which of these?

Options: "Leave it as it is" / entries of `library/colours.json`

**`growth`** · 1 wording

> The creature should become what `request` asks for, or show what has happened to it, as in `what_it_should_become`. Does what grows on it have to change so that people see that, and to which of these?

Options: "Leave it as it is" / entries of `library/growths.json`

**`temper`** · 1 wording

> The creature should become what `request` asks for, or show what has happened to it, as in `what_it_should_become`. Does its temper have to change so that people see that, and to which of these?

Options: "Leave it as it is" / entries of `library/tempers.json`

**`habitat`** · 1 wording

> The creature should become what `request` asks for, or show what has happened to it, as in `what_it_should_become`. Does the place around it have to change so that people see that, and to which of these?

Options: "Leave it as it is" / entries of `library/habitats.json`

**`usual_size`** · 1 wording

> The creature should become what `request` asks for, or show what has happened to it, as in `what_it_should_become`. Does its size have to change so that people see that, and to which of these?

Options: "Leave it as it is" / "Smaller" / "Bigger" / "Many times bigger".

**`usual_weight`** · 1 wording

> The creature should become what `request` asks for, or show what has happened to it, as in `what_it_should_become`. Does its weight have to change so that people see that, and to which of these?

Options: "Leave it as it is" / "Thinner" / "Heavier and stronger".

**`temper_again`** · 1 wording

> Not how people feel, but the creature itself: once `request` is true of it or has been done to it, what does it feel, and how does it then hold itself and look at others?

Options: "Leave it as it is" / entries of `library/tempers.json`

**`cloth`** · 1 wording

> Which colour would make the creature's clothes what `request` asks for?

Options: entries of `library/colours.json`

**`expression`** · 1 wording

> Once `request` is true of the creature, or has been done to it: which face does it make?

Options: "Leave it as it is" / entries of `library/expressions.json`

**`worn`** · 1 wording

> The creature should become what `request` asks for, or show what has happened to it, as in `what_it_should_become`. Does what it wears on its head, face or neck, or holds in its hand have to change so that people see that, and to which of these?

Options: "Leave it as it is" / entries of `library/worn.json`

**`worn_off`** · 1 wording

> Which of the things the creature wears or holds should it lose after `request`?

Options: "All of them" / "None of these: `request` takes nothing away, or names a thing that it does not wear" / entries of `library/worn.json`

**`role_head` … one each for: head, back** · 1 wording

> `request` gives the creature in `creature_now` a role. It keeps its body and face. Which thing on its *part* would show people that role at once?

Options: "Nothing new on its head: people with this role are not known by such a thing" / entries of `library/worn.json`

**`role_face`** · 1 wording

> `request` gives the creature in `creature_now` a role. It keeps its body and face. Which thing on its face would show people that role at once?

Options: "Nothing new on its face: people with this role are not known by such a thing" / entries of `library/worn.json`

**`role_neck`** · 1 wording

> `request` gives the creature in `creature_now` a role. It keeps its body and face. Which thing at its neck would show people that role at once?

Options: "Nothing new at its neck: people with this role are not known by such a thing" / entries of `library/worn.json`

**`role_waist`** · 1 wording

> `request` gives the creature in `creature_now` a role. It keeps its body and face. Which thing at its waist would show people that role at once?

Options: "Nothing new at its waist: people with this role are not known by such a thing" / entries of `library/worn.json`

**`role_hand`** · 1 wording

> `request` gives the creature in `creature_now` a role. It keeps its body and face. Which thing in its hand would show people that role at once?

Options: "Nothing new in its hand: people with this role are not known by such a thing" / entries of `library/worn.json`

**`role_clothes`** · 1 wording

> `request` gives the creature in `creature_now` a role. It keeps its body and face. Which clothes would show people that role at once?

Options: "The clothes it has on, or none, as now" / entries of `library/garments.json`

**`role_cloth`** · 1 wording

> `request` gives the creature in `creature_now` a role. It keeps its body and face. Which colour do people expect the clothes of that role to have?

Options: "No colour in particular" / entries of `library/colours.json`

**`role_temper`** · 1 wording

> `request` gives the creature in `creature_now` a role. It keeps its body and face. Which temper do people expect of that role?

Options: "It keeps its own temper" / entries of `library/tempers.json`

**`role_place`** · 1 wording

> `request` gives the creature in `creature_now` a role. It keeps its body and face. Does everybody with that role live or work in one of these places, so that it would look wrong anywhere else?

Options: "No: people with that role are met in many places, or in none of these" / "It has to be there: green standing water with lily pads, reeds and dead trees in the mist, and small lights that float in the air" / "It has to be there: pale sand in long waves, a few cactuses and rocks, a wide blue sky and dust in the wind" / "It has to be there: tall tree trunks, ferns and fallen leaves in soft green light" / "It has to be there: white ground, dark fir trees and mountain peaks, with snow falling quietly" / "It has to be deep under the water, at the bottom of the sea in blue light, with corals, waving weed and rising bubbles. Only for those who live and breathe down there, not for those who sail on it, fish in it or swim for a while" / "It has to be there: a dark cave with pointed stones that grow from the floor, and crystals that glow a little" / "It has to be there: broken stone columns and old paving with grass between the stones, in warm light" / "It has to be there: black rock with glowing lava between the plates, a burning mountain behind it and sparks in the air".

**`machine_stature` … one each for: stature, skull, neck, lights, glow, face, crown, sides, sign, chest, gauge, pack, tail, ride, fingers, finish** · 1 wording

> *what is in this place*: which of these should the creature have after `request`?

Options: "`request` says nothing about that" / the options of this place in `library/machines.json`.

**`keeps_helmet`** · 1 wording

> `request` gives the creature in `creature_now` a role. It keeps its body and face. It wears or holds this now: a knight's steel helmet with a red plume. Would it still have it in the new role?

Options: "Yes: it suits the new role as well as the old one" / "No: it belongs to what it was before and would mislead people".


### Who lends it

Asked only when a part comes from a third animal.

**`lender_head` … one each for: head, tail** · 1 wording

> Which animal or person should the creature's *part* come from after `request`? When it is not in the list, which one has the body most like it?

Options: "A dwarf" / "A gnome" / "An elf" / "A giant" / "An ogre" / "A troll" / "A goblin" / "A fairy" / "A ghost or a spirit" / "A gorgon such as Medusa" / entries of the measured animals (`backend/species.json`) and the names in `library/groups.json`


### What people would see

Asked only when the words leave open what should change and the answers so far would leave the creature looking as it did.

**`show`** · 2 wordings

> Which one or two of these changes would show people at once that `request`?
>
> *also:* Somebody meets the creature in `creature_now` and is not told anything. Which of these changes would make them think of `request` at first sight?

Options: up to 12 changes, the strongest answers of the questions above written as sentences / "Nothing visible fits".

## The optional picture check

Not part of making a creature. Jev reads a screenshot (`picture`) and changes nothing (`backend/looks.py`).

**`limbs_attached`** · 1 wording

> Is every visible leg in `picture` joined to the animal's body?

Options: yes / no.

**`floating_parts`** · 1 wording

> Does `picture` show any body part floating apart from the animal?

Options: yes / no.

**`looks_real`** · 1 wording

> How much does the animal in `picture` look like a photograph of a real animal?

Options: the steps A flat drawing or simple shapes / An obvious computer model / A good computer model / Almost a photograph / A photograph.

**`reads_as`** · 1 wording

> Which animal does `picture` show?

Options: the measured animals (`backend/species.json`).

