# Motion Bazaar

**English** · [العربية](README.ar.md)

350 small interactive interface pieces, sold for nothing in a street of 18 little shops. Walk in, play with everything on the shelves, then take the code home.

**[Try it in your browser](https://in4sser.github.io/Motion-Bazaar/)**

[![The Motion Bazaar street](pictures/gallery.png)](https://in4sser.github.io/Motion-Bazaar/)

## The shops

| Shop | Pieces | On the shelves |
| --- | --- | --- |
| Games | 21 | Four in a Row, Maze Walk, Whack a Mole |
| Kitchen | 15 | Pizza Builder, Kettle, Birthday Candles |
| Oasis | 15 | Lantern, Camel Walk, Arabic Coffee |
| Nature | 16 | Birds on a Wire, Leaf Pile, Bee Garden |
| Music | 10 | Pocket Piano, Drum Kit, Air Theremin |
| Switches | 27 | Jack in the Box, Toaster, Bouncing Peg |
| Sliders | 26 | Giraffe Neck, Accordion Bars, Balloon Altitude |
| Buttons | 25 | Bubble Wrap, Wax Seal, Squash Button |
| Forms | 18 | Rotary Dial, Signature Pad, Balance Scale |
| Wayfinding | 14 | Signpost, Bookshelf Tabs, Cassette Tabs |
| Waiting Room | 24 | Gear Mesh, Abacus, Bookworm |
| Print Shop | 24 | Shadow Stack, Highlighter, Blur Focus Reader |
| Icons | 22 | Sun to Moon, Battery Charge, Cloud Sync |
| Cards | 19 | Vinyl Sleeve, Scratch Card, Ticket Tear |
| Numbers | 20 | Radar Shape, Draw Your Curve, Goal Rings |
| Wallpaper | 23 | Truchet Tiles, Flow Field, Voronoi Cells |
| Good News | 12 | Streak Flame, Success Stamp, Mascot Nod |
| Toys | 19 | Eye Followers, Ball Pit, Bead Maze |

## Take a piece home

1. Click a shop on the street, or type in the search box.
2. Play with the pieces right on the shelves. Click a price tag to put one on the counter.
3. Change its color, wall and speed, or press **Code** and edit it live.
4. Copy it as one of these:
   - **HTML**: a complete page that works offline.
   - **React**: one component with no dependencies.
   - **AI prompt**: the working code with instructions, ready to paste into a coding assistant.

![The Kitchen shop](pictures/shop.png)

![A piece on the counter with its code](pictures/counter.png)

The plus on a price tag drops the piece in your basket, which your browser remembers. Click the sun to turn the street to night. Everything is in English and Arabic, and you can switch motion and sound off.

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
- Use the color variables so the piece works by day and night: `--a` accent, `--b` second color, `--i` ink, `--p` paper, `--g` ground, `--l` line.
- For drawings, use `<svg class="scene" viewBox="0 0 320 220">` with the fill classes `fa`, `fb`, `fi` and `fp`.
- Helpers for dragging, springs, frame loops, repeated markup (`rep`) and sounds (`tone`) are in [`src/kit.js`](src/kit.js). A copied piece includes only the helpers it uses.

## License

[MIT](LICENSE). The Readex Pro and Lalezar fonts have their own Open Font Licenses ([Readex Pro](site/fonts/OFL-ReadexPro.txt), [Lalezar](site/fonts/OFL-Lalezar.txt)).
