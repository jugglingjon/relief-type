# Relief type

A playground for a depth effect made from one variable font. Each letter is a stack of
Roboto Flex layers, heaviest at the bottom and lightest at the top, so the letters
look as if they rise out of the page.

Live at https://jugglingjon.github.io/relief-type/ — every push to `main` deploys it
through `.github/workflows/pages.yml`.

Or open `index.html` in a browser. It is a single file and only loads the font from
Google Fonts.

## How it works

- **Layers.** Each glyph is drawn 2–60 times. The bottom layer uses the base weight and
  the darkest colour; each layer above is lighter and thinner. The rims left showing
  between layers read as a slope. Chamfer, Dome and Cove set the slope's profile.
- **No drift.** Heavier weights are wider. Each character is an `inline-block` holding an
  invisible copy at a fixed slot weight, and every visible layer is centred on that
  slot (`position:absolute; left:50%; translate:-50%`), so no letter moves as the
  weight changes.
- **One animated number.** A registered custom property, `@property --h`, goes from 0
  to 1. Weight, offset, scale and shadows are all `calc()` of it, so the rise is a plain
  CSS keyframe with a delay per layer.
- **Grade axis.** `GRAD` thickens strokes without changing width, so it never drifts,
  but its range is smaller and the relief is shallower.
- **Flicker.** Animated weights snap to steps of 5 with `round()`, so the browser reuses
  a small set of font instances instead of building new ones every frame. The first
  rise waits for the font to load.
