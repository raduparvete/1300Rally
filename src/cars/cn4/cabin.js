import * as T from 'three'
import {axial,block,canvasMap,group,mesh,ring,surface,tube} from '../dacia1300/cabParts.js'
import {distanceWindow} from '../dacia1300/cabDials.js'
import {drawArc,letters,reading} from '../coachworks/gaugeFaces.js'
import {tank} from '../../mass.js'

// The black moulded dash of the last 1310: one flat cluster and a tall centre
// panel below a common hood, and a lower, padded half before the passenger.
const {smoothstep,lerp}=T.MathUtils
const grey=(base,color,roughness)=>{
  const finish=base.clone()
  finish.color.setHex(color)
  if(roughness)finish.roughness=roughness
  return finish
}
const start=-.455,end=1.115,middle=.33
const bow=x=>-.022*((x-middle)/.78)**2
const hood=x=>smoothstep(x,-.318,-.246)*(1-smoothstep(x,.502,.588))

function pads(shell,m,pad){
  const deck=[[-.2,-.785,1],[-.203,-.744,1],[-.198,-.732,1],[-.187,-.727,1],[-.177,-.736,1],[-.172,-.757,1],
    [-.17,-.79,.98],[-.171,-.87,.72],[-.181,-.965,.16],[-.198,-1.005,0],[-.23,-1.035,0]]
  surface(shell,pad,128,deck.length-1,(u,v,i,j)=>{
    const x=lerp(start,end,u),[y,z,f]=deck[j],rise=hood(x)*f
    return [x,y+.054*rise,z+.05*rise+bow(x)]
  })
  // A soft roll takes the deck down to the lid of the glovebox.
  const face=[[-.323,-.8],[-.323,-.757],[-.317,-.741],[-.302,-.733],[-.27,-.7275],[-.235,-.7285],[-.212,-.7345],[-.199,-.746],[-.197,-.775]]
  for(const [from,to] of [[start,-.236],[.5,end]])surface(shell,pad,32,face.length-1,(u,v,i,j)=>{
    const x=lerp(from,to,u),[y,z]=face[j],rise=hood(x)*smoothstep(j,3,7)
    return [x,y+.054*rise,z+.05*rise+bow(x)]
  })
  // The hollow below the brow, and the walls at both ends of it.
  block(shell,m.black,.77,.19,.03,.135,-.235,-.795)
  for(const [x,turn] of [[-.241,.1],[.511,-.12]])block(shell,pad,.018,.176,.07,x>0?.506:x,-.226,-.744,.008,.19,turn)
}

function louvre(panel,m,x,y,w,h,columns){
  const frame=group(panel,x,y,.004)
  const fin=grey(m.bakelite,0x303236,.42)
  block(frame,fin,w+.016,h+.016,.016,0,0,-.002,.006)
  block(frame,m.seam,w,h,.006,0,0,.0045,.003)
  for(let i=1;i<columns;i++)block(frame,fin,.0028,h,.012,i*w/columns-w/2,0,.0085)
  for(const s of [-.25,.25])block(frame,fin,w,.0034,.013,0,s*h,.0098,0,-.2)
  block(frame,m.bakelite,.012,.016,.008,w*.12,0,.0175,.002)
}

function knob(panel,m,x,y,r){
  axial(panel,m.seam,r+.005,.004,x,y,.002,r+.006,36)
  ring(panel,m.graphite,r+.004,.0009,x,y,.004,36)
  axial(panel,m.bakelite,r,.008,x,y,.007,r*1.04,32)
  block(panel,m.bakelite,.0085,r*1.9,.02,x,y,.016,.0035)
  block(panel,m.ivory,.0014,r*.6,.0006,x,y+r*.55,.0263)
}

// White pictograms, drawn in cells of 64 by 64 units.
const draw={
  window(c){c.strokeRect(-20,-14,40,28);for(const x of [-9,0,9]){c.beginPath();c.moveTo(x,9);c.quadraticCurveTo(x+7,3,x,-1);c.quadraticCurveTo(x-6,-5,x,-9);c.stroke()}},
  fog(c){c.beginPath();c.arc(-2,0,14,-Math.PI/2,Math.PI/2);c.closePath();c.stroke();for(const y of [-9,0,9]){c.beginPath();c.moveTo(-10,y);c.lineTo(-25,y+4);c.stroke()}},
  hazard(c){for(const r of [23,12]){c.beginPath();for(let i=0;i<3;i++)c.lineTo(r*Math.sin(i*Math.PI*2/3),5-r*Math.cos(i*Math.PI*2/3));c.closePath();c.stroke()}},
  fan(c){for(let i=0;i<4;i++){c.save();c.rotate(i*Math.PI/2);c.beginPath();c.ellipse(0,-11,6,11,.5,0,7);c.fill();c.restore()}},
  battery(c){c.strokeRect(-21,-10,42,24);c.fillRect(-15,-16,8,6);c.fillRect(7,-16,8,6);c.fillRect(-14,0,9,3);c.fillRect(6,0,9,3);c.fillRect(9,-3,3,9)},
  oil(c){c.beginPath();c.moveTo(-24,-5);c.lineTo(-10,3);c.lineTo(-10,14);c.lineTo(14,14);c.lineTo(25,-3);c.lineTo(11,3);c.lineTo(-10,3);c.stroke();c.fillRect(-5,-7,12,4)},
  heat(c){c.fillRect(-2,-20,5,27);c.beginPath();c.arc(0,9,7,0,7);c.fill();for(const y of [-15,-7])c.fillRect(4,y,9,3);for(const x of [-22,14])c.fillRect(x,14,9,3)},
  brake(c){c.beginPath();c.arc(0,0,14,0,7);c.stroke();for(const s of [-1,1]){c.beginPath();c.arc(0,0,21,s>0?-.8:Math.PI-.8,s>0?.8:Math.PI+.8);c.stroke()}c.fillRect(-2,-9,4,11);c.fillRect(-2,5,4,4)},
  lamp(c){c.beginPath();c.arc(-3,0,14,-Math.PI/2,Math.PI/2);c.closePath();c.stroke();for(const y of [-10,-3,4,11])c.fillRect(-26,y-1.5,17,3)},
  pump(c){c.strokeRect(-14,-17,21,32);c.fillRect(-9,-12,11,9);c.beginPath();c.moveTo(7,-6);c.lineTo(15,-1);c.lineTo(15,11);c.stroke()},
  engine(c){c.strokeRect(-14,-9,26,21);c.fillRect(-9,-17,15,4);c.fillRect(-3,-14,3,5);c.fillRect(-23,-4,4,12);c.fillRect(-20,1,6,3);c.fillRect(12,-3,8,11)},
  arrows(c){for(const s of [-1,1]){c.beginPath();c.moveTo(s*28,0);c.lineTo(s*13,-13);c.lineTo(s*13,-5);c.lineTo(s*4,-5);c.lineTo(s*4,5);c.lineTo(s*13,5);c.lineTo(s*13,13);c.closePath();c.fill()}}
}
const stamp=(c,name,x,y,size,color)=>{
  c.save()
  c.translate(x,y);c.scale(size/64,size/64)
  c.strokeStyle=c.fillStyle=color;c.lineWidth=4;c.lineJoin='round'
  draw[name](c)
  c.restore()
}

// Both large dials and the small gauges share one sheet, 1 px to .3 mm.
const plate={w:.432,h:.135,scale:10000/3}
const dials={
  rpm:{x:-.128,y:-.001,r:.055,scale:[0,8000,-122,122]},
  kph:{x:.003,y:-.001,r:.057,scale:[0,180,-126,126]},
  temperature:{x:.111,y:-.011,r:.034,scale:[50,125,-138,-32]},
  fuel:{x:.156,y:-.011,r:.034,scale:[0,1,138,32]}
}
const warnings=[
  ['charge','battery',.133,.047,0xff3a22],['oil','oil',.161,.047,0xff3a22],['temperature','heat',.105,.047,0xff3a22],
  ['parking brake','brake',-.066,.047,0xff3a22],['lights','lamp',-.064,-.053,0x43e06c],['reserve','pump',.194,-.038,0xffa62c],
  ['engine','engine',.194,.03,0xffa62c]
]
function print(){
  return canvasMap(1440,450,(c,w,h)=>{
    c.fillStyle='#0d0f11';c.fillRect(0,0,w,h)
    const place=(d,f)=>{c.save();c.translate(w/2+d.x*plate.scale,h/2-d.y*plate.scale);f(d.r*plate.scale);c.restore()}
    const round=(id,major,minor,label,red)=>place(dials[id],r=>{
      const {scale}=dials[id],[lo,hi]=scale
      const back=c.createRadialGradient(0,0,8,0,0,r)
      back.addColorStop(0,'#1b1e21');back.addColorStop(1,'#101214')
      c.fillStyle=back;c.beginPath();c.arc(0,0,r+7,0,7);c.fill()
      if(red)drawArc(c,r-5,reading(scale,red)*180/Math.PI,scale[3],11,'#d8402d')
      for(let v=lo;v<=hi;v+=minor){
        const a=reading(scale,v),large=v%major===0
        c.save();c.rotate(a);c.fillStyle='#eceeec'
        c.fillRect(large?-2.6:-1.5,-r,large?5.2:3,large?21:13)
        c.restore()
        if(large)letters(c,String(label(v)),Math.sin(a)*(r-40),-Math.cos(a)*(r-40),25,'#eceeec')
      }
    })
    round('rpm',1000,500,v=>v/100,6000)
    round('kph',20,10,v=>v)
    place(dials.rpm,()=>{letters(c,'ELECTRONIC',0,-52,17,'#c9cccb');letters(c,'x100',0,72,20,'#c9cccb')})
    place(dials.kph,()=>letters(c,'km/h',0,103,20,'#c9cccb'))
    for(const [id,mark,ends] of [['temperature','heat',[[-138,-119],[-52,-32]]],['fuel','pump',[[119,138]]]])place(dials[id],r=>{
      const {scale}=dials[id],a=Math.min(scale[2],scale[3]),b=Math.max(scale[2],scale[3])
      drawArc(c,r,a,b,3,'#dfe2e0')
      for(let i=0;i<5;i++){
        c.save();c.rotate((a+(b-a)*i/4)*Math.PI/180);c.fillStyle='#eceeec'
        c.fillRect(-2,-r,4,i%2?11:19);c.restore()
      }
      const [from,to]=ends.at(-1)
      drawArc(c,r-5,from,to,9,'#d8402d')
      stamp(c,mark,id==='fuel'?37:-37,132,34,'#c9cccb')
    })
    stamp(c,'arrows',w/2+.1335*plate.scale,h/2+.007*plate.scale,52,'#2a5c3b')
    for(const [,icon,x,y,color] of warnings)stamp(c,icon,w/2+x*plate.scale,h/2-y*plate.scale,38,'#'+new T.Color(color).multiplyScalar(.17).getHexString())
    letters(c,'ELECTROPRECIZIA',w/2+.128*plate.scale,h/2+.057*plate.scale,12,'#6f7473')
  })
}
const icons=()=>canvasMap(512,64,c=>{
  for(const [i,[,icon]] of warnings.entries())stamp(c,icon,i*64+32,32,60,'#ffffff')
})

function cluster(shell,dynamic,m,trim){
  const seat=[-.012,-.227,-.709,-.2]
  const panel=group(shell,...seat),live=group(dynamic,...seat)
  // Moulded frame, sloped inwards to the single flat lens.
  const outline=(w,h)=>a=>{
    const c=Math.cos(a),s=Math.sin(a),k=(Math.abs(c)**9+Math.abs(s)**9)**(-1/9)
    return [w*k*c,h*k*s]
  }
  const outer=outline(.232,.0805),inner=outline(.2145,.0665)
  surface(panel,trim,96,4,(u,v,i,j)=>{
    const a=-Math.PI*2*u,o=outer(a),n=inner(a),t=[0,0,.16,1,1][j],z=[-.05,.016,.0205,.017,.0005][j]
    return [lerp(o[0],n[0],t),lerp(o[1],n[1],t),z]
  })
  const face=new T.MeshBasicMaterial({map:print(),toneMapped:false})
  mesh(panel,new T.PlaneGeometry(plate.w,plate.h),face,0,0,.001)
  const orange=new T.MeshBasicMaterial({color:0xff6a2a,toneMapped:false})
  const needles={}
  for(const [id,{x,y,r}] of Object.entries(dials)){
    const small=r<.04,len=r-(small?.0045:.008)
    const needle=needles[id]=group(live,x,y,small?.0045:.0062)
    needle.name=id+' pointer'
    const shape=new T.Shape()
    for(const [px,py] of [[-.0016,-.006],[-.0006,len],[.0006,len],[.0016,-.006]])shape.lineTo(px,py)
    const cut=new T.ShapeGeometry(shape)
    mesh(needle,cut,m.seam,.0007,-.0007,-.0016)
    mesh(needle,cut,orange)
    axial(panel,m.bakelite,small?.004:.0072,.0042,x,y,small?.006:.0076,small?.005:.0085,22)
  }
  // Total above the pivot of the speedometer, trip below it.
  const total=distanceWindow(group(panel,dials.kph.x,dials.kph.y+.042,-.0105))
  const trip=distanceWindow(group(panel,dials.kph.x,dials.kph.y-.0015,-.0105))
  const sheet=icons(),bulbs={}
  for(const [i,[name,,x,y,color]] of warnings.entries()){
    const g=new T.PlaneGeometry(.0114,.0114),uv=g.attributes.uv
    for(let k=0;k<uv.count;k++)uv.setX(k,(i+uv.getX(k))/8)
    const lamp=mesh(live,g,new T.MeshBasicMaterial({map:sheet,color,alphaTest:.42,toneMapped:false}),x,y,.0026)
    lamp.name=name+' lamp'
    bulbs[name]=on=>{lamp.visible=on}
  }
  const glare=canvasMap(512,160,(c,w,h)=>{
    const sky=c.createLinearGradient(w*.35,-30,w*.55,h)
    for(const [t,a] of [[0,.02],[.3,.075],[.44,.055],[.46,.025],[1,.02]])sky.addColorStop(t,'rgba(196,208,218,'+a+')')
    c.fillStyle=sky;c.fillRect(0,0,w,h)
  })
  mesh(panel,new T.PlaneGeometry(.428,.133),new T.MeshBasicMaterial({map:glare,transparent:true,depthWrite:false,toneMapped:false}),0,0,.0115)
  return {face,needles,total,trip,bulbs}
}

function legends(){
  // Six key symbols in the upper half, the heater scale in the lower one.
  const map=canvasMap(768,256,(c,w)=>{
    c.clearRect(0,0,w,256)
    for(const [i,name] of ['window','lamp','fog'].entries())stamp(c,name,64+128*i,64,74,'#d9dcda')
    stamp(c,'hazard',448,64,74,'#e8442c')
    c.fillStyle='#cf4030'
    c.beginPath();c.moveTo(250,184);c.lineTo(520,176);c.lineTo(520,196);c.closePath();c.fill()
    for(const x of [170,250,330,410,490,570]){c.fillStyle='#d9dcda';c.fillRect(x-1.5,206,3,11)}
    stamp(c,'window',150,170,40,'#d9dcda');stamp(c,'fan',610,170,40,'#d9dcda')
    for(const [x,s] of [[170,'0'],[330,'1'],[490,'2']])letters(c,s,x,234,24,'#d9dcda')
  })
  return new T.MeshBasicMaterial({map,alphaTest:.3,toneMapped:false})
}
const cut=(w,h,u0,u1,v0,v1)=>{
  const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,lerp(u0,u1,uv.getX(i)),lerp(v0,v1,uv.getY(i)))
  return g
}

function centre(shell,m,trim){
  const panel=group(shell,.374,-.355,-.711,-.12)
  const shape=new T.Shape()
  for(const [x,y] of [[-.133,.176],[-.133,-.145],[-.112,-.171],[.112,-.171],[.133,-.145],[.133,.176]])shape.lineTo(x,y)
  const body=new T.ExtrudeGeometry(shape,{depth:.052,bevelThickness:.005,bevelSize:.005,bevelSegments:3})
  mesh(panel,body,trim,0,0,-.0635)
  const print=legends(),raised=grey(m.bakelite,0x303236,.44)
  for(let i=0;i<6;i++){
    const key=group(panel,(i-2.5)*.0385,.15,0)
    block(key,m.seam,.0355,.038,.006,0,0,-.003,.002)
    block(key,i===3?grey(m.lacquer,0x7d1c14,.4):raised,.032,.0345,.011,0,0,.0005,.003,-.09)
    if(i<4)mesh(key,cut(.027,.027,i/6,(i+1)/6,.5,1),print,0,.0015,.0074,-.09)
  }
  const heater=group(panel,0,.0925,-.002)
  block(heater,m.black,.238,.057,.008,0,0,0,.004)
  block(heater,m.seam,.232,.051,.002,0,0,.0042,.002)
  mesh(heater,cut(.17,.0425,.14,.86,.0,.5),print,.022,0,.0056)
  block(heater,grey(m.bakelite,0x1f8f4c,.35),.024,.031,.007,-.1,0,.006,.002)
  mesh(heater,cut(.017,.017,.768,.821,.254,.418),print,-.1,0,.0099)
  for(const [y,x] of [[.0165,.063],[-.0165,.059]]){
    block(heater,m.black,.152,.0032,.002,.022,y,.0052)
    block(heater,raised,.017,.0125,.017,x,y,.0135,.003)
    block(heater,m.graphite,.0013,.01,.0006,x,y,.0223)
  }
  for(const s of [-1,1])louvre(panel,m,s*.0585,.0205,.097,.063,5)
  for(const s of [-1,1])knob(panel,m,s*.096,-.054,.0215)
  for(let i=0;i<4;i++)block(panel,raised,.0285,.042,.006,(i-1.5)*.0325,-.054,-.0005,.002)
  axial(panel,m.seam,.0165,.004,-.0935,-.1175,.001,.018,30)
  ring(panel,m.graphite,.0135,.0018,-.0935,-.1175,.003,30)
  axial(panel,m.bakelite,.0118,.013,-.0935,-.1175,.0065,.0122,26)
  block(panel,m.graphite,.007,.007,.0008,-.0935,-.1175,.0134,.001)
  // Open tray for small change, with a paler lip.
  const lip=grey(m.padded,0x55585c,.62)
  block(panel,lip,.17,.055,.007,.036,-.1175,.0005,.004)
  block(panel,m.seam,.156,.0425,.002,.036,-.1155,.0045,.002)
  block(panel,lip,.156,.006,.009,.036,-.1405,.0045,.002)
}

function passenger(shell,m,pad){
  const ends=group(shell,1.036,-.263,-.7345,-.04,-.035)
  block(ends,m.black,.142,.094,.02,0,0,-.004,.006)
  louvre(ends,m,0,0,.114,.066,5)
  const left=group(shell,-.352,-.263,-.7355,-.04,.045)
  block(left,m.black,.142,.094,.02,0,0,-.004,.006)
  louvre(left,m,0,0,.114,.066,5)
  // Small vents for the side windows at both ends of the deck.
  for(const s of [-1,1]){
    const vent=group(shell,middle+s*.752,-.176,-.812,-.95,0,-s*.12)
    block(vent,m.black,.04,.094,.012,0,0,0,.004)
    for(let i=-4;i<=4;i++)block(vent,m.graphite,.034,.0028,.009,0,i*.0095,.005,0,.4)
  }
  // Glovebox: a flat lid with a sunken catch, set back below the pad.
  const box=group(shell,.8,-.389,-.777,.06)
  block(box,m.seam,.584,.142,.03,0,0,-.012,.005)
  const lid=grey(pad,0x3a3c41)
  block(box,lid,.574,.128,.026,0,.001,-.004,.009)
  block(box,m.seam,.088,.029,.004,-.008,.033,.0085,.003)
  block(box,m.bakelite,.078,.021,.008,-.008,.031,.0085,.003)
  block(box,m.graphite,.05,.0024,.003,-.008,.026,.0135)
  block(shell,m.black,.6,.021,.13,.803,-.468,-.813,.008)
  // Knee panel below the cluster, with the fuse lid at its outer end.
  block(shell,lid,.692,.115,.03,-.11,-.374,-.79,.01,.09)
  block(shell,m.black,.7,.026,.09,-.106,-.434,-.806,.01)
  block(shell,m.seam,.1,.066,.004,-.365,-.373,-.7735,.002,.09)
  block(shell,lid,.096,.062,.005,-.365,-.373,-.7725,.002,.09)
}

export function lateStation(shell,dynamic,m){
  const pad=grey(m.padded,0x46484d,.64),trim=grey(m.padded,0x3a3c40,.52)
  pads(shell,m,pad)
  passenger(shell,m,pad)
  centre(shell,m,trim)
  const {face,needles,total,trip,bulbs}=cluster(shell,dynamic,m,trim)
  let before,kmh=0,rev=0
  return (time,speed,rpm,throttle,roll,metres,lights,handbrake,litres=18,c={})=>{
    const dt=time-before,jump=!(dt>0&&dt<.5)
    before=time
    kmh+=(speed-kmh)*(jump?1:1-Math.exp(-13*dt))
    rev+=(rpm-rev)*(jump?1:1-Math.exp(-27*dt))
    needles.kph.rotation.z=-reading(dials.kph.scale,kmh)
    needles.rpm.rotation.z=-reading(dials.rpm.scale,rev)
    needles.fuel.rotation.z=-reading(dials.fuel.scale,litres/tank.capacity+T.MathUtils.clamp(roll,-.12,.12)*.08)
    needles.temperature.rotation.z=-reading(dials.temperature.scale,c.temperature??86)
    total(86719.4+metres*.001);trip(319.2+metres*.001)
    face.color.setHex(lights?0xdff0d2:0xdfe1e0)
    bulbs.lights(!!lights&&((c.lamps||0)&3)!==3)
    bulbs.oil(c.pressure<.52||!!c.failure)
    bulbs.charge(rpm<455||!!c.failure)
    bulbs.engine(rpm<455||!!c.failure)
    bulbs.temperature(c.temperature>107)
    bulbs['parking brake'](!!handbrake||c.linePressure<.6||!!c.corners?.some(w=>w.hose>.84))
    bulbs.reserve(litres<6)
  }
}

// Four moulded spokes run into one broad boss. Its outline is drawn around
// the hub, so every edge flows into the next.
const spokes=[10,170,-57,-123].map(a=>a*Math.PI/180)
function reach(a){
  let r=.052+.012*Math.max(0,Math.cos(2*(a-Math.PI/2)-Math.PI))
  for(const s of spokes){
    const d=Math.atan2(Math.sin(a-s),Math.cos(a-s))
    if(Math.abs(d)>1.45)continue
    const side=Math.abs(Math.sin(d)),along=q=>.0205+.012*Math.exp(-(((q-.186)/.022)**2))+.02*Math.exp(-((q/.074)**2))
    // Walk outwards until the ray leaves the spoke.
    let q=.03
    while(q<.187&&q*side<along(q))q+=.0015
    r=Math.max(r,q)
  }
  return Math.min(.187,r)
}
function boss(){
  return new T.MeshStandardMaterial({roughness:.5,metalness:.05,map:canvasMap(256,256,c=>{
    c.fillStyle='#1d1f21';c.fillRect(0,0,256,256)
    const outline=d=>{
      c.beginPath();c.moveTo(56-d,52-d);c.lineTo(200+d,52-d)
      c.bezierCurveTo(200+d,150,186,188+d,128,222+d);c.bezierCurveTo(70,188+d,56-d,150,56-d,52-d);c.closePath()
    }
    c.lineWidth=7;c.strokeStyle='#0b0c0d';outline(3);c.stroke()
    c.lineWidth=4;c.strokeStyle='#55595c';outline(-1);c.stroke()
    for(const [d,col] of [[3,'#090a0b'],[0,'#5b5f62']]){
      c.fillStyle=col;c.font='900 50px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle'
      c.fillText('DACIA',128+d*.6,116+d,132)
    }
  })})
}
export function lateWheel(wheel,m){
  const resin=grey(m.padded,0x303235,.5)
  mesh(wheel,new T.TorusGeometry(.186,.0145,18,144),resin).scale.z=1.14
  ring(wheel,m.black,.1718,.0006,0,0,0,144)
  const turn=u=>u*Math.PI*2,rows=[0,.2,.4,.6,.78,.9,.96,.99,1]
  const height=r=>.013*(1-smoothstep(r,.05,.17))+.001
  const edge=v=>.0075*(1-Math.sqrt(Math.max(0,1-Math.max(0,(v-.78)/.22)**2)))
  const outline=Array.from({length:361},(_,i)=>reach(turn(i/360)))
  const at=(i,v,z)=>{const a=turn(i/360),r=outline[i]*v;return [r*Math.cos(a),r*Math.sin(a),z(r,v)]}
  surface(wheel,resin,360,rows.length-1,(u,v,i,j)=>at(360-i,rows[j],(r,t)=>height(r)-edge(t)))
  surface(wheel,resin,360,3,(u,v,i,j)=>at(360-i,[1,1,.94,0][j],r=>[height(r)-.0075,-.009,-.013,-.014][j]))
  axial(wheel,m.black,.041,.034,0,0,-.026,.046)
  // Round cap in a groove, with the shield moulded into it.
  axial(wheel,m.seam,.0335,.004,0,0,.0135,.0335,56)
  axial(wheel,resin,.0315,.007,0,0,.0145,.0315,56)
  mesh(wheel,new T.CircleGeometry(.0308,56),boss(),0,0,.0182)
  for(const s of [-1,1])tube(wheel,m.seam,.0007,Array.from({length:9},(_,i)=>{
    const a=Math.PI/2-s*(.42+i*.115),r=.05-.0012*i
    return [r*Math.cos(a),r*Math.sin(a),height(r)+.0002]
  }),20,4)
}

// Black cloth with rows of small pale stitches.
export function cloth(){
  const map=canvasMap(64,64,c=>{
    c.fillStyle='#232427';c.fillRect(0,0,64,64)
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){c.fillStyle=(i+j)%2?'#2b2c30':'#1d1e21';c.fillRect(i*8,j*8,8,8)}
    for(const [x,y] of [[4,3],[36,35]])for(const d of [0,9]){c.fillStyle=d?'#a5a7a9':'#c9cac9';c.fillRect(x,y+d,19,7)}
  })
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(31,29)
  return map
}
// Nothing is chromed inside either.
export function lateMaterials(m){
  m.bright=grey(m.bakelite,0x232427,.46)
  return m
}
export function gaiter(tunnel,m){
  // Square bellows on a moulded console, taller than the rubber cone before it.
  block(tunnel,grey(m.padded,0x2b2d30,.7),.128,.03,.262,0,.022,.018,.008)
  for(let j=0;j<7;j++){
    const s=1-j*.052
    block(tunnel,m.rubber,.086*s,.0095,.094*s,0,.043+j*.0155,-.002*j,.0035)
    block(tunnel,m.black,.07*s,.008,.077*s,0,.0505+j*.0155,-.002*j,.002)
  }
}
