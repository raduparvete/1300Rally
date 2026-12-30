import {mix,seq,smooth,clamp,inset,outline} from '../../dacia1300/extSurface.js'
import {bonnetPin} from '../../battle/bonnets.js'

const sides=[-1,1],uvTop=(_u,_t,[x,,z])=>[.5+.5*x,.5-z/4.8]
const across=.926,grille={half:.79,low:.1,high:.9,count:8}

// In place of the rear window: a louvred panel in one piece with the boot lid.
// It hinges at the back edge of the roof and uncovers the engine.
export function clamshell(boot,m,p){
  const at=(u,t,d=0)=>p.windscreen(1,u,t,d),{half,low,high,count}=grille
  const face=(us,ts)=>boot.grid(m.deck,us,ts,(u,t)=>at(u,t,.002),uvTop)
  const wide=seq(42,-across,across)
  // The parametric height runs up from the boot to the roof.
  face(wide,seq(3,.004,low));face(wide,seq(4,high,.985))
  for(const s of sides)face(seq(5,s<0?-across:half,s<0?-half:across),seq(14,low,high))
  // Raised edge around the opening, then the dark space under the blades.
  const ring=outline((u,v,d)=>at(mix(-half,half,u),mix(low,high,v),d),.04,.07,.004,4,16)
  boot.line(m.deck,ring,.0062,7,120,true)
  boot.grid(m.grille,seq(8,-half,half),seq(3,low,high),(u,t)=>at(u,t,-.035))
  for(const v of [low,high])boot.grid(m.grille,seq(8,-half,half),1,(u,k)=>at(u,v,-.035*k))
  for(const s of sides)boot.grid(m.grille,1,seq(3,low,high),(k,t)=>at(s*half,t,-.035*k))
  const pitch=(high-low)/count
  for(let i=0;i<count;i++){
    const t0=high-pitch*(i+.02),t1=t0-pitch*1.16
    // Each blade lifts away from the one below it, toward the tail.
    const blade=[[t0,-.01],[mix(t0,t1,.5),.0085],[t1,.0235],[t1-.003,.0205],[mix(t0,t1,.5),.004],[t0,-.01]]
    boot.grid(m.slats,seq(14,-half+.008,half-.008),blade,(u,[t,d])=>at(u,Math.max(t,low-.012),d*(1-.35*Math.abs(u/half)**10)))
  }
  for(const s of [-.4,0,.4])boot.grid(m.slats,1,seq(10,low,high),(k,t)=>at(s+(k-.5)*.012,t,-.004))
  boot.line(m.seals,wide.map(u=>at(u,.988,.001)),.0032,6,60)
  for(const s of sides)boot.line(m.seals,seq(12,0,.985).map(t=>at(s*across,t,.0015)),.003,6,30)
  for(const s of sides)for(const t of [.14,.86]){
    const [x,y,z]=at(s*.86,t,.004)
    boot.cyl(m.steel,[x,y,z],.0085,.005,'y',12)
  }
  const top=(x,z,h)=>[x,p.top(z,x)+h,z]
  for(const s of sides)bonnetPin(boot,m,top,.52*s,p.tail-.105)
}

// Rubber channel on the roof's edge, below the gap in front of the lid.
export function lidGutter(b,m,p){
  const end=p.back[1]
  b.grid(m.trim,seq(24,-1,1),[0,1,2],(u,i)=>{
    if(!i){const [x,y,z]=p.roof(end-.03,u);return [x*.985,y-.013,z]}
    const [x,y,z]=p.windscreen(1,u,i<2?1:.92,-.025);return [x*.985,y,z]
  })
}

// Both rear side windows give way to black panels with gills.
export function gills(b,m,s,pane){
  inset(b,m.slats,(u,v)=>pane(u,v,-.0015),.068,.112,6,12)
  for(let i=0;i<5;i++){
    const u=.2+.145*i,lean=.06,lip=(k,v)=>{
      const y=mix(.2,.84-.035*i,v)
      return [s<0?u+k*.07+lean*v:1-(u+k*.07+lean*v),y]
    }
    b.grid(m.slats,[[0,.0],[.25,.007],[.8,.017],[1,.018],[1,.001]],seq(8),([k,d],v)=>{
      const [a,y]=lip(k,v),end=smooth(Math.min(v,1-v)/.09)
      return pane(a,y,-.001+d*end)
    })
    b.grid(m.grille,[1,1.35],seq(8,.07,.93),(k,v)=>{const [a,y]=lip(k,v);return pane(a,y,.0004)})
  }
}

// Hot air from the radiator leaves through louvres pressed into the bonnet.
export function bonnetVent(hood,m,p){
  const top=(x,z,h)=>[x,p.top(z,x)+h,z]
  for(const s of sides){
    for(let i=0;i<6;i++){
      const z0=-1.7+i*.052,inner=.05,outer=.315-.012*i
      const at=(u,z,h)=>top(s*mix(inner,outer,u),z,h)
      const swell=u=>(1-Math.abs(2*u-1)**9)
      hood.grid(m.deck,s<0?seq(12):seq(12,1,0),[[0,.0008],[.008,.003],[.02,.0078],[.031,.0118],[.0335,.0116],[.0338,.0095]],
        (u,[d,h])=>at(u,z0+d,.0008+h*swell(u)),uvTop)
      hood.grid(m.grille,seq(12),[[.0325,1],[.034,0],[.0485,0]],(u,[d,h])=>at(u,z0+d,.001+.0098*h*swell(u)))
    }
    bonnetPin(hood,m,top,.505*s,-1.7)
  }
}
