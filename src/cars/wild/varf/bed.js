import {mix,seq,tau} from '../../dacia1300/extSurface.js'
import {bedRadiator} from '../stance.js'

const sides=[-1,1]
const {y:Y,z:Z,half,height,lean}=bedRadiator
const co=Math.cos(lean),si=Math.sin(lean)
// Across the core, up its face, and out of its front face.
const tilted=(x,h,d)=>[x,Y+h*co+d*si,Z+h*si-d*co]

function radiator(b,m){
  b.box(m.steel,tilted(0,0,0),[2*half,height,.05],.004,[lean,0,0])
  const fins=seq(24,-height/2+.012,height/2-.012)
  for(const h of fins)b.box(m.grille,tilted(0,h,.027),[2*half-.03,.0045,.008],0,[lean,0,0])
  for(const x of seq(30,-half+.02,half-.02))b.box(m.trim,tilted(x,0,.0255),[.0028,height-.02,.004],0,[lean,0,0])
  for(const s of sides){
    b.box(m.trim,tilted(s*(half+.026),0,0),[.054,height+.02,.066],.014,[lean,0,0])
    // Frame of square tube down to the floor of the bed.
    b.rod(m.steel,tilted(s*(half+.03),height/2,-.03),[s*(half+.03),.7,Z+.24],.0125,8)
    b.rod(m.steel,tilted(s*(half+.03),-height/2,0),[s*(half+.03),.7,Z-.1],.0125,8)
    b.box(m.steel,[s*(half+.03),.703,Z+.07],[.05,.012,.42],.003)
  }
  // Cowl with two fans that pull the air through and blow it to the rear.
  b.box(m.slats,tilted(0,0,-.042),[2*half-.01,height-.01,.036],.01,[lean,0,0])
  for(const s of sides){
    const at=(a,r,d)=>tilted(s*.198+r*Math.cos(a),r*Math.sin(a),-d)
    const ring=(r,d,w)=>b.line(m.slats,seq(28,0,tau).slice(0,-1).map(a=>at(a,r,d)),w,7,56,true)
    b.grid(m.grille,seq(24,0,tau),[0,.172],(a,r)=>at(a,r,.0612))
    b.grid(m.slats,seq(28,tau,0),[[.174,.055],[.179,.092],[.186,.092],[.188,.055]],(a,[r,d])=>at(a,r,d))
    // Blades standing still, behind a wire guard.
    for(let i=0;i<9;i++){
      const a=i*tau/9
      b.grid(m.slats,[-.5,0,.5],[.05,.1,.165],(k,r)=>at(a+k*.42+.55*(r-.05),r,.074+k*.018))
    }
    for(const r of [.062,.1,.138])ring(r,.095,.0021)
    for(let i=0;i<4;i++)b.rod(m.slats,at(i*tau/4+.4,.045,.095),at(i*tau/4+.4,.181,.095),.0032,6)
    b.cyl(m.slats,at(0,0,.086),.047,.024,[-Math.PI/2+lean,0,0],22)
  }
  // Filler neck on the tank and the two hoses forward under the cab.
  const [x,y,z]=tilted(half+.026,height/2+.018,0)
  b.cyl(m.trim,[x,y+.012,z],.022,.034,'y',18);b.cyl(m.steel,[x,y+.034,z],.027,.012,'y',12)
  for(const [s,h] of [[1,.12],[-1,-.17]]){
    const a=tilted(s*(half+.026),h,-.035)
    b.line(m.rubber,[a,[a[0],a[1]-.03,a[2]+.07],[a[0]+s*.03,.79,Z+.02],[a[0]+s*.03,.74,Z-.16],[a[0]+s*.02,.725,.56],[a[0]+s*.01,.7,.5]],.021,10,30)
    b.cyl(m.trim,[a[0]+s*.031,.755,Z-.1],.0245,.012,[.5,0,0],14)
  }
}

// Aluminium cell between the wheel tubs, held down by two straps.
function fuelCell(b,m){
  const z=1.3,y=.79,w=.56,h=.185,d=.35
  b.box(m.trim,[0,y,z],[w,h,d],.012)
  for(const s of sides){
    b.box(m.steel,[s*(w/2+.012),.705,z],[.03,.018,d+.05],.003)
    const x=s*.17,top=y+h/2+.003
    b.box(m.red,[x,top,z],[.046,.004,d+.008],.001)
    for(const e of sides){
      b.box(m.red,[x,y-.004,z+e*(d/2+.003)],[.046,h+.004,.004],.001)
      b.box(m.steel,[x,.712,z+e*(d/2+.012)],[.055,.03,.018],.003)
    }
    b.box(m.steel,[x,top+.006,z+.07],[.056,.01,.04],.002)
  }
  b.cyl(m.steel,[0,y+h/2+.004,z-.05],.072,.008,'y',30)
  for(let i=0;i<10;i++)b.cyl(m.trim,[.062*Math.cos(i*tau/10),y+h/2+.01,z-.05+.062*Math.sin(i*tau/10)],.0045,.005,'y',6)
  b.cyl(m.red,[0,y+h/2+.018,z-.05],.04,.024,'y',24)
  b.box(m.red,[0,y+h/2+.033,z-.05],[.062,.008,.012],.002)
  b.line(m.rubber,[[.09,y+h/2+.008,z-.12],[.1,y+h/2+.03,z-.15],[.2,y+h/2,z-.21],[.3,.75,z-.24],[.31,.712,z-.4],[.31,.7,.52]],.0095,8,30)
}

function battery(b,m){
  b.box(m.steel,[-.27,.707,1.66],[.27,.014,.2],.003)
  b.box(m.slats,[-.27,.785,1.66],[.235,.15,.165],.01)
  b.box(m.trim,[-.27,.865,1.66],[.03,.01,.2],.002)
  for(const s of sides){
    b.cyl(s<0?m.red:m.rubber,[-.27+s*.078,.87,1.625],.016,.024,'y',14)
    b.rod(m.steel,[-.27,.71,1.66+s*.098],[-.27,.868,1.66+s*.098],.004,8)
  }
  b.line(m.red,[[-.348,.88,1.625],[-.4,.86,1.6],[-.42,.74,1.52],[-.42,.712,1.2],[-.42,.708,.54]],.007,7,24)
  // Bottle of the fire system, strapped down across the bed.
  b.cyl(m.red,[.24,.76,1.68],.052,.27,'x',26)
  for(const s of sides){
    b.blob(m.red,[.24+s*.135,.76,1.68],[.028,.052,.052],null,18)
    b.cyl(m.trim,[.24+s*.075,.76,1.68],.0535,.014,'x',26)
    b.box(m.steel,[.24+s*.075,.716,1.68],[.018,.03,.09],.003)
  }
  b.cyl(m.trim,[.24-.17,.76,1.68],.013,.045,'x',12)
}

// Hoop behind the cab and two stays to the ends of the bed rails.
function hoop(b,m,tube){
  const corner=s=>[[.632,.71,.6],[.63,1.03,.585],[.606,1.4,.552],[.59,1.468,.545],[.55,1.502,.54],[.48,1.512,.538]].map(([x,y,z])=>[x*s,y,z])
  b.line(tube,[...corner(-1),[0,1.514,.538],...corner(1).reverse()],.021,12,60)
  b.rod(tube,[-.628,1.05,.584],[.628,1.05,.584],.0175,10)
  b.rod(tube,[-.6,1.44,.55],[.628,.74,.598],.0175,10)
  for(const s of sides){
    const foot=[s*.7,1.04,1.63],top=[s*.598,1.44,.549]
    b.rod(tube,top,foot,.0195,12)
    b.box(tube,[s*.702,1.032,1.645],[.072,.022,.15],.005)
    for(const z of [1.6,1.69])b.cyl(m.trim,[s*.702,1.046,z],.008,.008,'y',6)
    b.box(tube,[s*.63,.704,.602],[.1,.014,.1],.003)
  }
}

export function varfBed(b,m,p,tube){
  hoop(b,m,tube)
  radiator(b,m)
  fuelCell(b,m)
  battery(b,m)
  // Sheet that closes the gap between the tubs and the tailgate's hinge line.
  b.box(m.trim,[0,.698,mix(1.8,2.3,.5)],[.98,.006,.5],.002)
}

// The tubes ahead of the main hoop, which every pickup has behind its seats.
export function varfCage(b,m,p,tube){
  const pane=(s,t)=>{const [x,y,z]=p.windscreen(-1,.9,t,-.055);return [s*Math.abs(x),y,z]}
  for(const s of sides){
    const roof=z=>{const [x,y]=p.roof(z,.86);return [s*Math.abs(x),y-.041,z]}
    b.line(tube,[[s*.634,.447,-.735],[s*.638,.78,-.765],...[.03,.35,.7,.94].map(t=>pane(s,t)),roof(-.12),roof(.1),roof(.3)],.019,10,52)
    b.rod(tube,[s*.636,.46,-.73],[s*.634,.95,.3],.019,12)
    b.rod(tube,[s*.637,.88,-.762],[s*.632,.47,.3],.019,12)
    b.rod(m.rubber,[s*.6345,.73,-.17],[s*.634,.925,.25],.0265,12)
    b.box(tube,[s*.635,.672,-.24],[.012,.09,.1],.003)
    b.box(tube,[s*.634,.443,-.735],[.075,.006,.09],.002)
  }
  const [l,r]=[-1,1].map(s=>pane(s,.95))
  b.line(tube,[l,[0,l[1]+.018,l[2]+.012],r],.0185,10,20)
  b.rod(tube,[-.637,.79,-.765],[.637,.79,-.765],.0185,12)
  // Bar for the shoulder belts across the hoop.
  b.rod(tube,[-.63,.955,.345],[.63,.955,.345],.019,12)
}
