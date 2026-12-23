# The questions Jev is asked

Where they stand: `backend/tree.py` (order and wording), `backend/schema.py` (the longer lists of options), `backend/bodies.py` (the 30 bodies). Who decides what, before and after: [JEV-AUDIT.md](../JEV-AUDIT.md).

## How it is asked

- One judgment for each question, short and literal, always about `description`, the words as they were typed.
- The option "nothing is said about it" or "none of these" stands wherever that can be true.
- Questions that depend on each other are in different calls. The dance knows the body and the temper, the temper knows only the words.
- A score is a level, never a measurement. `backend/levels.py` keeps the most probable level.
- Something counts as said when Jev gives "nothing is said about it" less than half.

| Creature | Calls | Questions |
|---|---|---|
| One animal | 2 | 85 and about 8 |
| A cross | 3 | 85, 14 and about 7 |
| Invented, or an idea | 3 | 85, about 3 and about 22 |

The first call has about 13,000 to 16,000 input tokens, because the list of animals is in it three times.

## 1. The request

| Question | Text | Answers |
|---|---|---|
| request_kind | What does `description` ask for? | 5 options |
| source_1 | Which animal or person is the creature in `description`, or the first of those its body is made from? If only a general name is given, choose its most usual kind; if it is not on the list, the closest. | 193 options |
| source_2 | Which second animal or person gives the creature in `description` a part of its body, besides the first one? If only a general name is given, choose its most usual kind; if it is not on the list, the closest. | 193 options |
| source_3 | Which third animal or person gives the creature in `description` a part of its body, besides the first two? If only a general name is given, choose its most usual kind; if it is not on the list, the closest. | 193 options |
| covering | Which covering does `description` give to the whole body of the creature? | 7 options |
| say_wings | Which wings does `description` say the creature has? | 5 options |
| say_horns | Which horns does `description` say the creature has? | 7 options |
| say_nose | Which of these does `description` say the creature has in its face? | 5 options |
| say_tusks | Does `description` say that the creature has tusks? | yes or no |
| say_back | What does `description` say the creature carries on its back? | 9 options |
| say_tail | Which tail does `description` say the creature has? | 8 options |
| say_mane | Does `description` say that the creature has a mane? | yes or no |
| say_pattern | Which markings does `description` say the creature has? | 4 options |
| say_clothes | Does `description` say that the creature wears clothes? | yes or no |
| figure | If a person is part of the creature in `description`, is it a woman or a man? | 4 options |
| usual_size | How big does `description` say the creature is, compared with the usual size of such a being? | 5 levels |
| usual_bulk | How heavy does `description` say the creature's build is, compared with the usual build of such a being? | 5 levels |
| say_thing | Which word of `description` is an object that the creature holds, carries or wears, and that is neither a part of its body nor clothes? | 3 options |
| cross_kind | How are the animals or people that make up the creature in `description` combined? | 4 options |
| made_of | What is the body of the creature in `description` made of? | 11 options |
| growth | What does `description` say grows on the creature or lies over its body? | 6 options |
| head_count | How many heads does the creature in `description` have? | 3 options |
| tail_count | How many tails does the creature in `description` have? | 9 options |
| role | What does the creature in `description` mainly do? | 6 options |
| medium | Where does the creature in `description` spend most of its life? | 4 options |
| light_level | How much light is there where the creature in `description` lives? | 4 options |
| main_sense | What does the creature in `description` find its way and its food with? | 4 options |
| mouth | What is the mouth of the creature in `description` built to do? | 6 options |
| defence | Which of these does `description` give the creature, or clearly need? | 6 options |
| contact | What are the ends of the limbs of the creature in `description` made for? | 5 options |
| bearing | How does the creature in `description` carry its body? | 4 options |
| display | What do the colours of the creature in `description` do for it? | 3 options |
| menace | How would another animal react on meeting the creature in `description`? | 5 levels |
| comfort | How would a small child react on meeting the creature in `description`? | 5 levels |
| wear | How old and worn does the body of the creature in `description` look? | 5 levels |
| quickness | How fast is the creature in `description` when it moves? | 5 levels |
| climate | Which climate or season does `description` state or imply? | 5 options |
| life_stage | Which age does `description` give the creature itself? | 3 options |
| condition | Which body condition does `description` give the creature itself? | 6 options |
| temperament | Which temper fits the creature in `description` best? | 8 options |

For the parts of the body the same four questions are asked again and again (45 in all):

| Question | Text | Answers |
|---|---|---|
| colour | Which colour does `description` give to the creature's tail? | 19 options |
| made | What does `description` say only the creature's tail is made of or covered with? | 22 options |
| size | How big or long does `description` say the creature's tail is? | 5 options |
| count | How many legs does `description` say the creature has? | 15 options |

- Colour: body, head, eyes, ears, mane, horns, wings, tail, legs, feet, arms, belly, back, beak, markings, clothes
- Made of or covered with: head, eyes, ears, mane, horns, wings, tail, legs, feet, arms, belly, back
- Size: head, eyes, ears, muzzle, neck, body, legs, arms, tail, horns, wings, feet
- Number: legs, arms, eyes, wings, horns

`say_thing` offers the words of the sentence itself, so Jev can point at a thing the builder cannot make.

## 2. The body

A cross, here a person and a goat. One animal only gets `same_0`.

| Question | Text | Answers |
|---|---|---|
| body_scheme | How does the creature in `description` stand? | 7 options |
| same_0 | Is a person one of the animals or people that `description` names? | yes or no |
| tells_0 | Which part of a human being does the creature in `description` have? If no part is named, choose the one people would know it by at once. | 4 options |
| same_1 | Is a goat one of the animals or people that `description` names? | yes or no |
| tells_1 | Which part of a goat does the creature in `description` have? If no part is named, choose the one people would know it by at once. | 8 options |
| owner_head | Whose head does the creature in `description` have: skull, face, ears and eyes? | 3 options |
| owner_torso | Whose chest and shoulders does the creature in `description` have, directly below the neck? | 3 options |
| owner_front_limbs | Whose arms or front legs does the creature in `description` have? | 3 options |
| owner_hind_limbs | Whose limbs carry the back or lower body of the creature in `description`? | 3 options |
| owner_skin | Whose skin, fur, feathers or scales cover most of the creature in `description`? | 3 options |
| owner_tail | Whose tail does the creature in `description` have? | 2 options |
| owner_extras | Whose wings or horns does the creature in `description` have? | 2 options |
| cross_seam | Where on the body does one of the animals or people in `built_from` turn into another on the creature in `description`? | 5 options |
| cross_spread | How far do the hair, skin or feathers of one of the animals in `built_from` reach into the other on the creature in `description`? | 5 levels |

An invented being or an idea:

| Question | Text | Answers |
|---|---|---|
| body_idea | Which of these bodies would show best what the creature in `description` is about? | 30 options |
| head_like | Which of these animals has the head that would show best what the creature in `description` is about? | 192 options |
| mostly_0 | Is the body of the creature in `description` mostly that of a goat? | yes or no |

`tells_i` is asked here too, with the option "it is only compared with one".

## 3. The surface, only for imagined beings

| Question | Text | Answers |
|---|---|---|
| surface | Which covering would show best what the creature in `description` is about? | 12 options |
| primary_color | Which colour of its body would show best what the creature in `description` is about? If a colour is given, that one. | 18 options |
| secondary_color | Which second colour would go well with the creature in `description`? | 18 options |
| size | How big is the creature in `description`? | 5 levels |
| bulk | How heavily is the creature in `description` built for its size? | 5 levels |
| pattern | Which markings does the coat or skin of the creature in `description` have? | 3 options |
| mark | Which one of these details would show best what the creature in `description` is about? | 12 options |
| accent | One detail of the creature in `description`, such as its eyes or its markings, has a colour nobody forgets. Which colour says most about what it is or does? | 10 options |
| marking | Which markings would suit the creature in `description` best? | 4 options |
| neck_length | How long is the neck of the creature in `description`? | 5 levels |
| leg_length | How long are the legs of the creature in `description`? | 5 levels |
| torso_length | How long is the body of the creature in `description`, without neck and tail? | 5 levels |
| head_ratio | How big is the head of the creature in `description` compared with its body? | 5 levels |
| tail_style | Which tail, if any, fits the creature in `description`? | 9 options |
| wing_style | Which wings would the creature in `description` have? | 3 options |
| body_fits | Would the body in `its_body` really suit the creature in `description`? | yes or no |

## 4. The person

| Question | Text | Answers |
|---|---|---|
| dance | Music starts to play. Which way of dancing fits the character of the creature in `description` best? | 7 options |
| voice | What does the creature in `description` sound like? | 11 options |
| home | In which of these places would the creature in `description` be most at home? | 8 options |
| home_fits | Is one of these places really where the creature in `description` would live: swamp or jungle, desert or savanna, forest or meadow, snow or mountains, under water, a cave, ruins or a town, a volcano? | yes or no |

The questions about its name and its ratings are asked in the same call (`backend/card.py`), and for a person the colour of the clothes.

## How steady the answers are

Measured on 22 December 2026 with `jev-1.16.0`: the first call of six creatures, asked again with all options in another order. 455 of 456 answers stayed the same. The one that changed was close (51% against 55%) and changed nothing on the creature. `tools/test/shuffle.py` repeats it.

Not measured for these questions: other wordings of the same request, asking twice, and shuffled options in the second and third call. The measurements of the older questions are in the history of this file.
