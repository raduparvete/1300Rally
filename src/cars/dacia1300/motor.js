import {k4m} from '../raid/k4m.js'
import {maxiEngine} from '../wild/maxi/engine.js'
import {varfEngine} from '../wild/varf/engine.js'
import {lupEngine} from '../wild/lup/engine.js'
import {coastaEngine,trumpets,upswept} from '../wild/coasta/engine.js'
import {maxiShift} from '../wild/stance.js'
import {engineName,injectionParts} from '../cn4/engine.js'
import {beltDrive} from './belt.js'
import * as T from 'three'
import {weber,centralInjection,airFlap} from '../coachworks/induction.js'
import {seq,clamp,tau,smooth,mix} from './extSurface.js'
import {foundry,iron,bright,rubber,galvanised,casting,graphite,alloy,enamel,brass,red,ceramic,baked,cavity} from './machining.js'

const sides=[-1,1],fuel=alloy(0xc5ac78,.388,.02)
const blue=alloy(0x14478a,.37,.31),castIron=alloy(0x3e3b38,.66,.48)
const yellow=alloy(0xd6ac38,.414,.048),porcelain=alloy(0xe4ddca,.295,.06)
const bakelite=alloy(0x9d4624,.315,.08),loom=alloy(0x293848,.42,.009)
const steel=alloy(0x7d7772,.407,.74),zinc=alloy(0xa6a692,.412,.616)
const foam=alloy(0x1a1918,.978,.002),factoryLead=alloy(0x214179,.536,.012)
const centres=[-1.687,-1.593,-1.499,-1.405]
const mid=-1.546
function longBlock(b,sport,gordini,injected){
  // The crank centre and bellhousing mate to the lower assembly in underbody.js.
  const metal=sport?casting:castIron,w=sport?.255:.218
  b.box(metal,[0,.469,mid],[w,.229,.416],.025)
  for(const z of centres)b.cyl(metal,[0,.514,z],.081,.21,'y',18)
  b.box(graphite,[0,.564,mid],[w+.03,.008,.427],.003)
  b.box(casting,[0,.614,mid],[w+.024,.092,.424],.009)
  b.ribs(0,.597,mid,w+.037,.052,.39,10,2,zinc)
  b.box(iron,[0,.655,mid],[w-.005,.013,.431],.005)
  for(const s of sides){
    const x=(w/2+.011)*s
    b.rod(iron,[x,.459,-1.676],[x,.459,-1.344],.015)
    b.box(iron,[s*.163,.447,-1.565],[.13,.044,.126],.009,[0,0,-.214*s])
    for(let i=0;i<5;i++){
      const z=mid+(i-2)*.095
      b.bolt([x,.631,z],.009,'x',iron)
      b.bolt([x,.529,z],.009,'x',casting,true)
    }
  }
  // Oil pressure switch, spin-on filter and dipstick on the left.
  b.cyl(sport?blue:enamel,[-.171,.513,-1.64],.046,.108,'x',22)
  b.cyl(iron,[-.12,.513,-1.64],.05,.024,'x',20)
  b.cyl(brass,[-.113,.514,-1.413],.02,.067,'x')
  b.pipe(bright,[[-.128,.462,-1.537],[-.139,.548,-1.537],[-.152,.661,-1.521],[-.166,.703,-1.482]],.004,14,6)
  b.ring(sport?yellow:red,[-.169,.716,-1.481],.014,.0038,'x',15)
  // Cork joint, pressed steel or ribbed alloy rocker cover, breather.
  const color=sport?(gordini?blue:red):enamel
  const head=sport?.193:.149,top=sport?.765:.747
  b.box(rubber,[0,.669,mid],[head+.028,.016,.421],.008)
  b.box(color,[0,.681,mid],[head+.028,.018,.42],.008)
  b.box(color,[0,(top+.68)*.5,mid],[head,top-.68,.406],.03)
  if(sport){
    for(const s of sides){
      for(let i=0;i<4;i++){
        const x=s*(.03+.013*i)
        b.box(color,[x,top,mid],[.006,.013,.345],.002)
        b.box(gordini?casting:bright,[x,top+.006,mid],[.004,.003,.34])
      }
      for(let i=0;i<5;i++)b.bolt([s*.102,.697,mid+(i-2)*.088],.007,'y',zinc,true)
    }
  }else{
    for(const z of [-1.631,-1.448]){
      b.cyl(enamel,[0,top,z],.021,.009)
      b.bolt([0,top+.009,z],.01,'y',zinc,true)
    }
    b.box(enamel,[0,.744,mid],[.108,.008,.313],.004)
  }
  const capZ=sport?-1.357:-1.688,capX=sport?-.053:0
  b.sleeve(enamel,capX,capZ,top-.02,top+.019,.034,24)
  b.sleeve(sport?iron:galvanised,capX,capZ,top+.016,top+.031,.036,24)
  b.box(galvanised,[capX,top+.025,capZ],[.079,.01,.021],.004,[0,.24,0])
  b.cyl(sport?brass:iron,[capX,top+.031,capZ],.023,.006)
  // Cam-driven fuel pump, starter and solenoid.
  if(!injected){
    b.cyl(casting,[-.174,.504,-1.359],.031,.106,'x',16)
    b.cyl(zinc,[-.21,.526,-1.359],.036,.051,'y',16)
    b.cyl(brass,[-.21,.555,-1.359],.011,.011,'y',8)
  }
  b.cyl(iron,[-.152,.419,-1.259],.049,.216,'z',21)
  b.cyl(casting,[-.152,.419,-1.17],.051,.042,'z')
  b.cyl(graphite,[-.174,.468,-1.273],.027,.149,'z')
  b.bolt([-.174,.464,-1.193],.009,'z',brass)
}

const firewallCoil=[[-.315,.736,-1.363],[-.357,.779,-1.423],[-.358,.743,-1.47]]
function ignition(b,sport,gordini,coil=firewallCoil,vacuum=true){
  const x=sport?-.137:-.191,z=sport?-1.296:-1.449,y=sport?.669:.638
  const lead=sport?gordini?rubber:red:factoryLead
  b.cyl(casting,[x,y-.091,z],.034,.149,'y',19)
  b.cyl(iron,[x,y-.036,z],.049,.047,'y',21)
  b.cyl(sport?enamel:bakelite,[x,y,z],.05,.044,'y',23)
  b.ring(galvanised,[x,y-.019,z],.05,.0024)
  b.cyl(iron,[x,y+.035,z],.01,.028)
  b.cyl(galvanised,[x-.051,y-.05,z],.032,.047,'x',18)
  for(const s of sides)b.box(iron,[x+s*.05,y-.013,z],[.005,.046,.013],.002)
  b.pipe(rubber,[[x,y+.045,z],[x-.048,y+.105,z+.029],...coil],.0056,29)
  const order=[0,2,3,1]
  for(let i=0;i<4;i++){
    const a=order[i]*Math.PI*.5-.26
    const px=x+.034*Math.cos(a),pz=z+.034*Math.sin(a),dest=centres[i]
    b.cyl(sport?graphite:bakelite,[px,y+.022,pz],.012,.03)
    b.cyl(rubber,[px,y+.042,pz],.01,.032)
    b.cyl(iron,[px,y+.049,pz],.011,.004)
    if(sport){
      b.sleeve(cavity,0,dest,.763,.77,.021)
      b.sleeve(rubber,0,dest,.77,.79,.015)
      b.pipe(lead,[[px,y+.057,pz],[px+.01,y+.088,pz-.015],[-.092,.798-i*.003,-1.397],
        [-.045-i*.008,.813-i*.006,dest+.038],[-.01,.812,dest],[0,.785,dest]],.0051,24,7)
    }else{
      b.cyl(casting,[-.126,.61,dest],.018,.034,'x',6)
      b.cyl(porcelain,[-.151,.61,dest],.011,.023,'x')
      b.cyl(rubber,[-.176,.61,dest],.014,.035,'x')
      b.pipe(lead,[[px,y+.057,pz],[px,.732,pz-.019],[-.212-i*.009,.714+i*.008,dest-.009],
        [-.222,.641,dest],[-.186,.61,dest]],.0047,26,6)
    }
  }
  if(vacuum)b.pipe(rubber,[[-.209,.583,-1.353],[-.231,.631,-1.383],[-.21,.586,-1.495],[-.13,.565,-1.74]],.004)
}

function factoryCarb(b,family,injected){
  // Downdraught single choke and a cylindrical longitudinal air cleaner.
  const x=.172,z=-1.52
  for(const p of centres){
    b.pipe(casting,[[.104,.614,p],[.152,.612,p],[.187,.606,mix(p,z,.57)],[x,.63,z]],.022,17,9)
    b.cyl(zinc,[.133,.615,p],.029,.017,'x',9)
  }
  b.box(casting,[x,.66,z],[.089,.069,.097],.009)
  b.box(iron,[x,.639,z],[.095,.008,.102],.003)
  if(injected)return centralInjection(b,x,z)
  if(family==='eleven')return weber(b,x,z)
  if(family==='sport')airFlap(b)
  b.cyl(zinc,[x,.7,z],.033,.079,'y',18)
  b.cyl(brass,[.159,.702,z+.044],.012,.03)
  b.cyl(casting,[.109,.665,z],.025,.032,'x',18)
  b.cyl(galvanised,[.111,.665,z],.026,.009,'x',19)
  b.rod(iron,[.093,.665,z],[.094,.698,z+.04],.005)
  for(const t of sides)b.bolt([x+.029*t,.703,z-.04],.005,'y',brass)
  const a=.298,h=.696
  b.cyl(enamel,[a,h,-1.47],.084,.321,'z',34)
  for(const d of sides){
    const p=-1.47+d*.157
    b.blob(enamel,[a,h,p],[.083,.084,.023],null,24)
    b.cyl(iron,[a,h,p],.087,.009,'z',32)
    b.cyl(galvanised,[a,h,p-.03*d],.086,.014,'z',34)
    b.box(galvanised,[a-.049,h+.071,p-d*.026],[.032,.012,.048],.005,[0,0,.61])
    b.bolt([a-.051,h+.079,p-d*.022],.006)
    b.box(iron,[a,.595,p-d*.024],[.072,.053,.027],.004)
  }
  b.pipe(enamel,[[a,h,-1.629],[a,.699,-1.708],[a-.039,.699,-1.744],[a-.055,.699,-1.761]],.035)
  b.cyl(cavity,[a-.065,.7,-1.768],.034,.009,'z',19)
  b.pipe(rubber,[[x,.72,z],[x+.013,.751,z],[x+.055,.749,z],[x+.092,.72,z]],.033,16,12)
  b.cyl(iron,[x+.06,.746,z],.035,.013,'x',22)
  b.cyl(galvanised,[x,.726,z],.034,.01,'y',21)
  b.pipe(loom,[[.05,.746,-1.403],[.072,.772,-1.381],[.11,.758,-1.345],[.159,.736,-1.346],[.23,.721,-1.388]],.009)
  b.pipe(fuel,[[.186,.698,-1.48],[.205,.716,-1.384],[.176,.731,-1.278],[.143,.555,-1.235]],.0048)
}

function sidedrafts(b,gordini,open){
  // Two independent pairs of throats. Keep the bowls, jets and return
  // springs on the carburettors when fitting the rally trumpets.
  for(const z of [-1.64,-1.452]){
    b.box(casting,[.237,.664,z],[.117,.076,.148],.009)
    b.box(zinc,[.23,.706,z],[.132,.013,.142],.006)
    b.box(casting,[.236,.713,z],[.092,.014,.084],.004)
    b.cyl(galvanised,[.245,.722,z],.028,.012,'y',23)
    b.bolt([.245,.731,z],.009,'y',brass,true)
    b.cyl(iron,[.201,.708,z],.012,.027,'y',10)
    b.cyl(brass,[.201,.721,z],.011,.023,'y',9)
    for(const s of sides){
      const p=z+.047*s
      b.pipe(casting,[[.126,.621,p],[.146,.626,p],[.167,.647,p],[.206,.653,p]],.026,12,12)
      b.cyl(iron,[.175,.647,p],.034,.007,'x')
      b.cyl(galvanised,[.176,.647,p],.035,.005,'x')
      b.cyl(zinc,[.241,.653,p],.03,.123,'x',18)
      b.cyl(iron,[.299,.653,p],.034,.012,'x',16)
      b.cyl(brass,[.201,.722,p],.011,.014,'y',6)
      b.bolt([.282,.715,p+.014*s],.005)
      b.bolt([.181,.717,p+.014*s],.005)
      b.cyl(zinc,[.248,.674,p+.025*s],.02,.024,'z')
      if(gordini||open)continue
      const section=[[.29,.033],[.321,.026],[.355,.028],[.373,.036],[.379,.039],
        [.38,.037],[.375,.034],[.355,.025],[.321,.023],[.29,.022]]
      b.grid(bright,24,section,(u,[a,r])=>[a,.653+r*Math.cos(tau*u),p+r*Math.sin(tau*u)])
      b.cyl(cavity,[.314,.653,p],.023,.003,'x',20)
      b.ring(bright,[.379,.653,p],.038,.0023,'x',25)
    }
    if(gordini){
      b.box(iron,[.302,.659,z],[.013,.124,.173],.006)
      b.box(foam,[.349,.66,z],[.09,.127,.175],.025)
      b.box(enamel,[.391,.659,z],[.018,.117,.164],.008)
      for(const d of sides){
        b.bolt([.402,.659,z+.049*d],.009,'x',galvanised,true)
        b.line(iron,[[.309,.596,z+.044*d],[.349,.59,z+.044*d],[.397,.606,z+.044*d],
          [.4,.712,z+.044*d],[.373,.724,z+.044*d],[.308,.724,z+.044*d]],.0028,5,21)
      }
    }
    b.rod(galvanised,[.181,.667,z+.073],[.161,.729,z+.078],.005)
    b.bolt([.161,.729,z+.081],.009,'z',brass)
  }
  b.rod(bright,[.161,.729,-1.722],[.161,.729,-1.346],.0045)
  if(open)return
  b.pipe(brass,[[.201,.726,-1.64],[.193,.745,-1.637],[.207,.753,-1.534],[.205,.744,-1.452],
    [.201,.723,-1.452]],.005,14,7)
  b.pipe(rubber,[[.205,.743,-1.452],[.24,.75,-1.388],[.324,.67,-1.33],[.352,.579,-1.22]],.006)
  b.pipe(galvanised,[[-.067,.763,-1.715],[-.059,.787,-1.743],[.025,.799,-1.719],
    [.12,.796,-1.657],[.142,.782,-1.542]],.01,23)
  b.pipe(rubber,[[.142,.782,-1.542],[.14,.776,-1.455],[.127,.762,-1.347],[.154,.714,-1.284]],.011)
}

function headers(b,sport,injected){
  const x=sport?-.231:.235,s=Math.sign(x)
  for(let i=0;i<4;i++){
    const z=centres[i],i2=i===1||i===2?1:-1
    b.cyl(iron,[.135*s,.578,z],.03,.021,'x',12)
    b.pipe(sport?steel:baked,[[.134*s,.578,z],[.179*s,.571,z],[(.231+.013*i2)*s,.535,z],
      [x+i2*.018,.486,mix(z,-1.42,.77)],[x+i2*.018,.453,-1.42]],sport?.019:.016,18,10)
  }
  b.box(baked,[x,.45,-1.42],[.096,.034,.057],.016)
  if(!injected)b.pipe(rubber,[[-.21,.552,-1.359],[-.193,.615,-1.319],[-.078,.675,-1.29],
    [.115,.696,-1.311],[.168,.723,-1.404],[sport?.201:.172,.707,-1.451]],.0052,36,7)
  if(!injected)b.cyl(fuel,[.05,.688,-1.298],.014,.052,'x',12)
  // Mechanical throttle cable returns to the bulkhead.
  b.pipe(graphite,[[-.273,.659,-1.011],[-.167,.571,-1.132],[-.044,.622,-1.239],[.147,.689,-1.255],
    [sport?.161:.101,sport?.731:.695,sport?-1.35:-1.48]],.0042,30,6)
}
function ancillaryDrive(b,sport){
  const ax=sport?.206:-.203,ay=.517,z=-1.795
  const pulleys=[[0,.376,.064],[0,.625,.053],[ax,ay,.035]]
  b.cyl(casting,[0,.626,-1.741],.062,.081,'z',22)
  b.cyl(iron,[0,.392,-1.741],.071,.074,'z')
  beltDrive(b,pulleys,z)
  b.cyl(casting,[ax,ay,-1.702],.064,.132,'z',26)
  b.cyl(iron,[ax,ay,-1.692],.0645,.065,'z',26)
  for(let i=0;i<15;i++){
    const a=tau*i/15
    b.rod(zinc,[ax+.064*Math.cos(a),ay+.064*Math.sin(a),-1.752],
      [ax+.064*Math.cos(a),ay+.064*Math.sin(a),-1.654],.0042)
  }
  b.cyl(graphite,[ax,ay,-1.768],.055,.009,'z',20)
  b.cyl(galvanised,[ax,ay,-1.775],.025,.018,'z')
  b.rod(iron,[.055*Math.sign(ax),.642,-1.726],[ax,.582,-1.722],.012,7)
  b.bolt([ax,.582,-1.732],.009,'z')
  b.pipe(red,[[ax,ay,-1.638],[ax*1.22,.511,-1.571],[ax*1.44,.458,-1.44],[ax,.434,-1.23]],.005,14,7)
  b.pipe(rubber,[[-.171,.74,-1.852],[-.165,.752,-1.797],[-.119,.744,-1.759],
    [-.084,.725,-1.747],[-.061,.692,-1.703],[-.082,.646,-1.674]],.023)
  b.cyl(bright,[-.168,.746,-1.823],.024,.016,'z')
  b.cyl(bright,[-.069,.678,-1.689],.026,.012,[.51,0,0])
  b.cyl(galvanised,[-.081,.662,-1.686],.027,.023,[.51,0,0])
  const rotor=foundry('Water pump fan')
  rotor.cyl(iron,[0,0,0],.029,.032,'z')
  rotor.bolt([0,0,.018],.013,'z')
  const count=sport?6:4
  for(let j=0;j<count;j++){
    const a=j*tau/count
    const at=(u,v,t)=>{
      const x=(u-.5)*(.038+.024*v),y=.015+v*.124
      return [x*Math.cos(a)+y*Math.sin(a),y*Math.cos(a)-x*Math.sin(a),x*(.12+.128*v)+t]
    }
    rotor.grid(sport?graphite:yellow,4,6,(u,v)=>at(u,v,0))
    rotor.grid(sport?graphite:yellow,1,6,(u,v)=>at(0,v,-.003*u))
    rotor.grid(steel,1,2,(u,v)=>at(u,v*.213,.002))
    rotor.bolt(at(.5,.144,.003),.005,'z',iron)
  }
  const fan=rotor.finish()
  // Short, shutter-spaced blade images prevent an aliased stationary fan.
  const blur=new T.MeshBasicMaterial({color:sport?0x272829:0x9c7d27,opacity:.12,
    transparent:true,depthWrite:false,side:T.DoubleSide})
  for(const d of [-2,-1,1,2]){
    const trail=new T.Mesh(fan.geometry,blur)
    trail.userData.exposure=d
    fan.add(trail)
  }
  fan.position.set(0,.625,-1.823)
  return fan
}

export function assembleMotor(entry){
  const sport=!!entry?.works,gordini=entry?.gordini
  const family=entry?.family,rear=family==='eleven',truck=family==='pickup',maxi=entry?.wild==='maxi',lup=entry?.wild==='lup',varf=entry?.wild==='varf',coasta=entry?.wild==='coasta',late=!!entry?.cn4,injected=truck||late
  const code={m461:'M-207 • 2,512 cc',sport:'1410 • 1,397 cc',pickup:'106-10 • injection',eleven:'1100 S • twin-choke Weber'}
  const b=foundry(entry?.raid?'K4M RS • 1,598 cc 16V':maxi?'1.4 Turbo • 1,397 cc':lup?'2.0 16V • 1,998 cc':varf?'2.0 Turbo 16V • 1,998 cc':coasta?'1.8 • 1,796 cc':late?engineName:code[family]||(sport?gordini?'807-20 • twin Weber 45 DCOE':'R100 • twin sidedrafts':'810-99 • 1,289 cc'))
  if(entry?.raid)k4m(b)
  else if(lup)lupEngine(b)
  else if(varf)varfEngine(b)
  else if(coasta){
    // The big brother of the Gordini four in the rally cars.
    longBlock(b,true,false,true)
    ignition(b,true,false,[[-.1,.8,-1.24],[.05,.79,-1.19],[.12,.76,-1.17]],false)
  }else if(maxi){
    // Alloy block with the rally car's head. The coil sits on the cold side.
    longBlock(b,true,false,true)
    ignition(b,true,false,[[-.09,.79,-1.235],[.12,.79,-1.2],[.196,.7,-1.18]],false)
  }else{
    longBlock(b,sport,gordini,injected)
    ignition(b,sport,gordini)
    if(sport)sidedrafts(b,gordini)
    else factoryCarb(b,family,injected)
    headers(b,sport,injected)
    if(late)injectionParts(b)
  }
  // The competition conversion keeps the forward pulley train,
  // alternator and fan on a new front plate. The turbo cars have electric fans.
  const fan=maxi||varf||coasta?new T.Group():ancillaryDrive(b,sport)
  const rise=family==='m461'?.315:truck?.079:rear?.004:maxi?0:family==='sport'?.003:0
  const forward=family==='m461'?.349:truck?-.1175:maxi?maxiShift:family==='sport'?.1005:0
  const zOf=z=>rear?1.508-(z+1.569)*.91:z+forward
  if(family){
    b.form(g=>{
      if(rear)g.rotateY(Math.PI).scale(1,1,.91)
      g.translate(0,rise,zOf(0))
    })
    fan.position.set(0,.625+rise,zOf(-1.823))
    if(rear)fan.rotation.y=Math.PI
  }
  if(maxi)maxiEngine(b)
  if(coasta)coastaEngine(b)
  const assembly=b.finish((x,y)=>.29+.71*smooth((y-.345)/.397),1)
  const root=new T.Group()
  root.name='Engine mounts'
  root.position.set(0,.476+rise,zOf(-1.569))
  assembly.position.copy(root.position).negate()
  assembly.add(fan)
  if(coasta){
    const webers=foundry('Twin Webers')
    sidedrafts(webers,false,true)
    webers.form(g=>g.applyMatrix4(upswept).rotateY(Math.PI).scale(1,1,.91).translate(0,rise,zOf(0)))
    assembly.add(webers.finish((x,y)=>.35+.65*smooth((y-.55)/.25),1),trumpets())
  }
  root.add(assembly)
  return {root,assembly,fan,run(view){
    const speed=view.rpm||0,phase=view.crank??(view.time||0)*speed*tau/60
    const strength=clamp(speed/790)*(.53+.42*(view.throttle||0))
    root.rotation.z=strength*(.0033*Math.sin(2*phase)+.0018*Math.cos(phase*.5))-.014*(view.throttle||0)
    root.rotation.x=strength*.002*Math.cos(phase)
    root.position.y=.476+rise+strength*.0017*Math.cos(2*phase+.61)
    fan.rotation.z=phase*.064/.053
    for(const blade of fan.children)blade.rotation.z=blade.userData.exposure*clamp(speed/3200)*.206
  }}
}
