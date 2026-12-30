import {whole} from '../steps.js'
import {assetBytes} from '../assetBytes.js'
import * as T from 'three'
import {Instances,geometry,clamp,smooth,random,color,noise,point,TAU} from './core.js'
import {valleySide} from '../edges.js'
import {noVerge} from '../surface.js'
import {receiveLamps} from './lamps.js'
import {reflectionLayer} from './probe.js'
import {shadeCanopy} from './canopy.js'
import {industrialRanges} from './industrialRanges.js'

// Reduced CC0 scans expressed relative to each measured bounding
// box. Positions and UVs use 16 bits, normals and baked occlusion use 8.
export function readStones(data){
  const block=new DataView(data)
  let p=0
  const meshes=[]
  const take=()=>{const n=block.getUint16(p,true);p+=2;return n}
  while(p<data.byteLength){
    const count=take(),size=take(),extent=[take(),take(),take()]
    const pos=new Float32Array(count*3),norm=new Float32Array(count*3)
    const col=new Float32Array(count*3),uv=new Float32Array(count*2)
    for(let i=0;i<count;i++){
      let total=0
      for(let j=0;j<3;j++){
        pos[i*3+j]=block.getInt16(p+2*j,true)/32767
        const n=block.getInt8(p+j+6)*extent[j]
        norm[i*3+j]=n
        total+=n*n
      }
      const inv=1/Math.sqrt(total||1)
      const ao=.17+.83*block.getUint8(p+9)/255
      for(let j=0;j<3;j++){
        norm[i*3+j]*=inv
        col[i*3+j]=ao
      }
      p+=10
      uv[i*2]=take()/65535
      uv[i*2+1]=take()/65535
    }
    const idx=new Uint16Array(data,p,size)
    p+=size*2
    meshes.push({pos,norm,col,uv,idx,extent})
  }
  return meshes
}
let bank
export async function stoneLibrary(){
  if(!bank){
    bank=readStones(await assetBytes('/topography/stone.bin','Missing outcrops'))
  }
  return bank
}

const maps=[
  ['/ground/rock_face_01_diff.ktx2','/ground/rock_face_01_nor_gl.ktx2'],
  ['/ground/rock_face_02_diff.ktx2','/ground/rock_face_02_nor_gl.ktx2'],
  ['/ground/boulder_01_diff.ktx2','/ground/boulder_01_nor_gl.ktx2'],
  ['/ground/rock_moss_set_01_diff.ktx2','/ground/rock_moss_set_01_nor_gl.ktx2'],
  ['/ground/mountainside_diff.ktx2','/ground/mountainside_nor_gl.ktx2']
]
export function rockMaterial(w,n){
  const [base,detail]=maps[n]
  const map=w.texture(base),normalMap=w.texture(detail,true)
  const mat=new T.MeshStandardMaterial({map,normalMap,vertexColors:true,
    normalScale:new T.Vector2(.87,.87),roughness:.98-.32*w.climate.wetness,
    envMapIntensity:.35,side:n<2||n===4?T.DoubleSide:T.FrontSide})
  if(w.climate.dynamic)(w.wetStone??=[]).push(mat)
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,.71)
    shadeCanopy(shader,w,.81)
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float lum=dot(diffuseColor.rgb,vec3(.3,.55,.15));
      vec3 cool=vec3(.82,.92,1.02)*lum;
      float moss=smoothstep(.002,.047,diffuseColor.g-diffuseColor.b*1.14);
      diffuseColor.rgb=mix(cool,diffuseColor.rgb,.24+.53*moss);
      diffuseColor.rgb*=.87+clamp(lum*1.35,.03,.52);
    `)
  }
  return mat
}

// The scans of boulders are of dark, mossy stone. They lend their grain to
// the pale conglomerate of the Bucegi.
export function paleStone(w,n){
  const mat=rockMaterial(w,n),compile=mat.onBeforeCompile
  mat.onBeforeCompile=shader=>{
    compile(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      float mean=dot(textureLod(map,vMapUv,9.).rgb,vec3(.3,.55,.15));
      float grain=clamp(dot(texture2D(map,vMapUv).rgb,vec3(.3,.55,.15))/mean,.5,2.1);
      diffuseColor.rgb=mix(vec3(.40,.38,.335),vec3(.33,.315,.235),.5*moss)*pow(grain,.7);
      #include <color_fragment>`)
  }
  mat.customProgramCacheKey=()=>'pale-boulder'
  return mat
}

export function looseMesh({pos,norm,col,uv,idx}){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  g.setAttribute('normal',new T.BufferAttribute(norm,3))
  g.setAttribute('color',new T.BufferAttribute(col,3))
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
  g.setIndex(new T.BufferAttribute(idx,1))
  g.computeBoundingSphere()
  return g
}

// Simplifying the double-sided rock scans left a few triangles with
// identical positions in reverse winding. Averaging both erased the vertex
// normal at their tips. One zero normal can spoil every mip of a wet road.
function uniqueFaces(source,ids){
  const indices=new Uint16Array(source.length)
  const seen=new Set()
  let end=0
  for(let i=0;i<source.length;i+=3){
    const a=ids[source[i]],b=ids[source[i+1]],c=ids[source[i+2]]
    const lo=Math.min(a,b,c),hi=Math.max(a,b,c)
    const key=(lo*65536+(a+b+c-lo-hi))*65536+hi
    if(a===b||b===c||a===c||seen.has(key))continue
    seen.add(key)
    indices[end++]=source[i]
    indices[end++]=source[i+1]
    indices[end++]=source[i+2]
  }
  return indices.subarray(0,end)
}

// Find true open edges, ignoring duplicate vertices along texture seams.
// All edges of a partial scan must be buried in the turf.
function openEdges(mesh){
  const {pos}=mesh
  const bins=new Map(),edges=new Set(),ids=[]
  for(let i=0;i<pos.length;i+=3){
    const key=[pos[i],pos[i+1],pos[i+2]].map(n=>Math.round(n*16384)).join(',')
    if(!bins.has(key))bins.set(key,bins.size)
    ids.push(bins.get(key))
  }
  const idx=mesh.idx=uniqueFaces(mesh.idx,ids)
  function edge(a,b){
    const k=Math.min(a,b)*65536+Math.max(a,b)
    if(edges.has(k))edges.delete(k)
    else edges.add(k)
  }
  for(let i=0;i<idx.length;i+=3){
    const a=ids[idx[i]],b=ids[idx[i+1]],c=ids[idx[i+2]]
    edge(a,b);edge(b,c);edge(c,a)
  }
  const ends=new Set()
  for(const k of edges){ends.add(Math.floor(k/65536));ends.add(k%65536)}
  // Measure distance in scan space before tilting or deforming the
  // formation. Feather the whole rim, including interior cutouts, over
  // several triangles so that the last row never stretches into a wall.
  const rim=ids.flatMap((id,i)=>ends.has(id)?[i*3]:[])
  return ids.map((id,i)=>{
    if(ends.has(id))return 1
    const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2]
    let d2=.435**2
    for(const j of rim){
      d2=Math.min(d2,(x-pos[j])**2+(y-pos[j+1])**2+(z-pos[j+2])**2)
    }
    return 1-smooth(.011,.435,Math.sqrt(d2))
  })
}

// The side where the road is cut into the hill.
function risingSide(w,s){
  const p=w.track.sample(s),a=point(p,-13),b=point(p,13)
  return w.ground(a.x,a.z)>w.ground(b.x,b.z)?-1:1
}
function* fracturedBanks(w){
  const {track,stones,ground}=w
  const rand=random(88245),half=track.width*.5
  const faces=[stones[0],stones[1],stones[9]].map(mesh=>({...mesh}))
  const sides=faces.map(openEdges)
  const materials=[0,1,4].map(n=>rockMaterial(w,n))
  const batches=new Map()
  const {dam}=w,wooded=w.forest||!!dam
  for(let s=-29;s<track.length+48;s+=(2.9+rand()*5.6)*(dam?.72:1)){
    if(dam&&noVerge(track,s,9))continue
    const shoulder=w.pass?-1:dam?risingSide(w,s):w.forest?(rand()<.52?-1:1):-valleySide(s)
    const formation=noise(s*.014,3)
    if(formation<.21)continue
    yield
    for(let band=0;band<(w.forest?2:3);band++){
      if(rand()>[.91,.73,.45][band]*clamp(formation+.38))continue
      const d=half+[4.74,11.3,25.9][band]+rand()*[2.62,7.3,24][band]
      const q=point(track.sample(s),d*shoulder)
      if(w.cascade?.clear(q.x,q.z,[4,7,14][band]))continue
      if(wooded&&(w.plots?.clear(q.x,q.z,4)||w.creek?.clear(q.x,q.z)))continue
      const near=w.nearest(q.x,q.z)
      const reach=near.d-half-1.6
      if(reach<1.6)continue
      const dz=band?3:1.6
      const dxSlope=(ground(q.x+dz,q.z)-ground(q.x-dz,q.z))/(2*dz)
      const dzSlope=(ground(q.x,q.z+dz)-ground(q.x,q.z-dz))/(2*dz)
      const slope=Math.hypot(dxSlope,dzSlope)
      if(slope<(w.forest?.35:dam?.62:.52)||dam&&slope>1.05)continue
      const ax=dxSlope/slope,az=dzSlope/slope
      // Do not hang a scan like a curtain over the foot of a rock wall.
      if(dam&&[3,6].some(d=>ground(q.x+ax*d,q.z+az*d)-ground(q.x,q.z)>1.12*d))continue
      const width=Math.min(reach*1.12,[5.8,11,19][band])*(.66+.48*rand())
      const verticalScale=.81+rand()*.31
      const cut=rand(),type=cut<.33?0:cut<.62?1:2
      const id=Math.floor(s/71)*faces.length+type
      if(!batches.has(id))batches.set(id,{pos:[],col:[],uv:[],idx:[],type})
      const b=batches.get(id),first=b.pos.length/3,mesh=faces[type]
      const tilt=(rand()-.5)*.53
      const tint=.62+.42*rand()
      const footprint=Math.abs(ax*near.dx+az*near.dz)/(near.d||1)
      const span=Math.min(width,reach*.885)*(w.forest?.73:1)
      if(w.control?.clear(q.x,q.z,span+1.15))continue
      if(w.pass&&w.plots.clear(q.x,q.z,span+1))continue
      const up=1/Math.sqrt(1+slope*slope),out=slope*up
      const depth=span*(1.17*up+.5*out)
      if(Math.sqrt(Math.max(0,1-footprint**2))*span+depth>reach+.73)continue
      // The scans face out and slightly upwards. Rotate their measured
      // tangent planes to the gradient of this particular bank. Following
      // the ground with a clamped height offset produced flat terraces.
      const sy=mesh.extent[1]/mesh.extent[0],sz=mesh.extent[2]/mesh.extent[0]
      const slopeSin=[.505,.37,.14][type],slopeCos=Math.sqrt(1-slopeSin*slopeSin)
      const datum=[.065,.016,-.16][type]
      const anchor=ground(q.x,q.z)
      const widthAdjust=Math.cos(tilt),dip=Math.sin(tilt)
      const mirror=w.alpine&&noise(q.x*13,q.z*17)>.5
      const rise=w.alpine?.74+noise(q.x*.62,q.z*.76)*.62:1
      const expose=w.alpine?.44+noise(q.x*.327,q.z*.553)*.86:1
      const reshape=w.alpine?(noise(q.z*2.7,q.x*4.8)-.5)*.6:0
      for(let i=0;i<mesh.pos.length;i+=3){
        const x=mesh.pos[i],y=mesh.pos[i+1],z=mesh.pos[i+2]
        const face=(y*sy*slopeCos-z*sz*slopeSin)*verticalScale*rise
        const join=sides[type][i/3]
        const fold=1-Math.abs(x-reshape)
        const prominence=span*((z*sz*slopeCos+y*sy*slopeSin+datum)*(expose+fold*reshape)-.17*join)
        const along=span*(face*widthAdjust+x*dip)
        const across=span*(x*widthAdjust-face*dip)*(mirror?-1:1)
        const lateral=along*up-prominence*out
        const u=q.x-az*across+ax*lateral,v=q.z+ax*across+az*lateral
        const surface=ground(u,v)
        const model=anchor+along*out+prominence*up
        const relief=.82*(model-surface)+.18*prominence*Math.min(1.8,1/up)
        const h=surface+relief*(1-join)-join*span*.062-.05
        b.pos.push(u,h,v)
        const ao=mesh.col[i]*tint*(.81+.19*y)*(.97-.44*join)*(.61+.39*smooth(0,.33,h-surface))
        if(wooded){
          const moss=clamp((noise(u*.63+z*.87,v*.61)-.24)*2.3)
          b.col.push(ao*(.63-.15*moss),ao*(.66+.11*moss),ao*(.58-.36*moss))
        }else b.col.push(ao*.98,ao,ao*1.09)
      }
      b.uv.push(...mesh.uv)
      if(mirror){
        for(let i=0;i<mesh.idx.length;i+=3)b.idx.push(first+mesh.idx[i],first+mesh.idx[i+2],first+mesh.idx[i+1])
      }else for(const i of mesh.idx)b.idx.push(first+i)
    }
  }
  for(const b of batches.values()){
    yield
    const rock=new T.Mesh(geometry(b.pos,b.idx,b.col,b.uv),materials[b.type])
    rock.castShadow=rock.receiveShadow=true
    rock.layers.enable(reflectionLayer)
    rock.name='Rock face'
    // StoneContact stores offsets into the full index array. Finalize
    // that order before binning the facets used for wheel contacts.
    industrialRanges(rock)
    w.course?.stone.addMesh(rock.geometry)
    w.put(rock,324,false,98)
  }
}

export const makeStone=whole(stoneSteps)
export function* stoneSteps(w){
  const {track,alpine,forest,stones}=w
  if(alpine||forest||w.pass||w.dam)yield* fracturedBanks(w)
  const rand=random(3571),half=track.width*.5
  const types=alpine?[2,3,7]:[3,4,5,6,7,8]
  const set=w.bucegi?paleStone(w,3):rockMaterial(w,3)
  const pieces=types.map(n=>new Instances(w,looseMesh(stones[n]),n===2?rockMaterial(w,2):set,
    n===2?230:103,n===2?95:59,n===2))
  for(let s=track.circuit?0:-22;s<track.length+(track.circuit?0:18);s+=.44+rand()*(alpine?1.67:2.2)){
    yield
    const p=track.sample(s)
    const side=alpine?(rand()<.8?-1:1)*valleySide(s):rand()<.5?-1:1
    const density=noise(s*.051,side*27)
    if(rand()>(.22+density)*(alpine?1:w.pass?.78:forest?.92:.43))continue
    const big=alpine&&rand()<.25
    const d=half+1.26+(big?1.58+rand()*8.1:rand()**1.56*5.7)
    if(track.gallery&&s>track.gallery[0]-2&&s<track.gallery[1]+2&&d<7.3)continue
    if(d<7.3&&noVerge(track,s))continue
    const x=big?.63+rand()**1.7*2.7:(.058+rand()**2*.56)*(forest?1.31:1)
    const q=point(p,side*d)
    if(track.circuit&&w.plots.apron(q.x,q.z)>.38)continue
    const clearance=big?w.nearest(q.x,q.z).d:d
    const radius=Math.min(x,(clearance-half-.91)*.54)
    if(radius<.06)continue
    const h=radius*(.37+rand()*.45)
    const high=w.ground(q.x,q.z)
    const tint=color(alpine?0xe0e5e2:w.bucegi?0xf6f2ea:0xbac18a,.64+rand()*.64)
    const index=big?0:Math.floor(rand()*(types.length-(alpine?1:0)))+(alpine?1:0)
    const rx=rand()*.54-.27,ry=rand()*TAU,rz=rand()*.72-.36,depth=radius*(.73+.56*rand())
    const step=Math.max(.31,radius*.57)
    const slope=Math.hypot(w.ground(q.x+step,q.z)-high,w.ground(q.x,q.z+step)-high)/step
    if(slope>1.17)continue
    const seat=smooth(.19,1.24,slope)
    const placed=pieces[index].add(q.x,high-(.09+.45*seat)*h,q.z,rx,ry,rz,
      radius,h,depth,tint.multiplyScalar(1-.24*seat))
    if(!placed||!w.course||h<.078)continue
    const base=high-(.09+.45*seat)*h
    const rise=base+h-high
    w.course.stone.addStone(q.x,base,q.z,radius,h,depth,ry)
    if(rise>.399)w.course.post({x:q.x,y:high-.12,z:q.z},.73*Math.min(radius,depth),.12+rise,'rock')
  }
  for(const b of pieces)b.finish()
}
