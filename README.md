> [!WARNING]
> # This fork is a work in progress, and it is meant to be deleted
>
> It shows [Endless Road](https://github.com/handcraftedsoft/longway) on a real PlayStation 3 through
> [ThreeRT](https://github.com/meshy-dev/ThreeRT). It is **not** a version of the game, not a release, and not something to
> build on.
>
> - **The game belongs to its authors at handcraftedsoft.** Play it, star it and follow it [there](https://github.com/handcraftedsoft/longway), not here.
>   Nothing is asked of its authors: there is no pull request, and none is planned.
> - **No line of the game is changed here.** Beside this notice and a few pictures the fork adds one link, `threert/`, to the
>   runtime. `main` is the original's `main`.
> - **The code that is still by hand is a debt of the runtime, not a feature of the game.** Everything for consoles is in the
>   runtime by now, [`console/world`](https://github.com/doodlewind/ThreeRT-dev/tree/feat/longway-ps3/console/world). What is
>   left are five files that describe this world and name no console,
>   [`console/ports/longway`](https://github.com/doodlewind/ThreeRT-dev/tree/feat/longway-ps3/console/ports/longway), with a list
>   of which capability has to replace each.
> - **The goal is that none of this exists.** The runtime takes in all of it, and the most a game would ever add is a small
>   `threert.json` that says a few facts about itself. That file does not work for this yet. On the day it does, this fork goes.
>
> The original has no licence, so nothing that is made from its assets is published here: no builds, no baked files. Expect
> broken things, and history that is rewritten.

## Endless Road on a PlayStation 3

| Chase | Driver |
| --- | --- |
| ![The Targa in the Tasman Valley from behind, on the console](docs/ps3/chase.jpg) | ![The driver's seat with both mirrors, on the console](docs/ps3/cabin.jpg) |

| Lake | Forest |
| --- | --- |
| ![The Targa by the glacial lake, on the console](docs/ps3/lake.jpg) | ![The road through the pines, on the console](docs/ps3/forest.jpg) |

| Coast at dusk | From the front |
| --- | --- |
| ![The coast road in the evening, on the console](docs/ps3/coast.jpg) | ![The Targa from the front, on the console](docs/ps3/front.jpg) |

The pictures were read back from a 2006 console: a 3.2 GHz Cell, 256 MB of memory and 256 MB of video memory. No streaming,
no emulator.

- **The simulation is the original's own code.** `drive.js`, `gearbox.js`, `director.js`, `route.js` and the encounters are
  compiled ahead of time from this source as they are: the car, the cruise, all cameras and cuts. They take 5.7 ms a frame.
- **The materials are the original's own code too.** They run once, in the browser, and draw the light that leaves every surface
  into textures and vertices. The console fetches those from its disk while one drives, and adds air, reflections and the grade.
- **The whole lap of 32 km at 30 frames a second**: 37 minutes of cruising in one go from the chase camera, 895 samples, no mean
  above 34.1 ms. In 16 of the samples a single frame took more than 40 ms, the longest 48.6. What gives way to the load is the
  picture: 784 to 1440 wide, half of the time above 1248, the smallest in the pine forest.

The valley, lake, pass, tunnels, forest and coast, the sheep, the car that comes the other way, the driver's seat and five more cameras have been seen on
the console. Pines are coarser there than in the original, waterfalls stand still, and the sound has not been compared yet. Laps
after the first are the first again; the open roof and the opening film are missing. The full list is
[with the port](https://github.com/doodlewind/ThreeRT-dev/tree/feat/longway-ps3/console/ports/longway#where-it-stands-2026-12-29).

To make it from this checkout, with the tools [listed there](https://github.com/doodlewind/ThreeRT-dev/tree/feat/longway-ps3/console/ports/longway#make-it):

```sh
git clone --recurse-submodules --shallow-submodules https://github.com/doodlewind/longway && cd longway
npm ci
cd threert && npm ci && cd ..
make() { node threert/console/world/make.ts "$1" --port threert/console/ports/longway --game . --out ~/longway-bake "${@:2}"; }
make bake
make pack    --device ps3
make program --device ps3
make send    --device ps3 --host 192.168.0.2
```

---

*From here on, the README of the original, unchanged.*

# Endless Road

A quiet drive from a glacial valley to the ocean in a late-sixties Porsche 912 Targa. Two suitcases ride on the roof. Open the Targa and a cream case travels on a chrome rack above the rear grille. There's no timer or destination.

[![Endless Road in Tasman Valley](film/opening.jpg)](https://endlessroad-alps.vercel.app/)

[Play Endless Road](https://endlessroad-alps.vercel.app/) · [Browse the gallery](REVIEW.md) · [Credits](public/CREDITS.txt)

[v2 picture sequence](film/evolution.jpg) · [Inside the Targa](film/reveal.jpg) · [Body study](film/studio.jpg)

Endless Road is a fan-made, non-commercial tribute to nature and classic Porsches. This project has no affiliation, sponsorship, or business relationship with Porsche AG. You can also read this notice under **Settings → About Endless Road**.

## Take the wheel

Use a browser with WebGPU and hardware acceleration. Desktop Chrome is recommended. Phones and tablets start on Low unless you have saved a preference or set one in the URL.

The opening film follows the same lakeside bend from a single white point to the full Southern Alps. It runs for two and a half minutes while the drive loads. Tap **Sound on/off** or press **M** for sound if the browser needs a gesture. As soon as the car and road are ready, choose **Skip intro** or press Space, Enter or Escape. Watching through the end starts you in the driver's seat beside Lake Pūkaki. Skipping takes you to the start of the trip in Tasman Valley.

Use **Replay intro** in Settings or press **I** during a drive. The car waits at the same position, with the same camera and pause state, until you skip or finish the film. A direct link to a camera or location and the system's reduced-motion setting open the illustrated route notes instead. You can also set `?intro=0` or `?intro=1` explicitly.

The radio plays when you enter the drive if sound is enabled. Tap the song to pause or use the next-track button to change it. During the route notes, tap **Listen while loading** to start the radio early. You can also tune by tapping either end of the radio scale in Driver view.

A few rare roadside encounters appear along the way. Turn **Settings → Roadside encounters** off at any time to have the road to yourself. On touchscreens, a small horn or headlight button appears when you can interact. The wheel centre also sounds the horn. On a gamepad press the left stick to flash or the right stick to honk. For a closer view of the luggage, leave the camera on Cinema when parking with the roof open.

At the start of the road the flat-four cranks, catches and settles before the driver selects first. Pause the radio with **J** to hear the engine on its own.

On a touchscreen, **drag in the upper half to look around**. In the lower half, drag left or right to steer, up to accelerate and down to brake. You can steer with one finger while looking with another. Lift your finger to let Scenic Cruise take over, or tap the steering wheel for sustained manual control. The guide fades away as you drive. Tap the road to reveal the controls and tap **?** for the guide. The camera changes your view, the speaker toggles sound, and the waves pause the radio. Tap a dot or drag along the route to change location.

To run a local copy, use a recent Node.js release and npm from the project directory.

```sh
npm ci
npm run build
npm run preview -- --host 127.0.0.1 --strictPort
```

Open [the local preview](http://localhost:4180/). The repository includes all driving assets and music. For live development use `npm run dev` and [port 4178](http://localhost:4178/).

Scenic Cruise starts in the right lane. The full intro leaves you in Driver view. Skip it to start in Cinema, which changes cameras as you travel. Press **C** to change views. Toggle sound with **M**. The controls fade when left alone. Move the pointer to bring them back. Settings include Light Ivory 6804, Sand Beige 6807, three graphics presets and independent master, road and radio volume.

| Control | Action |
| --- | --- |
| W / S or ↑ / ↓ | Accelerate and brake |
| A / D or ← / → | Steer |
| R | Toggle Scenic Cruise and sustained manual driving |
| Q / E | Shift down or up and take manual control |
| 1–5 / 0 | Select a gear directly or coast in neutral |
| X | Hold the clutch pedal down |
| C | Cycle Cinema, Chase, Driver, Bonnet, Touring, Portrait and Drone |
| Mouse drag | Orbit the car or turn your head. Release to centre the view |
| Shift + drag | Steer sideways, accelerate up, brake down |
| G | Open or close the Targa roof |
| I | Replay the opening film |
| Space or P | Pause and resume |
| [ and ] | Go to the previous or next chapter |
| M, J, N | Toggle sound, toggle the radio, skip a track |
| Shift + N | Tune back one station |
| L, B | Flash the headlights, sound the horn |
| H, F, ? | Hide or show controls, full screen, keyboard help |
| Backtick | Frame rate, rendering time and streaming diagnostics |

Scenic Cruise shifts for you, including during brief steering, throttle and brake inputs. Let go and cruise resumes after a short delay. For manual driving press **R** or make a shift. Select **Driver** with **C** to see the right hand work the dog-leg lever. Press **0** for neutral, shown as **N** on the dash. Press **E** for first and **Q** to return to neutral. The driver handles the clutch and matches revs unless you hold **X**. An unsafe downshift is refused. Press **R** to resume cruise.

On touchscreens, tap the steering wheel for manual control and use **−** and **+** to shift while steering. A standard gamepad uses the left stick and triggers, D-pad down/up to shift, and the right face button for the clutch. The vibration slider adjusts engine and shift motion. It defaults to zero when the browser requests reduced motion.

To hold a composition, pause and drag. Press **Esc** or choose the view again to reset it.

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

The URL accepts `s` in metres, `view` from 0 to 6 in camera order, and `quality=high`, `medium` or `low`. Add `paused`, `clean` or `debug` for a paused start, a hidden HUD or performance readouts. Add `rolling` to skip ignition at station zero. Later stations and chapter jumps always start with the engine running.

## Startup and repeat visits

The first half of the loading meter tracks the scene files by byte count and completed decodes. Music loads independently. During the second half the renderer prepares textures, builds the scene, streams terrain and warms the reflection probes, mirrors and shaders for five views. The meter reaches 100% after the opening frame finishes. The route notes' time estimate combines observed transfer speed with the last warmup duration for the selected preset, then adjusts to the current pace. Long stretches without progress show elapsed time instead.

Production builds fingerprint each file in `public/{terrain,models,textures,sound}`, the smaller mobile variants and the cover. Vercel serves these files and Vite's hashed bundles with one year of immutable caching. The HTML revalidates on each visit. The game also keeps successfully decoded media in Cache Storage and drops obsolete versions. If storage is unavailable it falls back to HTTP caching. No service worker intercepts navigation or scripts. A repeat visit still prepares the GPU and terrain.

## Rendering and checks

Both renderers share the same world, lenses and film development. The offline path integrates jittered exposures across a 1/48 second shutter. The live path aims for 24 presentations per second, steps the drive at 240 Hz and resolves a jittered image using depth and motion. It can reduce the sampling resolution while preserving the displayed dimensions. The vehicle, water and mirrors have separate motion and reflection handling.

Low, Medium and High have different moving resolution limits even on a 1× display. When the GPU falls behind, the renderer reduces sampling in proportion to each limit. Paused photos resolve at full display size. Changing quality preserves roadside sightlines and plant sizes.

Phones and tablets share one set of compact textures across quality changes. The build resizes the largest maps before download. Mobile Low, Medium and High target up to 0.54, 0.90 and 1.44 million display pixels respectively. Higher presets also increase shadow, reflection and cloud detail. The game lets outstanding frames finish before resizing.

If the graphics device disconnects during startup, the game tries once more on Low with compact textures and GPU timing queries disabled, even on desktop. If the device disconnects while driving, **Resume in Low quality** restarts at the same point on the road. If a tab closes unexpectedly while applying High, the next load in that tab tries Low.

See [the opening film](tools/INTRO.md) for the timeline, camera and grip controls, capture commands and verification steps. The [Targa study](tools/coachwork/README.md) documents the body dimensions and photo comparisons.

The [roadside notes](tools/ENCOUNTERS.md) give away all four secrets and include locations and playback checks.

Run `npm test` for the deterministic tests. The browser checks need the development server at port 4178 and an installed copy of Chrome. Run GPU benchmarks one at a time. Use the preview build at 4180 for performance measurements.

```sh
# Against a production build on a separate preview port, run in two terminals
npx vite preview --host 127.0.0.1 --port 4192 --strictPort
node tools/check-loader.mjs
URL_BASE=http://127.0.0.1:4192/ node tools/check-intro.mjs --watch
ONLY=mobile THROTTLE=3 node tools/check-loader.mjs  # 3 MB/s with 70 ms delay
WEBKIT=1 node tools/check-loader.mjs  # optional, requires Playwright WebKit with WebGPU
node tools/check-graphics.mjs        # Chrome adapter failures, preflight loss and retry
node tools/check-touch.mjs           # mobile gestures, High, rotation and device recovery
WEBKIT=1 node tools/check-touch.mjs
URL_BASE=http://127.0.0.1:4192/ node tools/check-encounters.mjs
URL_BASE=http://127.0.0.1:4192/ PHONE=1 node tools/check-encounters.mjs
URL_BASE=http://127.0.0.1:4192/ WEBKIT=1 node tools/check-encounters.mjs
node tools/check-visitor-targets.mjs  # resize while roadside actors compile on a phone
WEBKIT=1 node tools/check-visitor-targets.mjs
node tools/check-journey.mjs         # homepage, manual gears, paused replay and cruise
WEBKIT=1 node tools/check-journey.mjs --watch  # full film and the same checks on a touch layout
node tools/check-camera.mjs          # free look, roof, lane, presets and About
WEBKIT=1 node tools/check-camera.mjs
WEBKIT=1 PHONE= node tools/check-camera.mjs   # WebKit desktop
PHONE=1 node tools/check-camera.mjs          # Chrome touch
node tools/check-scenery.mjs         # moving bonnet frames on all three presets
WEBKIT=1 STRIDE=1 node tools/check-scenery.mjs
VIEW=6 OPEN=1 POSITIONS=305,5400,12124 OUT=.cache/drone node tools/check-scenery.mjs
node tools/check-sun.mjs             # check the solar disc against near and distant terrain
WEBKIT=1 node tools/check-sun.mjs

# Offline engine takes use the dev server and FFmpeg. Live shifts use the preview.
URL_BASE=http://127.0.0.1:4178/ node tools/check-engine.mjs
URL_BASE=http://127.0.0.1:4192/ node tools/check-shift.mjs
URL_BASE=http://127.0.0.1:4192/ TOUCH=1 node tools/check-shift.mjs
# Prefix any of the three commands above with WEBKIT=1 to test that engine.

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
