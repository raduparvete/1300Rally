import {BufferAttribute,BufferGeometry,Color,Float32BufferAttribute,ShapeUtils,Vector2} from 'three'
import {tau} from '../dacia1300/extSurface.js'
import {rimScale} from './wheels.js'

const magnesium=spec=>spec.loads.key==='r100'||spec.loads.key==='gordini'

// The R100 and 807 have a bright brake track behind their spokes.
// Leaving it on the wheel would suspend it across empty space.
export const staysOnHub=(mesh,spec)=>magnesium(spec)&&mesh.name==='Satin aluminum'

// The rims of the Maxi and the Vârf reach further out than the mould's 13 inches.
const wideRim=r=>r<=.1||r>=.29?1:(r<.177?.1+(r-.1)*1.29:.1993+(r-.177)*.803)/r
const onePiece=spec=>spec.wild==='varf'
// The Coastă keeps its three nuts, in the raised hub of an open cast wheel.
const eightSpoke=spec=>spec.wild==='coasta'

export function boltCircle(spec,compact,classic){
  const {pickup,raid}=spec,varf=onePiece(spec),maxi=spec.wild==='maxi',alloy=magnesium(spec),family=spec.loads.key
  const logan=family==='logan'
  const count=pickup||maxi?5:logan?4:3,coach=pickup||family==='eleven'||family==='sport'
  // Four studs on a 100 mm circle under the Logan's wheels, in the measure of the mould.
  const pitch=varf?.0305:maxi?.0345:logan?.0471:raid?.054:alloy?.061:coach?.062:.063
  const rotation=maxi||varf?.5*tau/5:raid?.75*tau/10:alloy?.22*tau/3:0
  const centres=Array.from({length:count},(_,i)=>{
    const a=rotation+tau*i/count
    return {a,y:pitch*Math.cos(a),z:pitch*Math.sin(a)}
  })
  const covered=classic&&!pickup&&family!=='sport'||logan&&!compact&&!spec.battle&&!spec.cup
  const seat=varf?.0225:maxi?.014:eightSpoke(spec)?.0305:logan?.066:compact?.0816:raid?.0635:coach?.072:alloy?.0805:.0802
  return {pitch,centres,covered,seat}
}

// The mould on the player's car is 155 mm wide with a rolling radius
// of 290 mm. Rival wheels already carry their dimensions in the vertices.
// In either case negative X is inboard, regardless of which corner tore off.
function pressing(spec,compact,classic,bolts){
  const sx=compact?spec.tyreWidth/.155:1,sr=compact?spec.wheelRadius/.29:1
  const n=compact?24:48
  const family=spec.loads.key,truck=spec.pickup,raid=spec.raid
  const varf=onePiece(spec),maxi=spec.wild==='maxi'||varf,alloy=magnesium(spec),cast=maxi||eightSpoke(spec),open=compact||raid||alloy||spec.battle||spec.cup||cast
  const iron=new Color(0x655f56),dust=new Color(0x514b44),light=new Color(0xb4aea2)
  const face=new Color(open?0x9c978e:0x847e73),worn=new Color(0xd0c8b7)
  const shade=new Color(0x393735),oxide=new Color(0x764828),black=new Color(0x07080a)
  const rubber=new Color(0x272728),rib=new Color(0x393735)
  const pos=[],rgb=[],idx=[],finish=[]
  function point(x,y,z,c){
    const k=family==='logan'?rimScale(Math.hypot(y,z)):maxi?wideRim(Math.hypot(y,z)):1
    pos.push(x*sx,y*k*sr,z*k*sr)
    const grime=.91+.09*Math.sin(48*y+27*z)*Math.cos(62*z-31*y)
    rgb.push(c.r*grime,c.g*grime,c.b*grime)
    if(compact){
      const soft=c===rubber||c===rib||c===black
      finish.push(soft?208:c===worn?86:135,soft?3:c===oxide?58:123,0,0)
    }
  }
  function bridge(a,b,count){
    for(let i=0;i<count;i++){
      const j=(i+1)%count
      idx.push(a+i,b+i,a+j,a+j,b+i,b+j)
    }
  }
  // Follow the rolled edge, safety hump and drop centre of the barrel.
  function turn(rows){
    for(let j=0;j<rows.length;j++){
      const [x,r,c]=rows[j],base=pos.length/3
      for(let i=0;i<n;i++)point(x,r*Math.cos(i*tau/n),r*Math.sin(i*tau/n),c)
      if(j)bridge(base-n,base,n)
    }
  }
  const bead=compact?-.075:-.077
  const barrel=[[bead+.006,.181,black],[bead-.001,.178,rubber],[bead-.002,.176,shade],
    [bead-.003,.174,worn],[bead-.002,.169,light],[-.068,.164,iron],[-.058,.16,dust],
    [-.049,.16,light],[-.046,.158,face],[-.042,.157,iron],
    [-.027,.157,dust],[-.016,.148,shade],[.012,.148,dust],[.031,.15,iron],[.05,.155,shade]]
  // Where the wheel has a dish of its own, that closes the barrel from outside.
  turn(compact?[0,1,3,4,6,9,11,12,14].map(i=>barrel[i]):cast?barrel.slice(0,-2):barrel)
  // Fine raised ribs either side of the lettering track. They stand
  // just proud of the two different carcass profiles.
  for(const [x,r] of compact?[[-.073,.188],[-.075,.211],[-.072,.251]]:
    [[-.077,.184],[-.078,.19],[-.078,.247],[-.077,.253]]){
    turn([[x+.002,r+.002,rubber],[x-.0016,r,rib],[x+.002,r-.002,black]])
  }

  // Pierce the steel itself. Each hole has a rolled entry, a throat,
  // and a dark recess behind it where the outer cap or nut remains.
  function ring(radius,count=n,angle=0,pitch=0,span=radius){
    const c=Math.cos(angle),s=Math.sin(angle)
    return Array.from({length:count},(_,i)=>{
      const a=i*tau/count,r=pitch+radius*Math.cos(a),t=span*Math.sin(a)
      return new Vector2(c*r-s*t,s*r+c*t)
    })
  }
  function plate(x,outer,inner,holes,c){
    const edge=ring(outer),cut=[ring(inner),...holes],base=pos.length/3
    for(const line of [edge,...cut])for(const v of line)point(x,v.x,v.y,c)
    for(const [a,b,d] of ShapeUtils.triangulateShape(edge,cut))idx.push(base+d,base+b,base+a)
  }
  function throat(line,x,end,flare,outer=false){
    const centre=new Vector2()
    for(const v of line)centre.add(v)
    centre.multiplyScalar(1/line.length)
    const rows=outer?[[x-.013,1.52,iron],[x+.003,1.53,face],[x+.006,1.32,light],
      [x+.006,1.11,worn],[x+.0045,.98,shade],[x+.004,.9,black],[x,.83,black]]:
      [[x,1,iron],[x+.0015,flare,worn],[x+.003,flare-.018,shade],[end,flare-.034,black]]
    for(const [j,[h,k,c]] of rows.entries()){
      const base=pos.length/3
      for(const v of line)point(h,centre.x+(v.x-centre.x)*k,centre.y+(v.y-centre.y)*k,c)
      if(j)bridge(base-line.length,base,line.length)
    }
    const last=pos.length/3-line.length
    for(let i=2;i<line.length;i++)idx.push(last,last+i,last+i-1)
  }
  if(!open){
    const count=truck?16:family==='sport'?5:family==='eleven'?(classic?10:8):classic?8:12
    const pitch=truck?.135:family==='sport'?.127:family==='eleven'?.134:classic?.124:.121
    const width=truck?.012:count===5?.043:count===12?.022:.021
    const offset=truck||count===5||family==='eleven'?.5:0
    const holes=Array.from({length:count},(_,i)=>ring(.011,14,tau*(i+offset)/count,pitch,width))
    plate(.033,.15,.099,holes,iron)
    for(const hole of holes)throat(hole,.033,.041,.86)
    turn([[.033,.099,iron],[.031,.094,dust],[.021,.088,light],[.015,.082,iron],[.012,.077,shade]])
  }
  const holes=bolts.centres.map(({a})=>ring(.0105,compact?8:16,a,bolts.pitch))
  const radius=raid?.073:varf?.0575:maxi?.064:.078,bore=maxi?.0195:truck?.033:.029
  // Its flat cast centre leaves the hub face further inboard.
  const back=varf?-.006:maxi?-.012:.006,at=rows=>rows.map(([x,r,c])=>[x+back-.006,r,c])
  plate(back,radius,bore,holes,face)
  for(const hole of holes){
    throat(hole,back,back+.023,.83)
    if(!bolts.covered)throat(hole,bolts.seat,0,0,true)
  }
  turn(at([[open&&!cast?.052:.016,radius-.003,shade],[.013,radius+.001,iron],[.008,radius+.001,light],[.006,radius,face]]))
  turn(at([[.006,bore,light],[.008,bore-.002,oxide],[.022,bore-.002,shade],[.026,bore-.004,black],
    [.026,.0002,black]]))
  if(!compact){
    // Rust witness around the pilot and a small clip-on balance weight.
    turn(at([[.006,radius-.003,dust],[.0053,radius-.004,light],[.0054,radius-.005,iron]]))
    turn(at([[.0059,bore+.008,iron],[.0057,bore+.007,oxide],[.0059,bore+.005,iron]]))
    const start=pos.length/3
    for(let i=0;i<=7;i++){
      const a=2.1+.036*i
      for(const [x,r] of [[-.075,.176],[-.084,.174],[-.084,.164],[-.067,.162]])
        point(x,Math.cos(a)*r,Math.sin(a)*r,i===0||i===7?iron:light)
      if(i)bridge(start+4*(i-1),start+4*i,4)
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(pos,3))
  geometry.setAttribute('color',new Float32BufferAttribute(rgb,3))
  if(compact)geometry.setAttribute('finish',new BufferAttribute(new Uint8Array(finish),4,true))
  geometry.setIndex(idx)
  geometry.computeVertexNormals()
  return geometry
}

// Reuse the donor's steel draw. Retain all original vertex positions
// and normals, excluding only triangles of the mounted brake stand-in.
function lineWheel(source,material,spec,compact,classic,bolts,index){
  const inset=pressing(spec,compact,classic,bolts)
  const g=new BufferGeometry(),p=source.attributes.position,n=p.count
  const extra=inset.attributes.position.count
  for(const [key,attr] of Object.entries(source.attributes)){
    const a=new BufferAttribute(new attr.array.constructor((n+extra)*attr.itemSize),attr.itemSize,attr.normalized)
    a.array.set(attr.array)
    const extend=inset.attributes[key]
    if(extend){
      if(key==='color')for(let i=0;i<extra;i++)a.setXYZ(n+i,extend.getX(i),extend.getY(i),extend.getZ(i))
      else a.array.set(extend.array,attr.array.length)
    }else if(key==='uv'&&compact){
      // This barrel shares the tyre atlas. Keep metal on its plain patch.
      const [u,v]=material.userData.unprinted
      for(let i=n;i<n+extra;i++)a.setXY(i,u,v)
    }
    g.setAttribute(key,a)
  }
  if(!compact){
    const c=material.color,a=new Float32BufferAttribute(new Float32Array(3*(n+extra)),3)
    for(let i=0;i<n;i++)a.setXYZ(i,c.r,c.g,c.b)
    a.array.set(inset.attributes.color.array,n*3)
    g.setAttribute('color',a)
  }
  for(const i of inset.index.array)index.push(i+n)
  g.setIndex(index)
  if(compact)g.userData.near=index.length
  g.setDrawRange(0,index.length)
  inset.dispose()
  return g
}

// Separate the sheared fasteners without cutting into an adjacent spoke
// or the centre cap. The three material batches carry the seat, hex nut
// and exposed end of the stud. All of them use the same bolt circle.
function retained(source,spec,compact,bolts,steel){
  const p=source.attributes.position,index=[]
  const end=compact?source.userData.near:p.count,half=spec.tyreWidth*.5
  const disc=i=>{
    const x=p.getX(i)
    if(compact)return Math.abs(x/half-.395)<.006
    if(spec.battle)return false
    // The brake disc of the rally Logan stays on its hub.
    if(spec.cup)return x>-.027&&x<.025
    return steel&&!spec.raid&&(Math.abs(Math.abs(x)-.0485)<1e-5||Math.abs(Math.abs(x-.008)-.0085)<1e-5)
  }
  const sx=compact?.155/spec.tyreWidth:1,sr=compact?.29/spec.wheelRadius:1
  const fastener=i=>{
    if(p.getX(i)*sx<bolts.seat-.009)return false
    const y=p.getY(i)*sr,z=p.getZ(i)*sr
    for(const c of bolts.centres)if((y-c.y)**2+(z-c.z)**2<.0171**2)return true
    return false
  }
  for(let i=0;i<end;i+=3){
    const a=source.index?.array[i]??i,b=source.index?.array[i+1]??i+1,c=source.index?.array[i+2]??i+2
    if(disc(a)&&disc(b)&&disc(c))continue
    // The truck's tapered grease cap nearly touches a stud but spans
    // more depth than any of the fasteners.
    if(!bolts.covered&&fastener(a)&&fastener(b)&&fastener(c)&&
      Math.max(p.getX(a),p.getX(b),p.getX(c))-Math.min(p.getX(a),p.getX(b),p.getX(c))<.021)continue
    index.push(a,b,c)
  }
  return index
}

export function insideWheel(mesh,material,spec,cache){
  const src=mesh.geometry,compact=!!src.userData.near
  const steel=mesh.name==='Blued steel'
  // The red nuts of the Vârf stay on the hub as well.
  const nuts=onePiece(spec)&&mesh.name==='Signal red'
  if(!compact&&!steel&&!nuts&&!['Satin aluminum','Polished chrome','Shadows and cavities'].includes(mesh.name))return src
  let g=cache.get(src)
  if(!g){
    const classic=mesh.parent.name==='13-inch saloon wheel'
    const bolts=boltCircle(spec,compact,classic)
    const index=retained(src,spec,compact,bolts,steel)
    if(compact||steel)g=lineWheel(src,material,spec,compact,classic,bolts,index)
    else{
      if(index.length===src.attributes.position.count)return src
      g=src.clone().setIndex(index)
      g.setDrawRange(0,index.length)
      delete g.userData.stageSun
    }
    cache.set(src,g)
  }
  if(steel){
    material.color.set(0xffffff)
    material.vertexColors=true
    material.roughness=.515
    material.metalness=.4
  }
  return g
}
