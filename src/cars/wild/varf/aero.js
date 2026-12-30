import {mix,seq,smooth,clamp} from '../../dacia1300/extSurface.js'
import {plate} from '../../coachworks/hardware.js'
import {placed} from '../../coachworks/papucNose.js'
import {sideUV} from '../arches.js'
import {varfOutlet} from '../stance.js'
import {wrap,skin,duct,loft,foil} from '../mouldings.js'

const sides=[-1,1]
const nose=[[0,-2.318],[.2,-2.314],[.4,-2.292],[.57,-2.245],[.7,-2.17],[.795,-2.063],[.852,-1.94],[.884,-1.83],[.896,-1.722]]
const join=.34
// In place of the bumper and the guard: one deep moulding with the intercooler
// behind a wide mouth, dive planes on both corners and a blade underneath.
export function varfFront(fore,m,p){
  const b=placed(fore,p),form=wrap(nose,-1)
  const upper=[[.634,-.15],[.6335,-.08],[.63,-.028],[.622,-.008],[.61,.001],[.565,.008],[.47,.012],[join,.014]]
  const chin=[[join,.014],[.24,.019],[.19,.019],[.176,.013],[.168,.0]]
  const mouth={from:-.405,to:.405,low:.255,top:.518},side=s=>({from:s<0?-.735:.5,to:s<0?-.5:.735,low:.268,top:.468})
  const holes=[mouth,side(-1),side(1)]
  const point=skin(b,m.ivory,form,upper,holes.map(h=>({...h,low:join})))
  skin(b,m.skirt,form,chin,holes.map(h=>({...h,top:join})))
  // The two bands meet inside one opening, so each duct is drawn whole.
  const whole=(u,y,d=0)=>y>join?point(u,y,d):lower(u,y,d)
  const lower=(u,y,d)=>{const t=clamp((join-y)/(join-.24)),[x,z]=form.at(u,mix(.014,.019,t)+d);return [x,y,z]}
  duct(b,m,form,whole,mouth,0,.12)
  for(const s of sides)duct(b,m,form,whole,side(s),3,.08)
  core(b,m)
  // Unpainted blade, wide enough to stand under the arches.
  const reach=.878,ends=[form.uOf(-reach),form.uOf(reach)]
  const blade=[[.176,-.06],[.176,.02],[.1755,.074],[.172,.0835],[.166,.0815],[.163,.068],[.1615,-.06]]
  b.grid(m.slats,seq(70,...ends),blade,(u,[y,d])=>{
    // Short of the wheels it runs back into the moulding.
    const taper=smooth(Math.min(u-ends[0],ends[1]-u)/.11),[x,z]=form.at(u,.002+mix(Math.min(d,.006),d,taper))
    return [clamp(Math.abs(x)/.9)*.9*Math.sign(x),y,z]
  })
  for(const s of sides){
    for(const q of [.27,.62]){
      const u=form.uOf(s*q),[x,z]=form.at(u,.07),[a,c]=form.at(u,.018)
      b.rod(m.steel,[x,.174,z],[a,.292,c],.0045,8)
      b.cyl(m.trim,[x,.178,z],.009,.006,'y',10)
    }
    // Two dive planes climb around each corner.
    for(const [low,high,from,to] of [[.292,.35,.765,.876],[.5,.556,.79,.884]]){
      const a=form.uOf(s*from),c=form.uOf(s*to)
      const fin=(t,v,lift)=>{
        const u=mix(a,c,t),y=mix(low,high,t**1.25)+lift,wide=mix(.052,.02,t)*Math.min(1,smooth(t/.16)+.12)
        const [x,,z]=whole(u,y,0),[q,w]=form.at(u,.012+wide)
        return [mix(x,q,v),y+.007*v,mix(z,w,v)]
      }
      const rim=[[0,.0035],[.9,.0035],[1,.0015],[1,-.0015],[.9,-.0035],[0,-.0035]]
      const ts=seq(16)
      b.grid(m.slats,s>0?ts:ts.slice().reverse(),rim,(t,[v,h])=>fin(t,v,h))
    }
    // Quick-release pins hold the moulding to the wings.
    for(const [q,y] of [[.868,.592],[.882,.44]]){
      const [x,yy,z]=point(form.uOf(s*q),y,.002)
      b.cyl(m.steel,[x,yy,z],.011,.005,'x',14);b.cyl(m.slats,[x+s*.003,yy,z],.005,.005,'x',8)
    }
  }
  plate(b,m,-1,.5655,-2.329,0,.3)
  const [x,,z]=point(form.uOf(-.46),.4,.004)
  b.line(m.red,[[x,.43,z],[x,.425,z-.035],[x,.4,z-.05],[x,.376,z-.03],[x,.374,z]],.008,6,14)
}
// Charge air cooler: flat tubes with fins between them and a cast tank each end.
function core(b,m){
  const z=-2.226
  b.box(m.steel,[0,.387,z+.016],[.7,.25,.03],.003)
  for(let i=0;i<=11;i++)b.box(m.trim,[0,.272+.0209*i,z-.004],[.7,.0062,.034],.002)
  for(const x of seq(62,-.342,.342))b.box(m.trim,[x,.387,z+.004],[.0016,.236,.018])
  for(const s of sides){
    b.box(m.trim,[s*.374,.387,z+.006],[.052,.262,.05],.012)
    b.cyl(m.rubber,[s*.378,.5,z+.03],.031,.05,'y',18)
  }
}

const floorEdge=.36
// Between the wheels, below the doors. On the left the exhaust leaves through it.
export const sillGap={from:.6,to:.85,low:.206,high:.33}
export function varfSills(b,m,p,s){
  const from=-p.axle+p.frontArch[0],to=p.axle-p.rearArch[0],gap=s<0?sillGap:null
  const out=z=>mix(mix(p.reach[0],.872,smooth((z-from)/.18)),p.reach[1],smooth((z-to+.32)/.28))
  const body=z=>p.sideWidth(z,floorEdge+.004)
  const wall=[[floorEdge+.004,z=>body(z)+.0015],[floorEdge,z=>mix(body(z),out(z),.4)],[.352,z=>out(z)-.014],[.343,z=>out(z)-.003],
    [sillGap.high,z=>out(z)],[sillGap.low,z=>out(z)+.001],[.19,z=>out(z)-.002],[.181,z=>out(z)-.012],[.177,z=>out(z)-.05]]
  const draw=(zs,rows)=>b.grid(m.side[(s+1)/2],s<0?zs.slice().reverse():zs,rows,(z,[y,x])=>[s*x(z),y,z],sideUV(s))
  const zs=seq(48,from,to)
  if(gap){
    draw(zs,wall.slice(0,5));draw(zs,wall.slice(5))
    draw(seq(36,from,gap.from),wall.slice(4,6));draw(seq(5,gap.to,to),wall.slice(4,6))
    // Heat shield behind the mouth of the pipe, and a riveted steel surround.
    const deep=.12,mid=seq(5,gap.from,gap.to),at=(z,y,d)=>[s*(out(z)-d),y,z]
    b.grid(m.steel,mid.slice().reverse(),1,(z,t)=>at(z,mix(gap.high,gap.low,t),deep))
    for(const y of [gap.low,gap.high])b.grid(m.steel,mid,1,(z,d)=>at(z,y,deep*d))
    for(const z of [gap.from,gap.to])b.grid(m.steel,1,1,(t,d)=>at(z,mix(gap.low,gap.high,t),deep*d))
    const frame=[[gap.from,gap.low],[gap.to,gap.low],[gap.to,gap.high],[gap.from,gap.high]]
    frame.forEach(([z,y],i)=>{const [a,c]=frame[(i+1)%4];b.rod(m.trim,at(z,y,-.001),at(a,c,-.001),.005,8)})
    for(const z of [gap.from-.018,(gap.from+gap.to)/2,gap.to+.018])for(const y of [gap.low-.004,gap.high+.004])b.cyl(m.steel,at(z,y,-.002),.0048,.004,'x',9)
  }else draw(zs,wall)
  b.grid(m.grille,zs,[[.177,.05],[.182,.2]],(z,[y,d])=>[s*(out(z)-d),y,z])
  b.grid(m.slats,s<0?zs.slice().reverse():zs,[[.196,.001],[.192,.007],[.176,.0085],[.17,.002],[.172,-.03]],(z,[y,d])=>[s*(out(z)+d),y,z])
  b.line(m.seals,zs.map(z=>[s*(body(z)+.001),floorEdge+.005,z]),.0024,5,70)
  for(const z of seq(6,from+.1,to-.42))b.cyl(m.steel,[s*(out(z)+.001),.336,z],.0055,.003,'x',9)
}

const stern=[[0,2.462],[.25,2.458],[.47,2.442],[.63,2.406],[.745,2.342],[.815,2.243],[.858,2.11],[.886,1.95],[.9,1.81],[.906,1.7225]]
// The corners keep the height of the 1304's bumper. Between them there is only
// a slim bridge under the plate and the fins of the undertray.
export function varfRear(aft,m,p){
  const b=placed(aft,p),form=wrap(stern,1)
  form.flip=true
  const rows=[[.59,-.13],[.5885,-.07],[.585,-.02],[.577,-.004],[.565,.002],[.52,.006],[.43,.006],[.39,.003],[.374,-.003],[.368,-.016]]
  const vent=s=>({from:s<0?-.745:.46,to:s<0?-.46:.745,low:.425,top:.532})
  const cuts=[vent(-1),vent(1)],point=skin(b,m.ivory,form,rows,cuts)
  for(const s of sides)duct(b,m,form,point,vent(s),3,.06)
  // Undertray, open to the sides, with seven upright fins.
  const under=(x,t)=>[x,mix(.215,.372,smooth(t)*.35+.65*t),mix(1.8,2.452-.1*(x/.74)**2,t)]
  const xs=seq(16,-.74,.74)
  b.grid(m.slats,xs,8,(x,t)=>under(x,t))
  for(const x of [-.735,-.49,-.245,0,.245,.49,.735]){
    const depth=t=>.012+.105*smooth(t*2.4),edge=.004
    const fin=(t,v,d)=>{const [a,y,z]=under(x,t);return [a+d,y-depth(t)*v,z]}
    for(const d of [-edge,edge])b.grid(m.slats,d>0?seq(8,1,0):8,1,(t,v)=>fin(t,v,d))
    b.grid(m.slats,1,8,(k,t)=>fin(t,1,mix(-edge,edge,k)))
    b.grid(m.slats,[1,0],1,(k,v)=>fin(1,v,mix(-edge,edge,k)))
  }
  for(const s of sides)for(const [q,y] of [[.894,.52],[.9,.41]]){
    const [x,yy,z]=point(form.uOf(s*q),y,.002)
    b.cyl(m.steel,[x,yy,z],.011,.005,'x',14);b.cyl(m.slats,[x+s*.003,yy,z],.005,.005,'x',8)
  }
  const [x,,z]=point(form.uOf(.36),.47,.004)
  b.line(m.red,[[x,.5,z],[x,.495,z+.035],[x,.47,z+.05],[x,.446,z+.03],[x,.444,z]],.008,6,14)
}

// Hot air leaves the bay through one opening in the bonnet, ahead of the driver.
export function varfBonnet(hood,m,p){
  const at=(u,z,h)=>{const x=u*varfOutlet.half(z);return [x,p.top(z,x)+h,z]},[z0,z1]=varfOutlet.long
  hood.grid(m.grille,seq(14,1,-1),seq(10,z0,z1),(u,z)=>at(u,z,.0022))
  const pitch=(z1-z0)/4
  for(let i=0;i<4;i++){
    // Curved blades, each open to the rear.
    const z=z0+pitch*i
    hood.grid(m.slats,seq(18,1,-1),[[0,.003],[.02,.0105],[.05,.019],[.078,.0245],[.084,.024],[.084,.0205]],
      (u,[d,h])=>at(u*.985,z+d,.002+(h-.002)*(1-.35*Math.abs(u)**8)))
  }
  const ring=[...seq(10,-1,1).map(u=>[u,z0]),...seq(8,z0,z1).slice(1).map(z=>[1,z]),...seq(10,1,-1).slice(1).map(u=>[u,z1]),...seq(8,z1,z0).slice(1,-1).map(z=>[-1,z])]
  hood.line(m.deck,ring.map(([u,z])=>at(u*1.012,z,.0055)),.0075,8,120,true)
  for(const [u,z] of [[-.9,z0-.022],[0,z0-.022],[.9,z0-.022],[-.9,z1+.022],[0,z1+.022],[.9,z1+.022]]){
    const [x,y,q]=at(u,z,.002);hood.cyl(m.steel,[x,y,q],.0055,.003,'y',9)
  }
}

export const varfSpan={half:.862,height:1.652,z:1.985}
// Two planes in clean air above the roof. The posts stand on the floor of the
// bed, so the tailgate still drops underneath.
export function varfWing(wing,m,p){
  const b=placed(wing,p),{half,height,z}=varfSpan,chord=.355
  loft(b,m.skirt,foil,(t,a,h)=>[t*half,height+h*chord,z+a*chord],34)
  const c=Math.cos(.5),q=Math.sin(.5),flap=.165
  const second=(t,a,h)=>{const u=a*flap,v=h*flap;return [t*half,height+.132+u*q+v*c,z+.262+u*c-v*q]}
  loft(b,m.ivory,foil,second,34)
  for(const x of [-.29,.29])loft(b,m.slats,[[.1,.1],[.35,.13],[.36,.3],[.28,.29]],(t,a,h)=>[x+t*.003,height+h*chord,z+a*chord+.03],1)
  for(const s of sides){
    const plate=[[-.265,-.12],[-.265,.03],[-.2,.098],[.06,.168],[.3,.225],[.375,.225],[.375,-.07],[.3,-.172],[-.17,-.172]]
    const end=(t,a,h)=>[s*(half+.006)+t*.0055,height+h,z+a]
    loft(b,m.skirt,plate,end,1)
    b.line(m.slats,[...plate,plate[0]].map(([a,h])=>[s*(half+.0065),height+h,z+a]),.0034,6,110)
    for(const [a,h] of [[-.11,.012],[.09,.044],[.215,.11],[.32,.168]])b.cyl(m.steel,end(s*1.7,a,h),.0075,.006,'x',10)
    // Post of aluminium plate, folded at the foot and drilled out.
    const x=.4*s,low=.699
    const post=(t,a,v)=>{
      const wide=mix(.13,.078,v)*(1-.28*Math.sin(Math.PI*v)),zz=mix(z+.05,z-.004,v)+a*wide
      return [x+t*.007,mix(low,height+.008,v),zz]
    }
    loft(b,m.trim,[[-1,0],[-.94,.3],[-.94,.7],[-1,1],[1,1],[.94,.7],[.94,.3],[1,0]],post,1)
    for(const v of [.13,.26,.39,.51,.63,.75,.87])for(const t of [-1.12,1.12]){
      const [px,py,pz]=post(t,0,v)
      b.cyl(m.grille,[px,py,pz],.032-.011*v,.0012,'x',20)
    }
    b.box(m.trim,[x,low+.005,z+.05],[.1,.009,.28],.002)
    for(const d of sides)for(const e of sides)b.cyl(m.steel,[x+d*.034,low+.012,z+.05+e*.11],.0085,.009,'y',6)
    // Stays against the drag: forward to the floor and out to the rail.
    b.rod(m.steel,post(0,-.4,.93),[s*.43,.712,z-.62],.0095,10)
    b.rod(m.steel,post(0,0,.62),[s*.668,1.012,z+.03],.008,10)
    b.box(m.steel,[s*.43,.703,z-.62],[.05,.016,.07],.003)
  }
}
