ASSET CHECKLIST — drop real files into these exact paths and everything wires up automatically.

assets/photos/hero.jpg                 (hero parallax background — wide, moody, 1920x1280+)
assets/photos/timeline-2015.jpg
assets/photos/timeline-2019.jpg
assets/photos/timeline-2023.jpg
assets/photos/timeline-present.jpg
assets/photos/polaroid-01.jpg .. polaroid-06.jpg   (square-ish crops work best)
assets/photos/gallery-01.jpg .. gallery-08.jpg     (mixed orientations — masonry handles it)
assets/photos/finale.jpg                (dark, cinematic closing image)

Nothing breaks if these are missing — the loader has a fail-safe timeout and
background-color fallbacks are set throughout style.css, so the layout still
reads correctly with empty frames until real photography is added.

AUDIO — no file needed.
The ambient score is synthesized live in the browser via the Web Audio API
(script.js, section 11) — four detuned oscillators through a slow-sweeping
filter and a touch of feedback delay. Click the corner toggle and it plays
immediately, with the four bars reacting to the real signal through an
AnalyserNode. If you'd rather use a real recorded track instead, swap that
section out for an <audio> element — but as shipped, this works with zero
external assets.
