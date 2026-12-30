import {mix,seq,smooth,inset} from '../../dacia1300/extSurface.js'
import {plate} from '../../coachworks/hardware.js'
import {sideUV} from '../arches.js'
import {wrap,skin,duct} from '../mouldings.js'
import {placed} from '../../coachworks/papucNose.js'

const sides=[-1,1]
const nose=[[0,-1.992],[.2,-1.988],[.4,-1.966],[.56,-1.925],[.69,-1.858],[.785,-1.765],[.838,-1.66],[.862,-1.56],[.873,-1.479]]
// Deep spoiler in one piece. It takes the place of the chrome bumper, holds the
// indicators and the plate and feeds the radiator that now has the nose to itself.
export function maxiFront(fore,m,p){
  const b=placed(fore,p),form=wrap(nose,-1)
  const rows=[[.523,-.105],[.5215,-.06],[.518,-.018],[.512,-.004],[.503,.004],[.485,.009],[.43,.013],[.36,.015],[.2,.02],[.17,.021],[.158,.016],[.154,.004]]
  const middle={from:-.352,to:.352,low:.196,top:.338}
  const outer=s=>({from:s<0?-.665:.455,to:s<0?-.455:.665,low:.205,top:.332})
  const cuts=[middle,outer(-1),outer(1)]
  const point=skin(b,m.skirt,form,rows,cuts)
  duct(b,m,form,point,middle,4,.09)
  for(const s of sides)duct(b,m,form,point,outer(s),2)
  // The blade underneath is unpainted and takes the knocks.
  const ends=[form.uOf(-.838),form.uOf(.838)]
  const blade=[[.163,-.05],[.163,.018],[.1625,.05],[.159,.0555],[.154,.053],[.1515,.04],[.15,-.05]]
  b.grid(m.slats,seq(60,...ends),blade,(u,[y,d])=>{
    const taper=smooth(Math.min(u-ends[0],ends[1]-u)/.07),[x,z]=form.at(u,.004+mix(Math.min(d,.004),d,taper))
    return [x,y,z]
  })
  for(const s of sides){
    const [x,z]=form.at(form.uOf(s*.405),.045),[x1,z1]=form.at(form.uOf(s*.405),.02)
    b.rod(m.steel,[x,.163,z],[x1,.262,z1],.0045,8)
    // Amber glass set flush into the moulding, below each pair of lamps.
    const a=form.uOf(s*.548),c=form.uOf(s*.692),lens=(grow,d)=>(u,v)=>{
      const [q,w]=[mix(a,c,.5+(u-.5)*grow),mix(.437,.476,.5+(v-.5)*(grow*1.08))]
      return point(q,w,d)
    }
    inset(b,m.rubber,s>0?(u,v)=>lens(1.09,.0012)(1-u,v):lens(1.09,.0012),.05,.16,4,14)
    inset(b,m.amber,s>0?(u,v)=>lens(1,.0032)(1-u,v):lens(1,.0032),.05,.16,4,14)
    // Quick-release pins hold it to the wings.
    for(const [q,y] of [[s*.853,.47],[s*.863,.33]]){
      const [x,yy,z]=point(form.uOf(q),y,.002)
      b.cyl(m.steel,[x,yy,z],.011,.005,'x',14);b.cyl(m.slats,[x+s*.003,yy,z],.005,.005,'x',8)
    }
  }
  plate(b,m,-1,.427,-2.013,0,.372)
  const [x,,z]=point(form.uOf(-.3),.385,.004)
  b.line(m.red,[[x,.395,z],[x,.39,z-.035],[x,.365,z-.05],[x,.342,z-.03],[x,.34,z]],.008,6,14)
}

const stern=[[0,2.128],[.24,2.123],[.46,2.104],[.62,2.068],[.735,2.008],[.808,1.915],[.85,1.795],[.876,1.66],[.888,1.56],[.892,1.493]]
export function maxiRear(aft,m,p){
  const b=placed(aft,p),form=wrap(stern,1)
  form.flip=true
  const rows=[[.489,-.118],[.4875,-.06],[.484,-.016],[.478,-.003],[.468,.004],[.44,.007],[.33,.006],[.262,.002],[.25,-.004],[.246,-.014]]
  const vent=s=>({from:s<0?-.6:.15,to:s<0?-.15:.6,low:.3,top:.424})
  const pipe={from:-.088,to:.088,low:.262,top:.386}
  const cuts=[vent(-1),vent(1),pipe],point=skin(b,m.skirt,form,rows,cuts)
  for(const s of sides)duct(b,m,form,point,vent(s),4,.03)
  duct(b,m,form,point,pipe,0,.05)
  // Unpainted undertray rising to the tail, with upright fins.
  const under=(x,t)=>[x,mix(.185,.247,t),mix(1.72,2.11-.11*(x/.62)**2,t)]
  b.grid(m.slats,seq(12,-.62,.62),3,(x,t)=>under(x,t))
  for(const x of [-.5,-.25,.25,.5])b.grid(m.slats,5,1,(t,v)=>{
    const [a,y,z]=under(x,.1+.9*t)
    return [a,y-.05*v*smooth(t*3),z]
  })
  for(const s of sides)for(const [q,y] of [[s*.867,.44],[s*.882,.31]]){
    const [x,yy,z]=point(form.uOf(q),y,.002)
    b.cyl(m.steel,[x,yy,z],.011,.005,'x',14);b.cyl(m.slats,[x+s*.003,yy,z],.005,.005,'x',8)
  }
}

// Between the wheels, below the doors.
export function maxiSills(b,m,p,s){
  const from=-p.axle+p.frontArch[0],to=p.axle-p.rearArch[0]
  const out=z=>mix(mix(p.reach[0],.852,smooth((z-from)/.16)),p.reach[1],smooth((z-to+.3)/.27))
  const body=z=>p.sideWidth(z,.345)
  const wall=[[.349,z=>body(z)+.0015],[.3455,z=>mix(body(z),out(z),.45)],[.339,z=>out(z)-.012],[.332,z=>out(z)-.003],
    [.32,z=>out(z)],[.205,z=>out(z)+.001],[.186,z=>out(z)-.002],[.176,z=>out(z)-.012],[.172,z=>out(z)-.05]]
  const zs=seq(40,from,to)
  // Same sheet as the doors, so the lettering runs along it.
  b.grid(m.side[(s+1)/2],s<0?zs.slice().reverse():zs,wall,(z,[y,x])=>[s*x(z),y,z],sideUV(s))
  b.grid(m.grille,zs,[[.172,.05],[.176,.2]],(z,[y,d])=>[s*(out(z)-d),y,z])
  b.grid(m.slats,s<0?zs.slice().reverse():zs,[[.19,.001],[.186,.007],[.171,.008],[.166,.002],[.168,-.03]],(z,[y,d])=>[s*(out(z)+d),y,z])
  b.line(m.seals,zs.map(z=>[s*(body(z)+.001),.35,z]),.0024,5,60)
  for(const z of seq(5,from+.12,to-.12))b.cyl(m.steel,[s*(out(z)+.001),.316,z],.0055,.003,'x',9)
}
