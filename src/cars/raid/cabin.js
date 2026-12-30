import * as T from 'three'
import {group,mesh,block,axial,ring,tube,canvasMap} from '../dacia1300/cabParts.js'

const pi=Math.PI,tau=2*pi
const paint=(source,color)=>{
  const finish=source.clone()
  finish.color.setHex(color)
  return finish
}

export function wrappedWheel(wheel,m,crest){
  // The hand solver uses this rim radius in both onboard cameras.
  const black=paint(m.padded,0x1b1a1b)
  black.roughness=.91
  const centre=paint(m.rubber,0xfab425)
  const anodised=paint(m.graphite,0x242629)
  mesh(wheel,new T.TorusGeometry(.189,.0152,20,132),black)
  ring(wheel,black,.1755,.0029,0,0,.0057,140)
  for(const [a,d,mat] of [[-.065,.13,centre],[-.086,.019,m.seam],[.067,.019,m.seam]]){
    const patch=new T.TorusGeometry(.189,.0156,20,9,d)
    mesh(wheel,patch,mat,0,0,0,0,0,pi/2+a)
  }
  for(let i=0;i<99;i++){
    const a=tau*i/99
    if(Math.abs(a-pi/2)<.1)continue
    block(wheel,m.lacquer,.006,.0015,.0015,.177*Math.cos(a),.177*Math.sin(a),.0095,0,0,0,a+1.94)
  }
  // Laser-cut aluminium spiders, three open lightening holes each.
  const cut=new T.Shape()
  cut.moveTo(.022,.031)
  cut.bezierCurveTo(.067,.016,.134,.014,.181,.031)
  cut.lineTo(.181,-.031)
  cut.bezierCurveTo(.113,-.013,.071,-.016,.022,-.032)
  cut.closePath()
  for(let i=0;i<3;i++){
    const hole=new T.Path()
    hole.absarc(.073+.033*i,0,.011-.0009*i,0,tau,false)
    cut.holes.push(hole)
  }
  const geo=new T.ExtrudeGeometry(cut,{depth:.006,bevelSize:.0008,bevelThickness:.001,bevelSegments:1,curveSegments:9})
  for(const a of [-.088,-pi+.088,-pi/2]){
    const arm=group(wheel,0,0,0,0,0,a)
    mesh(arm,geo.clone(),anodised,0,0,.002,0,.033)
    block(arm,black,.049,.048,.03,.165,0,-.0005,.014)
  }
  axial(wheel,m.black,.049,.027,0,0,-.005,.047)
  axial(wheel,anodised,.051,.01,0,0,.011)
  ring(wheel,m.graphite,.05,.0014,0,0,.015)
  for(let i=0;i<6;i++){
    const a=tau*(i+.5)/6,x=.041*Math.cos(a),y=.041*Math.sin(a)
    axial(wheel,m.metal,.0047,.004,x,y,.017,.0048,8)
    axial(wheel,m.black,.0024,.001,x,y,.019,.0024,6)
  }
  axial(wheel,m.black,.031,.019,0,0,.019,.033)
  ring(wheel,m.graphite,.03,.0011,0,0,.029)
  mesh(wheel,new T.PlaneGeometry(.037,.037),crest(),0,0,.0298)
}

export function hydraulicLever(base,lever,m){
  lever.position.set(.338,-.746,-.207)
  const bracket=group(base,.338,-.753,-.207)
  block(bracket,m.graphite,.086,.029,.215,0,-.007,.064,.005)
  for(const s of [-1,1]){
    block(bracket,m.metal,.008,.063,.071,.021*s,.025,0,.004)
    tube(bracket,m.graphite,.009,[[.021*s,.022,0],[.03*s,.022,0]],1,6)
  }
  axial(bracket,m.metal,.018,.137,0,.021,.129)
  axial(bracket,m.bakelite,.019,.042,0,.021,.062)
  block(lever,m.graphite,.026,.267,.027,0,.135,0,.006)
  for(let i=1;i<=5;i++){
    axial(lever,m.seam,.007,.002,0,.031*i+.035,.013,.007,12)
  }
  tube(lever,m.metal,.015,[[0,.211,0],[0,.277,0]],1,14)
  tube(lever,m.rubber,.02,[[0,.24,0],[0,.388,0]],1,19)
  for(let i=0;i<9;i++)
    ring(lever,m.black,.0203,.0013,0,.251+.014*i,0,24).rotation.x=pi*.5
  tube(lever,m.lacquer,.021,[[0,.377,0],[0,.39,0]],1,18)
  mesh(lever,new T.CylinderGeometry(.019,.019,.004,18),m.seam,0,.392,0)
}

export function tripComputer(shell,m){
  const unit=group(shell,.658,-.258,-.706,-.117,-.136)
  block(unit,m.black,.305,.123,.114,0,0,-.015,.009)
  block(unit,m.graphite,.288,.109,.021,0,0,.043,.004)
  block(unit,m.seam,.251,.087,.009,-.008,0,.052,.003)
  for(const s of [-1,1]){
    for(const h of [-.046,.046])axial(unit,m.metal,.0037,.003,s*.136,h,.054,.0037,6)
    axial(unit,s>0?m.lacquer:m.bakelite,.009,.009,.127,.014*s,.056,.009,14)
  }
  const screen=canvasMap(512,160,()=>{})
  const c=screen.image.getContext('2d')
  const digits=new T.MeshBasicMaterial({map:screen,toneMapped:false})
  mesh(unit,new T.PlaneGeometry(.236,.074),digits,-.008,0,.057)
  let distance=-1,heat=-1
  return (view)=>{
    const d=Math.floor((view.odometer||0)/10),h=Math.round(view.condition?.temperature??83)
    if(d===distance&&h===heat)return
    distance=d;heat=h
    c.fillStyle='#111412';c.fillRect(0,0,512,160)
    c.fillStyle='#bba992';c.font='bold 31px Arial'
    c.fillText('TRIP     km',25,44)
    c.fillText('APĂ    °C',324,44)
    c.fillStyle='#6b6b64';c.fillRect(299,10,3,140)
    c.fillStyle='#ffb44d';c.font='bold 83px monospace'
    c.fillText((d/100).toFixed(2).padStart(5,'0'),20,128)
    if(h>=107)c.fillStyle='#ff3e1a'
    c.fillText(String(h).padStart(3,' '),332,128)
    screen.needsUpdate=true
  }
}

function shiftLights(fixed,cabin,m){
  // Above the centre vents, clear of the wheel at either steering lock.
  const x0=.282,y=-.136,z=-.757
  const frame=group(fixed,x0,y,z,-.094)
  block(frame,m.black,.115,.012,.029,0,-.015,0,.002)
  block(frame,m.black,.129,.027,.046,0,0,0,.007)
  const lamps=[]
  for(let i=0;i<5;i++){
    const x=(i-2)*.023
    axial(frame,m.graphite,.0096,.005,x,0,.021,.0098,16)
    const bright=new T.Color([0x6fff68,0x6fff68,0xffbb27,0xff490a,0xff3305][i])
    const material=new T.MeshBasicMaterial({color:bright,toneMapped:false})
    const dot=mesh(cabin,new T.CircleGeometry(.0075,16),material,x+x0,y+.0025,z+.025,-.094)
    dot.name='Shift lamp '+(i+1)
    lamps.push({material,bright,threshold:[4900,5480,6070,6480,6760][i]})
  }
  return rpm=>{
    for(const l of lamps)l.material.color.copy(l.bright).multiplyScalar(rpm>=l.threshold?1:.056)
  }
}

export function competitionCabin(fixed,cabin,m){
  const trip=tripComputer(fixed,m),shift=shiftLights(fixed,cabin,m)
  for(const s of [-1,1]){
    // Follow the lower section of each door opening. The upper tubes
    // sit behind the windscreen trim to preserve the corner sightlines.
    const x=.34+s*.703
    const base=group(fixed,x,-.731,-.135)
    block(base,m.graphite,.092,.032,.968,0,-.104,-.055,.005)
    tube(base,m.metal,.021,[[0,-.095,-.561],[0,.307,.386]])
    tube(base,m.metal,.021,[[0,.208,-.562],[0,-.094,.399]])
    tube(base,m.rubber,.024,[[0,.175,.064],[0,.299,.361]])
    tube(base,m.metal,.023,[[0,-.11,-.569],[0,.31,-.569],[0,.494,-.587]])
    block(base,m.graphite,.048,.077,.072,0,.095,-.127,.007)
    for(const u of [-1,1]){
      const x=.34+s*.338+.233*u
      block(fixed,m.rubber,.091,.171,.414,x,-.573,-.124,.043,.056)
      block(fixed,m.lacquer,.027,.009,.207,x-.011*u,-.489,-.123,.003,.056)
      block(fixed,m.graphite,.04,.021,.084,x-.023*u,-.48,-.063,.004,.056)
    }
  }
  // Passenger foot brace and the master isolator on the console.
  const brace=group(fixed,.703,-.777,-.574,-.504)
  block(brace,m.metal,.439,.246,.013,0,0,0,.004)
  for(let j=0;j<3;j++)for(let i=-4;i<=4;i++)axial(brace,m.seam,.016,.004,i*.046,(j-1)*.063,.006,.016,12)
  const kill=group(fixed,.558,-.416,-.724,-.095)
  block(kill,m.black,.104,.09,.077,0,0,-.013,.005)
  axial(kill,m.metal,.032,.018,0,0,.029)
  axial(kill,m.black,.029,.019,0,0,.033)
  block(kill,m.lacquer,.015,.063,.029,0,0,.048,.003,0,0,.81)
  return view=>{
    trip(view)
    shift(view.rpm||0)
  }
}
