import {pressing} from './mesh.js'
import {footwell} from '../doors/occupants.js'
import {material,seq,tau} from '../dacia1300/extSurface.js'

const sides=[-1,1]

// The bonnet and front wings are cut from the original continuous mesh.
// The driver and chase passes use the same geometry and hinge.
export function frontSheet(b,lid,m){
  b.add(m.ivory,pressing('wings',b.compact))
  lid.add(m.deck,pressing('hood',b.compact))
}

function plate(b,mat,sign,y,z,ca){
  if(!ca)return b.grid(mat,12,4,(u,v)=>[sign*(u-.5)*.455,y+(v-.5)*.103,z])
  // 12 × 6 inch plate with rounded corners and a slight bow at the mounts.
  b.grid(mat,12,[0,.008,.026,.05,.25,.5,.75,.95,.974,.992,1],(u,v)=>{
    const dy=Math.max(0,Math.abs(v-.5)-.45)*.1524
    const inset=.00762-Math.sqrt(Math.max(0,.00762**2-dy**2))
    return [sign*(u-.5)*(.3048-2*inset),y+(v-.5)*.1524,z+sign*.002*Math.sin(u*Math.PI)]
  })
}

function roundel(d,s){
  // The original door has a tapered, recessed centre.
  for(const [i,colour] of [0xc01918,0xffcc14,0x003ba2].entries()){
    const ink=material('Tricolour '+i,colour,.55)
    d.grid(ink,48,1,(u,t)=>{
      const r=t*(.121-i*.039),z=-.134+r*Math.sin(tau*u)
      return [s*(.682+.119*(z+.134)+i*.0015),.815+r*Math.cos(tau*u),z]
    })
  }
}

export function muscel(b,m,p,hood,front,rear,trunk,entry){
  const part=name=>pressing(name,b.compact)
  frontSheet(b,hood,m)
  const cloth=b.compact?m.slats:material('Canvas hood • upper panels',entry.roadTrim?0x757449:0xcabc9d,.96)
  if(!b.compact)m.canvas=cloth
  b.add(m.ivory,part('body'))
  b.add(m.ivory,part('tub'))
  b.add(cloth,part('canvas'))
  b.add(b.compact?m.slats:m.steel,part('hardware'))
  b.add(m.tail,part('tail'))
  b.add(m.beam,part('lamps'))
  b.add(m.grille,part('frame'))
  b.add(m.rubber,part('trim'))
  b.add(m.seat,part('seats'))
  b.add(m.steel,part('wheelAndKit'))
  b.add(m.windows,part('screen'))
  b.add(m.windows,part('rearGlass'))
  if(!b.compact){
    b.add(m.pad,part('padding'))
    b.add(m.seat,part('cargo'))
    b.add(m.rubber,part('instruments'))
    const lining=part('canvas')
    lining.scale(.963,.977,.977)
    b.add(m.lining,lining)
  }
  for(const [i,s] of sides.entries()){
    const d=b.doors.get(s,0)
    d.add(m.side[i],part('door'+i))
    d.add(cloth,part('flap'+i))
    d.add(m.windows,part('glass'+i))
    b.add(m.windows,part('quarter'+i))
    if(entry.radio)roundel(d,s)
    for(const end of sides)b.box(m.slats,[s*.431,.588,end*p.axle],[.026,.585,.915])
    b.cyl(m.brake,[s*.671,1.021,1.875],.035,.007,'z',24)
    b.cyl(m.reverse,[s*.671,.904,1.847],.025,.018,'z',16)
  }
  b.doors.fit(p)
  b.box(m.grille,[0,.856,-1.711],[.465,.54,.023],.01)
  b.box(m.seat,[0,.59,-.037],[1.27,.04,1.027])
  b.grid(m.ivory,28,5,(u,v)=>[(u-.5)*1.402,.355+.27*v,1.815])
  footwell(b,m,p)
  trunk.add(m.ivory,part('gate'))
  rear.add(m.ivory,part('back'))
  front.add(m.ivory,part('bumper'))
  plate(front,m.plate,-1,.611,-1.929,entry.radio)
  plate(trunk,m.rearPlate,1,.868,1.852,entry.radio)
  if(entry.radio)signals(b,trunk,m)
}

// Military signals fit. The antennas stay on the tub when the tailgate
// and its two can carriers come away. The radios face the rear window.
function signals(b,gate,m){
  const casework=material('Radio cases',0x38442c,.63,.14)
  b.box(m.steel,[0,1.047,.783],[.814,.061,.53],.012)
  for(const s of sides){
    const x=.357*s
    gate.box(m.steel,[x,.641,1.947],[.327,.055,.231],.013)
    gate.box(casework,[x,.878,1.958],[.295,.426,.159],.025)
    gate.box(casework,[x,1.094,1.959],[.282,.081,.152],.031)
    for(const d of sides){
      gate.rod(m.ivory,[x-.109*d,.714,2.039],[x+.109*d,1.048,2.039],.009)
      gate.line(casework,[[x-.092,1.102,1.96+d*.038],[x-.059,1.189,1.96+d*.038],
        [x+.106,1.183,1.96+d*.038],[x+.127,1.093,1.96+d*.038]],.014)
    }
    gate.cyl(m.steel,[x-.1,1.144,1.957],.041,.047)
    gate.box(m.rubber,[x,.917,2.053],[.042,.554,.017],.006)
    gate.box(m.steel,[x,.974,2.064],[.058,.06,.014],.005)
    gate.box(casework,[x,.974,2.072],[.038,.036,.009])
    // Shock-mounted radio boxes with analogue tuning scales and coax leads.
    const cx=s*.201
    b.box(casework,[cx,1.258,.782],[.389,.363,.45],.021)
    b.box(m.steel,[cx,1.261,1.009],[.359,.321,.016],.01)
    b.box(m.lining,[cx,1.329,1.021],[.218,.061,.012],.006)
    for(let i=-9;i<=9;i++)b.box(m.grille,[cx+i*.011,1.32,1.03],[.002,i%3?.019:.033,.002])
    for(const dx of [-.115,0,.115]){
      b.cyl(m.rubber,[cx+dx,1.203,1.042],.037,.055,'z',16)
      b.box(m.trim,[cx+dx,1.224,1.071],[.004,.023,.004])
    }
    b.line(m.rubber,[[cx,1.404,1.021],[s*.447,1.338,1.209],[s*.678,1.08,1.472],[s*.81,1.14,1.65]],.009)
    const ax=s*.865
    b.box(m.ivory,[s*.82,1.144,1.663],[.158,.083,.113],.01)
    b.cyl(m.rubber,[ax,1.248,1.663],.035,.151)
    for(let j=0;j<7;j++)b.cyl(m.steel,[ax,1.333+j*.017,1.663],.021,.013)
    const whip=t=>[ax+s*.074*t,1.433+t*(s<0?1.195:.99),1.663+.162*t*t]
    b.rod(m.steel,whip(0),whip(.37),.008)
    b.line(m.rubber,seq(9,.37,1).map(whip),.005,6,14)
    b.cyl(m.lining,whip(.37),.011,.045)
    b.blob(m.rubber,whip(1),[.012,.022,.012])
  }
}
