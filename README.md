# AI visualizations

[Open the arithmetic coding visualization](https://vikrampawar.com/viz/)

Type **sees** or use the example button. The encoder emits **101** and defers one bit. Finish to get **101011**, or type another **e** to see how the deferred bit is resolved. The arrow controls step through individual operations.

The three-letter model assigns 60%, 30% and 10% to *e*, *s* and *t*. The alternative model encodes UTF-8 bytes using counts from Jane Austen’s *Emma* in the [NLTK Gutenberg corpus](https://github.com/nltk/nltk_data/blob/5f09e470fe339e1a119dd174ca284129a3c7a5bb/packages/corpora/gutenberg.zip), with one added to each byte count. Both use 32-bit interval endpoints. Decoding assumes the model and message length are known.

## Run locally

Open `index.html` in a browser. All calculations run locally. The input accepts up to 4,096 UTF-16 code units to keep the animation history manageable.

## Publishing

GitHub Pages serves this repository from the root of `main`. The [main website](https://github.com/novastar53/website) also includes it as a submodule at `viz`. To publish a new version at vikrampawar.com/viz/, update that submodule to the tested revision and commit the new pointer in the website repository.
