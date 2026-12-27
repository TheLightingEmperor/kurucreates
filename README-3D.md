# karankothari.com

A static site on Netlify with no build step on the server: the generated files are committed and served as they are.

- `/` is a sheet of postage stamps, one per piece of work, that you can tear apart; below it each piece has its own section.
- `/production/`, `/design/`, `/ai/` list everything. `/writings/`, `/thanks/` and `404.html` are small pages.
- `/room/` is the 3D room (three.js) that used to be the home page. Old links such as `/#videos` and `/#d-scrambler` still land in the right place.

## Run it
```
node serve.js 4329   # http://localhost:4329
```

## The flat pages

| Path | What |
|---|---|
| `room/js/content.js` | **All project text, links and video IDs**, shared by the flat pages and the room |
| `tools/site.mjs` | Writes every flat page: `node tools/site.mjs`. The order of the stamps, the home page sections and the longer copy are in it. Do not edit the generated HTML by hand |
| `tools/stamps.mjs` | Draws the stamps into `site/stamps/` with headless Chromium: `NODE_PATH=$(npm root -g) node tools/stamps.mjs` |
| `site/site.css`, `site/js/site.js` | Styles; viewer overlay, postcard form, KarasuCam demo, Minna Line, live clock and calendar |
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
Wasteland Scrambler concept by @nora.pragmatik. KarasuCam: the idea of snapping to vanish comes from VanishCam by JOJIN JOHN. Vanraj tiger model "Tiger" by Blender Artist (CC BY 4.0). three.js © three.js authors (MIT).
