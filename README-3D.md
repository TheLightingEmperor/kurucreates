# karankothari.com

A static site on Netlify with no build step on the server: the generated files are committed and served as they are.

- `/` is the studio: one room, six views. Scroll, click a name in the menu, or click a thing in the room.
- `/work/` is the same work as one page you scroll. People land there if their browser can't run 3D.
- `/production/`, `/design/`, `/ai/` list everything. `/writings/`, `/thanks/` and `404.html` are small pages.
- `/world/` is a playful extra: a world of stamps you walk through. The framed sheet of stamps by the studio door leads there. `/room/` is the first 3D room, kept for old links.
- Old links such as `/#videos` and `/#d-scrambler` go to the right view.

## Run it
```
node serve.js 4329   # http://localhost:4329
```

After changing anything in `studio/js`, `world/js`, `room/js` or the page templates, run both and commit the result:

```
node tools/site.mjs
node tools/build.mjs
```

The local server loads the source modules directly; add `?dist` to a URL to try the built file.

## The studio

The room is modelled in Blender by script and its light is ray-traced once, then stored: two light textures for the large surfaces, and a light value on every vertex of the small things. In the browser nothing has to be lit except what moves, so it looks like a render and runs on a phone.

| Path | What |
|---|---|
| `studio/js/main.js` | Loading, the views (`VIEW`), where Karan stands at each (`POSE`), picking, the frame loop |
| `studio/js/ui.js` | The card, the menu, scroll, swipe, keys, hover |
| `studio/js/things.js` | What stands in each niche (`NICHE`), the bike, the city |
| `studio/js/wall.js`, `board.js` | The cinema wall of films; the split-flap board of agents (one quad, every flap done in the shader) |
| `studio/js/crows.js`, `karan.js` | The flock; Karan's movement |
| `studio/js/mats.js` | Materials that read the stored light, and reflections corrected for the shape of the room |
| `tools/studio/arch.py`, `furnish.py` | The model: walls, windows, gallery; furniture and every object |
| `tools/studio/textures.py`, `city.py`, `crow.py` | Paint the materials and the view; sculpt the crows |

Text, links and videos come from `room/js/content.js`. To add a design piece: add it to `ITEMS`, give it a niche in `NICHES` in `arch.py` and a builder in `NICHE` in `things.js`, then re-bake.

### Changing the room itself
Needs Python with `bpy`, `numpy`, `pillow`, `xatlas`, `pyoidn`, `scikit-image`, `fast-simplification`, `fonttools`, `skia-pathops`, plus `gltf-transform`. `S` is any scratch folder with an `st` folder in it.

```
S=/tmp/bake python3 tools/studio/view.py out.png 720 450 16 "-.25,-5.3,1.62,-.12,2,1.42,54"   # a quick ray-traced still
S=/tmp/bake python3 tools/studio/bake.py 64 2048 4096                                         # samples, atlas sizes
S=/tmp/bake python3 tools/studio/export.py                                                    # writes studio/
```

## The world (`/world/`)

| Path | What |
|---|---|
| `world/js/main.js` | Boot, player and bike physics, camera, crow travel, frame loop. `W.landing` holds where you arrive on each stamp |
| `world/js/karan.js` | Karan's animation, all worked out live: gait with planted feet (inverse kinematics), gestures, riding pose |
| `world/js/districts.js` | What is printed on each stamp (`PRINT`) and what stands on it (`BUILD`) |
| `world/js/land.js` | The paper, the desk, the rails and the tram. `GRID` is the layout |
| `world/js/ink.js` | The look: two-tone shading and one full-screen pass that draws ink lines from depth |
| `world/js/kit.js` | Geometry builder (merges a district into one mesh), collisions, painted textures, standing letters |
| `world/js/ui.js`, `audio.js` | Panels, prompts, Kuru's lines (`SAY`), keys and touch; synthesised sound and music |
| `world/js/crows.js` | The flock |
| `world/models/karan.glb` | Karan, rigged: 46k triangles, 17 bones, one 2K texture. Made from `room/models/karan-avatar.glb`: unfolded from the seated pose, fused into one closed surface, left hand mirrored to the right, original texture baked across |
| `world/models/{bike,gauntlet,flintlock,tiger}.glb` | The real models, simplified, with colour painted on the vertices |

To add a stamp's scene: `PRINT` and `BUILD` in `districts.js` take local coordinates (x -14..14, z -17.5..17.5, north is -z). `d.b` builds still things, `d.S` makes them solid, `d.tick` animates, `d.spot` adds something to open.

URL switches: in the world `?at=kabe` starts on a stamp; everywhere `?phone` forces phone settings, `?nogov` stops the quality governor.

## The flat pages

| Path | What |
|---|---|
| `room/js/content.js` | **All project text, links and video IDs**, shared by the flat pages and the room |
| `tools/site.mjs` | Writes every flat page: `node tools/site.mjs`. The order of the stamps, the home page sections and the longer copy are in it. Do not edit the generated HTML by hand |
| `tools/stamps.mjs` | Draws the stamps into `site/stamps/` with headless Chromium: `NODE_PATH=$(npm root -g) node tools/stamps.mjs` |
| `site/site.css`, `site/js/site.js` | Styles; viewer overlay, postcard form (also used by the world), KarasuCam demo, Minna Line, live clock and calendar |
| `site/js/sheet.js` | The tearable sheet: cloth physics and drawing in plain WebGL2. Without WebGL2, or with reduced motion on, the same stamps show as a flat grid of links |
| `site/js/clock.js` | KABE's clock, with the gears in the movement's true ratios |
| `site/video/`, `site/minna/`, `site/img/` | Loops and stills recorded from the pieces themselves |
| `design/play/karasu/` | A copy of the KarasuCam demo and extension; the home page runs its engine |

To add a project: add it to `ITEMS` in `content.js`, give it a colour in `D` in `tools/site.mjs`, run `node tools/site.mjs`, and rebuild the room (below). For a stamp, also add it to `tools/stamps.mjs` and to `STAMPS` in `tools/site.mjs`.

# The 3D room

## Build before you push

The live page loads one built file, `room/dist/room-<hash>.js`, not the modules in `room/js`. After changing anything in `room/js`, run:

```
node tools/build.mjs
```

It rebuilds the file and points `room/index.html` at it; commit both. The local server keeps loading `room/js` directly (add `?dist` to try the built file). `esbuild` is the only tool needed; the script says where it looks for it.

Load speed notes: `?cold` forces a first-visit shader compile (the GPU's cache otherwise hides it), `?phone=1` forces the lighter phone settings, and `window.__marks` holds the timings. `room/poster-wide.jpg` and `room/poster-tall.jpg` are stills of the opening view shown while the room loads; retake them if that view changes (`W=1600 H=1000 sh tools/shot.sh posterwide "" "" 0.3`, and `W=780 H=1688 ... "phone=1"` for the tall one).

## Where things are
| Path | What |
|---|---|
| `room/index.html`, `room/room.css` | Page shell, loader, nav, panels, viewer overlay, the Netlify contact form |
| `room/js/main.js` | Renderer, post chain, staged build, frame loop, quality governor |
| `room/js/content.js` | **All portfolio text, links and video IDs** (edit here to add a project) |
| `room/js/shell.js` | Floor, walls, rainy window, beams, door, string lights |
| `room/js/desk.js`, `man.js` | Workstation, live screens, neon sign; Karan's avatar in the chair. It is a fused sculpt, so it only ever moves as a whole (chair swivel, lean, breathing): do not rotate the head bone, the face tears |
| `room/js/zone_video.js`, `zone_ai.js`, `zone_design.js` | The three corners |
| `room/js/cozy.js` | Couch, cat, bookshelf, plants, lamps, fridge, door corner |
| `room/js/nav.js`, `ui.js` | First-person walking (route-finding round furniture: edit `BLOCKS` when furniture moves), focus views, hotspots, keys, deep links; panels and overlays |
| `room/js/guide.js` | Kuru, the hovering guide: follows you, greets, runs the quick tour (5 stops) or the full tour (every piece), menu on click. Zone lines are in `ZONE_SAY`; item lines come from `content.js` |
| `room/js/eggs.js`, `audio.js` | The 27 secrets; all sound, synthesised in the browser (soft rain, slow pad chords, sparse bell notes) |
| `room/js/kit.js`, `tex.js`, `mats.js`, `screens.js` | Geometry helpers, painted textures, materials, live canvases |
| `room/vendor/three/` | three.js r186 + the add-ons used (MIT, licence included) |
| `room/models/flintlock.glb` | Extracted from the flintlock viewer page |
| `room/models/karan-avatar.glb` | Karan's seated avatar (0.9 MB). Made from his 150 MB Tripo export: 4.8 M → 76 k triangles, 8K → 2K textures (WebP), Draco, one head bone, fringe lifted and eyes painted on. Loaded by `man.js` |
| `room/js/reel.js` | The projector: intro video once → rolling reel of work poster frames → repeat; at the Videos corner a muted Vimeo player is laid exactly over the screen (shown only once it reports real playback) |

## Giving a project a place in the room
1. Add an entry to `ITEMS` in `room/js/content.js` (copy a neighbour).
2. In the matching zone file, register the object: `ctx.hit(mesh, { id: 'item:<id>', label })` and `ctx.spot('<id>', [x, y, z], { cam, look })`.
The panel, index list, marker, deep link (`/room/#<id>`) and prev/next all follow from those two steps.

## Controls
You stand inside the room (there is no outside overview). Drag to look, click the floor or use `W A S D` / arrows to walk, scroll to step forward and back, click anything. `1`–`5` glide to a corner, `0` returns to the entrance, `Esc` steps back from a corner (you stay standing there), `←/→` step through items while a panel is open, `M` sound. It opens straight into the room; sound is off until asked for. Deep links: `/room/#videos`, `/room/#ai`, `/room/#design`, `/room/#about`, `/room/#contact`, `/room/#d-scrambler` …

## Review tools (dev only)
- `sh tools/shot.sh NAME "px,py,pz,tx,ty,tz,fov;…" "only=desk,cozy"` — headless stills of the canvas into `_shots/`.
- `node tools/cdp.mjs "skip" wait:1500 "eval:__room.nav.go('ai')" wait:3000 shot:ai` — drives headless Chrome (clicks, keys, full-page screenshots).
- URL switches: `?skip` (no loader), `?only=desk,man`, `?noao`, `?nobloom`, `?msaa=4`, `?q=0.7`, `?cam=…`.

## Credits
Wasteland Scrambler concept by @nora.pragmatik. Anek typefaces (SIL OFL). KarasuCam: the idea of snapping to vanish comes from VanishCam by JOJIN JOHN. Vanraj tiger model "Tiger" by Blender Artist (CC BY 4.0). three.js © three.js authors (MIT).
