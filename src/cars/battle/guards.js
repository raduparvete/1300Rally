import {mix,seq,pi,smooth} from '../dacia1300/extSurface.js'
import {panelWarp} from '../dacia1300/panelWarp.js'
import {loganGuard} from '../logan/armour.js'
import {placed} from '../coachworks/papucNose.js'

const sides=[-1,1]

// A folded woven recovery eye, bolted to a clevis under the blade. Keep
// both faces of the loop, including its half twist, when the bumper drops.
function tow(b,m,x,y,z,end){
  const pt=(u,[dy,dz,angle,dx=0])=>[x+dx+u*.026*Math.cos(angle),
    y+dy+u*.005*Math.sin(angle),z+end*(dz+.025*u*Math.sin(angle))]
  const strap=[[0,-.049,0],[-.002,.015,0],[-.018,.041,.32],[-.064,.052,.57,.003],
    [-.105,.055,.82,.014],[-.135,.045,1.14,.021],[-.138,.018,1.34,.022],
    [-.106,-.001,1.16,.014],[-.054,-.004,.34,.005],[-.008,-.024,0]]
  b.grid(m.red,seq(3,-1,1),strap,pt)
  for(const s of sides)b.line(m.red,strap.map(q=>pt(s,q)),.0027,5,21)
  b.box(m.steel,[x,y+.009,z-.045*end],[.085,.029,.139],.004)
  b.box(m.slats,[x,y-.008,z],[.071,.019,.053],.003)
  for(const dx of [-.024,.024])b.cyl(m.trim,[x+dx,y-.009,z+.029*end],.005,.009,'z',6)
  b.rod(m.rubber,[x-.02,y-.031,z+.047*end],[x+.024,y-.027,z+.034*end],.004,6)
}

function lip(b,m,sport){
  const edge=sport?-1.954:-2.065
  const w=sport?.769:.758
  const top=sport?.446:.361
  const floor=sport?.207:.229
  // The press reaches behind the indicators. The middle of the Sport's
  // blade drops below the number plate before the first cooling hole.
  const xyz=(u,t,d=0)=>{
    const x=w*u
    const centre=sport?.128*(1-smooth((Math.abs(u)-.325)/.078)):0
    return [x*(1-.008*t),mix(floor+.024*u**8,top-centre,t),
      edge+.153*u**12+.019*t-.019*(1-t)**3-d]
  }
  const main=seq(50,-1,1)
  b.grid(m.ivory,main,9,(u,t)=>xyz(u,t))
  b.grid(m.slats,main,[[.146,.006],[.058,.01],[.039,.035],[.013,.044],[-.02,.043],[-.034,-.077]],
    (u,[t,d])=>xyz(u,t,d*(1-.71*u**8)))
  b.grid(m.stripe,main,1,(u,t)=>xyz(u,.136+t*.074,.007))
  for(const s of sides){
    const side=(u,t,offset=0)=>{
      const [x,y,z]=xyz(s,t)
      return [x+s*(offset+.004*Math.sin(pi*u)-.015*u**5),mix(y,top-.009-(1-t)*.047,u**2),
        mix(z,sport?-1.579:-1.683,u)]
    }
    b.grid(m.ivory,10,6,(u,t)=>side(u,t))
    b.grid(m.slats,10,1,(u,t)=>side(u,-.033+.18*t,.003))
    b.grid(m.stripe,10,1,(u,t)=>side(u,.136+t*.074,.003))
    for(const a of [.22,.78])b.cyl(m.trim,side(a,.847,.002),.007,.008,'x',8)
    // Radiator intake and the outboard pair of scoops for the front brakes.
    b.grid(m.grille,9,3,(u,v)=>xyz(s*(.012+u*.298),.282+.571*v,.005))
    for(const a of [.067,.13,.194,.257])b.rod(m.steel,xyz(s*a,.29,.008),xyz(s*a,.844,.008),.003,5)
    b.grid(m.slats,9,5,(u,v)=>xyz(s*(.488+.288*u+.048*v),.347+.417*v,.005))
    b.grid(m.grille,8,2,(u,v)=>xyz(s*(.511+.247*u+.048*v),.405+.298*v,.007))
    b.grid(m.trim,9,1,(u,v)=>xyz(s*(.491+.286*u),.326+.029*v,.005))
    for(const a of [.384,.845,.914])b.cyl(m.trim,xyz(s*a,.828,.006),.008,.009,'z',8)
  }
  tow(b,m,-.316,floor+.105,edge-.025,-1)
}

// The alloy leading face folds under the running gear and back into
// the two chassis rails. No second chrome bumper in front of the lamps.
function shoe(b,m,z,y,w){
  const profile=[[0,0],[.007,-.009],[.002,-.053],[-.027,-.084],[-.131,-.139],[-.307,-.16],[-.488,-.161]]
  const section=(u,[d,h])=>[u*w*(1+.138*d),y+h+.014*u**6,z-d]
  b.grid(m.trim,seq(14,-1,1),profile,section)
  for(const s of sides){
    b.grid(m.steel,1,profile,(u,q)=>{
      const [x,y,z]=section(s,q)
      return [x-.016*s*u,y+.022*u,z+.025*u]
    })
    for(const t of [.29,.865]){
      b.cyl(m.steel,[w*s*t,y-.025,z-.006],.012,.013,'z',8)
      b.cyl(m.trim,[w*s*t,y-.023,z-.012],.006,.009,'z',6)
    }
    b.rod(m.steel,[s*w*.86,y-.119,z+.143],[s*w*.88,y+.016,z+.088],.019)
  }
  for(const t of [-2,-1,0,1,2])b.box(m.grille,[t*.046,y-.024,z-.006],[.031,.014,.008],.003)
}

// Both lower lamps of the 1100 get a wire stone guard. Follow the
// existing lens crown, leaving all four headlamps above unobstructed.
function stoneGuards(b,m){
  for(const s of sides){
    const x=s*.57,y=.34,z=-1.944
    const point=(a,t,d)=>[x+.066*t*Math.cos(a),y+.066*t*Math.sin(a),z-.009*(1-t*t)-d]
    b.line(m.slats,seq(29,0,2*pi).slice(1).map(a=>point(a,1,0)),.0052,6,36,true)
    for(const a of [-pi/4,pi/4]){
      b.line(m.slats,seq(9,-1,1).map(t=>point(a,t,.001)),.0057,5,12)
      for(const i of [-1,1])b.cyl(m.trim,point(a,i,.006),.006,.004,'z',6)
    }
  }
}

// A single moulded pod on the R100. Build the front face outwards
// from its four circular apertures. The stock chrome rings, fluted glass
// and lighting stay at their real positions on the same bumper.
function lampPod(b,m){
  const top=x=>.591-.037*(1-smooth(Math.abs(x)/.066))-.023*smooth((Math.abs(x)-.35)/.05)
  const low=x=>.382+.023*smooth((Math.abs(x)-.35)/.05)
  const nose=x=>-2.139+.012*(x/.4)**6
  for(const s of sides){
    for(const outer of [true,false]){
      const x=outer?.294:.101,y=outer?.483:.484,r=outer?.084:.086
      const left=outer?.198:0,right=outer?.4:.198
      for(let k=0;k<4;k++){
        const face=(u,[t,d])=>{
          const a=(k+u-.5)*pi/2,cs=Math.cos(a),sn=Math.sin(a)
          const ex=mix(left,right,k===0?1:k===1?1-u:k===2?0:u)
          const ey=mix(low(ex),top(ex),k===0?u:k===1?1:k===2?1-u:0)
          const px=mix(x+(r+.006)*cs,ex,t)
          return [px*s,mix(y+(r+.006)*sn,ey,t),nose(px)+d]
        }
        b.grid(m.slats,9,[[0,.013],[0,.001]],face)
        b.grid(m.ivory,9,[[0,.001],[.167,-.002],[1,0]],face)
      }
    }
    const section=[0,.025,.048,.077,.198,.32,.35,.37,.391,.4]
    const path=[[0,0],[.041,.004],[.177,.006],[.35,.007],[.95,-.013]]
    for(const upper of [true,false]){
      const wall=(x,[d,h])=>[x*s,(upper?top(x):low(x))+(upper?h:-h),
        mix(nose(x),-2.017+Math.abs(x)*.04,d)]
      b.grid(m.ivory,section,path,wall)
      if(upper)b.grid(m.stripe,section,[[.048,.005],[.177,.007],[.23,.0075]],wall)
      b.grid(m.slats,section,[[.95,-.013],[1,-.019],[1,-.096]],wall)
    }
    b.grid(m.ivory,path,5,([t,h],u)=>[s*(.4+.006*t*4*u*(1-u)),mix(low(.4)-h,top(.4)+h,u),
      mix(nose(.4),-2.001,t)])
    for(const x of [.198,.362]){
      const y=x===.198?.572:.562
      b.cyl(m.steel,[s*x,y,nose(x)-.002],.008,.005,'z',8)
      b.cyl(m.chrome,[s*x,y,nose(x)-.005],.005,.004,'z',6)
    }
  }
}

function forest(b,m){
  // Removable hoops on the estate, open at both headlight centres.
  for(const s of sides){
    const path=[[.397,.43,-2.083],[.419,.717,-2.058],[.456,.754,-2.052],
      [.655,.75,-2.028],[.71,.709,-2.021],[.724,.465,-2.033],[.701,.413,-2.04]]
      .map(([x,y,z])=>[s*x,y,z])
    b.line(m.slats,path,.016,8,34)
    b.rod(m.steel,[s*.417,.542,-2.065],[s*.715,.535,-2.027],.009,6)
    b.rod(m.steel,[s*.493,.746,-2.05],[s*.505,.73,-1.99],.012,6)
    b.box(m.slats,[s*.7,.427,-2.038],[.041,.051,.056],.004)
    b.rod(m.stripe,[s*.723,.456,-2.034],[s*.724,.493,-2.034],.017,8)
  }
}

// Steel-backed polyurethane blocks on the exposed corners of the blade.
// The top and lower return grow longer on the outboard end so they hug
// the factory corner, instead of sticking out in the wheel wake.
function cheeks(b,m,w,y,z,end,deep=.038){
  for(const s of sides){
    const point=(u,h,d)=>[s*(w-.24+u*.225),y+h+u*u*.004,
      z+end*(d-.009*u-.052*u**6)]
    const lip=[[deep,-.043],[deep,.003],[deep-.006,.015],[deep-.016,.021],
      [-deep+.016,.021],[-deep+.006,.015],[-deep,.003],[-deep,-.047],[deep,-.043]]
    b.grid(m.slats,12,lip,(u,[h,d])=>point(u,h,d))
    for(const u of [0,1])b.grid(m.slats,1,lip,(t,[h,d])=>point(u,h*t,d*t))
    b.grid(m.stripe,3,1,(u,t)=>point(.213+.109*u,.02*(2*t-1),.022))
    for(const u of [.081,.739])b.cyl(m.trim,point(u,0,.022),.008,.006,'z',6)
  }
}

function utility(b,m,p,front){
  const raid=p.raid
  if(front){
    // Leave the Papuc's lamp bar, hooks, fog lenses and plate visible.
    // The Raid already carries its own guard and two recovery shackles.
    if(!raid){
      shoe(b,m,-2.232,.373,.404)
      tow(b,m,-.481,.392,-2.224,-1)
    }
    // Round the lower edge of the deep moulding, then back to the rails.
    const f=placed(b,p)
    for(const s of sides){
      const run=[[.352,.338,-2.17],[.4,.302,-2.168],[.49,.289,-2.135],[.6,.287,-2.092],[.689,.29,-2.047],
        [.741,.297,-1.985],[.752,.309,-1.9],[.735,.331,-1.83],[.66,.372,-1.8],[.52,.398,-1.79]]
      f.line(m.slats,run.map(([x,y,z])=>[s*x,y,z]),.025,8,36)
      f.rod(m.steel,[s*.6,.29,-2.09],[s*.56,.42,-1.98],.017)
      f.rod(m.steel,[s*.747,.302,-1.95],[s*.69,.42,-1.93],.015)
    }
  }else{
    cheeks(b,m,.771,.372,2.45,1,.059)
    b.grid(m.steel,seq(24,-1,1),[[.389,2.446],[.367,2.463],[.329,2.455],[.322,2.379]],
      (u,[y,z])=>[u*.611,y+.013*u**8,z-.014*u**4])
    for(const x of [-.373,-.246,-.122,0,.122,.246,.373])
      b.box(m.rubber,[x,.354,2.46-.005*x*x],[.084,.019,.007],.003,[.22,0,0])
    if(!raid)tow(b,m,.462,.341,2.45,1)
  }
}

export function guard(b,m,p,end){
  const front=end<0
  if(p?.logan)return loganGuard(b,m,end,tow)
  if(p?.pickup)utility(b,m,p,front)
  else if(front){
    if(p?.sport||m.gordini)lip(b,m,p?.sport)
    else if(p?.eleven){
      stoneGuards(b,m)
      cheeks(b,m,.714,.388,-1.888,-1)
      tow(b,m,-.304,.382,-1.876,-1)
    }else{
      if(m.estate)forest(b,m)
      else cheeks(b,m,.783,.397,-2.052,-1)
      if(m.works)lampPod(b,m)
      for(const s of sides){
        // Brace the lamp rail to the chassis clear of the lower plate.
        b.rod(m.slats,[s*.302,.346,-2.079],[s*.429,.285,-1.963],.018)
        b.rod(m.trim,[s*.101,.384,-2.082],[s*.294,.384,-2.082],.008)
        b.box(m.slats,[s*.115,.401,-2.072],[.065,.024,.065],.006)
      }
      shoe(b,m,-2.005,.293,.372)
      tow(b,m,-.466,.365,-2.061,-1)
    }
  }else{
    const sport=p?.sport,small=p?.eleven
    const x=small?.716:sport?.766:.778,y=small?.428:sport?.452:.439
    const z=small?2.055:sport?2.128:2.281
    cheeks(b,m,x,y,z,1)
    const h=y-(sport?.062:small?.056:.044)
    const brace=(u,dh,d)=>[u*(x-.151),h+dh,z+d-.052*u**6]
    b.grid(m.slats,seq(26,-1,1),[[.022,-.107],[.021,-.035],[.013,-.012],[-.015,-.011],[-.027,-.036],[-.032,-.112]],
      (u,[a,d])=>brace(u,a,d))
    for(const s of sides){
      const mount=brace(s*.75,-.005,-.065)
      b.rod(m.steel,mount,[s*.425,y+.007,z-.144],.019)
      b.box(m.steel,mount,[.083,.062,.073],.005)
      for(const u of [.26,.82])b.cyl(m.trim,brace(s*u,-.004,-.009),.007,.009,'z',6)
    }
    tow(b,m,small?.324:sport?.395:.488,h-.02,z-.008,1)
  }
  const fit=panelWarp(p,m.estate)
  b.form(geometry=>fit({geometry}))
}
