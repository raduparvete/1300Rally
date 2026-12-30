import * as T from 'three'
import {projectors} from '../lamps.js'
import {vehicleShadows} from '../vehicleShadows.js'
import {shadeWindow} from '../shadow.js'
import {shadeCanopy} from '../canopy.js'
import {shadeDistance} from '../distantShadows.js'
import {TyrePaths,traces} from '../tyrePaths.js'
import {RoadPrints,cuttings,printShader} from '../roadPrints.js'
import {winterScans,snowGLSL} from './snowLook.js'
import {snowSurvey,surveyGLSL,lanes} from './snowSurvey.js'

// One finish for the whole winter road. The share of packed snow, powder,
// slush, ice and mud comes from the survey the tyres read. The scans only
// decide where, within a hand's breadth, each of them shows first.
const declarations=/*glsl*/`
  uniform float halfWidth;
  uniform sampler2D roadReflection;
  uniform float reflectionStrength;
  uniform mat4 roadMatrix;
  varying vec2 vGround,vCourse;
  varying vec3 vWear;
  varying vec4 vPaving;
`
// The print of the tyres over the last fifty metres, from their exact path:
// how firmly it is pressed, which way its walls lean, the ridge pushed up on
// either side, and how far this can be relied on.
const pressed=/*glsl*/`
  vec4 pressedPath(vec2 at,float blur,out float beside){
    float near=1.-smoothstep(30.,47.,abs(at.y-trackWindow.x));
    float inward=9.;
    beside=9.;
    if(near<=.001)return vec4(0.);
    float along=at.y*10.,phase=fract(along),lean=0.;
    int base=int(floor(along));
    for(int i=0;i<4;i++){
      vec4 a=texelFetch(tyrePaths,ivec2(base & 1023,i),0);
      vec4 b=texelFetch(tyrePaths,ivec2((base+1) & 1023,i),0);
      if(min(a.y,b.y)<0.||min(a.z,b.z)<.02||abs(a.x-b.x)>.46||abs(a.y-b.y)>.41)continue;
      float sx=(a.x-b.x)*10.;
      float side=(at.x-mix(a.x,b.x,phase))*inversesqrt(1.+sx*sx),gap=abs(side)-.08;
      if(gap<inward){inward=gap;lean=sign(side);beside=side;}
    }
    float inside=1.-smoothstep(-.010-blur*.5,.010+blur*.5,inward);
    float wall=1.-smoothstep(.004,.034+blur,abs(inward));
    float ridge=smoothstep(-.004,.018,inward)*(1.-smoothstep(.03,.105+blur,inward));
    return vec4(inside*near,wall*lean*near,ridge*near,near);
  }
`
const surface=/*glsl*/`
  vec2 ground=vGround;
  vec2 gx=dFdx(ground),gy=dFdy(ground);
  #define scan(layer,k) textureGrad(scans,vec3(ground*(k),layer),gx*(k),gy*(k)).rgb
  #define bedOf(layer,k) textureGrad(reliefs,vec3(ground*(k),layer),gx*(k),gy*(k)).rgb
  float away=length(vViewPosition);
  vec3 place=cameraPosition-vViewPosition*mat3(viewMatrix);
  vec2 at=place.xz;
  float close=1.-smoothstep(16.,95.,away);
  float lateral=abs(ground.x),verge=smoothstep(-.08,.5,lateral-halfWidth);
  vec4 broad=texture2D(grain,ground*vec2(.05,.027)+.43);
  vec4 fine=texture2D(grain,ground*vec2(.31,.29)+.18);
  vec4 crumb=texture2D(grain,ground*vec2(1.7,1.63)+.6);
  vec4 shares,shape;
  float around;
  // Tyres and thaw leave ragged edges at every scale.
  vec2 torn=ground+(1.-verge)*vec2(.30*(fine.r-.5)+.17*(crumb.r-.5)*close+.34*(broad.b-.5),.5*(fine.b-.5));
  snowBed(torn,shares,shape,around);
  float packed=shares.r,loose=shares.g,slush=shares.b,ice=shares.a,mud=shape.r,wear=shape.g;
  float bank=shape.a*.5;

  // The stones or soil underneath, with the height of each stone.
  vec3 stone=vec3(0.),bed=vec3(0.);
  if(vPaving.x>.01){
    vec3 tar=scan(0.,.324);
    stone+=vPaving.x*mix(tar,vec3(dot(tar,vec3(.3,.6,.1))),.5)*.78;
    bed+=vPaving.x*vec3(bedOf(0.,.324).xy,.42+.4*fine.b);
  }
  if(vPaving.y>.01){
    vec3 sett=scan(1.,.62);
    stone+=vPaving.y*mix(sett,vec3(dot(sett,vec3(.3,.6,.1))),.45)*vec3(1.13,1.12,1.16);
    bed+=vPaving.y*bedOf(1.,.62);
  }
  if(vPaving.z>.01){
    // River cobbles with a band of dressed setts down the middle.
    float strip=1.-smoothstep(.5,.62,abs(ground.x+.1*(fine.g-.5)));
    vec3 pebble=scan(2.,.71)*vec3(.80,.79,.77),dressed=scan(1.,.62);
    dressed=mix(dressed,vec3(dot(dressed,vec3(.3,.6,.1))),.45)*1.15;
    stone+=vPaving.z*mix(pebble,dressed,strip);
    bed+=vPaving.z*mix(bedOf(2.,.71),bedOf(1.,.62),strip);
  }
  if(vPaving.w>.01){
    vec3 clay=scan(3.,.71),chips=scan(6.,.38);
    float rubble=smoothstep(.36,.66,broad.r+.3*(fine.r-.5)-.2*wear);
    clay=mix(clay,vec3(dot(clay,vec3(.33))),.26);
    stone+=vPaving.w*mix(clay*.86,mix(chips,vec3(dot(chips,vec3(.33))),.42)*.60,rubble*.72);
    bed+=vPaving.w*mix(bedOf(3.,.71),vec3(bedOf(6.,.38).xy,.4+.5*dot(chips,vec3(.8))),rubble*.72);
  }

  // Where tyres have been since the start: powder is pressed firm, slush is
  // pushed out, and what they threw up lies loose on top.
  vec4 print=historyAt(ground);
  float across=.055;
  float left=historyAt(ground-vec2(across,0.)).r,right=historyAt(ground+vec2(across,0.)).r;
  float cut=print.r;
  float footprint=clamp(fwidth(ground.x)*.59,.002,.078);
  vec3 trail=readPath(ground,footprint);
  float beside;
  vec4 lane=pressedPath(ground+vec2(.030*(crumb.g-.5)+.012*(fine.r-.5),0.),footprint,beside);
  float fluff=clamp(loose+.35*packed*(1.-wear)+bank,0.,1.);
  // The coarse record serves the far end of the street.
  float pressing=max(smoothstep(.20,.48,cut)*(1.-lane.w),lane.x);
  loose=min(1.,loose+.32*lane.z*fluff*(1.-loose));
  float firm=.92*pressing*loose,squeezed=.38*pressing*slush;
  loose-=firm;packed+=firm;slush-=squeezed;
  float thrown=print.g*(1.-verge);
  loose+=thrown*.55*(1.-loose);
  float sum=max(1.,packed+loose+slush+ice+mud);
  packed/=sum;loose/=sum;slush/=sum;ice/=sum;mud/=sum;
  float nude=max(0.,1.-packed-loose-slush-ice-mud);

  // Snow fills the joints before it hides the tops. Beyond the range where
  // stones can be told apart, blend by plain shares.
  float top=mix(.5,bed.z,close);
  float grit=.34*(fine.r-.5)+.20*(crumb.b-.5)*close;
  float snowShare=packed+loose;
  float edgeWidth=mix(.46,.13,close);
  float white=smoothstep(-edgeWidth,edgeWidth,snowShare-(.19+.62*top)+grit);
  float wetShare=slush/max(.001,1.-snowShare);
  float grey=smoothstep(-edgeWidth,edgeWidth,wetShare-(.16+.66*top)+.4*(fine.g-.5)+.2*(crumb.r-.5));
  float brown=smoothstep(-edgeWidth,edgeWidth,mud/max(.001,1.-snowShare)-(.22+.5*top)+.5*(fine.b-.5));
  float glaze=smoothstep(.24,.62,ice+.24*(fine.b-.5)+.14*(broad.g-.5));

  vec2 drift;
  vec3 powder=freshSnow(at+place.y*vec2(.61,.53),away,drift);
  float fluffy=smoothstep(.28,.72,loose/max(.001,snowShare)+.3*(crumb.g-.5)+.26*(fine.r-.5));
  // Traffic grinds soil and soot into the snow. Out of town it is brown.
  float country=vPaving.w;
  // Spray from the wheels lands beside the tracks.
  float spray=smoothstep(.04,.42,around)*(1.-verge)*(.40+.85*smoothstep(.3,.7,.55*fine.b+.45*broad.r));
  float dirt=clamp(.16+.5*wear+.72*spray+.5*slush+1.1*mud*country+.35*smoothstep(.45,.75,broad.b)*(1.-verge),0.,1.)*(.72+.56*fine.g);
  vec3 grime=mix(vec3(.60,.585,.565),vec3(.50,.40,.30),country);
  vec3 trodden=vec3(.57,.592,.632)*(.80+.30*fine.r+.16*(crumb.b-.5))*mix(vec3(1.),grime,min(1.,dirt));
  // Shoved-up snow along the kerb holds the dirt of several weeks.
  float heap=smoothstep(.02,.16,bank);
  float crust=heap*(.30+.52*smoothstep(.34,.66,fine.r*.6+broad.g*.5))*(1.-.45*smoothstep(.2,.42,bank));
  vec3 snowTone=mix(trodden,powder*mix(vec3(1.),grime,.62*dirt*(1.-verge)),fluffy);
  // Crumbs of slush and soil lie scattered over it.
  snowTone*=1.-.42*spray*smoothstep(.60,.72,crumb.r+.12*(fine.g-.5))*close;
  snowTone=mix(snowTone,snowTone*mix(vec3(.63,.61,.60),vec3(.64,.56,.47),country),crust);

  float moist=clamp(slush+.62*mud+nude*.85+.3*ice,0.,1.);
  vec3 tone=stone*mix(.92,.56,moist)*(.82+.32*broad.r);
  vec3 mire=mix(scan(3.,.71),vec3(.105,.079,.055),.42)*(.72+.5*fine.r);
  tone=mix(tone,mire,brown);
  vec3 mush=mix(vec3(.215,.213,.215),vec3(.40,.405,.42),smoothstep(.35,.75,crumb.b*.5+fine.b*.6))*mix(vec3(1.),vec3(.83,.70,.55),country*.8);
  tone=mix(tone,mush,grey*(1.-.55*brown));
  // Clear in the middle, where the stones show through, and milky with
  // frozen bubbles towards the rim. Blown snow lies on it in thin sheets.
  float milk=smoothstep(.30,.78,.55*broad.a+.45*fine.b+.5*(1.-smoothstep(.5,.95,ice)));
  vec3 glass=mix(stone*vec3(.44,.47,.50),vec3(.33,.37,.41)*(.86+.28*crumb.a),.10+.58*milk);
  tone=mix(tone,glass,glaze);
  float dusting=smoothstep(.56,.72,texture2D(grain,ground*vec2(.42,.09)+.3).r*.62+fine.g*.36)*.8;
  white*=1.-glaze*(1.-dusting);
  tone=mix(tone,snowTone,white);
  // Holes in the paving show their broken rim and hold frozen water.
  if(vWear.x+vWear.y>0.){
    float hole=smoothstep(.05,.7,vWear.x+.3*vWear.y*(fine.b-.4));
    tone=mix(tone,stone*.38,hole*(1.-white*.55));
    glaze=max(glaze,vWear.z*.8);
  }
  // A fresh track has shaded walls and shows the tread for a few metres.
  float wall=(right-left)*smoothstep(.12,.6,snowShare)*close*(1.-lane.w);
  float trench=fluff*smoothstep(.12,.5,snowShare)*close;
  // Two rows of blocks either side of a groove, printed as well as the snow
  // allows. A few metres away they merge into a slightly rough floor.
  float block=fract(ground.y*22.+.5*step(0.,beside)+5.5*abs(beside)+.5*(crumb.b-.5));
  float lugs=smoothstep(0.,.13,block)*(1.-smoothstep(.56,.70,block))*smoothstep(.002,.011,abs(beside));
  lugs*=(1.-smoothstep(2.5,9.,away))*smoothstep(.30,.62,fine.b+.5*crumb.a);
  // Cars that passed earlier pressed their tread into the firm snow.
  float ribs=abs(fract(ground.y*8.3+2.2*abs(fract(ground.x*3.1+broad.g)-.5))-.5);
  float tread=smoothstep(.16,.30,ribs)*smoothstep(.10,.34,wear)*(1.-fluffy)*(1.-smoothstep(5.,17.,away))*(1.-glaze);
  tone*=1.-.17*tread*white;
  tone*=1.-.20*abs(wall)-.10*trail.x*white*close;
  tone*=1.-.17*cut*fluffy*white*(1.-lane.w);
  tone*=1.-trench*(.10*lane.x*(.55+.9*crumb.r)+.24*abs(lane.y)*(.6+.8*fine.b)+.13*lugs*lane.x)*white;
  tone=mix(tone,vec3(.80,.82,.855)*(.86+.24*crumb.b),.42*lane.z*trench*smoothstep(.42,.62,crumb.r+.2*fine.g)*white);
  diffuseColor.rgb*=tone;
  float film=clamp(max(moist*(1.-white),glaze),0.,1.);
  float pool=clamp(grey*.42*(1.-white)+glaze*(1.-white)*(.92-.4*milk),0.,1.)*(1.-verge);
`
const normals=/*glsl*/`
  vec3 upright=inverseTransformDirection(normal,viewMatrix);
  vec3 sideways=vec3(vCourse.x,0.,vCourse.y),onward=vec3(vCourse.y,0.,-vCourse.x);
  vec2 rough=(bed.xy-.5)*1.7*close;
  rough=mix(rough,(crumb.gb-.5)*.42*close,grey*.72);
  rough*=1.-.93*glaze;
  rough+=glaze*((fine.gb-.5)*.05+(crumb.gb-.5)*.05*milk*close);
  vec2 trodding=(fine.gb-.5)*.20*close+(crumb.gb-.5)*.17*close+(bed.xy-.5)*.55*(1.-snowShare)*close;
  vec2 soft=mix(trodding,vec2(0.),fluffy);
  vec2 tilt=mix(rough,soft,white);
  tilt.x+=wall*.95*mix(.35,1.,fluffy);
  tilt.x-=lane.y*trench*1.15;
  tilt+=lane.x*trench*((crumb.gb-.5)*.34+vec2(0.,(lugs-.4)*.16));
  tilt.y+=trail.x*white*close*.20*sin(ground.y*118.);
  upright+=sideways*tilt.x+onward*tilt.y;
  upright.xz+=drift*white*mix(.45,1.,fluffy)*mix(1.,1.5,heap);
  normal=normalize(mat3(viewMatrix)*upright);
`
const light=/*glsl*/`
  vec3 carPoint=(lampFrame*vec4(place,1.)).xyz;
  vec3 lit=headlamp(carPoint),rear=rearLamps(carPoint);
  vec3 surfaceUp=normalize(mix(upright,vec3(0.,1.,0.),.8));
  vec3 incident=normalize(place-cameraPosition);
  float grazing=pow(1.-clamp(-dot(incident,surfaceUp),0.,1.),4.4);
  vec3 lookup=reflect(incident,surfaceUp);
  float range=mix(3.2,29.,smoothstep(2.4,17.,length(carPoint.xz)));
  vec4 projected=roadMatrix*vec4(place+lookup*range,1.);
  vec2 st=projected.xy/max(projected.w,.01)+tilt*vec2(.05,.09);
  vec2 border=min(st,1.-st);
  float coverage=smoothstep(0.,.062,min(border.x,border.y))*step(.02,projected.w)*(1.-smoothstep(21.,66.,away));
  float mirrored=reflectionStrength*coverage;
  if(mirrored>0.&&film>.02){
    vec3 image=textureLod(roadReflection,clamp(st,.002,.998),mix(3.2,.9,pool)).rgb;
    if(!any(isnan(image))&&!any(isinf(image))){
      float share=film*(.018+.62*grazing)*mix(.38,1.,pool);
      outgoingLight=mix(outgoingLight,image,min(.82,share)*mirrored);
    }
  }
  // Each lamp draws a streak on wet stone and ice, and a wide glow on snow.
  vec3 ray=mat3(lampFrame)*(reflect(-normalize(vViewPosition),normal)*mat3(viewMatrix));
  vec3 streaks=vec3(0.);
  if(carPoint.z<headPosition.z&&ray.z>.04&&lampPower>0.){
    vec3 t=(vec3(headPosition.z,innerSpot.z,outerSpot.z)-carPoint.z)/ray.z;
    vec3 u=(abs(carPoint.x+ray.x*t)-vec3(headPosition.x,innerSpot.x,outerSpot.x))/(.05+.1*(1.-pool));
    vec3 v=(carPoint.y+ray.y*t-vec3(headPosition.y,innerSpot.y,outerSpot.y))*.89;
    streaks=vec3(1.,.8,.5)*dot(exp2(-u*u*1.56-v*v*7.),vec3(1.2,.8,.8))*lampPower*(.03+.10*pool)*film;
  }else if(carPoint.z>tailPosition.z){
    vec3 err=(tailPosition-vec3(abs(carPoint.x),carPoint.yz));
    streaks=vec3(1.,.03,.006)*tailPower*film*.10*exp2(-err.x*err.x*7.)/(1.+.3*dot(err,err));
  }
  outgoingLight+=(lit+rear)*(diffuseColor.rgb+vec3(.03*film))+streaks;
  outgoingLight=onGround(outgoingLight,place,diffuseColor.rgb,film,reflectedLight.directDiffuse);
`

export function snowRoad(w,reflection){
  const {track}=w,scans=winterScans(w),field=snowSurvey(track)
  const beds=new T.DataArrayTexture(field.bytes,lanes,field.rows,field.pages*2)
  beds.minFilter=T.LinearMipmapLinearFilter;beds.magFilter=T.LinearFilter
  beds.generateMipmaps=true;beds.anisotropy=8;beds.needsUpdate=true
  beds.name='Snow on the road'
  const paths=w.paths=new TyrePaths(),prints=new RoadPrints(track)
  cuttings(w,prints)
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.9,metalness:0})
  if(w.solar)mat.defines={...mat.defines,ROAD_SHADE:1}
  mat.onBeforeCompile=shader=>{
    shadeWindow(shader,w)
    shadeCanopy(shader,w,.76)
    shadeDistance(shader,w)
    Object.assign(shader.uniforms,paths.uniforms,prints.uniforms,w.lampUniforms,scans.uniforms,reflection.uniforms,{
      snowBeds:{value:beds},halfWidth:{value:track.width/2}
    })
    shader.vertexShader=`
      attribute vec2 course;
      attribute vec3 damage;
      attribute vec4 paving;
      varying vec2 vGround,vCourse;
      varying vec3 vWear;
      varying vec4 vPaving;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vGround=uv;vCourse=course;vWear=damage;vPaving=paving;
    `)
    shader.fragmentShader=projectors+vehicleShadows(false)+declarations+snowGLSL+surveyGLSL(field.pages)+printShader+traces+pressed+shader.fragmentShader
      .replace('#include <map_fragment>',surface)
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=mix(mix(.74,.52,moist),.40+.2*fine.r,brown);
        roughnessFactor=mix(roughnessFactor,.27+.18*crumb.r,grey);
        roughnessFactor=mix(roughnessFactor,.09+.24*milk+.06*fine.r,glaze);
        roughnessFactor=mix(roughnessFactor,mix(.60-.12*cut,.94,fluffy),white);
      `)
      .replace('#include <normal_fragment_maps>',normals)
      .replace('#include <opaque_fragment>',light+'\n#include <opaque_fragment>')
  }
  mat.customProgramCacheKey=()=>'snow road '+field.pages
  mat.addEventListener('dispose',()=>{paths.dispose();prints.dispose();beds.dispose();scans.dispose()})
  return mat
}
