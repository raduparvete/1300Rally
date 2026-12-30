import {whole} from '../steps.js'
import * as T from 'three'
import {Details,geometry,noise,point,TAU} from './core.js'
import {railRow} from '../railShape.js'
import {receiveLamps} from './lamps.js'
import {reflectionLayer} from './probe.js'
import {railMotion} from './railMotion.js'
import {spanSize} from '../railDamage.js'
import {railSections} from '../edges.js'

// Pressed W-beam. Cross-section dimensions in mm, nominal 310 × 80.
// The first component measures away from the face nearest the traffic.
// Bright rolled edges and shadowed valleys break up the reflection of the sky.
const section=[
  [88,-151,.59],[80,-155,.72],[75,-153,.86],[12,-127,.96],
  [4,-123,1],[0,-114,.97],[0,-83,.87],[3,-75,.78],[9,-70,.83],
  [57,-29,.61],[68,-18,.47],[70,-12,.34],[70,12,.44],[68,18,.59],
  [57,29,.7],[9,70,.93],[3,75,.94],[0,83,1],[0,114,1],
  [4,123,1],[12,127,1],[75,153,.98],[80,155,1],[88,151,.9]
]

function zinc(w){
  const mat=new T.MeshStandardMaterial({map:w.texture('/ground/rusty_metal_04_diff.ktx2'),
    roughness:.59,metalness:.61,envMapIntensity:.97,vertexColors:true,side:T.DoubleSide})
  mat.onBeforeCompile=shader=>{
    receiveLamps(shader,w,1.35)
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 st=vMapUv;
        float reflector=step(.24,vColor.b);
        vec3 coarse=texture2D(map,st).rgb;
        vec3 fine=texture2D(map,st*3.84+coarse.rg*.016).rgb;
        float pitting=1.-smoothstep(.005,.135,coarse.g);
        float salt=smoothstep(.021,.11,fine.g);
        float stain=clamp(.24*vColor.g+.68*pitting+.39*(1.-salt),0.,1.4);
        float rust=smoothstep(1.09,1.31,stain)*vColor.g;
        float bright=clamp(.61+.23*salt+.18*vColor.g-.23*pitting,.21,.9);
        vec3 metal=vec3(.485,.522,.541)*bright*vColor.r;
        vec3 oxide=vec3(.134,.062,.032)*(.69+.37*salt);
        vec3 plate=mix(vec3(.74,.033,.007),vec3(.81,.8,.69),step(.8,vColor.b));
        diffuseColor.rgb=mix(mix(metal,oxide,rust),plate,reflector);
      `).replace('#include <color_fragment>','')
      .replace('#include <roughnessmap_fragment>',`
        float roughnessFactor=mix(clamp(.328+.22*stain+.25*rust-.17*shower,.21,.88),.27,reflector);
      `).replace('#include <metalnessmap_fragment>',`
        float metalnessFactor=mix(.63,.09,max(rust,reflector));
      `).replace('#include <opaque_fragment>',`
        float depth=-vLamp.z;
        float facing=smoothstep(.27,.96,abs(dot(normal,normalize(vViewPosition))));
        float onAxis=1.-smoothstep(.07,.49,abs(vLamp.x)/(1.+max(0.,depth)));
        float flash=lampPower*smoothstep(2.,11.,depth)*(1.-smoothstep(42.,122.,depth))*onAxis;
        outgoingLight+=reflector*plate*facing*(.33+flash*1.94);
        #include <opaque_fragment>
      `)
  }
  return mat
}

function batch(){return {p:[],uv:[],col:[],idx:[]}}

function send(w,b,material,range,name,reflect){
  if(!b.p.length)return
  const mesh=new T.Mesh(geometry(b.p,b.idx,b.col,b.uv),material)
  mesh.name=name
  mesh.castShadow=reflect
  mesh.receiveShadow=true
  if(reflect)mesh.layers.enable(reflectionLayer)
  w.put(mesh,range,false,139)
  return {g:mesh.geometry}
}

function bolt(b,frame,d,side,y,z,r){
  const start=b.p.length/3
  const at=(x,dy,dz,luma)=>{
    const q=point(frame,d+side*x,dy+y,dz+z)
    b.p.push(...q)
    b.uv.push(dz+z,dy+y)
    b.col.push(luma,.37,0)
  }
  at(-.015,0,0,1.33)
  for(let i=0;i<6;i++)at(-.001,Math.sin(i*TAU/6)*r,Math.cos(i*TAU/6)*r,.78)
  for(let i=0;i<6;i++)b.idx.push(start,start+1+i,start+1+(i+1)%6)
}

function lens(m,b,frame,d,h,side){
  const start=b.p.length/3
  m.box(point(frame,d+side*.018,h-.066),.064,.157,.031,frame.heading,0x373a35)
  m.box(point(frame,d,h),.116,.162,.036,frame.heading,0x303235)
  for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    b.p.push(...point(frame,d+x*.041,h+y*.059,-.023))
    b.uv.push(.53+.036*x,.41+.057*y)
    b.col.push(1,0,side>0?.48:1)
  }
  b.idx.push(start,start+1,start+2,start,start+2,start+3)
}

function rail(w,start,end,side,material,postMaterial,regions){
  const {track}=w
  const {count:bays,step}=spanSize(start,end)
  for(let j=0;j<bays;j+=32){
    const sheet=batch(),detail=batch(),hardware=batch(),rows=[]
    const m=new Details(w)
    m.bucket=()=>hardware
    hardware.pos=hardware.p
    hardware.uv=null
    const offsets=()=>[sheet.p.length,detail.p.length,hardware.p.length]
    const last=Math.min(bays,j+32)
    let previous=-1
    // Each bay has two independent half-spans. At a shared support
    // duplicate the row so the splice can separate without a stretched face.
    for(let n=j;n<last;n++)for(let r=0;r<=2;r++){
      const i=n*2+r
      const {s,t,edge,h,centre}=railRow(track,start,end,side,start+i*.5*step)
      const row={s,t,centre,hand:r===2?-1:1,first:offsets()}
      rows.push(row)
      const stain=noise(s*.067,side)*.82+.18*noise(s*.783,side)
      const baseIndex=sheet.p.length/3
      for(const [k,[x,y,ao]] of section.entries()){
        const q=point(t,edge+side*x*.001,h+y*.001)
        sheet.p.push(...q)
        sheet.uv.push(s*.54,y*.00062+.467+side*.178)
        sheet.col.push(ao,stain,0)
        if(k&&r){
          const a=baseIndex+k,b=previous+k
          sheet.idx.push(a-1,a,b-1,b-1,a,b)
        }
      }
      previous=baseIndex
      row.last=offsets()
      if(r===1||r===2&&n+1!==bays||h<.12)continue
      // Galvanised channel posts, setback block and anti-rotation plate.
      const support=edge+side*.233
      const top=h+.031
      const ground=point(t,support,0)
      const base=Math.min(h-.38,w.ground(ground.x,ground.z)-ground.y-.14)
      const post=(offset,z,wx,wz,hex)=>m.box(point(t,support+side*offset,(top+base)*.5,z),wx,top-base,wz,t.heading,hex)
      post(.0,0,.123,.023,0x525755)
      post(.0,-.061,.12,.021,0x797b76)
      post(.0,.061,.118,.016,0x636762)
      m.box(point(t,edge+side*.146,h),.123,.186,.157,t.heading,0x555853)
      m.box(point(t,edge+side*.06,h),.017,.055,.132,t.heading,0x8b8b83)
      bolt(detail,t,edge+side*.051,side,h,0,.025)
      for(const v of [-1,1])for(const f of [-1,1]){
        bolt(detail,t,edge,side,h+v*.097,f*.067,.022)
      }
      if(i%8===4&&h>.54)lens(m,sheet,t,edge+side*.058,h+.219,side)
      row.last=offsets()
    }
    const parts=[
      send(w,sheet,material,w.range,'Zinc barrier',true),
      send(w,detail,material,47,'Splice bolts',false),
      send(w,hardware,postMaterial,w.range,'Guardrail posts',true)
    ]
    regions.push({start,side,from:start+j*step,to:start+last*step,rows,parts})
  }
}

export const makeBarriers=whole(barrierSteps)
export function* barrierSteps(w){
  const sections=railSections(w.track)
  if(w.alpine)sections.push([-146,-28,-1],[w.track.length+34,w.track.length+153,-1])
  if(w.forest)sections.push([-124,-31,-1],[w.track.length+45,w.track.length+111,1])
  if(!sections.length)return
  const mat=zinc(w)
  const posts=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  posts.onBeforeCompile=shader=>receiveLamps(shader,w,.64)
  const regions=[]
  for(const parts of sections){
    yield
    rail(w,...parts,mat,posts,regions)
  }
  yield
  w.moveRails=railMotion(w,regions)
}
