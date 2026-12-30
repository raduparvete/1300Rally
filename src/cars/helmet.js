import {mix,pi,smooth,seq} from './dacia1300/extSurface.js'

// A short, open rally shell. The opening comes forward over the ear,
// scoops back at eye level, then closes over the brow. All dimensions in m.
// Height, half width, nape, forehead and arc from the back to the opening.
const sections=[
  [-.099,.071,.061,.101,1.73],[-.094,.088,.083,.11,1.98],
  [-.079,.101,.1,.12,2.095],[-.052,.109,.116,.124,2.1],
  [-.031,.112,.123,.127,2.04],[-.015,.113,.126,.128,1.93],
  [.008,.113,.127,.129,1.868],[.028,.112,.125,.129,1.933],
  [.041,.109,.122,.128,2.164],[.047,.107,.12,.127,2.51],
  [.05,.106,.119,.126,pi],[.066,.099,.111,.117,pi],
  [.086,.086,.099,.101,pi],[.104,.068,.078,.079,pi],
  [.118,.044,.052,.054,pi],[.126,.022,.026,.027,pi],
  [.129,.00001,.00001,.00001,pi]
]
export const stations=sections.map((_,i)=>i/(sections.length-1))
export const brow=stations[10]
function profile(v,i){
  const n=sections.length-1,k=v*n,j=Math.min(n-1,Math.floor(k)),t=k-j
  const p=sections[j][i],q=sections[j+1][i]
  const before=sections[Math.max(0,j-1)][i],after=sections[Math.min(n,j+2)][i]
  return mix(p,q,smooth(t))+.5*t*(1-t)*((q-before)*(1-t)-(after-p)*t)
}
export const arc=v=>Math.min(pi,profile(v,4))
export const width=v=>profile(v,1)
export const height=v=>profile(v,0)
export function shellPoint(a,v,d=0){
  const z=Math.cos(a),r=width(v)
  const rise=.026*Math.max(0,z)*(1-smooth(v*2.7))
  return [(r+d)*Math.sin(a),height(v)+rise,(profile(v,z>0?2:3)+d)*z]
}
export const shell=(u,v,d=0)=>shellPoint((2*u-1)*arc(v),v,d)

// The underside of the peak is matt black. Its ends are nearly flush
// with the temples while the centre shades the eyes.
export function peak(u,v){
  const a=(u-.5)*2.56,b=Math.cos(a)
  return [(.112+.007*v)*Math.sin(a),.045+.02*b-.008*v-.016*v*b*b,-(.126+.046*v*b)*b]
}
export function boom(side){
  return [[.103,-.057,-.034],[.106,-.059,-.073],[.091,-.063,-.108],
    [.059,-.064,-.131],[.019,-.063,-.139]].map(([x,y,z])=>[x*side,y,z])
}

// The road car and the distant field keep the same outline without
// spending a draw call on close-range enamel, stitching or skin detail.
export function roadHelmet(b,m,nav,at=p=>p,fine=false){
  const n=fine?36:16,side=nav?-1:1
  b.grid(m.paint,n,stations,(u,v)=>at(shell(u,v)))
  b.line(m.trim,seq(n).map(u=>at(shell(u,0))),.005,5,n)
  b.blob(m.trim,at([0,-.013,.003]),[.102,.106,.11],null,fine?18:10)
  b.blob(m.skin,at([0,-.024,-.058]),[.077,.091,.063])
  b.blob(m.skin,at([0,-.028,-.12]),[.014,.022,.014])
  for(const s of [-1,1]){
    b.line(m.trim,stations.slice(0,11).map(v=>at(shell(s>0?1:0,v))),.006)
    b.blob(m.shade,at([s*.034,.001,-.118]),[.036,.019,.01],[0,-s*.21,0],10)
    b.cyl(m.steel,at([.111*s,.026,-.036]),.006,.008,'x',9)
  }
  b.grid(m.stripe,fine?18:9,3,(u,v)=>at(peak(u,v)))
  const band=seq(n,-1.92,1.92)
  b.grid(m.stripe,band,[.209,.333],(a,v)=>at(shellPoint(a,v,.0017)))
  b.line(m.trim,boom(side).map(at),.0025,5,9)
  b.blob(m.trim,at([side*.019,-.063,-.14]),[.021,.014,.014],null,10)
}
