# AI visualizations

[Browse the gallery](https://vikrampawar.com/viz/)

## [The typical set](https://vikrampawar.com/viz/typical-set/)

Change the probability of heads, sequence length and tolerance in bits per toss. The highlighted region contains all head counts whose information per toss differs from the coin’s entropy by at most the tolerance. For each head count, compare its share of all possible sequences with its probability under the chosen bias. The charts use binomial weights calculated from the mode outwards, without random sampling.

## [Arithmetic coding](https://vikrampawar.com/viz/arithmetic-coding/)

Replay **sees** one character at a time. Select a row to see how that character changed the interval. After the last **s**, the encoder has written **101** and deferred one bit. Finish to get **101011**, or append **e** to resolve the deferred bit.

The three-letter model assigns 60%, 30% and 10% to *e*, *s* and *t*. Entering another character switches the entire message to **Any text**. This adaptive model starts all 256 UTF-8 byte values at weight 1 and adds 16 to a byte’s weight after each occurrence. Decoding requires the same model and the number of symbols (bytes in adaptive mode). Both models use a 32-bit coding range.

## Run locally

Run `python3 -m http.server 8000 --bind 127.0.0.1` in this directory and open http://127.0.0.1:8000/. All calculations run locally. The encoder input accepts up to 4,096 UTF-16 code units to keep the animation history manageable.

## Publishing

GitHub Pages serves this repository from the root of `main`. The [main website](https://github.com/novastar53/website) also includes it as a submodule at `viz`. To publish a new version at vikrampawar.com/viz/, update that submodule to the tested revision and commit the new pointer in the website repository.
