# 1300Rally asset reuse

© 2026 raduparvete and 1300Rally contributors. The project's **original game assets** are licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) ([legal terms](https://creativecommons.org/licenses/by/4.0/legalcode.en)). You can copy, adapt and redistribute them, including commercially. Give credit, link the license, indicate changes and keep applicable notices.

This covers original artwork, liveries, original vehicle and stage designs, rendered previews, and the original elements of the edited game sounds, to the extent the contributors hold rights in them. It includes original art and model data expressed in source files. The software that generates and displays this material uses the [MIT license](LICENSE).

For example, a modified livery could carry this credit.

> Livery adapted from [1300Rally by raduparvete and contributors](https://github.com/raduparvete/1300Rally), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Colours and numbers changed.

## Dacia Hipster Concept

The [Hipster](src/cars/hipster/) is an original Three.js model. Its proportions and details follow [Dacia’s 2025 press photographs and dimensions](https://media.dacia.com/dacia-hipster-concept-an-alternative-vision-of-electric-mobility-ultra-affordable-ultra-essential-a-la-dacia/?lang=eng) (3.00 m long, 1.55 m wide, 1.53 m high). The photos and third-party marketplace meshes are not bundled. The 45 kW drive, 805 kg unladen mass, suspension, motor compartment and regeneration are gameplay estimates.

The game synthesizes electric motor and reduction gear noise from simulated shaft speed and load. The gravel, coarse tread and floor sounds use the existing rally recordings with additional gain for the Hipster. The ten route images were rendered with the in-game car using the album tool.

## Third-party material

Other creators' work retains its own terms. Keep the relevant credits when reusing a composite model, render, map or sound. The following files identify sources, changes and notices.

| Material | Sources and terms |
|---|---|
| ARO IMS M461 | [Gaz69 by Alexander Kamenev](https://sketchfab.com/3d-models/gaz69-4fa39a9306a44f76b58dfbda8da5f630), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Complete four-door GAZ donor adapted for the M461 with animated panels, wheels, military equipment and new paint. [Source and changes](public/car/credits.txt). |
| Vehicle sections | [Renault 12 by boitaloran](https://sketchfab.com/3d-models/renault-12-f8c26a68a3dd45b492d6d9a33cda6fcd) under CC BY 4.0, rescaled and reshaped for the early Dacia. [Car and Objaverse attribution](public/car/credits.txt). |
| Dacia 1300, Break, 1410 Sport, 1100 S and 1304 proportions | Checked against [Dimensions Renault 12 / Dacia 1300 by Simiprof](https://commons.wikimedia.org/wiki/File:Renault_12_dimensions.jpg) (CC0) and measured from [Dacia 1300 HighPoly Model by solid3DDD](https://sketchfab.com/3d-models/dacia-1300-highpoly-model-b9c72e6667024d4a97e56d90f3298741) and [Renault 8 GORDINI by Configcars / maxipub](https://sketchfab.com/3d-models/renault-8-gordini-c3f7a7aae0d64f4facb0464c6fbea279), both under CC BY 4.0, and [Dacia 1410 Sport by Valentin N](https://sketchfab.com/3d-models/dacia-1410-sport-94f868bfea2d4c039d77b63fc66cc7fe) under CC BY-SA 4.0. No part of these models is included. [Details](public/car/credits.txt). |
| Logan proportions | Measured from [Renault Logan 2004 by Denis Petrushin](https://sketchfab.com/3d-models/renault-logan-2004-e4f9463f6e004b90bb977d12f6375b9c) and [logan scan by Amir_hmi](https://sketchfab.com/3d-models/logan-scan-1309bf12d1264d5d890633f52e4361af), both under CC BY 4.0. No part of either model is included. [Details](public/car/credits.txt). |
| 1410 Maxi, 1300 Break Lup, 1304 Vârf and 1100 S Coastă | Original parts and liveries on the bodies above. Fictional cars. [Details](public/car/credits.txt). |
| 1300 Miliția and 1310 CN4 | Original parts, lettering and uniforms on the body of the Dacia 1300 above. The photographs that served as references are not included. [Details](public/car/credits.txt). |
| Scans, lights and scenery | Poly Haven CC0 sources in the [ground](public/ground/credits.txt), [road](public/road/credits.txt) and [environment](public/env/credits.txt) credits. |
| Delta Beer Break | [Brewery reference](https://www.delta-beer.com/) and [vehicle credits](public/car/credits.txt). The otter decal was generated with OpenAI ImageGen for this custom livery. |
| Spectator head profiles | [Grab3D sources and changes](public/people/credits.txt), CC0. |
| Elevation, distant ridges and ground cover | Copernicus GLO-30 and modified Sentinel data. Retain the [terrain notices](public/topography/credits.txt) and follow the [DEM license](https://registry.opendata.aws/copernicus-dem/). |
| Streets, buildings and ground cover of Sighișoara | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived files `public/topography/sighisoara-town.json`, `public/topography/sighisoara-land.bin` and `src/route/sighisoara.js` stay under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). See the [terrain notices](public/topography/credits.txt). |
| Road, dam, tunnels, lake shore and ground cover of Vidraru | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived files `public/topography/vidraru.bin` (its rivers, lake and road line), `public/topography/vidraru-water.json`, `public/topography/vidraru-land.bin`, `src/route/vidraru.js` and `tools/vidraru/road.json` stay under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). See the [terrain notices](public/topography/credits.txt). |
| Roads, buildings, town walls and ground cover of Coștila and Drumul Poienii | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived files `public/topography/costila.bin` and `poiana.bin` (their road lines), `costila-land.bin`, `poiana-land.bin`, `poiana-town.json`, `src/route/costila.js`, `src/route/poiana.js`, `tools/hillclimbs/costila-road.json` and `tools/hillclimbs/poiana-road.json` stay under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). See the [terrain notices](public/topography/credits.txt). |
| Landmarks of Coștila and Brașov | Original models, built from photographs linked in the [terrain notices](public/topography/credits.txt). |
| Monument above the Vidraru dam | Original model, built from [photographs](https://commons.wikimedia.org/wiki/Category:Monumentul_Energia) of the sculpture by Constantin Popovici (1938–1995). The rights in the sculpture itself are outside this grant. |
| Effects | [ElevenLabs Sound Effects v3 and OpenAI Sound, edited for 1300Rally](public/audio/credits.txt). |

Vehicle names, manufacturer badges and other third-party marks belong to their respective owners. These licenses grant no trademark rights or endorsement. Reference photographs linked in the documentation are outside this grant.

## Software and fonts

Three.js uses MIT. Barlow, Barlow Condensed and Archivo Black use the SIL Open Font License. Surface textures are unpacked by the [Basis Universal](https://github.com/BinomialLLC/basis_universal) transcoder that ships with Three.js, under the [Apache License 2.0](licenses/Apache-2.0.txt). Clip export uses [Mediabunny 1.66.8](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz) under MPL 2.0. The web and portable builds include the corresponding license texts.
