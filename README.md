# Highway Runner: Lorry Chase

A mobile-first, landscape 3D lorry-chase game set on Kerala-style highways. Built with **HTML5, JavaScript and Three.js**, with an optional **Blender → GLB** asset pipeline.

## Run

Serve the folder over HTTP (ES modules require a server). From the project root:

```powershell
node -e "const h=require('http'),f=require('fs'),p=require('path'),m={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json'};h.createServer((q,r)=>{const u=q.url.split('?')[0],x=p.join(process.cwd(),u==='/'?'index.html':u);if(!f.existsSync(x)||f.statSync(x).isDirectory()){r.writeHead(404);r.end();return}r.writeHead(200,{'Content-Type':m[p.extname(x)]||'application/octet-stream'});f.createReadStream(x).pipe(r)}).listen(8000,()=>console.log('http://localhost:8000'))"
# open http://localhost:8000 in a browser (landscape, touch or keyboard)
```

(If you have a real Python install — check `python --version` — `python -m http.server 8000` works too; the Windows Store `python` stub does not.)

No build step and no external CDN dependencies — Three.js and GLTFLoader are vendored in `vendor/`.

## Controls

| Action | Touch | Keyboard |
|---|---|---|
| Steer | Drag steering wheel (bottom left) | `A`/`D` or `←`/`→` |
| Accelerate / Brake | Pedals (bottom right) | `W`/`↑`, `S`/`↓` |
| Handbrake | HAND BRAKE button | `Space` |
| Horn | HORN button | `H` |
| Indicators | ◀ / ▶ buttons | `Q` / `E` |
| Headlights / Wipers | LIGHTS / WIPERS buttons | `L` / `P` |
| Switch camera | CAM button | `C` |
| Pause | II button | `Esc` |

Camera modes: **Top-down**, **Angled chase**, **Cabin view** (dashboard, gauges, mirrors, wipers), plus automatic **Cinematic zoom** on near misses and crashes.

## Gameplay

- **Heavy truck physics**: slow acceleration, long braking distance, wide turns, spring-damper trailer swing, load weight, fuel and component wear.
- **Traffic**: cars, buses, autos and bikes that yield to the horn.
- **Police chase**: wanted levels 1–5 — jeeps tail and flank, barricades, spike strips, roadblocks and a helicopter spotlight. A "busted" meter fills when stopped near police. Escape via fuel-station hideouts, side roads and tunnels.
- **10 levels**: town, highway, market, ghat, night, monsoon, bridge, city, toll plaza, port — each with news-bulletin cutscenes, 1–5 star ratings and star-based unlocking.
- **Garage**: diesel, engine, tyres, brakes, bodywork and 5 upgrade tracks; progress saved in `localStorage`.

## Blender asset pipeline (optional)

The game runs immediately with procedural Three.js meshes in `src/three/models.js`. To generate higher-detail GLB models with Blender 4.x:

```powershell
blender -b --python tools/blender_build_assets.py
```

This writes `assets/models/*.glb`. Then list the filenames you want to use in `assets/models/manifest.json`, e.g.:

```json
["cab", "trailer", "jeep", "car", "bus", "palm"]
```

`src/three/assetLoader.js` loads those GLBs through `GLTFLoader` and falls back to the procedural model for anything not listed. Both pipelines share the same coordinate convention (front = glTF `-Z`, up = `+Y`, origin on the ground, 1 world unit = 0.03 m).

## Automated tests

Headless Edge/Chromium smoke tests (via `playwright-core` in `tools/`):

```powershell
cd tools
node smoke.mjs    # Phase 1: driving, controls, camera modes, results
node phase2.mjs   # Phase 2: wanted escalation, hazards, busted, hideout, news
node phase3.mjs   # Phase 3: cabin, cinematic, touch, garage, all 10 levels
```
