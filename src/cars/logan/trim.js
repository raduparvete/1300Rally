import {field,sideAt} from './shape.js'
import {through,lay,strip,gradient,unit,settle} from './cut.js'
import {loft,fan,count,both,flankUV} from './fit.js'
import {lines,side,above} from './lines.js'
import {seq,tau} from '../dacia1300/extSurface.js'

// Handles, rubbing strips, side lamps, roof mouldings and the aerial.
const {cos,sin,PI,abs,sign,hypot,sqrt,max,min}=Math
const up=(p,h)=>{const n=unit(gradient(field,p));return p.map((v,k)=>v+n[k]*h)}

// Handle recesses as [middle z, middle y, half length, half height, rise].
export const handles=[[.007,.8185,.089,.0362,.03],[.977,.8632,.088,.0372,.036]]
const oval=([z,y,a,b,rise],k=1,power=2.25)=>t=>{
  const c=cos(t),s=sin(t),u=a*k*sign(c)*abs(c)**(2/power),v=b*k*sign(s)*abs(s)**(2/power)
  return [z+u,y+v+rise*u]
}
export const handleLoop=i=>through(seq(28,0,tau).slice(0,-1).map(oval(handles[i])),side,.0085,true)

function handle(b,m,paint,s,i){
  const [z0,y0,a,h,rise]=handles[i],edge=count(handleLoop(i),44,true)
  // The painted bowl, deepest a little below the middle.
  const ring=(k,d,drop=0)=>edge.map(p=>{const z=z0+(p[2]-z0)*k,y=y0+(p[1]-y0)*k-drop;return [sideAt(z,y)-d,y,z]})
  const rows=[ring(.994,.0052),ring(.978,.0105),ring(.93,.0165),ring(.82,.0215,.001),ring(.62,.0245,.002),ring(.32,.0255,.002)]
  lay(b,paint,loft(rows,{loop:true}),flankUV,s)
  const mid=[0,1,2].map(k=>rows.at(-1).reduce((t,p)=>t+p[k],0)/edge.length)
  lay(b,paint,fan(rows.at(-1),mid,[1,0,0]),flankUV,s)
  // The black pull fills the upper half and stands proud of the door.
  const stations=seq(26,-.985,.985),section=[[0,-.004],[.02,.0012],[.09,.0046],[.24,.0082],[.45,.0104],[.68,.0106],[.86,.0086],[.95,.0052],[1,.0002],[.985,-.006],[.93,-.013]]
  const pull=section.map(([t,lift])=>stations.map(u=>{
    const z=z0+u*(a-.0022),middle=y0+rise*u*a,tall=(h-.0022)*(1-abs(u)**2.25)**(1/2.25)
    const top=middle+tall,low=max(middle-.0085-.003*(1-u*u),middle-tall)
    const y=top+(low-top)*t,body=min(1,2.4*(1-abs(u))**.62)
    return [sideAt(z,y)+(lift>0?lift*body:lift),y,z]
  }))
  lay(b,m.handle,loft(pull),null,s)
}

// A flat-backed moulding with rounded ends, laid along a line on the skin.
export function moulding(points,section,{round=.008,ease=.8}={}){
  const run=[0]
  for(let i=1;i<points.length;i++)run.push(run[i-1]+hypot(...points[i].map((v,k)=>v-points[i-1][k])))
  const total=run.at(-1),at=d=>{let i=1;while(i<run.length-1&&run[i]<d)i++;const t=(d-run[i-1])/(run[i]-run[i-1]);return points[i-1].map((v,k)=>v+(points[i][k]-v)*t)}
  const steps=[0,.0006,.0022,.0048,round],n=max(2,Math.round((total-2*round)/.03))
  const where=[...steps,...seq(n,round,total-round).slice(1,-1),...[...steps].reverse().map(d=>total-d)]
  const rows=where.map(d=>{
    const p=settle(field,at(d)),N=unit(gradient(field,p)),q=at(max(0,d-.004)),r=at(min(total,d+.004)),T=unit(r.map((v,k)=>v-q[k]))
    const S=[N[1]*T[2]-N[2]*T[1],N[2]*T[0]-N[0]*T[2],N[0]*T[1]-N[1]*T[0]],near=min(1,min(d,total-d)/round),k=sqrt(1-(1-near)**2)
    return section.map(([x,h])=>p.map((v,j)=>v+S[j]*x*(ease+(1-ease)*k)+N[j]*(h>0?h*(.25+.75*k):h)))
  })
  return loft(rows)
}
const band=[[-.019,-.002],[-.019,.0032],[-.0178,.0062],[-.0145,.0086],[-.0085,.0098],[0,.0102],[.0085,.0098],[.0145,.0086],[.0178,.0062],[.019,.0032],[.019,-.002]]

export function loganTrim({body},m){
  const l=lines()
  for(const s of [-1,1])for(const i of [0,1]){
    const b=body.doors?.get(s,i)||body,paint=m.side[(s+1)/2]
    handle(b,m,paint,s,i)
    if(!m.battle&&!m.cup)lay(b,m.band,moulding(through(i?[[.1425,.6205],[.5,.629],[.892,.637]]:[[-.806,.6],[-.4,.609],[.1165,.6195]],side,.03),band),(x,y,z)=>[z,y],s)
    if(!i){
      // Lock barrel above the pull.
      const c=[.0775,.884],ring=rows=>loft(rows.map(([r,d])=>seq(20,0,tau).map(t=>{const z=c[0]+r*cos(t),y=c[1]+r*sin(t);return [sideAt(z,y)+d,y,z]})))
      lay(b,m.cup?m.steel:m.chrome,ring([[.0128,-.001],[.0128,.0014],[.0116,.0024],[.0102,.0022],[.0096,.001]]),null,s)
      lay(b,m.steel,ring([[.0096,.001],[.0092,.0013],[.0002,.0014]]),null,s)
      b.box(m.grille,[s*(sideAt(...c)+.0016),c[1],c[0]],[.0012,.0092,.0019])
    }
  }
  for(const s of [-1,1]){
    // Clear repeater on the wing, with a rim that lies on the paint.
    const z=-.961,y=.728,rows=[[1,-.001],[1,.0016],[.985,.003],[.93,.0052],[.8,.0074],[.55,.009],[.2,.0096]]
    const ring=([k,d])=>seq(30,0,tau).slice(0,-1).map(t=>{const c=cos(t),q=sin(t),a=z+.036*k*sign(c)*abs(c)**.62,e=y+.0205*k*sign(q)*abs(q)**.62;return up(side(a,e),d)})
    const list=rows.map(ring)
    lay(body,m.repeater,loft(list,{loop:true}),(x,v,w)=>[(w-z)/.074+.5,(v-y)/.042+.5],s)
    lay(body,m.repeater,fan(list.at(-1),up(side(z,y),.0097),[1,0,0]),()=>[.5,.5],s)
  }
  // Black strips that hide the welds along the roof.
  both(body,m.mould,strip(field,l.ditch.slice(2,-2),[[-.0068,-.004],[-.0066,.0003],[-.0048,.0011],[0,.0014],[.0048,.0011],[.0066,.0003],[.0068,-.004]]),null)
  aerial(body,m)
}

function aerial(b,m){
  if(b.compact)return
  // Rubber foot in the middle of the roof's front edge and a whip leaning back.
  const base=(u,v,h)=>{const p=above(abs(u),-.318+v);return up([u,p[1],p[2]],h)}
  const row=([a,c,h,back])=>seq(20,0,tau).slice(0,-1).map(t=>base(a*cos(t),c*sin(t)+back,h))
  const rows=[[.0185,.03,-.001,0],[.0185,.03,.003,0],[.0165,.0275,.0065,.001],[.0115,.018,.0125,.004],[.0085,.0115,.0185,.0075],[.0065,.0085,.0215,.0085]].map(row)
  lay(b,m.mould,loft(rows,{loop:true}),null)
  lay(b,m.mould,fan(rows.at(-1),base(0,.0085,.0225),[0,1,0]),null)
  const foot=base(0,.0085,.02),tip=[0,foot[1]+.262,foot[2]+.63]
  const along=t=>foot.map((v,k)=>v+(tip[k]-v)*t+(k===1?.012*sin(PI*t):0))
  b.rod(m.chrome,along(0),along(.045),.0042,10)
  b.line(m.mould,seq(6,.03,1).map(along),.0021,6,18)
  b.blob(m.mould,along(1),[.0034,.0034,.0034],null,8)
}
