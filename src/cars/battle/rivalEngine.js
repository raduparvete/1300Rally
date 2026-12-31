import {Color} from 'three'
import {parts} from '../../battle/breakage.js'
import {coolingPack} from '../cooling.js'
import {pressParts} from '../dacia1300/deformation.js'
import {archHeight,deckSeam,panelY} from '../dacia1300/extBody.js'
import {mix,seq,smooth,tau} from '../dacia1300/extSurface.js'
import {panelWarp} from '../dacia1300/panelWarp.js'
import {lightBatch} from './rivalSkin.js'

const sides=[-1,1]
const centres=[-1.687,-1.593,-1.499,-1.405]
const mid=-1.546

// Use the same bench datum, cylinder spacing and installations as motor.js.
// The engine, auxiliaries, loom and pressed inner wings share a single draw.
function motor(b,m){
  const works=m.works,cam=m.raid,side=works?-1:1
  const lid=works?(m.gordini?m.blue:m.red):m.slats
  const top=cam?.729:works?.765:.747
  b.box(m.steel,[0,.466,mid],[.234,.23,.414],.02)
  b.box(m.alloy,[0,.618,mid],[.269,.097,.424],.009)
  b.box(m.rubber,[0,.665,mid],[.26,.014,.421])
  b.box(cam?m.alloy:lid,[0,.686,mid],[cam?.282:.223,.037,.414])
  if(cam){
    for(const s of sides){
      b.box(m.alloy,[s*.077,.707,mid],[.097,.045,.41],.018)
      b.cyl(m.steel,[s*.072,.681,-1.758],.071,.046,'z',12)
      b.cyl(m.trim,[s*.072,.681,-1.784],.032,.015,'z',8)
    }
    b.box(m.rubber,[0,.711,mid],[.057,.04,.377])
    b.box(m.alloy,[.049,.784,-1.527],[.132,.068,.296],.019)
    b.line(m.blue,[[.064,.783,-1.418],[.143,.754,-1.35],[.225,.693,-1.392],[.31,.683,-1.443]],.034)
  }else{
    b.box(lid,[0,(top+.68)*.5,mid],[works?.193:.151,top-.68,.406],.024)
    if(works)for(const s of sides)for(const x of [.029,.05,.071])
      b.box(m.alloy,[s*x,top+.004,mid],[.007,.009,.334])
    b.cyl(m.steel,[-.174,.659,-1.306],.049,.117,'y',10)
    b.cyl(works?m.rubber:m.oxide,[-.174,.728,-1.306],.052,.032,'y',10)
  }
  const cap=cam?.095:works?-.052:0,capZ=works?-1.357:-1.705
  b.cyl(m.slats,[cap,top+.013,capZ],.036,.025,'y',10)
  b.cyl(cam?m.yellow:m.trim,[cap,top+.03,capZ],.035,.011,'y',10)
  b.box(cam?m.yellow:m.trim,[cap,top+.039,capZ],[.079,.012,.018],0,[0,.32,0])
  // Four distinct exhaust primaries and individual induction runners.
  for(const [i,z] of centres.entries()){
    const offset=i-1.5
    b.line(m.oxide,[[.111*side,.603,z],[.186*side,.581,z],
      [.223*side,.49,mid+offset*.063],[.207*side,.398,-1.361+offset*.024]],.021,5,7)
    if(cam){
      b.line(m.trim,[[-.128,.617,z],[-.188,.655,z],[-.191,.722,z],[-.143,.776,z],[-.048,.788,z],[.024,.783,z]],.026,5,9)
      b.box(m.rubber,[.012,.735,z],[.068,.022,.035])
    }else{
      const plug=works?[0,.783,z]:[-.157,.622,z]
      b.cyl(m.rubber,plug,.016,.036,works?'y':'x',7)
      b.line(m.gordini?m.rubber:works?m.red:m.blue,[[-.174+.014*offset,.747,-1.307],
        [-.142+.012*offset,.784,-1.383],[works?-.053:-.203,works?.799:.721,z],plug],.0058,4,8)
      b.line(m.alloy,[[.116,.617,z],[.17,.642,z],[works?.24:.207,.66,works?z:mid]],.025)
      if(works){
        b.cyl(m.alloy,[.259,.662,z],.033,.111,'x',9)
        if(!m.gordini){
          b.cyl(m.trim,[.342,.662,z],.04,.073,'x',10,.024)
          b.cyl(m.grille,[.381,.662,z],.031,.006,'x',10)
        }
      }
    }
  }
  b.rod(m.oxide,[.207*side,.398,-1.381],[.208*side,.352,-1.17],.046)
  if(works){
    for(const z of [mid-.094,mid+.094]){
      b.box(m.alloy,[.24,.688,z],[.116,.068,.12])
      b.cyl(m.brass,[.244,.725,z],.035,.016,'y',9)
      if(m.gordini){
        b.box(m.rubber,[.348,.664,z],[.093,.128,.169],.017)
        b.rod(m.trim,[.306,.728,z],[.389,.728,z],.006)
      }
    }
    b.line(m.brass,[[.245,.721,mid-.094],[.205,.754,mid],[.245,.721,mid+.094]],.006)
  }else{
    b.box(m.alloy,[.19,.67,mid],[.092,.086,.099])
    b.cyl(m.slats,[.301,.69,-1.482],.083,.315,'z',14)
    for(const z of [-1.61,-1.349])b.cyl(m.trim,[.301,.69,z],.087,.015,'z',12)
    b.line(m.rubber,[[.192,.692,mid],[.202,.746,mid],[.256,.737,mid],[.292,.724,mid]],.029)
  }
  // Pump pulley, belt and the pitched fan just behind the radiator.
  b.cyl(m.steel,[0,.62,-1.784],.058,.061,'z',12)
  b.cyl(m.trim,[0,.621,-1.817],.027,.023,'z',9)
  for(let i=0;i<5;i++){
    const a=tau*i/5
    b.grid(m.alloy,1,3,(u,v)=>{
      const angle=a+.33*v+.71*(u-.5)*(1-.41*v),radius=.021+.127*v
      return [radius*Math.sin(angle),.62+radius*Math.cos(angle),-1.815+.02*(u-.5)]
    })
  }
  b.cyl(m.alloy,[-.185,.507,-1.673],.067,.122,'z',10)
  b.line(m.rubber,[[0,.665,-1.781],[-.196,.543,-1.774],[-.194,.47,-1.774],
    [0,.38,-1.774],[.052,.411,-1.774],[.052,.62,-1.781]],.008,4,12,true)
}

function electrics(b,m){
  // The top-clamped battery sits by the front firewall, out of the way
  // of the oil filler and bell housing. The 1100 carries its coil aft.
  if(m.family==='eleven'){
    b.cyl(m.alloy,[-.4,.761,-1.498],.036,.126,'z',10)
    b.cyl(m.slats,[-.4,.761,-1.43],.038,.036,'z',9)
    b.box(m.steel,[-.45,.741,-1.655],[.128,.063,.133])
    b.line(m.red,[[-.4,.767,-1.422],[-.34,.812,-1.325],[-.232,.766,-1.319]],.007)
    return
  }
  const z=-1.102
  b.box(m.steel,[0,.668,z],[.282,.168,.161],.009)
  b.box(m.slats,[0,.757,z],[.291,.038,.171],.008)
  for(let i=0;i<6;i++)b.cyl(m.alloy,[(i-2.5)*.032,.782,z-.021],.012,.015,'y',6)
  for(const s of sides){
    b.box(m.trim,[s*.115,.781,z],[.017,.012,.184])
    b.cyl(s<0?m.red:m.trim,[s*.097,.792,z+.049],.017,.027,'y',7)
    b.line(s<0?m.red:m.rubber,[[s*.096,.797,z+.047],[s*.159,.791,z+.032],[s*.196,.664,z-.043],[s*.165,.451,z-.071]],.008)
  }
  b.cyl(m.slats,[-.267,.684,-1.074],.09,.092,'z',12)
  b.box(m.tank,[-.267,.751,-1.158],[.087,.061,.118],.011)
  b.cyl(m.rubber,[-.267,.788,-1.158],.027,.016,'y',7)
}

function cooling(b,m,core,end){
  const {x,y,z,cap}=core
  b.box(m.rubber,[x,y,z],[.552,.316,.043])
  for(let i=-6;i<=6;i++)b.box(m.steel,[x+i*.04,y,z-.025*end],[.009,.322,.008])
  for(const s of sides){
    b.box(m.slats,[x,y+s*.168,z],[.571,.043,.063],.01)
    b.box(m.alloy,[x+s*.273,y,z],[.016,.366,.054])
  }
  b.cyl(m.brass,[cap,y+.192,z],.031,.015,'y',10)
  b.box(m.trim,[cap,y+.201,z],[.074,.009,.018],0,[0,.31,0])
  const hose=m.raid?m.blue:m.rubber
  b.line(hose,[[x-.193*end,y+.169,z],[-.243*end,y+.178,z-.107*end],
    [-.213*end,y+.161,z-.192*end],[-.088*end,y+.104,z-.196*end]],.019,5,10)
  b.line(hose,[[x+.217*end,y-.134,z],[.24*end,y-.086,z-.115*end],
    [.164*end,y-.103,z-.188*end],[.082*end,y-.097,z-.186*end]],.02)
  const tx=-.471*end,tz=z-.228*end
  b.blob(m.tank,[tx,y+.115,tz],[.059,.078,.073])
  b.cyl(m.slats,[tx,y+.201,tz],.033,.032,'y',8)
  b.line(m.rubber,[[tx,y+.191,tz],[-.402*end,y+.182,z-.157*end],
    [-.287*end,y+.181,z-.063*end],[x-.192*end,y+.157,z]],.007,4,9)
}

function compartment(b,m,p,d,core,end){
  const rear=end>0,cowl=rear?1.194:p?.ims?-.951:(p?.bonnet[1]??-.998)-.01
  const sill=core.z+end*(rear?.073:.059),rise=core.y-.565
  const width=z=>p?(rear?p.boot[0]:p.bonnet[0]):deckSeam(z)
  const top=(x,z)=>p?p.top(z,x):panelY(x,z)
  // The Logan's lamps reach far back beside the radiator.
  const bow=p?.logan?.27:0,at=(t,x)=>mix(cowl,sill,t)+bow*x*x*t
  const floor=t=>.334+rise+.061*t**4
  const wall=[[.258,.334],[.301,.473],[.335,.563],[.377,.608],[.417,.661],[.439,.704],[.54,.746],[.576,.777]]
  for(const s of sides){
    const lip=z=>[s*(width(z)-.032),top(width(z),z)-.034,z]
    // Drop the wing under the intake and expansion tank. Keep the lower
    // turn joined to the tray all the way up the kick over the crossmember.
    const height=(x,h,t,z)=>{
      const arch=.061*Math.exp(-(((z-end*d.wheelbase*.5)/.216)**2))
      const relief=(s===-end?.098:.051)*Math.exp(-(((z-core.z+.266*end)/.21)**2))
      const lift=(arch-.106*t**3-relief)*smooth((x-.258)/.13)
      const y=p?p.archHeight(z):archHeight(z)
      const crown=y+(p?.088+.068*(y-.31)/.32:.081+.064*(y-.3)/.31)
      const tub=(p?.raid?Math.min(crown,p.belt(z)-.034):crown)+.02
      return Math.min(top(x,z)-.039,Math.max(floor(t),h+rise+lift,tub*smooth((x-.394)/.045)))
    }
    b.grid(m.body,wall,9,([x,h],t)=>{
      const z=at(t,x)
      return [s*x,height(x,h,t,z),z]
    })
    b.grid(m.body,[0,.72,.84,1],9,(u,t)=>{
      const z=at(t,mix(.576,width(sill),u)),[x,h]=lip(z)
      return [mix(.576*s,x+s*.037,u),mix(height(.576,.777,t,z),h,Math.min(1,u/.72)),z]
    })
    b.line(m.rubber,seq(9,cowl,at(1,width(sill))).map(lip),.008)
    for(const t of [.4,.67,.91]){
      const z=at(t,width(sill))
      b.cyl(m.trim,[s*(width(z)-.014),top(width(z),z)-.03,z],.012,.011,'y',6)
    }
    b.line(m.rubber,seq(7,.09,.925).map(t=>{
      const z=at(t,.542)
      return [s*.542,height(.54,.746,t,z)+.011,z]
    }),.009)
    const x=.443*s,z=rear?1.262:-d.wheelbase*.5
    const y=Math.min(top(x,z)-.043,rear?.823:.835+rise)
    const cup=p?.raid?.049:.083
    b.cyl(m.body,[x,y-.008-cup*.5,z],.086,cup,'y',12,.109)
    b.cyl(m.steel,[x,y-.008,z],.071,.018,'y',10)
    b.cyl(m.rubber,[x,y+.003,z],.044,.013,'y',9)
    b.cyl(m.trim,[x,y+.013,z],.017,.013,'y',6)
    for(let i=0;i<3;i++)b.cyl(m.trim,[x+.056*Math.sin(i*tau/3),y+.004,z+.056*Math.cos(i*tau/3)],.012,.009,'y',6)
  }
  b.grid(m.slats,6,9,(u,t)=>[(u-.5)*.516,floor(t),mix(cowl,sill,t)])
  // Form the firewall and the shorter outer closing panel in stations so
  // each follows the same local crease as the surrounding stamped metal.
  for(const z of [sill,cowl]){
    const far=z===sill
    b.grid(far?m.slats:m.body,14,6,(u,t)=>{
      const x=(u-.5)*(width(z)*2-.013)
      const cap=top(x,z)-(far?.047:.031)
      const base=floor(far?1:0)
      // The forward pressing backs the headlamp buckets. Only the
      // cabin-side one has to rise back over the tops of the tyres.
      const shoulder=far?base+.142:Math.max(base+.237,(p?p.archHeight(z):archHeight(z))+.121)
      // On the pickup the axle is farther forward. Delay the kick-up
      // until it meets the inner arch so the cabin cannot show through
      // the triangular space immediately behind the master cylinder.
      const kick=p?.pickup&&!far?smooth((Math.abs(x)-.328)/.118):smooth((Math.abs(x)-.245)/.159)
      const low=mix(base,shoulder,kick)
      return [x,mix(low,cap,t),z+(far?-.018:.011)*end*x*x+(far?bow*x*x:0)]
    })
    b.line(m.body,seq(10,-width(z),width(z)).map(x=>{const k=far?z+bow*x*x:z;return [x,top(x,k)-.038,k]}),.015)
  }
  // Small features under the shoulders must sit below the lid even on
  // the Sport's lower deck, before any impact displacement is applied.
  b.form(g=>{
    const a=g.attributes.position
    for(let i=0;i<a.count;i++){
      const z=a.getZ(i),x=a.getX(i)
      if(a.getY(i)>.66)a.setY(i,Math.min(a.getY(i),top(x,z)-.022))
    }
  })
}

export function fitRivalEngine(shell,paint,p,d){
  const alloy=(colour,roughness,metalness)=>({color:new Color(colour),roughness,metalness})
  const m={...paint,alloy:alloy(0x9d9a8f,.42,.56),brass:alloy(0xb28949,.35,.64),
    oxide:alloy(0x7e543c,.61,.41),tank:alloy(0xe4c999,.5,.06),
    blue:alloy(0x234f97,.37,.31),yellow:alloy(0xf4b514,.369,.05)}
  const rear=!!d.rearEngine,end=rear?1:-1,core=coolingPack(d)
  const b=lightBatch(rear?'Rear engine bay':'Front engine bay',m)
  motor(b,m)
  electrics(b,m)
  b.form(g=>{
    if(rear)g.rotateY(Math.PI).scale(1,1,.91).translate(0,.004,1.508-1.569*.91)
    else g.translate(0,core.y-.565,core.z+1.87)
  })
  cooling(b,m,core,end)
  compartment(b,m,p,d,core,end)
  if(p?.ims)b.form(g=>{
    const a=g.attributes.position
    for(let i=0;i<a.count;i++)a.setZ(i,Math.min(-.887,a.getZ(i)))
  })
  if(p?.ims)b.box(m.slats,[0,.722,-1.43],[1.126,.26,.027])
  const bay=b.finish()
  bay.traverse(panelWarp(p,m.estate))
  // Bake cavity shading once. The existing enamel shader and the small
  // index range for sun and puddle passes can then stay completely shared.
  const g=bay.children[0].geometry
  const {color,position}=g.attributes
  for(let i=0;i<position.count;i++){
    const x=Math.abs(position.getX(i)),y=position.getY(i),z=position.getZ(i)
    const light=smooth((y-core.y+.181)/.402)
    const rim=smooth((x-.545)/.072)*light
    const foot=smooth((Math.hypot(x-.443,z-(rear?1.262:-d.wheelbase*.5))-.055)/.089)
    const shade=(.245+.625*light+.13*rim)*(.64+.36*Math.max(foot,smooth((y-core.y-.20)/.063)))
    color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade)
  }
  shell.add(bay)
  const fold=pressParts(bay.children)
  const bit=rear?parts.boot:parts.bonnet
  return view=>{
    const c=view.condition
    bay.visible=!!(c?.missing&bit)||(rear?c?.trunk:c?.lid)>.003||!!view.underside
    if(!bay.visible)return
    const version=position.version
    fold(c)
    if(position.version!==version){
      g.computeBoundingBox()
      g.computeBoundingSphere()
    }
  }
}
