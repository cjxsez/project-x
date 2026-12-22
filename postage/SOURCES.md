# Project X private post

Each plate is printed in one ink. The sheet is a 2 × 2 WebP with transparent
paper edges. Keep the 13:16 trim and both transparent margins when placing a plate.

## Original illustrations

- One penny, blue. R. W. Billings, [Craigievar Castle](https://commons.wikimedia.org/wiki/File:Craigievar-Castle_2.jpg), from *The Baronial and Ecclesiastical Antiquities of Scotland*. Public domain. The small rider is part of the engraving.
- Two pence, carmine. [Approaching locomotive](https://commons.wikimedia.org/wiki/File:Approaching_locomotive_(American_Type_Founders_No,_2058E).svg), American Type Founders, catalogue cut 2058E, 1897. Historical cut in the public domain. Vector tracing released under CC0.
- Three pence, green. [Owl](https://commons.wikimedia.org/wiki/File:The_royal_natural_history_(1893)_(14598115480).jpg), from *The Royal Natural History*, edited by Richard Lydekker, 1893–96. Public domain.
- Four pence, plum. Gustave Doré, [The ice was all around](https://commons.wikimedia.org/wiki/File:Dore_-_the_ice_was_all_around.jpg), from Samuel Taylor Coleridge’s *The Rime of the Ancient Mariner*, 1876. Public domain.

## Production

The four scans above are kept with the drawing script. The frame, curved type,
denominations, engine-turned ground, colors and paper edges are original to this
edition. Baskerville is set from the system font on macOS. The website uses the
finished impressions and needs no additional fonts.

To regenerate the sheet, install @napi-rs/canvas and sharp in the build
environment, then run `node postage/print.cjs` from the Site root. Its
seeded paper and ink simulation keeps each stamp’s wear in the same place.
