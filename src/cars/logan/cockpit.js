import * as T from 'three'
import {perch} from '../../drivingViews.js'
import {parts as released} from '../../battle/breakage.js'
import {installations} from '../../mass.js'
import {batch,seq,clamp} from '../dacia1300/extSurface.js'
import {group,mesh,canvasMap,batch as merge} from '../dacia1300/cabParts.js'
import {windscreen} from '../dacia1300/cabGlass.js'
import {ignition} from '../dacia1300/cabFittings.js'
import {pressParts} from '../dacia1300/deformation.js'
import {deck} from '../dacia1300/extPaint.js'
import {weatherGlass} from '../dacia1300/mirrorGlass.js'
import {gate} from '../dacia1300/movements.js'
import {lidTurn} from '../dacia1300/attachments.js'
import {temperedGlass,swingSides} from '../doors/cabin.js'
import {loganShape} from './profile.js'
import {loganLinkage} from './screen.js'
import {loganMirror,mirrorFace} from './mirror.js'
import {scuttle} from './glass.js'
import {panels} from './panels.js'
import {both,topUV,flankUV} from './fit.js'
import {column} from './seating.js'
import {areas,place,panel,scales,reading,trimPaint,dialInk,lampInk,lampSymbols,readout} from './prints.js'
import {rallyFinishes,raceWheel,bucket,plainDoor,tripAt,tripLean} from './rallyCabin.js'
import {cabin as fittings,frontSeat,steeringWheel,padAt,plateAt,doorCard,doorFrame,doorPane,pedals,gaiter,gearLever,handbrake,gauges,gaugeLean,screenBorder,lever as pivots} from './interior.js'

// The Logan from the driver's seat. Nothing is stretched here: every part has
// the size and the place it has in the car, seen from the driver's own eyes.
const [ox,oy,oz]=perch('logan').origin
const at=(x,y,z)=>[x-ox,y-oy,z-oz]
const hang=(parent,b)=>{
  const g=b.finish()
  g.position.set(-ox,-oy,-oz)
  parent.add(g)
  return g
}
// Prints lie a hair above the part they are printed on. The ones on the wheel
// and the knob are only pressed in; the others light up with the lamps.
const print=(b,mat,area,fn,n=1,j=1)=>{const uv=place(area);b.grid(mat,n,j,fn,(u,v)=>uv(u,v))}

function wheelAndColumn(cabin,m,k,cup){
  const {centre,lean,radius}=column
  const support=group(cabin,...at(...centre),lean)
  const swing=ignition(support,m,cabin,[.064,-.037,-.1])
  merge(support)
  const wheel=group(cabin,...at(...centre),lean)
  wheel.name='Dacia steering wheel'
  // Radius of the rim for the hands, where the driver sits and the passenger.
  Object.assign(wheel.userData,{radius,sit:[.033,.02,.04],beside:[.005,.035,-.045]})
  const b=batch('Rim, pad and spokes')
  if(cup)raceWheel(b,k,2)
  else{
    steeringWheel(b,k,2)
    const label=(area,y,w,h)=>print(b,k.relief,area,(u,v)=>{const p=padAt((u-.5)*w,y+(v-.5)*h);p[2]+=.0004;return p},16,8)
    label(areas.badge,-.004,.0915,.0357)
    label(areas.bag,-.062,.0505,.0202)
  }
  wheel.add(b.finish())
  return {wheel,swing}
}

// Writing on the console, the airbag lid and the stalks.
function legends(b,k,cup){
  const flat=(area,u,v,w,h,lift)=>print(b,k.print,area,(p,q)=>{
    const [x,y,z]=plateAt(u,v,lift)
    return [x+(p-.5)*w,y+(q-.5)*h,z-(q-.5)*h*.165]
  })
  if(!cup)flat(areas.radio,.5,.795,.178,.0506,.0126)
  for(const [i,u] of [.155,.26,.5,.745,.85].entries())flat([200*i,300,200,200],u,.51,.034,.034,.0095)
  flat(areas.fan,.485,.295,.058,.058,.0014)
  flat(areas.heat,.735,.15,.058,.058,.0014)
  flat(areas.flow,.245,.15,.058,.058,.0014)
}

// ---- Instruments ---------------------------------------------------------------
function instruments(cabin,m,k){
  const frame=group(cabin,...at(...gauges),-gaugeLean)
  frame.name='Logan instruments'
  const {pitch,ring,face,cut,w,h,display:[dx,dy,dw,dh],lamps:[lx,ly,lw,lh]}=panel
  const still=group(frame)
  // Round dials with their foot cut off straight.
  const arc=(r,y)=>{
    const a=Math.asin(y/r),s=new T.Shape()
    s.absarc(0,0,r,a,Math.PI-a,false)
    s.closePath()
    return s
  }
  for(const x of [-pitch,pitch]){
    const bezel=arc(ring,-cut),hole=arc(face,-cut+.0068)
    bezel.holes.push(new T.Path(hole.getPoints(48)))
    mesh(still,new T.ExtrudeGeometry(bezel,{depth:.0035,bevelSize:.0008,bevelThickness:.0008,bevelSegments:2,curveSegments:48}),k.silver,x,0,.0005)
    mesh(still,new T.ShapeGeometry(arc(face+.001,-cut+.006),48),k.dark,x,0,.0012)
  }
  mesh(still,new T.BoxGeometry(dw+.008,dh+.008,.003),k.dark,dx,dy,.001)
  mesh(still,new T.BoxGeometry(lw,lh,.002),k.dark,lx,ly,.0008)
  merge(still)
  const ink=new T.MeshBasicMaterial({map:dialInk(),transparent:true,depthWrite:false,toneMapped:false})
  mesh(frame,new T.PlaneGeometry(w,h),ink,0,0,.0021)
  const lcd=readout()
  const trip=mesh(frame,new T.PlaneGeometry(dw,dh),lcd.material,dx,dy,.0027)
  trip.name='Trip computer'
  const white=new T.MeshBasicMaterial({color:0xf2f4f5,toneMapped:false})
  const needle=(name,x)=>{
    const g=group(frame,x,0,.0072)
    g.name=name+' pointer'
    const s=new T.Shape()
    s.moveTo(-.0014,.003);s.lineTo(-.00055,.0425);s.lineTo(.00055,.0425);s.lineTo(.0014,.003);s.closePath()
    mesh(g,new T.ShapeGeometry(s),white)
    mesh(g,new T.CylinderGeometry(.0058,.0066,.005,28),k.dark,0,0,0,Math.PI/2)
    return g
  }
  const rev=needle('rpm',-pitch),kph=needle('kph',pitch)
  const bulbs={}
  for(const [i,name] of lampSymbols.entries()){
    const colour=new T.Color({lights:0x49e06a,engine:0xffa21f,reserve:0xffa21f}[name]||0xff3a22),off=colour.clone().multiplyScalar(.1)
    const mat=new T.MeshBasicMaterial({map:lampInk(name),transparent:true,depthWrite:false,toneMapped:false})
    const lamp=mesh(frame,new T.PlaneGeometry(.0115,.0115),mat,lx+(i%3-1)*.0132,ly+.0132-Math.floor(i/3)*.0132,.0023)
    lamp.name={brake:'parking brake'}[name]||name
    lamp.name+=' lamp'
    bulbs[name]=on=>mat.color.copy(on?colour:off)
  }
  const capacity=installations.logan.shell.tank.capacity
  let previous,speed=0,revs=0
  return (time,speedNow,rpm,_throttle,roll,metres,lights,hand,litres=25,c={})=>{
    const dt=time-previous,reset=!(dt>0&&dt<.5)
    previous=time
    speed+=(speedNow-speed)*(reset?1:1-Math.exp(-13*dt))
    revs+=(rpm-revs)*(reset?1:1-Math.exp(-27*dt))
    kph.rotation.z=-reading(scales.kph,speed)
    rev.rotation.z=-reading(scales.rpm,revs)
    // Fuel sloshes to the side of the sender as on the older cars.
    const fuel=clamp((litres+T.MathUtils.clamp(roll,-.12,.12)*capacity*.08)/capacity),heat=clamp(((c.temperature??83)-40)/80)
    Object.assign(trip.userData,{fuel,heat})
    lcd.show(48210+metres*.001,metres*.001,fuel,heat,!!lights)
    ink.color.setHex(lights?0xffa04a:0xdfe1e2)
    white.color.setHex(lights?0xffc793:0xf2f4f5)
    k.print.emissiveIntensity=lights?.85:0
    bulbs.lights(lights&&((c.lamps||0)&3)!==3)
    bulbs.oil(c.pressure<.52||!!c.failure)
    bulbs.charge(rpm<455&&!!c.failure)
    bulbs.temperature(c.temperature>107)
    bulbs.brake(hand||c.linePressure<.6||!!c.corners?.some(q=>q.hose>.84))
    bulbs.engine(!!c.failure)
    bulbs.reserve(litres<6)
  }
}

// The co-driver's trip meter: distance on the stage over the speed.
function tripMeter(cabin){
  const unit=group(cabin,...at(...tripAt),tripLean),screen=canvasMap(256,128,()=>{}),c=screen.image.getContext('2d')
  unit.name='Trip meter'
  mesh(unit,new T.PlaneGeometry(.146,.056),new T.MeshBasicMaterial({map:screen,toneMapped:false}),0,.0015,.0246)
  let shown=''
  return view=>{
    const far=((view.odometer||0)/1000).toFixed(2).padStart(6,' '),fast=String(Math.round(Math.abs(view.speed||0))).padStart(3,' ')
    if(shown===far+fast)return
    shown=far+fast
    c.fillStyle='#08090a';c.fillRect(0,0,256,128)
    c.fillStyle='#8d918f';c.font='bold 15px Arial, sans-serif';c.textAlign='left'
    c.fillText('km',222,48);c.fillText('km/h',214,112)
    c.textAlign='right';c.font='bold 58px monospace'
    c.fillStyle='#ff4a24';c.fillText(far.trim(),208,50)
    c.fillStyle='#58e06a';c.fillText(fast.trim(),208,114)
    screen.needsUpdate=true
  }
}

// ---- Gear lever and handbrake -------------------------------------------------------
function levers(cabin,k){
  const stick=group(cabin,...at(...pivots.gear)),brake=group(cabin,...at(...pivots.brake))
  stick.name='Gear lever'
  brake.name='Handbrake'
  const a=batch('Knob'),b=batch('Grip')
  gearLever(a,k,2)
  print(a,k.relief,areas.gate,(u,v)=>[(u-.5)*.031,pivots.knob+.0212-.5*((u-.5)**2+(v-.5)**2)*.018,(.5-v)*.031],8,8)
  handbrake(b,k,2)
  stick.add(a.finish())
  brake.add(b.finish())
  // The leather follows the lever, all of it at the top and nothing at the foot.
  const boot=batch('Gaiter')
  gaiter(boot,k,2,[0,.69,pivots.gear[2]])
  const skin=hang(cabin,boot).children[0].geometry,{position}=skin.attributes,rest=position.array.slice()
  const weight=Float32Array.from({length:position.count},(_,i)=>T.MathUtils.smoothstep(rest[3*i+1],.622,.69))
  const motion={upright:false,knob:new T.Vector3(),handle:new T.Vector3()}
  let x=0,z=0
  return view=>{
    gate(view,motion)
    stick.rotation.z=view.gear?-.1*motion.horizontal:0
    stick.rotation.x=view.gear?.145*motion.longitudinal:0
    brake.rotation.x=.1+.44*motion.brake
    motion.knob.set(0,pivots.knob,0).applyQuaternion(stick.quaternion).add(stick.position)
    motion.handle.set(0,.012,-.212).applyQuaternion(brake.quaternion).add(brake.position)
    const l=.69-pivots.gear[1],dx=-l*Math.sin(stick.rotation.z),dz=l*Math.sin(stick.rotation.x)
    if(Math.abs(dx-x)+Math.abs(dz-z)>1e-5){
      x=dx;z=dz
      for(let i=0;i<weight.length;i++){
        position.array[3*i]=rest[3*i]+x*weight[i]
        position.array[3*i+2]=rest[3*i+2]+z*weight[i]
      }
      position.needsUpdate=true
    }
    return motion
  }
}

// ---- Doors, with the glass that only shows once it is broken ----------------------------
function doors(cabin,k,cup){
  const {glass,stress}=temperedGlass()
  const pin=-.838,end=.14
  const sides=[-1,1].map(s=>{
    const hinge=group(cabin,...at(s*.79,.6,pin))
    hinge.name=(s<0?'Left':'Right')+' cabin door hinges'
    const card=group(hinge,...hinge.position.toArray().map(v=>-v)),b=batch('Door trim')
    ;(cup?plainDoor:doorCard)(b,k,s,false,2)
    doorFrame(b,k,s)
    hang(card,b)
    const index=s<0?0:2,sheet=batch('Pane')
    sheet.grid(glass,8,6,(u,t)=>doorPane(s,s<0?u:1-u,t))
    const pane=hang(card,sheet).children[0],n=pane.geometry.attributes.position.count
    pane.geometry.setAttribute('paneSlot',new T.Float32BufferAttribute(new Float32Array(n).fill(index+1),1))
    pane.name=(s<0?'Left':'Right')+' cabin side glass'
    pane.castShadow=pane.receiveShadow=false
    return {s,hinge,card,index,pane}
  })
  return {end,sides,get:s=>sides[s<0?0:1].card,update:swingSides(sides,stress,end-pin)}
}

// ---- Mirrors ------------------------------------------------------------------------------
function mirrors(cabin,sides,k){
  const silver=new T.MeshBasicMaterial({color:0x273033})
  const mirror=group(cabin,.28,.1,-.31,.03,-.19)
  const shell=batch('Mirror shell')
  // Rounded housing with the long bow of the glass, on a ball joint.
  const across=seq(28,-1,1),row=([h,d])=>across.map(u=>{const e=Math.sqrt(Math.max(0,1-Math.abs(u)**7));return [.126*u,h*(.55+.45*e)+.004*(1-u*u)*Math.sign(h),d-.004*u*u]})
  const strip=rows=>shell.grid(k.dark,across.map((_,i)=>i),rows.map((_,i)=>i),(i,j)=>rows[j][i])
  strip([[.0305,.0035],[.0345,.0035],[.0355,0],[.033,-.012],[.022,-.021],[0,-.025],[-.022,-.021],[-.033,-.012],[-.0355,0],[-.0345,.0035],[-.0305,.0035]].map(row))
  shell.line(k.dark,[[0,.012,-.02],[0,.03,-.03],[0,.055,-.042]],.0085,10,10)
  mirror.add(shell.finish())
  const glass=new T.PlaneGeometry(.236,.236/3.8),uv=glass.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i))
  mesh(mirror,glass,silver,0,0,.003)
  // Door mirrors, the driver's with a live picture.
  const live=silver.clone(),face=mirrorFace()
  const housings=[-1,1].map(s=>{
    const c=face.middle.map((v,i)=>i?v:v*s),outer=group(cabin,...at(...c)),b=batch('Door mirror')
    loganMirror(b,{handle:k.dark,mould:k.dark,chrome:k.trim},s,(x,y,z)=>[s*x-c[0],y-c[1],z-c[2]])
    outer.add(b.finish())
    return outer
  })
  const [outside]=housings,n=face.edge.length,g=new T.BufferGeometry()
  const points=[[...face.middle,.5,.5],...face.edge.map(({point,u,v})=>[...point,.5+u,.5+v])]
  g.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(([x,y,z])=>[face.middle[0]-x,y-face.middle[1],z-face.middle[2]+.0008]),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(points.flatMap(p=>p.slice(3)),2))
  g.setIndex(face.edge.flatMap((_,i)=>[0,1+i,1+(i+1)%n]))
  g.computeVertexNormals()
  live.side=T.DoubleSide
  mesh(outside,g,live)
  outside.name='Driver door mirror'
  const foot=[face.middle[0]-.762,-.0135,-.1315]
  for(const [i,side] of sides.entries())side.card.add(housings[i])
  const bind=(material,texture,tint)=>{
    if(texture===material.map)return
    material.map=texture||null
    material.color.setHex(texture?tint:0x273033)
    material.needsUpdate=true
  }
  return {
    mirror,outside,updateMirror:weatherGlass(live,outside,{width:.134,height:.117,pin:foot}),
    setMirror(centre,door){bind(silver,centre,0xeff4f1);bind(live,door,0xdde8eb)}
  }
}

// ---- Bonnet, wings and scuttle ahead of the glass ----------------------------------------------
// The very panels of the outside, at their true size, so that a dent or an open
// bonnet looks the same from both sides of the glass.
function ahead(hood,m,k,entry){
  const colour=m.paint.clone()
  m.bonnetColours=[colour]
  colour.name=entry.model+' windscreen view'
  colour.side=T.DoubleSide
  const plain=colour.clone()
  if(!entry.roadTrim){
    colour.map=deck(false,entry)
    colour.color.setHex(0xffffff)
  }
  const lid=batch('Moving front panel'),fixed=batch('Fixed front wings'),p=panels()
  both(lid,colour,p.bonnet,topUV)
  both(fixed,plain,p.wing,flankUV)
  scuttle(fixed,k.dark)
  const wings=fixed.finish(),bonnet=lid.finish(),parts=[...bonnet.children,...wings.children]
  for(const part of parts){
    part.geometry.computeBoundingSphere()
    part.castShadow=false
  }
  const crease=pressParts(parts,1,entry),pivot=new T.Group(),[z,y]=loganShape.bonnetHinge
  pivot.name='Cabin bonnet hinge'
  pivot.position.set(0,y,z)
  bonnet.position.copy(pivot.position).negate()
  pivot.add(bonnet)
  hood.add(wings,pivot)
  hood.position.set(-ox,-oy,-oz)
  return c=>{
    crease(c)
    pivot.rotation.x=lidTurn(loganShape)*(c?.lid||0)
    pivot.visible=!(c?.missing&released.bonnet)
  }
}

export function loganCabin(cabin,hood,m,entry){
  const k=trimPaint(),cup=!!entry.cup
  if(cup)Object.assign(k,rallyFinishes(entry))
  k.relief=k.print.clone()
  k.print.emissive=new T.Color(0xff9a45)
  k.print.emissiveMap=k.print.map
  k.print.emissiveIntensity=0
  m.paint=new T.MeshPhysicalMaterial({color:m.paint.color,roughness:.29,metalness:.18,clearcoat:.78,clearcoatRoughness:.17,side:T.DoubleSide})
  k.paint=m.paint
  const still=batch('Logan cabin')
  fittings(still,k,2,{cup,near:true})
  pedals(still,k)
  screenBorder(still,k)
  legends(still,k,cup)
  // From inside the banner is a dull strip against the light.
  if(cup)still.grid(new T.MeshStandardMaterial({name:'Back of the banner',color:new T.Color(entry.banner[0]).multiplyScalar(.42),roughness:.92,side:T.DoubleSide}),30,3,
    (u,v)=>loganShape.windscreen(-1,(1-2*u)*.928,T.MathUtils.lerp(.85,.942,v),.0012))
  hang(cabin,still)
  const seats=batch('Front seats')
  for(const s of [-1,1])(cup?bucket:frontSeat)(seats,k,s,2)
  const chairs=hang(cabin,seats)
  const screenFilm=windscreen(cabin,loganLinkage)
  const {wheel,swing}=wheelAndColumn(cabin,m,k,cup)
  const side=doors(cabin,k,cup),glass=mirrors(cabin,side.sides,k)
  return {doors:side,shifter:levers(cabin,k),screenFilm,wheel,swing,instruments:instruments(cabin,m,k),...glass,rallyEquipment:cup?tripMeter(cabin):null,
    dents:ahead(hood,m,k,entry),mirrorAt:at(0,1.343,-.425),sit(shoulder){chairs.visible=shoulder}}
}
