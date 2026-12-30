import {seq,pi,mix,smooth,outline,inset} from '../dacia1300/extSurface.js'
import {face,plate,numberScript,roundLamp,rail,lettering,louvres,repeater,indicator,noseDepth,beforeShaping} from './hardware.js'
import {sportMask,maskEdge} from './sheet.js'
import {placed} from './papucNose.js'
import {papuc} from './utilityBody.js'
import {maxiFront,maxiRear,maxiSills} from '../wild/maxi/skirts.js'
import {sportLamp} from './sportLamp.js'
import {bonnetVent} from '../wild/maxi/clamshell.js'
import {maxiWing} from '../wild/maxi/wing.js'
import {coastaFront,coastaTail} from '../wild/coasta/aero.js'

function crest(b,m,y,z,w){
  const pt=(u,t,d=0)=>[(.5-u)*w*Math.sqrt(.12+.88*Math.min(1,t*2)),y+w*1.17*(t-.5),z-d]
  b.grid(m.badge,13,16,pt)
  b.line(m.trim,outline(pt,.05,.083,.001,4,11),.0025,6,54,true)
}

const eyes={
  // The lamps stand at the back of black tubes moulded into the mask.
  sport:{r:.0715,y:.6335,outer:.603,inner:.433,mouth:.0795,set:.029},
  eleven:{outer:[.483,.655,.077,.0145],inner:[.218,.643,.0715,.0135]}
}
function fourEyes(b,m,p){
  for(const s of [-1,1]){
    if(p.sport){
      const e=eyes.sport
      for(const [x,main] of [[e.outer,true],[e.inner,false]]){
        const f=placed(b,p),z=lampSeat(p,x)
        roundLamp(f,m,x*s,e.y,z,e.r,main,0)
        f.cyl(m.arch,[x*s,e.y,z+.042],e.r+.008,.038,'z',26,.046)
      }
    }else{
      const [x,y,r,w]=eyes.eleven.outer,[x2,y2,r2,w2]=eyes.eleven.inner
      roundLamp(b,m,x*s,y,p.nose-.004,r,true,w)
      roundLamp(b,m,x2*s,y2,p.nose-.011,r2,false,w2)
      // Short painted collar between the hollow panel and the inner lamp.
      b.cyl(m.ivory,[x2*s,y2,p.nose+.011],r2+w2-.002,.03,'z',34)
    }
  }
}

// Moulded black panel either side of the grille. Every cell runs from the
// mouth of its tube out to the edge of the moulding. The moulding follows the
// swept nose while both lamps look straight ahead, so each tube is deep on
// the side of the grille and almost flush toward the wing.
const maskFace=p=>p.nose+.003
const lampSeat=(p,x)=>maskFace(p)+noseDepth(p,x,eyes.sport.y)+eyes.sport.set
function lampPanel(b,m,p,s){
  const e=eyes.sport,{foot,wide,high,low}=sportMask,z=maskFace(p),brow=x=>sportMask.brow(p,x)
  const mid=(e.outer+e.inner)/2,hole=e.mouth,x0=sportGrille.wide+.0012,top=brow(wide-high)
  const within=(x,y,from,to)=>{
    if(x<from||x>to||y<foot||y>(x>wide-high?top:brow(x)))return false
    if(x>wide-high&&y>top-high)return Math.hypot(x-wide+high,y-top+high)<=high
    return !(x>wide-low&&y<foot+low)||Math.hypot(x-wide+low,y-foot-low)<=low
  }
  const cell=(cx,from,to,round)=>{
    const reach=a=>{
      let k=hole,far=.4
      for(let i=0;i<34;i++){
        const r=(k+far)/2
        if(within(cx+Math.cos(a)*r,e.y+Math.sin(a)*r,from,to))k=r;else far=r
      }
      return k
    }
    const corners=[[from,foot],[from,brow(from)],...round?maskEdge(p):[[to,foot],[to,brow(to)]]]
      .map(([x,y])=>(Math.atan2(y-e.y,x-cx)+2*pi)%(2*pi))
    // An opponent's car keeps the corners and a coarser circle between them.
    const keep=b.compact?corners.filter((a,i)=>i<2||!round||i%5===3):corners
    const even=seq(b.compact?12:72,0,2*pi).filter((a,i,all)=>!b.compact||!i||i===all.length-1||keep.every(k=>Math.abs(k-a)>.12))
    const turn=[...new Set([...even,...keep])].sort((a,b)=>a-b)
    if(s<0)turn.reverse()
    const lip=hole+.0032
    const point=(a,t,d)=>{
      const k=mix(lip,reach(a),t)
      return [s*(cx+Math.cos(a)*k),e.y+Math.sin(a)*k,z+d]
    }
    b.grid(m.slats,turn,[0,.12,.3,.5,.7,.88,1].map(t=>[t,0]),(a,[t,d])=>point(a,t,d))
    b.grid(m.slats,turn,[0,.004,.016],(a,d)=>point(a,1,d))
    // The rim of the mouth rolls into the tube, which narrows to the glass.
    const seat=lampSeat(p,cx),f=placed(b,p)
    const tube=[[1,e.r+.0022,1],[.8,e.r+.0028,1],[.55,e.r+.0038,1],[.3,e.r+.0052,1],[.08,hole-.0016,1],[.02,hole-.0003,1],[0,hole+.0008,.4],[0,lip,0]]
    f.grid(m.slats,turn,tube,(a,[t,r,roll])=>{
      const x=cx+Math.cos(a)*r,y=e.y+Math.sin(a)*r,front=z+noseDepth(p,x,y)+.0022*roll
      return [s*x,y,mix(front,seat+.004,t)]
    })
  }
  cell(e.outer,mid,wide,true)
  cell(e.inner,x0,mid,false)
}

// One moulding with a raised frame and five rounded bars across a dark well.
// The first and last bar are the edges of the frame.
const sportGrille={wide:.3415,post:.027,bar:.0265}
function grille1410(b,m,p){
  const {wide,post,bar}=sportGrille,z=maskFace(p),foot=sportMask.foot-.0015,brow=x=>sportMask.brow(p,x)+.0005
  const row=(x,i)=>mix(foot+bar/2,brow(x)-bar/2,i/4)
  b.grid(m.grille,seq(26,wide,-wide),seq(3),(x,t)=>[x,mix(foot,brow(x),t),z+.035])
  for(const t of [0,1])b.grid(m.grille,seq(26,wide,-wide),1,(x,u)=>[x,t?brow(x):foot,z+.035*(t?1-u:u)])
  const round=[[-.5,.032],[-.5,.004],[-.47,-.0005],[-.38,-.0045],[-.2,-.0075],[.05,-.0088],[.27,-.0075],[.42,-.004],[.49,.001],[.5,.005],[.5,.032]]
  for(let i=0;i<5;i++)b.grid(m.slats,seq(38,wide-post+.003,-wide+post-.003),round,(x,[h,d])=>[x,row(x,i)+h*bar,z+d])
  // Uprights at both ends, a little proud of the bars and of the lamp panels.
  const upright=[[0,.012],[0,-.006],[.0012,-.0095],[.004,-.0115],[.013,-.0122],[.022,-.0112],[.0255,-.008],[.027,-.003],[.027,.032]]
  for(const s of [-1,1]){
    b.grid(m.slats,s>0?upright:upright.slice().reverse(),12,([x,d],t)=>{
      const a=wide-x,e=Math.max(0,1-Math.min(t,1-t)/.03)
      return [s*a,mix(foot,brow(a),t),z+d+.006*e*e]
    })
    for(const t of [0,1])b.grid(m.slats,s>0===!!t?upright.slice().reverse():upright,1,([x,d],u)=>
      [s*(wide-x),t?brow(wide-x):foot,z+mix(d+.006,.03,u)])
  }
  b.box(m.slats,[0,(foot+brow(0))/2,z+.017],[.0105,brow(0)-foot-.01,.03],.002)
  crest(b,m,.6565,z-.0135,.047)
  b.box(m.slats,[0,.656,z-.004],[.026,.034,.018],.003)
}

// Everything bolted on to the 1410 Maxi below the lamps and behind the seats.
function maxi(b,m,p,hood,fore,aft,boot,foil){
  for(const s of [-1,1])maxiSills(b,m,p,s)
  maxiFront(fore,m,p)
  maxiRear(aft,m,p)
  bonnetVent(hood,m,p)
  maxiWing(foil,m,p)
  lettering(boot,m,'DACIA 1410',-.448,.7195,p.tail+.008,.222,.026)
  lettering(boot,m,'MAXI',.506,.7195,p.tail+.008,.104,.025,1,true)
  plate(b,m,1,.591,p.tail+.016,0,.452)
}

function sport(b,m,p,hood,fore,aft,boot,foil){
  grille1410(b,m,p)
  fourEyes(b,m,p)
  const f=placed(b,p)
  for(const s of [-1,1]){
    lampPanel(b,m,p,s)
    // Two screws hold each lamp frame from the front.
    for(const [x,y] of [[.499,.692],[.367,.5535],[.537,.551],[.667,.689]]){
      const z=maskFace(p)+noseDepth(p,x,y)
      f.cyl(m.grille,[s*x,y,z-.0002],.0052,.002,'z',12)
      f.cyl(m.steel,[s*x,y,z-.0012],.0036,.0022,'z',10)
    }
    // Indicators sit in windows cut through the chrome blade.
    if(!p.wild){
      indicator(fore,m,s,.5935,.477,p.nose-.08,.157,.046)
      fore.box(m.rubber,[s*.396,.469,p.nose-.093],[.176,.059,.052],.014)
      louvres(b,m,s*.42,.383,p.nose-.004,2,.079,.012,.02)
    }
    // Drawn longer, since bowing the nose also shortens the side of the wing.
    const [a,c]=[-1.6205,-1.5555].map(z=>beforeShaping(p,[s*.796,.588,z])[2])
    repeater(b,m,p,s,(a+c)/2,.588,m.amber,c-a)
    // A long red marker behind each rear wheel.
    repeater(b,m,p,s,1.784,.583,m.tail,.118,.037)
    sportLamp(b,m,p,s)
  }
  if(p.wild)return maxi(b,m,p,hood,fore,aft,boot,foil)
  // Low rubber lip along the trailing edge. Its ends fold down over the
  // corners of the lid, beside the two name plates.
  const half=.612
  const lip=[[-.108,.0008],[-.07,.007],[-.03,.018],[.004,.029],[.021,.032],[.028,.028],[.029,.012],[.024,-.004],[.006,-.012]]
  const ridge=(x,[dz,h])=>[x,p.top(p.tail+Math.min(0,dz),x)+h,p.tail+dz]
  boot.grid(m.rubber,seq(41,-half,half),lip,ridge)
  for(const s of [-1,1]){
    boot.grid(m.rubber,3,lip,(t,q)=>{
      const [x,y,z]=ridge(s*half,q)
      return [x-s*.004*t,mix(y,p.top(p.tail,x)-.02,t),z]
    })
    boot.box(m.rubber,[s*(half-.015),.731,p.tail+.013],[.031,.062,.029],.01)
  }
  lettering(boot,m,'DACIA 1410',-.448,.7195,p.tail+.008,.222,.026)
  lettering(boot,m,'SPORT',.506,.7195,p.tail+.008,.104,.025,1,true)
  boot.cyl(m.chrome,[0,.722,p.tail+.013],.0145,.024,'z')
  boot.box(m.grille,[0,.722,p.tail+.025],[.002,.012,.002])
  plate(b,m,1,.591,p.tail+.016,-.094,.452)
  b.cyl(m.arch,[.238,.595,p.tail+.004],.069,.012,'z',30)
  b.cyl(m.grille,[.238,.595,p.tail+.009],.057,.009,'z',30)
  b.cyl(m.rubber,[.244,.591,p.tail+.014],.036,.008,'z',26)
  rail(fore,m,p,-1,.478,p.nose-.03)
  rail(aft,m,p,1,.452,p.tail+.05)
  aft.blob(m.chrome,[-.092,.51,p.tail+.083],[.042,.017,.021])
  plate(fore,m,-1,.379,p.nose-.074)
}

// Boat-shaped side marker, clear ahead and red behind.
function marker(b,m,p,s,z,y){
  const at=(u,v,d)=>[s*(p.sideWidth(z,y)+d),y+v,z+u]
  const hull=(u,r)=>.0165*(1-Math.max(0,Math.abs(u)-.008)/.052)*r
  for(const [mat,a,d] of [[m.clear,-.047,-.002],[m.reflex,.002,.047]])
    b.grid(mat,seq(5,a,d),[[-1,0],[-.9,.012],[-.5,.0185],[0,.0205],[.5,.0185],[.9,.012],[1,0]],
      (u,[v,h])=>at(u,hull(u,v),h*(1-.5*Math.max(0,Math.abs(u)-.03)/.017)+.002))
  b.line(m.rubber,[[-.052,.0022],[-.01,.0195],[.01,.0195],[.052,.0022],[.052,-.0022],[.01,-.0195],[-.01,-.0195],[-.052,-.0022]]
    .map(([u,v])=>at(u,v,.001)),.0022,6,26,true)
}

// Small chrome letters of the Pitești works, reading from front to back on
// the left side and from back to front on the right.
const letters=[[[-.05,.012],[-.05,-.006],[-.044,-.012],[-.034,-.012],[-.028,-.006],[-.028,.012]],
  [[-.018,-.012],[-.006,.012],[.006,-.012]],[[-.013,-.004],[.001,-.004]],
  [[.018,-.012],[.018,.012],[.034,.012],[.04,.006],[.034,0],[.018,0]]]
function monogram(b,m,p,s,z,y){
  for(const run of letters)for(let i=1;i<run.length;i++){
    const [a,c]=[run[i-1],run[i]].map(([u,v])=>{
      const q=z-s*u
      return [s*(p.sideWidth(q,y+v)+.003),y+v,q]
    })
    b.rod(m.chrome,a,c,.0026,6)
  }
}

// Amber outside, red inside, and a narrow reflector that stands proud. The
// black surround climbs to the edge of the lid.
function tailLamp(b,m,s,t){
  const low=.645,rows=[[.302,.735],[.36,.738],[.44,.741],[.52,.741],[.577,.735]]
  const roof=x=>{
    const i=Math.max(1,rows.findIndex(r=>r[0]>=x)),[a,p]=rows[i-1],[c,q]=rows[i]
    return mix(p,q,(x-a)/(c-a))
  }
  const base=x=>low+.026*smooth((x-.44)/.14)
  const lens=(x0,x1,lift,drop,crown=.006)=>(u,v)=>{
    const x=mix(x0,x1,u),a=base(x)+.004,c=.7165+.012*smooth((x-.3)/.14)-.004*smooth((x-.5)/.08)+drop
    return [s*x,mix(a,c,v),t+lift+crown*Math.sin(pi*v)]
  }
  const back=(u,v,d=0)=>{const x=mix(.297,.583,u);return [s*x,mix(base(x)-.004,roof(x)+.005,v),t+.008+d]}
  inset(b,m.rubber,back,.03,.1,6,14)
  b.line(m.rubber,outline(back,.03,.1,0,6,12),.0062,7,70,true)
  for(const [x0,x1,lift,drop,mat] of [[.308,.355,.034,.001,m.reflex],[.363,.4,.026,0,m.tail],
    [.4015,.4385,.026,0,m.brake],[.44,.576,.0255,0,m.indicator]]){
    const face=lens(x0,x1,lift,drop)
    b.grid(mat,6,8,face)
    // Moulded sides down to the black carrier.
    const rim=[...seq(6).map(u=>[u,0]),...seq(8).slice(1).map(v=>[1,v]),...seq(6,1,0).slice(1).map(u=>[u,1]),...seq(8,1,0).slice(1).map(v=>[0,v])]
    b.grid(mat,rim,[0,.6,1],([u,v],d)=>{const [x,y,z]=face(u,v);return [x,y,mix(z,t+.007,d)]})
  }
  for(const [x,y] of [[.331,.69],[.42,.689],[.508,.69]])b.cyl(m.steel,[s*x,y,t+(x<.36?.04:.0325)],.0032,.003,'z',8)
}

function rearSaloon(b,m,p,hood,fore,aft,boot){
  // The early rear-engined body has a deep pressed V across the nose. Its
  // lid overhangs a hollow painted panel between the lamps, with no grille.
  fourEyes(b,m,p)
  const n=p.nose,t=p.tail,wide=.592
  // It widens on its way down to meet the shut line at the corners, and
  // fades out behind them along the wings.
  const brow=(x,d,h)=>{
    const e=Math.abs(x/wide)
    return [x*(1-1.25*Math.min(0,h)*e**4),p.top(n,x)+h*(1-.45*e**8),n-d*(1-.35*e**6)]
  }
  const around=(q,[d,h])=>{
    if(Math.abs(q)<=1)return brow(q*wide,d,h)
    const t=Math.abs(q)-1,z=n+.003+.1*t,y=mix(p.fold(z)+.0015,p.belt(z)+.001,Math.min(1,Math.max(0,1+h/.031)))
    return [Math.sign(q)*(p.sideWidth(z,y)+(d+.0125)*.62*(1-smooth(t))-.002*t),y,z]
  }
  const fold=[[-.012,.001],[.012,.002],[.026,-.003],[.034,-.013],[.031,-.026],[.013,-.031],[-.006,-.031]]
  hood.grid(m.ivory,[...seq(7,2,1.02),...seq(48,1,-1),...seq(7,-1.02,-2)],fold,around)
  b.line(m.seals,seq(44,-wide,wide).map(x=>brow(x,.004,-.036)),.0045,6,55)
  crest(b,m,.676,n-.006,.046)
  for(const s of [-1,1]){
    const x=s*.524,y=.488
    b.cyl(m.chrome,[x,y,n-.008],.0385,.026,'z',28)
    b.cyl(m.rubber,[x,y,n-.0215],.035,.003,'z',28)
    b.grid(m.position,seq(30,0,2*pi),[0,.3,.55,.75,.9,1],(a,t)=>[x+Math.cos(a)*.0325*t,y+Math.sin(a)*.0325*t,
      n-.022-.017*Math.sqrt(1-t*t*.99)],(a,t)=>[.5-.5*Math.cos(a)*t,.5+.5*Math.sin(a)*t])
    marker(b,m,p,s,-1.156,.7265)
    monogram(b,m,p,s,-.962,.7215)
    // The rear cluster narrows toward the outer wing.
    tailLamp(b,m,s,t)
    // The reversing lamp of the period hangs below the bumper.
    if(s>0&&!p.wild){
      aft.box(m.steel,[.522,.351,t+.028],[.024,.07,.012],.003)
      aft.box(m.trim,[.522,.319,t+.039],[.103,.055,.041],.012)
      aft.box(m.reverse,[.522,.319,t+.059],[.089,.041,.012],.006)
    }
    if(!m.classic&&!p.wild){
      fore.rod(m.trim,[s*.485,.349,n-.102],[s*.57,.34,n-.125],.014)
      fore.blob(m.steel,[s*.57,.34,n-.116],[.073,.073,.043])
      roundLamp(fore,m,s*.57,.34,n-.139,.06,false,.009)
    }
  }
  // 56 cooling slots are on the moving cover, following its curvature. The
  // row bows back at the ends and sits in a slightly raised field.
  const pitch=p.louvres[2],half=p.boot[0]
  for(let i=0;i<56;i++){
    const x=(i-27.5)*pitch
    const slot=(u,v)=>{const a=x+.0105*(u-.5),z=p.slotRow(x,v)
      return [a,p.top(z,a)+.0018,z]}
    inset(boot,m.grille,slot,.42,.043,2,2)
    boot.rod(m.arch,slot(0,0),slot(0,1),.0017,5)
  }
  const frame=(x,z,d=.0012)=>[x,p.top(z,x)+d,z]
  boot.line(m.deck,[...seq(5,t-.024,p.slotRow(.472,-.3)).map(z=>frame(-.482,z)),
    ...seq(30,-.472,.472).map(x=>frame(x,p.slotRow(x,-.34))),
    ...seq(5,p.slotRow(.472,-.3),t-.024).map(z=>frame(.482,z))],.0042,6,60)
  const center=t-.062
  const mark=face(0,0,0,.216,.027)
  const badge=(u,v,d)=>{const [x,h]=mark(u,v),z=center-h
    return [x,p.top(z,x)+d,z]}
  boot.line(m.trim,outline(badge,.022,.087,.003),.0026,6,46,true)
  const name=numberScript('D A C I A')
  inset(boot,name,(u,v)=>badge(u,v,.0038),.025,.083,3)
  // Rolled trailing edge of the engine cover above its shut line.
  const seam=.763,edge=p.sideWidth(t,seam)-.012
  boot.line(m.deck,seq(36,-half+.004,half-.004).map(x=>[x,seam+.006,t+.0035]),.0055,7,44)
  b.line(m.seals,seq(30,-edge,edge).map(x=>[x,seam-.001,t+.002]),.0034,6,36)
  b.cyl(m.chrome,[0,.737,t+.01],.013,.024,'z')
  b.box(m.chrome,[0,.737,t+.026],[.046,.012,.01],.004)
  b.box(m.grille,[0,.737,t+.0315],[.002,.008,.002])
  // Separate plated numerals, without a backing plate.
  const digit=(x,strokes)=>{for(const [a,c] of strokes)b.rod(m.chrome,[x+a[0],.596+a[1],t+.009],[x+c[0],.596+c[1],t+.009],.0035,6)}
  const one=[[[0,-.017],[0,.017]],[[-.009,.009],[0,.017]]]
  digit(.405,one);digit(.432,one)
  for(const x of [.47,.515])b.line(m.chrome,seq(16).slice(0,16).map(a=>[x+.0195*Math.cos(a*2*pi),.596+.0165*Math.sin(a*2*pi),t+.009]),.0034,6,24,true)
  b.rod(m.chrome,[.392,.596,t+.008],[.533,.596,t+.008],.0016,5)
  const recess=(u,v,d=0)=>[(.46-.06*v)*(u-.5),.478+.234*v,t+.001+d]
  b.line(m.arch,outline(recess,.07,.11,0,5,10),.0045,6,80,true)
  plate(b,m,1,.58,t+.022,0,.42)
  if(p.wild){
    coastaFront(b,fore,hood,m,p)
    coastaTail(b,aft,m,p)
    return
  }
  rail(fore,m,p,-1,.386,n-.046)
  rail(aft,m,p,1,.417,t+.046)
  plate(fore,m,-1,.335,n-.093,0,.457)
}

export function fittingsFor(b,m,p,hood,fore,aft,boot,e,foil){
  if(p.pickup)papuc(b,m,p,hood,fore,aft,boot,e,foil)
  else if(p.eleven)rearSaloon(b,m,p,hood,fore,aft,boot)
  else sport(b,m,p,hood,fore,aft,boot,foil)
}
