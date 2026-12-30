import {whole} from '../steps.js'
import {isScan,scanMap} from '../surfaceFiles.js'
import {steppeRelief,shadeSteppe} from './steppe.js';
import {shadeRavine} from './ravine.js';
import {shadePass} from './parang.js';
import {gorgeHeight} from './bicaz.js';
import * as T from 'three';
import {receiveLamps} from './lamps.js';
import {shadeHighlands,highlandMaterials} from './highlands.js';
import {shadePastures} from './pasture.js';
import {homesteads} from './marisel.js';
import {meadow} from './paddocks.js';
import {torrent} from './torrent.js';
import {shadeCanopy} from './canopy.js';
import {passSites} from './passSites.js'
import {forestMaterials,forestFloor} from './forestFloor.js';
import {reflectionLayer} from './probe.js';
import {stitchTiles} from './tileEdges.js';
import {terrainVisibility} from './terrainVisibility.js';
import {liaisonLength} from '../liaison.js';
import {controlArea} from './controlArea.js';
import {circuitLand} from './circuitLand.js';
import {yardSurface} from './yardSurface.js';
import {creekCourse,cutting,forestSites,oppositeBank} from './cindrel.js';
import {aprons,builtUp,inTown,openGround} from './sighisoara/relief.js';
import {snowGround} from './winter/snowGround.js';
import {damGround} from './vidraru/ground.js';
import {fine} from './vidraru/sites.js';
import {lakeAndRivers} from './vidraru/water.js';
import {shadeSlopes} from './vidraru/slopes.js';
import {plateauGround,shadePlateau,fine as plateauFine} from './bucegi/plateau.js';
import {cityGround,shadeAutumn,fine as cityFine} from './poiana/ground.js';
import { clamp, geometry, mix, noise, smooth } from './core.js';

const size=48;
const key=(ix,iz)=>ix*32768+iz;

// A smooth broad height field follows the whole alignment. At the road bed we
// project onto the closest segment, even when two hairpins share the same hill.
function surface(w) {
  const {track,alpine,forest,survey}=w;
  const samples=[],cells=new Map(),lattice=new Map();
  const margin=track.circuit?0:track.layby?100:liaisonLength+26;
  const stride=track.circuit?2:4;
  const end=track.length+margin+(track.circuit?stride:12);
  for(let s=-margin;s<end;s+=stride)samples.push(track.sample(s));
  const pad=track.width*.5;
  const winter=track.winter;
  const apron=winter?aprons(track,margin+12):null;
  if(winter)for(const a of samples)a.lift=a.y-survey(a.x,a.z);
  const valley=forest&&track.bridge?oppositeBank(track):null;
  const plateau=track.id==='apuseni'&&!track.layby;
  function coarse(i,j) {
    const k=key(i,j);
    let p=lattice.get(k);
    if(p)return p;
    const x=i*size,z=j*size;
    let min=Infinity,meanX=0,meanY=0,meanZ=0,lift=0,weight=0;
    for(let n=0;n<samples.length;n+=3){
      const a=samples[n],dx=a.x-x,dz=a.z-z,d=dx*dx+dz*dz;
      min=Math.min(min,d);
      const q=1/(d+2500);
      const wt=q*q;
      meanX+=a.x*wt;meanY+=a.y*wt;meanZ+=a.z*wt;weight+=wt;
      if(winter)lift+=a.lift*wt;
    }
    p={x:meanX/weight,y:meanY/weight,z:meanZ/weight,d:Math.sqrt(min),lift:lift/weight};
    lattice.set(k,p);
    return p;
  }
  function nearby(i,j) {
    const k=key(i,j);
    if(cells.has(k))return cells.get(k);
    const x=(i+.5)*16,z=(j+.5)*16,segments=[];
    let min=Infinity;
    for(let n=0;n<samples.length;n++){
      const a=samples[n],d=(a.x-x)**2+(a.z-z)**2;
      if(d<min)min=d;
    }
    const cut=(Math.sqrt(min)+(alpine||w.pass?57:28))**2;
    for(let n=0;n<samples.length-1;n++){
      const a=samples[n],d=(a.x-x)**2+(a.z-z)**2;
      if(d<cut)segments.push(n);
    }
    cells.set(k,segments);
    return segments;
  }
  // Every point of the ground asks several times, so the road is also held in
  // plain arrays and the last answer is kept.
  const roadX=Float64Array.from(samples,p=>p.x),roadZ=Float64Array.from(samples,p=>p.z);
  let atX=NaN,atZ=NaN,last;
  function nearest(x,z){
    if(x===atX&&z===atZ)return last;
    atX=x;atZ=z;
    return last=search(x,z);
  }
  function search(x,z){
    let best=Infinity,t=0,m=0;
    const list=nearby(Math.floor(x/16),Math.floor(z/16));
    for(let k=0;k<list.length;k++){
      const n=list[k],ax=roadX[n],az=roadZ[n],dx=roadX[n+1]-ax,dz=roadZ[n+1]-az;
      const frac=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1));
      const d=(x-ax-frac*dx)**2+(z-az-frac*dz)**2;
      if(d<best){best=d;m=n;t=frac;}
    }
    const a=samples[m],b=samples[m+1];
    const dx=x-mix(a.x,b.x,t),dz=z-mix(a.z,b.z,t);
    const d=Math.sqrt(best),lateral=(dx*(a.z-b.z)+dz*(b.x-a.x))<0?-d:d;
    return {d,dx,dz,lateral,y:mix(a.y,b.y,t)+mix(a.bank||0,b.bank||0,t)*lateral,s:-margin+(m+t)*stride};
  }
  function range(x,z) {
    if(!alpine){
      // The rolling open ground has a much lower amplitude of fine relief
      // than the cirques on the mountain stage.
      const fold=noise(x*.016+.46*z*.01,z*.012)-.5;
      if(w.steppe)return steppeRelief(w,x,z,survey(x,z),fold);
      return survey(x,z)+3.6*fold+1.6*(noise(x*.044,z*.053)-.5);
    }
    if(survey.incise)return survey(x,z)+survey.incise(x,z);
    // Break the regular grid into short folds and long runoff gullies.
    // The survey sets the large slopes and the absolute valley depth.
    const east=x+32*noise(x*.004,z*.003);
    const spine=noise(east*.009+z*.007,z*.024);
    const ribs=1-2*Math.abs(spine-.48);
    const ridge=noise(x*.015-z*.012,z*.014);
    const scree=noise(x*.065,z*.065);
    const relief=survey(x,z);
    const high=smooth(40,460,relief);
    const teeth=1-Math.abs(2*noise(east*.022-z*.015,z*.013+7)-1);
    return relief+(ribs-.59)*(9+31*high)+(ridge-.5)*(7+12*high)+
      (scree-.5)*(3.2+6*high)+(teeth-.59)*high*32;
  }
  // Fit the natural hillside to nearby lengths of road, including the
  // return side of a switchback. Blending each length by a smooth kernel
  // avoids a sudden drop where the closest piece of road changes.
  function hillside(x,z,dist) {
    const reach=dist+31,limit=reach*reach;
    let height=0,weight=0;
    for(const n of nearby(Math.floor(x/16),Math.floor(z/16))){
      const a=samples[n],dx=x-a.x,dz=z-a.z;
      const r2=dx*dx+dz*dz;
      if(r2>=limit)continue;
      const q=1-r2/limit;
      const wt=q*q*q/((r2+55)*(r2+55));
      const up=w.pass?-.46*dx-.183*dz:.72*dx-.284*dz;
      height+=wt*(a.y+up);
      weight+=wt;
    }
    return height/weight;
  }
  // Level ground on both sides of a street, taken from every length of road
  // nearby so that it stays whole inside a hairpin.
  const side={y:0,apron:0,town:0};
  const kerbs=winter?samples.map((a,n)=>{
    const s=-margin+n*stride;
    return {y:a.y,co:Math.cos(a.heading),si:Math.sin(a.heading),left:apron(s,false),right:apron(s,true),town:inTown(s)};
  }):null;
  function kerbside(x,z,dist){
    const reach=dist+30,limit=reach*reach,list=nearby(Math.floor(x/16),Math.floor(z/16));
    let height=0,level=0,town=0,weight=0;
    for(let k=0;k<list.length;k++){
      const n=list[k],dx=x-roadX[n],dz=z-roadZ[n],r2=dx*dx+dz*dz;
      if(r2>=limit)continue;
      const q=1-r2/limit,wt=q*q*q/((r2+9)*(r2+9)),a=kerbs[n];
      height+=wt*a.y;level+=wt*(dx*a.co+dz*a.si>0?a.right:a.left);town+=wt*a.town;weight+=wt;
    }
    side.y=height/weight;side.apron=level/weight;side.town=town/weight;
    return side;
  }
  function winterGround(x,z){
    const natural=survey(x,z)+openGround(x,z)*(1-(w.builtUp?.(x,z)??0));
    if(w.farFromRoad(x,z))return natural;
    const i=Math.floor(x/size),j=Math.floor(z/size),u=x/size-i,v=z/size-j;
    const a=coarse(i,j),b=coarse(i+1,j),c=coarse(i,j+1),d=coarse(i+1,j+1);
    const approx=mix(mix(a.d,b.d,u),mix(c.d,d.d,u),v);
    const h=natural+mix(mix(a.lift,b.lift,u),mix(c.lift,d.lift,u),v)*(1-smooth(70,330,approx));
    if(approx>=110)return h;
    const close=nearest(x,z),edge=close.d-pad;
    if(edge>=46)return h;
    const {y,apron:level,town}=kerbside(x,z,close.d);
    // Outside town a shallow ditch runs beside the track.
    const ditch=(1-town)*(.2*smooth(1.2,2.6,edge)*(1-smooth(3,5.6,edge))-.16*smooth(2.6,6,edge));
    // A higher bank is cut back further, so none is steeper than snow can lie.
    const cut=clamp(4+2.6*Math.abs(h-y),11,42);
    const flat=mix(y+.055*town-ditch,h,smooth(level,level+mix(cut,17,town),edge));
    return mix(close.y-.095,flat,smooth(1.5,2.5,edge));
  }
  function approach(x,z){
    if(w.farFromRoad(x,z))return Infinity;
    const i=Math.floor(x/size),j=Math.floor(z/size),u=x/size-i,v=z/size-j;
    const a=coarse(i,j),b=coarse(i+1,j),c=coarse(i,j+1),d=coarse(i+1,j+1);
    return mix(mix(a.d,b.d,u),mix(c.d,d.d,u),v);
  }
  const shaped=track.dam?damGround:w.bucegi?plateauGround:w.poiana?cityGround:null;
  const gorge=shaped?w.valley=shaped({track,survey,samples,stride,margin,nearby,approach,pad}):null;
  function elevation(x,z) {
    if(winter)return winterGround(x,z);
    if(gorge)return gorge.elevation(x,z);
    if(survey&&w.farFromRoad(x,z))return range(x,z);
    const i=Math.floor(x/size),j=Math.floor(z/size),u=x/size-i,v=z/size-j;
    const a=coarse(i,j),b=coarse(i+1,j),c=coarse(i,j+1),d=coarse(i+1,j+1);
    const approx=mix(mix(a.d,b.d,u),mix(c.d,d.d,u),v);
    const close=approx<100?nearest(x,z):null;
    // The survey ends outside the circuit. Fade to the lattice before
    // its boundary so neither side of the valley gains a step there.
    const dist=!close?approx:track.circuit?mix(close.d,approx,smooth(50,100,approx)):close.d;
    const edge=dist-pad;
    const t=mix(mix(a.y,b.y,u),mix(c.y,d.y,u),v);
    const offset=x-mix(mix(a.x,b.x,u),mix(c.x,d.x,u),v);
    const rock=noise(.117*x,.117*z)-.5;
    const irregular=noise(.031*x+22,.031*z)-.5;
    const low=noise(.008*x+51,.008*z)-.5;
    const ridge=noise(.002*x,.002*z)-.5;
    let h=t;
    if(alpine) {
      // The road cuts an east-facing wall above a broad glacial valley.
      h+=Math.max(-205,Math.min(245,.66*offset));
      h+=(ridge*134+low*87+irregular*21+rock*4)*smooth(4,170,dist);
      h+=Math.abs(offset)*.16*smooth(95,480,Math.abs(offset));
      if(survey){
        const e=range(x,z);
        const along=mix(mix(a.z,b.z,u),mix(c.z,d.z,u),v);
        const bias=t-survey(x-offset,along);
        const contoured=e+bias*(1-smooth(88,341,dist));
        h=mix(h,contoured,smooth(24,128,dist));
        if(close&&dist<77&&edge>1.92){
          const plane=hillside(x,z,dist);
          const seam=1-Math.abs(2*noise(.089*x-.11*z,.077*z+.014*x)-1);
          const ripple=rock*2.83+(seam-.57)*1.32+irregular*6.6+low*8.46;
          const frame=plane+ripple*smooth(4,26,dist);
          h=mix(frame,h,smooth(14,77,dist));
        }
      }
    } else if(w.pass&&survey){
      // The road climbs the west wall of the hollow. Keep the long folds
      // from the DEM, feathering only the height error along the road.
      const along=mix(mix(a.z,b.z,u),mix(c.z,d.z,u),v);
      h=range(x,z)+(t-survey(x-offset,along))*(1-smooth(78,301,dist));
      // Shallow drainage cuts continue across the moor beyond the
      // sub-metre triangles at the verge. Wind them down the fall line.
      if(dist>23&&dist<1200){
        const east=.931*x+.366*z,north=.931*z-.366*x;
        const channel=1-Math.abs(2*noise(.0081*east+.16*irregular,.0227*north+.57*low)-1);
        const shale=noise(.058*east-.34*low,.078*north+channel*.238);
        const groove=6.9*low+3.1*irregular+(.5-shale)*1.03-3.78*channel**4;
        h+=groove*smooth(23,98,dist)*(1-smooth(507,1200,dist));
      }
      if(close&&dist<79&&edge>1.49){
        const spur=rock*1.17+irregular*4.85+low*8.34;
        const plane=hillside(x,z,dist)+spur*smooth(4,25,dist);
        h=mix(plane,h,smooth(17,79,dist));
      }
    } else if(survey){
      const pasture=t+(ridge*23+low*26+irregular*6.4+rock*.95)*smooth(4,67,dist);
      h=w.steppe?mix(t+.18*(pasture-t),range(x,z),smooth(14,101,dist)):
        mix(pasture,range(x,z),smooth(18,114,dist));
      if(plateau&&offset<0&&dist<97){
        const weight=meadow(z)*smooth(0,14,-offset)*(1-smooth(53,97,dist));
        const fall=(.18+.09*low+.055*irregular)*Math.max(0,dist-pad-2);
        h=mix(h,Math.min(h,t-fall+1.86*irregular),weight);
      }
    } else if(track.circuit){
      // Smooth rises on the drilling plateau, a much steeper mountain
      // backdrop above the flat factory yards on the edge of Brașov.
      if(w.gravel){
        h+=(ridge*69+low*39+irregular*9+rock*1.1)*smooth(17,145,dist);
        h+=smooth(78,455,dist)*(55+67*ridge);
      }else{
        const east=x+32*noise(.0041*x-.003*z,.0063*z+.001*x);
        const north=z+23*noise(.0032*x+.005*z,.004*x-.006*z);
        const spur=1.-Math.abs(2*noise(.0067*east+.0027*north,.0058*north-.002*east+7)-1);
        const fold=noise(.014*north+.008*east,.011*east-.007*north);
        h+=smooth(34,136,dist)*(low*15+irregular*3+rock*.73);
        h+=smooth(113,587,dist)*(122+122*ridge+67*low+spur*39+fold*25);
      }
    } else {
      h+=(ridge*63+low*(forest?48:32)+irregular*(forest?12:5)+rock*(forest?2.8:.65))*smooth(2,115,dist);
      h+=smooth(70,530,dist)*(forest?105:65);
      if(valley)h=valley(x,z,h);
    }
    if(close&&w.gorge)return gorgeHeight(close,h,edge,rock,irregular,low);
    if(!close||edge>=49)return h;
    // At 1.5 m pitch the diagonal of a triangle can reach well into the
    // graded verge. Leave enough clearance for the finer shoulder mesh.
    const q=Math.max(0,edge-(alpine?2.02:w.creek?1.83:1.55));
    const side=clamp((close.dx-close.dz*.46)/Math.max(.5,dist)*1.45,-1,1);
    let local=close.y-.095;
    if(w.pass){
      const slope=clamp((-close.dx-.4*close.dz)/Math.max(.5,dist)*1.23,-1,1);
      const lip=Math.max(0,edge-1.94);
      const stone=smooth(2,9,lip)*(1.09*rock+2.56*irregular+3.46*low);
      local+=lip*slope*(slope>0?.613:.5)+stone;
      return mix(local,h,smooth(3.21,13.3,edge));
    }
    if(alpine) {
      const wall=side*(side>0?1.02:.78)+.07;
      local+=q*wall+smooth(0,7,q)*(1.7*rock+irregular*3.6+low*4.8);
      if(track.gallery&&close.lateral>0){
        const [start,end]=track.gallery;
        const span=smooth(-6,-1,Math.min(close.s-start,end-close.s));
        if(span>0){
          const mixBack=smooth(7.21,10.22,dist);
          const outer=Math.max(local,close.y+5.73+1.23*rock+irregular);
          local=mix(local,mix(close.y-.23,outer,mixBack),span*(1-smooth(11,16,dist)));
        }
      }
      // Rejoin a continuous height field before the halfway point between
      // nearby switchbacks, even in the middle of a tight hairpin.
      if(survey){
        const bank=mix(local,h,smooth(3.13,13.2,edge));
        if(!survey.incise||q<.11)return bank;
        // Two sets of dipping fractures. Narrow ribs are most pronounced
        // in the rock cut. Scree softens the transition onto the valley floor.
        const tilt=bank-.26*x+.11*z;
        const axis=.73*z+.46*x;
        const sheet=noise(tilt*.46+low,axis*.229+irregular);
        const block=noise(tilt*.18+.59*sheet,axis*.62+.48*irregular);
        const crack=noise(tilt*1.14+.27*block,axis*1.47+.86*sheet);
        const shale=(sheet-.48)*1.26+(block-.5)*.81+(crack-.53)*.48;
        const plane=1-Math.abs(2*sheet-1);
        const rib=smooth(.6,.81,plane)-.26;
        const shelter=.61+.46*side;
        const weight=smooth(.18,3.8,q)*(1-smooth(21,46,q));
        const strength=1.16+.84*noise(x*.046,z*.038);
        const outcrop=shale+.71*rib+.52*(smooth(.44,.55,block)-.5);
        return bank+outcrop*weight*shelter*strength;
      }
    } else if(track.circuit){
      // Return to a single continuous height field before the bisector
      // between two hairpins, even with opposite road cambers.
      const bank=w.gravel?.04+.19*irregular+.12*low:.025+.09*irregular;
      const lip=w.gravel?.19:.09;
      local+=q*bank+smooth(0,3,q)*(lip*rock+lip*irregular)-lip*smooth(.1,1.8,q);
      return mix(local,h,smooth(1.7,w.gravel?23:18,edge));
    } else if(forest){
      local+=q*(.15+.68*irregular+.72*low)+smooth(0,3,q)*(.72*rock+irregular*1.6)-.18*smooth(.1,1,q);
      if(w.creek){
        const slope=cutting(close.s,close.lateral,q);
        local+=slope*(.9+.34*irregular)+.37*smooth(.1,1.3,slope)*rock;
        const fade=smooth(12,48,edge);
        return mix(local,h,fade);
      }
    } else {
      local+=q*(.02+.14*low+.10*irregular)+smooth(0,3,q)*(.16*rock+.46*irregular)-.24*smooth(.1,1,q);
      if(plateau&&close.lateral<0)local-=q*.19*meadow(z);
    }
    return mix(local,h,smooth(alpine?8:6,49,edge));
  }
  return {elevation,nearest,coarse};
}

// Each stage owns its in-memory textures. The loader reuses the same image
// when both the ground and freestanding boulders need the same rock surface.
function stageTextures(w,material){
  const textures=new Map();
  const loader=new T.TextureLoader(w.loader);
  material.addEventListener('dispose',()=>{
    for(const tex of textures.values())tex.dispose();
    textures.clear();
  });
  w.texture=(url,data=false)=>{
    if(textures.has(url))return textures.get(url);
    const tex=isScan(url)?scanMap(url,w.loader):
      globalThis.document?.createElementNS ? loader.load(url) : new T.Texture();
    if(!data)tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=4;
    textures.set(url,tex);
    return tex;
  };
}

function* turfMaterial(w) {
  // Snow takes as much light from the sky as from the sun. Shade it the
  // same way as the road, so the two meet without a step in brightness.
  const mat=w.track.winter?new T.MeshStandardMaterial({vertexColors:true,roughness:.95,metalness:0}):
    new T.MeshLambertMaterial({vertexColors:true});
  stageTextures(w,mat);
  if(w.track.winter){
    yield* snowGround(mat,w);
    return mat;
  }
  if(w.pass){
    shadePass(mat,w);
    return mat;
  }
  if(w.gorge){
    shadeRavine(mat,w);
    return mat;
  }
  if(w.dam){
    shadeSlopes(mat,w);
    return mat;
  }
  if(w.bucegi){
    shadePlateau(mat,w);
    return mat;
  }
  if(w.poiana){
    shadeAutumn(mat,w);
    return mat;
  }
  if(w.steppe){
    shadeSteppe(mat,w);
    return mat;
  }
  if(w.survey&&!w.alpine){
    shadePastures(mat,w);
    return mat;
  }
  const cliff=w.forest?w.texture('/ground/mossy_rock_diff.ktx2'):w.texture('/ground/cliff_side_diff.ktx2');
  const cliffN=w.forest?w.texture('/ground/mossy_rock_nor_gl.ktx2',true):w.texture('/ground/cliff_side_nor_gl.ktx2',true);
  const turf=w.forest?null:w.texture('/ground/aerial_grass_rock_diff.ktx2');
  const soil=w.forest?forestMaterials(w):null;
  const highlands=w.survey?highlandMaterials(w):null;
  const apron=yardSurface(w);
  mat.map=w.forest ? w.texture('/ground/leaves_forest_ground_diff.ktx2')
    : w.alpine ? turf : w.texture('/ground/grass_ground_diff.ktx2');
  mat.normalMap=w.forest ? w.texture('/ground/leaves_forest_ground_nor_gl.ktx2',true)
    : w.alpine ? w.texture('/ground/aerial_grass_rock_nor_gl.ktx2',true)
    : w.texture('/ground/grass_ground_nor_gl.ktx2',true);
  mat.normalScale.setScalar(.81);
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1,true);
    shadeCanopy(shader,w);
    apron?.add(shader);
    Object.assign(shader.uniforms,{
      bedrock:{value:cliff},bedrockNormal:{value:cliffN},meadow:{value:turf},
      tintGround:{value:w.forest?new T.Vector3(.69,.75,.66):w.alpine?new T.Vector3(1.13,1.31,1.35):
        w.gravel?new T.Vector3(1.69,1.49,.97):new T.Vector3(1.23,1.56,1.24)}
    });
    if(highlands)return shadeHighlands(shader,w,highlands);
    if(soil)return forestFloor(shader,soil);
    shader.fragmentShader=`
      uniform sampler2D bedrock;
      uniform sampler2D bedrockNormal;
      uniform sampler2D meadow;
      uniform vec3 tintGround;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      // The vertex attributes encode rock exposure, vegetation and occlusion.
      vec2 groundUV=vMapUv;
      vec2 macroUV=mat2(.78,-.63,.63,.78)*groundUV*.23;
      vec3 macroTint=texture2D(meadow,macroUV).rgb;
      vec2 rockUV=groundUV*.73+macroTint.rg*.051;
      vec3 rockBase=texture2D(bedrock,rockUV).rgb;
      vec3 grassBase=texture2D(map,groundUV).rgb;
      float stone=smoothstep(.22,.78,vColor.r+.74*(macroTint.g-.13)+.29*(grassBase.r-.23));
      vec3 grassTint=mix(vec3(.79,1.04,.89),vec3(1.23,.99,.81),vColor.g);
      vec3 grass=grassBase*tintGround*grassTint;
      grass*=.72+macroTint.g*2.18;
      float strata=dot(rockBase,vec3(.31,.52,.17));
      vec3 granite=mix(vec3(strata),rockBase,.16)*vec3(.95,1.05,1.14)*(.82+macroTint.r*1.35);
      diffuseColor.rgb*=mix(grass,granite,stone)*vColor.b;
      ${apron?.finish||''}
    `).replace('#include <color_fragment>','').replace('#include <normal_fragment_maps>',`
      vec3 surfaceN=mix(texture2D(normalMap,groundUV).xyz,texture2D(bedrockNormal,rockUV).xyz,stone)*2.-1.;
      ${apron?.normal||''}
      surfaceN.xy*=normalScale;
      normal=normalize(tbn*surfaceN);
    `);
  };
  mat.customProgramCacheKey=()=>apron?w.track.id:w.survey?'carpathian-hills':w.forest?'mossy-cut':'lowland';
  return mat;
}

// A much coarser copy of the same relief goes in the glass and clear coat.
// Retain the silhouette, sun-facing slopes and local fog without running the
// full ground shader in the six directions of every reflection capture.
function* reflectedHills(w,tiles,groundMesh,visibility){
  if(w.track.layby)return;
  const material=new T.MeshLambertMaterial({vertexColors:true});
  const regions=new Map(),patches=new Map();
  const meadow=new T.Color(w.track.winter?0xc3c8d2:w.lush?0x414c2c:w.forest?0x3e3826:w.poiana?0x5a4522:w.alpine||w.bucegi?0x605e35:0x857a3c);
  const crag=new T.Color(w.track.winter?0x8d8a8c:w.alpine?0x626568:w.bucegi?0x8f897c:0x535046);
  const paint=new T.Color();
  const count=t=>Math.max(1,t.n/4);
  for(const t of tiles.values()){
    const {i,j,h,n}=t;
    if(!w.survey&&n<=2)continue;
    yield;
    const grid=count(t),step=size/grid,stride=n/grid;
    const region=key(Math.floor(i/16),Math.floor(j/16));
    if(!regions.has(region))regions.set(region,{pos:[],idx:[],col:[],norm:[]});
    const batch=regions.get(region),{pos,col,norm}=batch,base=pos.length/3;
    const surface=groundMesh.get(key(i,j)),normal=surface.batch.norm;
    patches.set(key(i,j),{i,j,base,batch,n:grid});
    for(let b=0;b<=grid;b++)for(let a=0;a<=grid;a++){
      const x=i*size+a*step,z=j*size+b*step;
      const k=(a+b*(n+1))*stride;
      let y=h[k];
      // Collapse T junctions to their actual coarser edge.
      if((!a||a===grid)!==(!b||b===grid)){
        const side=!a||a===grid;
        const other=tiles.get(key(i+(side?(a?1:-1):0),j+(side?0:(b?1:-1))));
        if(other&&count(other)<grid){
          const ratio=grid/count(other),offset=(side?b:a)%ratio;
          const along=stride*(side?n+1:1);
          y=mix(h[k-offset*along],h[k+(ratio-offset)*along],offset/ratio);
        }
      }
      // Reuse the main relief's light direction at every common vertex.
      const m=(surface.base+k)*3;
      norm.push(normal[m],normal[m+1],normal[m+2]);
      const slope=Math.hypot(normal[m],normal[m+2])/normal[m+1];
      paint.copy(meadow).lerp(crag,smooth(.3,.96,slope));
      paint.multiplyScalar(.63+.43*noise(x*.047,z*.047));
      pos.push(x,y-.07,z);
      col.push(paint.r,paint.g,paint.b);
    }
  }
  yield;
  stitchTiles(patches,key,visibility?.reflection);
  for(const {pos,idx,col,norm,ranges} of regions.values()){
    yield;
    const o=new T.Mesh(geometry(pos,idx,col,null,norm),material);
    o.name='Slope reflection';
    o.layers.set(reflectionLayer);
    visibility?.add(o,ranges);
    w.put(o,w.survey?4600:245,true);
  }
}

export const makeGround=whole(groundSteps);
export function* groundSteps(w) {
  const {track,alpine,forest}=w;
  w.gorge=track.id==='bicaz';
  w.pass=track.id==='transalpina';
  w.steppe=track.id==='dobrogea';
  w.dam=!!track.dam;
  w.bucegi=track.id==='costila';
  w.poiana=track.id==='poiana';
  // Deep green valleys: the same humid planting, on limestone or on schist.
  w.lush=w.gorge||w.dam;
  if(w.steppe)w.waterLevel=.91-track.startAltitude;
  if(track.winter)w.builtUp=builtUp(w.survey);
  const model=surface(w),tiles=new Map(),batches=new Map();
  w.nearest=model.nearest;
  if(track.circuit)w.plots=circuitLand(w,model);
  const control=track.layby||track.circuit?null:controlArea(track);
  if(control){
    w.control=control;
    control.clear=(x,z,margin=0)=>control.nearby(x,z)&&control.extent(model.nearest(x,z))<margin;
  }
  const plateau=track.id==='apuseni'&&!track.layby;
  if((forest||w.gorge)&&track.bridge){
    w.creek=creekCourse(track);
    if(forest)w.plots=forestSites(track);
  }
  const {creek}=w;
  // Only the waterline and level pads need the finest mesh. Carve the
  // wider valley into its coarser neighbours as well, including tile seams.
  const channelTiles=new Set(),details=new Set(),rapids=new Set(),built=new Set();
  function cover(set,p,span){
    for(let i=Math.floor((p.x-span)/size);i<=Math.floor((p.x+span)/size);i++)
      for(let j=Math.floor((p.z-span)/size);j<=Math.floor((p.z+span)/size);j++)
        set.add(key(i,j));
  }
  for(const p of track.circuit?[]:w.plots?.sites||[]){
    cover(details,p,p.kind==='stack'?7:12);
  }
  if(control)for(const d of [0,track.length])cover(details,track.sample(d),26);
  for(const bay of control?.bays||[])cover(details,bay,19);
  // The mouths of the tunnels and the ends of the bridges and the dam.
  for(const {from,to} of [...track.tunnels||[],...track.spans||[]])for(const s of [from,to])cover(details,track.sample(s),9);
  if(track.winter)for(let s=1760;s<track.length+140;s+=12)cover(details,track.sample(s),11);
  if(track.dam)for(const [x,z] of fine)cover(built,{x,z},17);
  if(w.bucegi||w.poiana)for(const [x,z,r] of w.poiana?cityFine:plateauFine)cover(r<17?details:built,{x,z},r);
  if(track.falls){
    w.cascade=torrent(track);
    for(let i=0;i<w.cascade.rows.length;i+=13){
      cover(rapids,w.cascade.rows[i].center,5);
    }
  }
  // Only the yards and approaches to gates need a tighter grid.
  w.farFromRoad=()=>false;
  const hamlet=plateau?w.hamlet=homesteads(track,model.elevation):null;
  if(w.pass){
    w.plots=passSites(track,model.elevation)
    for(const site of w.plots.sites)cover(details,site,19)
  }
  if(hamlet)for(const p of hamlet.sites){
    cover(details,p,12);
    if(p.present)cover(details,p.entry,9);
  }
  if(creek)for(const p of creek.rows){
    cover(channelTiles,p,25);
    cover(details,p,6.6);
  }
  function elevation(x,z){
    let h=model.elevation(x,z);
    if(track.circuit)return w.plots.level(x,z,h);
    if(control)h=control.grade(x,z,h,model.nearest);
    if(w.pass)return w.plots.level(x,z,h)
    if(w.cascade)return w.cascade.carve(x,z,h);
    if(hamlet&&hamlet.near(x,z))return hamlet.height(x,z,h,model.nearest(x,z));
    if(!creek)return h;
    const stream=channelTiles.has(key(Math.floor(x/size),Math.floor(z/size)));
    if(!stream&&!w.plots?.clear(x,z,5))return h;
    const road=model.nearest(x,z);
    if(w.plots)h=w.plots.height(x,z,h,road);
    return stream?creek.channel(x,z,h,road):h;
  }
  const max=w.survey?3590:alpine?1110:forest?385:785;
  const material=w.groundMaterial=yield* turfMaterial(w);
  const from=track.sample(0);
  let minX=from.x,maxX=from.x,minZ=from.z,maxZ=from.z;
  const outer=track.circuit?0:track.layby?80:liaisonLength+6;
  for(let s=-outer;s<track.length+outer+20;s+=12){
    const p=track.sample(s);
    minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
    minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z);
  }
  const distanceToBounds=(x,z)=>Math.max(minX-x,x-maxX,minZ-z,z-maxZ);
  w.farFromRoad=(x,z)=>distanceToBounds(x,z)>342;
  for(let i=Math.floor((minX-max)/size);i<(maxX+max)/size;i++){
    yield;
    for(let j=Math.floor((minZ-max)/size);j<(maxZ+max)/size;j++){
      const bounds=distanceToBounds((i+.5)*size,(j+.5)*size);
      const d=w.survey&&bounds>370?bounds:model.coarse(i+.5,j+.5).d;
      if(d>max)continue;
      const relief=alpine&&w.survey?.incise||w.pass||w.dam||w.bucegi||w.poiana;
      const ridge=track.circuit&&d<682;
      const n=rapids.has(key(i,j))?128:details.has(key(i,j))||relief&&d<27?64:d<48||built.has(key(i,j))?32:d<86?16:ridge&&d<348?8:ridge?4:d<(relief?612:164)?8:
        d<(relief?1675:w.survey?615:327)?4:d<(relief?2580:2070)?2:1;
      tiles.set(key(i,j),{i,j,n,step:size/n,h:new Float32Array((n+1)*(n+1))});
    }
  }
  for(const t of tiles.values()){
    yield;
    const {i,j,n,step,h}=t;
    for(let b=0;b<=n;b++)for(let a=0;a<=n;a++){
      h[a+b*(n+1)]=elevation(i*size+a*step,j*size+b*step);
    }
  }
  function ground(x,z){
    const i=Math.floor(x/size),j=Math.floor(z/size),t=tiles.get(key(i,j));
    if(!t)return elevation(x,z);
    const {h,n,step}=t;
    const a=(x-i*size)/step,b=(z-j*size)/step;
    const x0=Math.min(n-1,Math.floor(a)),z0=Math.min(n-1,Math.floor(b));
    const u=a-x0,v=b-z0,k=x0+(n+1)*z0;
    return u+v<=1?h[k]*(1-u-v)+h[k+1]*u+h[k+n+1]*v:
      h[k+n+2]*(u+v-1)+h[k+1]*(1-v)+h[k+n+1]*(1-u);
  }
  // Finish all height adjustments before deriving a single vertex normal.
  // A central difference can reach across two tiles at a corner.
  for(const t of tiles.values()){
    const {i,j,n,h}=t;
    for(const [di,dj] of [[-1,0],[1,0],[0,-1],[0,1]]){
      const other=tiles.get(key(i+di,j+dj));
      if(!other||other.n>=n)continue;
      const ratio=n/other.n;
      const start=(di===1?n:0)+(dj===1?n*(n+1):0),stride=di?n+1:1;
      for(let k=1;k<n;k++)if(k%ratio){
        const p=start+stride*(k-k%ratio);
        h[start+stride*k]=mix(h[p],h[p+stride*ratio],(k%ratio)/ratio);
      }
    }
  }
  const patches=new Map();
  for(const t of tiles.values()){
    yield;
    const {i,j,n,step,h}=t;
    const block=n===1?22:n===2?12:n>=64?2:5;
    const id=key(Math.floor(i/block),Math.floor(j/block))+block*1e8;
    if(!batches.has(id))batches.set(id,{pos:[],idx:[],col:[],uv:[],norm:[],yard:[],pad:[]});
    const batch=batches.get(id),{pos,col,uv,norm,yard}=batch,base=pos.length/3;
    patches.set(key(i,j),{i,j,n,base,batch});
    for(let b=0;b<=n;b++)for(let a=0;a<=n;a++){
      const k=a+(n+1)*b,x=i*size+a*step,z=j*size+b*step;
      // Sample at the finest spacing touching the point on both sides.
      // This also keeps rock exposure, grass and ambient shade continuous.
      const di=a===0?-1:a===n?1:0,dj=b===0?-1:b===n?1:0;
      let span=step;
      if(di)span=Math.min(span,tiles.get(key(i+di,j))?.step??span);
      if(dj)span=Math.min(span,tiles.get(key(i,j+dj))?.step??span);
      if(di&&dj)span=Math.min(span,tiles.get(key(i+di,j+dj))?.step??span);
      const edge=di||dj;
      const left=edge?ground(x-span,z):h[k-1],right=edge?ground(x+span,z):h[k+1];
      const back=edge?ground(x,z-span):h[k-n-1],front=edge?ground(x,z+span):h[k+n+1];
      const dx=(right-left)/(2*span),dz=(front-back)/(2*span);
      const slope=Math.sqrt(dx*dx+dz*dz);
      const inv=1/Math.sqrt(1+slope*slope);
      norm.push(-dx*inv,inv,-dz*inv);
      let patch=noise(x*.033,z*.033);
      if(w.cascade){
        const water=w.cascade.relative(x,z);
        if(water){
          const local=1-smooth(water.width+.42,water.width+3.46,Math.abs(water.cross));
          const gap=smooth(5.05,6.45,Math.abs(water.u))*smooth(-45,-31,water.u)*(1-smooth(63,80,water.u));
          patch-=1.88*local*gap;
        }
      }
      if(w.steppe)patch=span<=6?Math.min(14,model.nearest(x,z).d):14;
      else if(track.winter)patch=w.farFromRoad(x,z)?9:Math.min(9,model.nearest(x,z).d-track.width/2);
      else if(w.pass)patch=w.plots.trailDistance(x,z);
      else if(w.dam)patch=+w.valley.byShore(x,z);
      else if(track.circuit)patch=.54*patch+.46*noise(.017*x+.006*z,.012*z-.008*x);
      else if(!forest&&!alpine&&!w.lush)patch=.2*patch+.8*noise(Math.floor((x+.4*z)/27),Math.floor((z-.4*x)/73));
      const stone=w.survey?slope:smooth(alpine?.47:.38,alpine?1.07:.95,slope+.45*(noise(.13*x,.13*z)-.5));
      let lum=(.79+.41*noise(x*.11,z*.11))*(.82+.37*noise(x*.011,z*.011));
      if((alpine||w.pass||w.lush||w.bucegi||w.poiana)&&span<3&&slope>.26){
        const ridge=h[k]*4-left-right-back-front;
        lum*=clamp(1+.25*ridge/span,.46,1.21);
      }
      const metres=forest?2.45:alpine?7.3:5.7;
      uv.push((x+h[k]*.43)/metres,(-z+h[k]*.24)/metres);
      pos.push(x,h[k]+(w.lying?.(x,z)??0),z);col.push(stone,patch,lum);
      if(track.circuit)batch.pad.push(w.plots.apron(x,z));
      else if(hamlet&&w.survey){
        if(hamlet.near(x,z))yard.push(...hamlet.features(x,z));
        else yard.push(4,0,0,1);
      }
    }
  }
  const visibility=w.scene?.isScene&&!track.circuit&&!track.layby?terrainVisibility(w,material,tiles,key,size):null;
  yield;
  stitchTiles(patches,key,visibility?.record);
  for(const b of batches.values()){
    yield;
    const g=geometry(b.pos,b.idx,b.col,b.uv,b.norm);
    if(track.circuit)g.setAttribute('pad',new T.Float32BufferAttribute(b.pad,1));
    else if(b.yard.length)g.setAttribute('yard',new T.Float32BufferAttribute(b.yard,4));
    const o=new T.Mesh(g,material);
    o.receiveShadow=true;
    visibility?.add(o,b.ranges);
    // The circuit is small enough to keep the opposite skyline resident.
    // Clipping it independently leaves the far crowns suspended in the sky.
    w.put(o,w.survey?5000:track.circuit?1500:max,true);
  }
  w.ground=ground;
  if(w.dam)w.creek=lakeAndRivers(w);
  yield* reflectedHills(w,tiles,patches,visibility);
}
