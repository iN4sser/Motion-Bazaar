# Motion Bazaar

**English** · [العربية](README.ar.md)

350 small interactive interface pieces: switches, sliders, loaders, physics toys and more. Play with one, change its colors and code, then copy it into your project.

**[Try it in your browser](https://in4sser.github.io/Motion-Bazaar/)**

[![The Motion Bazaar gallery](pictures/gallery.png)](https://in4sser.github.io/Motion-Bazaar/)

## What's inside

| Group | Items | A few of them |
| --- | --- | --- |
| Loaders | 49 | Gear Mesh, Pendulum Row, Coffee Fill, Rocket Launch |
| Buttons | 32 | Bubble Wrap, Letter Roll, Sticker Peel, Hold to Fill |
| Switches | 26 | Day and Night, Zipper, Safety Cover, Pull Chain |
| Text | 26 | Split Flap Board, Shadow Stack, Falling Letters |
| Icons | 26 | Sun to Moon, Battery Charge, Mail Open |
| Sliders | 25 | Bendy Slider, Fader Bank, Clock Setter, Jog Wheel |
| Inputs | 25 | Password Bear, Pattern Lock, Wheel Picker |
| Backgrounds | 25 | Truchet Tiles, Flow Field, Voronoi Cells |
| Navigation | 24 | Dock Magnifier, Radial Fan Menu, Bottom Sheet |
| Physics | 24 | Jelly Blob, Ball Pit, Cloth Curtain, Spinner Toy |
| Charts | 24 | Radar Shape, Draw Your Curve, Scatter Lasso |
| Cards | 23 | Swipe Deck, Scratch Card, Hologram Card |
| Feedback | 21 | Streak Flame, Toast Stack, Mascot Nod |

## Use a piece

1. Open the gallery and select a name.
2. Change the accent, background, speed, or the code itself. The preview updates as you type.
3. Copy it as one of these:
   - **HTML**: a complete page that works offline.
   - **React**: one component with no dependencies.
   - **AI prompt**: the working code with instructions, ready to paste into a coding assistant.

![An item open with its code](pictures/item.png)

The gallery is in English and Arabic, follows light and dark mode, and saves favorites in your browser. Press `/` to search.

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
- Use the color variables so the piece works in light and dark: `--a` accent, `--b` second color, `--i` ink, `--p` paper, `--g` ground, `--l` line.
- Helpers for dragging, springs and frame loops are in [`src/kit.js`](src/kit.js). A copied piece includes only the helpers it uses.

## License

[MIT](LICENSE). The Readex Pro font has its own [Open Font License](site/fonts/OFL.txt).
