import {competitionKit} from '../raid/equipment.js'
import {flares} from '../raid/wheels.js'
import {seq,pi,mix,smooth,clamp,outline,inset} from '../dacia1300/extSurface.js'
import {transfer} from './hardware.js'
import {nose} from './papucNose.js'
import {tail} from './papucTail.js'
import {cagePaint} from '../wild/maxi/room.js'
import {bonnetPins} from '../raid/equipment.js'
import {varfFront,varfRear,varfSills,varfBonnet,varfWing} from '../wild/varf/aero.js'
import {varfBed} from '../wild/varf/bed.js'

// The petrol single cab has a pressed steel tub welded to the side panels,
// a protected backlight and a drop tailgate. It is not the 1305 Drop Side.
function cargo(b,m,p,e){
  const deep=p.raid||p.wild
  const inner=m.arch,rail=m.steel
  const bulk=.482,rearEnd=p.tail-.03
  // The side rails climb a little toward the tail.
  const rise=z=>p.belt(z)-1.02,mid=(.486+rearEnd)/2,tilt=[-Math.atan2(p.belt(rearEnd)-p.belt(.55),rearEnd-.55),0,0]
  b.box(inner,[0,.82,bulk],[1.458,.386,.034],.013)
  // The competition tub has a genuine cut-out through both skins.
  const gap=p.rearArch[0]+.021,low=p.axle-gap,high=p.axle+gap
  const raised=p.wild?.915:.903
  const section=(x,w,a,d)=>{
    b.box(rail,[x,.659,(a+d)/2],[w,.052,d-a],.011)
    b.box(inner,[x,.684,(a+d)/2],[w,.026,d-a],.007)
  }
  if(deep){
    section(0,.99,.49,rearEnd)
    for(const s of [-1,1]){
      section(s*.609,.232,.49,low)
      section(s*.609,.232,high,rearEnd)
    }
  }else{
    b.box(rail,[0,.659,(.488+rearEnd)/2],[1.48,.052,rearEnd-.488],.021)
    b.box(inner,[0,.684,(.5+rearEnd)/2],[1.437,.026,rearEnd-.5],.011)
  }
  // Corrugated floor with visibly rolled rib ends and screw heads.
  for(let i=-9;i<=9;i++){
    const x=i*.072
    const strips=deep&&Math.abs(i)>6?[[.535,low],[high,rearEnd-.046]]:[[.535,rearEnd-.046]]
    for(const [a,d] of strips){
      const path=(u,v)=>{
        const t=Math.min(1,Math.min(v,1-v)*29)
        return [x+.0235*u,.696+smooth(t)*(.0092-.009*clamp((Math.abs(u)-.64)/.36)),mix(a,d,v)]
      }
      b.grid(inner,[-1,-.82,-.63,-.44,.44,.63,.82,1],[0,.01,.024,.047,.944,.979,.991,1],path)
      b.rod(rail,[x+.025,.697,a+.037],[x+.025,.697,d-.027],.0016,5)
    }
    b.box(inner,[x,.856,.502],[.035,.258,.011],.005)
    if(i%3===0)for(const z of [.621,rearEnd-.122])b.cyl(rail,[x,.706,z],.005,.004,'y',8)
  }
  for(const s of [-1,1]){
    const stations=seq(31,.456,p.tail)
    const rim=(z,t,d)=>[s*(mix(p.ledge(z),.696,t)+d),p.belt(z),z]
    b.grid(inner,stations,3,(z,t)=>rim(z,t,0))
    const panels=deep?[[seq(9,.456,low),.683],[seq(15,low,high),raised],[seq(9,high,p.tail),.683]]:[[stations,.683]]
    for(const [range,h] of panels)b.grid(inner,range,8,(z,t)=>[s*(.696+.003*Math.sin(pi*t)),mix(h,p.belt(z),t),z])
    b.box(m.rubber,[s*.704,1.019+rise(mid),mid],[.018,.012,rearEnd-.486],.004,tilt)
    b.box(inner,[s*.684,.98+rise(mid),mid],[.028,.051,rearEnd-.486],.008,tilt)
    for(const z of [.565,.824,1.816,rearEnd-.094]){
      b.box(inner,[s*.68,.833,z],[.034,.292,.061],.013)
      b.box(rail,[s*.668,.887,z],[.019,.026,.057],.004)
      b.line(m.trim,[[s*.665,.893,z-.02],[s*.647,.922,z-.023],[s*.647,.922,z+.023],[s*.665,.893,z+.02]],.0036,6,9)
    }
    // Hide the moving rear tyres in rolled pressings visible in the bed.
    const crown=deep?raised:.842
    if(deep){
      // A folded U, open underneath. The wheel liner closes its inner face.
      const bend=[[.676,-gap],[.851,-gap],[.879,.008-gap],[.897,.033-gap],[crown,.066-gap],
        [crown,gap-.066],[.897,gap-.033],[.879,gap-.008],[.851,gap],[.676,gap]]
      b.grid(inner,5,bend,(u,[y,d])=>[s*mix(.494,.703,u),y,p.axle+d])
      b.grid(inner,4,bend,(u,[y,d])=>[s*.494,mix(.68,y,u),p.axle+d])
    }else b.box(inner,[s*.618,(.67+crown)/2,p.axle],[.247,crown-.669,.776],.067)
    for(const dx of [.54,.595,.65]){
      b.box(inner,[s*dx,crown,p.axle],[.032,.013,.568],.006)
    }
    b.box(m.rubber,[s*.713,.817,p.tail-.082],[.1,.4,.05],.018)
    b.box(inner,[s*.671,.853,p.tail-.115],[.08,.4,.09],.014)
    if(!p.wild){
      b.rod(rail,[s*.586,1.013,.493],[s*.61,1.448,.43],.012,8)
      b.box(rail,[s*.586,1.032,.496],[.042,.05,.024],.008)
      for(const cx of [s*.111,s*.34,s*.542])b.rod(m.slats,[cx,1.061,.511],[cx,1.41,.456],.0078,7)
      for(const dx of [.487,.598]){
        b.cyl(m.trim,[s*dx,1.027,.509],.006,.007,'z',8)
      }
    }
    const vent=(u,t,d=0)=>p.sideGlass(s,.143+.022*t+.156*(s<0?u:1-u),.035+.225*t,d+.004)
    inset(b,m.slats,vent,.073,.19,4)
    for(const v of [.11,.24,.37,.5,.63,.76,.89])b.rod(m.grille,vent(.063,v,.002),vent(.937,v,.002),.0028,6)
    // White transfers applied straight onto the paint.
    const key=(u,t,d=0)=>p.sideGlass(s,.171+.219*(s<0?u:1-u),.37+.121*t,d+.0015)
    b.grid(transfer(p.wild?'2.0 Turbo':p.raid?'16V  4×4':'Pick Up',3.4,p.wild?e.label:p.raid?e.accent:'#eeeeea'),4,4,key)
    if(e.roadTrim){
      const four=(u,t)=>{const z=2.032+.149*(s<0?u:1-u),y=.893+.063*t
        return [s*(p.sideWidth(z,y)+.0015),y,z]}
      b.grid(transfer('4x4',2.36),4,4,four)
    }
    const front=p.frontArch[0]-p.axle+.061,back=p.axle-p.rearArch[0]-.066
    const join=p.post[0]+.012
    if(!deep)for(const [a,bz] of [[front,join-.012],[join+.012,back]]){
      // Broad flat rubbing strip with a chamfer along both edges.
      const strip=a===front&&b.doors?b.doors.get(s,0):b
      const lift=[[-.031,-.001],[-.027,.009],[-.018,.013],[.018,.013],[.027,.009],[.031,-.001]]
      const mould=(z,[h,d])=>[s*(p.sideWidth(z,.508+h)+d),.508+h,z]
      strip.grid(m.slats,seq(26,a,bz),lift,mould)
      for(const z of [a,bz])strip.grid(m.slats,1,lift,(u,[h,d])=>mould(z,[h,d*u]))
    }
    // Flush black fuel cap close behind the cab, on the right only.
    if(s<0||p.wild)continue
    const cap=p.sideWidth(.965,.789)
    b.cyl(m.rubber,[s*(cap+.001),.789,.965],.046,.007,'x',32)
    b.cyl(m.slats,[s*(cap+.005),.789,.965],.0405,.009,'x',36)
    b.cyl(m.trim,[s*(cap+.0095),.789,.965],.0105,.003,'x',16)
    b.box(m.grille,[s*(cap+.0112),.789,.965],[.0015,.011,.0025])
  }
  if(!p.wild)for(const t of [.06,.36,.66,.95]){
    const y=mix(1.055,1.411,t),z=mix(.511,.456,t)
    b.rod(m.slats,[-.6,y,z],[.6,y,z],.009,8)
  }
  if(!p.wild)b.line(m.slats,[[-.6,1.015,.509],[-.612,1.38,.447],[-.586,1.437,.441],[-.384,1.453,.44],
    [.384,1.453,.44],[.586,1.437,.441],[.612,1.38,.447],[.6,1.015,.509]],.013,9,47)
  b.box(inner,[0,1.019,.471],[1.436,.026,.057],.011)
  const end=p.tail
  // The wraparound bumper hides this channel until a crash. Sample both
  // halves of the section even on rivals so no broad face can bridge a
  // dent, burying the registration plate and the broken bumper horns.
  const crossmember=(mat,y,z,w,h,d,r)=>{
    const a=w/2,k=h/2,t=d/2
    const rim=[[-k+r,t],[0,t],[k-r,t],[k,t-r],[k,-t+r],[k-r,-t],[0,-t],[-k+r,-t],[-k,-t+r],[-k,t-r],[-k+r,t]]
    for(const s of [-1,1]){
      b.grid(mat,Math.ceil(a/.061),rim,(u,[dy,dz])=>[a*(s<0?u-1:u),y+dy,z+dz])
      b.grid(mat,1,rim,(u,[dy,dz])=>[a*s,y+dy*u,z+dz*u])
    }
  }
  crossmember(inner,.541,end-.075,1.44,.18,.093,.012)
  crossmember(inner,.565,end-.03,1.29,.15,.025,.011)
  crossmember(rail,.622,end-.055,1.34,.042,.053,.009)
}

// The car for the mountain keeps the 1304's lamps, grille and tailgate.
function varf(b,m,p,hood,fore,aft,foil){
  varfFront(fore,m,p)
  varfRear(aft,m,p)
  for(const s of [-1,1])varfSills(b,m,p,s)
  varfBonnet(hood,m,p)
  bonnetPins(hood,m,p)
  varfBed(b,m,p,cagePaint())
  varfWing(foil,m,p)
}

export function papuc(b,m,p,hood,fore,aft,boot,e,foil){
  if(p.raid){
    flares(b,m,p)
    competitionKit(b,m,p,hood,fore,aft,e)
  }
  if(p.wild)varf(b,m,p,hood,fore,aft,foil)
  cargo(b,m,p,e)
  nose(b,m,p,fore)
  tail(b,m,p,boot,aft,e)
}
