import {pressParts} from './deformation.js'
import {rearMount} from '../cooling.js'
import * as T from 'three'
import {seq,batch,tau,smooth,mix,texture} from './extSurface.js'
import {panelY,deckSeam} from './extBody.js'
import {formNose} from './bonnet.js'
import {laterBonnet} from '../cn4/bonnet.js'
import {injectionBay} from '../cn4/engine.js'
import {foundry,iron,bright,rubber,galvanised,casting,graphite,alloy,enamel,brass,red,ceramic,cavity} from './machining.js'
import {assembleMotor} from './motor.js'
import {shellFor} from '../coachworks/profiles.js'
import {closingPanel,wingDatum,rearCompartment} from '../coachworks/bays.js'
import {loganBay,loganMotor,bayLight} from '../logan/bay.js'
import {varfBay} from '../wild/varf/engine.js'
import {louvreFrame,maxiBay,maxiLight,maxiNose} from '../wild/maxi/bay.js'

const sides=[-1,1]
const oldPlastic=alloy(0xdfcf9a,.385,.012),amber=alloy(0xb5904c,.36,.15)
const greenGlass=alloy(0x60865a,.165,.31),acid=alloy(0x6a855c,.352,.01)
const terminal=alloy(0xb4a995,.56,.67)
const bodyAO=(x,y,z)=>{
  const tower=Math.hypot(Math.abs(x)-.443,z+1.22)
  const occlusion=.42+.58*smooth((tower-.077)/.055)+.4*smooth((y-.787)/.022)
  const depth=mix(.28,.92,smooth((y-.445)/.4))*(.8+.2*smooth((z+1.85)/.48))
  return depth*Math.min(1,occlusion)
}

// Stamp the tie bars into the underside of the actual removable outer panel.
// The centre web carries the latch. A rolled return closes each free edge.
function innerSkin(lid,coat,warp,press){
  const b=foundry('Bonnet reinforcement and latch')
  const face=(u,z,d=0)=>{
    const x=u*deckSeam(z)
    return [x,panelY(x,z,press)-.0047-d,z]
  }
  b.grid(coat,85,seq(53,-1.979,-1.005),(u,z)=>face(2*u-1,z))
  b.grid(coat,69,[[-1.987,.002],[-1.978,.011],[-1.966,.023],[-1.931,.018],[-1.902,.013],[-1.88,.005]],(u,[z,d])=>face(2*u-1,z,d))
  function rib(at,width=.041,depth=.022){
    const section=[[-.62,.001],[-.44,.004],[-.358,.72],[-.279,.945],[.255,1],[.325,.79],[.452,.005],[.66,.001]]
    b.grid(coat,section,29,([w,t],u)=>{
      const [x,z]=at(u,w*width)
      return face(x,z,.001+t*depth)
    })
  }
  for(const z of [-1.035,-1.487,-1.895])rib((t,h)=>[mix(-.949,.949,t),z+h],.057)
  rib((t,h)=>[h*1.6,mix(-1.915,-1.039,t)],.092)
  for(const s of sides){
    rib((t,h)=>[s*(.949+h*1.6),mix(-1.931,-1.033,t)],.045,.017)
    rib((t,h)=>[s*(mix(.53,.683,t)+h*1.6),mix(-1.892,-1.027,t)],.058)
    rib((t,h)=>[s*(mix(.683,.951,t)+h),mix(-1.067,-1.373,t)+h],.049,.016)
    const p=face(s*.582,-1.894,.032)
    b.box(galvanised,p,[.056,.014,.082],.005)
    for(const d of sides)b.bolt([p[0],p[1]-.008,p[2]+d*.022],.008)
    b.rod(iron,p,[s*.373,.771,-1.953],.014)
    for(const z of [-1.171,-1.604,-1.81])b.cyl(graphite,face(s*.948,z,.018),.007,.002,'y',10)
    for(const z of [-1.092,-1.432,-1.548,-1.837]){
      const x=s*(.562+(z+1.753)*.177)
      b.cyl(enamel,face(x,z,.023),.012,.003,'y',18)
    }
  }
  const p=face(0,-1.061,.026)
  b.box(iron,p,[.111,.014,.058],.004)
  b.pipe(bright,[[-.023,p[1],p[2]],[-.019,p[1]-.044,p[2]],[.018,p[1]-.044,p[2]],[.023,p[1],p[2]]],.005,16,6)
  for(const s of sides)b.bolt([s*.041,p[1]-.009,p[2]],.006)
  b.form(formNose)
  const panel=b.finish(.87,-1)
  warp(panel)
  lid.add(panel)
  return panel
}

function innerWings(b,paint,p){
  // The wheel tubs remain in place when the bonnet opens. Close them with
  // a formed shoulder, then add a second, deeper toe board at the scuttle.
  // The toe board ends at the inner wings. Extending a flat sheet to
  // the outer wings left a painted shelf across both wheel openings.
  b.box(paint,[0,.586,-.973],[.79,.056,.61],.026)
  b.box(graphite,[0,.535,-.997],[.761,.029,.352],.015)
  // The vertical turn from the toe board to the scuttle closes off the
  // unlit footwell behind the brake servo. Widen it only above the wheel.
  const cowl=[[.381,.587,-.958],[.394,.635,-.982],[.418,.695,-.99],
    [.441,.742,-.991],[.514,.783,-.991],[.567,.815,-.994],[.599,.858,-1]]
  b.grid(paint,36,cowl,(u,[w,y,z])=>{
    const x=(u*2-1)*w
    return [x,y,z-.011*smooth((.31-Math.abs(x))/.018)]
  })
  for(const s of sides){
    const wall=[[.266,.244],[.304,.383],[.327,.51],[.352,.572],[.366,.635],
      [.394,.692],[.43,.753],[.495,.788],[.542,.81],[.563,.834],[.609,.867],[.655,.89]]
    b.grid(paint,wall,seq(44,-1.85,-.985),([x,y],z)=>{
      const rise=smooth((z+1.78)/.444)
      const h=panelY(.591,z)-.03
      const strip=Math.min(1,(y-.244)/.49)
      const relief=.089*(s===1?smooth((x-.398)/.06)*smooth((.594-x)/.077)*smooth((.168-Math.abs(z+1.619))/.065):0)
      const lift=.039*smooth((z+1.59)/.321)*smooth((-z-.94)/.22)*smooth((x-.331)/.136)
      const a=x+.046*(1-rise)*strip,q=z+.038*smooth((-z-1.773)/.077)
      // Refit the pickup shoulder over the taller wheels. Account for
      // the shift of the bulkhead before wingDatum is applied below.
      const arch=p?.pickup?(p.archHeight(q-.1175)-.002+.036*smooth((a-.426)/.1))*smooth((a-.365)/.063):0
      return [s*a,Math.min(h,Math.max(arch,mix(y,Math.max(.314,y-.149),strip*(1-rise))+lift-relief)),q]
    })
    for(const z of [-1.723,-1.476,-1.135]){
      b.box(paint,[s*.346,.532,z],[.029,.225,.043],.012,[0,0,-s*.162])
    }
    const edge=z=>[s*(deckSeam(z)+.014),panelY(deckSeam(z),z)-.02,z]
    const path=seq(26,-1.842,-1.001)
    b.grid(paint,[[.031,.003],[.027,-.023],[0,-.025],[-.046,-.024],[-.047,-.034],[-.046,-.105]],path,([d,h],z)=>{
      const [x,y]=edge(z)
      return [x+s*d,y+h,z]
    })
    b.line(rubber,path.map(z=>{const [x,y]=edge(z);return [x-s*.045,y-.016,z]}),.006,6,42)
    for(let i=0;i<6;i++)b.bolt([s*(deckSeam(-1.811+i*.141)-.013),edge(-1.811+i*.141)[1]-.021,-1.811+i*.141],.006)
    // Strut cup above the actual front spring bearing.
    const x=s*.443,z=-1.2205
    b.cyl(paint,[x,.785,z],.086,.067,'y',26,.108)
    b.ring(paint,[x,.816,z],.085,.009)
    b.sleeve(iron,x,z,.815,.828,.074,24)
    b.sleeve(rubber,x,z,.828,.851,.048,26)
    b.ring(galvanised,[x,.851,z],.031,.004)
    b.bolt([x,.856,z],.015,'y',bright,true)
    for(let j=0;j<3;j++){
      const a=j*tau/3+.119
      b.bolt([x+.065*Math.sin(a),.83,z+.065*Math.cos(a)],.008,'y',galvanised,true)
    }
    b.box(paint,[s*.451,.591,-1.805],[.342,.278,.091],.043,[0,s*.14,0])
    b.cyl(graphite,[s*.512,.638,-1.769],.071,.124,'z',20)
    b.cyl(iron,[s*.512,.638,-1.703],.037,.032,'z')
    b.cyl(galvanised,[s*.371,.766,-1.846],.022,.081,'x')
    b.box(paint,[s*.372,.733,-1.844],[.061,.073,.049],.009)
    // Front inner rail / support.
    b.box(paint,[s*.284,.384,-1.414],[.119,.135,.842],.026)
    b.box(graphite,[s*.208,.423,-1.571],[.103,.073,.115],.009)
    b.bolt([s*.211,.464,-1.561],.014,'y',bright,true)
    b.pipe(rubber,[[s*.512,.636,-1.698],[s*.478,.602,-1.674],[s*.398,.656,-1.668],
      [s*.349,.623,-1.392],[s*.306,.618,-1.141],[s*.325,.646,-1.008]],.009,36,7)
  }
  // Back the grille, including the recesses beside the hinge brackets.
  // The boost pipes of the Vârf pass below it to the intercooler.
  if(p?.wild==='varf')b.box(enamel,[0,.63,-1.908],[.71,.246,.019],.008)
  else b.box(enamel,[0,.557,-1.908],[.71,.393,.019],.008)
  b.box(paint,[0,.736,-1.924],[.734,.052,.061],.017)
  b.box(paint,[0,.861,-.998],[1.194,.024,.052],.008)
  b.box(iron,[0,.868,-1.024],[.137,.023,.067],.007)
  b.box(cavity,[0,.88,-1.044],[.069,.004,.021],.002)
  for(const s of sides)b.bolt([s*.054,.883,-1.04],.007)
  b.rod(rubber,[-.594,.889,-1.005],[.594,.889,-1.005],.009)
  b.pipe(rubber,[[.138,.356,-1.052],[.246,.367,-.962],[.304,.578,-.996],[.541,.685,-1.003]],.018,14)
}

function cooling(b){
  const x=-.044,z=-1.87
  b.box(cavity,[x,.565,z],[.538,.352,.051],.011)
  b.ribs(x,.566,z,.516,.314,.055,84,0,graphite)
  b.ribs(x,.564,z,.522,.312,.058,52,1,iron)
  b.box(enamel,[x,.737,z],[.553,.049,.075],.017)
  b.box(graphite,[x,.397,z],[.553,.043,.075],.01)
  b.box(iron,[x,.721,z],[.562,.009,.085],.004)
  b.cyl(brass,[-.199,.765,z],.033,.018,'y',26)
  b.cyl(galvanised,[-.199,.779,z],.028,.011,'y',22)
  b.cyl(brass,[-.199,.786,z],.019,.005,'y',22)
  b.box(galvanised,[-.199,.778,z],[.075,.008,.014],.003,[0,.34,0])
  for(const s of sides){
    const edge=x+s*.265
    b.box(iron,[edge,.564,z],[.023,.318,.074],.005)
    b.bolt([edge,.761,z],.008,'y',galvanised,true)
    b.box(iron,[edge,.553,-1.831],[.044,.092,.012],.004)
    b.bolt([edge,.561,-1.82],.009,'z',galvanised,true)
  }
  b.pipe(rubber,[[-.263,.423,-1.841],[-.28,.431,-1.764],[-.246,.437,-1.691],[-.143,.441,-1.68]],.019)
  b.pipe(rubber,[[-.205,.755,z],[-.283,.731,-1.847],[-.326,.663,-1.798],[-.305,.48,-1.654],
    [-.276,.37,-1.569],[.322,.386,-1.563],[.396,.621,-1.592]],.006)
}

function electrics(b,sport,raid){
  const z=-1.088
  // Top-clamped battery on a tray at the rear of the bay.
  b.box(iron,[0,.586,z],[.326,.045,.194],.011)
  b.box(enamel,[0,.681,z],[.286,.167,.165],.012)
  b.box(graphite,[0,.763,z],[.295,.023,.176],.006)
  b.ribs(0,.676,z,.265,.148,.169,25,0,rubber)
  for(let i=0;i<6;i++){
    const x=.037*(i-2.5)
    b.cyl(rubber,[x,.778,z-.015],.014,.012)
    b.rod(amber,[x-.008,.784,z-.015],[x+.008,.784,z-.015],.0018)
  }
  for(const s of sides){
    const x=s*.116
    b.box(iron,[s*.131,.774,z],[.019,.011,.197],.005)
    b.sleeve(galvanised,s*.13,z-.094,.587,.788,.004,7)
    b.bolt([s*.131,.784,z-.094],.007)
    b.cyl(terminal,[x,.785,z+.047],.012,.021)
    b.ring(s<0?red:bright,[x,.789,z+.047],.014,.004)
    b.box(terminal,[x-s*.017,.79,z+.047],[.03,.011,.014],.004)
    b.bolt([x-s*.022,.798,z+.047],.005,'y',brass)
  }
  b.pipe(red,[[-.116,.788,z+.047],[-.178,.79,z+.032],[-.17,.617,z-.017],[-.159,.418,-1.235]],.007)
  b.pipe(rubber,[[.116,.789,z+.047],[.212,.764,-1.022],[.293,.635,-1.031],[.315,.621,-1.076]],.008)
  // Coil, condenser, fuse holder, starter leads and firewall grommets.
  if(!raid){
    b.cyl(enamel,[-.358,.645,-1.471],.038,.133)
    b.cyl(iron,[-.358,.652,-1.471],.04,.024)
    b.cyl(amber,[-.358,.716,-1.471],.038,.019)
    b.cyl(graphite,[-.358,.735,-1.471],.014,.023)
  }
  b.box(rubber,[.283,.724,-1.034],[.139,.058,.068],.008)
  b.box(iron,[.283,.757,-1.035],[.14,.011,.069],.003)
  b.ribs(.283,.762,-1.035,.112,.006,.034,8,0,enamel)
  for(let k=0;k<4;k++){
    const line=[red,rubber,amber,greenGlass][k],y=.65+.008*k
    b.pipe(line,[[.296+k*.016,.706,-1.067],[.285+k*.011,y,-1.127],[.308,y,-1.205],
      [.352,y-.09,-1.459],[.36,y-.118,-1.627],[.48,y-.014,-1.695]],.0026,22,5)
  }
  if(!raid)b.pipe(sport?red:rubber,[[-.354,.724,-1.46],[-.354,.748,-1.377],[-.28,.647,-1.206],
    [-.222,.563,-1.132],[-.16,.643,-1.016],[-.154,.756,-1.048]],.0033)
}

function hydraulics(b,sport,bottle=true){
  // Tandem master and hydraulic pipes, left side of the scuttle.
  const x=-.268
  b.cyl(graphite,[x,.675,-1.046],.106,.094,'z',24)
  b.ring(iron,[x,.675,-1.074],.103,.007,'z')
  b.cyl(casting,[x,.661,-1.171],.034,.201,'z',18)
  b.cyl(iron,[x,.661,-1.255],.029,.039,'z',12)
  b.box(amber,[x,.722,-1.157],[.07,.062,.105],.013)
  b.box(oldPlastic,[x,.757,-1.157],[.074,.042,.109],.01)
  b.cyl(enamel,[x,.785,-1.137],.024,.019,'y',24)
  b.cyl(brass,[x,.796,-1.137],.008,.003)
  for(let k=0;k<3;k++){
    const z=-1.13-.044*k,h=.515-.012*k
    b.cyl(brass,[x+.037,.658,z],.009,.019,'x',6)
    b.pipe(galvanised,[[x+.04,.658,z],[x+.073,.638,z],[x+.074,h,z],[x,h-.01,-1.293],
      [-.276,h-.13,-1.389],[-.307,h-.17,-1.444]],.0028,21,6)
  }
  // Expansion bottle in a steel cradle and a separate washer flask.
  const a=sport?.497:.441,z=-1.616
  if(!bottle)return
  b.box(graphite,[a,.57,z],[.135,.015,.136],.006)
  b.blob(sport?oldPlastic:greenGlass,[a,.677,z],[.074,.1,.074],null,24)
  b.sleeve(sport?amber:acid,a,z,.6,.654,.07,21)
  b.ring(galvanised,[a,.67,z],.075,.005)
  b.ring(galvanised,[a,.663,z],.075,.005)
  b.sleeve(oldPlastic,a,z,.753,.785,.028)
  b.sleeve(enamel,a,z,.78,.797,.03)
  b.cyl(brass,[a,.796,z],.011,.005,'y',12)
  b.pipe(rubber,[[a,.797,z],[a+.006,.807,z+.046],[.534,.779,-1.52],[.55,.695,-1.571],[.485,.522,-1.721]],.0048)
  b.box(oldPlastic,[-.437,.668,-1.606],[.112,.164,.132],.019)
  b.box(amber,[-.437,.623,-1.606],[.113,.069,.133],.014)
  b.cyl(rubber,[-.44,.758,-1.61],.028,.024,'y',20)
  b.rod(iron,[-.382,.657,-1.68],[-.382,.657,-1.535],.009)
  b.pipe(ceramic,[[-.436,.76,-1.607],[-.419,.769,-1.548],[-.406,.72,-1.489],
    [-.434,.785,-1.405],[-.557,.862,-1.092],[-.567,.86,-1.001]],.0032,30,5)
}

// Labels share one high-resolution sheet. The markings stay readable
// close in without bringing another atlas into a normal stage frame.
function plates(group,entry,{nose=false,sheet}={}){
  if(typeof document==='undefined')return
  const middle=shellFor(entry)?.engineAt==='middle'
  const map=sheet?null:texture(1024,512,(c,w,h)=>{
    c.fillStyle='#252828';c.fillRect(0,0,w,h)
    const bay={sport:'DACIA 1410     •     SPORT',eleven:'DACIA 1100 S     •     1971',pickup:'DACIA 1304     •     4 × 4'}
    const code={sport:'1397 cm³',eleven:'1108 cm³',pickup:'106 – 10'}
    if(entry?.raid){
      bay.pickup='DACIA 1304 R     •     4 × 4'
      code.pickup='K4M RS   •   1 598 cm³'
    }
    if(entry?.wild==='varf'){
      bay.pickup='DACIA 1304 VÂRF     •     4 × 4'
      code.pickup='1998 cm³   TURBO'
    }
    if(entry?.wild==='coasta'){
      bay.eleven='DACIA 1100 S COASTĂ'
      code.eleven='1796 cm³   2 × 45'
    }
    if(middle){
      bay.sport='DACIA 1410 MAXI     •     GRUPA B'
      code.sport='1397 cm³   TURBO'
    }
    const plate=entry?.cn4?'1557 cm³   INJECȚIE':entry?.wild==='lup'?'1998 cm³     16V':code[entry?.family]||(entry?.gordini?'807 – 20':entry?.works?'RALLY  1565':'810 – 99')
    const sheets=[
      ['#b2aea1','#201e18',entry?.cn4?'AUTOMOBILE DACIA S.A.':'U.A.P.   PITEȘTI',entry?.cn4?'DACIA 1310     •     CN4':bay[entry?.family]||(entry?.estate?'DACIA 1300     •     BREAK':'DACIA 1300     •     TIP BERLINĂ')],
      ['#252620','#dbb341','ACUMULATOR   12 V','−     45 Ah    •    Pb     +'],
      ['#b99844','#161414',plate,'ORDINEA APRINDERII     1   3   4   2'],
      ['#a73219','#ffedc9','ATENȚIE   •   VENTILATOR','NU DESCHIDEȚI LA CALD']]
    for(let k=0;k<sheets.length;k++){
      const [paper,ink,title,sub]=sheets[k],y=k*128
      c.fillStyle=paper;c.fillRect(0,y,1024,128)
      c.strokeStyle=ink;c.lineWidth=3;c.strokeRect(4,y+4,1016,120)
      c.fillStyle=ink;c.font='bold 54px Arial';c.textAlign='center'
      c.fillText(title,512,y+58,873)
      c.font='bold 37px Arial';c.fillText(sub,512,y+108,923)
      for(const x of [37,987]){c.beginPath();c.arc(x,y+64,11,0,tau);c.fill()}
    }
  })
  const mat=sheet||new T.MeshStandardMaterial({map,metalness:.27,roughness:.36,side:T.DoubleSide})
  const b=batch('Maintenance plates')
  const at=(x,y,z,w,h,i,theta=0)=>{
    b.grid(mat,2,2,(u,v)=>[x+w*(u-.5),y+h*(v-.5)*Math.sin(theta),z+h*(v-.5)*Math.cos(theta)],
      (u,v)=>[u,1-(v+i)*.25])
  }
  const profile=shellFor(entry)
  if(profile?.eleven){
    at(-.065,.763,1.779,.12,.021,2)
    at(.076,.763,1.779,.128,.021,3)
    at(-.014,.772,1.189,.108,.042,0,Math.PI*.5)
  }else if(middle&&!nose){
    // On the sheet behind the seats and on top of the intake.
    at(-.3,.83,.551,.15,.038,0,-1.69)
    at(.262,.7956,.79,.084,.02,2)
  }else if(profile?.wild==='varf'){
    // On the right wing and on top of the inlet box.
    at(.508,.843,-1.386,.047,.094,0,.297)
    at(-.262,.7956,-1.541,.084,.02,2)
    b.form(g=>wingDatum(g,profile))
  }else{
    if(!nose)at(.508,.843,-1.386,.047,.094,0,.297)
    at(0,.776,-1.042,.173,.044,1)
    if(!nose)at(.077,.764,-1.87,.119,.024,2)
    at(-.063,.764,-1.87,.131,.024,3)
    if(profile)b.form(g=>wingDatum(g,profile))
  }
  // This is a conventional texture, assembled with the same grid helper.
  const groupOfLabels=b.finish()
  group.add(groupOfLabels)
  return mat
}

// What stays in front once the engine has moved behind the seats: radiator,
// battery, brake servo and the wheelhouses.
function noseBay(entry,p,paint){
  const b=foundry('Maxi nose bay',.073)
  innerWings(b,paint,p)
  cooling(b)
  electrics(b,true,true)
  hydraulics(b,true)
  b.form(g=>wingDatum(g,p))
  maxiNose(b,p)
  return b.finish(bodyAO,1)
}

export function fitEngine(shell,lid,entry,warp,boot){
  const paint=alloy(entry?.colour||'#efe2ce',.4,.225)
  const p=shellFor(entry),middle=p?.engineAt==='middle',behind=p?.eleven||middle
  const b=foundry(middle?'Maxi engine bay':'Engine bay, radiator and electrical system',.073)
  const inner=p?closingPanel(lid,paint,p,warp,p.eleven):innerSkin(lid,paint,warp,entry?.cn4?laterBonnet:undefined)
  const nose=middle?noseBay(entry,p,paint):null
  const cover=middle?[closingPanel(boot,paint,p,warp,true),louvreFrame(boot,p,paint,warp)]:[inner]
  if(p?.logan)loganBay(b,paint,entry)
  else if(middle)maxiBay(b,p,paint)
  else if(behind){
    // The Coastă has its radiator in the nose.
    if(!p.wild){
      cooling(b)
      const {pivot,tilt,z}=rearMount
      b.form(g=>g.rotateY(Math.PI).scale(1,1,.91)
        .translate(0,-pivot,.075-z).rotateX(tilt).translate(0,pivot,z))
    }
    rearCompartment(b,p,paint)
  }else{
    if(!p?.ims)innerWings(b,paint,p)
    const varf=p?.wild==='varf'
    if(varf)varfBay(b)
    else{
      cooling(b)
      electrics(b,entry?.works,entry?.raid||entry?.wild==='lup')
    }
    hydraulics(b,entry?.works||entry?.cn4,!varf)
    if(entry?.cn4)injectionBay(b)
    if(p)b.form(g=>wingDatum(g,p))
  }
  const fixed=b.finish(p?.logan?bayLight:middle?maxiLight:behind?((x,y,z)=>bodyAO(x,y,-z)):bodyAO,1)
  const sheet=!p?.ims&&(p?.logan?loganBay.labels:plates)(fixed,entry)
  if(nose)plates(nose,entry,{nose:true,sheet})
  const parts=[]
  for(const bay of [fixed,nose])bay?.traverse(o=>{if(o.isMesh)parts.push(o)})
  const motor=p?.logan?loganMotor(entry):assembleMotor(entry)
  const home=motor.root.position.z,axle=behind?1:0
  // Accessory castings sit directly behind the radiator. Its brackets
  // collapse with the nose while the main block moves on the mounts.
  // The tub liner buckles with the wing. Its matching inner pressing and
  // the equipment fixed to it must share that fold, unlike the motor.
  const fold=pressParts(parts,1,entry||{})
  const lidFold=pressParts(nose?[inner,...cover]:cover,1,entry||{})
  const accessories=pressParts([motor.assembly],.78)
  fixed.add(motor.root)
  if(motor.electric)fixed.add(motor.fan)
  shell.add(fixed)
  if(nose)shell.add(nose)
  const update=(view,open,bonnet=0)=>{
    fixed.visible=open>.001||!!view.underside||!!p?.lidProp
    for(const part of cover)part.visible=fixed.visible
    if(nose)nose.visible=inner.visible=bonnet>.001||!!view.underside
    if(fixed.visible||nose?.visible){
      fold(view.condition)
      lidFold(view.condition)
    }
    if(fixed.visible){
      accessories(view.condition)
      motor.run(view)
      const pushed=(behind?view.condition?.boot:view.condition?.grille)||0
      // Pulley clearance disappears before the block moves in its mounts.
      // Compress the accessory end into the cavity behind a crushed grille.
      motor.root.scale.z=1-.04*pushed
      motor.root.position.z=home+(behind?-.045:.045)*pushed
      motor.fan.visible=pushed<.36
      motor.root.rotation.y=(behind?-.048:.048)*pushed*((view.condition?.corners[axle].mount||0)-(view.condition?.corners[2+axle].mount||0))
    }
  }
  // The part of it in front of the driver, for the view over the bonnet.
  update.fixed=nose||fixed
  return update
}
