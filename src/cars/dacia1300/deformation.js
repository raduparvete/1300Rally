import * as T from 'three'
import {markPanes,windowStress} from './tempered.js'
import {lampChart,lampMask,lampShader,coverShader} from '../brokenLamp.js'
import {shellFor} from '../coachworks/profiles.js'
import {panelFrame} from '../../roofDamage.js'
import {stamp,changed} from '../../sheetMetal.js'

// All exterior batches, including the moving bonnet skin, share the same
// rest coordinates. Deform there, before suspension and hinge animation.
// A smooth local displacement keeps adjoining panel gaps and chrome attached.
// Transport the normal with the inverse transpose of the rank-one Jacobian
// I + direction * gradient^T. Flat triangle normals would facet the paint.
const empty=Object.freeze([])
const chunk=96

function remember(mesh){
  const g=mesh.geometry,{position,normal}=g.attributes
  const p=position.array,n=normal.array
  const blocks=[]
  for(let i=0;i<p.length;i+=3*chunk){
    let x=Infinity,y=Infinity,z=Infinity,r=-Infinity,t=-Infinity,h=-Infinity
    const end=Math.min(i+3*chunk,p.length)
    for(let k=i;k<end;k+=3){
      x=Math.min(x,p[k]);y=Math.min(y,p[k+1]);z=Math.min(z,p[k+2])
      r=Math.max(r,p[k]);t=Math.max(t,p[k+1]);h=Math.max(h,p[k+2])
    }
    blocks.push({x,y,z,r,t,h,i,end})
  }
  return {position,normal,scuff:g.attributes.scuff,p,n,blocks,rest:p.slice(),directions:n.slice(),dirty:false}
}
function restore(part){
  if(!part.dirty)return
  const {p,n,rest,directions,scuff}=part
  p.set(rest);n.set(directions)
  scuff?.array.fill(0)
  changed(part);part.dirty=false
}

// A narrow contact scrape breaks through lacquer, primer, then bare steel.
// Pull three differently scaled bands from the mipmapped deposit mask.
// Fade fine scoring to the local mean at grazing angles. Discrete strand
// IDs shimmer on folded wings long before the neighbouring paint does.
const abrasion=/* glsl */ `
  if(contactMark>.025){
    vec2 plane=vec2(panelPosition.z+panelPosition.x*.83,panelPosition.y+.041*panelPosition.x);
    float ragged=texture2D(finishPattern,plane*vec2(.73,.92)).a;
    vec2 wearUV=plane*vec2(.143,1.52)+ragged*.009;
    float grit=texture2D(finishPattern,wearUV).a;
    float groove=texture2D(finishPattern,wearUV*vec2(.53,2.4)+vec2(.312,.77)).a;
    float coarse=smoothstep(.003,.017,fwidth(wearUV.y));
    float stroke=mix(smoothstep(.52,.754,groove),.13,coarse);
    float chip=contactMark*(.032+ragged*.47+grit*.84+groove*.36+stroke*.5);
    float opening=smoothstep(.78,1.22,chip);
    float silver=smoothstep(.5,.8,grit*.56+groove*.34+stroke*.19);
    vec3 primer=(reflectedLight.indirectDiffuse*.43+vec3(.039,.039,.037))*(.36+.65*grit);
    vec3 rawMetal=primer*1.86+vec3(.051,.053,.057)+reflectedLight.indirectSpecular*1.59;
    outgoingLight=mix(outgoingLight*(1.-.27*contactMark),mix(primer,rawMetal,silver),opening);
  }
`
function abrade(mat){
  const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'-scratches'
  mat.onBeforeCompile=(shader,renderer)=>{
    compile.call(mat,shader,renderer)
    shader.vertexShader='attribute float scuff; varying float contactMark;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','contactMark=scuff;\n#include <begin_vertex>')
    shader.fragmentShader='varying float contactMark;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',abrasion+'\n#include <opaque_fragment>')
  }
}

function brokenGlass(m,meshes){
  const output={value:new T.Vector4(1,1,1,1)}
  const lenses=new Set([m.head,m.spot,m.beam,m.amber,m.clear,m.position,m.fog,
    m.indicator,m.brake,m.tail,m.reverse,m.reflex].filter(Boolean))
  const coated=new Set()
  for(const {geometry,material:mat} of meshes){
    if(!lenses.has(mat))continue
    lampChart(geometry,mat,m)
    if(coated.has(mat))continue
    coated.add(mat)
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey()
    mat.customProgramCacheKey=()=>key+'-fractured'
    mat.onBeforeCompile=(shader,renderer)=>{
      compile.call(mat,shader,renderer)
      lampShader(shader,output)
    }
  }
  if(m.cover){
    const compile=m.cover.onBeforeCompile,key=m.cover.customProgramCacheKey()
    m.cover.customProgramCacheKey=()=>key+'-fractured'
    m.cover.onBeforeCompile=(shader,renderer)=>{
      compile.call(m.cover,shader,renderer)
      coverShader(shader,output)
    }
  }
  return mask=>lampMask(output.value,mask)
}
export function crumple(meshes,m){
  const lamps=brokenGlass(m,meshes),windows=windowStress(m.windows)
  for(const o of meshes)if(o.material===m.windows)markPanes(o,m.estate,m.family==='eleven'?.127:m.family==='sport'?.369:.228)
  const metal=new Set([m.deck,m.ends,...(m.back?[m.back]:[]),...(m.estate?[m.hatch]:[]),m.ivory,m.arch,...m.side,m.bumper,m.chrome,...(m.skirt?[m.skirt]:[]),...(m.band?[m.band]:[])])
  if(m.battleGate)metal.add(m.battleGate)
  for(const mat of metal)abrade(mat)
  for(const o of meshes)if(metal.has(o.material))
    o.geometry.setAttribute('scuff',new T.BufferAttribute(new Float32Array(o.geometry.attributes.position.count),1))
  let mask=0
  const crease=pressParts(meshes,1,m)
  return c=>{
    if((c?.lamps||0)!==mask){mask=c?.lamps||0;lamps(mask)}
    crease(c)
    windows(c)
  }
}

export function pressParts(meshes,compliance=1,vehicle){
  const frame=vehicle&&panelFrame(shellFor(vehicle),vehicle.estate,vehicle.battle)
  let parts,history=empty
  return c=>{
    const impacts=c?.strikes||empty
    if(impacts===history||!impacts.length&&!history.length)return
    if(!parts)parts=meshes.map(remember)
    // New contacts can be applied in-place. A rewind, a restart or an
    // enlarged existing dent rebuilds from the original manufacturing shape.
    const append=history.length<=impacts.length&&history.every((p,i)=>p===impacts[i])
    if(!append)for(const part of parts)restore(part)
    for(let j=append?history.length:0;j<impacts.length;j++)stamp(parts,impacts[j],compliance,frame)
    history=impacts
  }
}

// The fracture overlay is rebuilt only when the crack spreads. A later
// impact can move the same cracked glass without adding a single fissure.
export function fractureDamage(parent,draw,vehicle){
  let pane,geometry,crease
  return c=>{
    draw(c)
    if(!(c?.screen>=.04))return
    pane??=parent.getObjectByName('Laminated screen fractures')
    if(!pane)return
    if(geometry!==pane.geometry){
      geometry=pane.geometry
      geometry.computeVertexNormals()
      crease=pressParts([pane],1,vehicle)
    }
    crease(c)
  }
}

// The close camera has a perspective-corrected version of the bonnet.
// Pull its projection back to physical body metres before applying the
// identical crease field, then reapply the cabin projection.
export function bonnetDamage(group){
  let history=empty,parts
  const frame=panelFrame()
  return c=>{
    const impacts=c?.strikes||empty
    if(impacts===history||!impacts.length&&!history.length)return
    if(!parts){
      const surfaces=group.children.filter(o=>{
        if(!o.geometry)return false
        o.geometry.computeBoundingBox()
        return o.geometry.boundingBox.min.z< -1.32
      })
      parts=surfaces.map(o=>{
        const attr=o.geometry.attributes.position
        const original=attr.array.slice()
        for(let i=0;i<attr.count;i++){
          const t=Math.max(0,(-attr.getZ(i)-1.02)/1.61)
          attr.setXYZ(i,attr.getX(i)-.34,.901-.131*t,-.833-1.153*t)
        }
        const data=remember(o)
        attr.array.set(original)
        return {original,data}
      })
    }
    for(const {original,data} of parts){
      data.p.set(data.rest)
      data.n.set(data.directions)
      for(const k of impacts)if(k.z<-.12)stamp([data],k,1,frame)
      for(let i=0;i<data.p.length;i+=3){
        data.p[i]=original[i]+(data.p[i]-data.rest[i])
        data.p[i+1]=original[i+1]+(data.p[i+1]-data.rest[i+1])
        data.p[i+2]=original[i+2]+1.39*(data.p[i+2]-data.rest[i+2])
      }
      changed(data)
    }
    history=impacts
  }
}
