# 1300Rally

Choose from seventeen cars and 48 liveries. Drive a time trial, run all eight rally stages over 28.44 km, climb two mountains in **Hillclimb**, or race five AI drivers in **Rally Battle**. Four of the cars are wild one-offs for the stages, and the 1310 CN4 and Hipster Concept also stay out of the race. The other eleven each have an extra reinforced Battle version, which can also run on every stage. The menus are in English and Romanian. The routes through Bâlea, Păltiniș, Mărișel, Cheile Bicazului, Dobrogea and Transalpina are original courses inspired by Romanian roads. The winter stage in Sighișoara follows the town's real streets, and the Vidraru stage follows the real road over the dam. The two hillclimbs follow the real roads to Coștila and Poiana Brașov. The stages use visual pace notes. Settings and best times are stored locally when the browser permits storage.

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
| Beacon and siren, on the 1300 in Miliția livery | N |
| Recover with a five-second penalty | Backspace |
| Restart stage | R |
| Car category, then car, on the car screen | Left and right, then up and down |
| Livery, on the car and stage screens | Q or E |
| Arcade or Simulation, on the stage list | D |
| Setup, from the stage list, Pause or the results | U |
| Dynamic weather, on the setup screen | W |
| Pause or go back | Esc |
| Toggle HUD, sound or fullscreen | H, M or F |
| Show or hide the FPS counter | I |
| Save the rendered view without menus or HUD | K |
| Instant replay or stage replay | T |
| Create a clip during replay | V |
| Cycle live comparison, ghost and off | B |
| Freeze a run and compose a photograph | O |

Hold the throttle during the countdown to bring up the revs. The clutch takes up the load on GO. A gentler start helps on wet gravel. The petrol cars use a simulated clutch and flywheel. The Hipster stays silent until its wheels turn. The R100 has a limited-slip front differential.

Standard gamepads use the left stick for steering, triggers for throttle and brake, bottom face button for the handbrake and shoulder buttons for shifts. Press the left or right stick for wipers or lamps. Press D-pad up to wash the windscreen and D-pad down for the beacon and siren of the 1300 in Miliția livery. On supported pads **Controller vibration** adjusts road chatter, tyre slip, bumps and impacts. Set it to 0% to disable it.

**Menu controls** switch to gamepad prompts when you use a controller. Use the left stick or D-pad to move, **A** to confirm and **B** to go back. In Settings use left and right to adjust values, **LB / RB** to jump sections (**Q / E** on a keyboard) and **Y** to toggle FPS. In stage selection **Y** goes back to the car, pressing the left stick switches between Arcade and Simulation and pressing the right stick opens **Setup**. There, **X** brings back the standard setup and **Y** switches dynamic weather. In Rally Battle **X** changes the camera and **Y** switches weather.

Under **Settings → Audio output**, choose **Stereo** for speakers or **Headphones** for binaural positioning. The browser defaults to **Headphones Pro**. It adds early reflections from the cabin and a longer return from rock walls and tunnels. Use ordinary stereo headphones with any second surround effect switched off. Look back as a Battle rival closes in, or listen to the change in the exhaust as you enter the Bicaz tunnel.

Use **Surface detail** for individual stones, branch strikes, mud and splashes at the wheels. **Underbody debris** controls the sound of material travelling under the car. Try 125% in the cockpit on Dobrogea. **Tyres & suspension** sets the overall level of both layers, road noise and landings. **Weather & ambience** includes the crowds, water and rain.

**Pace notes** show the direction and the tightest part of the bend, from 1 (tight) to 6 (fast). **Tightens** means the radius decreases towards the exit. **Opens** means it increases. A blue **Water** warning marks a major flow across the line. Brake before turning and keep the steering smooth through the water. A second arrow lets you plan the line through linked bends. Inspect the elevation graph before starting to see where each turn falls on the climb or descent.

**The co-driver** speaks Romanian over the radio in time trials and full rallies. He reads each corner as its note appears on screen, with the distance to it, and warns about water, holes, ice and narrow places. Between corners you hear what has broken, how the brakes, tyres and engine are doing, how the weather is changing and how your split compares. The first start of a stage waits four seconds longer for a word about the road. Under **Settings → Sound**, turn off **Co-driver** or set **Co-driver volume** on its own. He is silent in Rally Battle, replays and exported clips.

**Timing** compares your time at each point on the road to your fastest run in this car. Set a new stage record to save a compact driving line locally. Press **B** for a translucent car following that line. It fades as you catch it and stays out of photographs and replays. Press **B** again to turn off comparisons. Earlier best times with no saved line still appear at the splits.

The finish table compares individual sectors against your previous best stage. In a full rally, **S** switches between the sectors and the individual legs of your best complete rally. **K** saves the photograph of your car crossing the line.

**Replay** uses the actual steering, pedals, shifts and suspension solver. Press **T** after a second of driving to watch the last 15 seconds, or choose **Stage replay** at the finish to watch the whole run. The slider can seek anywhere in the current stage, up to 30 minutes. Replay stays in memory until you start another run or leave the stage.

Gold triangles mark highlights such as a slide, a splash or a roof rack breaking away. Choose one or press **J / L** for the previous or next moment. During playback you see the approach. Pause first to land on the exact frame for a photo.

Use **Space** to play or pause, **← / →** to seek five seconds and **Shift + ← / →** to step by 1/120 second. **↑ / ↓** changes playback speed, **R** starts the replay over, **1–4** select an onboard or chase camera, and **5** goes back to the director. **O** opens Photo mode at this instant. **Esc** returns to the previous screen. After an instant replay, **P** takes you straight back to driving.

### Save a clip

Pause a replay and choose a moment with **J / L**. Pick a camera with **1–5**, set the playback speed with **↑ / ↓**, then press **V**. Choose **5, 10 or 15 seconds** and **720p or 1080p**. If less footage is available, **Full** uses what you recorded. The selected frame normally falls two fifths of the way through the clip. At a stage boundary the window shifts to keep that frame in shot.

Select **Create clip** and keep the tab visible. The game renders 30 frames per second of footage, so a busy scene can take longer to export than to watch. Press **Esc** to cancel. Once the preview appears, use **Space** to play it, **Save video** to download it or **Esc** to go back to the same moment. Your active run stays paused.

The export uses the game audio mix, respects mute and leaves out the HUD. Processing is local, with no microphone, screen capture or upload. On a browser with WebCodecs and compatible encoders, the game chooses MP4 (H.264 and AAC) or WebM (VP9 or VP8 and Opus). When audio encoding is unavailable, try switching **Game audio** off. On unsupported browsers, **K** still saves a frame.

## From the menu to the start

1. **Arcade or Simulation**. The game asks each time it opens.
2. **Main menu**: Time trial, Full rally, Rally battle, Garage and Settings.
3. **Car**. The lists are **Legacy**, **Battle** and **Wild**. The car you pick stands on the road behind the menu.
4. **Stage**, with its route, climb and your best time. Full rally shows its eight stages in order.
5. **Setup**: tyres, suspension, dynamic weather and the co-driver. Then start.

Your last choices stay selected, so **Enter** goes straight through, and **Esc** goes back one step. **Stage select** after a run returns to the stage list. Rally battle has its own screen for circuit, car, weather and difficulty.

Dynamic weather is off and the co-driver is on until you change them. The co-driver speaks only Romanian for now.

**Language**: click **EN | RO** in the corner or change the first row in **Settings**. The game starts in English. Names of stages, cars and liveries, the signs beside the road and the co-driver stay the same in both.

While a stage loads, your own car drives through the night in its own paint. The bar follows the actual loading.

## Arcade or Simulation

The game asks how you want to drive each time it opens. Your last choice is selected, so one press of **Enter** goes on to the main menu. You can change it later with **Driving** on the stage list.

| | Arcade | Simulation |
|---|---|---|
| Choose it if you play with | A keyboard | A controller |
| ABS | On | Off |
| Traction control | On | Off |
| Stability control | On | Off |
| Steering help | On | Off |
| Grip | +30% | Realistic |
| Damage | Dents only | Can end a run |

In **Arcade** the car turns in when you ask and slides build slowly enough to catch. Steering help turns the front wheels only as far as their tyres can use, so you can hold a key down on snow. Traction control allows the extra wheelspin a tyre needs in snow, and at a crawl it lets the wheels dig down to the road. The handbrake still throws the tail out. Power and top speed are the same in both modes. A crash bends panels and breaks lamps and glass, but nothing mechanical breaks and no crash ends the run. Brakes still get hot and tyres still wear. **Backspace** still costs five seconds.

**Simulation** is the game as it has always been, without any help. Each mode keeps its own best times, rally totals and ghosts, and earlier times belong to Simulation. The stage list and the results name the mode. Rally Battle is always driven in Simulation.

## Cars

In **Time trial** or **Full rally**, press **Q / E**, tap the shoulder buttons on a gamepad or click the arrows beside the livery name. Compare designs on the same road without losing the corner you were looking at. Starting a run uses the car you see in the preview. Click the car name above Setup to change model.

Select **Garage** in the main menu to look at a car closely. Use **← / →** for the category and **↑ / ↓** to compare cars at the current viewing angle. Each model records its own stage times, full rallies and best runs in this browser.

Power is given in HP. In Romanian the game shows CP, the metric unit in the car's papers, so the figures there are slightly higher: 54 CP are 53 HP.

### Legacy

- **1300 · 53 HP** uses the original four-speed drivetrain. Its five liveries share one set of times. Two are patrol cars of the seventies: Miliția 1974 (74) in white over navy, with two small beacons and a loudspeaker horn on a tubular rack, and Circulația 1978 (78) in white and a lighter blue, with one large beacon. They have a two-way radio under the dash and a crew in uniform and peaked caps. Press **N** for the beacon and the siren. The blue light sweeps the road, the trees and the fog, and shows most in bad weather.
- **R100 · 100 HP** is an original 1.6-litre competition tune with a light flywheel, plate differential, close five-speed gearset, 33/8 final drive and wider tyres.
- **Gordini · 111 HP** is a fictional Dacia conversion using the Renault 12 Gordini 807-20 road engine as its reference. [Renault's museum](https://theoriginals.renault.com/en/r12-gordini) lists 1,565 cc and 113 metric horsepower at 6,250 rpm. The [period specification](https://www.guide-autosport.com/guide/renault-12-gordini.php) gives 140 Nm at 4,500 rpm. The five-speed box uses the standard tooth counts and 34/9 final drive on [page 9 of FIA form 630](https://historicdb.fia.com/sites/default/files/car_attachment/1601036402/homologation_form_number_630_group_4.pdf#page=9). The R100 uses the alternate gears on that page. The two house builds use modelled torque between the published points, original suspension tuning and synthesized four-cylinder induction with mixed recordings.
- **1300 Break · 53 HP** shares the 1,289 cc engine and four-speed gearbox with the saloon. The estate carries more weight aft, has firmer rear springs and more drag. Its nine entries share one set of times and ghosts, separate from the saloons.
- **1410 Sport · 64 HP** is a two-door, front-drive coupé with a 1,397 cc engine and five gears. Choose Galben (88), Brașov (14) or Sprint (25). Try the close changes of direction at Bicaz.
- **1100 S · 52 HP, an estimate** puts the 1,108 cc engine behind the rear axle. Four gears drive the rear wheels. Brake in a straight line and ease back onto the throttle as the car turns. Portocaliu (71) carries four lamps. Argedava (16) and Vulturul (33) add a pair of low driving lights.
- **1304 Papuc 4×4 · 67 HP** has the 1,557 cc petrol engine, five gears, a single cab and an empty steel bed. Choose Verde forestier (02), Asistență (44) or Bucegi (52). In the garage, open **Tailgate** and press **H** to drop or close the rear panel.
- **Logan 1.6 MPI · 86 HP** is the saloon of 2005 with front-wheel drive, five gears and a 1,598 cc engine. Choose Roșu Pasiune (05), Gri Platină (16) or Bleumarin (04). The trip computer between the dials shows the distance driven.
- **Logan Cupa · 94 HP** is a rally car after the rules of the Dacia one-make cup. The body and engine block stay standard. The cabin has a roll cage, two bucket seats and bare metal, the suspension is firmer and the 14 × 63 final drive is shorter. Choose Mioveni (21), Mărișel (42) or Draco (07). The co-driver’s trip meter shows stage distance and speed. It records its own times and ghosts.
- **1310 CN4 · 67 HP** is the saloon of 2001 with a 1,557 cc engine, single-point injection and five gears. Choose Roșu (01), Alb (99) or Gri metalizat (04). It has the last face of the 1310, with its own bumpers, lamps, dash and seats.

- **ARO IMS M461 · 69 HP** has a four-speed gearbox and a 2,512 cc M-207 engine. The military Transmisiuni carries radio equipment and two antennas. Choose Câmpulung for the red civilian version.

### Battle

The first nine Legacy cars, the M461 and the 1304 R each have a reinforced version from Rally Battle, with one livery of its own. They drive every stage with the figures they have in the race, and keep their own best times, tyres and suspension there: **Scânteia** (1300, 126 HP), **Fulger** (R100, 131 HP), **Vifor** (Gordini, 132 HP), **Baricada** (Break, 134 HP), **Săgeata** (1410 Sport, 129 HP), **Viespea** (1100 S, 107 HP), **Fierar** (1304 4×4, 154 HP), **Vulcan** (1304 R, 162 HP), **Berbecul** (Logan, 144 HP), **Zimbrul** (Logan Cupa, 147 HP) and **Carpați** (ARO IMS M461, 198 HP).

### Wild

- **Dacia Hipster Concept · 60 HP** uses a simulated 45 kW electric motor with a single reduction gear. Lift off to slow down with regenerative braking. Listen for changes in motor pitch, gravel striking the arches and vibration through the floor. The performance figures are estimates.

- **1304 R · 131 HP** is a fictional rally raid conversion of the Papuc. Choose Jar (93), Viscol (36) or Corb (58). All three share a separate record class. Open the garage tailgate to see the twin wheel carriers. Inside, five shift lights come on from 4,900 to 6,760 rpm. The co-driver’s display shows kilometres and coolant temperature.

The other four are tuned Dacias that never existed. Each keeps the doors, glass and lamps of the car it was built from, comes in two liveries and has its own records and ghosts. They run on the stages. In Rally Battle, the car they were built from takes their place. Times are simulated on dry asphalt with two people aboard.

- **1410 Maxi · 256 HP** has the 1.4-litre engine of the 1410 Sport behind the seats, with a turbocharger, and drives the rear wheels. It reaches 100 km/h in 5.7 s. At 3,000 rpm the boost takes more than a second to build, so get on the throttle before the corner opens. The large rear wing presses the car down at speed. If you lose the wing, the tail gets light. Choose Haiduc (85) or Balaur (62).
- **1300 Break Lup · 194 HP** looks like a tired family estate with faded paint, rust, hubcaps and a loaded roof rack. Under the bonnet is the two-litre 16-valve engine of a Clio RS, and all four wheels are driven. Only the low stance and the fat tailpipe give it away. It reaches 100 km/h in 7.0 s. Choose Navetistul (84) or Bunicul (79).
- **1304 Vârf · 276 HP** is the pickup built for a mountain climb. It has a two-litre turbo engine, four driven wheels, a wide splitter and a two-plane wing above the cab. Radiator, battery and fuel cell stand in the bed. It reaches 100 km/h in 4.7 s, the quickest car in the game. Choose Moldoveanu (44) or Negoiu (35), after the two highest peaks in Romania.
- **1100 S Coastă · 178 HP** weighs 730 kg without its crew. A 1.8-litre engine hangs behind the rear axle, with four open intake trumpets under a lid that stays propped open. It has no turbo and pulls hardest above 5,500 rpm. Brake before you turn in, because the tail follows quickly when you lift. It reaches 100 km/h in 5.8 s. Choose Feleac (18) or Râșnov (27), after two hill climbs.

The standard Papuc runs in rear drive. The game handles the front coupling for you. Watch the **4×2 / 4×4** indicator on gravel or in standing water. Below 34 km/h, if the axles are turning at similar speeds and grip is low, the driver engages the front axle. Ease off if a spinning rear wheel prevents engagement. The coupling releases at 40 km/h or when you pull the handbrake. On the snow of Sighișoara the axles can slip against each other, so the driver engages it up to 64 km/h and releases it at 70 km/h. These thresholds model a driver's actions in a part-time system.

The 1304 R drives all four wheels through limited-slip differentials at the front, centre and rear. Pulling the hydraulic handbrake disconnects the rear driveline, leaving the fronts under power. Release it to couple the axles again. The taller tyres, wider track, longer suspension travel and weight of the two spares change how it lands and how quickly it rotates.

On the original 1300, press **L** or select a swatch to choose Carpathian ivory (17), Tour yellow (11), Carmin 1970 (70), Miliția 1974 (74) or Circulația 1978 (78). Tour yellow takes inspiration from a [1978 Tour d’Europe entry](https://piataauto.md/Stiri/2023/01/Istoria-uitata-a-raliului-Tour-de-Europe-din-1978-in-care-Dacia-1300-a-concurat-pentru-prima-data-intr-o-mare-cursa-continentala/). The Romanian rally graphics and plate are original. All five entries share the same mechanical specification and record book.

Choose **Garage → Break**, then use **Q / E** to move between entries or **L** to advance. The competition and support designs are Uzina Pitești (73), Salvamont (04), Carpați (31), Fulger (9), Delta Dunării (24) and Delta Beer (14). Poșta (62), Portocaliu 1976 (76) and Vișiniu (78) have the road lamps. All nine finishes share the same handling and records. Losing cargo leaves the mass model unchanged.

On the Salvamont, Carpați and Delta Beer cars, the rack moves on its rubber mounts over bumps. A scrape on the bank can twist the stays, and a hard roof impact can tear the whole basket loose. Recovery leaves dropped equipment where it fell. Restarting or beginning a new stage refits it.

**Delta Beer (14)** wears dark green paint with an otter and reeds inspired by [Delta Beer](https://www.delta-beer.com/). Four steel kegs ride sideways on the rack. A hard impact, landing or deep pothole at speed can snap individual restraints. Choose **Load bay** to see four more kegs standing inside. If a crash tears off the hatch, that impact or a later jolt can send them sliding out over the sill. Cracked glass or a sprung latch alone keeps them inside.

Choose **Load bay** to raise the hatch. Press **H** or use the hatch control to close or reopen it. Drag to rotate, scroll to zoom and pan with **← / →**. Press **Q / E** or click the arrows beside the livery name to compare loads without moving the camera. Zooming in follows the opening down to the load floor. Inspect the foot pump and gauge in Fulger, the throwing ring in Delta Dunării, the tied parcels in Poșta or the coiled rope in the two mountain cars. Portocaliu 1976 shows the bare loading space.

The hatch has a separate latch and glass. A strike can break a rear quarter window independently of the adjacent door or pop the hatch. Use **Rear** or **Rear ¾** to see it closed.

Press **4** for a view between the two helmets. The notebook uses S for stânga (left) and D for dreapta (right). The first number is the same corner grade you see on the HUD. The second is the straight after that bend in metres, rounded to the nearest 5 m. The navigator turns the pages as you drive. Press **1** to return to the driver's eye. Restarting keeps the selected camera.

Both hands follow the steering rack through small corrections. On tighter bends the driver feeds the rim through one hand at a time. The open-face helmets, intercoms and gloves are original models, with [POA](https://poa.tv/peugeot/2023/peugeot-306-maxi-le-summum-de-la-306) and [Omologato](https://www.omologatowatches.com/gallery?id=871559) photographs as visual references.

**Settings → Camera motion** controls the strength of the shake. A pothole jolts the view as each wheel hits the lip. Your head dips on landing and lurches towards a side impact before the harness catches you. The shoulder camera moves less. At zero, tyre and suspension movement still affect the car. The potholes repeat at fixed locations, so you can learn to avoid them.

Press **D** in the garage, **View** on a gamepad, or click **Open doors** to open every door of the car. Press it again to shut them. On a stage the doors only come open through damage.

Open **Garage → Interior** for a close look at the cabin based on the owner's reference photo. Drag to look around or scroll to zoom.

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

The photographs for all eight stages and both hillclimbs come from the game and show the car and livery you selected. Move the pointer across the elevation profile to see the distance, corner and slope at any point on the map. Tab to the profile for keyboard inspection. Left and right move 10 metres, up and down move 100 metres. Home and End go to the start and finish. You can inspect any stage in Full Rally. The event starts at Bâlea and ends at Vidraru.

Small groups watch from the start, the finish and selected bends. Some wave, others follow the car through a camera. They move out of danger if the car slides towards them, even in reverse or during a roll. The escape paths stay in the stage replay. Spectators cannot be hit and never slow or damage the car.

## Tyres and suspension

This screen comes after the stage list. You can also press **U** in the pause menu or at the results. The setup you choose belongs to one car on one stage, and the game remembers it. The car stands on the workshop floor with the tread you picked and moves on the same suspension that you will drive. A change made during a stage counts from the next start.

- **Tyres**: road, gravel, snow and studded. The bars beside the car show the grip of the chosen set on the surfaces of this stage, and a gold mark shows the standard set. Studs hold best on ice and packed snow and skate on bare wet stone. Snow tyres are steady on everything. Road tyres have little bite in snow.
- **Ride height**: from 20 mm lower to 45 mm higher. A higher car clears banks and ruts but leans more.
- **Springs and shock absorbers**: from 60% to 160% of the car's own parts, front and rear.
- **Anti-roll bars**: from disconnected to 200%, on the axles that have one.

**Standard**, **Road**, **Gravel** and **Snow** are ready-made suspension settings, and you can change every figure afterwards. **Q / E** changes the tyres and **R** brings back the standard setup. Any setup counts for a record. The results name the tyres and suspension you used. The standard setup leaves the first six stages exactly as they were, so earlier times stay comparable. In Rally Battle the cars have their own fixed setup.

## Rally Battle

Choose **Rally Battle**, pick a car, a circuit and a difficulty, then press **Enter** to start. At the Brașov truck works, watch for puddles on the wet 1.12 km asphalt loop. On the 1.04 km gravel circuit through the Buzău oil fields, leave braking room over the crests. Both circuits are original designs.

Six cars start together. The last car on each lap is out as soon as the others cross the line. A mechanical retirement knocks a car out immediately, so the race can end in fewer than five laps. The last running car wins. You can trade paint, draft down the straight and push rivals wide. Damaging a guard exposes that side of the car to harder hits.

**Backspace** requests a return to the course in a gap in traffic. The car stays damaged. **Rematch** keeps the field. The game stores your best lap, best placing, starts and wins separately for each car, circuit and difficulty. Battle results leave stage and full-rally times untouched.

Press **T** during a Battle or choose **Watch replay** at the results. **Q / E** and the six car numbers switch drivers. Use **J / L** to jump to passes, heavy hits, panel losses and eliminations. Pause first to land on the exact moment. Each car has its own cockpit, hood, chase and shoulder cameras. **5** returns to the trackside director. **V** saves a local clip with positional engine and impact sounds. If the driver you pick was already out, the replay goes back to their final seconds.

Battle keeps roughly ten minutes in memory. All six cars share one recording of the race, including broken barriers and loose wheels. Watching a rival or making a clip leaves the live race and your score intact.

## Damage and service

This section describes Simulation. In Arcade the car keeps its dents and broken lamps and glass, and nothing mechanical fails.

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

The engines are played from recorded rev sweeps, one crank turn at a time. `src/motorReplay.js` knows the crank speed at every point of each recording, so it can follow the simulated engine through the whole rev range without the pitch-shifted loop sound. Pulling and lifting off use separate recordings. Each car has its own set in `src/motorSound.js`, with exhaust, intake and engine block as three positions on the car. Only the 1410 Maxi and the 1304 Vârf have a turbo, and only they whistle under boost and hiss when you lift. The player adds no gear whine. They are interpretations of the period cars, not recordings of them.

The player runs on the browser's audio thread. If a browser refuses it, the game uses shorter engine loops instead. The rest of the mix uses ElevenLabs Sound Effects v3 recordings with the 100 original cues from OpenAI Sound.

Every stage has its own stereo landscape: alpine wind, pine forest, beech woods, pasture, gorge, steppe, hills or a still winter town. Heavy rain can bring thunder, which rolls in from both sides. Larger groups of spectators add whistles, cowbells, drums and now and then an air horn, each from where that person stands. Lift off after a hard pull and the race engines bang and crackle at the tailpipe. A heavy hit thumps through the shell from the seat, then stones and trim rain down around the car.

Forest, gorge, open mountain, town and gallery each return their own echo. Trees, posts and rails rush past on the side where they stand. A hard hit pushes the engine and wind down for a moment so that you hear the impact.

Floor the throttle in second gear, hold it past 3,500 rpm, then lift. Listen for air rushing through the carburettor at the front of the 1300 and a short run of crackles at the tailpipe. A light throttle lift after cruising produces a softer reaction. The lever, selector gate, synchroniser, clutch and driveline respond at different points in the shift.

The places you pass can be heard as well as seen. The bells of the wooden church ring across Mărișel, farm dogs run to the gate as the car comes near, sheep and cattle graze above the paddocks, a rooster calls and a chainsaw works in the forest over Păltiniș. The two cable cars on Transfăgărășan hum along their line and knock at each pylon. The oil pumps at Buzău heave in step with their beams, and drop hammers pound in the works at Brașov. The clock over the gate in Sighișoara strikes the quarters above the jackdaws. A crowd rises on both sides of the finish, and water drips from the roof of the two mountain galleries. `src/landmarkSound.js` reads the positions from the same lists that place the scenery, so each sound comes from the thing you see, arrives late from far away, bends in pitch as you pass and repeats exactly in a replay.

Each tyre has a distinct sliding sound for tarmac, wet asphalt, loose gravel, wet ruts and the verge. The first tyre to lose grip can be heard before the others join it. Brake pads, packed gravel, rubble and water in the arches are separate recordings at each wheel, and the wind at the two windscreen pillars differs too. A stone can skip, roll, scatter or strike once. A barrier hit starts at the contact side and travels through the body with a delayed low thump under the seats. Under braking you hear the pads rub at each wheel, with a slow pulse once the discs are hot. Wheels locked on gravel plough the stones. Steel rails, rock faces and wooden fences each scrape along the door that touches them, on that side of the headphones. In a Battle the rivals scrub and plough at their own place around you, and a tight pack shares its level so your own engine stays in front.

In Sighișoara every wheel plays what lies under it. Cobbles rumble, the flatter setts run smoother, packed snow creaks, powder hushes the road below it and slush hisses in the arches. Studs rattle on bare stone and crackle on ice. A snow bank thumps on the side you hit it, throws lumps against the windscreen and brushes along the door until you steer away, and the wipers labour through the first stroke. The house fronts and the four arches return the engine in their own way. `src/snowSound.js` takes all of this from the same road survey that sets the grip.

At Vidraru the beech forest gives way to open wind on the crest of the dam, the outlet roars far below on the valley side, and both rock tunnels close around the engine.

On Coștila the wind crosses the bare plateau, coarse gravel grinds under the tyres, and the relay hums louder as you climb towards it. On Drumul Poienii dry leaves rush up behind the car, and the city can be heard below the Belvedere.

Each wheel has its own sound position. Tread speed sets the rolling noise, slip work controls scrub and squeal, and brake temperature colours pad noise. A run uses all the takes in each group of individual effects before drawing the next set. Starting a new stage shuffles the order. Rain, trees and water use independent recordings of different lengths. If the browser cannot load the recordings, the original 24 kHz bank supplies the mix.

The 120 Hz contact log also records short paths under the floor. A stone thrown by a leading tyre can scrape across a rib, bounce beneath a seat and hit the exhaust shield on its way out. Some stones catch in a recess until the next corner, a hard stop or a sharp bump. Speed, slip, lateral motion and wheelbase affect the path. Switching to reverse swaps the leading axle. Replays restore the lodged stone along with the car.

Try clipping the verge at Păltiniș. A low fern brushes the sill and a branch higher up can slap the door. The tyres keep throwing mud for a short distance after you pull back onto the road. On Dobrogea, listen for a stone skipping across the floor. In Battle, grit and spray from the car ahead can hit the windscreen. A wheel entering deep water sends up a splash, then settles into a steady hiss.

The engine echoes between rock faces and under the roof of the Bicaz tunnel. An open door or broken window lets gusts of wind through on that side. A tyre that lets go bangs and hisses at its own wheel, then slaps the road once a turn. An engine that has lost its oil starts to knock before it seizes. A bonnet with a torn latch slaps down in the wind, and a hanging bumper knocks on its bracket. Losing the engine lid changes the sound at the rear on the 1100 S and at the front on the other cars.

A pass moves nearby grass and branches. A cut through the verge can leave clumps of wet earth and stone on the next car’s line. All six Battle cars share the tyre marks, dirt and damaged scenery. Screen dirt builds up from the wheels and from following cars. The washer jets and blades clean the swept area and leave the wiper setting alone. Fans wave flags, take photographs and cheer as the car passes.

Loose bodywork sounds from the point of impact. A bonnet lands with a broad slap, a bumper clanks and later bounces make shorter taps. Dirt adds a scatter of gravel. Replays and exported clips use the same mix as a live run. See [audio credits](public/audio/credits.txt).

The title screen loads about 3 MB of sound. Opening the stage list or the garage fetches what every drive needs, and each stage adds its own landscape and landmarks and drops those of the last one. `src/soundPacks.js` lists what each file holds and when it is needed. The rev sweeps and the engine loops are FLAC. All other sounds ship as Opus in WebM, cut from the lossless originals in `masters/audio` by `node tools/soundPacks.mjs`, which needs ffmpeg. To change a sound, edit its master and its cue length, then run the tool with the name of the pack.

Ground, road, wall and tree surfaces ship as KTX2 and stay compressed on the graphics chip. `src/surfaceFiles.js` rewrites each file for the block format of the chip while the stage loads. The pictures they come from are in `masters/surfaces`. After changing one, run `node tools/surfacePacks.mjs <folder> <name>`, where the folder holds an unpacked `ktx2-encoder` 0.6.0 package. The tool also needs ffmpeg. Normal maps and reliefs of the roads use the larger UASTC kind, because the smaller one flattens them in low sun.

The simulation runs at 120 Hz. Four contact patches sample the same road, depressions and water levels used by the scenery. Each wheel has its own load, speed, steering angle and combined longitudinal and lateral grip. The handbrake acts on the rear wheels. The sprung body responds to axle travel and weight transfer. Beyond the shoulder, all four tyres sample the surrounding ground. Momentum carries the car over the verge and you can steer back wherever the ground allows. To finish a stage, drive between the timing posts. Tyre and suspension parameters are driving approximations.

### Running gear

The 120 Hz simulation resolves seven vertical degrees of freedom in four substeps. Each spring acts between its wheel and its moving body mount. The front wishbones move independently. The 1300's rear beam tilts as a unit. The 1100 S has independent rear swing axles and discs at all four corners. The pickup has a driven live rear axle on leaf springs. The Logans have front struts and a rear axle with trailing arms, coil springs and drum brakes. Its two propshaft sections, pinion and spring shackles move with the rear hubs. The dampers have separate bump and rebound curves. A tyre has to travel to build cornering force. Airborne wheels cannot generate traction. Heat in each tyre, disc and drum follows the work done there and dissipates in air and water. Rack effort varies with pneumatic trail, scrub radius, wheel load and slip. The 1300 uses 3½ turns lock to lock. The R100 and Gordini have quicker steering.

[FIA form 5496, pages 2, 4 and 11](https://historicdb.fia.com/sites/default/files/car_attachment/1601048701/homologation_form_number_5496_group_a_0.pdf#page=2) gives the 860 kg Dacia with spare wheel and no fuel, the 50 L tank, suspension layout and component photos. The [Renault 12 technical review](https://www.todomecanica.com/component/k2/download/1912_f22b45121d2404b65014284e1fbc5071.html) lists 525 kg front and 375 kg rear in running order for the related saloon, a 20 to 1 rack and 3½ turns. Its axle split provides the baseline estimate. The simulated Dacia starts each stage with 18 L and two occupants totalling 150 kg. Component positions and masses determine loaded balance, centre of gravity and yaw inertia. Fuel use updates them in motion. Engine installation masses, spring and damping rates, thermal response, and individual tyre curves are estimates. Earlier personal bests stay in browser storage under their original physics versions.

### Wet stages

On Bâlea the water near 59 m reaches the right tyres first. A deeper pool near 149 m covers both wheel tracks. Carrying speed into this bend can make the front wash wide. Braking and adding steering at the same time competes for the remaining grip. The force on a single side pulls the car towards that puddle. Each wheel displaces water and the trailing wheel can follow the cleared strip until it refills. Tyre noise, stereo splashes, spray and the replay follow the wheel contacts.

A shared road survey supplies water coverage in the shader and standing depth in the simulation. The simulation computes the load supported by water from depth, surface, wheel load and ground speed. Grip returns over several steps. These are game tuning choices informed by [NHTSA’s wet-road tyre study](https://www.nhtsa.gov/sites/nhtsa.gov/files/nadssae_paper2006010559.pdf#page=3) and [the Berkeley tyre friction study](https://horowitz.me.berkeley.edu/Publications_files/All_papers_numbered/116c_Clays_Tire_friction_ACC01.pdf#page=2). The values are estimates for this game.

High, Auto and Medium update the road reflection every frame. Low uses environmental lighting. Physics runs identically at all settings. Bâlea, Păltiniș and the full rally keep the previous times in browser storage under their original keys and start new comparisons for the revised handling. Mărișel keeps its existing best time.

To check the reflection in motion, open [the Bâlea test bend](/tools/drive.html?stage=balea&s=131&speed=21&frames=52&cam=2&paint=ruby) on the development server and press **W**. It compares the mirror and main camera on the shared tangent plane. Press **G** to repeat the run without the diagnostic.

The co-driver has 217 lines in two takes each. `src/copilot.js` decides what to say and when, `src/copilotRoad.js` reads the road from the stage data, `src/copilotCar.js` lists the faults and `src/copilotRadio.js` joins the lines into one transmission. No line names a stage, so a new stage is read without new recordings. The dry voice is in `masters/audio/copilot.flac`. `node tools/copilot.mjs` puts it through the radio and writes `public/audio/copilot.webm`.

To check the mix without playing, `node tools/soundRig.mjs out.wav '{"stage":"apuseni","from":150,"seconds":12,"mode":2}'` drives the real physics and writes what the game would play. It needs Playwright's Chromium. Add `"battle":0` with `"stage":"berca"` for a six-car race. Add `"copilot":true` to hear the co-driver as well. Add `"probe":true` to list the level and arrival time at each ear for every sound position on the car.

Use `node tools/telemetry.mjs --bench --break` for the estate acceleration and braking checks. Run `node tools/telemetry.mjs` for acceleration and stopping distances on level surfaces, then five deterministic drives. To change the test driver's target speed, pass metres per second as the first argument.

### Winter stage

`src/snow.js` describes the road in Sighișoara as shares of packed snow, loose snow, slush, ice, mud and bare road at every point. The tyres, the road shader and the sound all read it, so a patch of ice is as slippery as it looks. `src/snowContact.js` turns the shares into grip, the slip needed to reach it, and rolling drag for each wheel. Wheels press loose snow into a firm track that stays for the rest of the run. A wheel that spins on the spot digs down to the road. The ploughed banks hold the car back on the side that touches them, and snow builds up on the bodywork.

On the standard Dacia, peak grip on packed snow is 0.19 g for the road tyre, 0.27 g for gravel, 0.37 g for snow and 0.50 g for studs. On ice it is 0.07, 0.09, 0.15 and 0.40 g. These are game tuning choices informed by [braking tests of summer and winter tyres](https://www.bluewin.ch/en/lifestyle/summer-tires-in-winter-31-meters-that-make-all-the-difference-li.3629458) and by Pirelli's notes on [competition tyres for snow and ice](https://www.pirelli.com/global/en-ww/race/racingspot/rally/arctic-rally-2021-how-competition-tyres-improve-grip-on-snow-and-ice-53173/).

To look around without driving, open `/tools/look.html?stage=sighisoara` on the development server and call `look.at(3230,0,1.6,-20,8,60)` in the console for the view 3,230 m from the start. `look.sheet` puts several views on one page and `look.run` drives a short stretch with the cameras you name. With `&weather=changing` in the address, `look.clock=115` sets the sky to 115 seconds after the start. `/tools/album.html` takes the stage selection photographs. The scripts in `tools/sighisoara` turned the map and elevation data into the files the game loads.

### Workshop

The open garage uses the [Empty Workshop](https://polyhaven.com/a/empty_workshop) panorama by Sergej Majboroda (CC0) for illumination, reflections and the view beyond the concrete floor. The front, side and rear elevations keep a neutral background for checking proportions. Engine and load bay views have separate latch sounds. The road audio slider and mute control apply to both.

Garage → Engine opens the rear engine lid on the 1100 S, the 1100 S Coastă and the 1410 Maxi, and the bonnet on the front-engine cars. Use **H** to lower and raise it. Hold W to rev in neutral. Switching the livery preserves engine speed. The engine mounts respond to crank motion, the pump fan turns with the engine and the rev limit follows the selected car. Garage → Underside shows the driveline, steering links and suspension through their operating range. Hold A or D to turn the steering. Hold S in this view to cycle the four test pads. Drag to turn, scroll to zoom and use the left and right arrows to move along the car. The readout shows the calculated static axle loads with crew and 18 litres of fuel. Loads are rounded separately.

The parts are original, hand-built approximations. The [1969 standard specification](https://lege5.ro/Gratuit/g44dcnjz/hotararea-nr-2368-1969-privind-stabilirea-preturilor-cu-amanuntul-la-autoturismul-de-oras-dacia-1300-standard?pid=8593887), RAR Botoșani [underbody](https://www.botosaneanul.ro/assets/uploads/media-uploader/pozearticole/2/340934.jpg) and [engine photographs](https://www.botosaneanul.ro/assets/uploads/media-uploader/pozearticole/2/340935.jpg), [FIA 5496, pages 11–13](https://historicdb.fia.com/sites/default/files/car_attachment/1601048701/homologation_form_number_5496_group_a_0.pdf#page=11) and [Artcurial’s 1971 R12 Gordini](https://www.artcurial.com/ventes/2138/lots/124-a) guided placement. The R100 has open intake trumpets and a sump shield. The Gordini swap uses two twin-choke carburettors with filters. These builds include estimated routing, mounting clearances, weights, trim and paint. The garage uses a free-rev torque estimate and the same ride solver and steering rack as the road.

## Car references

Use **Garage → Side** for a perspective-free profile. The model was hand-built in Three.js using the wheel centres to scale a [1973 Motor side photograph](https://f.magazynauto.pl/magazynauto_prod_2023_01/16737320324ef8a1-dacia-1300-bok-lewy.jpg). The [road test](https://magazynauto.pl/wiadomosci/ocena-testowa-motoru-dacia-1300,aid,2781) and [dimensioned drawing](https://f.magazynauto.pl/magazynauto_prod_2023_01/1673732037111a69-dacia-1300-przekroje-z-wymiarami.jpg) informed the pillars, rising roof and boot. The [FIA homologation sheet](https://historicdb.fia.com/sites/default/files/car_attachment/1601048701/homologation_form_number_5496_group_a_0.pdf#page=2) supplied dimensions including the 2,441 mm wheelbase and 1,312 mm track. The rally trim, livery, tyres and driving setup are interpretations.

The Break has separate rear pressings, cargo floor, quarter windows, opening rear door, vertical lamp stacks and a left-side filler. The reference was the [preserved 1976 estate](https://daciarosie.ro/colectie/dacia76/), including its documented original orange colour. [AutoCentrum](https://www.autocentrum.pl/dane-techniczne/dacia/1300/kombi/silnik-benzynowy-1.3-54km-1969-1979/) lists 4,400 × 1,636 × 1,455 mm and 960 kg. The game treats that as full-tank mass before the crew. The [service manual](https://ro.scribd.com/doc/218886675/DACIA-1300-Service-manual-A-Generalitati) gives a related estate’s 520/425 kg axle weights and 1,935 mm open height. We used that distribution as a guide. With two 75 kg occupants and 18 L of fuel, the solver starts at 1,086 kg, 56.4% over the front axle. Mass placements, suspension rates and drag are estimates.

The Carmin 1970 finish has pressed steel wheels, chrome caps, a single door mirror and the two main headlamps. The 12 replica views informed the window openings, door proportions, wheel arches and front and rear trim. The yellow full-size car supplied a second check on the rear panel. The simulation uses the same rally powertrain and handling for all three finishes.

The door skins, bonnet and headlamp lens profiles incorporate cross-sections of [Renault 12 by boitaloran](https://sketchfab.com/3d-models/renault-12-f8c26a68a3dd45b492d6d9a33cda6fcd) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), obtained via the [Objaverse database](https://huggingface.co/datasets/allenai/objaverse) ([ODC-By](https://opendatacommons.org/licenses/by/1-0/)). The samples in [stampings.js](src/cars/dacia1300/stampings.js) were scaled to the axles, resampled, smoothed and fitted to the Dacia. The game builds its surfaces locally and does not need the donor mesh or the reference photographs.

### Sport, 1100 S and Papuc references

All three have original body surfaces, instruments, running gear and liveries. The model years name the configurations portrayed in the game. Power and dimensions anchor the models. The intermediate torque curves, tyre and suspension values, parts placement, wear, colours and competition equipment are interpretations. The weight in the garage includes the crew and stage fuel.

- **1410 Sport (1988)** uses the [long-door example in the Dacia Roșie collection](https://daciarosie.ro/colectie/sport/) for the roof, side glass, trim and cockpit. The [Retromobil account](https://daciaclasic.ro/2015/02/25/o-prima-dacia-sport-a-devenit-vehicul-istoric/) and [technical profile in Ziua Cargo](https://www.ziuacargo.ro/articole/dacia-sport-176370.html/) informed the engine and five-speed option. The body follows the shortened floor described in the Ziua Cargo article, 200 mm out of the saloon's wheelbase and 4.15 m overall. The [1988 1410 Sport data](https://www.automobile-catalog.com/car/1988/52670/dacia_1410_sport.html) gives the same 2.24 m. The 2.44 m printed in the article's own table is the saloon figure. Published heights range from 1.295 to 1.37 m, and the model stands 1.35 m tall as measured from side photographs. Times set on the earlier 2.44 m car stay in storage under their own class.
- **1100 S (1971)** takes its body, clamshell front lid, lamps and engine cover from [photographs of surviving cars](https://commons.wikimedia.org/wiki/Category:Dacia_1100S) and uses the [period sporting specification](https://romaniancar.com/dacia-1100-s/), [1100 dimensions](https://www.automarket.ro/stiri/dacia-40-povestea-daciei-1100-14161.html), [Retromobil history](https://daciaclasic.ro/istoric-3/) and [preserved 1100 interior](https://daciarosie.ro/colectie/dacia1100/). [Romanian Car](https://romaniancar.com/en/dacia-1100-s/) identifies the competition engine as the 688-09. The related [8 S engine data](https://www.automobile-catalog.com/car/1969/2923970/renault_8_s.html) lists 60 gross and 53 net metric horsepower. The game uses the 53 and 81 Nm as an installed-engine estimate, with the longer of the [two 1100 finals allowed in Dacia Revival](https://fras.ro/ro/wp-content/uploads/Regulament-Tehnic-Dacia-Revival-2021_1.pdf#page=8). A solo driver and 18 litres of fuel are used for the standing kilometre comparison. Rallies and trials carry two people. The previous 1100 S timing class stays in storage. The related [Renault 8 axle loads](https://www.kfz-tech.de/Engl/Hersteller/Renault/RenaultR8.htm) and [gearing](https://www.motor-car.net/renault/item/11666-renault-8-1962-73) informed the weight distribution and transmission.
- **1304 Papuc (2002)** follows the petrol 106-10 and 51 C configuration in the [Dacia Pick-Up repair manual](https://manualzz.com/doc/53328478/dacia-pick-up-repair-manual). The bumpers, rubbing strips, lamps, tailgate and scripts follow the [factory photograph of the petrol 4×4](https://autolatest.ro/wp-content/uploads/2023/08/sri7r68it6.jpg) and [single-cab photographs](https://commons.wikimedia.org/wiki/Category:Dacia_1304_Pick-Up_(1998_-_2004)). Other references include the [single-cab front end](https://s.yauto.cz/m/o/51186/2689448/Dacia_Pickup_DACIA_1304_1_6_50kW_4x_1.jpg), [cab](https://www.dezmembrari.ro/img-anunturi/Vand-Dacia-1304-avariat-19-septembrie-2013-4.JPG) and [history of the 4×4 and speed limit](https://romaniancar.com/en/dacia-pick-up/).
- **1304 R** uses the [Renault Twingo RS specification sheet](https://www.planetedacia.com/UserFiles/files/doc/Carac_Twingo_RS_aout_2008_FR.pdf) for the 1,598 cc 16-valve engine’s 133 metric horsepower at 6,750 rpm and 160 Nm at 4,400 rpm. The longitudinal installation, five-speed gearbox, remaining torque curve, weights, differential settings and suspension are game estimates.

The front lamps of these three cars are modelled as optics: a ray through the ribbed glass meets a parabolic mirror and either the bulb at its focus or the sky, so the reflector fills with the bulb's colour from ahead and clears to silver from the side. The 1410 Sport has bare lamps recessed in its black moulding and the yellow bulbs of the Dacia Roșie car. The 1100 S has rolled chrome bezels straight on the paint, checked against the [standard 1100 in the same collection](https://daciarosie.ro/colectie/dacia1100/) for size and height. The pickup has flush lamps with thin seals and amber bulbs behind clear glass, checked against a [close view of a 1304](https://commons.wikimedia.org/wiki/File:Dacia_1304_Pick-Up_Single_Cab_Napred.jpg).

### Logan references

Both Logans share an original body, lamps, cabin and underside, built up from numbers in [src/cars/logan](src/cars/logan). The [workshop manual's dimensioned views](https://www.renaultbook.ru/Logan/1_p/main/structure/obschie-svedeniya-ob-avtomobile) set the overall size and [auto-data](https://www.auto-data.net/en/dacia-logan-i-1.6-i-87-15893) the brakes and drag coefficient. Panel gaps, lamps and the grille were measured from photographs and from two 3D models, [Renault Logan 2004](https://sketchfab.com/3d-models/renault-logan-2004-e4f9463f6e004b90bb977d12f6375b9c) by Denis Petrushin and [logan scan](https://sketchfab.com/3d-models/logan-scan-1309bf12d1264d5d890633f52e4361af) by Amir_hmi, both [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The game contains neither model nor any photograph.

- **Logan 1.6 MPI (2005)** follows a [red car photographed in 2007](https://commons.wikimedia.org/wiki/File:Dacia_Logan_front_20070611.jpg) and the [dashboard of 2004 to 2008](https://commons.wikimedia.org/wiki/File:Dacia_Logan_dashboard_(2004-2008).jpg). A [2005 road test](https://rijtesten.nl/afdrukken/74/dacia-logan-16-mpi-laureate.pdf) gives 11.5 s to 100 km/h, and the maker 175 km/h. With two people aboard the simulated car takes 12.2 s and reaches 172 km/h.
- **Logan Cupa** takes its minimum weight, final drive, wheel size and cabin equipment from the [Cupa Dacia 2020 technical rules](https://cupadacia.ro/wp-content/uploads/2020/07/Cupa-DACIA-2020-REGULAMENT-TEHNIC.pdf), and its look from [cup](https://commons.wikimedia.org/wiki/File:DaciaLogan-stripped_and_caged.jpg) [cars](https://commons.wikimedia.org/wiki/File:Raul_Badiu_-_Sergiu_Itu_-_Dacia_Logan,_Sibiu_Rally_2012.jpg) in photographs. The 95 metric horsepower and 145 Nm come from [Wikipedia](https://en.wikipedia.org/wiki/Dacia_Cup). It is not a copy of one real car. The three paint schemes, the crews, the event on the door plates and the wheel pattern are our own. The tyres keep the road car's rolling radius.

Under the bonnet, the layout follows the workshop manual's [labelled photograph](https://www.renaultbook.ru/img/logan/0014.webp) of the 1.6 engine and the same measured scan. The rally car's seals, labels and red leads are my own.

Suspension rates, tyre grip, the weights of single parts and the torque between the published points are estimates.

### Miliția and CN4 references

Both cars stand on the body of the 1300, because the 1310 kept its doors, roof, glass and wheelbase. Everything added is original work, built from numbers in [src/cars/militie](src/cars/militie) and [src/cars/cn4](src/cars/cn4). No further 3D model was imported or measured for them, and the game contains none of the photographs.

- **1300 Miliția** follows an [archive photograph of the patrol cars](https://newsweek.ro/auto/foto-masinile-militiei-pe-vremea-lui-ceausescu-de-la-volga-beetle-si-dacia-la-bmw-e3-si-jaguar) for the paint, the rack, the beacons and the horn, and [restored cars shown in Brașov](https://www.automarket.ro/stiri/trei-exemplare-dacia-1300-de-militie-vin-la-brasov-la-intalnirea-nationala-62377.html) for the lighter blue and the lettering. The uniforms follow [period portraits of officers](https://ziarulunirea.ro/diferenta-dintre-uniforma-militiei-si-uniforma-actuala-a-politiei-care-era-tinuta-de-oras-si-ce-materiale-erau-folosite-638317/). I found no clear photograph of the radio on the dash, so it follows the usual grey steel sets of the time. The number plates and the siren are my own.
- **1310 CN4 (2001)** follows [photographs of surviving cars](https://commons.wikimedia.org/wiki/Category:Dacia_1310) for the nose, tail, wheels, dash and seats, with the [cabin of a CN4](https://commons.wikimedia.org/wiki/File:Dacia_CN4_-_interior.webp) from inside. I found no photograph of the injected engine in place, so the positions of the control unit, relays and pipes are estimates. The torque between the published points, the suspension and the weights of single parts are estimates too.

### Wild car references

None of the four wild cars copies a real one. Their engines start from published figures. Weights, gears, suspension, downforce and the torque in between are estimates.

- **1410 Maxi** follows the [Renault 5 Turbo](https://en.wikipedia.org/wiki/Renault_5_Turbo), which carried a turbocharged 1,397 cc engine behind its seats. Its rally versions went from 210 metric horsepower to about [350 in the Maxi 5 Turbo](https://theoriginals.renault.com/en/maxi-5-turbo), that one with 1,527 cc.
- **1300 Break Lup** takes 197 metric horsepower at 7,250 rpm and 215 Nm from the [Clio RS](https://www.auto-data.net/en/renault-clio-iii-phase-i-3-door-rs-2.0-16v-197hp-25037).
- **1304 Vârf** has slightly more than the 275 metric horsepower and 360 Nm of the [Mégane RS 275 Trophy](https://www.ultimatecarpage.com/spec/5898/Renault-Megane-R.S.-275-Trophy.html).
- **1100 S Coastă** takes its 1,796 cc and its two twin-choke 45 mm carburettors from the [Alpine A110 1800 of Group 4](https://www.topspeed.com/cars/renault/1974-renault-alpine-a110-1800-group-4-works-ar183330.html), quoted there with about 176 hp at 7,200 rpm. The radiator in the nose follows the [Fiat Abarth 1000 Berlina Corsa](https://www.supercars.net/blog/1964-fiat-abarth-1000-berlina-corsa).

The liveries, start numbers and registrations are our own.

## Art and credits

Replay clip export uses the unmodified [Mediabunny 1.66.8 source package](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz) under the [Mozilla Public License 2.0](https://www.mozilla.org/MPL/2.0/). The portable game includes the license text.

The original articulated spectators use new clothing, gait and camera poses. I reprojected the head surfaces from Grab3D’s [Human Head](https://grab3d.com/models/anatomy/human-head/) and [Woman Base Mesh](https://grab3d.com/models/characters/woman-base-character/) (CC0) onto new, lower-resolution meshes. See [the spectator credits](public/people/credits.txt).

The Transfăgărășan route is a hand-built interpretation of the Bâlea climb. Local elevation samples and satellite-derived ground cover shape the mountains beyond the road cut. The 90 m avalanche gallery shades the road, shelters each tyre patch from the shower, alters the acoustics and lets existing drops drain from the glass.

On Păltiniș, compacted wheel paths and loose gravel change each tyre’s grip and suspension travel. An 18 m bridge carries the forestry road over a stream. Listen for the water changing sides and the two axles passing over the expansion joints. The revised Bâlea and Păltiniș stages and the full rally use separate records. Earlier times stay in browser storage.

**Cheile Bicazului** drops 133 metres through 3.07 km of tarmac. The arched tunnel near Lacul Roșu changes the sound of the engine, dries the road and blocks the light. The river switches sides under a stone bridge. The parapets can break on impact. The gorge uses hand-built limestone faces and a shadow map computed from those faces.

**Dobrogea** runs 3.49 km on pale gravel through the Tulcea hills above Lake Razim. A dry crosswind carries fine dust across the fields. Straw bales, trellises and painted farm fences react to impacts. The sunflower plots, village gardens and small reed-roofed houses are original placements. The landscape draws on [Raliul Deltei](https://www.automarket.ro/cnr/reportaj-raliul-deltei-2013-i-cupa-dacia-klar-51378.html) and the [traditional homestead at Enisala](https://www.icemtl.ro/obiective/muzeul-satului-nord-dobrogean-enisala/).

**Transalpina** climbs 225 metres over 3.90 km from Rânca. Turn on the lamps in the first hollow, watch for the second strip of fog above the trees, then look for the Salvamont hut and windsock on the ridge. As the road dries, a spring sends water diagonally across the racing line at 3.53 km. Each tyre picks up the change in grip as it reaches the water. The climb and roadside buildings are hand-built. Terrain samples around Rânca supply the distant Parâng skyline, with exaggerated relief for visibility. The [Rânca photographs](https://planiada.ro/destinatii/gorj/statiunea-ranca-587), [Transalpina gallery](https://muntiiromaniei.ro/drumuri-montane-in-romania-transalpina-dn67c/) and [view of the pastures](https://commons.wikimedia.org/wiki/File%3ATransalpina.JPG) informed the scenery.

**Sighișoara** is a winter stage of 3.75 km that drops 151 metres. It starts on the ridge track south-west of the town with 1.8 km of snowy, muddy gravel. The rest is asphalt, stone setts and cobbles: past the first houses, up to the citadel, through the gate at the Tailors' Tower, across Piața Cetății, under the Clock Tower, down Strada Turnului and along Strada 1 Decembrie 1918 to the finish. It snows lightly on a late afternoon, with lamps and windows lit. No tyre suits all of it. With dynamic weather the fronts bring snow instead of rain. Heavy snow hides the road ahead and keeps the wipers busy, but a minute or two of it lies too thin to change the grip.

The road, the streets and the outlines of the houses come from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, and the hills from the GLO-30 elevation model below. The landmarks beside the road were modelled one by one from [photographs on Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Sighișoara), in today's colours. Where I found no photograph, the house is a typical Saxon one, so its height, colour and windows are a guess. Modern cars, adverts and real business names are left out. The elevation model also measures roofs and treetops. I filtered them out, so the slopes inside the town are approximate.

**Vidraru** climbs 142 metres over 3.96 km of the DN7C, on a bright and breezy morning after rain. It follows the Argeș gorge over two bridges and through two rock tunnels, then crosses the arch dam and runs along the lake. The dam has its real size: 166 m high and 305 m along the crest, with the water on one side and the drop on the other. The tarmac is damp and the potholes still hold water. In changing weather a shower floods six more stretches of the road. The parapets hold a hard hit. On the way across, the steel giant that Romanians call *Omul de Fier* stands on the ridge ahead with a bolt of lightning over his head. Below him are the stair tower, the terrace with the radio mast and the stepped walls beside the road. The platform with its closed tunnel lies along the west bank.

The road, the dam, the tunnels, the shore of the lake and the ground cover come from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, and the mountains from the GLO-30 elevation model below. That model is too coarse for the rock beside the road, so the cuts, walls, trees and tunnel linings are original work. The steel monument, the tower, the terrace, the platform, the spillway and the mesh parapet stand at their mapped positions. Their sizes and levels were measured by eye from [photographs on Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Vidraru_Dam), so they are close but not exact. The elevation model also cut the bare summit and cliffs too low, so I raised them to match the photographs. The monument is my own simplified model of a sculpture by Constantin Popovici (1938–1995). Adverts are left out, and so is one grey concrete building that I could not place.

### Hillclimbs

Both hillclimbs have their own section under the eight stages in Time trial. Every car can drive them, each with its own records and ghosts. They don't count towards the full rally.

**Coștila** climbs 307 metres over 4.93 km of gravel, from the cable car at Babele (2,169 m) to the relay tower on Coștila (2,476 m). It suits the 1304 Vârf. The road passes the chalet, the mushroom rocks of Babele and the Sphinx, then crosses the treeless Bucegi plateau with the tower growing on the skyline. The Caraiman cross stands on the edge in the east. It is a clear, windy summer afternoon. In changing weather a cloud settles on the summit. In real life the road is closed to private cars.

**Drumul Poienii** climbs 243 metres over 5.00 km of the DN1E, the course of the real championship hillclimb out of Brașov. It suits the 1100 S Coastă. The road leaves town past Turnul Alb, turns through the hairpin above Turnul Negru, runs along the Belvedere above the old town and ends in the forest. From the lay-bys you see the Black Church, the council tower and Tâmpa with the city's name. It is a dry, sunny day in October. Loose leaves blow across the road and rise behind the car. They don't change the grip.

The roads, buildings, town walls and ground cover come from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, and the mountains from the GLO-30 elevation model below. The driven line stays within 3 m of the map. The tightest corners are opened slightly so that the cars can get round. The landmarks stand at their mapped positions. Published sizes are used where they exist. The rest was measured by eye from photographs of [the relay](https://commons.wikimedia.org/wiki/Category:Coștila_Peak), [the Sphinx](https://en.wikipedia.org/wiki/Sphinx_(Romania)), [Babele](https://commons.wikimedia.org/wiki/Category:Babele), [Turnul Negru](https://commons.wikimedia.org/wiki/Category:Black_Tower,_Brașov), [Turnul Alb](https://commons.wikimedia.org/wiki/Category:White_Tower,_Brașov) and [the old town](https://commons.wikimedia.org/wiki/File:Panorama_of_Brașov_old_town_with_the_Black_Church_and_Mount_Tâmpa_(2025).jpg), so they are close but not exact.

Some things are my own:

- On Coștila, the rescue hut and the cable car pylon at the cliff edge, for which I found no photographs, one retaining wall and the level of the relay yard.
- On Drumul Poienii, the look of the lay-by walls and wayside crosses, the lamp posts, and a taller rock under Turnul Negru, so that the tower shows from the hairpin.
- Houses that the elevation or the eased road would have put on the tarmac were moved outwards by a few metres. Hotel names, adverts and logos are left out.

The start and finish on the DN1E follow the [championship regulations](https://fras.ro/ro/wp-content/uploads/Regulament_particular-AMC-IX.pdf). [Dacia 1300s have raced there](https://observatornews.ro/eveniment/de-la-ferrari-la-dacii-1300-raliul-de-la-poiana-brasov-aduna-100-de-piloti-si-o-legenda-mondiala-670237.html), and a modern [Alpine took 2:18](https://adevarul.ro/sport/jerome-france-impresionant-la-debutul-cu-alpine-2477667.html).

The eight-stage rally has its own record. Earlier five-stage, six-stage and seven-stage times stay in browser storage, and unchanged individual stages keep their existing records.

Contains modified Copernicus Sentinel data 2024. The GLO-30 elevation model was produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA&#59; all rights reserved. See the [terrain credits](public/topography/credits.txt) for scene IDs and processing details.

The title uses the live Dacia on a short, fully modelled forest liaison road. The route selection and stage loading photographs show each playable paint on all eight stages and both hillclimbs. Woven start and finish banners, Romanian flags, timing boards and straw barriers mark the control areas. Each road carries on beyond the timing line. Poly Haven supplied CC0 scans, environment maps and a distant Alpine skyline. Individual sources are listed in [ground credits](public/ground/credits.txt), [road credits](public/road/credits.txt) and [environment credits](public/env/credits.txt). The portable file embeds these credits and the Three.js and font licenses.
