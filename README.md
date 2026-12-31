# AI visualizations

[Browse the gallery](https://vikrampawar.com/viz/)

## [The typical set](https://vikrampawar.com/viz/typical-set/)

Change the probability of heads, sequence length and tolerance in bits per toss. The highlighted region contains all head counts whose information per toss differs from the coin’s entropy by at most the tolerance. For each head count, compare its share of all possible sequences with its probability under the chosen bias. The charts use binomial weights calculated from the mode outwards, without random sampling.

The logarithmic slider spans 1 to 100,000 tosses. Use the presets to reproduce the examples or the arrow keys to adjust the length one toss at a time. When several head counts share a pixel, the chart shows the tallest bar in that column. The totals still include every qualifying count.

Use `https://vikrampawar.com/viz/typical-set/?embed=1` for just the controls and charts. In an iframe the explorer automatically uses this layout. It starts and resets at a tolerance of 0.01 bits per toss for the notebook's example. The standalone page keeps its 0.10 default.

## [Arithmetic coding](https://vikrampawar.com/viz/arithmetic-coding/)

Type **sees** or use the example button. The encoder emits **101** and defers one bit. Finish to get **101011**, or type another **e** to see how the deferred bit is resolved. The arrow controls step through individual operations.

Use `https://vikrampawar.com/viz/arithmetic-coding/?embed=1` for the encoder alone. The page also detects iframes automatically. Open the plain URL in a separate tab for the full page.

The three-letter model assigns 60%, 30% and 10% to *e*, *s* and *t*. The alternative model encodes UTF-8 bytes using counts from Jane Austen’s *Emma* in the [NLTK Gutenberg corpus](https://github.com/nltk/nltk_data/blob/5f09e470fe339e1a119dd174ca284129a3c7a5bb/packages/corpora/gutenberg.zip), with one added to each byte count. Both use 32-bit interval endpoints. Decoding assumes the model and message length are known.

## Run locally

Run `python3 -m http.server 8000 --bind 127.0.0.1` in this directory and open http://127.0.0.1:8000/. All calculations run locally. The encoder input accepts up to 4,096 UTF-16 code units to keep the animation history manageable.

## Publishing

GitHub Pages serves this repository from the root of `main`. The [main website](https://github.com/novastar53/website) also includes it as a submodule at `viz`. To publish a new version at vikrampawar.com/viz/, update that submodule to the tested revision and commit the new pointer in the website repository.
