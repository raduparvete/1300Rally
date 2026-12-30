import {isGravel} from '../surfaces.js'
import * as T from 'three'
import {stagePoint,clamp} from '../stages.js'
import {roadHeight,jointHeight} from '../surface.js'
import {columns,rows,bytes,layout} from '../roadHistory.js'

// One horizontal texture row per strip. Filter across a wheel in hardware
// and blend adjacent stations explicitly, including the circuit seam.
export const printShader=/*glsl*/`
  uniform sampler2D roadInk;
  uniform vec4 printScale;
  vec4 stripAt(float row,float x){
    #ifdef CIRCUIT_LENGTH
      row=mod(row,printScale.w*${rows}.);
    #else
      row=clamp(row,0.,printScale.w*${rows}.-1.);
    #endif
    float page=floor(row/${rows}.);
    vec2 uv=vec2((row-page*${rows}.+x)/${rows}.,(page+.5)/printScale.w);
    return texture2D(roadInk,uv);
  }
  vec4 historyAt(vec2 ground){
    float row=(ground.y+printScale.z)*printScale.y-.5;
    float x=ground.x*printScale.x+.5;
    if(x<.006||x>.994)return vec4(0.);
    float a=floor(row);
    return mix(stripAt(a,x),stripAt(a+1.,x),row-a);
  }
`

export class RoadPrints{
  constructor(track){
    const l=this.layout=layout(track)
    const map=this.map=new T.DataTexture(new Uint8Array(l.count*bytes),columns*rows,l.count)
    map.minFilter=map.magFilter=T.LinearFilter
    map.needsUpdate=true
    this.full=true
    map.onUpdate=()=>{this.full=false}
    this.pages=[]
    this.versions=new Uint32Array(l.count)
    this.uniforms={roadInk:{value:map},printScale:{value:new T.Vector4(l.across/columns,l.along,l.pad,l.count)}}
  }
  sync(history){
    if(this.last===history&&this.version===history?.revision)return
    this.last=history
    this.version=history?.revision
    const src=history?.pages??[],data=this.map.image.data
    let dirty=0
    for(let i=0;i<Math.max(src.length,this.pages.length);i++){
      const p=src[i]
      if(p===this.pages[i]&&(!p||p.version===this.versions[i]))continue
      this.pages[i]=p
      if(p){
        data.set(p.ink,i*bytes)
        this.versions[i]=p.version
      }else data.fill(0,i*bytes,(i+1)*bytes)
      if(!this.full)this.map.addUpdateRange(i*bytes,bytes)
      dirty++
    }
    if(dirty>150){
      this.map.clearUpdateRanges()
      this.full=true
    }
    if(dirty)this.map.needsUpdate=true
  }
  dispose(){
    this.map.dispose()
    this.pages.length=0
    this.last=null
  }
}

// The largest clumps follow ballistic arcs and remain as small pieces on
// the road. Fine grains are part of the continuous, grip-bearing surface.
export function cuttings(w,prints){
  const count=240,pose=new T.Object3D(),tint=new T.Color(),positions=new WeakMap()
  const geo=new T.IcosahedronGeometry(1,0)
  const mat=new T.MeshStandardMaterial({roughness:.89,flatShading:true})
  const mesh=new T.InstancedMesh(geo,mat,count)
  mesh.visible=false
  mesh.frustumCulled=false
  mesh.receiveShadow=true
  mesh.name='Verge stones and clay'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const track=w.track,half=track.width/2
  w.group.add(mesh)
  function point(s,x){
    const base=stagePoint(track,s,x,roadHeight(x,s,half,isGravel(track,s),track)+jointHeight(track,s))
    if(Math.abs(x)>half&&w.ground)base.y=Math.max(base.y,w.ground(base.x,base.z))
    return new T.Vector3(base.x,base.y,base.z)
  }
  function draw(k,air,eye,now){
    if(mesh.count>=count)return
    let pair=positions.get(k)
    if(!pair){
      pair={from:point(k.start,k.edge),to:point(k.end,k.x)}
      positions.set(k,pair)
    }
    const phase=air?clamp((now-k.at)/k.life,0,1):1
    pose.position.lerpVectors(pair.from,pair.to,phase)
    const distance=pose.position.distanceToSquared(eye)
    if(distance>46*46)return
    const lift=k.life*k.life*4.905*phase*(1-phase)
    const scale=k.size*clamp((46*46-distance)/840,0,1)
    pose.position.y+=lift+scale*.37
    pose.scale.set(scale*(1.15+.28*k.wet),scale*(.48+.38*(1-phase)),scale*.92)
    pose.rotation.set(16*phase*(1-phase),k.seed+phase*12,(1-phase)*9)
    pose.updateMatrix()
    tint.setHex([0x907966,0x765034,0x554539,0x423629,0x997458][k.seed%5])
    tint.multiplyScalar(1-.56*k.wet)
    mesh.setColorAt(mesh.count,tint)
    mesh.setMatrixAt(mesh.count++,pose.matrix)
  }
  w.showCuttings=(history,now,s,eye)=>{
    prints.sync(history)
    mesh.count=0
    if(history){
      for(const k of history.flying)draw(k,true,eye,now)
      const {along,pad,loop,count}=prints.layout
      const centre=Math.floor((s+pad)*along/rows)
      const radius=Math.ceil(59*along/rows)
      for(let d=0;d<=radius*2&&mesh.count<mesh.instanceMatrix.count;d++){
        let i=centre+(d%2?(d+1)/2:-d/2)
        if(loop)i=(i+count)%count
        const strip=history.pages[i]
        if(strip)for(const k of strip.stones)draw(k,false,eye,now)
      }
    }
    mesh.visible=mesh.count>0
    if(mesh.visible){
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor.needsUpdate=true
    }
  }
}
