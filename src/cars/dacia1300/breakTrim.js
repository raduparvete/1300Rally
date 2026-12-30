import {inset,outline,pi,plateFrame,seq,tau} from './extSurface.js'
import {breakTail as tail,clusters} from './breakProfile.js'

// The filler on the original Break is on the left quarter. The ring
// follows the tumblehome of the steel skin rather than a vertical plane.
function filler(body,m,frame){
  const at=(a,r,d)=>{
    const y=.764+r*Math.cos(a),z=1.858+r*Math.sin(a)
    return [-frame.sideWidth(z,y)-d,y,z]
  }
  const rings=[
    [m.seals,[[.061,.001],[.058,.003],[.0565,.002]]],
    [m.chrome,[[.056,.002],[.053,.004],[.051,.003]]],
    [m.grille,[[.051,.003],[.046,.0035],[.022,.003]]],
    [m.steel,[[.044,.003],[.043,.009],[.041,.014]]],
    [m.chrome,[[.041,.014],[.039,.016],[.036,.016],[.033,.013],[.025,.016],[.004,.017],[0,.017]]]
  ]
  for(const [mat,shape] of rings)body.grid(mat,seq(28,0,tau),shape,(a,[r,d])=>at(a,r,d))
  body.rod(m.rubber,at(0,.009,.0173),at(pi,.009,.0173),.0025)
  for(const a of seq(18,0,tau).slice(1))body.rod(m.trim,at(a,.043,.007),at(a,.041,.013),.0014,5)
}

const lens=(x,y,z,w,h)=>(u,v,d=0)=>[x+w*(u-.5),y+h*(v-.5),z+d]
// One tall lens per side in a rubber surround. The outer top corner is cut
// away along the curve of the quarter panel. Amber above, red below, with the
// square reflector set into the upper half of the red.
const outside=[[.532,.7],[.5355,.713],[.541,.7205],[.552,.7235],[.6,.7228],[.64,.7178],
  [.668,.7122],[.695,.7025],[.719,.69],[.737,.6735],[.746,.663],[.7505,.6535],[.752,.644]]
const inside=[[.532,.6],[.534,.592],[.539,.5865],[.546,.585],[.73,.5825],[.742,.5835],[.749,.588],[.752,.597]]
const across=(edge,y)=>{
  let i=1
  while(i<edge.length-1&&edge[i][0]<y)i++
  const [a,x]=edge[i-1],[c,w]=edge[i]
  return x+(w-x)*Math.max(0,Math.min(1,(y-a)/(c-a)))
}
function lights(b,m,s){
  // The lens starts beside the tailgate gap and follows the turn of the corner.
  const place=(x,y,d)=>{
    const across=.612+(x-.5825)*.894
    return [s*across,y,tail+d-.017*Math.max(0,(across-.66)/.078)**2]
  }
  const contour=[...outside,...inside.toReversed()].map(([y,x])=>[x,y])
  contour.push(contour[0])
  const skin=(mat,low,high,gap,depth,rows=8)=>b.grid(mat,[0,.03,.1,.3,.5,.7,.9,.97,1],[0,.05,...seq(rows,.12,.88),.95,1],(u,v)=>{
    const y=low+(high-low)*v,left=across(inside,y)+gap,right=across(outside,y)-gap
    const h=s>0?u:1-u,edge=Math.max(Math.abs(2*h-1),Math.abs(2*v-1))
    return place(left+(right-left)*h,y,depth-.0045*Math.max(0,(edge-.88)/.12)**2)
  })
  for(const [d,k] of [[.006,.029],[.032,.026]])b.grid(d<.01?m.rubber:m.garnet,contour,1,([x,y],t)=>{
    const c=d<.01?0:.007
    return place(x+(x<.62?c:-c),y+(y<.56?c:y>.74?-c:0),d-k*t)
  })
  b.line(m.rubber,contour.slice(0,-1).map(([x,y])=>place(x,y,.0075)),.0048,6,74,true)
  skin(m.garnet,.5375,.7465,.0065,.0345)
  skin(m.tail,.541,.6055,.0085,.041)
  skin(m.brake,.6085,.6555,.0085,.041)
  skin(m.indicator,.6585,.7435,.0085,.041)
  b.box(m.reflex,place(.648,.632,.0385),[.053,.036,.009],.003)
  for(const [x,y] of [[.606,.7225],[.688,.582]]){
    b.cyl(m.seals,place(x,y,.0405),.0042,.002,'z',10)
    b.cyl(m.chrome,place(x,y,.0415),.0032,.002,'z',10)
    b.box(m.steel,place(x,y,.0428),[.0048,.0009,.0006],0,[0,0,-.7*s])
  }
}

// Raised metal model script on the left of the hatch. Fine strokes are
// geometry so they catch the sun at grazing angles, even after a dent.
const script={
  D:[[[0,0],[0,1],[.55,1],[.86,.8],[.86,.2],[.55,0],[0,0]]],
  A:[[[0,0],[.45,1],[.9,0]],[[.16,.33],[.74,.33]]],
  C:[[[.86,.78],[.67,1],[.26,1],[0,.75],[0,.25],[.26,0],[.67,0],[.86,.21]]],
  I:[[[.13,0],[.13,1]]],
  1:[[[0,.81],[.22,1],[.22,0]]],
  3:[[[0,1],[.71,1],[.81,.88],[.81,.66],[.67,.51],[.26,.51]],[[.67,.51],[.81,.38],[.81,.13],[.67,0],[0,0]]],
  0:[[[.21,0],[0,.17],[0,.83],[.21,1],[.64,1],[.83,.83],[.83,.17],[.64,0],[.21,0]]]
}
function badge(b,m){
  let x=-.529
  for(const char of 'DACIA 1300'){
    if(char===' '){x+=.018;continue}
    const at=([u,v],d)=>{
      const xx=x+.031*u
      return [xx,.811+.024*v,tail-.024-.019*v-.007*xx*xx+d]
    }
    for(const stroke of script[char])for(let i=1;i<stroke.length;i++){
      const a=stroke[i-1],c=stroke[i]
      b.rod(m.seals,at(a,0),at(c,0),.0032,6)
      b.rod(m.chrome,at(a,.002),at(c,.002),.0023,6)
    }
    x+=char==='I'||char==='1'?.019:.036
  }
}

function registration(b,m){
  const y=.594,z=tail-.006
  plateFrame(b,m.rubber,[0,y,z],[.555,.152,.025],1)
  plateFrame(b,m.trim,[0,y,z+.014],[.531,.121,.009],1)
  inset(b,m.rearPlate,lens(0,y,z+.02,.52,.11),.014,.055,8,36)
  const [rx,ry,rz]=clusters.reverse
  for(const s of [-1,1]){
    // Inward-facing number-plate lamps and the outboard red / white
    // auxiliary lamps sit on the moving tailgate.
    b.box(m.rubber,[s*.353,ry,tail+.011],[.136,.129,.054],.012)
    b.box(m.steel,[s*.353,ry,tail+.035],[.13,.124,.015],.007)
    b.box(m.grille,[s*.317,ry,tail+.04],[.053,.116,.017],.007)
    b.box(m.clear,[s*.287,ry,tail+.022],[.008,.083,.037],.003)
    b.box(s>0?m.reverse:m.reflex,[s*rx,ry,rz-.013],[.061,.108,.028],.008)
    for(const dy of [-.04,.04])b.cyl(m.trim,[s*rx,ry+dy,rz+.002],.003,.003,'z',8)
  }
  // Release pushbutton and lift handle below the glass.
  b.box(m.rubber,[0,.748,tail+.005],[.176,.041,.019],.009)
  b.box(m.chrome,[0,.759,tail+.018],[.17,.019,.037],.008)
  b.cyl(m.steel,[0,.737,tail+.016],.013,.019,'z',16)
  b.cyl(m.chrome,[0,.737,tail+.026],.0105,.004,'z',16)
  b.box(m.rubber,[0,.737,tail+.029],[.002,.013,.002])
  badge(b,m)
}

export function breakFittings(body,m,gate,frame){
  filler(body,m,frame)
  for(const side of [-1,1])lights(body,m,side)
  registration(gate,m)
}
