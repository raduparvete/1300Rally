import {BufferGeometry,Color,DoubleSide,Float32BufferAttribute,Mesh,MeshStandardMaterial} from 'three'
import {parts} from '../../parts.js'
import {panelFrame} from '../../roofDamage.js'
import {pressSamples} from '../../sheetMetal.js'
import {shellFor} from '../coachworks/profiles.js'
import {bonnetFace,bootFace} from '../logan/lids.js'
import {deckSeam,panelY,windscreen} from '../dacia1300/extBody.js'
import {formNose} from '../dacia1300/bonnet.js'
import {panelWarp} from '../dacia1300/panelWarp.js'

const dark=new Color(0x282926),hollow=new Color(0x0d0e0e),iron=new Color(0x585650)
const steel=new Color(0x96948d),zinc=new Color(0xbcbab1),vinyl=new Color(0x393736)
const primer=new Color(0x676c68),rail=new Color(0x737773),seam=new Color(0x443f38)
const mix=(a,b,t)=>a+(b-a)*t

// One indexed pressing including fasteners and latch. The colour carries
// grime in the folded edges and darker phosphate under the stiffeners.
function stamp(){
  const pos=[],rgb=[],idx=[]
  function point([x,y,z],c,light=1){
    const value=light*(.945+.055*Math.sin(x*23+z*13)*Math.sin(17*y+8*x))
    pos.push(x,y,z)
    rgb.push(c.r*value,c.g*value,c.b*value)
  }
  function grid(n,m,emit){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const k=pos.length/3
      emit(i/n,j/m,i,j)
      if(i&&j)idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
    }
  }
  // Faces are parallel to the lid (or to the upright Break door).
  const at=([x,y,z],dx,dy,d,gate)=>gate?[x+dx,y+dy,z-d]:[x+dx,y-d,z+dy]
  function stud(p,r,gate=false,open=false){
    const base=pos.length/3,n=open?8:6
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI,x=r*Math.cos(a),y=r*Math.sin(a)
      point(at(p,x,y,0,gate),iron)
      point(at(p,x*.71,y*.71,.003,gate),open?dark:zinc)
      const u=base+2*i,v=base+2*((i+1)%n)
      idx.push(u,v,u+1,u+1,v,v+1,u+1,v+1,base+2*n)
    }
    point(at(p,0,0,.003,gate),open?hollow:steel)
  }
  function pull(p,w,h,r,gate=false){
    const path=[[-w,0],[-w*.94,h*.76],[-w*.8,h],[w*.8,h],[w*.94,h*.76],[w,0]]
    grid(7,path.length-1,(u,v,i,j)=>{
      const [x,z]=path[j],a=path[Math.max(0,j-1)],b=path[Math.min(path.length-1,j+1)]
      const tilt=Math.atan2(b[1]-a[1],b[0]-a[0])
      const offset=r*Math.cos(u*2*Math.PI)
      point(at(p,x-offset*Math.sin(tilt),r*Math.sin(u*2*Math.PI),z+offset*Math.cos(tilt),gate),zinc)
    })
  }
  function finish(){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(pos,3))
    g.setAttribute('color',new Float32BufferAttribute(rgb,3))
    g.setIndex(idx)
    return g
  }
  return {point,grid,stud,pull,finish}
}

// Match the vinyl card and pull of the full Break. Stop below the seal
// so daylight and the already cracked glass show through the opening.
function liftgate(b){
  const rows=[[.502,2.139],[.513,2.098],[.534,2.095],[.742,2.095],[.77,2.089],
    [.777,2.072],[.795,2.062],[.82,2.071],[.881,2.02],[.904,2.013]]
  b.grid(22,rows.length-1,(u,v,i,j)=>{
    const [y,z]=rows[j],x=(u-.5)*1.163
    b.point([x,y,z+(i===0||i===22?.009:0)],j>3?dark:vinyl,j===1||j===4?.72:1)
  })
  for(const s of [-1,1]){
    for(const y of [.535,.746])for(let i=0;i<4;i++)b.stud([s*(.093+i*.149),y,2.094],.006,true)
  }
  b.pull([0,.645,2.098],.099,.028,.011,true)
  b.grid(6,4,(u,v)=>b.point([.098*(u-.5),.487+v*.061,2.111-.039*Math.sin(v*Math.PI)],iron))
}

function lid(b,p,front){
  const engine=front!==!!p?.eleven
  // The factory boot cut follows the lower edge of the rear windscreen.
  // Its vertical lip and the clamshell wings already leave with the lid.
  function face(u,t,d){
    if(p?.logan)return front?bonnetFace(u,t,d):bootFace(u,t,d)
    const w=front?p?.bonnet[0]:p?.boot[0]
    const z=front?mix((p?.nose??-1.988)+.011,(p?p.hoodEdge(u*w):-1.003)-.008,t):
      p?mix(p.lidEdge(u*w/p.ledge(p.back[0]))+.009,p.tail-.012,t):
        mix(windscreen(1,u*.939,0)[2]+.006,2.158,t)
    const x=p?.ims?u*(.231+.287*(z-p.nose)):u*((p?(front&&p.shut?p.ledge(z):w):deckSeam(z))-.007)
    return [x,(p?p.top(z,x):panelY(x,z))-d,z]
  }
  const sheet=.007,depth=engine?.019:.012,hinge=.078,catchAt=.941
  b.grid(26,18,(u,v,i,j)=>{
    const x=2*u-1,t=.5-.5*Math.cos(v*Math.PI)
    const lip=!i||i===26||!j||j===18
    const light=lip?.47:.82+.14*Math.cos(x*7)*Math.sin(6*t)
    b.point(face(x,t,lip?.003:sheet),lip?seam:primer,light)
  })
  // Rolled perimeter, two diagonal webs and a transverse centre rib.
  // The shoulders run under the backing plate, avoiding open strip ends.
  const cross=[[-1,-.002,.57],[-.67,.001,.63],[-.51,1,.95],[.51,1,1],[.67,.001,.63],[1,-.002,.57]]
  function rib(at,width,rise){
    b.grid(cross.length-1,13,(u,t,i)=>{
      const [s,f,l]=cross[i]
      const [x,v]=at(t,s*width)
      b.point(face(x,v,sheet+(f===1?rise:f)),rail,l)
    })
  }
  for(const t of [hinge,catchAt])rib((u,k)=>[mix(-.962,.962,u),t+k],.034,depth)
  for(const s of [-1,1]){
    rib((t,k)=>[s*(.936+k),mix(.064,.954,t)],.038,depth*.84)
    rib((t,k)=>[s*(mix(.736,.106,t)+k),mix(hinge,catchAt,t)],.048,depth*.85)
    for(const t of [.22,.39,.61,.785])b.stud(face(s*.936,t,sheet+depth*.84+.001),.008,false,true)
    // Each torn hinge leaves a pressed strap and a pair of hex heads.
    const bend=p?.021:.008
    b.grid(4,4,(u,v)=>{
      const lift=.006+bend*(1-v)
      b.point(face(s*(.574+.092*(u-.5)),mix(.008,.113,v),sheet+depth+lift),steel)
    })
    for(const t of [.032,.087])b.stud(face(s*.574,t,sheet+depth+.008+bend*(1-(t-.008)/.105)),.008)
  }
  if(!front&&p?.eleven){
    // Louver openings in the rear-mounted 1100 engine cover.
    const pitch=p.louvres[2]
    for(let i=0;i<56;i++)b.grid(1,3,(u,v)=>{
      const x=(i-27.5)*pitch+.0128*(u-.5),z=p.slotRow(x,v)
      b.point([x,p.top(z,x)-sheet-.003,z],hollow)
    })
  }else rib((u,k)=>[mix(-.951,.951,u),.506+k],.029,depth*.72)
  const plate=sheet+depth+.003
  b.grid(6,4,(u,v)=>b.point(face(.18*(u-.5),catchAt+.056*(v-.5),plate),iron))
  for(const s of [-1,1])b.stud(face(s*.064,catchAt,plate+.001),.007)
  b.pull(face(0,catchAt,plate),.022,engine?(p?.eleven?.036:.041):.019,.005)
}

// The lower-density rival spans a dent with wider facets than the full
// outer skin. Seat the new folds against the actual shed triangles. A
// tiny local height field exists only while releasing this one assembly.
function seat(g,source,gate){
  const pos=g.attributes.position
  const depth=gate?2:1,across=gate?1:2
  g.computeBoundingBox()
  const origin=g.boundingBox.min.toArray()
  const span=g.boundingBox.max.clone().sub(g.boundingBox.min).toArray()
  const spacing=Math.min(112,192/Math.max(span[0],span[across]))
  const width=Math.ceil(span[0]*spacing)+1,height=Math.ceil(span[across]*spacing)+1
  const outer=new Float32Array(width*height).fill(-Infinity)
  const sink=new Float32Array(pos.count)
  // Record the outer face, then retract the corners of any inner triangle
  // crossing it. The vertical gate uses depth in Z instead of Y.
  function project(geometry,lining,vent=false){
    const p=geometry.attributes.position.array,index=geometry.index?.array
    // Match the near range used by the remnant, even for an offscreen release.
    const end=Math.min(geometry.userData.near??geometry.drawRange.count,index?.length??p.length/3)
    const u=i=>(p[i]-origin[0])*spacing,v=i=>(p[i+across]-origin[across])*spacing
    for(let i=0;i<end;i+=3){
      const a=3*(index?index[i]:i),b=3*(index?index[i+1]:i+1),c=3*(index?index[i+2]:i+2)
      const x=u(a),y=v(a),xb=u(b),yb=v(b),xc=u(c),yc=v(c)
      const dx=xb-x,dy=yb-y,ex=xc-x,ey=yc-y,area=dx*ey-dy*ex
      if(Math.abs(area)<1e-8)continue
      const x0=Math.max(0,Math.ceil(Math.min(x,xb,xc))),y0=Math.max(0,Math.ceil(Math.min(y,yb,yc)))
      const x1=Math.min(width-1,Math.max(x,xb,xc)),y1=Math.min(height-1,Math.max(y,yb,yc))
      const z=p[a+depth],dz=p[b+depth]-z,ez=p[c+depth]-z
      let overlap=0
      for(let j=y0;j<=y1;j++)for(let k=x0;k<=x1;k++){
        const s=((k-x)*ey-(j-y)*ex)/area,t=(dx*(j-y)-dy*(k-x))/area
        if(s<0||t<0||s+t>1)continue
        const n=k+j*width,h=z+s*dz+t*ez
        if(vent)outer[n]=Math.min(outer[n],h)
        else if(!lining)outer[n]=Math.max(outer[n],h)
        else if(outer[n]!==-Infinity)overlap=Math.max(overlap,h-outer[n]+.0045)
      }
      if(overlap>0){
        sink[a/3]=Math.max(sink[a/3],overlap)
        sink[b/3]=Math.max(sink[b/3],overlap)
        sink[c/3]=Math.max(sink[c/3],overlap)
      }
    }
  }
  for(const m of source.children)if(m.isMesh&&!m.material.transparent)project(m.geometry,false)
  // The rally vents are a separate batch on top of the bonnet. Their
  // return lips extend under the enamel, especially across a hard crease.
  const vents=source.getObjectByName('Heat extractors')
  if(vents)for(const m of vents.children)if(m.isMesh)project(m.geometry,false,true)
  project(g,true)
  // Narrow fasteners and cooling slats may fall between samples.
  for(let i=0;i<pos.count;i++){
    const a=3*i,x=Math.round((pos.array[a]-origin[0])*spacing),y=Math.round((pos.array[a+across]-origin[across])*spacing)
    const n=x+y*width
    let cap=outer[n]
    if(x&&y&&x+1<width&&y+1<height){
      // Include a sloping neighbour, but never snap onto a vertical lip.
      const edge=Math.min(outer[n-1],outer[n+1],outer[n-width],outer[n+width])
      if(edge>cap-.022)cap=Math.min(cap,edge+.001)
    }
    const bottom=pos.array[a+depth]-sink[i]
    pos.array[a+depth]=cap===-Infinity?bottom:Math.min(bottom,cap-.003)
  }
}

// Construct only when a lid comes off. A full-size engine pressing or
// gate liner has already come away with its donor, including its hardware.
export function innerLid(out,source,bit,spec,marks,transform){
  if(bit!==parts.bonnet&&bit!==parts.boot)return
  const front=bit===parts.bonnet,gate=!front&&spec.estate
  if(!front&&(spec.pickup||spec.loads.key==='m461'))return
  if(source.getObjectByName(gate?'Tailgate lining':front?'Bonnet reinforcement and latch':'Engine lid bracing and vents'))return
  const p=shellFor({family:spec.loads.key,raid:spec.raid,wild:spec.wild})
  const b=stamp()
  if(gate)liftgate(b)
  else lid(b,p,front)
  const geometry=b.finish()
  const material=new MeshStandardMaterial({name:'Pressed zinc and aged hardware',vertexColors:true,
    side:DoubleSide,roughness:.53,metalness:gate?.14:.34})
  const m=new Mesh(geometry,material)
  m.name=gate?'Liftgate interior card':'Inner lid pressing and latch'
  // Follow the same rest stations and the same release-time crease as
  // the skin. Cargo trim on the Break is fitted after the tail sweep.
  const pos=geometry.attributes.position
  if(!gate){
    geometry.setAttribute('normal',new Float32BufferAttribute(pos.array.length,3))
    if(front&&!p)formNose(geometry)
    panelWarp(p,spec.estate)(m)
  }
  pos.array.set(pressSamples(pos.array,marks,1,panelFrame(p,spec.estate,spec.battle)))
  seat(geometry,source,gate)
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  m.matrixAutoUpdate=false
  m.matrix.copy(transform)
  m.layers.mask=out.children[0].layers.mask
  m.castShadow=m.receiveShadow=true
  m.userData.ownGeometry=m.userData.ownMaterial=true
  out.add(m)
}
