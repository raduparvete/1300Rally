import * as T from 'three'
import {stubRadius} from '../hubs.js'
import {tau} from './dacia1300/extSurface.js'
import {foundry,alloy,iron,casting,baked,rubber,graphite,galvanised,bright,brass,red} from './dacia1300/machining.js'

// Coordinates in the steering hub. X is outboard and +Z is aft, on
// either side. The skid edge lies in the same plane as the contact probe.
const polar=(x,r,a)=>[x,r*Math.sin(a),r*Math.cos(a)]
const turned=alloy(0xb7b5af,.36,.59)
const patina=alloy(0x655044,.71,.37)
const carrier=alloy(0x666961,.52,.45)
const steel={iron,casting,baked,rubber,graphite,galvanised,bright,brass,red,turned,patina,carrier}
export const brokenBall=-.054

// Keep the lowest outline of the actual brake in the camber plane.
// The lip or dust shield can touch first when the upright has folded.
function skidEdge({attributes:{position:p}}){
  const rows=new Map(),edge=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i)
    if(y<-.05&&y<(rows.get(x)??0))rows.set(x,y)
  }
  for(const [x,y] of [...rows].sort(([a],[b])=>a-b)){
    while(edge.length>1){
      const [u,v]=edge.at(-2),[a,b]=edge.at(-1)
      if((x-u)*(b-v)<(y-v)*(a-u))break
      edge.pop()
    }
    edge.push([x,y])
  }
  return edge
}

export function placeBrake(mesh,rolling){
  mesh.visible=!rolling.visible
  if(!mesh.visible)return
  const tilt=mesh.parent.rotation.z,x=Math.sin(tilt),y=Math.cos(tilt)
  let low=0
  for(const [a,b] of mesh.userData.skid)low=Math.min(low,x*a+y*b)
  // Allow the bearing seat a few mm of vertical compliance. Do not
  // change track, steering, the wheel probe or the arm pivots.
  mesh.position.set(x,y,0).multiplyScalar(-stubRadius-low)
}

export function rearBeamPose(beam,wheels,track){
  const left=wheels[1].hub.position,right=wheels[3].hub.position
  const dx=right.x-left.x,dz=right.z-left.z
  beam.position.copy(left).lerp(right,.5)
  beam.scale.x=left.distanceTo(right)/track
  beam.rotation.z=Math.atan2(right.y-left.y,Math.hypot(dx,dz))
  beam.rotation.y=-Math.atan2(dz,dx)
  beam.updateMatrix()
}

function tools(b,f,compact){
  // Turn the full circle or a short arc of the casting. Close the two
  // cut ends of the caliper, including the recess over the disc.
  // A multiple of eight keeps all four cardinal points even when the
  // compact reflection pass omits every second angular station.
  function turn(mat,profile,n=compact?24:40,angle=0,half=Math.PI){
    const section=profile.map(([x,r])=>new T.Vector2(r,x))
    const g=new T.LatheGeometry(section,n,-angle-half,half*2).rotateZ(-Math.PI/2)
    if(half<Math.PI){
      const offset=n*section.length
      const index=Array.from(g.index.array)
      for(const [a,b,c] of T.ShapeUtils.triangulateShape(section.slice(),[]))
        index.push(a,b,c,offset+c,offset+b,offset+a)
      g.setIndex(index)
    }
    b.add(mat,g)
  }
  // The small fasteners remain visible when the wheel face is seen head
  // on. They drop out of a rival's distant and shadow index ranges.
  function pin(mat,at,r,h,n=6){
    b.add(mat,new T.CylinderGeometry(r,r,h,n).rotateZ(-Math.PI/2),at)
  }
  return {b,f,compact,turn,pin}
}

// `special` is the bolt circle of the wild cars.
function flange({b,f,compact,turn,pin},truck,driven,raid,logan,special){
  const lugs=truck||special?5:logan?4:3,pitch=special?special:raid?.054:truck?.062:logan?.05:.061
  const radius=pitch+.011
  // The wheel and its nuts departed together. Bright shear faces sit at
  // different depths in the corroded stud seats, around a separate pilot.
  turn(f.patina,[[-.003,radius-.006],[.013,radius],[.024,radius],[.026,radius-.005],[.02,radius-.008],[.02,.018]])
  turn(f.casting,[[.026,radius-.005],[.026,.032],[.034,.031],[.035,.027],[.035,.019]],compact?16:32)
  for(let i=0;i<lugs;i++){
    const a=1.13+tau*i/lugs
    const at=x=>polar(x,pitch,a)
    const length=[.008,.0015,.014,.006,.003][i]
    pin(f.graphite,at(.027),.009,.003,compact?8:12)
    pin(f.galvanised,at(.028+length*.5),.0059,length+.001,compact?6:10)
    if(!compact){
      for(let j=.001;j<length-.001;j+=.0022)pin(f.iron,at(.028+j),.0062,.0009,9)
      pin(f.bright,at(.029+length),.005,.0015,7)
      pin(f.iron,polar(.027,pitch-.009,a+Math.PI/lugs),.0042,.002,10)
    }
  }
  if(driven){
    pin(f.iron,[.034,0,0],.024,.01,compact?12:24)
    pin(f.galvanised,[.044,0,0],.019,.016)
    pin(f.graphite,[.052,0,0],.011,.005,compact?8:14)
    if(!compact){
      for(let i=0;i<6;i++)b.box(f.turned,polar(.053,.014,i*tau/6),[.007,.009,.005],.001,[-i*tau/6,0,0])
      b.line(f.bright,[[.054,-.02,.004],[.054,.018,-.003],[.054,.022,-.002],
        [.054,.018,.0002],[.054,-.019,.006],[.054,-.023,.014]],.0013,5,13)
    }
  }else{
    turn(f.galvanised,[[.034,.025],[.04,.025],[.041,.022],[.054,.021],[.059,.017],[.06,0]],compact?12:24)
  }
}

function upright({b,f,compact,pin},steered){
  b.cyl(f.iron,[-.063,0,0],.041,.101,'x',compact?12:20,.05)
  if(!steered)return
  // A sheared lower ball joint has folded up against its carrier. The
  // lower wishbone is attached here instead of hanging below the skid.
  for(const y of [brokenBall,.11]){
    const s=Math.sign(y),z=y*.062
    b.rod(f.iron,[-.087,0,0],[-.099,y-s*.014,z],.024,8)
    b.cyl(f.rubber,[-.099,y-s*.015,z],.021,.025,'y',10,.024)
    b.cyl(f.casting,[-.099,y,z],.022,.018,'y',10)
    if(!compact)b.cyl(f.galvanised,[-.099,y+s*.012,z],.012,.011,'y',6)
  }
  b.rod(f.iron,[-.094,0,.026],[-.103,-.022,.127],.0145,8)
  b.cyl(f.rubber,[-.103,-.021,.127],.019,.027,'y',10)
  b.cyl(f.galvanised,[-.103,-.003,.127],.012,.011,'y',6)
  if(!compact)for(const y of [-.029,.029])pin(f.galvanised,[-.111,y,.027],.008,.013)
}

function disc(t,entry,front){
  const {b,f,compact,turn,pin}=t
  const vent=front&&(entry.works||entry.raid||entry.wild==='varf'),rear=!front
  const x=vent?-.019:-.009,r=entry.raid?.14:stubRadius
  const a=front?.35:Math.PI-.29,caliper=entry.raid||entry.works||entry.wild==='varf'?f.red:f.carrier
  // Folded splash shield relieved around the caliper, cast iron rim,
  // bright wear track and unworn outer ridge. No emissive highlights.
  turn(f.graphite,[[-.039,.039],[-.029,.09],[-.029,r-.006],[-.025,r-.003]],
    compact?15:31,a+Math.PI,Math.PI-.59)
  turn(f.iron,[[x,.045],[x,r-.002],[x+.002,r],[0,r],[.001,r-.002]])
  // Adjacent bands share edges. Overlaying almost coplanar rings
  // shimmers as the camera moves away from the contact patch.
  let outer=r-.002
  for(const groove of compact?[r-.01]:[r-.006,r-.012,r-.013,.082,.078,.073]){
    turn(f.turned,[[.001,outer],[.001,groove]])
    outer=groove-(compact?.0016:.00083)
    turn(compact?f.iron:f.baked,[[.001,groove],[.001,outer]])
  }
  turn(f.turned,[[.001,outer],[.001,.068]])
  if(vent){
    turn(f.graphite,[[x+.005,r+.0003],[-.005,r+.0003]])
    if(!compact)for(let i=0;i<36;i++){
      const angle=tau*i/36
      b.box(f.baked,polar(-.009,r,angle),[.009,.004,.0015],0,[-angle,0,0])
    }
  }
  turn(f.patina,[[.001,.072],[.003,.07],[.012,.069]])
  // Bridge, facing pads and the two cast fingers straddle the actual
  // wear track. The inboard piston feeds a loop of flexible brake hose.
  turn(f.graphite,[[.002,r-.031],[.002,r],[.007,r],[.007,r-.031],[.002,r-.031]],compact?5:10,a,.41)
  turn(caliper,[[x-.022,r-.035],[x-.024,r+.002],[x-.016,r+.013],[.012,r+.013],
    [.023,r+.005],[.024,r-.022],[.021,r-.032],[.008,r-.032],[.007,r+.003],
    [x-.005,r+.003],[x-.006,r-.035],[x-.022,r-.035]],compact?6:11,a,.43)
  turn(f.graphite,[[.024,r],[.0246,r-.019]],4,a,.117)
  for(const side of [-1,1]){
    const angle=a+.355*side
    b.rod(f.iron,[-.077,0,0],polar(x-.026,r-.023,angle),.013)
    pin(f.galvanised,polar(.024,r-.015,angle),.0075,.008)
    if(!compact){
      turn(caliper,[[.018,r+.006],[.028,r-.006],[.029,r-.027],[.021,r-.036],[.015,r-.024],
        [.018,r+.006]],3,angle-.142*side,.066)
      pin(f.iron,polar(x-.03,r-.018,angle),.011,.018)
    }
  }
  b.cyl(f.casting,polar(x-.029,r-.015,a),.028,.034,'x',compact?10:17)
  const [ax,y,z]=polar(x-.045,r-.015,a)
  pin(f.brass,[ax-.004,y,z],.008,.014)
  const end=rear?[-.111,.036,.004]:[-.114,.114,.004]
  b.line(f.rubber,[[ax-.008,y,z],[-.091,y+.023,z*.96],[-.137,.121,z*.73],
    [-.142,.154,z*.38],end],.0048,6,compact?10:13)
  pin(f.brass,end,.008,.019)
  const clip=[[-.36,.026,.015],[-.24,.033,.019],[-.115,.031,.011],[0,.029,.012],
    [.115,.031,.011],[.24,.033,.019],[.36,.026,.015]]
  const wire=clip.map(([d,x,dr])=>new T.Vector3(...polar(x,r-dr,a+d)))
  b.add(f.bright,new T.TubeGeometry(new T.CatmullRomCurve3(wire),compact?8:16,.0018,compact?4:6))
  if(!compact){
    b.cyl(f.brass,[ax+.011,y+.025,z],.004,.016,'y',6)
    b.cyl(f.rubber,[ax+.011,y+.034,z],.005,.007,'y',8)
  }
  if(rear){
    b.rod(f.galvanised,[ax-.005,y,z],[-.081,-.043,-.092],.007)
    b.line(f.rubber,[[-.081,-.043,-.092],[-.115,-.031,-.108],[-.14,-.02,-.051]],.005,5,7)
  }
  // The Raid starts with larger rotors. Grind a short flat into the
  // unsupported bottom sector, not through the scene's road surface.
  if(vent)b.form(g=>{
    const {position:p}=g.attributes
    for(let i=0;i<p.count;i++)if(p.getY(i)<-stubRadius)p.setY(i,-stubRadius)
  })
}

function drum({b,f,compact,turn},truck){
  const r=stubRadius
  turn(f.graphite,[[-.086,0],[-.086,.059],[-.068,.086],[-.064,.093],[-.052,.094]])
  turn(f.iron,[[-.06,.07],[-.053,.096],[-.021,.1],[-.01,r],[.001,r]])
  turn(f.turned,[[.001,r],[.004,.104]])
  turn(f.iron,[[.004,.104],[.009,.093]])
  turn(f.carrier,[[.009,.093],[.009,.077],[.016,.071],[.016,.043]])
  const fins=truck?20:12
  for(let i=0;i<fins;i++){
    const a=i*tau/fins
    b.add(f.casting,new T.BoxGeometry(.004,.005,.021),polar(.011,.082,a),[-a,0,0])
  }
  if(!compact){
    for(const x of (truck?[-.046,-.036,-.026]:[-.037]))
      turn(f.baked,[[x-.003,.096],[x-.002,.101],[x+.002,.101],[x+.003,.096]],28)
    turn(f.patina,[[.0097,.086],[.0097,.083]])
  }
  b.cyl(f.iron,[-.084,0,0],truck?.056:.048,.071,'x',compact?12:20)
  b.cyl(f.galvanised,[-.11,0,0],truck?.057:.049,.007,'x',compact?12:20)
  b.line(f.rubber,[[-.069,-.041,-.048],[-.115,-.036,-.079],[-.15,-.014,-.044],[-.155,.018,0]],.006,5,9)
}

// Share one mesh per axle between left and right. Its parent hub follows
// camber, setback and steering, but the assembly never travels with the
// detached wheel. Rivals use their own packed lighting and fade shader.
export function exposedBrake(entry={},front,compact){
  const {m,lightBatch}=compact||{}
  const truck=entry.family==='pickup',swing=entry.family==='eleven'
  // The Maxi drives its rear wheels as well, but on uprights with wishbones.
  // So does the Vârf, on a solid axle but with discs all round.
  const mid=entry.wild==='maxi',discs=mid||entry.wild==='varf',live=truck||entry.wild==='lup'
  const rotor=front||swing||discs,driven=front?!swing&&!mid:live||swing||mid
  const name=front?'Exposed front disc':swing||discs?'Exposed rear disc':'Exposed rear drum'
  const b=compact?lightBatch(name,m):foundry(name)
  const f=compact?{iron:m.slats,casting:{...casting,color:casting.colour},graphite:m.seat,rubber:m.pad,bright:m.chrome,
    red:m.red,galvanised:m.trim,patina:m.slats,baked:m.pad,brass:m.trim,turned:m.rim,carrier:m.rim}:steel
  const t=tools(b,f,!!compact)
  if(rotor){
    upright(t,front||mid)
    disc(t,entry,front)
  }else drum(t,truck)
  flange(t,truck,driven,entry.raid,entry.family==='logan',mid?.0345:discs&&.033)
  const mesh=compact?b.finish().children[0]:b.finish((x,y)=>.96-.19*Math.max(0,y*6)-.16*Math.max(0,-x*7))
  mesh.name=name
  mesh.userData.skid=skidEdge(mesh.geometry)
  mesh.visible=false
  return mesh
}
