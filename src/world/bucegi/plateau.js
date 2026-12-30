import * as T from 'three'
import {clamp,mix,noise,smooth} from '../core.js'
import {weatherField,coverTexture} from '../highlands.js'
import {receiveLamps} from '../lamps.js'
import {shadeCanopy} from '../canopy.js'
import {fieldShader} from '../pasture.js'
import {climbGround} from '../climb/ground.js'
import {tracks,paths} from '../../route/costila-trails.js'
import {fine,kept,pads,worn} from './sites.js'

export {fine}
// Conglomerate and limestone in nearly level beds. On the plateau they carry
// turf in low steps. Where the ground breaks away they stand as banded walls.
function relief(x,z,h,steep){
  const broad=noise(x*.0135+.4*z*.008,z*.0125)-.5,knoll=noise(x*.047,z*.041)-.5,hump=noise(x*.16,z*.15)-.5
  let r=2.7*broad+1.05*knoll+.34*hump
  if(steep>.42){
    const wall=smooth(.5,1.05,steep),bend=9*noise(x*.006,z*.006)
    const step=t=>{const k=t-Math.floor(t);return smooth(.16,.72,k)-k}
    r+=wall*(13*step((h+bend)/31)+4.6*step((h+bend+5*knoll)/9.4))
    const rib=1-Math.abs(2*noise(x*.021+.7*knoll,z*.019+broad)-1)
    r+=wall*(8.5*(rib-.55)+2.2*hump)
  }
  return r
}
export const plateauGround=args=>climbGround(args,{relief,kept,pads,
  cut:s=>.62+.5*smooth(.4,.8,noise(s*.017,31.7)),
  fill:s=>.52+.3*noise(s*.021,8.3)})

// Worn ground as one map: red is the distance to the edge of the nearest
// track or path, green how bare the ground is around the places people visit.
const pitch=1.7,west=-1130,north=-2830,wide=1290,deep=2060,span=6
export function trailMap(w){
  if(w.trails)return w.trails
  const edge=new Float32Array(wide*deep).fill(span),data=new Uint8Array(wide*deep*2)
  function line(list,half){
    for(let k=2;k<list.length;k+=2){
      const ax=(list[k-2]-west)/pitch,az=(list[k-1]-north)/pitch,bx=(list[k]-west)/pitch,bz=(list[k+1]-north)/pitch
      const dx=bx-ax,dz=bz-az,n=dx*dx+dz*dz||1,m=(span+half)/pitch+1
      for(let j=Math.max(0,Math.floor(Math.min(az,bz)-m));j<=Math.min(deep-1,Math.max(az,bz)+m);j++)
        for(let i=Math.max(0,Math.floor(Math.min(ax,bx)-m));i<=Math.min(wide-1,Math.max(ax,bx)+m);i++){
          const t=clamp(((i-ax)*dx+(j-az)*dz)/n),d=Math.hypot(i-ax-t*dx,j-az-t*dz)*pitch-half
          if(d<edge[j*wide+i])edge[j*wide+i]=d
        }
    }
  }
  for(const t of tracks)line(t,1.45)
  for(const p of paths)line(p,.42)
  const course=[]
  for(let s=-240;s<=w.track.length+240;s+=6){const p=w.track.sample(s);course.push(p.x,p.z)}
  line(course,2.9)
  for(let k=0;k<edge.length;k++)data[2*k]=Math.round(255*clamp((edge[k]+2)/(span+2)))
  for(const [x,z,r,bare] of worn){
    const reach=r*1.35
    for(let j=Math.floor((z-reach-north)/pitch);j<=(z+reach-north)/pitch;j++)for(let i=Math.floor((x-reach-west)/pitch);i<=(x+reach-west)/pitch;i++){
      if(i<0||j<0||i>=wide||j>=deep)continue
      const d=Math.hypot(west+i*pitch-x,north+j*pitch-z)/r,k=2*(j*wide+i)+1
      data[k]=Math.max(data[k],Math.round(255*bare*(1-smooth(.45,1.35,d))))
    }
  }
  const map=new T.DataTexture(data,wide,deep,T.RGFormat)
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.generateMipmaps=true;map.needsUpdate=true
  map.name='Trails of the plateau'
  // How bare the ground is, for the plants: 1 on a path, 0 in the turf.
  map.bare=(x,z)=>{
    const i=Math.round((x-west)/pitch),j=Math.round((z-north)/pitch)
    if(i<0||j<0||i>=wide||j>=deep)return 0
    const k=j*wide+i
    return Math.max(1-smooth(-.3,.9,edge[k]),data[2*k+1]/255)
  }
  return w.trails=map
}

// Shadows of small clouds drift over the land beyond the car. Close by the
// sun stays out, so the light on the car and on the ground agree.
export const cloudShade=(own=false)=>/*glsl*/`
  ${own?'#define cloudField heathNoise':'uniform sampler2D cloudField;'}
  uniform float cloudClock;
  // One lattice cell of the field per unit, with rounded blobs.
  float cloudPuff(vec2 p){
    vec2 i=floor(p),f=fract(p);
    return textureLod(cloudField,(i+.5+f*f*(3.-2.*f))/256.,0.).r;
  }
  float cloudCover(vec2 p){
    vec2 q=(p+vec2(8.4,2.7)*cloudClock)/256.;
    float c=.60*cloudPuff(q*.62)+.28*cloudPuff(q*1.7+.31)+.12*cloudPuff(q*4.6+.77);
    return smoothstep(.50,.66,c);
  }
`
const declared=fieldShader+/*glsl*/`
  uniform sampler2D strawMap,stoneMap,stoneN,cragMap,cragN,screeMap,trailField;
  // The brightness of a scan against its own average: its grain alone.
  float grainOf(sampler2D scan,vec2 at){return clamp(meadowLum(texture2D(scan,at).rgb)/meadowLum(textureLod(scan,at,9.).rgb),.25,2.6);}
  vec3 onFace(sampler2D scan,vec3 p,vec3 k){
    return texture2D(scan,p.zy).rgb*k.x+texture2D(scan,p.xz).rgb*k.y+texture2D(scan,p.xy).rgb*k.z;
  }
`
const colour=/*glsl*/`
  vec3 hill=cameraPosition-vViewPosition*mat3(viewMatrix);
  vec3 nHill=normalize(vNormal*mat3(viewMatrix));
  float away=length(vViewPosition);
  vec2 ground=hill.xz;
  float broad=pastureNoise(ground*.0125+3.7);
  float fold=pastureNoise(ground*.047+broad*1.4);
  float tuft=pastureNoise(ground*.33+fold*1.7);
  float speck=pastureNoise(ground*2.1+tuft);
  float grit=pastureNoise(ground*7.9+speck*2.);
  float farField=smoothstep(26.,150.,away);
  float distant=smoothstep(140.,560.,away);
  vec2 land=texture2D(localLand,.5+(ground+vec2(0.,864.)+(vec2(fold,tuft)-.5)*14.)/6400.).rg;
  // Short grass, dark where it is moist and straw-coloured on the crests.
  vec2 root=(ground+vec2(.31,-.17)*hill.y)*.31;
  vec3 turf=mix(texture2D(map,root*1.35).rgb,texture2D(map,mat2(.62,.78,-.78,.62)*root*2.9).rgb,.42);
  vec3 straw=texture2D(strawMap,mat2(.83,.56,-.56,.83)*root*1.3+.4).rgb;
  float blade=meadowLum(turf);
  float dry=smoothstep(.40,.78,.36*broad+.34*fold+.22*tuft+.16*speck+.10*(land.g-.4));
  // Matted blades, with dead ones among them, at the size of a hand and of
  // a finger. Both are gone before they could shimmer.
  float near=1.-smoothstep(14.,48.,away),touch=1.-smoothstep(5.,20.,away);
  float felt=mix(1.,pow(grainOf(map,mat2(.28,-.96,.96,.28)*root*1.9),1.15),near)*mix(1.,pow(grainOf(map,mat2(-.81,.59,-.59,-.81)*root*5.3),1.25),.8*touch);
  float dead=smoothstep(1.02,1.7,grainOf(strawMap,mat2(.41,.91,-.91,.41)*root*3.1)+.35*(speck-.5))*near;
  vec3 lawn=vec3(.105,.135,.050)*(.42+3.6*blade)*(.78+.42*tuft)*felt;
  lawn=mix(lawn,vec3(.270,.225,.118)*(.7+.6*grit),dead*.55);
  vec3 bleached=mix(vec3(.225,.196,.098),straw*vec3(1.02,.96,.68),.42)*(.62+.55*speck)*mix(1.,felt,.8);
  vec3 grass=mix(lawn,bleached,dry*.74);
  // Beyond the reach of single tufts the same ground is painted by its
  // patches: moist hollows, bleached rises and terraces along the slope.
  float terrace=pastureNoise(vec2(hill.y*.42+2.1*fold,(ground.x+ground.y)*.013));
  vec3 sward=mix(vec3(.052,.074,.026),vec3(.168,.156,.067),smoothstep(.26,.76,.42*broad+.40*fold+.20*terrace));
  sward*=.72+.50*tuft+.20*terrace;
  grass=mix(grass,sward,farField*.82);
  // Level beds of pale conglomerate, broken by joints.
  vec3 k=pow(abs(nHill),vec3(5.));k/=dot(k,vec3(1.));
  vec3 bedP=hill*vec3(.112,.15,.112);bedP.y+=.028*hill.x-.02*hill.z;
  vec3 crag=onFace(cragMap,bedP,k);
  vec3 wideCrag=onFace(cragMap,bedP*.23+.31,k);
  float dip=hill.y+.05*hill.x+7.*broad;
  float band=.55*pastureNoise(vec2(dip*.17,(hill.x-hill.z)*.011))+.45*pastureNoise(vec2(dip*.62,(hill.x-hill.z)*.03+fold));
  // From the road the big joints would only blur. Its own grain is finer.
  float pale=meadowLum(mix(crag,wideCrag,.75*smoothstep(12.,70.,away)));
  vec3 fineP=bedP*4.3+.17;
  float chipped=clamp(meadowLum(onFace(cragMap,fineP,k))/meadowLum(textureLod(cragMap,fineP.xy,9.).rgb),.3,2.4);
  pale*=mix(1.,pow(chipped,.9),1.-smoothstep(12.,60.,away));
  vec3 rockTone=mix(vec3(1.04,1.,.93),vec3(1.10,.96,.80),smoothstep(.45,.85,fold));
  vec3 rockColour=pale*rockTone*(.62+1.05*band)*1.42;
  rockColour=mix(rockColour,rockColour*vec3(.62,.67,.55),.45*smoothstep(.5,.9,tuft)*(1.-farField));
  // Juniper and grass hold on to the ledges of the walls.
  float ledge=smoothstep(.52,.80,.5*terrace+.5*fold)*(1.-smoothstep(1.5,2.6,vColor.r));
  rockColour=mix(rockColour,vec3(.060,.082,.032)*(.6+.8*tuft),.72*ledge);
  // A cutting beside the road opens earth and rubble. Only what stands
  // steeper is solid rock.
  float ragged=vColor.r+.36*(fold-.5)+.26*(tuft-.5)+.20*(speck-.5);
  float steep=smoothstep(.62,1.02,ragged),cliff=steep*mix(smoothstep(1.0,1.32,ragged),1.,farField);
  // Frost and wind open the turf. The bare patches show earth and pale stones,
  // more of them towards the summit.
  float height=smoothstep(60.,310.,hill.y);
  float open=.30*fold+.27*tuft+.25*speck+.20*broad+.13*height;
  float scar=smoothstep(.60,.74,open+.10*smoothstep(.18,.5,vColor.r));
  scar=max(scar,steep*smoothstep(.22,.42,.45*tuft+.35*speck+.20*fold));
  vec2 stoneUV=(ground+.2*hill.y)*.40;
  vec3 stones=texture2D(stoneMap,stoneUV).rgb,rubble=texture2D(screeMap,stoneUV*.83+.17).rgb;
  float chip=smoothstep(.17,.43,meadowLum(stones)+.12*(grit-.5));
  vec3 earth=mix(vec3(.150,.112,.074),vec3(.335,.310,.264),chip)*(.66+.55*speck);
  earth=mix(earth,meadowLum(rubble)*vec3(1.62,1.48,1.24),.36);
  // Paths and trampled ground.
  vec2 wearUV=(ground-vec2(${west}.,${north}.))/vec2(${(wide*pitch).toFixed(1)},${(deep*pitch).toFixed(1)});
  vec2 wear=texture2D(trailField,wearUV).rg;
  float px=max(.16,.55*fwidth(ground.x)+.55*fwidth(ground.y));
  float path=wear.r*${(span+2).toFixed(1)}-2.+.95*(tuft-.5)+.55*(speck-.5);
  float trodden=1.-smoothstep(-.34-px,.42+px,path);
  trodden=max(trodden*.96,smoothstep(.34,.80,wear.g+.55*(tuft-.5)+.42*(speck-.5)));
  // Dust, grit and small stones pressed flat by thousands of boots.
  float average=meadowLum(textureLod(stoneMap,stoneUV,9.).rgb),close=1.-smoothstep(10.,55.,away);
  // The scan comes back turned and at two sizes that never fall in step, so
  // that no pattern of paving shows.
  mat2 aside=mat2(.36,.93,-.93,.36);
  float swap=smoothstep(.38,.62,.6*pastureNoise(ground*.61+3.1)+.4*speck);
  float slabs=clamp(mix(meadowLum(stones),meadowLum(texture2D(stoneMap,aside*stoneUV*1.43+.27).rgb),swap)/average,.4,2.1);
  float pebbles=clamp(mix(meadowLum(texture2D(stoneMap,aside*stoneUV*3.7+.4).rgb),meadowLum(texture2D(stoneMap,stoneUV*5.3+.1).rgb),1.-swap)/average,.4,2.1);
  vec3 beaten=mix(vec3(.268,.249,.214),vec3(.392,.374,.335),smoothstep(.2,.8,.5*tuft+.5*fold));
  // Gravel lies thick in some places, dust and worn turf in others.
  float loose=smoothstep(.30,.62,.42*fold+.34*tuft+.24*speck);
  beaten*=mix(1.,pow(slabs,.85),.35+.65*loose)*mix(1.,pow(pebbles,1.05),close*(.55+.45*loose))*(.80+.22*speck+.18*grit);
  float single=smoothstep(1.32,1.75,mix(slabs,pebbles,.5+.4*(grit-.5)))*(.35+.65*loose)*(1.-smoothstep(20.,70.,away));
  beaten=mix(beaten,vec3(.47,.45,.405)*(.74+.4*speck),single*.75);
  beaten=mix(beaten,mix(earth,vec3(meadowLum(earth))*vec3(1.08,1.,.88),.6),.55*smoothstep(.42,.66,broad+.5*(tuft-.5)+.3*(speck-.5)));
  // Trampled grass holds on between the stones.
  float island=smoothstep(.56,.68,.40*tuft+.34*speck+.26*pastureNoise(ground*.83+7.7))*(1.-.7*smoothstep(.6,1.,wear.g));
  beaten=mix(beaten,mix(lawn*1.15,bleached*vec3(.92,.96,1.1),.30),island*.62);
  vec3 albedo=mix(grass,earth,scar*(1.-.45*farField));
  albedo=mix(albedo,vec3(.23,.205,.155)*(.7+.6*tuft),scar*.40*farField);
  albedo=mix(albedo,beaten,trodden);
  // Dark juniper on the slopes below the plateau, spruce further down.
  float scrub=smoothstep(.60,.90,land.r+.24*(tuft-.5)+.16*(fold-.5))*(1.-smoothstep(.30,.46,land.g));
  albedo=mix(albedo,mix(vec3(.022,.037,.017),vec3(.047,.066,.024),tuft),scrub*smoothstep(30.,90.,away));
  albedo=mix(albedo,rockColour,cliff);
  // The last snow lies in the gullies of the east face well into summer.
  float across=ground.y+.3*ground.x+16.*pastureNoise(vec2(hill.y*.021,ground.x*.009))+5.*pastureNoise(vec2(hill.y*.083,ground.y*.02));
  float gully=pastureNoise(vec2(across*.036,hill.y*.0061+5.))-.10*pastureNoise(vec2(across*.13,hill.y*.045))-.09*abs(tuft-.5);
  float snow=smoothstep(.735,.86,gully+.05*(fold-.5))*smoothstep(.75,1.15,vColor.r)*smoothstep(-.15,.35,nHill.x-.35*nHill.z)*smoothstep(-260.,-60.,hill.y)*smoothstep(160.,300.,away);
  albedo=mix(albedo,vec3(.62,.65,.70),snow*.8);
  float relieved=clamp(.36+.66*vColor.b,.42,1.28);
  float cloud=cloudCover(ground)*smoothstep(110.,420.,away);
  diffuseColor.rgb=albedo*relieved*(1.-.52*cloud);
`
export function shadePlateau(mat,w){
  mat.map=w.texture('/ground/grass_ground_diff.ktx2')
  mat.normalMap=w.texture('/ground/grass_ground_nor_gl.ktx2',true)
  mat.normalScale.setScalar(.78)
  const uniforms={
    strawMap:{value:w.texture('/ground/withered_grass_diff.ktx2')},
    stoneMap:{value:w.texture('/road/rocky_trail_diff.ktx2')},
    stoneN:{value:w.texture('/road/rocky_trail_nor_gl.ktx2',true)},
    screeMap:{value:w.texture('/ground/grass_path_3_diff.ktx2')},
    cragMap:{value:w.texture('/ground/marble_cliff_02_diff.ktx2')},
    cragN:{value:w.texture('/ground/marble_cliff_02_nor_gl.ktx2',true)},
    trailField:{value:trailMap(w)},cloudClock:w.lampUniforms?.rainClock,
    heathNoise:{value:weatherField(w)},localLand:{value:coverTexture(w)}
  }
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1,true)
    shadeCanopy(shader,w,.8)
    Object.assign(shader.uniforms,uniforms)
    shader.fragmentShader=declared+cloudShade(true)+shader.fragmentShader
      .replace('#include <map_fragment>',colour)
      .replace('#include <color_fragment>','')
      .replace('#include <normal_fragment_maps>',`
        // The same stones that the colour shows, at the same two sizes.
        float stony=max(scar*(1.-.45*farField),trodden*(1.-.7*island))*(1.-cliff);
        vec3 turfN=mix(texture2D(normalMap,root).xyz,texture2D(normalMap,mat2(.28,-.96,.96,.28)*root*1.9).xyz,.5*near);
        vec3 gravelN=mix(texture2D(stoneN,stoneUV).xyz,texture2D(stoneN,stoneUV*5.3+.1).xyz,.45*close);
        vec3 scan=mix(mix(turfN,gravelN,stony),mix(onFace(cragN,bedP,k),onFace(cragN,fineP,k),.5*near),cliff)*2.-1.;
        scan.xy*=normalScale*(1.+.35*stony+.3*near);
        normal=normalize(tbn*scan);
      `)
  }
}
