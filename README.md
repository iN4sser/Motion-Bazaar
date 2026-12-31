# Motion Bazaar

**English** · [العربية](README.ar.md)

350 small interactive interface pieces, all alive on one big night board. Drag around, play with anything you see, then copy its code.

**[Try it in your browser](https://in4sser.github.io/Motion-Bazaar/)**

[![The Motion Bazaar board](pictures/board.png)](https://in4sser.github.io/Motion-Bazaar/)

## On the board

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

1. Drag the board to look around, or jump with the map, the group list or the search box. Scroll to move, and pinch or hold Ctrl and scroll to zoom.
2. Play with the pieces right where they are. On a phone, tap a slider to open it first.
3. Click a piece's name to open it. Change its colors and speed, or edit its code and watch it change.
4. Copy it as one of these:
   - **HTML**: a complete page that works offline.
   - **React**: one component with no dependencies.
   - **AI prompt**: the working code with instructions, ready to paste into a coding assistant.

![A piece open beside its code](pictures/piece.png)

The bookmark saves a piece in your browser. Everything is in English and Arabic, and you can switch motion and sound off. Press `/` to search, the arrow keys to move and `Esc` to go back.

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
