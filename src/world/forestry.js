import {assetBytes} from '../assetBytes.js'
import * as T from 'three'
import {Instances,geometry,random,noise,point,color,TAU,clamp} from './core.js'
import {readStones,looseMesh} from './stone.js'
import {receiveLamps} from './lamps.js'

let library
export async function woodLibrary(){
  if(!library){
    library=readStones(await assetBytes('/topography/wood.bin','Missing woodland scans'))
  }
  return library
}

// A spruce bole tapers and the bark does not go across its cut end.
// Each end has an eccentric heart, lighter sapwood and a band of bark.
function endGrain(){
  const n=256,buf=new Uint8Array(n*n*4),r=random(237)
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const x=2*i/n-1,y=2*j/n-1
    const radius=Math.hypot(x,y)
    const ring=Math.hypot(x+.096,y-.131)+.046*noise(4*x,3*y)
    const growth=Math.sin(134*ring+Math.sin(17*ring+Math.cos(7*ring)*.46))
    const bark=radius>.92+.045*noise(7*x,7*y)
    const t=.79+.32*r()+.21*noise(x*28,y*1.3)+.21*noise(x*2,y*4)
      -.19*Math.max(0,growth)**3-.084*(Math.cos(14*ring)+1)
    const cracks=ring>.2&&Math.sin(Math.atan2(y-.131,x+.096)*8+ring*.18)>.999
    const lum=clamp(t*(cracks?.53:1)*(bark?.38:1),.2,1.3)
    const edge=ring>.74?1.12:1
    buf.set([Math.min(255,176*edge*lum),132*edge*lum,94*edge*lum,255],(i+j*n)*4)
  }
  const map=new T.DataTexture(buf,n,n)
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

function stackedLogs(w){
  const r=random(7241)
  const bark=new T.MeshLambertMaterial({map:w.texture('/ground/fir_tree_01_bark_diff.ktx2'),side:T.DoubleSide})
  const ends=new T.MeshLambertMaterial({map:endGrain(),side:T.DoubleSide})
  for(const mat of [bark,ends])mat.onBeforeCompile=shader=>receiveLamps(shader,w,1.15)
  const g=new T.CylinderGeometry(.955,1,1,13,2,true)
  const {uv}=g.attributes
  for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*3.49)
  const batch={...w,plots:null}
  const logs=new Instances(batch,g,bark,117,65,true)
  const wood=new Instances(batch,new T.CircleGeometry(1,13),ends,117,65)
  const at=new T.Vector3()
  for(const site of w.plots.sites){
    if(site.kind!=='stack')continue
    const {x,y,z,heading:h,u,v,side,s}=site
    const sign=Math.sign(side)
    const radius=.133+r()*.053
    const rows=Math.floor(3.1+r()*3.32)
    const count=Math.floor(1.37/radius)
    const length=3.54+r()*.76
    w.course?.box(site,2*count*radius,length+.03,.17+rows*radius*1.67,h,'timber')
    // Paint dabs on some cuts and sleepers driven into both ends of a pile.
    for(const dir of [-1,1]){
      const j=dir*length*.33
      w.details.box([x-v*j,y+.059,z+u*j],2*count*radius+.28,.164,.142,h,0x523e2f)
      const width=count*radius+.05
      for(const k of [-width,width]){
        const a=new T.Vector3(x+u*k-v*j,y-.08,z+v*k+u*j)
        const b=a.clone().add(new T.Vector3(.076*u*Math.sign(k),.81+r()*.37,.076*v*Math.sign(k)))
        w.details.beam(a,b,.115,.126,0x78553a)
      }
    }
    const marks=[]
    for(let j=0;j<rows;j++){
      const n=count-j
      for(let i=0;i<n;i++){
        const d=(i-.5*(n-1))*radius*1.97
        const reach=length+r()*.32-.11
        const size=radius*(.984+.055*r())
        const slip=(r()-.47)*.34
        const height=.133+size+j*radius*1.67
        const spin=r()*TAU
        at.set(x+u*d-v*slip,y+height,z+v*d+u*slip)
        const shade=.81+.96*r()+.13*j
        logs.add(at.x,at.y,at.z,Math.PI*.5,-h,spin,size,reach,size,color(0xcbb593,shade))
        for(const pole of [-1,1]){
          const a=at.x-v*pole*reach*.5005,b=at.z+u*pole*reach*.5005
          const c=radius*(pole<0?.973:.935)
          const light=(.63+.59*r())*(j===0?.8:1)
          wood.add(a,at.y,b,0,-h+(pole<0?Math.PI:0),spin,c,c,1,color(0xe2d6c6,light))
          if(pole>0&&r()<.104)marks.push([a-v*.005,at.y,b+u*.005])
        }
      }
    }
    for(const p of marks)w.details.box(p,.068,.025,.016,h,s%2?0x972d16:0xcac6a0)
    if(s%3===0)for(let k=0;k<2;k++){
      const d=(count*radius+.37+.28*k)*sign
      const a=x+u*d,b=z+v*d,base=w.ground(a,b)+radius*.8
      logs.add(a,base,b,Math.PI*.5,-h+.065*k,r()*TAU,radius*.79,3.8,radius*.79,color(0xe9c5a5))
      for(const end of [-1,1]){
        wood.add(a+end*1.901*Math.sin(-h+.065*k),base,b+end*1.901*Math.cos(-h+.065*k),
          0,-h+.065*k,0,radius*.76,radius*.76,1,color(0xe1c6ac))
      }
    }
  }
  logs.finish();wood.finish()
}

function deadwood(w){
  const pieces=[
    ['/ground/tree_stump_01_diff.ktx2','/ground/tree_stump_01_nor_gl.ktx2'],
    ['/ground/dead_tree_trunk_02_diff.ktx2','/ground/dead_tree_trunk_02_nor_gl.ktx2']
  ]
  const batches=pieces.map(([a,b],i)=>{
    const map=w.texture(a),normalMap=w.texture(b,true)
    const m=new T.MeshStandardMaterial({map,normalMap,vertexColors:true,
      normalScale:new T.Vector2(.97,.97),roughness:.67,envMapIntensity:.35})
    m.onBeforeCompile=shader=>receiveLamps(shader,w,.71)
    const geo=looseMesh(w.wood[i])
    return new Instances(w,geo,m,72,48,true)
  })
  const r=random(8141),{track}=w
  const clearings=[116,344,625,969,1212,1501,1837,2104,2280,2501,2637,2961,3068]
  for(let s=5;s<track.length;s+=1.75+2.71*r()){
    const close=clearings.some(v=>Math.abs(s-v)<31)
    if(!close&&r()>.44)continue
    const p=track.sample(s)
    const side=r()<.5?-1:1
    for(let j=0;j<(close?3:1);j++){
      const size=.59+.71*r(),fallen=r()<(close?.18:.53)
      const distance=track.width*.5+1.91+r()**1.45*12+(fallen?2.36:0)
      const q=point(p,distance*side,0,4*r()-2)
      if(w.plots.clear(q.x,q.z,fallen?1.86*size:.41*size))continue
      if(w.nearest(q.x,q.z).d<track.width*.5+1.25+(fallen?2.3:.7)*size)continue
      const height=w.ground(q.x,q.z)
      const i=fallen?1:0,scan=w.wood[i],angle=fallen?-p.heading+Math.PI*.5+(r()-.5)*1.13:r()*TAU
      const [sx,sy,sz]=scan.extent.map(a=>a*size/2000)
      batches[i].add(q.x,height+(fallen?.102:.043)*size,q.z,0,angle,0,sx,sy,sz,
        color(r()<.48?0xd4e5b3:0xf9eed4,.62+.64*r()),1)
    }
  }
  for(const group of batches)group.finish()
}

export function makeForestry(w){
  stackedLogs(w)
  if(w.wood)deadwood(w)
}
