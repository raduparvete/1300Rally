import {mix,smooth} from '../../dacia1300/extSurface.js'
import {alloy,baked,brass,casting,galvanised,graphite,iron,rubber} from '../../dacia1300/machining.js'

// The propeller shafts take the tunnel, so the exhaust and the handbrake cables
// have to find their way around them.
const sides=[-1,1],pressed=alloy(0x45403a,.64,.28),tail=alloy(0xb2aba1,.43,.81)

// Narrow and tall, hidden from the cabin by the carpeted tunnel. As a share of
// the 92 mm of the Break's, which only covers a rod and a pipe.
export const shaftTunnel=(a,z)=>1.685*smooth((.135-a)/.075)*(1-.4*smooth((z-.58)/.3))
// Behind the seats the floor climbs over the axle. Carry the tunnel on into it.
export const shaftHump=(x,y,z)=>z<1?mix(y,Math.max(y,.437),smooth((.135-Math.abs(x))/.075)):y

export function lupTunnel(b){
  // Rubber-mounted bearing between the two shafts, and a hoop that joins the
  // halves of the crossmember behind the seats.
  b.box(pressed,[0,.366,.06],[.13,.014,.06],.004)
  b.pipe(pressed,[[-.15,.296,.765],[-.118,.34,.765],[-.07,.394,.765],[0,.404,.765],[.07,.394,.765],[.118,.34,.765],[.15,.296,.765]],.0125,40,8)
  for(const s of sides){
    b.box(iron,[s*.079,.32,.06],[.012,.074,.044],.004)
    b.bolt([s*.079,.281,.06],.0085,'y',galvanised,true)
    b.pipe(rubber,[[s*.146,.238,.3],[s*.15,.234,.45],[s*.152,.232,.6],[s*.29,.224,.68],[s*.352,.261,.775],[s*.557,.306,1.22]],.006,24,6)
    b.box(iron,[s*.146,.24,.285],[.022,.026,.03],.004)
  }
  b.ring(rubber,[0,.29,.06],.0675,.011,'z',28)
  b.ring(iron,[0,.29,.06],.08,.005,'z',28)
}

export function lupExhaust(b,form){
  // Down from the manifold, along the right of the shafts to a flat silencer,
  // under the rear shaft just behind its bearing and over the axle.
  const r=.0215,[hx,hy,hz]=form.hinge
  b.pipe(baked,[[.235,.451,-1.42],[.235,.371,-1.308],[.234,.28,-1.2],[.228,.203,-1.075],[.212,.194,-.9],[.198,.194,-.8]],r,34,14)
  b.box(baked,[.196,.2,-.7],[.085,.062,.17],.026)
  for(const z of [-.79,-.61])b.cyl(casting,[.196,.198,z],.028,.02,'z',18)
  b.pipe(tail,[[.196,.198,-.61],[.182,.202,-.52],[.168,.207,-.43]],r,14,14)
  b.box(casting,[.162,.209,-.225],[.15,.062,.38],.029)
  for(const z of [-.4,-.05])b.box(galvanised,[.162,.209,z],[.153,.065,.012],.026)
  for(const z of [-.32,-.13])b.box(casting,[.162,.179,z],[.1,.005,.05],.002)
  b.pipe(tail,[[.142,.211,-.05],[.122,.213,.05],[.083,.212,.13],[.02,.208,.21],[-.05,.209,.28],[-.098,.222,.38],[-.108,.229,.5],
    [-.124,.224,.6],[-.176,.216,.69],[-.222,.214,.78],[-.25,.262,.91],[-.266,.352,1.04],[-.274,.412,1.135],[-.277,.4245,1.21],
    [-.279,.417,1.28],[-.291,.372,1.35],[hx,hy,hz]],r,92,14)
  b.blob(iron,form.hinge,[r+.008,r+.008,r+.01])
  b.ring(galvanised,form.hinge,r+.009,.003,'z')
  b.cyl(brass,[.236,.262,-1.16],.0095,.04,'x',8)
  b.pipe(graphite,[[.262,.262,-1.16],[.292,.31,-1.13],[.3,.4,-1.06]],.0035,12,5)
  for(const z of [1.684,2.015]){
    b.box(rubber,[-.578,.369,z],[.028,.084,.03],.013)
    b.cyl(iron,[-.578,.394,z],.007,.054,'x',10)
  }
}
