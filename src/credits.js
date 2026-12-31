import {language} from './language.js'

// The credits are running text, so each language has its own.
const places={
  renault12:'https://sketchfab.com/3d-models/renault-12-f8c26a68a3dd45b492d6d9a33cda6fcd',
  ccby:'https://creativecommons.org/licenses/by/4.0/',
  drawing:'https://commons.wikimedia.org/wiki/File:Renault_12_dimensions.jpg',
  dacia1300:'https://sketchfab.com/3d-models/dacia-1300-highpoly-model-b9c72e6667024d4a97e56d90f3298741',
  gordini:'https://sketchfab.com/3d-models/renault-8-gordini-c3f7a7aae0d64f4facb0464c6fbea279',
  sport:'https://sketchfab.com/3d-models/dacia-1410-sport-94f868bfea2d4c039d77b63fc66cc7fe',
  logan2004:'https://sketchfab.com/3d-models/renault-logan-2004-e4f9463f6e004b90bb977d12f6375b9c',
  loganScan:'https://sketchfab.com/3d-models/logan-scan-1309bf12d1264d5d890633f52e4361af',
  head:'https://grab3d.com/models/anatomy/human-head/',
  woman:'https://grab3d.com/models/characters/woman-base-character/',
  source:'https://github.com/raduparvete/1300Rally',
  assets:'https://github.com/raduparvete/1300Rally/blob/main/ASSETS.md',
  mediabunny:'https://github.com/Vanilagy/mediabunny/releases/tag/v1.66.8',
  osm:'https://www.openstreetmap.org/copyright',
  odbl:'https://opendatacommons.org/licenses/odbl/1-0/'
}
const link=(place,text)=>`<a href="${places[place]}" target="_blank" rel="noopener noreferrer">${text}</a>`
// The licence asks for these two notices word for word.
const terrain=title=>`<article class="surveyCredit"><h3>${title}</h3>
        <p>Contains modified Copernicus Sentinel data 2024.</p>
        <p>GLO-30 elevation data produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA&#59; all rights reserved.</p>
      </article>`
const english=`<article><h3>Car &amp; stages</h3>
        <p>Seventeen cars on ten roads in Romania. The ARO IMS M461 adapts the <a href="https://sketchfab.com/3d-models/gaz69-4fa39a9306a44f76b58dfbda8da5f630">Gaz69 by Alexander Kamenev</a> (CC BY 4.0). The Hipster Concept uses original geometry and simulated electric drive. The 1300 draws on period photos, the 1973 <i>Motor</i> road test and FIA form 630. R100 and the Renault 807-20 Gordini conversion are fictional entries. A preserved 1976 Break inspired the wagon. The 1410 Sport is a late long-door coupé. The 1100 S uses the 1971 rear-engined competition tune. The 1300 of the Miliție follows an archive photo and preserved cars, the 1310 CN4 photos of cars from its last years.</p>
        <p>In the 1304 Papuc, the driver engages the front axle on loose or wet ground at low speed. Rear drive resumes at 40 km/h, on snow at 70 km/h, or when you pull the handbrake. The 1304 workshop manual supplied the axle weights and ratios. The fictional 1304 R pairs a 131 HP K4M RS with full-time four-wheel drive. Its hydraulic handbrake releases the rear drive. Chassis tuning and power curves are estimates.</p>
        <p>Body and headlamp profiles adapted from ${link('renault12','Renault 12')} by boitaloran, ${link('ccby','CC BY 4.0')}. We rescaled the sections and reshaped them for the Dacia.</p>
        <p>The older Dacias were checked against a ${link('drawing','dimensioned drawing')} by Simiprof (CC0) and measured from ${link('dacia1300','Dacia 1300')} by solid3DDD and ${link('gordini','Renault 8 Gordini')} by maxipub (CC BY 4.0) and ${link('sport','Dacia 1410 Sport')} by Valentin N (CC BY-SA 4.0). No part of these models is in the game.</p>
        <p>The 2005 Logan was measured from the workshop manual, photographs and two models under CC BY 4.0, ${link('logan2004','Renault Logan 2004')} by Denis Petrushin and ${link('loganScan','logan scan')} by Amir_hmi. The rally Logan follows the rules of the Dacia one-make cup. Its paint schemes, crews and event are fictional.</p>
        <p>The 1410 Maxi, 1300 Break Lup, 1304 Vârf and 1100 S Coastă never existed. Their engines start from published figures for the Renault 5 Turbo, Clio RS, Mégane RS and Alpine A110 1800. Everything else about them is our own idea.</p>
        <p>Spectator heads use reworked profiles and textures from Grab3D’s ${link('head','Human Head')} and ${link('woman','Woman Base Mesh')} (CC0).</p>
        <p>Poly Haven provided the CC0 environment maps, texture scans and rock models.</p>
      </article>
      <article><h3>Sound</h3>
        <p>Effects created with ElevenLabs Sound Effects v3 and OpenAI Sound, then edited for 1300Rally. The engine notes follow the crankshaft through recorded rev sweeps, as interpretations of the period cars.</p>
        <p>Engine speed, wheel contact and the weather control the mix.</p>
        <p>The Romanian co-driver was recorded with ElevenLabs Eleven v4 in the voice of Oliver S. and passed through a radio.</p>
      </article>
      <article><h3>Technology</h3>
        <p>Three.js · WebGL 2 · Web Audio</p>
        <p>${link('source','Source code')} (MIT) · ${link('assets','Original assets and credits')} (CC BY 4.0)</p>
        <p>Replay clips use WebCodecs and ${link('mediabunny','Mediabunny')} (MPL 2.0).</p>
        <p>Barlow and Barlow Condensed by the Barlow Project Authors. Archivo Black by the Archivo Black Project Authors.</p>
      </article>
      <article class="surveyCredit"><h3>Sighișoara</h3>
        <p>The stage follows real streets. Its route, buildings, walls and woods come from ${link('osm','© OpenStreetMap contributors')}, available under the ${link('odbl','Open Database License')}. Façades, roofs and landmarks were modelled from photographs.</p>
      </article>
      <article class="surveyCredit"><h3>Vidraru</h3>
        <p>The road over the dam, its tunnels and bridges, the shore of the lake and the ground cover come from ${link('osm','© OpenStreetMap contributors')}, available under the ${link('odbl','Open Database License')}. The dam follows its published height and crest length, and photographs. The steel monument above it is modelled after the sculpture by Constantin Popovici.</p>
      </article>
      <article class="surveyCredit"><h3>Coștila &amp; Drumul Poienii</h3>
        <p>Both hillclimbs follow real roads. Their routes, the buildings and walls of Brașov and the ground cover come from ${link('osm','© OpenStreetMap contributors')}, available under the ${link('odbl','Open Database License')}. The Sphinx, Babele, the relay tower, the towers above Brașov and the old town were modelled from photographs.</p>
      </article>
      ${terrain('Terrain')}`
const romanian=`<article><h3>Mașini și probe</h3>
        <p>Șaptesprezece mașini pe zece drumuri din România. ARO IMS M461 este adaptat după <a href="https://sketchfab.com/3d-models/gaz69-4fa39a9306a44f76b58dfbda8da5f630">Gaz69 de Alexander Kamenev</a> (CC BY 4.0). Hipster Concept are un model 3D original și propulsie electrică simulată. Modelul 1300 pornește de la fotografii de epocă, testul rutier din revista <i>Motor</i> din 1973 și fișa FIA 630. R100 și conversia Renault 807-20 Gordini sunt înscrieri fictive. Un Break din 1976, păstrat până azi, a inspirat modelul break. 1410 Sport este un coupé târziu, cu uși lungi. 1100 S folosește reglajul de concurs din 1971, cu motorul în spate. Dacia 1300 de Miliție pornește de la o fotografie de arhivă și de la mașini păstrate, iar 1310 CN4 de la fotografii cu mașini din ultimii ani de producție.</p>
        <p>La 1304 Papuc, pilotul cuplează puntea față la viteză mică, pe teren afânat sau ud. Tracțiunea revine pe spate la 40 km/h, pe zăpadă la 70 km/h sau când tragi frâna de mână. Manualul de atelier al lui 1304 a dat greutățile pe punți și rapoartele. Modelul fictiv 1304 R îmbină un K4M RS de 133 CP cu tracțiune integrală permanentă. Frâna de mână hidraulică decuplează puntea spate. Reglajele șasiului și curbele de putere sunt estimări.</p>
        <p>Profilurile caroseriei și ale farurilor sunt adaptate după ${link('renault12','Renault 12')} de boitaloran, ${link('ccby','CC BY 4.0')}. Am rescalat secțiunile și le-am remodelat pentru Dacia.</p>
        <p>Daciile mai vechi au fost verificate după un ${link('drawing','desen cotat')} de Simiprof (CC0) și măsurate după ${link('dacia1300','Dacia 1300')} de solid3DDD și ${link('gordini','Renault 8 Gordini')} de maxipub (CC BY 4.0) și ${link('sport','Dacia 1410 Sport')} de Valentin N (CC BY-SA 4.0). Nicio piesă din aceste modele nu se află în joc.</p>
        <p>Loganul din 2005 a fost măsurat după manualul de atelier, fotografii și două modele sub CC BY 4.0, ${link('logan2004','Renault Logan 2004')} de Denis Petrushin și ${link('loganScan','logan scan')} de Amir_hmi. Loganul de raliu respectă regulamentul cupei monomarcă Dacia. Vopsirile, echipajele și evenimentul sunt fictive.</p>
        <p>1410 Maxi, 1300 Break Lup, 1304 Vârf și 1100 S Coastă nu au existat niciodată. Motoarele lor pornesc de la datele publicate pentru Renault 5 Turbo, Clio RS, Mégane RS și Alpine A110 1800. Restul este ideea noastră.</p>
        <p>Capetele spectatorilor folosesc profiluri și texturi prelucrate din ${link('head','Human Head')} și ${link('woman','Woman Base Mesh')} de la Grab3D (CC0).</p>
        <p>Hărțile de mediu, texturile scanate și modelele de stânci CC0 provin de la Poly Haven.</p>
      </article>
      <article><h3>Sunet</h3>
        <p>Efecte create cu ElevenLabs Sound Effects v3 și OpenAI Sound, apoi editate pentru 1300Rally. Notele motorului urmează arborele cotit prin treceri de turație înregistrate, ca interpretări ale mașinilor de epocă.</p>
        <p>Turația motorului, contactul roților și vremea conduc mixajul.</p>
        <p>Copilotul român a fost înregistrat cu ElevenLabs Eleven v4, cu vocea lui Oliver S., și trecut printr-un radio.</p>
      </article>
      <article><h3>Tehnologie</h3>
        <p>Three.js · WebGL 2 · Web Audio</p>
        <p>${link('source','Cod sursă')} (MIT) · ${link('assets','Resurse originale și credite')} (CC BY 4.0)</p>
        <p>Clipurile din reluare folosesc WebCodecs și ${link('mediabunny','Mediabunny')} (MPL 2.0).</p>
        <p>Barlow și Barlow Condensed de Barlow Project Authors. Archivo Black de Archivo Black Project Authors.</p>
      </article>
      <article class="surveyCredit"><h3>Sighișoara</h3>
        <p>Proba urmează străzi reale. Traseul, clădirile, zidurile și pădurile provin de la ${link('osm','© contribuitorii OpenStreetMap')}, disponibile sub ${link('odbl','Open Database License')}. Fațadele, acoperișurile și reperele au fost modelate după fotografii.</p>
      </article>
      <article class="surveyCredit"><h3>Vidraru</h3>
        <p>Drumul de pe baraj, tunelurile și podurile, malul lacului și vegetația provin de la ${link('osm','© contribuitorii OpenStreetMap')}, disponibile sub ${link('odbl','Open Database License')}. Barajul respectă înălțimea și lungimea publicate ale coronamentului, precum și fotografiile. Monumentul de oțel de deasupra lui este modelat după sculptura lui Constantin Popovici.</p>
      </article>
      <article class="surveyCredit"><h3>Coștila și Drumul Poienii</h3>
        <p>Ambele probe în coastă urmează drumuri reale. Traseele, clădirile și zidurile Brașovului și vegetația provin de la ${link('osm','© contribuitorii OpenStreetMap')}, disponibile sub ${link('odbl','Open Database License')}. Sfinxul, Babele, releul, turnurile de deasupra Brașovului și orașul vechi au fost modelate după fotografii.</p>
      </article>
      ${terrain('Teren')}`
export const credits=()=>language()==='ro'?romanian:english
