import {looseLeaves} from './poiana/leaves.js'
import {whole} from '../steps.js'
import * as T from 'three';
import {receiveLamps} from './lamps.js';
import {makeWoodland} from './woodland.js';
import {plantBatch} from './plantVisibility.js';
import {Slipstream,bendShoots} from './slipstream.js'
import {shadeCanopy} from './canopy.js';
import {stoneSteps} from './stone.js';
import {vergePlants,hayFields,stubble} from './meadow.js';
import {plateauTurf} from './bucegi/turf.js';
import {Instances, clamp, color, geometry, noise, point, random, smooth, TAU} from './core.js';
import {noVerge} from '../surface.js';

function leafMaterial(w,map){
  const m=new T.MeshLambertMaterial({map,alphaTest:.39,alphaToCoverage:true,side:T.DoubleSide,vertexColors:true});
  // Upright foliage is lit like the canopy, independent of which way its card faces.
  m.onBeforeCompile=shader=>{
    shadeCanopy(shader,w,.85);
    receiveLamps(shader,w,.86);
    bendShoots(shader,w)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal=normalize(mix((viewMatrix*vec4(0.,1.,0.,0.)).xyz,normal,.23));
    `);
  };
  return m;
}

// A weathered block with two intersecting families of joints. Weld the six
// grids before computing normals so the corners blend into the exposed faces.
function outcrop(steps,seed){
  const box=new T.BoxGeometry(2,2,2,steps,steps,steps);
  const p=box.attributes.position,lookup=new Map(),vertices=[],pos=[],col=[],uv=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const key=Math.round(x*steps)+32*Math.round(y*steps)+1024*Math.round(z*steps);
    if(!lookup.has(key)){
      lookup.set(key,pos.length/3);
      const u=z+.24*x-.32*y,v=y-.29*z+.17*x;
      const mass=noise(seed+x*1.7+z*.74,1.53*v);
      const chips=noise(u*6.2+seed,v*7.9+x);
      const seam=Math.abs(noise(3.9*u+seed,1.2*v+x)-.48);
      const bed=Math.abs(noise(x+u,4.2*v+seed)-.52);
      const cut=Math.max(clamp(1-seam*8),clamp(1-bed*11));
      const r=(.82+.31*mass+.105*chips-.15*cut-.094*y)/
        Math.pow(x**4+y**4+z**4,.25);
      const a=x*r+.16*y,b=y*r+.14*z-.08*x,c=z*r+.09*y;
      pos.push(a,b,c);
      uv.push(c,b);
      // Occlusion concentrates beneath ledges, inside joints and at the foot.
      const ao=(.52+.5*clamp(y+.4)+.19*chips)*(1-.42*cut)*(.77+.35*mass);
      col.push(ao,ao,ao);
    }
    vertices.push(lookup.get(key));
  }
  const g=geometry(pos,Array.from(box.index.array,i=>vertices[i]),col,uv);
  box.dispose();
  return g;
}

// Loose stone collects in small fans running down the fall line. Use a
// separate seed so changes high on the ridge leave the valley untouched.
function talus(w,mat){
  const r=random(57912),track=w.track
  const half=track.width*.5
  const chips=plantBatch(w,outcrop(2,67),mat,379,102,{
    cast:true,taper:'transformed*=stemCover;'
  })
  for(let s=2070;s<track.length+136;s+=5+12*r()){
    const side=r()<.61?-1:1,band=noise(s*.012,side*27)
    if(band<.23||r()>smooth(2010,2470,s))continue
    const p=track.sample(s)
    const groups=Math.round(1+band*3)
    for(let i=0;i<groups;i++){
      const start=point(p,side*(half+4+93*r()**1.5),0,29*(r()-.5))
      const {x,z}=start,ground=w.ground
      const dx=ground(x-3,z)-ground(x+3,z),dz=ground(x,z-3)-ground(x,z+3)
      const slope=Math.hypot(dx,dz)/6
      if(slope<.036||slope>1.17)continue
      const angle=Math.atan2(dx,dz)+.51*(r()-.5)
      const a=Math.sin(angle),b=Math.cos(angle)
      const span=9+r()**2*53,count=10+span*(.57+1.57*r())
      const split=2.1+r()*6.25,scale=.48+.64*r()
      const hue=r()<.77?0xebe9da:0xa39d85
      for(let j=0;j<count;j++){
        const k=r(),u=span*(k-.5)
        const v=split*(.25+k)*((r()+r()+r())*.667-1)+1.4*Math.sin(u*.39)
        const px=x+a*u+b*v,pz=z+b*u-a*v
        const size=(.083+.78*r()**3)*scale*(1.17-.52*k)
        const clearance=w.nearest(px,pz).d-half
        if(clearance<2.1+size*1.38||w.plots.clear(px,pz,size+1))continue
        const y=ground(px,pz),h=size*(.35+.47*r()),deep=size*(.51+.46*r())
        const elevation=y-h*(.14+.26*r()+.23*slope)
        const yaw=angle+(r()-.5)*1.69
        const tint=color(hue,1.24+1.49*r())
        if(!chips.add(px,elevation,pz,r()*.31,r()<.5?yaw:yaw+Math.PI,(r()-.5)*.49,
          size,h,deep,tint))continue
        if(!w.course||h<.094)continue
        w.course.stone.addStone(px,elevation,pz,size,h,deep,yaw)
        const rise=elevation+h-y
        if(rise>.39)w.course.post({x:px,y:y-.06,z:pz},.8*deep,.06+rise,'rock')
      }
    }
  }
  chips.finish()
}

function* rocks(w) {
  const rand=w.rand;
  const mat=new T.MeshLambertMaterial({
    map:w.texture('/ground/rock_face_diff.ktx2'),
    normalMap:w.texture('/ground/rock_face_nor_gl.ktx2',true),
    normalScale:new T.Vector2(.91,.91),vertexColors:true
  });
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,.8);
    if(w.pass)shadeCanopy(shader,w,.78);
    // World-space projections keep the scan at a constant scale across blocks
    // and prevent stretching over the horizontal shelves and vertical walls.
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 surface=(cameraPosition-vViewPosition*mat3(viewMatrix))*.26;
      vec3 axis=inverseTransformDirection(vNormal,viewMatrix);
      vec3 blend=axis*axis;
      blend*=blend;
      blend/=dot(blend,vec3(1.));
      vec3 stone=texture2D(map,surface.zy).rgb*blend.x
        +texture2D(map,surface.xz).rgb*blend.y+texture2D(map,surface.xy).rgb*blend.z;
      float shade=dot(stone,vec3(.30,.57,.13));
      diffuseColor.rgb*=mix(vec3(shade),stone,.14)*vec3(1.62,1.90,2.1);
    `).replace('#include <normal_fragment_maps>',`
      vec2 nx=texture2D(normalMap,surface.zy).xy*2.-1.;
      vec2 ny=texture2D(normalMap,surface.xz).xy*2.-1.;
      vec2 nz=texture2D(normalMap,surface.xy).xy*2.-1.;
      vec3 relief=vec3(0.,nx.yx)*blend.x+vec3(ny.x,0.,ny.y)*blend.y+vec3(nz,0.)*blend.z;
      normal=normalize(normal+mat3(viewMatrix)*(relief-axis*dot(relief,axis))*normalScale.x);
    `);
  };
  if(w.pass)return talus(w,mat)
  const big=new Instances(w,outcrop(4,27),mat,660,135,true);
  const close=new Instances(w,outcrop(8,43),mat,375,84,true);
  const small=new Instances(w,outcrop(2,12),mat,113,76,false);
  const {track,alpine}=w;
  const half=track.width/2;
  for(let s=-48;s<track.length+72;s+=.9+rand()*2.9){
    const p=track.sample(s);
    if(rand()<(alpine?.79:.24)){
      const side=rand()<.8?1:-1;
      const q=point(p,(half+1.6+rand()*3.2)*side);
      const r=.09+.51*rand()**3;
      small.add(q.x,w.ground(q.x,q.z),q.z,.12,rand()*TAU,.2,r,r*(.5+rand()*.58),r*1.3,color(0xe5e4d8,.68+.64*rand()));
    }
    if(!alpine||rand()>.68)continue;
    const d=half+5+rand()**1.7*54;
    const q=point(p,(rand()<.89?1:-1)*d);
    const near=w.nearest(q.x,q.z);
    const scale=Math.min(near.d-half-2,(1+rand()*7)*(.3+1.13*noise(s*.019,1)));
    if(scale<.34)continue;
    const h=w.ground(q.x,q.z);
    const cliff=rand()<.57;
    const tint=color(cliff?0xe6e1d5:0xfffef2,.73+.56*rand());
    const batch=near.d-half<15&&scale>1.15?close:big;
    const yaw=Math.floor(noise(s*.24,3)*4)*Math.PI*.5;
    const radius=Math.min(scale,(near.d-half-1.42)*.59);
    batch.add(q.x,h-.22*radius,q.z,.19*rand(),yaw-.36-p.heading+rand()*.47,-.22+rand()*.47,
      radius*.86,radius*(cliff?1.49:.68),radius*1.07,tint);
  }
  small.finish();big.finish();close.finish();
}

function bentGrasses(w){
  const {track,forest,alpine}=w;
  const r=random(1696),pos=[],idx=[],col=[];
  for(let i=0;i<16;i++){
    const theta=i*2.39+r()*.3,dx=Math.sin(theta),dz=Math.cos(theta);
    const spread=.08+r()*.21,x=dx*spread,z=dz*spread;
    const tip=.22+r()*.52,h=(.66+r()*.51)*(1.12-.5*tip);
    const k=pos.length/3,tw=r()*TAU,width=.009+r()*.017;
    const a=width*Math.sin(tw),b=width*Math.cos(tw);
    pos.push(x-a,0,z-b,x+a,0,z+b);
    pos.push(x+tip*dx*.21-a*.75,h*.62,z+tip*dz*.21-b*.75,
      x+tip*dx*.21+a*.75,h*.62,z+tip*dz*.21+b*.75);
    pos.push(x+tip*dx,h,z+tip*dz);
    idx.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);
    const dry=r()<.36;
    for(const shade of [.26,.25,.81,.94,1.35]){
      col.push(shade*(dry?1.26:.79),shade,shade*(dry?1.15:.8));
    }
  }
  // Narrow, tapering tufts of ripe seed catch the sun above the leaves.
  for(let i=0;i<3;i++){
    const a=TAU*r(),dx=Math.sin(a),dz=Math.cos(a);
    const h=.98+r()*.43,k=pos.length/3;
    for(const [j,lateral,width,y,lum] of [[0,.09,.009,0,.24],[1,.18,.007,.81,1.02],
      [2,.23,.033,.89,1.85],[3,.31,.002,1,2.1]]){
      for(const sign of [-1,1]){
        pos.push(dx*lateral+sign*dz*width,h*y,dz*lateral-sign*dx*width);
        col.push(lum*1.38,lum,lum*.96);
      }
      if(j){
        const n=k+2*j;
        idx.push(n-2,n-1,n,n,n-1,n+1);
      }
    }
  }
  const g=geometry(pos,idx,col);
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>bendShoots(shader,w)
  const tufts=plantBatch(w,g,mat,33,21);
  for(let s=track.circuit?0:-14;s<track.length+(track.circuit?0:12);s+=forest?.49:.34){
    const p=track.sample(s);
    for(const side of [-1,1]){
      const density=noise(s*.13,side);
      if(r()>.43+density)continue;
      const verge=r();
      if(track.gallery&&s>track.gallery[0]-1&&s<track.gallery[1]+1)continue;
      if(noVerge(track,s))continue;
      const q=point(p,(track.width/2+.77+verge*1.81)*side,0,r()*.58);
      if(track.circuit&&w.plots.apron(q.x,q.z)>.65)continue;
      const h=w.ground(q.x,q.z),v=(.18+r()*.34)*(.58+density)*(.75+verge*.55);
      const dry=noise(s*.24,side*3)+.21*r()>.61;
      const tint=color(w.lush?(dry?0x9ba842:0x779544):dry?(alpine?0xc6a561:0xd5b869):(forest?0x849044:0xa4a958),.73+r()*.64);
      tufts.add(q.x,h-v*.18,q.z,0,r()*TAU,0,v,v,v,tint,.31);
    }
  }
  tufts.finish(null);
}

export const makeFlora=whole(floraSteps);
export function* floraSteps(w) {
  w.wake=new Slipstream(w.climate)
  if(w.track.winter)return yield* makeWoodland(w)
  if(w.stones)yield* stoneSteps(w);
  if(!w.stones||w.pass)yield* rocks(w);
  yield* w.bucegi?plateauTurf(w):vergePlants(w);
  if(w.hamlet)yield* hayFields(w);
  if(w.steppe)yield* stubble(w);
  yield;
  if(!w.bucegi)bentGrasses(w);
  if(w.poiana){
    yield;
    looseLeaves(w);
  }
  yield;
  // Nothing taller than grass stands the wind on the Bucegi plateau.
  if(!w.bucegi)yield* undergrowth(w);
  yield* makeWoodland(w);
}

// These are local surfaces from CC0 models. Each bough has its own direction,
// light gradient and pitch. The underlying trunk and limbs are solid geometry.
function atlasMaterial(w,diffuse,opacity,cut=.28){
  const mat=leafMaterial(w,w.texture(diffuse));
  mat.alphaMap=w.texture(opacity,true);
  mat.alphaTest=cut;
  mat.alphaMap.anisotropy=2;
  mat.map.anisotropy=2;
  return mat;
}

function cluster(type){
  const pos=[],uv=[],idx=[],col=[],r=random(4321);
  // UVs run from the root to the tip of a scan, in source pixels.
  const scans={
    fir: [[308,798,668,407],[644,386,978,27],[177,320,440,40]],
    rowan: [[168,487,1012,17],[1008,1016,268,595]],
    fern:[[76,979,259,92],[292,808,485,16],[711,922,868,98]],
    herb:[[505,872,652,316],[681,849,822,417],[834,844,976,372]]
  };
  function spray(x,y,z,theta,radius,rise,width,arch,bank,occlusion){
    const choices=scans[type];
    const [x0,y0,x1,y1]=choices[Math.floor(r()*choices.length)];
    const alongX=Math.cos(theta),alongZ=Math.sin(theta);
    const roll=Math.cos(bank),vertical=Math.sin(bank);
    const steps=(type==='fern'||type==='herb')?2:1;
    const origin=pos.length/3;
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      const shade=(.56+t*.49)*occlusion;
      const base=y+rise*t+arch*4*t*(1-t);
      for(const k of [-1,1]){
        const side=k*width*.5;
        pos.push(x+radius*t*alongX+side*alongZ*roll,base+side*vertical,z+radius*t*alongZ-side*alongX*roll);
        if(type==='rowan')uv.push((x0+(x1-x0)*t)/1024,1-(k<0?y0:y1)/1024);
        else uv.push((k<0?x0:x1)/1024,1-(y0+(y1-y0)*t)/1024);
        col.push(shade,shade,shade);
      }
      if(i){
        const q=origin+(i-1)*2;
        idx.push(q,q+1,q+2,q+2,q+1,q+3);
      }
    }
  }
  if(type==='fir'){
    for(let i=0;i<78;i++){
      const level=(i+r())/78;
      const y=.161+.803*level;
      const a=i*2.399+r()*.62;
      const size=(.148-.118*level)*(.76+r()*.46);
      const dip=size*(.35*level-.24-.24*r());
      const lum=(.79+r()*.46)*(1+level*.24);
      spray(0,y,0,a,size,dip,size*.68,-size*.087,(r()-.5)*1.44,lum);
      for(let j of [-1,1]){
        const offset=size*.37;
        spray(Math.cos(a)*offset,y+dip*.47,Math.sin(a)*offset,a+j*.41,size*.56,dip*.56,size*.46,0,j*(.4+r()*.85),lum);
      }
    }
  } else if(type==='rowan'){
    for(let i=0;i<41;i++){
      const a=i*2.4+r()*.35,t=i/41,extent=.42*Math.sqrt(1-(2*t-1)**2)*(.73+.34*r());
      const h=.29+t*.6;
      spray(0,h,0,a,extent,.06,.22,.025,.75-r()*1.5,.85);
      for(let k of [-1,1]){
        const q=extent*.62;
        spray(q*Math.cos(a),h+.06,q*Math.sin(a),a+k*(.45+r()*.54),
          .16+r()*.12,r()*.12-.05,.14,0,k*r()*1.4,.75+.63*r());
      }
    }
  } else {
    const fern=type==='fern';
    for(let i=0;i<(fern?13:14);i++){
      const lean=r(),a=2.4*i+r()*.5;
      const reach=(.22+lean*(fern?.62:.49))*(.58+r()*.5);
      const height=(.92-(fern?.77:.52)*lean)*(.59+r()*.49);
      const span=(fern?.27:.191)*(.81+.42*r());
      spray(0,.01,0,a,reach,height,span,.058+lean*(fern?.26:.1),r()*1.8-.9,.76+r()*.63);
    }
  }
  return geometry(pos,idx,col,uv);
}

// Feathered, terrain-aligned contact shade under each dense clump. Darkest
// at the root crown, fading out well inside the span of the outer fronds.
function rootShadows(w){
  const N=32,data=new Uint8Array(N*N*4);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const d=((i+.5)/N*2-1)**2+((j+.5)/N*2-1)**2;
    data.set([255,255,255,Math.round(255*clamp(1-d)**2.1)],(j*N+i)*4);
  }
  const map=new T.DataTexture(data,N,N);
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  const mat=new T.MeshBasicMaterial({map,color:0x160f08,transparent:true,opacity:.36,
    depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const g=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  return plantBatch(w,g,mat,64,48,{receive:false});
}

function* undergrowth(w){
  const {track,forest,alpine}=w,r=random(track.length*22);
  const herbMat=atlasMaterial(w,'/ground/shrub_02_diff.ktx2','/ground/shrub_02_alpha.ktx2');
  const herbs=plantBatch(w,cluster('herb'),herbMat,64,39);
  const fernMat=atlasMaterial(w,'/ground/fern_02_diff.ktx2','/ground/fern_02_alpha.ktx2',.22);
  const ferns=plantBatch(w,cluster('fern'),fernMat,64,39);
  const shade=rootShadows(w);
  const half=track.width*.5;
  for(let s=track.circuit?0:-22;s<track.length+(track.circuit?0:23);s+=w.steppe?1.32:w.lush?.593:forest?1.01:.95){
    yield;
    const p=track.sample(s);
    for(const k of [-1,1]){
      const colony=noise(s*.1,k*3);
      if(colony<.15||r()>.25+colony)continue;
      const high=w.pass?smooth(47,114,p.y):0;
      const f=r()<(w.steppe?.045:w.lush?.81:forest||w.poiana?.73:alpine?.024:.41-.38*high);
      const lateral=half+1.57+r()**1.67*(forest?5.36:alpine?3.9:4.7);
      if(track.gallery&&s>track.gallery[0]-2&&s<track.gallery[1]+2&&lateral<6.82)continue;
      if(lateral<7.2&&noVerge(track,s))continue;
      const warmth=clamp(noise(s*.061,k*3.4)*1.06+r()*.39-.27);
      const rust=!w.lush&&warmth>.67;
      const tint=w.lush?new T.Color().setRGB(.76+warmth*.56,1.56-.41*warmth,.72-.27*warmth):rust?new T.Color().setRGB(2.48,1.06-.65*warmth,.26)
        :new T.Color().setRGB(.94+warmth*1.42,1.42-warmth*.46,.8-warmth*.62);
      const size=(.48+colony*.64+r()*.31)*(w.steppe?.57:alpine?.52:forest?1.07:.96-.31*high);
      const count=2+Math.floor(colony*5);
      for(let i=0;i<count;i++){
        const d=lateral+r()*1.12-.56;
        const q=point(p,k*d,0,r()*2.94-1.47);
        if(track.circuit&&w.plots.apron(q.x,q.z)>.37)continue;
        const h=w.ground(q.x,q.z),v=(.54+r()*.72)*size*(f?1.18:1);
        const breadth=Math.min(v*(.82+r()*.45),track.circuit?.8*(d-half):Infinity),angle=r()*TAU;
        const rx=r()*.27-.13,rz=r()*.25-.12,tone=.71+r()*.77;
        const grade=Math.hypot(w.ground(q.x+.52,q.z)-h,w.ground(q.x,q.z+.52)-h);
        if(grade>.46)continue;
        (f?ferns:herbs).add(q.x,h-(.075+.31*grade)*v,q.z,rx,angle,rz,
          breadth,v,breadth,tint.clone().multiplyScalar(tone));
        if(v>.73&&d<half+5.4)w.course?.brush?.(q.x,q.z,h,h+v*(.76-.31*grade),breadth*.47,false);
        if(v>.41){
          const spread=breadth*(f?1.31:1.04);
          shade.add(q.x,h+.019,q.z,0,angle,0,spread,1,spread,null,.5);
        }
      }
    }
  }
  herbs.finish(null);ferns.finish(null);shade.finish(null);
}
