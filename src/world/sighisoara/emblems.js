import {random} from '../core.js'
import {finish,shade} from './masonry.js'
import {lantern} from './shapes.js'
import {stag} from './trimmings.js'

// What hangs from the walls of the old town: the stag on the corner of its
// house, the iron dragon where Vlad Dracul lived, and the signs of trades
// that need no words.
const iron=0x1c1a18,gilt=0xc39a45
export function emblems(k){
  const {w}=k,house=id=>w.houses.find(h=>h.b.id===id)
  const deer=house(240337344)
  if(deer){
    const near=(p,x,z)=>Math.hypot(p[0]-x,p[1]-z)<1.2
    const left=deer.walls.find(q=>near(q.wall.b,190.5,-1231.2)),right=deer.walls.find(q=>near(q.wall.a,190.5,-1231.2))
    if(left&&right){
      const y=deer.floor+deer.style.storeys[0]
      stag(k,left.wall,right.wall,y+.55,deer.eave)
      const c=right.wall.at(.0,y-.35,.0),n=[left.wall.nx+right.wall.nx,left.wall.nz+right.wall.nz],l=Math.hypot(...n),tip=[c[0]+n[0]/l*.85,y-.2,c[2]+n[1]/l*.85]
      bracket(k,[c[0],y-.05,c[2]],tip)
      lantern(k,tip,{size:.95,power:1,reach:9})
    }
  }
  const dracul=house(264044843)
  if(dracul){
    const {wall}=dracul.walls.find(q=>q.e===dracul.main),u=wall.length*.5,y=dracul.floor+dracul.style.storeys[0]-.15
    sign(k,wall,u,y,'dragon',1.25)
    balcony(k,wall,wall.length*.5-2.6,dracul.floor+dracul.style.storeys[0])
  }
  // Trades by the doors of the old streets and of the lower town.
  const kinds=['jug','key','scissors','boot','bell'];let i=0
  for(const h of w.houses){
    if(h.s<3150||h.s>3700||h.d>13||h.style.floorAt!==undefined||[240337344,264044843].includes(h.b.id))continue
    const r=random(h.b.id%99991),q=h.walls?.find(q=>q.e===h.main)
    if(!q||r()>.52||q.wall.length<5)continue
    const u=q.wall.length*(r()<.5?.18:.82)
    sign(k,q.wall,u,h.floor+Math.min(3.05,h.style.storeys[0]-.25),kinds[i++%kinds.length],.8+.25*r())
  }
}

// A flat strip of metal along a line of [across, up, half width].
function ribbon(o,at,path,tint,d=0){
  const side=path.map(([x,y,h],i)=>{
    const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1
    return [[x-(b[1]-a[1])/l*h,y+(b[0]-a[0])/l*h],[x+(b[1]-a[1])/l*h,y-(b[0]-a[0])/l*h]]
  })
  for(let i=1;i<side.length;i++)leaf(o,at,[side[i-1][1],side[i][1],side[i][0],side[i-1][0]],tint,d)
}
function leaf(o,at,q,tint,d=0){
  const a=at(0,0,0),b=at(0,0,1),n=[b[0]-a[0],0,b[2]-a[2]]
  for(const s of [1,-1])o.face(q.map(([x,y])=>at(x,y,d+.008*s)),n.map(v=>v*s),q,finish.metal,tint,{h:3.5})
}
function bracket({fine:o},from,to){
  o.beam(from,to,.03,.03,finish.metal,iron,{h:5,snow:1})
  o.beam([from[0],from[1]-.45,from[2]],[from[0]*.35+to[0]*.65,from[1]*.35+to[1]*.65,from[2]*.35+to[2]*.65],.022,.022,finish.metal,iron,{h:5})
}
function sign(k,wall,u,y,what,size){
  const {fine:o}=k,reach=.35+.75*size,m=[wall.nx,wall.nz],root=wall.at(u,y,.02),tip=wall.at(u,y+.02,reach+.2)
  bracket(k,root,tip)
  const c=wall.at(u,y,.18+reach*.55),drop=.2+.36*size
  const at=(a,h,d)=>[c[0]+m[0]*a*size+wall.ex*d,y-drop+h*size,c[2]+m[1]*a*size+wall.ez*d]
  for(const a of [-.26,.26]){const p=at(a,.1,0);o.beam(p,[p[0],y,p[2]],.012,.012,finish.metal,iron,{h:4})}
  if(what==='dragon'){
    ribbon(o,at,[[-.56,.02,.012],[-.6,-.12,.03],[-.44,-.22,.045],[-.22,-.12,.08],[.02,-.02,.1],[.2,-.06,.08],[.32,.08,.06],[.38,.22,.055],[.5,.26,.06],[.62,.2,.02]],0x2d2a26)
    for(const [a,b] of [[-.2,.42],[.02,.5]])leaf(o,at,[[.12,.0],[a+.14,.24],[a,b-.02],[a-.12,.2]],0x34302b,.02)
    for(const x of [-.16,.14])ribbon(o,at,[[x,-.1,.04],[x+.04,-.24,.02],[x+.14,-.3,.02]],0x2d2a26,.01)
    ribbon(o,at,[[.5,.3,.014],[.44,.42,.008]],gilt)
    return
  }
  const metal=what==='key'||what==='bell'?gilt:what==='jug'?0x7d3b2b:0x2f2b27
  if(what==='jug'){
    ribbon(o,at,[[0,-.36,.13],[0,-.3,.17],[0,-.14,.2],[0,0,.13],[0,.08,.11],[0,.14,.14]],metal)
    ribbon(o,at,[[.12,.08,.018],[.26,.02,.02],[.27,-.12,.02],[.17,-.2,.018]],metal)
  }else if(what==='key'){
    ribbon(o,at,[[-.36,-.12,.025],[.2,-.12,.025]],metal)
    for(let i=0;i<8;i++){const a=i*Math.PI/4,b=a+Math.PI/4;ribbon(o,at,[[.32+.12*Math.cos(a),-.12+.12*Math.sin(a),.026],[.32+.12*Math.cos(b),-.12+.12*Math.sin(b),.026]],metal)}
    ribbon(o,at,[[-.33,-.13,.03],[-.33,-.3,.03]],metal);ribbon(o,at,[[-.22,-.13,.03],[-.22,-.26,.03]],metal)
  }else if(what==='scissors'){
    ribbon(o,at,[[-.34,.02,.004],[.02,-.13,.034],[.16,-.2,.018]],metal);ribbon(o,at,[[-.34,-.28,.004],[.02,-.13,.034],[.16,-.06,.018]],metal,.012)
    for(const y of [-.27,.01])for(let i=0;i<8;i++){const a=i*Math.PI/4,b=a+Math.PI/4;ribbon(o,at,[[.25+.1*Math.cos(a),y+.08*Math.sin(a),.02],[.25+.1*Math.cos(b),y+.08*Math.sin(b),.02]],metal)}
  }else if(what==='boot'){
    ribbon(o,at,[[.08,.14,.1],[.08,-.08,.095],[.06,-.24,.1]],0x3b2417);ribbon(o,at,[[.17,-.28,.07],[0,-.29,.07],[-.2,-.31,.045],[-.27,-.32,.02]],0x3b2417)
    leaf(o,at,[[.17,-.42],[.17,-.35],[.07,-.35],[.09,-.42]],0x22150e)
  }else{
    ribbon(o,at,[[0,-.36,.22],[0,-.3,.18],[0,-.1,.13],[0,.04,.1],[0,.1,.03]],metal);ribbon(o,at,[[0,-.36,.05],[0,-.43,.04]],shade(metal,.6))
  }
}
// A small iron balcony in front of a pair of glazed doors.
function balcony(k,wall,u,y){
  const {o,fine}=k,half=1.05,out=.85
  wall.bar(u-half,u+half,y-.16,y,0,out,finish.smooth,0xb9ae9a,{snow:1,fine:false})
  for(const s of [-1,1])wall.bar(u+s*.72-.09,u+s*.72+.09,y-.52,y-.16,0,.5,finish.smooth,0xa89c88,{fine:false})
  const n=15,P=(a,h,d)=>wall.at(a,y+h,d)
  for(let i=0;i<=n;i++){const a=u-half+.03+(2*half-.06)*i/n;fine.beam(P(a,0,out-.04),P(a,.92,out-.04),.016,.016,finish.metal,iron,{h:6})}
  for(const s of [-1,1])for(let i=0;i<6;i++){const d=.05+(out-.1)*i/6;fine.beam(P(u+s*(half-.03),0,d),P(u+s*(half-.03),.92,d),.016,.016,finish.metal,iron,{h:6})}
  for(const h of [.1,.92]){
    fine.beam(P(u-half,h,out-.04),P(u+half,h,out-.04),.04,.035,finish.metal,iron,{h:6,snow:1})
    for(const s of [-1,1])fine.beam(P(u+s*(half-.03),h,0),P(u+s*(half-.03),h,out-.04),.04,.035,finish.metal,iron,{h:6,snow:1})
  }
}
