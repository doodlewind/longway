# Endless Road

A quiet drive from a glacial valley to the ocean in a late-sixties Porsche 912 Targa. Two suitcases ride on the roof. Open the Targa and a cream case travels on a chrome rack above the rear grille. There is no traffic, timer or destination.

[![Endless Road in Tasman Valley](film/opening.jpg)](https://endlessroad-alps.vercel.app/)

[Play Endless Road](https://endlessroad-alps.vercel.app/) · [Browse the gallery](REVIEW.md) · [Credits](public/CREDITS.txt)

Endless Road is a fan-made, non-commercial tribute to nature and classic Porsches. This project has no affiliation, sponsorship, or business relationship with Porsche AG. You can also read this notice under **Settings → About Endless Road**.

## Take the wheel

Use a browser with WebGPU and hardware acceleration. Desktop Chrome is recommended. While the road loads, tap the photographs, swipe across the landscape or use the left and right arrow keys to browse the five route notes. Browsing keeps your starting point intact. Pick a picture quality at any time. Phones and tablets start on Low unless you have saved a preference or set one in the URL.

The radio starts when the browser allows it. Tap **Listen while loading** if it needs a gesture. The same song continues into the drive as the road and engine fade in. Tap the song to pause or use the next-track button to change it.

On a touchscreen, **drag in the upper half to look around**. In the lower half, drag left or right to steer, up to accelerate and down to brake. You can steer with one finger while looking with another. Lift your finger to let Scenic Cruise take over, or tap the steering wheel for sustained manual control. The guide fades away as you drive. Tap the road to reveal the controls and tap **?** for the guide. The camera changes your view, the speaker toggles sound, and the waves pause the radio. Tap a dot or drag along the route to change location.

To run a local copy, use a recent Node.js release and npm from the project directory.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --strictPort
```

Open [the local preview](http://localhost:4180/). The repository includes all driving assets and music. For live development use `npm run dev` and [port 4178](http://localhost:4178/).

The car starts in the right lane in Scenic Cruise with a changing camera. Use **C** to pick a fixed view. Toggle sound with **M**. The controls fade when left alone. Move the pointer to bring them back. Settings include Light Ivory 6804, Sand Beige 6807, three graphics presets and independent master, road and radio volume.

| Control | Action |
| --- | --- |
| W / S or ↑ / ↓ | Accelerate and brake |
| A / D or ← / → | Steer |
| R | Toggle Scenic Cruise and sustained manual driving |
| C | Cycle Cinema, Chase, Driver, Bonnet, Touring, Portrait and Drone |
| Mouse drag | Orbit the car or turn your head. Release to centre the view |
| Shift + drag | Steer sideways, accelerate up, brake down |
| G | Open or close the Targa roof |
| Space or P | Pause and resume |
| [ and ] | Go to the previous or next chapter |
| M, J, N | Toggle sound, toggle the radio, skip a track |
| H, F, ? | Hide or show controls, full screen, keyboard help |
| Backtick | Frame rate, rendering time and streaming diagnostics |

During cruise you can steer or brake briefly. Let go and cruise resumes after a short delay. Use **R** first to stay in control. To hold a composition, pause and drag. Press **Esc** or choose the view again to reset it. A standard gamepad uses the left stick and triggers.

## The drive

The [Drone camera](https://endlessroad-alps.vercel.app/?s=5400&view=6) sweeps across the valley and lake, then descends below the forest canopy and through the tunnels. The orbit narrows in tight spaces to keep the car in view.

At cruise speed the first 32.4 km take about half an hour. The road continues at the coast with another trip through the valleys. Later laps vary the bends, planting and camera choices. This is an imagined route. It combines surveyed terrain and places that are far apart in real life.

| At cruise | Chapter | Try this view |
| --- | --- | --- |
| 0–5 min | [Tasman Valley](https://endlessroad-alps.vercel.app/?s=0) | [Bonnet view on the approach](https://endlessroad-alps.vercel.app/?s=305&view=3) |
| 5–10 min | [Lake Pūkaki](https://endlessroad-alps.vercel.app/?s=5400) | [Waterfall from inside](https://endlessroad-alps.vercel.app/?s=6880&view=2) · [River mouth](https://endlessroad-alps.vercel.app/?s=9620) |
| 10–15 min | [Glacier Pass](https://endlessroad-alps.vercel.app/?s=10800) | [Snow on the switch into the pass](https://endlessroad-alps.vercel.app/?s=13840) |
| 15–20 min | [Silver Forest](https://endlessroad-alps.vercel.app/?s=16200) | [The gorge crossing](https://endlessroad-alps.vercel.app/?s=17684) |
| 20–30 min | [West Coast](https://endlessroad-alps.vercel.app/?s=21600) | [Estuary and evening light](https://endlessroad-alps.vercel.app/?s=25208) |

The URL accepts `s` in metres, `view` from 0 to 6 in camera order, and `quality=high`, `medium` or `low`. Add `paused`, `clean` or `debug` for a paused start, a hidden HUD or performance readouts.

## Startup and repeat visits

The first half of the meter tracks the scene files by byte count and completed decodes. Music loads independently. During the second half the engine prepares textures, builds the scene, streams terrain and warms the reflection probes, mirrors and shaders for five views. The meter reaches 100% after the opening frame finishes. The time estimate combines observed transfer speed with the last warmup duration for the selected preset, then adjusts to the current pace. Long stretches without progress show elapsed time instead.

Production builds fingerprint each file in `public/{terrain,models,textures,sound}`, the smaller mobile variants and the cover. Vercel serves these files and Vite's hashed bundles with one year of immutable caching. The HTML revalidates on each visit. The game also keeps successfully decoded media in Cache Storage and drops obsolete versions. If storage is unavailable it falls back to HTTP caching. No service worker intercepts navigation or scripts. A repeat visit still prepares the GPU and terrain.

## Rendering and checks

Both renderers share the same world, lenses and film development. The offline path integrates jittered exposures across a 1/48 second shutter. The live path aims for 24 presentations per second, steps the drive at 240 Hz and resolves a jittered image using depth and motion. It can reduce the sampling resolution while preserving the displayed dimensions. The vehicle, water and mirrors have separate motion and reflection handling.

Low, Medium and High have different moving resolution limits even on a 1× display. When the GPU falls behind, the renderer reduces sampling in proportion to each limit. Paused photos resolve at full display size. Changing quality preserves roadside sightlines and plant sizes.

Phones and tablets share one set of compact textures across quality changes. The build resizes the largest maps before download. Mobile Low, Medium and High target up to 0.54, 0.90 and 1.44 million display pixels respectively. Higher presets also increase shadow, reflection and cloud detail. The game lets outstanding frames finish before resizing. If the graphics device disconnects, **Resume in Low quality** restarts at the same point on the road. If a tab closes unexpectedly while applying High, the next load in that tab tries Low.

Run `npm test` for the deterministic tests. The browser checks need the development server at port 4178 and an installed copy of Chrome. Run GPU benchmarks one at a time. Use the preview build at 4180 for performance measurements.

```sh
# Against a production build on a separate preview port, run in two terminals
npx vite preview --host 127.0.0.1 --port 4192 --strictPort
node tools/check-loader.mjs
ONLY=mobile THROTTLE=3 node tools/check-loader.mjs  # 3 MB/s with 70 ms delay
WEBKIT=1 node tools/check-loader.mjs  # optional, requires Playwright WebKit with WebGPU
node tools/check-touch.mjs           # mobile gestures, High, rotation and device recovery
WEBKIT=1 node tools/check-touch.mjs
node tools/check-camera.mjs          # free look, roof, lane, presets and About
WEBKIT=1 node tools/check-camera.mjs
node tools/check-scenery.mjs         # moving bonnet frames on all three presets
WEBKIT=1 STRIDE=1 node tools/check-scenery.mjs
VIEW=6 OPEN=1 POSITIONS=305,5400,12124 OUT=.cache/drone node tools/check-scenery.mjs
node tools/check-sun.mjs             # check the solar disc against near and distant terrain
WEBKIT=1 node tools/check-sun.mjs

# Check the HTTP cache across a full Chrome restart on the deployed build
URL_BASE=https://endlessroad-alps.vercel.app/ node tools/check-http-cache.mjs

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

For a full lap, start the performance check at `s=0` with `N=1830` and a fresh name. The report counts distinct WebGPU canvas textures acquired over elapsed time. It also reports overwritten textures, timing percentiles, changes of sampling width, the minimum length of continuous road ahead and radio tracks used during the test. Physical display timings depend on the compositor and monitor.

With sound enabled, the game can also use audio device callbacks to wake the frame timer between browser updates. This is optional and does not change the mix, vehicle speed or shutter timing. The browser check runs with speaker output muted and exercises both this path and its fallback.

See [asset preparation](tools/ASSETS.md), [data and model credits](public/CREDITS.txt) and [third-party notices](public/THIRD-PARTY.txt).
