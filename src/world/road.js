import {whole} from '../steps.js'
import * as T from 'three';
import {roadGrid,cavity} from '../roadGrid.js';
import {roadHeight,damageSites,springRunoff} from '../surface.js';
import {vehicleShadows} from './vehicleShadows.js';
import { projectors } from './lamps.js';
import {shadeCanopy} from './canopy.js';
import {shadeDistance} from './distantShadows.js'
import {bakeRoadShade} from './horizon.js'
import {shadeWindow} from './shadow.js'
import {TyrePaths,traces} from './tyrePaths.js';
import {RoadPrints,cuttings,printShader} from './roadPrints.js'
import {CircuitMarks,circuitTraces} from '../battle/marks.js';
import {waterSurvey,pondGLSL} from '../hydrology.js';
import {WetMirror} from './wetMirror.js';
import {scanMap,scanStack} from '../surfaceFiles.js';
import {grainMap} from './grainMap.js';
import {snowRoad} from './winter/snowRoad.js';
import {paving} from './winter/snowSurvey.js';
import { canvas, color, geometry, noise, random, smooth, point } from './core.js';

// Diffuse scans are sRGB, normal fields and the packed weather mask are linear.
const sets = {
  asphalt: [
    '/road/asphalt_02_diff.ktx2', '/road/asphalt_02_nor_gl.ktx2',
    '/road/road_damaged_2_diff.ktx2', '/road/road_damaged_2_nor_gl.ktx2',
    '/road/worn_asphalt_diff.ktx2', '/road/worn_asphalt_nor_gl.ktx2',
  ],
  gravel: [
    '/road/brown_mud_rocks_01_diff.ktx2', '/road/brown_mud_rocks_01_nor_gl.ktx2',
    '/road/rocky_trail_diff.ktx2', '/road/rocky_trail_nor_gl.ktx2',
    '/road/leaf_scattered_gravel_diff.ktx2', '/road/leaf_scattered_gravel_nor_gl.ktx2',
    '/road/mud_forest_diff.ktx2', '/road/mud_forest_nor_gl.ktx2',
  ],
  // No leaves lie on a road above the trees.
  scree: [
    '/road/brown_mud_rocks_01_diff.ktx2', '/road/brown_mud_rocks_01_nor_gl.ktx2',
    '/road/rocky_trail_diff.ktx2', '/road/rocky_trail_nor_gl.ktx2',
    '/road/rocky_trail_diff.ktx2', '/road/rocky_trail_nor_gl.ktx2',
    '/ground/grass_path_3_diff.ktx2', '/road/brown_mud_rocks_01_nor_gl.ktx2',
  ],
};

const declarations = /* glsl */ `
uniform sampler2D repairs, debris, weather;
uniform highp sampler2DArray looseNormals;
uniform float halfWidth,weatherWetness;
#ifdef MOVING_FRONT
  uniform vec2 drain;
#endif
uniform vec3 spotWeights;
#ifdef BORES
  uniform vec4 bores;
#else
  uniform vec2 gallerySpan;
#endif
varying vec3 vBed;
varying vec3 vDamage;
// A closed lap must traverse an integer number of repeats along the
// road. Keep metres across the road and all physical UVs unchanged.
float alongRoad(float cycles){
  #ifdef CIRCUIT_LENGTH
    return floor(cycles*CIRCUIT_LENGTH+.5)/CIRCUIT_LENGTH;
  #else
    return cycles;
  #endif
}
#ifdef GRAVEL
  uniform vec2 bridgeSpan;
  uniform sampler2D silt;
#endif
#ifdef RAIN
  uniform sampler2D roadReflection;
  uniform float reflectionStrength;
  uniform mat4 roadMatrix;
  varying vec2 roadGrade;
  // The travelling rim, trough and secondary wave of a raindrop. Each cell
  // gets a fresh impact point on every cycle. Derivatives set a minimum
  // visible crest width at grazing angles without drawing hard white rings.
  vec4 raindrop(vec2 metres,vec2 footprint,float rate,float offset){
    vec2 grid=metres*vec2(rate,512.*alongRoad(rate/512.))+offset;
    vec2 sector=floor(grid);
    vec4 seed=textureLod(weather,(sector+vec2(.5,143.5))/512.,0.);
    float time=rainClock*(.82+seed.y*.63)+seed.a;
    float t=fract(time);
    vec2 jump=vec2(23.,71.)*mod(floor(time),512.);
    vec2 d=textureLod(weather,(sector+jump+.5)/512.,0.).ag-.5;
    vec2 radial=(fract(grid)-.5-d*.25)/rate;
    float r=length(radial);
    vec2 dir=radial/max(r,.0001);
    float width=dot(footprint,abs(dir));
    float age=t*(1.18+seed.b*.69);
    float energy=(1.-smoothstep(.1,.98,age))*(.5+.87*seed.a);
    float distanceToWave=(.335/rate)*pow(age,.79)-r;
    float px=.006+.48*width;
    float front=1.-smoothstep(0.,1.4*px,abs(distanceToWave));
    float trough=1.-smoothstep(0.,1.85*px,abs(distanceToWave-.016));
    float train=1.-smoothstep(0.,1.55*px,abs(distanceToWave-.033));
    float splash=(1.-smoothstep(0.,.062,t))*(1.-smoothstep(.002,.019,r));
    float strength=energy/(1.+19.*width);
    float bulge=front-.64*trough+.37*train;
    return vec4(dir*bulge,strength*(front+.41*train),strength*trough)*vec4(strength,strength,1.,1.)
      +vec4(0.,0.,splash,0.);
  }
#endif
// Antialiased stripe in metres, with its integrated coverage in the distance.
float stripe(float d, float halfSize) {
  float px=max(0.002, fwidth(d)*0.63);
  return 1.0-smoothstep(halfSize-px, halfSize+px, abs(d));
}
`;

const pavement = /* glsl */ `
  // Both UV axes measure metres. The shoulder shares its edge with the road.
  vec2 ground=vMapUv;
  #ifdef BORES
    vec2 gallerySpan=ground.y<BORES?bores.xy:bores.zw;
  #endif
  float fromEntrance=min(ground.y-gallerySpan.x,gallerySpan.y-ground.y);
  float covered=smoothstep(-1.6,4.6,fromEntrance);
  #if defined(RAIN) && !defined(UNMARKED)
    vec2 survey=roadSurvey(ground,halfWidth);
  #endif
  #ifdef RIDGE_FILM
    float roadWetness=weatherWetness*survey.g;
    #ifdef MOVING_FRONT
      roadWetness=mix(roadWetness,weatherWetness,drain.y);
    #endif
  #elif defined(TUNNEL)
    float roadWetness=weatherWetness*(1.-covered*.943);
  #else
    float roadWetness=weatherWetness*(1.-covered*(.81-.52*smoothstep(1.8,5.2,-ground.x)));
  #endif
  #ifdef MOVING_FRONT
    float bend=ground.y*alongRoad(.0385/6.2831853)*6.2831853;
    float lineOffset=abs(ground.x-1.09*sin(bend)-.39*sin(3.*bend));
    float lineDry=1.-smoothstep(.11,.54,abs(lineOffset-.72));
    roadWetness*=1.-drain.x*(.28+.72*lineDry);
    #ifdef RIDGE_FILM
      float fall=ground.y-${springRunoff[0]}.0-(ground.x-${springRunoff[1]})*(${springRunoff[4]});
      roadWetness=max(roadWetness,.83*survey.g*(1.-smoothstep(2.,5.6,abs(fall))));
    #endif
  #endif
  vec4 broad=texture2D(weather,ground*vec2(.048,alongRoad(.026))+vec2(ground.y*alongRoad(.0057),0.)+.43);
  vec4 fine=texture2D(weather,ground*vec2(.28,alongRoad(.225))+.18);
  float lateral=abs(ground.x);
  float shoulder=smoothstep(halfWidth-.18,halfWidth+.05,
    lateral+.23*(fine.g-.5)+.095*(fine.b-.5)+.12*(broad.b-.5));
  float drift=(broad.g-.5)*.24;
  vec2 primaryUV, otherUV;
  float rut, patchMix, debrisMix;
  float paint=0.0;
  #ifdef GRAVEL
    vec2 weave=.009*(fine.gb-.5)+.036*(broad.bg-.5);
    primaryUV=ground*vec2(.371,alongRoad(.371))+weave;
    otherUV=mat2(.368,.212,-alongRoad(.212),alongRoad(.368))*ground+.59*weave;
    float trackDist=abs(vBed.z+.061*(fine.g-.5)+.12*(broad.b-.5));
    float trackLine=1.-smoothstep(.064,.208+fine.b*.071,trackDist);
    float eroded=smoothstep(.086,.192,trackDist)*(1.-smoothstep(.231,.413,trackDist));
    rut=clamp(.74*vBed.x+trackLine*.37+.17*(fine.g-.5),0.,1.);
    float embed=smoothstep(.23,.68,.67*broad.r+.33*fine.r);
    patchMix=clamp(.22+.53*embed+.43*trackLine-.24*eroded,.08,.91);
    float loose=smoothstep(halfWidth-1.42,halfWidth+.25,lateral+.47*(fine.g-.5)+.6*drift);
    debrisMix=clamp(loose*.72+.21*smoothstep(.39,.73,fine.r)+.08-rut*.26+.15*eroded,0.,1.);
    vec2 mudUV=ground*vec2(.386,alongRoad(.341))+weave*.57;
    vec3 mudTint=texture2D(silt,mudUV).rgb;
    float siltLayer=clamp(.21+.31*(1.-embed)+.35*trackLine+.46*loose
      -.22*eroded+.31*(fine.r-.5),0.,.94);
    float metalDistance=min(abs(ground.y-bridgeSpan.x),abs(ground.y-bridgeSpan.y));
    float joint=stripe(metalDistance,.071);
  #else
    rut=vBed.x;
    primaryUV=ground*vec2(.324,alongRoad(.324))+vec2(.013*broad.b,.018*broad.g);
    otherUV=ground*vec2(.168,alongRoad(.168))+vec2(.025*fine.r,.017*broad.b);
    // Mottled old bitumen where repeated work has covered longitudinal seams.
    float slab=texture2D(weather,ground*vec2(.058,alongRoad(.034))+.75).g;
    patchMix=.14+.46*smoothstep(.3,.72,broad.r)+.29*smoothstep(.52,.56,slab+.13*(fine.r-.5));
    debrisMix=clamp(shoulder*.82+smoothstep(halfWidth-.63,halfWidth,lateral)*.2
      +.10+smoothstep(.48,.74,fine.r)*.18,0.,1.);
  #endif
  vec2 shoulderUV=ground*vec2(.442,alongRoad(.442))+vec2(.025*broad.g,.022*broad.b);
  vec3 aggregate=texture2D(map,primaryUV).rgb;
  vec3 filler=texture2D(repairs,otherUV).rgb;
  vec3 chips=texture2D(debris,shoulderUV).rgb;
  float grain=dot(aggregate,vec3(.27,.59,.14));
  float wet=0.0, water=0.0;
  float textureLevel=.21*(fine.r-.5)+.073*(fine.b-.5)+.036*(fine.g-.5);
  float storage=vBed.y+textureLevel+.42*(roadWetness-1.);
  float sheet=0.;
  #if defined(RAIN) && !defined(UNMARKED)
    // Fine detail can break a thin rim. The centre of a deep pool stays
    // continuous, including across road triangles and survey strips.
    float fill=survey.r+.42*(roadWetness-1.);
    float rim=clamp(.19*textureLevel-.042*(grain-.10),-.014,.014);
    sheet=smoothstep(.577,.629,fill+rim)*(1.-.89*smoothstep(-.15,.42,lateral-halfWidth))*roadWetness;
  #endif
  vec3 substrate;
  #ifdef GRAVEL
    float chipsLuma=dot(chips,vec3(.29,.57,.14));
    aggregate=mix(aggregate,vec3(grain),.34)*vec3(1.19,1.21,1.13);
    filler=mix(filler,vec3(dot(filler,vec3(.33))),.39)*vec3(.362,.401,.432);
    substrate=mix(aggregate,filler,patchMix);
    substrate=mix(substrate,mix(chips,vec3(chipsLuma),.28)*1.46,debrisMix);
    float clay=dot(mudTint,vec3(.29,.57,.14));
    vec3 soil=mix(mudTint,vec3(clay),.57)*vec3(2.38,2.52,2.85);
    substrate=mix(substrate,soil,siltLayer);
    // Eroded streaks along both tyre paths with pale loose aggregate at the
    // edges of the rut. Feather them as their projected width falls below a pixel.
    float groove=texture2D(weather,vec2(vBed.z*.98,ground.y*alongRoad(.036))).a;
    float streak=(.64+.47*fine.b+.43*groove);
    substrate*=1.-(trackLine*.14+rut*.15)*streak+eroded*(.21+.46*grain);
    wet=(.43+.56*smoothstep(.18,.61,storage))*(1.-.52*shoulder)*roadWetness;
    water=sheet;
    substrate*=1.08-.41*wet-.3*water;
    substrate*=.57+.45*broad.r+.49*fine.b;
    #ifdef LOESS
      float powder=clamp(.71+.31*broad.r+.31*(fine.g-.45)-.61*debrisMix-.29*trackLine,0.,1.);
      float dryStone=dot(substrate,vec3(.32,.54,.14));
      vec3 chalk=vec3(1.18,.927,.638)*(.127+dryStone*1.264);
      substrate=mix(substrate, chalk, .33+.63*powder);
    #endif
    #ifdef SCREE
      // Crushed limestone on a mountain track: pale stones, paler where the
      // wheels keep them clean, with earth and a little grass between them.
      float dryRock=dot(substrate,vec3(.32,.54,.14));
      vec3 lime=vec3(1.05,.98,.85)*(.028+dryRock*.80);
      substrate=mix(substrate,lime,.90);
      substrate*=1.+.16*trackLine-.10*eroded;
      float crown=1.-smoothstep(.16,.52,abs(ground.x-.12*(broad.b-.5))+.30*(fine.g-.5));
      float tufts=crown*smoothstep(.50,.72,.6*broad.g+.4*fine.r);
      float margin=smoothstep(halfWidth-.55,halfWidth+.2,lateral+.8*(fine.g-.5));
      substrate=mix(substrate,vec3(.118,.118,.048)*(.55+.9*fine.b),.66*max(tufts*.8,margin*smoothstep(.42,.62,fine.r)));
    #endif
    substrate*=1.-.53*stripe(metalDistance,.173);
    substrate=mix(substrate,vec3(.193,.172,.137)*(.69+.72*fine.r),joint);
    water*=1.-joint;
  #else
    float repairGrain=dot(filler,vec3(.27,.59,.14));
    substrate=mix(vec3(grain)*vec3(.96,.986,1.025),
      vec3(repairGrain)*vec3(1.12,1.15,1.17),patchMix);
    substrate=mix(substrate,chips*vec3(1.65,2.1,2.65),debrisMix);
    substrate=mix(substrate,chips*vec3(2.12,2.24,2.35),shoulder);
    #ifdef RAIN
      float level=storage-.28*(grain-.10);
      wet=(.55+.45*smoothstep(.12,.62,level))*(1.-.71*shoulder)*roadWetness;
      #ifdef UNMARKED
        water=smoothstep(.569,.624,level)*(1.-.89*shoulder)*roadWetness;
      #else
        water=sheet;
      #endif
      substrate*=.85-.44*wet-.12*water;
      #if defined(MOVING_FRONT) && !defined(RIDGE_FILM)
        substrate*=mix(vec3(1.36,1.33,1.27),vec3(1.),smoothstep(.0,.63,roadWetness));
      #endif
      #ifdef RIDGE_FILM
        // The narrow outlet at the kerb broadens as the water fans
        // out across the camber and into the nearest wheel track.
        float bank=ground.x+halfWidth;
        float channel=ground.y-${springRunoff[0]}.0-(ground.x-${springRunoff[1]})*(${springRunoff[4]});
        channel+=.22*(fine.g-.5)+.28*(broad.b-.5);
        float flow=1.-smoothstep(.19,.42,abs(channel)/(.87+1.6*max(bank,0.)));
        flow*=smoothstep(-.25,-.038,bank)*(1.-smoothstep(.6,2.4,bank));
        float stream=roadWetness*flow;
        wet=max(wet,stream);
        water=max(water,stream*(.64+.26*fine.b));
        substrate*=1.-stream*.43;
        substrate*=mix(vec3(1.36,1.33,1.28),vec3(1.),smoothstep(.0,.63,roadWetness));
      #endif
    #else
      substrate*=vec3(1.16,1.13,1.08);
    #endif
    substrate*=1.-rut*(.085+.17*broad.g);
    float decay=.70+.27*smoothstep(.036,.16,grain)-.24*smoothstep(.68,.86,fine.b);
    float wear=(fine.b-.5)*.018+(fine.a-.5)*.015;
    #if defined(UNMARKED) || defined(TUNNEL) && !defined(BORES)
      paint=0.;
    #elif defined(CENTRE_LINE)
      float phase=abs(mod(ground.y+4.,8.)-4.);
      float stipple=1.-smoothstep(1.65-fwidth(ground.y),1.67+fwidth(ground.y),phase);
      paint=max(stripe(ground.x+wear,.053)*stipple,stripe(lateral-halfWidth+.252+wear,.048));
    #elif defined(SOLID_LINE)
      // A mountain road with no place to overtake. The edge lines are older.
      paint=max(stripe(ground.x+wear,.058),stripe(lateral-halfWidth+.30+wear,.047)*(.30+.52*smoothstep(.30,.66,broad.r)));
    #else
      paint=stripe(lateral-halfWidth+.35+wear,.047)*.74;
    #endif
    paint*=decay*(1.-shoulder)*smoothstep(.018,.056,grain);
    substrate=mix(substrate,vec3(.58,.57,.505)*(.76+grain*1.7-wet*.3),paint);
  #endif
  #ifdef CIRCUIT_LENGTH
    // The paint is part of the road, so it follows the actual ruts,
    // receives tyre marks, and never fights the underlying geometry.
    float lineDistance=min(ground.y,CIRCUIT_LENGTH-ground.y);
    float area=stripe(lineDistance,.49)*(1.-shoulder);
    float cells=sin(ground.x*6.4114)*sin((ground.y-CIRCUIT_LENGTH*step(.5*CIRCUIT_LENGTH,ground.y))*6.4114);
    float check=mix(.5,smoothstep(-.075,.075,cells),1.-smoothstep(.05,.46,fwidth(ground.y)));
    float stripeColor=.026+.69*check;
    float row=ground.y-CIRCUIT_LENGTH+12.;
    float stall=abs(lateral-2.4);
    float leading=mod(row+3.5,7.)-5.73;
    float boxPaint=max(stripe(leading,.084)*stripe(stall,1.31),
      stripe(stall-1.25,.061)*stripe(leading+.67,.71));
    boxPaint*=stripe(row,10.36);
    float gridChalk=clamp(.65+.32*fine.r+.2*broad.r-.12*rut,0.,1.);
    #ifdef GRAVEL
      gridChalk*=.77;
    #else
      // The blocks are cast into the road mesh. Wear the edges through
      // the enamel and filter the red/white alternation into the distance.
      float kerb=smoothstep(.22,.83,vBed.z+wear)*(1.-shoulder);
      float blockWidth=.026+.91*fwidth(ground.y);
      float redBlock=smoothstep(-blockWidth,blockWidth,cos(ground.y*1.5707963));
      redBlock=mix(redBlock,.5,smoothstep(.36,1.52,blockWidth));
      vec3 enamel=mix(vec3(.54,.51,.432),vec3(.39,.034,.016),redBlock);
      float edgeWear=kerb*decay*smoothstep(.014,.064,grain);
      substrate=mix(substrate,enamel*(.70+1.53*grain-.29*wet),edgeWear);
      paint=max(paint,edgeWear);
    #endif
    substrate=mix(substrate,vec3(stripeColor),area*gridChalk);
    substrate=mix(substrate,vec3(.82,.75,.53),boxPaint*gridChalk);
    paint=max(paint,max(area,boxPaint)*gridChalk);
  #endif
  // The scanned repair and chip maps continue into the eroded road bed.
  // Interpolated depth, broken rim and ponding come from the displaced mesh.
  if(vDamage.x+vDamage.y>0.0){
    float rim=vDamage.y;
    float fracture=clamp(vDamage.x+rim*(.37*fine.b+.32*fine.a-.21),0.,1.);
    float bed=smoothstep(.04,.77,fracture);
    float lip=rim*(1.-bed);
    float scuff=smoothstep(.18,.92,lip+.45*(fine.g-.5));
    float shade=1.-.55*rim*smoothstep(.14,.41,vDamage.x);
    #ifdef GRAVEL
      vec3 rubble=mix(chips,filler,.54)*vec3(.75,.63,.54);
    #else
      vec3 rubble=mix(chips,filler,.38)*vec3(.66,.68,.69);
    #endif
    substrate=mix(substrate,mix(chips*1.35,filler,.48),scuff*.66);
    substrate=mix(substrate,rubble,bed)*shade;
    paint*=1.-max(bed,scuff);
    patchMix=mix(patchMix,.53,bed);
    debrisMix=mix(debrisMix,.75,max(bed,scuff));
    #ifdef RAIN
      wet=max(wet,(.85*bed+.12*lip)*roadWetness);
      water=mix(water,vDamage.z*roadWetness,smoothstep(.08,.66,vDamage.x));
      substrate*=1.-.37*water;
    #endif
  }
  substrate*=.74+.28*broad.r+.18*fine.r+.10*fine.b;
  vec3 imprint=vec3(0.);
  #ifndef UNMARKED
    float widthOnGround=clamp(fwidth(ground.x)*.59,.002,.078);
    imprint=readPath(ground,widthOnGround);
    vec4 print=historyAt(ground);
    float grainFade=1.-smoothstep(.078,.34,fwidth(ground.x));
    imprint.x=max(imprint.x,print.r*grainFade);
    float grit=print.g*smoothstep(.03,.29,grain+.24*fine.r+.086*broad.b);
    float damp=max(wet,print.b);
    vec3 depositedClay=mix(vec3(.213,.147,.089),vec3(.058,.034,.018),damp);
    depositedClay*=.41+fine.b+.77*broad.r+print.a*.31;
    substrate=mix(substrate,depositedClay,min(.94,grit*(1.33+.36*print.a)));
    debrisMix=max(debrisMix,grit*.89);
    float variation=.69+.33*fine.b+.31*broad.r;
    float compressed=imprint.x*variation;
    substrate*=1.-min(.66,compressed*.57);
    #ifdef GRAVEL
      substrate*=mix(vec3(1.),vec3(.92,.84,.77),compressed);
    #endif
    substrate*=1.+imprint.y*.19;
    wet=clamp(wet*(1.-imprint.y*.46)+imprint.z*.33,0.,1.);
    water=clamp(water*(1.-imprint.y*.94)+imprint.z*wet*.41,0.,1.);
  #endif
  diffuseColor.rgb*=substrate;
`;

const normals = /* glsl */ `
  vec3 baseN=texture2D(normalMap,primaryUV).xyz*2.-1.;
  vec3 patchN=texture(looseNormals,vec3(otherUV,0.)).xyz*2.-1.;
  vec3 chipN=texture(looseNormals,vec3(shoulderUV,1.)).xyz*2.-1.;
  vec3 mapN=mix(mix(baseN,patchN,patchMix),chipN,debrisMix);
  #ifdef GRAVEL
    mapN=mix(mapN,texture(looseNormals,vec3(mudUV,2.)).rgb*2.-1.,siltLayer*.81);
    mapN.xy*=mix(1.16,.83,rut)*(1.-.84*joint);
  #endif
  // Pooled water fills the pits first. Preserve a little of the asphalt's
  // waviness, then smooth micro detail at shallow viewing angles.
  float cameraRange=length(vViewPosition);
  mapN.xy*=normalScale*mix(1.-.17*wet,.022,water);
  mapN.xy*=1.-imprint.x*.33;
  mapN.xy+=imprint.z*(fine.gb-.5)*.24;
  mapN.xy+=water*(fine.gb-.5)*.004;
  mapN.xy*=1.-.66*smoothstep(8.,53.,cameraRange);
  vec4 waves=vec4(0.);
  #ifdef RAIN
    vec2 rainPixel=fwidth(ground);
    if(water>.08&&cameraRange<26.&&shower>0.&&covered<1.){
      waves=raindrop(ground,rainPixel,2.29,11.06);
      waves+=.63*raindrop(ground,rainPixel,3.8,-25.34);
      waves*=shower*water*(1.-covered)*(1.-smoothstep(8.,22.,cameraRange));
      mapN.xy+=waves.xy*.21;
    }
  #endif
  normal=normalize(tbn*mapN);
`;

const reflected = /* glsl */ `
  vec3 worldPoint=cameraPosition-vViewPosition*mat3(viewMatrix);
  vec3 carPoint=(lampFrame*vec4(worldPoint,1.)).xyz;
  vec3 lit=headlamp(carPoint);
  vec3 rear=rearLamps(carPoint);
  vec3 spec=vec3(0.);
  #ifdef TUNNEL
  float shade=.976*smoothstep(-1.6,11.8,fromEntrance);
  #else
  float pillar=.5+.5*cos((ground.y-gallerySpan.x)*1.04719755);
  float shade=smoothstep(-3.,8.,fromEntrance)*(.85-.39*smoothstep(-2.,4.9,-ground.x)+.11*pillar*pillar);
  #endif
  #ifdef RAIN
    // The survey normal stays smooth across gravel triangles. Deep holes
    // have a level surface. Reproject along the local reflected ray to
    // follow the grade ahead instead of sliding a flat image up the road.
    vec3 surfaceUp=normalize(vec3(roadGrade.x,1.,roadGrade.y));
    surfaceUp=normalize(mix(surfaceUp,vec3(0.,1.,0.),vDamage.z));
    vec3 incident=normalize(worldPoint-cameraPosition);
    vec3 lookup=reflect(incident,surfaceUp);
    float range=mix(3.2,29.,smoothstep(2.4,17.,length(carPoint.xz)));
    vec4 projected=roadMatrix*vec4(worldPoint+lookup*range,1.);
    vec2 sampleUV=projected.xy/max(projected.w,.01);
    float nearby=1.-smoothstep(21.,66.,cameraRange);
    float facing=mix(dot(normal,normalize(vViewPosition)),-dot(incident,surfaceUp),.88*water);
    float fresnel=.026+.974*pow(1.-clamp(facing,0.,1.),4.34);
    vec2 breakup=texture2D(weather,ground*vec2(.17,alongRoad(.55))).ba-.5;
    vec2 smear=mapN.xy*vec2(.054,.096)+mix(.005,.0013,water)*(fine.bg-.5);
    smear+=breakup*vec2(.0016,.0048)*shower;
    vec2 st=sampleUV+clamp(smear,-.035,.035);
    vec2 border=min(st,1.-st);
    float coverage=smoothstep(0.,.062,min(border.x,border.y))*step(.02,projected.w);
    float puddle=reflectionStrength*coverage*nearby*(1.-.26*paint);
    vec3 reflectedRoad=vec3(0.);
    if(puddle>.0){
      // Prefilter subpixel foliage and damp bitumen. Close standing water
      // still resolves individual lamps, guard rails and the car.
      float lod=mix(2.58,.27,water)+.78*smoothstep(15.,58.,cameraRange);
      reflectedRoad=textureLod(roadReflection,clamp(st,.002,.998),lod).rgb;
      // A bad value anywhere in a filter footprint invalidates the mip.
      // Keep other samples in the footprint and fall back to the local
      // rough specular response only if the base texel itself is bad.
      if(any(isnan(reflectedRoad))||any(isinf(reflectedRoad))){
        ivec2 pixel=ivec2(clamp(st,.002,.998)*vec2(textureSize(roadReflection,0)));
        reflectedRoad=texelFetch(roadReflection,pixel,0).rgb;
        if(any(isnan(reflectedRoad))||any(isinf(reflectedRoad))){
          reflectedRoad=vec3(0.);
          puddle=0.;
        }
      }
    }
    float sheen=(.031+.24*fresnel)*wet;
    #ifdef GRAVEL
      sheen*=.23+.40*rut+.19*siltLayer;
    #endif
    vec3 surface=totalDiffuse+reflectedRoad*sheen+totalSpecular*.31;
    vec3 pool=mix(totalDiffuse*.52,reflectedRoad,min(.94,.086+fresnel));
    outgoingLight=mix(outgoingLight,mix(surface,pool,water),puddle*max(water,wet));
    // The warm near-vertical streaks are specular reflections of the two
    // headlights and tail lamps. Rough ground spreads them, water sharpens them.
    vec3 ray=mat3(lampFrame)*(reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix));
    float aim=sign(carPoint.z);
    vec3 bulb=aim>0.?mix(tailPosition,reversePosition,reversePower):headPosition;
    vec3 toBulb=bulb-vec3(abs(carPoint.x),carPoint.yz);
    float reach=length(toBulb);
    vec3 err=normalize(toBulb)-ray*vec3(sign(carPoint.x),1.,1.);
    float lobe=exp2(-dot(err*err,vec3(470.,54.,33.))*(.57+water*.83));
    float falloff=smoothstep(.57,2.,abs(toBulb.z))/(1.+reach*reach*.045);
    float shine=lobe*(.42*wet+1.12*water)*(.5+2.6*fresnel)*falloff;
    if(aim<0.&&ray.z>.04&&carPoint.z<headPosition.z&&lampPower>0.){
      // Three independent mirrored pairs. Project at the plane of each
      // physical lens so a low bumper light has a shorter wet streak.
      vec3 t=(vec3(headPosition.z,innerSpot.z,outerSpot.z)-carPoint.z)/ray.z;
      vec3 gx=carPoint.x+ray.x*t+breakup.x*.062;
      vec3 gy=carPoint.y+ray.y*t;
      float spread=.024+.092*(1.-water)+.0055*reach;
      vec3 u=(abs(gx)-vec3(headPosition.x,innerSpot.x,outerSpot.x))/spread;
      vec3 v=(gy-vec3(headPosition.y,innerSpot.y,outerSpot.y))*.89;
      vec3 live=mix(vec3(bulbsOn.x),vec3(bulbsOn.y),step(vec3(0.),gx));
      vec3 streak=exp2(-u*u*1.56-v*v*7.7);
      float flutes=dot(streak*live,spotWeights)*(.82+.85*breakup.y+.45*breakup.x);
      spec=vec3(1.,.78,.44)*(.019*shine*live.x+flutes*(.047+.132*water))*lampPower;
    }else if(aim>0.)spec=(carPoint.x<0.?bulbsOn.z:bulbsOn.w)*shine*(vec3(1.,.017,.004)*tailPower*.59+vec3(.52,.46,.34)*reversePower);
    // A circular shock tilts towards the light on only one side. Vary
    // the brightness around the crest instead of outlining white rings.
    float glint=clamp(.65+dot(waves.xy,vec2(.55,1.3)),.16,1.2);
    outgoingLight*=1.-min(.52,.49*waves.w);
    vec3 glitter=.028+min(vec3(1.6),reflectedRoad)*puddle*.54+spec*1.25+lit*.26;
    #ifdef UNMARKED
      // The drop rims in the foreground catch the full bank of rally lamps.
      float reachFog=smoothstep(1.71,4.27,-carPoint.z)/(1.+.119*dot(carPoint.xz,carPoint.xz));
      glitter+=vec3(1.,.876,.63)*reachFog*frontBeam(carPoint)*lampPower*(.79+.91*max(breakup.x,.0));
    #endif
    outgoingLight+=glitter*waves.z*glint;
  #endif
  outgoingLight=outgoingLight*(1.-shade)+spec;
  #ifdef TUNNEL
    // Warm bulkheads at the springing line, staggered across the vault.
    #ifdef BORES
      float spacing=(gallerySpan.y-gallerySpan.x)/floor((gallerySpan.y-gallerySpan.x)/26.+.5);
    #else
      float spacing=(gallerySpan.y-gallerySpan.x)/6.;
    #endif
    float row=(ground.y-gallerySpan.x)/spacing;
    float side=1.-2.*mod(floor(row),2.);
    vec2 gap=vec2((ground.x-2.95*side)*.287,(fract(row)-.5)*spacing*.306);
    outgoingLight+=vec3(.69,.33,.13)*exp2(-dot(gap,gap))*diffuseColor.rgb*covered;
  #endif
  outgoingLight+=(lit+rear)*(diffuseColor.rgb+vec3(.033*wet))*(1.-.37*water);
  #ifdef UNMARKED
    float grainLight=clamp(6.7*grain+.37*fine.r+.59*fine.b+.75*texture2D(weather,ground*.083).a-.38,.14,1.91);
    float distFront=headPosition.z-carPoint.z;
    vec2 gobo=vec2((abs(carPoint.x)-.367)*.764,(distFront-2.37)*.57);
    float lampPool=exp2(-1.83*dot(gobo,gobo))*smoothstep(.028,1.14,distFront);
    float core=exp2(-4.3*dot(gobo,gobo));
    vec3 spillColour=vec3(1.,.864,.632)*lampPower*frontBeam(carPoint)*(.17*lampPool+.121*core);
    outgoingLight+=(lit*vec3(.044,.045,.039)+spillColour)*grainLight*(1.-.97*water);
  #endif

  outgoingLight=onGround(outgoingLight,worldPoint,diffuseColor.rgb,wet,reflectedLight.directDiffuse);
`;

function roadFinish(w, reflection) {
  const surface=sets[w.bucegi?'scree':w.track.surface]
  // Gravel in a storm needs planar reflections, wet film, canopy, shadows
  // and tyre history together, so its loose normal maps share one array.
  const loose=scanStack(surface.filter((path,i)=>i>1&&i%2),w.loader)
  const maps=surface.map((path,i)=>{
    if(i>1&&i%2)return null
    const map=scanMap(path,w.loader);
    map.anisotropy=i<2?8:4;
    if(i%2===0)map.colorSpace=T.SRGBColorSpace;
    return map;
  });
  const weather=grainMap();
  if(w.frontNoise)w.frontNoise.value=weather
  let ponds;
  if(reflection&&!w.track.layby){
    const {bytes,width,height,channels}=waterSurvey(w.track);
    ponds=new T.DataTexture(bytes,width,height,channels===2?T.RGFormat:T.RedFormat);
    ponds.minFilter=ponds.magFilter=T.LinearFilter;
    ponds.needsUpdate=true;
  }
  const wheelPaths=w.paths=w.track.layby?null:w.track.circuit?new CircuitMarks(w.track):new TyrePaths();
  const prints=wheelPaths?new RoadPrints(w.track):null
  if(prints)cuttings(w,prints)
  const tyreShader=printShader+(w.track.circuit?circuitTraces:traces);
  const mat=new T.MeshStandardMaterial({
    map:maps[0],normalMap:maps[1],vertexColors:true,
    normalScale:new T.Vector2().setScalar(w.forest?.74:.82),
    roughness:w.forest?.91:.84,metalness:0,
  });
  mat.defines={...mat.defines};
  if(w.solar)mat.defines.ROAD_SHADE=1;
  if(reflection)mat.defines.RAIN=1;
  if(w.climate.dynamic){
    mat.defines.MOVING_FRONT=1
    w.roadFilm={weatherWetness:{value:w.climate.wetness},drain:{value:new T.Vector2()}}
  }
  if(ponds?.format===T.RGFormat)mat.defines.RIDGE_FILM=1;
  if(w.gravel)mat.defines.GRAVEL=1;
  if(w.steppe||w.climate.loess)mat.defines.LOESS=1;
  if(w.bucegi)mat.defines.SCREE=1;
  if(w.track.circuit){
    mat.defines.CIRCUIT_LENGTH=w.track.length.toFixed(1);
  }
  if(w.track.layby)mat.defines.UNMARKED=1;
  if(w.alpine)mat.defines.CENTRE_LINE=1;
  if(w.poiana)mat.defines.SOLID_LINE=1;
  if(w.gorge||w.track.tunnels)mat.defines.TUNNEL=1;
  // The road shader knows two bores, and takes the nearer one.
  const [first,second]=w.track.tunnels||[]
  if(first)mat.defines.BORES=((first.to+second.from)*.5).toFixed(1)
  mat.onBeforeCompile=shader=>{
    shadeWindow(shader,w)
    shadeCanopy(shader,w,.76);
    shadeDistance(shader,w)
    if(wheelPaths)Object.assign(shader.uniforms,wheelPaths.uniforms,prints.uniforms);
    Object.assign(shader.uniforms,w.lampUniforms,{
      weatherWetness:{value:w.climate.wetness},
      bridgeSpan:{value:new T.Vector2(...(w.track.bridge||[1e5,-1e5]))},
      silt:{value:maps[6]},looseNormals:{value:loose},
      ...first?{bores:{value:new T.Vector4(first.from,first.to,second.from,second.to)}}:
        {gallerySpan:{value:new T.Vector2(...(w.track.gallery||[1e5,-1e5]))}},
      repairs:{value:maps[2]},debris:{value:maps[4]},
      weather:{value:weather},halfWidth:{value:w.track.width*.5},
    });
    if(w.roadFilm)Object.assign(shader.uniforms,w.roadFilm)
    if(reflection) {
      Object.assign(shader.uniforms,reflection.uniforms);
      shader.vertexShader='varying vec2 roadGrade;\nattribute vec2 grade;\n'+shader.vertexShader
        .replace('#include <project_vertex>','#include <project_vertex>\n roadGrade=grade;');
    }
    shader.vertexShader='varying vec3 vBed;\nattribute vec3 bed;\nattribute vec3 damage;\nvarying vec3 vDamage;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vBed=bed;vDamage=damage;');
    if(ponds)shader.uniforms.ponds={value:ponds};
    shader.fragmentShader=projectors+vehicleShadows(w.track.circuit)+declarations+(ponds?pondGLSL:'')+(wheelPaths?tyreShader:'')+shader.fragmentShader
      .replace('#include <map_fragment>',pavement)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=mix(roughness+.13*(fine.b-.5),.29+.17*fine.r,wet);
        #ifdef GRAVEL
          roughnessFactor+=.22*(1.-rut*.52);
          roughnessFactor=mix(roughnessFactor,.24,joint);
        #endif
        roughnessFactor=clamp(mix(roughnessFactor,.093+.048*fine.r,water)+.1*paint,.085,1.);
      `)
      .replace('#include <normal_fragment_maps>',normals)
      .replace('#include <opaque_fragment>',reflected+'\n#include <opaque_fragment>');
  };
  mat.addEventListener('dispose',()=>{
    wheelPaths?.dispose();
    prints?.dispose()
    ponds?.dispose();
    loose.dispose()
    for(const tex of maps.slice(2))tex?.dispose();
    weather.dispose();
  });
  return mat;
}

function joinRows(idx,spans,start,offset){
  for(let k=0;k+2<spans.length;k+=2){
    const i=spans[k],j=spans[k+1];
    if(spans[k+2]!==i)idx.push(start+i,start+i+1,offset+j);
    else idx.push(offset+j,start+i,offset+j+1);
  }
}

// Broken edges shed a small fan of crushed stone and hairline fractures.
// Batch them with the existing shoulder grit and keep them off standing water.
function looseAggregate(w,grit,h){
  const {track,gravel:forest}=w;
  const r=random(Math.round(1024*h.s)),half=track.width*.5;
  function place(angle,radius){
    const d=h.d+Math.cos(angle)*radius*h.a;
    const s=h.s+Math.sin(angle)*radius*h.b;
    const q=point(track.sample(s),d,roadHeight(d,s,half,forest,track));
    const cut=cavity(h,d,s,q.y,forest);
    q.y=cut.y;
    return cut.pool>.25?null:q;
  }
  const stones=Math.round(24+180*h.depth);
  for(let i=0;i<stones;i++){
    const angle=r()*Math.PI*2;
    const q=place(angle,.78+r()**1.5*.92);
    if(!q)continue;
    const size=.005+r()**2*.026;
    const c=color(w.bucegi?0x98948a:forest?0x917456:0x777675,.23+r()**2*1.14);
    const start=grit.pos.length/3;
    grit.pos.push(q.x,q.y+size*.7,q.z);
    grit.col.push(c.r,c.g,c.b);
    for(let j=0;j<4;j++){
      const a=angle+j*Math.PI*.5;
      const span=size*(.55+.67*r());
      grit.pos.push(q.x+Math.cos(a)*span,q.y-.002,q.z+Math.sin(a)*span);
      grit.col.push(c.r*.43,c.g*.43,c.b*.43);
      grit.idx.push(start,start+(j+1)%4+1,start+j+1);
    }
  }
  if(forest)return;
  for(let i=0;i<5;i++){
    let theta=r()*Math.PI*2;
    const reach=.26+r()*.61;
    let previous;
    for(let j=0;j<=6;j++){
      theta+=(r()-.5)*.117;
      const q=place(theta,1.02+j*reach/6);
      if(!q)break;
      const index=grit.pos.length/3;
      const width=.008*(1-j/6);
      for(const sign of [-1,1]){
        grit.pos.push(q.x+Math.sin(theta)*width*sign,q.y+.0027,q.z+Math.cos(theta)*width*sign);
        grit.col.push(.013,.012,.011);
      }
      if(previous!==undefined)grit.idx.push(previous,previous+1,index,index,previous+1,index+1);
      previous=index;
    }
  }
}

// Draw strips separately for culling but give both copies of a shared
// row the same normal. Keep distinct metre coordinates at the lap line.
function weldRows(left,right,count){
  const a=left.attributes,b=right.attributes;
  const start=a.position.count-count;
  const n=new T.Vector3(),v=new T.Vector3();
  for(let i=0;i<count;i++){
    const j=start+i;
    n.fromBufferAttribute(a.normal,j).add(v.fromBufferAttribute(b.normal,i)).normalize();
    a.normal.setXYZ(j,n.x,n.y,n.z);
    b.normal.setXYZ(i,n.x,n.y,n.z);
    for(const key in a)if(key!=='uv'&&key!=='normal')a[key].copyAt(j,b[key],i);
  }
}

function roadTint(s,d,i,t,forest){
  const c=color(0xffffff,.82+noise(s*.08,i*.65)*.23+noise(s*.38,i*.76)*.12);
  if(t>0)c.lerp(color(forest?0x695a40:0x9b9561),smooth(.45,2.3,t)*.85);
  if(forest){
    const shade=noise(s*.062+d*.11,d*.21-s*.028);
    const canopy=smooth(.15,.83,noise(s*.017,1));
    c.multiplyScalar(.96+.12*noise(s*.2,i)-.42*shade*canopy);
  }
  return c;
}

export const makeRoad=whole(roadSteps);
export function* roadSteps(w){
  const {track,gravel:forest}=w,{winter}=track;
  const half=track.width*.5;
  const reflection=w.shallows=w.climate.wetness>0||w.climate.dynamic?new WetMirror(track):null;
  const road=track.winter?snowRoad(w,reflection):roadFinish(w,reflection);
  const damage=damageSites(track,!!reflection);
  const rand=random(1321);
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const grid=roadGrid(track,damage),{N,across}=grid;
  const bed={};
  let firstStrip,lastStrip;
  function* strip(s0,s1) {
    const pos=[],idx=[],col=[],uv=[],wear=[],storage=[],grade=[],course=[],stones=[];
    const {rows,holes}=grid.section(s0,s1);
    const grit={pos:[],idx:[],col:[]};
    let previous,firstCount;
    for(const s of rows){
      yield;
      const row=grid.row(s,holes),{p,columns}=row;
      if(!previous)firstCount=columns.length;
      if(previous)joinRows(idx,grid.join(previous,columns),pos.length/3-previous.length,pos.length/3);
      previous=columns;
      const under=winter&&paving(track,s);
      for(const d of columns){
        // Keep the original shade field continuous through the refined rows.
        const i=Math.abs(d)<=half?4+(d/half+1)*N*.5:across.indexOf(d);
        const q=grid.vertex(row,d,w.ground,bed);
        const t=Math.abs(d)-half;
        // Gravel uses z for the compacted track, tarmac for the cast kerb.
        if(winter){
          course.push(row.co,row.si);
          stones.push(...under);
        }else storage.push(bed.rut,bed.level,forest?bed.trace:bed.kerb);
        if(reflection&&!winter){
          const co=Math.cos(p.heading),sn=Math.sin(p.heading);
          const bank=p.bank-(track.layby?0:.04*d/(half*half));
          grade.push(-co*bank-sn*p.slope,co*p.slope-sn*bank);
        }
        wear.push(bed.bowl,bed.rim,bed.pool);
        const c=winter?color(0xffffff,.93+.14*noise(s*.21,d*.4)):roadTint(s,d,i,t,forest);
        if(track.circuit&&s>track.length-8){
          const end=s-track.length;
          c.lerp(roadTint(end,d,i,t,forest),smooth(-8,0,end));
        }
        pos.push(q.x,q.y,q.z);col.push(c.r,c.g,c.b);uv.push(d,s);
      }
      if(!Number.isInteger(s)||winter)continue;
      // A few curled leaves and angular flakes just above the scanned gravel.
      const leafy=forest&&!w.bucegi||w.poiana,count=(forest?12:leafy?17:5)*noise(s*.14,12);
      for(let j=0;j<count;j++){
        const side=rand()<.5?1:-1;
        const d=side*(half+.18-rand()**2*(leafy&&!forest?1.45:forest?1.15:.49));
        const dd=Math.min(half,Math.abs(d))*side;
        const offset=rand()-.5;
        const center=point(p,d,roadHeight(dd,s,half,forest,track)+.008,offset);
        const leaf=(forest||leafy)&&rand()<(forest?.65:.86)&&leafy;
        const tint=color(leaf?(rand()<.65?0x986127:0xb18136):w.bucegi?0x9b978c:0x857869,.44+rand()*.84);
        const r=(.011+rand()**2*.038)*(leaf?1.6:1);
        const angle=rand()*6.28,dx=Math.sin(angle)*r,dz=Math.cos(angle)*r;
        if(holes.some(h=>Math.hypot((s+offset-h.s)/h.b,(d-h.d)/h.a)<1.17))continue;
        const b=grit.pos.length/3;
        for(const [a,k,y] of [[-1,0,0],[.1,.56,0],[.05,0,leaf?.14:.45],[1,0,.03],[-.1,-.46,0]]) {
          const l=y>0?1:.64;
          grit.pos.push(center.x+dx*a+dz*k,center.y+y*r,center.z+dz*a-dx*k);
          grit.col.push(tint.r*l,tint.g*l,tint.b*l);
        }
        grit.idx.push(b,b+1,b+2,b+1,b+3,b+2,b+3,b+4,b+2,b+4,b,b+2);
      }
    }
    if(!winter)for(const h of holes)if(h.s>=s0&&h.s<s1)looseAggregate(w,grit,h);
    yield;
    const geo=geometry(pos,idx,col,uv);
    bakeRoadShade(geo,w.solar)
    if(winter){
      geo.setAttribute('course',new T.Float32BufferAttribute(course,2));
      geo.setAttribute('paving',new T.Float32BufferAttribute(stones,4));
    }else geo.setAttribute('bed',new T.Float32BufferAttribute(storage,3));
    if(grade.length)geo.setAttribute('grade',new T.Float32BufferAttribute(grade,2));
    geo.setAttribute('damage',new T.Float32BufferAttribute(wear,3));
    if(track.circuit){
      firstStrip??=geo;
      if(lastStrip)weldRows(lastStrip,geo,firstCount);
      if(s1===track.length)weldRows(geo,firstStrip,previous.length);
      lastStrip=geo;
    }
    const mesh=new T.Mesh(geo,road);
    mesh.name='Road surface';
    mesh.receiveShadow=true;
    w.put(mesh,w.range,true);
    if(winter)return;
    const flakes=new T.Mesh(geometry(grit.pos,grit.idx,grit.col),material);
    flakes.receiveShadow=true;
    w.put(flakes,42);
  }
  const lengths=[];
  grid.strips((...ends)=>lengths.push(ends));
  for(const ends of lengths)yield* strip(...ends);
  if(!forest&&!winter)rubber(w);
}

// Brake marks drift into the quicker line through each tighter bend.
function rubber(w){
  const pos=[],idx=[],uv=[];
  for(const n of w.track.notes){
    if(n.severity>4)continue;
    const r=w.rand;
    const side=n.dir==='right'?1:-1;
    const line=side*(.4+r()*.86);
    const start=n.s-5-r()*9;
    const length=8+Math.round(r()*28);
    for(let tire of [-1,1]){
      for(let j=0;j<=length;j++){
        const f=j/length;
        const centre=tire*.694+line*(smooth(.05,1,f)-.73)+side*.08*f;
        const q=w.track.sample(start+j);
        for(const k of [-1,1]){
          const d=centre+.088*k;
          const p=point(q,d,.007+roadHeight(d,start+j,w.track.width*.5,false));
          pos.push(p.x,p.y,p.z);uv.push(k>0?1:0,f);
        }
        const i=pos.length/3-4;
        // The contact patch leaves no suspended skid mark across a cavity.
        const broken=w.track.potholes?.some(h=>
          Math.abs(h.s-(start+j-.5))<h.b+.5&&Math.abs(h.d-centre)<h.a+.14);
        if(j&&!broken)idx.push(i,i+1,i+2,i+1,i+3,i+2);
      }
    }
  }
  if(!pos.length)return;
  const map=canvas(32,128,(c,W,H)=>{
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      const tone=(.46+Math.sin(j*Math.PI/H)*.54)*Math.min(1,j/12,(H-j)/25)*Math.sin(i*Math.PI/W)**.32;
      c.fillStyle='rgba(16,14,12,'+tone*(i%7===0?.34:.9)+')';
      c.fillRect(i,j,1,1);
    }
  },false);
  const mat=new T.MeshBasicMaterial({map,transparent:true,opacity:.22,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
  const o=new T.Mesh(geometry(pos,idx,null,uv),mat);
  w.group.add(o);
}
