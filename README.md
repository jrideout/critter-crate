# Critter Crate

A cute puzzle game for phones and laptops. Nimbus, a small and lonely cloud, sneezed and scattered the Sky Post's parcels. Find the baby animals inside and bring them home to the meadow.

**[Play Critter Crate](https://jrideout.github.io/critter-crate/)**: free, in your browser, with nothing to download.

![Four Critter Crate screens: the title, Crate Rescue, Tray Trio and Critter Drop](docs/screenshot.png)

## Install it on your phone

Critter Crate can sit on your home screen, open full screen and play offline.

**iPhone or iPad**

1. Open [the game](https://jrideout.github.io/critter-crate/) in Safari.
2. Tap Share. If you don't see it, tap the **•••** button first.
3. Tap **Add to Home Screen**. You may need to scroll down.
4. If you see **Open as Web App**, leave it on, then tap **Add**.

**Android**

1. Open [the game](https://jrideout.github.io/critter-crate/) in Chrome.
2. Tap the **⋮** menu, then **Add to Home screen**.
3. Tap **Install** or **Add**.

Open it once from the new icon while you're online, so it can save itself for offline play. Progress is stored on your device. On an iPhone, the home screen version keeps its own progress, separate from Safari.

No sound on an iPhone? Check Silent Mode.

## How to play

Tap or drag with a finger, or use a mouse on a laptop. All five games are open from the start.

| Game | What to do |
| --- | --- |
| **Crate Rescue** | Tap a cube and it flies the way its arrow points. Drag to spin the crate, clear a path and free the animal before you run out of moves. |
| **Critter Stacks** | Drag a stack onto the board. Touching stacks with the same animal on top hop together. |
| **Snack Snapper** | Swipe across the ropes to drop the snack to the hungry animal, collecting stars on the way. Tap bellows to puff it along and gears to wind a rope in or out. Mushrooms bounce it by themselves. |
| **Tray Trio** | Tap the bright tiles to pack them in the suitcase. Three alike clear, so don't let it fill up. |
| **Critter Drop** | Slide to aim and let go to drop. Two alike snuggle into a bigger friend. |

Win each game once a day for bonus fluff and a Lost Luggage chest.

**Puzzle of the Day** is one crate a day, the same for everyone. Share your moves, stars and streak without giving it away.

The animals you rescue move into your meadow. Earn stars to unlock hats for them, and send a postcard of the meadow to a friend.

## Run it yourself

It's plain HTML, CSS and JavaScript with no build step. Serve the folder with any web server:

```sh
git clone https://github.com/jrideout/critter-crate.git
cd critter-crate
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## License

Critter Crate is released under the [MIT License](LICENSE).

It includes work by others, which keeps its own license: [three.js](https://threejs.org) (MIT, `licenses/three.js.txt`) and the Fredoka font in `fonts/` (SIL Open Font License, `licenses/fredoka-font.txt`). The MIT License above does not cover the font.
