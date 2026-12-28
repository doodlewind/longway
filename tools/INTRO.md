# Opening film

Endless Road opens on the bend at Lake Pūkaki. The camera, mountain
outline, wheel centres and roof luggage stay in the same part of the
picture as the rendering changes. The last take hands control to the
driver at 6,532.78 m. The game never downloads a movie.

## The cut

| Seconds | Picture |
| --- | --- |
| 0–15 | A point blooms into white phosphor lines, roadside posts and the Targa outline |
| 15–31 | Eight-bit sprites and a limited palette |
| 31–48 | Sixteen-bit scanlines, layered peaks, lake and pines |
| 48–64 | A wireframe sweep reveals the flat-shaded 3D car |
| 64–80 | Vertex lighting, coarse UV interpolation, snapped geometry and unfiltered textures |
| 80–97 | Smooth bodywork, filtered textures, cube reflections and distance fog |
| 97–114 | Moving shadows, foliage, surface normals and a reflected lake |
| 114, 118, 122, 126, 130 | Surface response, reflections, shadows, air and water, then film colour |
| 135–150 | The phone pulls away, the left hand turns the key, the driver looks up and cruise begins |

[`timeline.js`](../src/intro/timeline.js) owns captions, focus pulls, cue
times and the 24 fps grid. Edit times there. There are seven historic
cards and five brief modern cards. The last fades before the bezel appears.
The year identifies the graphic style. These are original scenes.

The page paints a white point directly from HTML. The early scenes run
in a worker with two transferable canvases, with a local path for browsers
without transfer support. The 3D epochs import WebGL2 only after the
sprites begin. On a graphics context failure the raster road keeps moving.
[`bend.js`](../src/intro/bend.js) projects the survey and provides a common
chase lens for the historic road and the live shot.

The game prepares its normal renderer and route in parallel. The loading
meter unlocks Skip after the selected first view has actually rendered.
Slow loading can hold the edit while roadside objects keep moving. Only
the document clock can cut to the next era. If world assembly stalls
that clock, the worker advances the current drawing independently. A
late clock update cannot unwind the drawing or shorten the next caption.
The worker schedules a drawing every 1/24 second. With sound enabled,
the drive's audio worklet can wake it directly over a MessageChannel,
even during a long task on the page. This uses the player's existing
audio context. It never changes the mix or sets the film time. The
worker returns the connection on a skip or at the first live shot.
While the Alps and cockpit are on screen, a temporary listener on that
same port wakes the live renderer. Closing the film removes the listener
without disturbing the drive. Replays reuse the worklet.

With sound off or worklets unavailable, the drive's sleeping clock
supplies extra wake-ups if presentation callbacks arrive late. The
worker splits its waits when the OS delays a full 8.33 ms sleep. It
returns to a single wait per tick when the timer is punctual. Browsers
without shared memory use timeouts. All sources share one deadline
and one drawing slot. A long stall resets the
deadline. A hidden tab stops both the worker clock and the film clock.
The illustrated route notes remain available with `?intro=0`, a direct
view or location, or reduced motion.

## Camera and cockpit

[`take.js`](../src/intro/take.js) borrows the live renderer. It owns the
temporary optical settings and restores all five layers on exit. At the
cut into the cabin, a second lens keeps the chase moving on the handset.
The parked car stays still. The phone samples linear light, so the same
lens and film pass develop both images together.

The normal path exposes the brief phone sequence on the local GPU during
the earlier epochs. When there's time in hand, it submits one frame at
a time at roughly 10 Hz. A packed HDR strip uses at most 96 MiB on desktop or
26 MiB on mobile. Its frame sizes follow the projected display. Resizing
or losing access to the extra storage uses a live second lens instead.
Skip cancels remaining preparation. A replay leaves the current Drive
object and its station untouched.

If preparation finishes early, the live renderer can sit idle for nearly
a minute. At 112.3 seconds it draws five frames behind the HD scene and
holds the first modern view for the cut. Each draw completes before the
next starts. Two slow samples can reduce render scale in time for the
first click. A single cold draw leaves the selected quality alone.

[`reveal.js`](../src/intro/reveal.js) authors the eye, handset and
left wrist in car coordinates. The removable roof, wheel and steering
column share the driving rig. `state.intro` exists only on film poses.

* `device` contains the handset transform, display brightness and glass blend.
* `leftHand` supplies the wrist, orientation, finger offsets and blend strength.
  Steering solves the pose first. The prop grip modifies only joints 0, 1
  and 4. The right palm at 5, additional finger joints and the steering
  shaft are independent. All three GPU passes share the arm slot count.
* `ignition` drives the lock, fob, indicators and local gauge animation.
  `contacts` in the timeline defines the key events relative to the pullback.
  The sound cues use those same events on a temporary bus connected to the
  player's master. The radio resumes on exit.

During warm-up a small HDR cube captures the steering column, glove and
side window once, as seen from the lock. Only the key assembly uses it.
The exterior probe still drives the rest of the brightwork. The key ring
and stitched leather fob pivot from the eye in the bow through all four
barrel positions.

The left and right door cards differ. The driver's low pull leaves space
for the sleeve, and the passenger has a tall grab handle. The packed
glove and cuff are checked against the driver door hardware at 24 fps
in [the hand tests](../tests/intro-hand.test.mjs). The handset settles
on the thigh after the fingers withdraw from its underside.

The ordinary steering input, shifter geometry and drive simulation stay
independent of this sequence. The left hand returns to the wheel and the
camera reaches the normal Driver lens before cruise moves the car.
The parked shot uses a private Drive. Only a first viewing that runs to
completion calls `atRest` on the player's Drive. The controls fade up
2.4 seconds after the handoff, or immediately on user input. Skipping
and returning from a replay show the controls straight away.

### Integration with a manual drivetrain

* Keep the driving camera in `driverView(aspect, state)`. Both the last head
  movement and the next frame in `Director` use the same lens. Pass
  the car state to both calls. The presence of a shift phase selects
  a wider portrait composition with space for the moving lever. The
  phase value never pans the camera. Below 0.65 width to height, the eye
  moves back and up to retain the tachometer without looking through
  the driver's sleeve. Apply any motion of the driver
  relative to the seat after the fixed lens is set.
* In `cabin.js`, a moving lever replaces the static knob and `knobTex`.
  Keep the lever's own update outside the cockpit visibility check.
  The film only needs `handset`, `captureLock` and the normal steering rig.
* If the driving rig uses another matrix for the right fingers, set
  `armSlots` in `grip.js` to seven, keeping `arm` exported. Initialise the
  right finger weights before the GPU uploads the coat. Solve the drive
  first, then run `propGrip` and retain both the current and previous
  left-hand blends. The shadow pass packs these after the joint matrices.
* When the drive supplies `ignite()`, that method owns the neutral gear
  and clutch. The cut transfers the elapsed key time and last dial reading.
  The mix uses a single master bus. The phone plays the cruise loop from
  the same flat-four bank that the drive uses. If the bank is unavailable,
  the quieter arcade sound continues until the phone dips. The timed
  turnover recording follows the key. The live drive comes in at idle.

## Rebuilding assets

The repository contains the ready-to-use files. Rebuild the relevant
part after changing the source survey, texture sets or Targa. The
[driver recipe](ASSETS.md#coachwork-luggage-and-driver) covers the glove
and its three poses.

```sh
node tools/intro-divide.mjs        # divide.bin and firn.jpg
node tools/intro-atlas.mjs         # slate.jpg and shoots.jpg
node tools/coachwork/touring.mjs  # touring.bin from the packed Targa
```

## Inspecting the film

With `npm run dev` running, use `?rehearse` to hold the opening.
`await roadIntro.seek(48.25)` shows the wireframe. Wait until
`roadIntro.ready` is true for times from 114 seconds onward.
`roadIntro.play()` resumes. Add `&preroll` to test the phone strip.
A normal launch has no seek control.

```sh
node --test tests/intro*.test.mjs
node tools/study-epochs.mjs 0 12 18 35 48.25 54 73 84 104
node tools/check-leader.mjs        # production preview on port 4192
node tools/check-intro-stream.mjs  # same preview, slow first load and warm replay
node tools/check-intro-cadence.mjs # same preview, composited motion in each historical era
node tools/check-intro-cadence.mjs --sound
node tools/check-intro-cadence.mjs --local --quick --sound
node tools/check-intro.mjs --skip
node tools/check-intro.mjs --watch
node tools/check-intro.mjs --trace
W=390 H=844 TOUCH=1 QUALITY=low node tools/check-intro.mjs --preroll
WEBKIT=1 W=390 H=844 TOUCH=1 QUALITY=low node tools/check-intro.mjs --preroll
TIMES='115 136 149' node tools/check-intro.mjs --preroll --stress
W=1920 node tools/check-intro.mjs --pace
W=1920 node tools/check-intro.mjs --pace --silent
```

The leader check holds all scripts and stylesheets and measures the first
paint with three simulated network profiles. It needs Chrome and a local
production build. The stream check holds back the Targa, rotates a narrow
touchscreen during the first cut and checks for repeat downloads on reload.
The WebKit command needs Playwright WebKit with WebGPU.

Use `--trace` for an uninterrupted pass without mid-film screenshots.
It checks every title's readable interval and logs delayed display
callbacks separately from rendered frames.

The cadence check records a small copy of Chrome's output with captions
and controls hidden. It counts consecutive picture changes over 6.9 seconds
per era. Capture adds overhead. Compare runs on the same machine.
`--sound` enables the in-game mix while Chrome mutes the speakers.
By default this check measures the muted opening.
`--local` forces the fallback without transferred canvases. `--quick`
samples the sprites, flat polygons and HD shaders.

Set `URL_BASE` with a trailing slash to test a production preview.
`--watch` measures actual playback, handoff and replay. `--trace`
checks all captions during uninterrupted playback. `--pace` starts at
the first live shot. Both tracing and pacing report the median, 95th
and 99th percentiles and maximum for submission and completion gaps,
CPU time and GPU time. They exclude the held preparation frame and
the final handoff. Use `--silent` to exercise the clock without sound.
`--stress` also tests repeated pullbacks, rotation,
a simulated phone cache failure, an interrupted restore and sound on return.

With Chrome, FFmpeg and the development server, `node tools/intro-reel.mjs`
records 3,600 exposures at 1080p and the same effects mix from an offline
audio context. It retains the DOM captions and focus pulls, hides the
controls and uses the live second lens. It can take longer than playback.
The MP4 has chapter marks for the seven eras, five lens changes and
four cockpit beats. Use `FIRST=114 node tools/intro-reel.mjs --encode`
for a 36-second cut from existing frames. Each encode writes the same
`.cache/intro/film/Endless Road.mp4`, so move it before making another cut.
Use `--resume` after interruption or
`FIRST=135 node tools/intro-reel.mjs --pictures` followed by
`node tools/intro-reel.mjs --encode` to replace the last shot.

For a portrait cut, `W` and `H` set the CSS viewport. `DPR` controls
the scale of the recorded frames. Keep the portrait frames separate.
Use `--preroll` to exercise the real-time phone cache.

```sh
OUT=.cache/intro/portrait W=390 H=844 DPR=2 TOUCH=1 QUALITY=low FIRST=114 node tools/intro-reel.mjs --preroll
```

Generate contact sheets after capturing the reel and the [unloaded
shell](coachwork/README.md). The default output directory is the same
as the film. To refresh only the three review sheets in the repository,
run the following from the project root.

```sh
node tools/coachwork/views.mjs
GALLERY=film node tools/intro-gallery.mjs
```
