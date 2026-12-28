# karankothari.com

A static site on Netlify with no build step on the server: the generated files are committed and served as they are.

- `/` is the room: Karan at his desk on a rainy night, and Kuru, a small robot who shows visitors around. Click things, use the menu, or take the tour.
- `/work/` is the same work as one page you scroll. People land there if their browser can't run 3D.
- `/production/`, `/design/`, `/ai/` list everything. `/writings/`, `/thanks/` and `404.html` are small pages.
- `/world/` is a playful extra: a world of stamps you walk through, linked from the footer of the flat pages. `/room/` redirects to `/`.
- Old links such as `/#videos` and `/#d-scrambler` go to the right view.

## Run it
```
node serve.js 4329   # http://localhost:4329
```

After changing anything in `room/js`, `world/js` or the page templates (`tools/room/page.html` is the home page), run both and commit the result:

```
node tools/site.mjs
node tools/build.mjs
```

The local server loads the source modules directly; add `?dist` to a URL to try the built file.

## The room

Everything in the room is built by script in the browser (`room/js`). Its light is ray-traced once in Blender and stored in `room/light/`: textures for walls, floor and large furniture, and a value on every point of the small things. There are two layers, warm (the lamps) and cool (the night, the neon, the screens), so the wall switch and the lamps still work. Only Karan, Kuru, the cat and models that load late are lit live.

| Path | What |
|---|---|
| `room/js/main.js` | Loading, the frame loop, and `restLights()`: what is still lit live |
| `room/js/light.js` | Reads the stored light and puts it on the meshes |
| `room/js/nav.js` | The opening view (`ctx.views.home`), walking, clicking, keys |
| `room/js/guide.js`, `kuru.js` | Kuru: what he says, where he flies, his face |
| `room/js/shell.js`, `cozy.js`, `desk.js`, `zone_*.js` | The room itself and everything in it |
| `room/js/ui.js`, `room/room.css` | The card, films and viewers, the form |
| `room/js/content.js` | All text, links and videos, also used by the flat pages |
| `tools/room/scene.py` | The lamps, the moon and the glow of the screens |

Changing words, links or colours needs nothing more than the two commands above. If you add, remove or move an object, the stored light no longer matches: the room notices, and falls back to its plain live lights until you bake again.

### Baking the light
Needs the local server running, Playwright, and Python with `bpy`, `numpy`, `scipy`, `pillow`, `xatlas` and `pyoidn`. `S` is any scratch folder with an `st` folder in it; `bpy` is looked for in `$S/bpy` too. The final quality takes about half an hour on four cores.

```
node tools/room/dump.cjs                                                              # saves the room as the browser builds it
S=/tmp/bake python3 tools/room/view.py out.png 640 400 16 "3,1.9,2.7,-.75,1,-1.5,60"  # a quick ray-traced still, to judge the lamps
S=/tmp/bake python3 tools/room/bake.py 40 2048 3072                                   # samples, wall and furniture texture sizes
S=/tmp/bake python3 tools/room/pack.py                                                # writes room/light/
```

`?live` shows the room with live lights only, `?phone` forces phone settings.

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

It rebuilds the file and points `index.html` at it; commit both. The local server keeps loading `room/js` directly (add `?dist` to try the built file). `esbuild` is the only tool needed; the script says where it looks for it.

Load speed notes: `?cold` forces a first-visit shader compile (the GPU's cache otherwise hides it), `?phone=1` forces the lighter phone settings, and `window.__marks` holds the timings. `room/poster-wide.jpg` and `room/poster-tall.jpg` are stills of the opening view shown while the room loads; retake them if that view changes (`W=1600 H=1000 sh tools/shot.sh posterwide "" "" 0.3`, and `W=780 H=1688 ... "phone=1"` for the tall one).

## Where things are
| Path | What |
|---|---|
| `tools/room/page.html`, `room/room.css` | Page shell, loader, nav, panels, viewer overlay, the Netlify contact form |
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
The panel, index list, marker, deep link (`/#<id>`) and prev/next all follow from those two steps.

## Controls
The page opens on a view of the whole room. Click the floor and you are standing in it: drag to look, click the floor or use `W A S D` / arrows to walk, scroll to step forward and back, click anything. `1`–`5` glide to a corner, `0` returns to the entrance, `Esc` steps back from a corner (you stay standing there), `←/→` step through items while a panel is open, `M` sound. It opens straight into the room; sound is off until asked for. Deep links: `/room/#videos`, `/room/#ai`, `/room/#design`, `/room/#about`, `/room/#contact`, `/room/#d-scrambler` …

## Review tools (dev only)
- `sh tools/shot.sh NAME "px,py,pz,tx,ty,tz,fov;…" "only=desk,cozy"` — headless stills of the canvas into `_shots/`.
- `node tools/cdp.mjs "skip" wait:1500 "eval:__room.nav.go('ai')" wait:3000 shot:ai` — drives headless Chrome (clicks, keys, full-page screenshots).
- URL switches: `?skip` (no loader), `?only=desk,man`, `?noao`, `?nobloom`, `?msaa=4`, `?q=0.7`, `?cam=…`.

## Credits
Wasteland Scrambler concept by @nora.pragmatik. Anek typefaces (SIL OFL). KarasuCam: the idea of snapping to vanish comes from VanishCam by JOJIN JOHN. Vanraj tiger model "Tiger" by Blender Artist (CC BY 4.0). three.js © three.js authors (MIT).
