# The ready-made creatures

Sixty-three creatures ship with the app, on nine shelves of seven: **Stars of the Film**, **Terrible Employees**, **Very Big Egos**, **Assembly Errors**, **Suspicious Characters**, **Having a Rough Day**, **Dressed for the Occasion**, **Please Do Not Drop** and **Definitely Not Robots**. Nearly all of the first eight shelves played in the film of version 2.1.0; the robots came with version 2.3.0. They live in `static/gallery` and open without a key.

The twenty of version 2.0.0 are no longer on the shelves, except Professor Blaze. Their files stay where they were, so an address somebody kept still answers with the whole creature and its picture.

Each one is frozen: its exact sentence and edits, Jev's answers, the finished design, its name, what it cost to make (only where a real price was saved; the page tells none otherwise) and the version of the app that made it. The page opens it from that file and works nothing out again, so it stays as it is when the app changes.

The page first loads the small pictures, and only those you can see. A creature's own file is fetched when you open it, and there is one 3D scene at a time. Opening, walking, dancing, reading the decisions and changing parts by hand ask Jev nothing. **Change it** goes on with a copy in "My creatures"; the ready-made one never changes.

## Adding and removing

To add one of yours: open it, choose **Save for the catalogue** in the settings, then run `./scripts/add-to-catalogue --shelf "Assembly Errors" FILE` with the file you got.
`--list` shows what is in the catalogue, `--remove NAME` takes one out. Adding the same creature again replaces it. The script checks every file and asks Jev nothing. `tests/test_catalogue.py` names the shelves; change it with them.

## Freezing again

When the code that builds or draws creatures has changed on purpose:

```bash
./scripts/freeze-catalogue                 # designs, reference pictures and page pictures; about five minutes
./scripts/freeze-catalogue --only professor-blaze
```

It keeps words, answers, names and costs, works out the designs again, and draws two pictures of each: a plain one from the front and from behind for the test (`tests/fixtures/catalogue`), and the small one on the page. Look at them before you commit them. The small ones that ship now were drawn in High quality, each from its best side; `--plain` leaves them as they are.

Three tests hold them: `tests/test_catalogue.py` (the saved answers still give the frozen design), `tests/catalogue.test.mjs` (the design still looks like its reference picture) and `npm run test:catalogue` (the page).

Ready-made creatures of earlier versions are in `tests/fixtures/older/ready`; the tests of older files use them.

Your own creatures are kept apart from these, in your browser, with every version and all of Jev's answers. **Export all** in the drawer writes them into one file; **Import** reads it on another computer.
