import {field,slope,topAt,mix} from './shape.js'
import {lines} from './lines.js'
import {lidSheet} from './panels.js'

// The inside of the bonnet and of the boot lid, for the frames pressed to them.
// u runs from side to side, v from the hinges at the glass to the lock, d is the
// distance below the skin. Both stay a finger's width inside the shut line.
const curve=list=>{
  const rows=[...list].sort((a,b)=>a[0]-b[0])
  return x=>{
    let i=1
    while(i<rows.length-1&&rows[i][0]<x)i++
    const [a,p]=rows[i-1],[b,q]=rows[i]
    return mix(p,q,Math.max(0,Math.min(1,(x-a)/(b-a||1))))
  }
}
const below=(p,d)=>{
  const n=slope(field,p)
  return p.map((v,i)=>v-n[i]*d)
}
let made
function outlines(){
  if(made)return made
  const l=lines(),z=list=>curve(list.map(p=>[p[0],p[2]])),on=list=>list.map(p=>lidSheet.to(p))
  return made={
    back:z(l.bonnetBack),front:z([...l.grilleTop,...l.lampTop.slice(1)]),side:curve(l.bonnetSide.map(p=>[p[2],p[0]])),
    top:curve(on(l.lidFront)),foot:curve(on(l.lidFoot)),edge:curve(on(l.lidSide).map(([x,v])=>[v,x]))
  }
}
const inset=.007
export function bonnetFace(u,v,d=0){
  const {back,front,side}=outlines(),k=Math.abs(u)
  const along=x=>mix(back(x)-inset,front(x)+inset,v),x=k*(side(along(k*.71))-inset),z=along(x)
  const p=below([x,topAt(x,z),z],d)
  return [u<0?-p[0]:p[0],p[1],p[2]]
}
export function bootFace(u,v,d=0){
  const {top,foot,edge}=outlines(),k=Math.abs(u)
  const along=x=>mix(top(x)+inset,foot(x)-inset,v),x=k*(edge(along(k*.6))-inset)
  const p=below(lidSheet.at(x,along(x)),d)
  return [u<0?-p[0]:p[0],p[1],p[2]]
}
