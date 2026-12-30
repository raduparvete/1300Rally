import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Triangle,Vector3} from 'three'
import {cars} from '../src/cars/index.js'
import {panels} from '../src/cars/logan/panels.js'
import {thin} from '../src/cars/logan/light.js'
import {turned} from '../src/cars/logan/wheel.js'
import {field,slope,hubs} from '../src/cars/logan/shape.js'

const near=(x,want,tol,what)=>assert.ok(Math.abs(x-want)<=tol,`${what}: ${x} instead of ${want} ± ${tol}`)
async function model(){
  const prior=globalThis.document,noop=()=>{}
  const paint=new Proxy({measureText:s=>({width:8*s.length}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop})
  try{
    globalThis.document={createElement:()=>({getContext:()=>paint})}
    const {root}=await cars.find(c=>c.id==='logan').exterior()
    root.updateMatrixWorld(true)
    return root
  }finally{
    if(prior)globalThis.document=prior
    else delete globalThis.document
  }
}
const shown=root=>{const list=[];root.traverseVisible(o=>{if(o.isMesh)list.push(o)});return list}

test('the Logan has the size, axles and overhangs that Dacia published in 2004',async()=>{
  const all=new Box3().setFromObject(await model(),true)
  near(all.max.z-all.min.z,4.247,.005,'length')
  near(-all.min.z+hubs.front,.774,.005,'front overhang')
  near(all.max.z-hubs.rear,.843,.005,'rear overhang')
  near(hubs.rear-hubs.front,2.63,1e-9,'wheelbase')
  near(all.min.y,0,.001,'tyres on the road')
  // Without its aerial and mirrors.
  let wide=0,tall=0
  for(const {position} of Object.values(panels()))for(let i=0;i<position.length;i+=3){
    wide=Math.max(wide,position[i]);tall=Math.max(tall,position[i+1])
  }
  near(2*wide,1.74,.006,'width')
  near(tall,1.534,.005,'height')
})

test('seen from the side, bonnet, screen, roof and boot follow the workshop manual within 10 mm',async()=>{
  // The outline in the manual's side view, as pixels, and the camera that fits
  // it. It is a Renault badged car, so the nose ahead of the bonnet is left out.
  const f=2478.102528,D=15826.287,zc=798.05518,h=409.16748,u0=487.05235,v0=221.44697,r=.0002794
  const outline=[[60,153.9],[70,149.7],[80,146],[90,142.8],[100,140.2],[110,137.6],[120,135.4],[130,133],[140,131],[150,129.1],[160,127.6],[170,125.6],
    [212,111.6],[226,102.8],[240,94.1],[254,85.8],[268,77.3],[282,69.2],[296,62.4],[414,42.9],[430,42.8],[446,42.8],[462,43.4],[478,44],
    [494,44.9],[510,46.8],[526,50.5],[542,57.3],[558,64.9],[574,73.6],[590,82.4],[606,91.3],[622,99.7],[638,103.6],[654,105.7],[670,108]]
  const top=new Map(outline.map(([u])=>[u,Infinity])),p=new Vector3()
  for(const o of shown(await model())){
    if(o.name==='Twin windscreen wipers')continue
    const {position}=o.geometry.attributes,{index}=o.geometry,at=[]
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld)
      const k=f/(D+p.x*1000),a=(p.z*1000-zc)*k,b=(h-p.y*1000)*k
      at.push([u0+a-b*r,v0+b+a*r])
    }
    for(let i=0;i<(index?.count??at.length);i+=3){
      const t=[0,1,2].map(j=>at[index?index.getX(i+j):i+j])
      for(const [s,e] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]){
        const [a,b]=s[0]<e[0]?[s,e]:[e,s]
        for(const [u,v] of top)if(u>=a[0]&&u<=b[0]&&b[0]>a[0]){
          const w=a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0])
          if(w<v)top.set(u,w)
        }
      }
    }
  }
  for(const [u,v] of outline)near((v-top.get(u))*D/f,0,10,'millimetres off at z '+Math.round((u-u0)*D/f+zc))
})

test('every panel is cut from one smooth skin, and none of its triangles turns back',()=>{
  const points=[]
  for(const [name,m] of Object.entries(panels())){
    const at=i=>[0,1,2].map(k=>m.position[3*i+k]),facing=i=>[0,1,2].map(k=>m.normal[3*i+k])
    let turned=0,area=0
    for(let i=0;i<m.index.length;i+=3){
      const [a,b,c]=[0,1,2].map(j=>at(m.index[i+j])),n=[0,1,2].map(j=>facing(m.index[i+j]))
      const u=b.map((v,k)=>v-a[k]),w=c.map((v,k)=>v-a[k])
      const x=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...x)
      area+=l
      const mean=[0,1,2].map(k=>n[0][k]+n[1][k]+n[2][k])
      if(x[0]*mean[0]+x[1]*mean[1]+x[2]*mean[2]<0)turned+=l
    }
    assert.ok(turned<area*2e-4,name+' has triangles facing inwards: '+turned/area)
    for(const i of new Set(m.index)){
      const p=at(i),q=facing(i)
      assert.ok(p.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<1e-4,name)
      if(Math.abs(field(...p))<1e-5)points.push([name,p,q])
    }
  }
  assert.ok(points.length>9000)
  for(const [name,p,q] of points){
    const n=slope(field,p),turn=Math.acos(Math.min(1,n[0]*q[0]+n[1]*q[1]+n[2]*q[2]))*180/Math.PI
    assert.ok(turn<1,name+' normal is '+turn+'° off at '+p)
  }
})

// A missing direction gives undefined pixels. They showed up as a grey square
// in the reflection on the garage floor.
test('the tip of a cone and a doubled row still get a direction to face',()=>{
  const parts=[],b={add:(mat,g)=>parts.push(g)}
  turned(b,'steel',[[[.05,.3],[.05,0]],[[.02,0],[0,.1]],[[0,.1],[0,.1],[-.02,.1]]],24)
  assert.equal(parts.length,3)
  for(const g of parts){
    const n=g.attributes.normal
    for(let i=0;i<n.count;i++)assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<.05,`vertex ${i}`)
  }
  // The flat disc faces along its axis right up to the middle.
  const disc=parts[0].attributes.normal
  for(let i=0;i<disc.count;i++)assert.ok(Math.abs(disc.getX(i))>.99)
})

test('an opponent wears the same panels with a fifth of the triangles, and keeps every outline',()=>{
  const face=new Triangle(),p=new Vector3(),q=new Vector3()
  for(const [name,m] of Object.entries(panels())){
    const light=thin(m),at=i=>new Vector3().fromArray(light.position,3*i)
    const points=new Set()
    for(let i=0;i<m.position.length;i+=3)points.add(m.position.slice(i,i+3).join())
    for(let i=0;i<light.position.length;i+=3)assert.ok(points.has(light.position.slice(i,i+3).join()),name+' has a point of its own')
    // Along the shut line, near and in the distance.
    const outline=m.plan.rings.flatMap(r=>r.ids)
    for(const [index,share,gap] of [[light.index,.2,.0035],[light.far,.03,.016]]){
      assert.ok(index.length<m.index.length*share,name+' keeps '+(index.length/m.index.length).toFixed(3))
      const tris=[]
      for(let i=0;i<index.length;i+=3)tris.push([at(index[i]),at(index[i+1]),at(index[i+2])])
      for(let i=0;i<outline.length;i+=3){
        p.fromArray(m.position,3*outline[i])
        let best=1
        for(const [a,b,c] of tris){
          if(best<=gap)break
          face.closestPointToPoint.call(face.set(a,b,c),p,q)
          best=Math.min(best,p.distanceTo(q))
        }
        assert.ok(best<=gap,name+' is '+(best*1000).toFixed(1)+' mm from its outline at '+p.toArray().map(v=>v.toFixed(3)))
      }
    }
  }
})
