# 1300Rally

Choose from eight Dacias and 26 rally liveries. Drive a time trial, run all six stages over 20.73 km, or race five AI drivers in **Rally Battle**. Each car has an extra reinforced Battle version. The routes through Bâlea, Păltiniș, Mărișel, Cheile Bicazului, Dobrogea and Transalpina are original courses inspired by Romanian roads. The stages use visual pace notes. Settings and best times are stored locally when the browser permits storage.

## Play on your computer

Use a desktop browser with WebGL 2 and hardware acceleration. Your computer runs the driving simulation at 120 Hz, renders the scene and mixes the sound. The game only needs a static file server.

From a checkout with Node.js 22.12 or newer, run `npm ci` and `npm run dev`, then open the local address printed by Vite. Choose **Time trial** and **Start stage**. Use **WASD** or the arrow keys to drive and **C** to change camera.

For offline play, run `npm run portable` and open `release/1300Rally.html`. This single file includes the game, fonts and scenery. The build also writes `release/Dacia Rally.html` for existing links and local saves. The development server, hosted game and offline file have separate browser storage.

If a graphics or loading error appears, **Start light mode** keeps your saved graphics settings and car choice intact. This starts the original Dacia on the studio floor, limits the garage cache to one car, skips multisampling and starts at Low detail. Use **Restore standard graphics** on the title screen to leave light mode. To serve the built game locally, run `npm run build` then `npm run preview` and open the printed localhost address.

The opening movie brings the selected car to the timing line before the countdown. The finish replays the last part of the actual run in slow motion and follows the car as it brakes past the line. Classification is already final at the crossing. Choose both movies, finish only or off under Settings → Stage movies. Restart goes straight to the countdown.

Turn on **Dynamic weather** with **W** or the left stick button before a time trial, Full Rally or Battle. The forecast shows the order of conditions for that route. Fronts follow race time, so pausing, a time penalty or a replay won't move a shower. Grip changes under each tyre. A line dries ahead of the surrounding road and the spring on Transalpina keeps flowing in dry weather. Before the next Full Rally stage you can change the forecast again. Fixed and dynamic times, ghosts and Battle results are separate. A rally with mixed settings compares only with the same sequence of conditions.

Try the chase camera on Dobrogea to see pale dust settle on the boot and wheel arches. On Păltiniș, put two wheels through a muddy verge, then stop in the rain. Dust runs off first. Heavier mud softens and lifts more slowly. Shelter under the Bâlea gallery stops the rain reaching the car.

On Transalpina, drive through the spring at 3.53 km to rinse the wheels, sills and lower doors. A deep splash washes more off the side that hits the water. Muddy water can coat it again. In Battle, clean spray from a rival helps clear the windscreen. **J** washes the windscreen only. Recovery preserves the remaining dirt and a new stage starts clean.

With finish movies enabled, the director follows the finish or retirement with up to three highlights from your run. **Right** advances to the next shot. **Enter** skips to the result. Press **H** there to watch them again, even if you turned movies off.

## License and contributions

Fork this repository to make changes. Open a pull request if you want to propose a change to the main game. Include the results of `npm test` and a screenshot or short clip for visual changes.

The code uses the [MIT license](LICENSE). Original assets are available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), including for commercial use with credit. See the [asset guide](ASSETS.md) for a sample credit and the separate terms for third-party material.

## Controls

Each countdown highlights the camera, restart and road recovery keys in gold. The guide stays visible while you wait at the line and fades as you drive away. It follows your keyboard or gamepad input and shows the shift keys in manual mode. For the full list during a stage, press **Esc** and choose **Controls**.

| Action | Keyboard |
|---|---|
| Menus | Arrows and Enter |
| Skip a stage movie | Enter, Space or Esc |
| Throttle, brake, steer | W, S, A, D or arrow keys |
| Reverse in automatic | Hold the brake at a stop |
| Handbrake | Space |
| Shift down or up in manual | Q or E |
| Cycle cockpit, hood, chase and over the shoulder | C |
| Select a camera directly | 1, 2, 3, 4 |
| Hold to look back | X or right stick down |
| Show or hide gloved hands in the driver’s-eye view | G |
| Cycle automatic, fast and off for the wipers | V |
| Wash the windscreen and wipe twice | J |
| Switch the rally lamps | L |
| Recover with a five-second penalty | Backspace |
| Restart stage | R |
| Pause or go back | Esc |
| Toggle HUD, sound or fullscreen | H, M or F |
| Show or hide the FPS counter | I |
| Save the rendered view without menus or HUD | K |
| Instant replay or stage replay | T |
| Create a clip during replay | V |
| Cycle live comparison, ghost and off | B |
| Freeze a run and compose a photograph | O |

Hold the throttle during the countdown to bring up the revs. The clutch takes up the load on GO. A gentler start helps on wet gravel. All cars use a simulated clutch and flywheel. The R100 has a limited-slip front differential.

Standard gamepads use the left stick for steering, triggers for throttle and brake, bottom face button for the handbrake and shoulder buttons for shifts. Press the left or right stick for wipers or lamps. Press D-pad up to wash the windscreen. On supported pads **Controller vibration** adjusts road chatter, tyre slip, bumps and impacts. Set it to 0% to disable it.

**Menu controls** switch to gamepad prompts when you use a controller. Use the left stick or D-pad to move, **A** to confirm and **B** to go back. In Settings use left and right to adjust values, **LB / RB** to jump sections (**Q / E** on a keyboard) and **Y** to toggle FPS. In stage selection **X** changes weather and **Y** opens the garage. In Rally Battle **X** changes the camera and **Y** switches weather.

Under **Settings → Audio output**, choose **Stereo** for speakers or **Headphones** for binaural positioning. The browser defaults to **Headphones Pro**. It adds early reflections from the cabin and a longer return from rock walls and tunnels. Use ordinary stereo headphones with any second surround effect switched off. Look back as a Battle rival closes in, or listen to the change in the exhaust as you enter the Bicaz tunnel.

Use **Surface detail** for individual stones, branch strikes, mud and splashes at the wheels. **Underbody debris** controls the sound of material travelling under the car. Try 125% in the cockpit on Dobrogea. **Tyres & suspension** sets the overall level of both layers, road noise and landings. **Weather & ambience** includes the crowds, water and rain.

**Pace notes** show the direction and the tightest part of the bend, from 1 (tight) to 6 (fast). **Tightens** means the radius decreases towards the exit. **Opens** means it increases. A blue **Water** warning marks a major flow across the line. Brake before turning and keep the steering smooth through the water. A second arrow lets you plan the line through linked bends. Inspect the elevation graph before starting to see where each turn falls on the climb or descent.

**Timing** compares your time at each point on the road to your fastest run in this car. Set a new stage record to save a compact driving line locally. Press **B** for a translucent car following that line. It fades as you catch it and stays out of photographs and replays. Press **B** again to turn off comparisons. Earlier best times with no saved line still appear at the splits.

The finish table compares individual sectors against your previous best stage. In a full rally, **S** switches between the sectors and the individual legs of your best complete rally. **K** saves the photograph of your car crossing the line.

**Replay** uses the actual steering, pedals, shifts and suspension solver. Press **T** after a second of driving to watch the last 15 seconds, or choose **Stage replay** at the finish to watch the whole run. The slider can seek anywhere in the current stage, up to 30 minutes. Replay stays in memory until you start another run or leave the stage.

Gold triangles mark highlights such as a slide, a splash or a roof rack breaking away. Choose one or press **J / L** for the previous or next moment. During playback you see the approach. Pause first to land on the exact frame for a photo.

Use **Space** to play or pause, **← / →** to seek five seconds and **Shift + ← / →** to step by 1/120 second. **↑ / ↓** changes playback speed, **R** starts the replay over, **1–4** select an onboard or chase camera, and **5** goes back to the director. **O** opens Photo mode at this instant. **Esc** returns to the previous screen. After an instant replay, **P** takes you straight back to driving.

### Save a clip

Pause a replay and choose a moment with **J / L**. Pick a camera with **1–5**, set the playback speed with **↑ / ↓**, then press **V**. Choose **5, 10 or 15 seconds** and **720p or 1080p**. If less footage is available, **Full** uses what you recorded. The selected frame normally falls two fifths of the way through the clip. At a stage boundary the window shifts to keep that frame in shot.

Select **Create clip** and keep the tab visible. The game renders 30 frames per second of footage, so a busy scene can take longer to export than to watch. Press **Esc** to cancel. Once the preview appears, use **Space** to play it, **Save video** to download it or **Esc** to go back to the same moment. Your active run stays paused.

The export uses the game audio mix, respects mute and leaves out the HUD. Processing is local, with no microphone, screen capture or upload. On a browser with WebCodecs and compatible encoders, the game chooses MP4 (H.264 and AAC) or WebM (VP9 or VP8 and Opus). When audio encoding is unavailable, try switching **Game audio** off. On unsupported browsers, **K** still saves a frame.

## Cars

In **Time trial** or **Full rally**, press **Q / E**, tap the shoulder buttons on a gamepad or click the arrows beside the livery name. Compare designs on the same road without losing the corner you were looking at. Starting a run uses the car you see in the preview. Click the car name above Start to change model or inspect it in the garage.

Select **Garage** or click the car name on the stage screen. Use **↑ / ↓** to compare cars at the current viewing angle. Each model records its own stage times, full rallies and best runs in this browser.

- **1300 · 54 PS** uses the original four-speed drivetrain.
- **R100 · 100 hp** is an original 1.6-litre competition tune with a light flywheel, plate differential, close five-speed gearset, 33/8 final drive and wider tyres.
- **Gordini · 113 PS** is a fictional Dacia conversion using the Renault 12 Gordini 807-20 road engine as its reference. [Renault's museum](https://theoriginals.renault.com/en/r12-gordini) lists 1,565 cc and 113 PS at 6,250 rpm. The [period specification](https://www.guide-autosport.com/guide/renault-12-gordini.php) gives 140 Nm at 4,500 rpm. The five-speed box uses the standard tooth counts and 34/9 final drive on [page 9 of FIA form 630](https://historicdb.fia.com/sites/default/files/car_attachment/1601036402/homologation_form_number_630_group_4.pdf#page=9). The R100 uses the alternate gears on that page. The two house builds use modelled torque between the published points, original suspension tuning and synthesized four-cylinder induction with mixed recordings.
- **1300 Break · 54 PS** shares the 1,289 cc engine and four-speed gearbox with the saloon. The estate carries more weight aft, has firmer rear springs and more drag. Its nine entries share one set of times and ghosts, separate from the saloons.
- **1410 Sport · 65 PS** is a two-door, front-drive coupé with a 1,397 cc engine and five gears. Choose Galben (88), Brașov (14) or Sprint (25). Try the close changes of direction at Bicaz.
- **1100 S · 53 PS DIN estimate** puts the 1,108 cc engine behind the rear axle. Four gears drive the rear wheels. Brake in a straight line and ease back onto the throttle as the car turns. Portocaliu (71) carries four lamps. Argedava (16) and Vulturul (33) add a pair of low driving lights.
- **1304 Papuc 4×4 · 68 PS** has the 1,557 cc petrol engine, five gears, a single cab and an empty steel bed. Choose Verde forestier (02), Asistență (44) or Bucegi (52). In the garage, open **Tailgate** and press **H** to drop or close the rear panel.
- **1304 R · 133 PS** is a fictional rally raid conversion of the Papuc. Choose Jar (93), Viscol (36) or Corb (58). All three share a separate record class. Open the garage tailgate to see the twin wheel carriers. Inside, five shift lights come on from 4,900 to 6,760 rpm. The co-driver’s display shows kilometres and coolant temperature.

The standard Papuc runs in rear drive. The game handles the front coupling for you. Watch the **4×2 / 4×4** indicator on gravel or in standing water. Below 34 km/h, if the axles are turning at similar speeds and grip is low, the driver engages the front axle. Ease off if a spinning rear wheel prevents engagement. The coupling releases at 40 km/h or when you pull the handbrake. These thresholds model a driver's actions in a part-time system.

The 1304 R drives all four wheels through limited-slip differentials at the front, centre and rear. Pulling the hydraulic handbrake disconnects the rear driveline, leaving the fronts under power. Release it to couple the axles again. The taller tyres, wider track, longer suspension travel and weight of the two spares change how it lands and how quickly it rotates.

On the original 1300, press **L** or select a swatch to choose Carpathian ivory (17), Tour yellow (11) or Carmin 1970 (70). Tour yellow takes inspiration from a [1978 Tour d’Europe entry](https://piataauto.md/Stiri/2023/01/Istoria-uitata-a-raliului-Tour-de-Europe-din-1978-in-care-Dacia-1300-a-concurat-pentru-prima-data-intr-o-mare-cursa-continentala/). The Romanian rally graphics and plate are original. All three entries share the same mechanical specification and record book.

Choose **Garage → Break**, then use **Q / E** to move between entries or **L** to advance. The competition and support designs are Uzina Pitești (73), Salvamont (04), Carpați (31), Fulger (9), Delta Dunării (24) and Delta Beer (14). Poșta (62), Portocaliu 1976 (76) and Vișiniu (78) have the road lamps. All nine finishes share the same handling and records. Losing cargo leaves the mass model unchanged.

On the Salvamont, Carpați and Delta Beer cars, the rack moves on its rubber mounts over bumps. A scrape on the bank can twist the stays, and a hard roof impact can tear the whole basket loose. Recovery leaves dropped equipment where it fell. Restarting or beginning a new stage refits it.

**Delta Beer (14)** wears dark green paint with an otter and reeds inspired by [Delta Beer](https://www.delta-beer.com/). Four steel kegs ride sideways on the rack. A hard impact, landing or deep pothole at speed can snap individual restraints. Choose **Load bay** to see four more kegs standing inside. If a crash tears off the hatch, that impact or a later jolt can send them sliding out over the sill. Cracked glass or a sprung latch alone keeps them inside.

Choose **Load bay** to raise the hatch. Press **H** or use the hatch control to close or reopen it. Drag to rotate, scroll to zoom and pan with **← / →**. Press **Q / E** or click the arrows beside the livery name to compare loads without moving the camera. Zooming in follows the opening down to the load floor. Inspect the foot pump and gauge in Fulger, the throwing ring in Delta Dunării, the tied parcels in Poșta or the coiled rope in the two mountain cars. Portocaliu 1976 shows the bare loading space.

The hatch has a separate latch and glass. A strike can break a rear quarter window independently of the adjacent door or pop the hatch. Use **Rear** or **Rear ¾** to see it closed.

Press **4** for a view between the two helmets. The notebook uses S for stânga (left) and D for dreapta (right). The first number is the same corner grade you see on the HUD. The second is the straight after that bend in metres, rounded to the nearest 5 m. The navigator turns the pages as you drive. Press **1** to return to the driver's eye. Restarting keeps the selected camera.

**Settings → Camera motion** controls the strength of the shake. A pothole jolts the view as each wheel hits the lip. Your head dips on landing and lurches towards a side impact before the harness catches you. The shoulder camera moves less. At zero, tyre and suspension movement still affect the car. The 194 potholes repeat at fixed locations, so you can learn to avoid them.

Open **Garage → Interior** for a close look at the cabin based on the owner's reference photo. Drag to look around or scroll to zoom. **Settings → Camera motion** controls the strength of the shake. At zero, tyre and suspension movement still affect the car. The 194 potholes repeat at fixed locations, so you can learn to avoid them. Each wheel contact can produce a separate suspension knock.

Open **Garage → Rear ¾** to see the boot lid, registration recess, fuel cap, lamp clusters and bumper from the angle of the owner's rear photograph. Press L to switch liveries and scroll to zoom. The clear lamps below the tail lights illuminate when you engage reverse.

**Settings → Graphics** defaults to **Auto** for new players. It starts at High and aims for 60 fps. If the browser falls behind, the game can lower the scenery resolution. The cabin, instruments and UI stay at full output resolution. Saved presets stay in effect. Choose **High** for fixed render quality or photos. The simulation always runs at 120 Hz.

**Settings → Display → Resolution** shows the actual 3D output size. **Auto** keeps the graphics preset's pixel budget. **Native** follows the screen's pixel density. Pick **540p, 720p, 900p, 1080p, 1440p or 2160p** to set the short edge independently of graphics quality. The game keeps your window's proportions and limits the output to a 4K pixel budget. The menus and HUD stay sharp even at 540p.

**Settings → Display → Anti-aliasing** defaults to **Auto**. On supported hardware, Auto combines multisampling with temporal smoothing and can drop multisampling first to save frame time. Pick **MSAA 2×** or **MSAA 4×** to smooth edges within each frame without blending in earlier frames. Try 2× if 4× costs too many FPS. **TAA** uses earlier frames to steady distant detail on Auto or High graphics. **Off** disables both methods. The menu skips unsupported modes and remembers your preference if you switch graphics presets. Motion blur has its own control.

Switch **FPS counter** on here or press **I** while driving. With Auto graphics, the counter also shows the current scenery resolution during the race. Display settings take effect immediately and are saved on this browser.

The sun casts shadows across hillsides, the road and the car. Near shadows follow moving bodywork and soften with distance from the ground. Beyond them, the game caches shadows from solid scenery and samples the terrain and tree cover. Watch the light move over the dashboard as you leave the trees.

On Transalpina, every preset draws the same banks of fog. Low and Medium use fewer samples, and the game can draw the mist even without floating point colour buffers. Low drops the live shadow map. Auto and High add motion blur and depth-based contact shadows on supported hardware. Weather and traction are repeatable between runs. Use **Settings → Motion blur** to adjust the shutter.

Terrain tiles share their edge vertices even where the mountains switch to a coarser mesh. This also applies to the low-detail slopes seen in water. Trees blend from individual branches into distant silhouettes as the car moves. Grass, wildflowers and sunflower rows recede plant by plant. Directional shadows fade into the broader shade of the canopy.

The cockpit and shoulder cameras have two live rear views. The Papuc’s tall door mirror shows more of the bed side and verge. The centre mirror looks through the actual rear glass of the current car. Rain and wheel spray bead on the driver’s door mirror. A side impact can bend the mount, tip the reflected view or fracture the silvered glass. Roadside service can realign the mirror. Both mirrors refresh on cuts and alternate frames in motion. The renderer simplifies distant foliage in these small views.

Hold **X** or pull the right stick down to look behind you while driving. The two interior views look over the back seat through the rear window. In the Break you can see your cargo, rain on the glass and any damage to the hatch. Hood view looks backwards from the deck and chase view moves ahead of the car. Release to return to the same driving camera.

## Stage selection

The photographs for all six stages come from the game and match the livery selected in the garage. Move the pointer across the elevation profile to see the distance, corner and slope at any point on the map. Tab to the profile for keyboard inspection. Left and right move 10 metres, up and down move 100 metres. Home and End go to the start and finish. You can inspect any stage in Full Rally. The event always starts at Bâlea.

Small groups watch from the start, the finish and selected bends. Some wave, others follow the car through a camera. They move out of danger if the car slides towards them, even in reverse or during a roll. The escape paths stay in the stage replay. Spectators cannot be hit and never slow or damage the car.

## Rally Battle

Choose **Rally Battle**, pick a car, a circuit and a difficulty, then press **Enter** to start. At the Brașov truck works, watch for puddles on the wet 1.12 km asphalt loop. On the 1.04 km gravel circuit through the Buzău oil fields, leave braking room over the crests. Both circuits are original designs.

Six cars start together. The last car on each lap is out as soon as the others cross the line. A mechanical retirement knocks a car out immediately, so the race can end in fewer than five laps. The last running car wins. You can trade paint, draft down the straight and push rivals wide. Damaging a guard exposes that side of the car to harder hits.

**Backspace** requests a return to the course in a gap in traffic. The car stays damaged. **Rematch** keeps the field. The game stores your best lap, best placing, starts and wins separately for each car, circuit and difficulty. Battle results leave stage and full-rally times untouched.

Press **T** during a Battle or choose **Watch replay** at the results. **Q / E** and the six car numbers switch drivers. Use **J / L** to jump to passes, heavy hits, panel losses and eliminations. Pause first to land on the exact moment. Each car has its own cockpit, hood, chase and shoulder cameras. **5** returns to the trackside director. **V** saves a local clip with positional engine and impact sounds. If the driver you pick was already out, the replay goes back to their final seconds.

Battle keeps roughly ten minutes in memory. All six cars share one recording of the race, including broken barriers and loose wheels. Watching a rival or making a clip leaves the live race and your score intact.

## Damage and service

Impacts can crease the bonnet or boot, crush a lamp, puncture a tyre, bend the steering, damage a damper or cause a coolant leak. Tyre pressure, wheel geometry, coolant temperature and engine power continue to change as you drive. Watch the dashboard warning and pull up the condition report with **Esc**. The report lists each repair and its cost in seconds. Taking service fixes the mechanical faults and returns the car to the road. Dented panels remain visible.

The 1100 S has the engine and radiator in the tail. The camera mix follows the rear-mounted intake, while the exhaust still points aft. A ruptured cooling pack releases a short spray of pressurised coolant from the damaged side, then vents as it heats up. Empty and submerged radiators cannot make steam. A repair seals the leak, even when a crease remains.

A hard impact can buckle the bonnet, tear off a bumper or fling a lid clear. You can see the engine through the opening, or the strapped spare if you lose the luggage lid. A side hit can break a door latch, leaving the door swinging and sagging on its hinges. Landing upside down can crush one side of the roof. Side and rear glass fracture independently.

A bent arm pulls the wheel inwards or pushes it back in the arch. The tyre and suspension then work from the displaced position. A complete failure can tear the wheel off and leave the hub scraping the road. The silencer hangs in rubber: it shudders with each turn of the crank at tickover, buzzes near the red line and swings over bumps. Every exhaust pop you hear also shows, with a kick, a puff of smoke and, if it is a sharp one, a flame and a few sparks. `src/tailpipe.js` finds the cracks inside each recording and allows for the delay of the headphones, so flash and bang arrive together, in slow motion and saved clips too. Rear impacts and heavy landings can break exhaust hangers. The loose pipe swings over bumps and scrapes when it touches down.

Taking service between stages replaces lost panels, secures the doors and exhaust and fixes the running gear. The remaining creases stay visible. Rewinding a stage replay restores the damage at that instant.

A torn brake hose, damaged steering rack or bent suspension can pull the car to one side. Low oil pressure or overheating under sustained load can seize the engine. A collapsed suspension, failed transmission, destroyed engine or structural failure ends the attempt. The engine cuts out and the car coasts to a stop. The retirement screen identifies the fault. Replay, photo mode and restart remain available, but a retired run cannot be scored or repaired.

A scrape can bend a rail. A harder impact across an exposed span can tear it open on the Bâlea climb. A steep drop puts the car into a three-dimensional tumble, with automatic recovery on landing or after 6.5 seconds. Gallery and waterfall anchors stay in place. Signs, fence panels, gates and bales can break loose. Larger trees, boulders and buildings can stop the car. Replays restore the state of the road and loose debris as you scrub back and forth.

On the Păltiniș and Cheile Bicazului bridges, the steel rails and intermediate posts can break separately. The abutments stay fixed. If a car goes over, the wheels still on the deck support it until they leave the kerb. In the river, drag, current and buoyancy act at separate points on the body. The Break has two extra displacement samples under the extended roof. A quick splash drains away. Keeping a running engine’s air intake submerged can end the run. The retirement photo and replay preserve the stranded car. These effects use the surveyed channel and a simplified estimate of air trapped in the body.

Recovering with Backspace costs five seconds and leaves the damage intact. A full rally carries unrepaired damage and tyre wear forward to the next start. Restarting a stage restores the car to its condition at the start of that stage. The damage thresholds and repair times are gameplay estimates.

## Photo mode

Press **O** during a stage or select **Photo mode** from Pause. The clock stops. The five cameras check the sightline against the hills, trees and buildings. Drag to orbit, scroll to move closer, and hold Shift while dragging to reframe. The keyboard equivalents are WASD, Q and E, and Shift with WASD. Press C or 1–5 to change viewpoint. Use the on-screen arrows or navigate the controls with up and down and adjust with left and right.

Use a slower shutter to blur passing scenery or select Freeze to stop wheel motion. A wide aperture softens the background. The gold line tracks the exposure as the camera averages 41 samples. The camera uses a single view on graphics hardware without floating point colour buffers. H hides the controls, R resets the composition and K saves a clean JPEG at the current rendering dimensions. Esc returns to Pause. P resumes the drive. The previous graphics preset is restored on exit.

## Development

Use Node.js 22.12 or newer. Run `npm ci` and `npm run dev` from the project directory. Follow the local URL printed by Vite.

- `npm test` exercises the car geometry, route and driving logic.
- `npm run build` creates a static website in `dist/` for a domain root or a project subdirectory.
- `npm run portable` rebuilds the offline HTML file from source.

For Cloudflare Pages, connect your fork, use `main` for production, select the repository root, set the build command to `npm run build` and publish `dist`. Use Node.js 24. Only the files inside `dist/` go to the web host. The larger offline file stays in `release/`.

For a visual check, open `/tools/drive.html` on the development server. Press 1–5 to change stages, C for cameras, S for a four-point survey, B for a short performance check, G for a fixed rolling start, Space to drive, J to cycle through exterior details and H for a clear view. Append `?paint=tour` to see the yellow entry. Press P to measure individual passes or Y to compare the cabin view against a full scene render. This page leaves player records alone.

Register new cars in `src/cars/index.js`. Each needs a unique results ID, a dynamics profile, camera and lighting settings, and cockpit and exterior factories. The title, garage and chase view use the same exterior.

`src/deposits.js` tracks dust, mud, silt, grit, moisture and wash patterns per wheel at 120 Hz. Rain exposure, tyre load, standing water and submerged bodywork determine how much dirt washes off. `src/cars/roadCoat.js` uses the shared texture to expose clean paint along rain trails and around splashed arches. The bonnet camera uses the same deposits. A torn-off part keeps its own snapshot. Replay seeks restore all four corners from the simulation.

The 1300 Break shares its engine recordings with the standard saloon. The open load bay adds a pair of broad resonances near 61 and 127 Hz and short stereo reflections to engine and road sounds. These are estimates based on the 3D cabin dimensions, informed by [vehicle interior cavity research](https://cdn.mediavalet.com/usva/roush/--HHbNQdD0uJED_AFqazIA/-ZCJLpegHEuv-aov-CXbbw/Original/CAEInteriorCavityModelVal.pdf), without acoustic measurements of a period Dacia. A loose tailgate admits wind and dampens the resonances. The rear suspension and latch motion trigger the trim rattle and closing sounds. The rain recording stays on a separate channel.

River entry uses layered effects generated with Sound, triggered by the first sections of bodywork to hit the water. Running water follows the channel around the listener. Coolant pressure, temperature and submersion control the sound and visible plume from a split radiator.

In cockpit and shoulder views, the body, side glass and trim react to the same contact times and spring responses that move the camera. The belt takes up the load just after the initial jolt and the seat settles as the driver rebounds. Wheel strikes and heavy landings use their own suspension timing. Turning down camera shake leaves those physical sounds audible. Use the road volume to adjust them.

The engines are played from recorded rev sweeps, one crank turn at a time. `src/motorReplay.js` knows the crank speed at every point of each recording, so it can follow the simulated engine through the whole rev range without the pitch-shifted loop sound. Pulling and lifting off use separate recordings. Each car has its own set in `src/motorSound.js`, with exhaust, intake and engine block as three positions on the car. No Dacia here has a turbo, and the player adds no gear whine. They are interpretations of the period cars, not recordings of them.

The player runs on the browser's audio thread. If a browser refuses it, the game uses shorter engine loops instead. The rest of the mix uses ElevenLabs Sound Effects v3 recordings with the 100 original cues from OpenAI Sound.

Every stage has its own stereo landscape: alpine wind, pine forest, beech woods, pasture, gorge, steppe or hills. Heavy rain can bring thunder, which rolls in from both sides. Larger groups of spectators add whistles, cowbells, drums and now and then an air horn, each from where that person stands. Lift off after a hard pull and the race engines bang and crackle at the tailpipe. A heavy hit thumps through the shell from the seat, then stones and trim rain down around the car.

Forest, gorge, open mountain, town and gallery each return their own echo. Trees, posts and rails rush past on the side where they stand. A hard hit pushes the engine and wind down for a moment so that you hear the impact.

Floor the throttle in second gear, hold it past 3,500 rpm, then lift. Listen for air rushing through the carburettor at the front of the 1300 and a short run of crackles at the tailpipe. A light throttle lift after cruising produces a softer reaction. The lever, selector gate, synchroniser, clutch and driveline respond at different points in the shift.

The places you pass can be heard as well as seen. The bells of the wooden church ring across Mărișel, farm dogs run to the gate as the car comes near, sheep and cattle graze above the paddocks, a rooster calls and a chainsaw works in the forest over Păltiniș. The two cable cars on Transfăgărășan hum along their line and knock at each pylon. The oil pumps at Buzău heave in step with their beams, and drop hammers pound in the works at Brașov. A crowd rises on both sides of the finish, and water drips from the roof of the two mountain galleries. `src/landmarkSound.js` reads the positions from the same lists that place the scenery, so each sound comes from the thing you see, arrives late from far away, bends in pitch as you pass and repeats exactly in a replay.

Each tyre has a distinct sliding sound for tarmac, wet asphalt, loose gravel, wet ruts and the verge. The first tyre to lose grip can be heard before the others join it. Brake pads, packed gravel, rubble and water in the arches are separate recordings at each wheel, and the wind at the two windscreen pillars differs too. A stone can skip, roll, scatter or strike once. A barrier hit starts at the contact side and travels through the body with a delayed low thump under the seats. Under braking you hear the pads rub at each wheel, with a slow pulse once the discs are hot. Wheels locked on gravel plough the stones. Steel rails, rock faces and wooden fences each scrape along the door that touches them, on that side of the headphones. In a Battle the rivals scrub and plough at their own place around you, and a tight pack shares its level so your own engine stays in front.

Each wheel has its own sound position. Tread speed sets the rolling noise, slip work controls scrub and squeal, and brake temperature colours pad noise. A run uses all the takes in each group of individual effects before drawing the next set. Starting a new stage shuffles the order. Rain, trees and water use independent recordings of different lengths. If the browser cannot decode the extra FLAC files, the original 24 kHz PCM bank supplies the mix.

The 120 Hz contact log also records short paths under the floor. A stone thrown by a leading tyre can scrape across a rib, bounce beneath a seat and hit the exhaust shield on its way out. Some stones catch in a recess until the next corner, a hard stop or a sharp bump. Speed, slip, lateral motion and wheelbase affect the path. Switching to reverse swaps the leading axle. Replays restore the lodged stone along with the car.

Try clipping the verge at Păltiniș. A low fern brushes the sill and a branch higher up can slap the door. The tyres keep throwing mud for a short distance after you pull back onto the road. On Dobrogea, listen for a stone skipping across the floor. In Battle, grit and spray from the car ahead can hit the windscreen. A wheel entering deep water sends up a splash, then settles into a steady hiss.

The engine echoes between rock faces and under the roof of the Bicaz tunnel. An open door or broken window lets gusts of wind through on that side. A tyre that lets go bangs and hisses at its own wheel, then slaps the road once a turn. An engine that has lost its oil starts to knock before it seizes. A bonnet with a torn latch slaps down in the wind, and a hanging bumper knocks on its bracket. Losing the engine lid changes the sound at the rear on the 1100 S and at the front on the other cars.

A pass moves nearby grass and branches. A cut through the verge can leave clumps of wet earth and stone on the next car’s line. All six Battle cars share the tyre marks, dirt and damaged scenery. Screen dirt builds up from the wheels and from following cars. The washer jets and blades clean the swept area and leave the wiper setting alone. Fans wave flags, take photographs and cheer as the car passes.

Loose bodywork sounds from the point of impact. A bonnet lands with a broad slap, a bumper clanks and later bounces make shorter taps. Dirt adds a scatter of gravel. Replays and exported clips use the same mix as a live run. See [audio credits](public/audio/credits.txt).

The simulation runs at 120 Hz. Four contact patches sample the same road, depressions and water levels used by the scenery. Each wheel has its own load, speed, steering angle and combined longitudinal and lateral grip. The handbrake acts on the rear wheels. The sprung body responds to axle travel and weight transfer. Beyond the shoulder, all four tyres sample the surrounding ground. Momentum carries the car over the verge and you can steer back wherever the ground allows. To finish a stage, drive between the timing posts. Tyre and suspension parameters are driving approximations.

### Running gear

The 120 Hz simulation resolves seven vertical degrees of freedom in four substeps. Each spring acts between its wheel and its moving body mount. The front wishbones move independently. The 1300's rear beam tilts as a unit. The 1100 S has independent rear swing axles and discs at all four corners. The pickup has a driven live rear axle on leaf springs. Its two propshaft sections, pinion and spring shackles move with the rear hubs. The dampers have separate bump and rebound curves. A tyre has to travel to build cornering force. Airborne wheels cannot generate traction. Heat in each tyre, disc and drum follows the work done there and dissipates in air and water. Rack effort varies with pneumatic trail, scrub radius, wheel load and slip. The 1300 uses 3½ turns lock to lock. The R100 and Gordini have quicker steering.

[FIA form 5496, pages 2, 4 and 11](https://historicdb.fia.com/sites/default/files/car_attachment/1601048701/homologation_form_number_5496_group_a_0.pdf#page=2) gives the 860 kg Dacia with spare wheel and no fuel, the 50 L tank, suspension layout and component photos. The [Renault 12 technical review](https://www.todomecanica.com/component/k2/download/1912_f22b45121d2404b65014284e1fbc5071.html) lists 525 kg front and 375 kg rear in running order for the related saloon, a 20 to 1 rack and 3½ turns. Its axle split provides the baseline estimate. The simulated Dacia starts each stage with 18 L and two occupants totalling 150 kg. Component positions and masses determine loaded balance, centre of gravity and yaw inertia. Fuel use updates them in motion. Engine installation masses, spring and damping rates, thermal response, and individual tyre curves are estimates. Earlier personal bests stay in browser storage under their original physics versions.

### Wet stages

On Bâlea the water near 59 m reaches the right tyres first. A deeper pool near 149 m covers both wheel tracks. Carrying speed into this bend can make the front wash wide. Braking and adding steering at the same time competes for the remaining grip. The force on a single side pulls the car towards that puddle. Each wheel displaces water and the trailing wheel can follow the cleared strip until it refills. Tyre noise, stereo splashes, spray and the replay follow the wheel contacts.

A shared road survey supplies water coverage in the shader and standing depth in the simulation. The simulation computes the load supported by water from depth, surface, wheel load and ground speed. Grip returns over several steps. These are game tuning choices informed by [NHTSA’s wet-road tyre study](https://www.nhtsa.gov/sites/nhtsa.gov/files/nadssae_paper2006010559.pdf#page=3) and [the Berkeley tyre friction study](https://horowitz.me.berkeley.edu/Publications_files/All_papers_numbered/116c_Clays_Tire_friction_ACC01.pdf#page=2). The values are estimates for this game.

High, Auto and Medium update the road reflection every frame. Low uses environmental lighting. Physics runs identically at all settings. Bâlea, Păltiniș and the full rally keep the previous times in browser storage under their original keys and start new comparisons for the revised handling. Mărișel keeps its existing best time.

To check the reflection in motion, open [the Bâlea test bend](/tools/drive.html?stage=balea&s=131&speed=21&frames=52&cam=2&paint=ruby) on the development server and press **W**. It compares the mirror and main camera on the shared tangent plane. Press **G** to repeat the run without the diagnostic.

To check the mix without playing, `node tools/soundRig.mjs out.wav '{"stage":"apuseni","from":150,"seconds":12,"mode":2}'` drives the real physics and writes what the game would play. It needs Playwright's Chromium. Add `"battle":0` with `"stage":"berca"` for a six-car race. Add `"probe":true` to list the level and arrival time at each ear for every sound position on the car.

Use `node tools/telemetry.mjs --bench --break` for the estate acceleration and braking checks. Run `node tools/telemetry.mjs` for acceleration and stopping distances on level surfaces, then five deterministic drives. To change the test driver's target speed, pass metres per second as the first argument.

### Workshop

The open garage uses the [Empty Workshop](https://polyhaven.com/a/empty_workshop) panorama by Sergej Majboroda (CC0) for illumination, reflections and the view beyond the concrete floor. The front, side and rear elevations keep a neutral background for checking proportions. Engine and load bay views have separate latch sounds. The road audio slider and mute control apply to both.

Garage → Engine opens the rear engine lid on the 1100 S and the bonnet on the front-engine cars. Use **H** to lower and raise it. Hold W to rev in neutral. Switching the livery preserves engine speed. The engine mounts respond to crank motion, the pump fan turns with the engine and the rev limit follows the selected car. Garage → Underside shows the driveline, steering links and suspension through their operating range. Hold A or D to turn the steering. Hold S in this view to cycle the four test pads. Drag to turn, scroll to zoom and use the left and right arrows to move along the car. The readout shows the calculated static axle loads with crew and 18 litres of fuel. Loads are rounded separately.

The parts are original, hand-built approximations. The [1969 standard specification](https://lege5.ro/Gratuit/g44dcnjz/hotararea-nr-2368-1969-privind-stabilirea-preturilor-cu-amanuntul-la-autoturismul-de-oras-dacia-1300-standard?pid=8593887), RAR Botoșani [underbody](https://www.botosaneanul.ro/assets/uploads/media-uploader/pozearticole/2/340934.jpg) and [engine photographs](https://www.botosaneanul.ro/assets/uploads/media-uploader/pozearticole/2/340935.jpg), [FIA 5496, pages 11–13](https://historicdb.fia.com/sites/default/files/car_attachment/1601048701/homologation_form_number_5496_group_a_0.pdf#page=11) and [Artcurial’s 1971 R12 Gordini](https://www.artcurial.com/ventes/2138/lots/124-a) guided placement. The R100 has open intake trumpets and a sump shield. The Gordini swap uses two twin-choke carburettors with filters. These builds include estimated routing, mounting clearances, weights, trim and paint. The garage uses a free-rev torque estimate and the same ride solver and steering rack as the road.

## Car references

Use **Garage → Side** for a perspective-free profile. The model was hand-built in Three.js using the wheel centres to scale a [1973 Motor side photograph](https://f.magazynauto.pl/magazynauto_prod_2023_01/16737320324ef8a1-dacia-1300-bok-lewy.jpg). The [road test](https://magazynauto.pl/wiadomosci/ocena-testowa-motoru-dacia-1300,aid,2781) and [dimensioned drawing](https://f.magazynauto.pl/magazynauto_prod_2023_01/1673732037111a69-dacia-1300-przekroje-z-wymiarami.jpg) informed the pillars, rising roof and boot. The [FIA homologation sheet](https://historicdb.fia.com/sites/default/files/car_attachment/1601048701/homologation_form_number_5496_group_a_0.pdf#page=2) supplied dimensions including the 2,441 mm wheelbase and 1,312 mm track. The rally trim, livery, tyres and driving setup are interpretations.

The Break has separate rear pressings, cargo floor, quarter windows, opening rear door, vertical lamp stacks and a left-side filler. The reference was the [preserved 1976 estate](https://daciarosie.ro/colectie/dacia76/), including its documented original orange colour. [AutoCentrum](https://www.autocentrum.pl/dane-techniczne/dacia/1300/kombi/silnik-benzynowy-1.3-54km-1969-1979/) lists 4,400 × 1,636 × 1,455 mm and 960 kg. The game treats that as full-tank mass before the crew. The [service manual](https://ro.scribd.com/doc/218886675/DACIA-1300-Service-manual-A-Generalitati) gives a related estate’s 520/425 kg axle weights and 1,935 mm open height. We used that distribution as a guide. With two 75 kg occupants and 18 L of fuel, the solver starts at 1,086 kg, 56.4% over the front axle. Mass placements, suspension rates and drag are estimates.

The Carmin 1970 finish has pressed steel wheels, chrome caps, a single door mirror and the two main headlamps. The 12 replica views informed the window openings, door proportions, wheel arches and front and rear trim. The yellow full-size car supplied a second check on the rear panel. The simulation uses the same rally powertrain and handling for all three finishes.

The door skins, bonnet and headlamp lens profiles incorporate cross-sections of [Renault 12 by boitaloran](https://sketchfab.com/3d-models/renault-12-f8c26a68a3dd45b492d6d9a33cda6fcd) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), obtained via the [Objaverse database](https://huggingface.co/datasets/allenai/objaverse) ([ODC-By](https://opendatacommons.org/licenses/by/1-0/)). The samples in [stampings.js](src/cars/dacia1300/stampings.js) were scaled to the axles, resampled, smoothed and fitted to the Dacia. The game builds its surfaces locally and does not need the donor mesh or the reference photographs.

### Sport, 1100 S and Papuc references

All three have original body surfaces, instruments, running gear and liveries. The model years name the configurations portrayed in the game. Power and dimensions anchor the models. The intermediate torque curves, tyre and suspension values, parts placement, wear, colours and competition equipment are interpretations. The weight in the garage includes the crew and stage fuel.

- **1410 Sport (1988)** uses the [long-door example in the Dacia Roșie collection](https://daciarosie.ro/colectie/sport/) for the roof, side glass, trim and cockpit. The [Retromobil account](https://daciaclasic.ro/2015/02/25/o-prima-dacia-sport-a-devenit-vehicul-istoric/) and [technical profile in Ziua Cargo](https://www.ziuacargo.ro/articole/dacia-sport-176370.html/) informed the engine and five-speed option. The body follows the shortened floor described in the Ziua Cargo article, 200 mm out of the saloon's wheelbase and 4.15 m overall. The [1988 1410 Sport data](https://www.automobile-catalog.com/car/1988/52670/dacia_1410_sport.html) gives the same 2.24 m. The 2.44 m printed in the article's own table is the saloon figure. Published heights range from 1.295 to 1.37 m, and the model stands 1.35 m tall as measured from side photographs. Times set on the earlier 2.44 m car stay in storage under their own class.
- **1100 S (1971)** takes its body, clamshell front lid, lamps and engine cover from [photographs of surviving cars](https://commons.wikimedia.org/wiki/Category:Dacia_1100S) and uses the [period sporting specification](https://romaniancar.com/dacia-1100-s/), [1100 dimensions](https://www.automarket.ro/stiri/dacia-40-povestea-daciei-1100-14161.html), [Retromobil history](https://daciaclasic.ro/istoric-3/) and [preserved 1100 interior](https://daciarosie.ro/colectie/dacia1100/). [Romanian Car](https://romaniancar.com/en/dacia-1100-s/) identifies the competition engine as the 688-09. The related [8 S engine data](https://www.automobile-catalog.com/car/1969/2923970/renault_8_s.html) lists 60 gross and 53 PS net. The game uses 53 PS and 81 Nm as an installed-engine estimate, with the longer of the [two 1100 finals allowed in Dacia Revival](https://fras.ro/ro/wp-content/uploads/Regulament-Tehnic-Dacia-Revival-2021_1.pdf#page=8). A solo driver and 18 litres of fuel are used for the standing kilometre comparison. Rallies and trials carry two people. The previous 1100 S timing class stays in storage. The related [Renault 8 axle loads](https://www.kfz-tech.de/Engl/Hersteller/Renault/RenaultR8.htm) and [gearing](https://www.motor-car.net/renault/item/11666-renault-8-1962-73) informed the weight distribution and transmission.
- **1304 Papuc (2002)** follows the petrol 106-10 and 51 C configuration in the [Dacia Pick-Up repair manual](https://manualzz.com/doc/53328478/dacia-pick-up-repair-manual). The bumpers, rubbing strips, lamps, tailgate and scripts follow the [factory photograph of the petrol 4×4](https://autolatest.ro/wp-content/uploads/2023/08/sri7r68it6.jpg) and [single-cab photographs](https://commons.wikimedia.org/wiki/Category:Dacia_1304_Pick-Up_(1998_-_2004)). Other references include the [single-cab front end](https://s.yauto.cz/m/o/51186/2689448/Dacia_Pickup_DACIA_1304_1_6_50kW_4x_1.jpg), [cab](https://www.dezmembrari.ro/img-anunturi/Vand-Dacia-1304-avariat-19-septembrie-2013-4.JPG) and [history of the 4×4 and speed limit](https://romaniancar.com/en/dacia-pick-up/).
- **1304 R** uses the [Renault Twingo RS specification sheet](https://www.planetedacia.com/UserFiles/files/doc/Carac_Twingo_RS_aout_2008_FR.pdf) for the 1,598 cc 16-valve engine’s 133 PS at 6,750 rpm and 160 Nm at 4,400 rpm. The longitudinal installation, five-speed gearbox, remaining torque curve, weights, differential settings and suspension are game estimates.

The front lamps of these three cars are modelled as optics: a ray through the ribbed glass meets a parabolic mirror and either the bulb at its focus or the sky, so the reflector fills with the bulb's colour from ahead and clears to silver from the side. The 1410 Sport has bare lamps recessed in its black moulding and the yellow bulbs of the Dacia Roșie car. The 1100 S has rolled chrome bezels straight on the paint, checked against the [standard 1100 in the same collection](https://daciarosie.ro/colectie/dacia1100/) for size and height. The pickup has flush lamps with thin seals and amber bulbs behind clear glass, checked against a [close view of a 1304](https://commons.wikimedia.org/wiki/File:Dacia_1304_Pick-Up_Single_Cab_Napred.jpg).

## Art and credits

Replay clip export uses the unmodified [Mediabunny 1.66.8 source package](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz) under the [Mozilla Public License 2.0](https://www.mozilla.org/MPL/2.0/). The portable game includes the license text.

The original articulated spectators use new clothing, gait and camera poses. I reprojected the head surfaces from Grab3D’s [Human Head](https://grab3d.com/models/anatomy/human-head/) and [Woman Base Mesh](https://grab3d.com/models/characters/woman-base-character/) (CC0) onto new, lower-resolution meshes. See [the spectator credits](public/people/credits.txt).

The Transfăgărășan route is a hand-built interpretation of the Bâlea climb. Local elevation samples and satellite-derived ground cover shape the mountains beyond the road cut. The 90 m avalanche gallery shades the road, shelters each tyre patch from the shower, alters the acoustics and lets existing drops drain from the glass.

On Păltiniș, compacted wheel paths and loose gravel change each tyre’s grip and suspension travel. An 18 m bridge carries the forestry road over a stream. Listen for the water changing sides and the two axles passing over the expansion joints. The revised Bâlea and Păltiniș stages and the full rally use separate records. Earlier times stay in browser storage.

**Cheile Bicazului** drops 133 metres through 3.07 km of tarmac. The arched tunnel near Lacul Roșu changes the sound of the engine, dries the road and blocks the light. The river switches sides under a stone bridge. The parapets can break on impact. The gorge uses hand-built limestone faces and a shadow map computed from those faces.

**Dobrogea** runs 3.49 km on pale gravel through the Tulcea hills above Lake Razim. A dry crosswind carries fine dust across the fields. Straw bales, trellises and painted farm fences react to impacts. The sunflower plots, village gardens and small reed-roofed houses are original placements. The landscape draws on [Raliul Deltei](https://www.automarket.ro/cnr/reportaj-raliul-deltei-2013-i-cupa-dacia-klar-51378.html) and the [traditional homestead at Enisala](https://www.icemtl.ro/obiective/muzeul-satului-nord-dobrogean-enisala/).

**Transalpina** climbs 225 metres over 3.90 km from Rânca. Turn on the lamps in the first hollow, watch for the second strip of fog above the trees, then look for the Salvamont hut and windsock on the ridge. As the road dries, a spring sends water diagonally across the racing line at 3.53 km. Each tyre picks up the change in grip as it reaches the water. The climb and roadside buildings are hand-built. Terrain samples around Rânca supply the distant Parâng skyline, with exaggerated relief for visibility. The [Rânca photographs](https://planiada.ro/destinatii/gorj/statiunea-ranca-587), [Transalpina gallery](https://muntiiromaniei.ro/drumuri-montane-in-romania-transalpina-dn67c/) and [view of the pastures](https://commons.wikimedia.org/wiki/File%3ATransalpina.JPG) informed the scenery.

The six-stage rally has its own record. Earlier five-stage times stay in browser storage, and unchanged individual stages keep their existing records.

Contains modified Copernicus Sentinel data 2024. The GLO-30 elevation model was produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA&#59; all rights reserved. See the [terrain credits](public/topography/credits.txt) for scene IDs and processing details.

The title uses the live Dacia on a short, fully modelled forest liaison road. The route selection and stage loading photographs show each playable paint on all six stages. Woven start and finish banners, Romanian flags, timing boards and straw barriers mark the control areas. Each road carries on beyond the timing line. Poly Haven supplied CC0 scans, environment maps and a distant Alpine skyline. Individual sources are listed in [ground credits](public/ground/credits.txt), [road credits](public/road/credits.txt) and [environment credits](public/env/credits.txt). The portable file embeds these credits and the Three.js and font licenses.
