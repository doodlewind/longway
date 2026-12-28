# Longway

A quiet drive from a glacial valley to the ocean in a late-sixties Porsche 912 Targa. Two suitcases ride on the roof. There is no traffic, timer or destination.

[![Longway in Tasman Valley](film/opening.jpg)](https://longway-southern-alps.vercel.app/)

[Play Longway](https://longway-southern-alps.vercel.app/) · [Browse the gallery](REVIEW.md) · [Credits](public/CREDITS.txt)

## Take the wheel

Use desktop Chrome with hardware acceleration and WebGPU. The first visit downloads detailed terrain, textures and 3D models. Allow time to load the valley and prepare the shaders.

To run a local copy, use a recent Node.js release and npm from the project directory.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --strictPort
```

Open [the local preview](http://localhost:4180/). The repository includes all driving assets and music. For live development use `npm run dev` and [port 4178](http://localhost:4178/).

The car starts in Scenic Cruise with a changing camera. Use **C** to pick a fixed view. Enable sound with **M**. The controls fade when left alone. Move the pointer to bring them back. Settings include Light Ivory 6804, Sand Beige 6807, three graphics presets and independent master, road and radio volume.

| Control | Action |
| --- | --- |
| W / S or ↑ / ↓ | Accelerate and brake |
| A / D or ← / → | Steer |
| R | Toggle Scenic Cruise and sustained manual driving |
| C | Cycle Cinema, Chase, Driver, Bonnet, Touring and Portrait |
| G | Open or close the Targa roof |
| Space or P | Pause and resume |
| [ and ] | Go to the previous or next chapter |
| M, J, N | Toggle sound, toggle the radio, skip a track |
| H, F, ? | Hide or show controls, full screen, keyboard help |
| Backtick | Frame rate, rendering time and streaming diagnostics |

During cruise you can steer or brake briefly. Let go and cruise resumes after a short delay. Use **R** first to stay in control. Drag on the road to steer horizontally and accelerate or brake vertically. A standard gamepad uses the left stick and triggers.

## The drive

At cruise speed the first 32.4 km take about half an hour. The road continues at the coast with another trip through the valleys. Later laps vary the bends, planting and camera choices. This is an imagined route. It combines surveyed terrain and places that are far apart in real life.

| At cruise | Chapter | Try this view |
| --- | --- | --- |
| 0–5 min | [Tasman Valley](https://longway-southern-alps.vercel.app/?s=0) | [Bonnet view on the approach](https://longway-southern-alps.vercel.app/?s=305&view=3) |
| 5–10 min | [Lake Pūkaki](https://longway-southern-alps.vercel.app/?s=5400) | [Waterfall from inside](https://longway-southern-alps.vercel.app/?s=6880&view=2) · [River mouth](https://longway-southern-alps.vercel.app/?s=9620) |
| 10–15 min | [Glacier Pass](https://longway-southern-alps.vercel.app/?s=10800) | [Snow on the switch into the pass](https://longway-southern-alps.vercel.app/?s=13840) |
| 15–20 min | [Silver Forest](https://longway-southern-alps.vercel.app/?s=16200) | [The gorge crossing](https://longway-southern-alps.vercel.app/?s=17684) |
| 20–30 min | [West Coast](https://longway-southern-alps.vercel.app/?s=21600) | [Estuary and evening light](https://longway-southern-alps.vercel.app/?s=25208) |

The URL accepts `s` in metres, `view` from 0 to 5 in camera order, and `quality=high`, `medium` or `low`. Add `paused`, `clean` or `debug` for a paused start, a hidden HUD or performance readouts.

## Rendering and checks

Both renderers share the same world, lenses and film development. The offline path integrates jittered exposures across a 1/48 second shutter. The live path aims for 24 presentations per second, steps the drive at 240 Hz and resolves a jittered image using depth and motion. It can reduce the sampling resolution while preserving the displayed dimensions. The vehicle, water and mirrors have separate motion and reflection handling.

Run `npm test` for the deterministic tests. The browser checks need the development server at port 4178 and an installed copy of Chrome. Run GPU benchmarks one at a time. Use the preview build at 4180 for performance measurements.

```sh
# Matched 1080p film stills and moving-camera live samples
W=1920 N=48 PASS=film npm run film
W=1920 N=24 PASS=live node tools/lab.mjs --all
W=1920 N=24 SCALE=.5 PASS=reduced node tools/lab.mjs --sampling
node tools/sampling-study.mjs film live reduced --gallery

# Private comparisons require the study photographs on the development Mac
node tools/compare.mjs film live
node tools/south-island.mjs film live

# Survey masks, visibility, motion, resizing and frame pacing
node tools/check-ready.mjs
URL_BASE=http://localhost:4180/ node tools/check-load-errors.mjs
node tools/check-controls.mjs
node tools/check-surfaces.mjs
RAW=1 node tools/check-surfaces.mjs
node tools/check-spray.mjs
URL_BASE=http://localhost:4180/ node tools/check-mirrors.mjs
URL_BASE=http://localhost:4180/ node tools/check-audio-clock.mjs
W=1920 N=324 node tools/check-sightlines.mjs
node tools/motion.mjs
node tools/resize.mjs
URL_BASE=http://localhost:4180/ N=109 NAME=inlet AUDIO=1 QUERY='s=8620&view=0' node tools/performance.mjs
node tools/cadence-report.mjs inlet
```

The film command updates the JPEG gallery in [film/](film/). The PNGs, timings and local comparisons go under `.cache/`. The game runs independently of the study photos and terrain generation tools. To reproduce the review movie, install FFmpeg and run `npm run reel` with the development server running.

During loading the game packs textures as they arrive, prepares five camera views and checks the selected opening shot. The readiness check resizes the window with a shader still compiling. The load error check simulates a missing height survey and a failed shader in an isolated browser. Both errors should leave the cover in place with a message and stop the workers.

For a full lap, start the performance check at `s=0` with `N=1830` and a fresh name. The report counts distinct WebGPU canvas textures acquired over elapsed time. It also reports overwritten textures, timing percentiles, changes of sampling width, the minimum length of continuous road ahead and radio tracks used during the test. Physical display timings depend on the compositor and monitor.

With sound enabled, the game can also use audio device callbacks to wake the frame timer between browser updates. This is optional and does not change the mix, vehicle speed or shutter timing. The browser check runs with speaker output muted and exercises both this path and its fallback.

See [asset preparation](tools/ASSETS.md), [data and model credits](public/CREDITS.txt) and [third-party notices](public/THIRD-PARTY.txt).
