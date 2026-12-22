# The ready-made creatures

They ship with the app, live in `static/gallery`, and open without a key.

To add one of yours: open it, choose **Save for the catalogue** in the settings, then run `./scripts/add-to-catalogue FILE` with the file you got.
`./scripts/add-to-catalogue --list` shows what is in the catalogue, `--remove NAME` takes one out.
Adding the same creature again replaces it. The script checks every file and asks Jev nothing.

Your own creatures are kept apart from these, in your browser, with every version and all of Jev's answers. **Export all** in the drawer writes them into one file; **Import** reads it on another computer.
