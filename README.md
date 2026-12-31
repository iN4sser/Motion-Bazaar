# Motion Bazaar

**English** · [العربية](README.ar.md)

350 small interactive interface pieces: switches, sliders, loaders, games and more. Play with them on the page, make them yours, then copy the code.

**[Try it in your browser](https://in4sser.github.io/Motion-Bazaar/)**

[![The Motion Bazaar page](pictures/page.png)](https://in4sser.github.io/Motion-Bazaar/)

## The groups

| Group | Pieces | A few of them |
| --- | --- | --- |
| Sliders | 26 | Fader Bank, Bendy Slider, Lens Aperture |
| Physics | 19 | Cloth Curtain, Verlet Rope, Pinball Bumpers |
| Games | 21 | Four in a Row, Maze Walk, Brick Breaker |
| Charts | 20 | Radar Shape, Goal Rings, Draw Your Curve |
| Music | 10 | Pocket Piano, Beat Grid, Drum Kit |
| Switches | 27 | Day and Night, Toaster, Jack in the Box |
| Loaders | 24 | Dot Sphere, Gear Mesh, Hamster Wheel |
| Oasis | 15 | Lantern, Star Lattice, Camel Walk |
| Text | 24 | Split Flap Board, Shadow Stack, Circular Text |
| Buttons | 25 | Magnetic Button, Bubble Wrap, Neon Sign |
| Navigation | 14 | Planet Menu, Metro Map, Cassette Tabs |
| Backgrounds | 23 | Flow Field, Truchet Tiles, Voronoi Cells |
| Nature | 16 | Birds on a Wire, Firefly Jar, Spider Web |
| Cards | 19 | Hologram Card, Vinyl Sleeve, Scratch Card |
| Inputs | 18 | Rotary Dial, Pattern Lock, Combination Lock |
| Kitchen | 15 | Pizza Builder, Kettle, Slice the Fruit |
| Icons | 22 | Sun to Moon, Battery Charge, Camera Shutter |
| Feedback | 12 | Streak Flame, Success Stamp, Level Up |

## Use a piece

1. Scroll the page, pick a group from the side list, or search. **Show all** opens a whole group.
2. Play with the pieces right in their tiles. On a phone, tap a piece to open it first.
3. Click a piece's name to see it large. Change its colors and speed, or edit its code and watch it change.
4. Copy it as one of these:
   - **HTML**: a complete page that works offline.
   - **React**: one component with no dependencies.
   - **AI prompt**: the working code with instructions, ready to paste into a coding assistant.

![A group of pieces](pictures/groups.png)

![A piece open beside its code](pictures/piece.png)

The bookmark saves a piece in your browser. Everything is in English and Arabic, and you can switch motion and sound off. Press `/` to search, the arrow keys to move between open pieces and `Esc` to close.

## Run it

Open `docs/index.html` in a browser. There is nothing to install.

After changing anything in `src/` or `site/`, rebuild `docs/` with Node.js 22 or later:

```sh
node build.mjs
```

## Add a piece

Add a file such as `src/items/buttons/my-button.html`, then rebuild:

```html
<!--
name: My Button
arabic: زري
how: tap
-->
<style>
button { background: var(--a); }
</style>
<button class="btn">Press</button>
<script>
el => {
  el.querySelector('button').onclick = () => {};
}
</script>
```

- `how` is one of `tap`, `drag`, `hover`, `hold`, `type`, `scroll` or `watch`.
- The script is optional. It is one function that receives the item's outer element.
- Use the color variables so the piece can be recolored: `--a` accent, `--b` second color, `--i` ink, `--p` paper, `--g` ground, `--l` line.
- For drawings, use `<svg class="scene" viewBox="0 0 320 220">` with the fill classes `fa`, `fb`, `fi` and `fp`.
- Helpers for dragging, springs, frame loops, repeated markup (`rep`) and sounds (`tone`) are in [`src/kit.js`](src/kit.js). A copied piece includes only the helpers it uses.

## License

[MIT](LICENSE). The Sora and Readex Pro fonts have their own Open Font Licenses ([Sora](site/fonts/OFL-Sora.txt), [Readex Pro](site/fonts/OFL-ReadexPro.txt)).
