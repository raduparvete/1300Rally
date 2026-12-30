import {CatmullRomCurve3,Vector3} from 'three'
import {mix,seq} from '../dacia1300/extSurface.js'

const sides=[-1,1]
// One moulding wrapped around an end of the car. `half` is its plan from the
// middle to the wheel opening as [x,z]. Points are given by their x, or by the
// share of the way round, and a distance in front of the surface.
export function wrap(half,end){
  const curve=new CatmullRomCurve3([...half.slice(1).reverse().map(([x,z])=>new Vector3(-x,0,z)),
    ...half.map(([x,z])=>new Vector3(x,0,z))],false,'centripetal')
  curve.arcLengthDivisions=600
  const at=(u,out)=>{
    const p=curve.getPointAt(u),t=curve.getTangentAt(u)
    return [p.x-end*t.z*out,p.z+end*t.x*out]
  }
  const uOf=x=>{
    let a=0,b=1
    for(let i=0;i<34;i++){const m=(a+b)/2;if(curve.getPointAt(m).x<x)a=m;else b=m}
    return (a+b)/2
  }
  return {at,uOf}
}
// A band of the moulding between two heights, leaving out the air openings.
export function skin(b,mat,form,rows,cuts,ends=[0,1],pitch=.026){
  const reach=y=>{
    let i=1
    while(i<rows.length-1&&rows[i][0]>y)i++
    const [a,p]=rows[i-1],[c,q]=rows[i]
    return mix(p,q,(a-y)/(a-c||1))
  }
  const point=(u,y,d=0)=>{const [x,z]=form.at(u,reach(y)+d);return [x,y,z]}
  const split=[...new Set([...rows.map(r=>r[0]),...cuts.flatMap(c=>[c.top,c.low])])].sort((a,b)=>b-a)
  const turn=form.flip?l=>l.slice().reverse():l=>l
  for(let i=1;i<split.length;i++){
    const hi=split[i-1],lo=split[i],mid=(hi+lo)/2
    const holes=cuts.filter(c=>mid<c.top&&mid>c.low).map(c=>[form.uOf(c.from),form.uOf(c.to)]).sort((a,b)=>a[0]-b[0])
    let from=ends[0]
    for(const [a,c] of [...holes,[ends[1],ends[1]]]){
      if(a>from+1e-5){
        const n=Math.max(1,Math.ceil((a-from)*2.6/pitch/2))
        b.grid(mat,turn(seq(n,from,a)),Math.max(1,Math.ceil((hi-lo)/.03)),(u,t)=>point(u,mix(hi,lo,t)))
      }
      from=c
    }
  }
  return point
}
// Dark duct behind an opening, with bars across it and a rolled edge.
export function duct(b,m,form,point,{from,to,low,top},bars,deep=.075){
  const a=form.uOf(from),c=form.uOf(to),n=Math.max(4,Math.ceil((to-from)/.055))
  const wall=(u,y,d)=>point(u,y,-deep*d)
  b.grid(m.grille,seq(n,a,c),2,(u,t)=>wall(u,mix(low,top,t),1))
  for(const y of [low,top])b.grid(m.grille,seq(n,a,c),1,(u,d)=>wall(u,y,d))
  for(const u of [a,c])b.grid(m.grille,1,2,(d,t)=>wall(u,mix(low,top,t),d))
  for(let i=1;i<=bars;i++){
    const y=mix(low,top,i/(bars+1))
    b.grid(m.slats,seq(n,a,c),[[.004,.018],[.004,.004],[-.003,.006],[-.003,.024]],(u,[h,d])=>point(u,y+h,-d))
  }
  const ring=[...seq(n,a,c).map(u=>[u,low]),...seq(3,low,top).slice(1).map(y=>[c,y]),
    ...seq(n,c,a).slice(1).map(u=>[u,top]),...seq(3,top,low).slice(1,-1).map(y=>[a,y])]
  b.line(m.slats,ring.map(([u,y])=>point(u,y,.001)),.0046,6,ring.length*2,true)
}

// A closed section carried from one side to the other, with flat ends.
export function loft(b,mat,profile,surface,n=28){
  const ring=[...profile,profile[0]]
  b.grid(mat,seq(n,1,-1),ring,(t,q)=>surface(t,...q))
  const [cx,cy]=profile.reduce(([x,y],[a,d])=>[x+a/profile.length,y+d/profile.length],[0,0])
  for(const s of sides)b.grid(mat,s<0?[1,0]:[0,1],ring,(v,[x,y])=>surface(s,mix(cx,x,v),mix(cy,y,v)))
}
// Rounded nose at -.5, trailing edge at .5, more curved underneath.
export const foil=[[-.5,.0],[-.488,.04],[-.44,.072],[-.32,.094],[-.1,.112],[.15,.142],[.38,.19],[.5,.226],[.503,.214],
  [.36,.156],[.12,.074],[-.12,.018],[-.32,-.018],[-.44,-.03],[-.488,-.024]]
