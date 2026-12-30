import {seq} from '../dacia1300/extSurface.js'

// Rear lamp of the 1410 Sport and the cars tuned from it, after a photograph of
// a surviving car: amber running straight into white above, one long red glass
// below, in a black seal that stands 2 cm out of the panel. It ends where the flat
// part of the panel does and leaves a strip of paint under the badges.
const X=.513,HALF=.162,FLUTES=.19
const low=[.508,.586],high=[.593,.655]

// Moulded glass: flat, with its outer rim rounded back into the seal. `from` and
// `to` run outwards from the inner end of the lamp.
function glass(b,mat,s,[y0,y1],from,to,z,shade){
  const r=.007,rim=[0,.12,.35,.65,1].map(t=>t*r)
  const fall=d=>Math.sqrt(1-(1-Math.min(1,Math.max(0,d)/r))**2)
  const ends=[...(from?[from]:rim),...(to<2*HALF?[to]:rim.map(t=>to-t).reverse())]
  const across=s>0?ends:ends.reverse(),up=[...rim.map(t=>y0+t),...rim.map(t=>y1-t).reverse()]
  b.grid(mat,across,up,(a,y)=>[s*(X-HALF+a),y,z-.012+.012*fall(Math.min(a,2*HALF-a))*fall(Math.min(y-y0,y1-y))],
    (a,y)=>[(a-from)/FLUTES,shade??(y-y0)/(y1-y0)])
}

export function sportLamp(b,m,p,s){
  const z=p.tail+.028,mid=(low[0]+high[1])/2
  b.box(m.rubber,[s*X,mid,z-.028],[2*HALF+.017,high[1]-low[0]+.017,.05],.011)
  glass(b,m.reverse,s,high,0,.143,z)
  glass(b,m.indicator,s,high,.143,2*HALF,z)
  glass(b,m.tail,s,low,0,.157,z)
  glass(b,m.brake,s,low,.167,2*HALF,z)
  // The wall between the two red bulbs shows through as a darker band.
  glass(b,m.tail,s,low,.157,.167,z,.03)
  for(const [a,y] of [[.018,high[1]-.014],[2*HALF-.045,high[1]-.014],[.018,low[0]+.016],[2*HALF-.026,low[0]+.016]])
    b.cyl(m.steel,[s*(X-HALF+a),y,z],.0028,.002,'z',8)
  // The middle of the panel and its corner leave a slit between them above the
  // lamp. A strip closes it from behind.
  b.grid(m.ends,s>0?seq(5,.545,.62):seq(5,.62,.545),seq(5,.635,.737),(x,y)=>[s*x,y,p.tail-.0022],(_a,_b,[x,y])=>[.5+x*.5,y])
}
