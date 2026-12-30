import {mix,smooth} from '../../dacia1300/extSurface.js'
import {loft,foil} from '../mouldings.js'

const sides=[-1,1]
export const maxiSpan={half:.79,height:1.178,z:1.965}

// Two planes at the height of the roof, carried by the boot lid.
export function maxiWing(b,m,p){
  const {half,height,z}=maxiSpan,chord=.305
  const main=(t,a,h)=>[t*half,height+h*chord,z+a*chord]
  loft(b,m.skirt,foil,main,30)
  // Second plane over the trailing edge, set steeper.
  const c=Math.cos(.42),q=Math.sin(.42),flap=.12
  const second=(t,a,h)=>{
    const u=a*flap,v=h*flap
    return [t*half,height+.092+u*q+v*c,z+.168+u*c-v*q]
  }
  loft(b,m.slats,foil,second,30)
  for(const s of sides){
    // End plate with cut corners, stiffened by a rolled edge.
    const plate=[[-.2,-.05],[-.2,.03],[-.155,.075],[.02,.118],[.185,.178],[.24,.178],[.24,-.045],[.19,-.095],[-.15,-.095]]
    const end=(t,a,h)=>[s*(half+.006)+t*.005,height+h,z+a]
    loft(b,m.ivory,plate,end,1)
    b.line(m.slats,[...plate,plate[0]].map(([a,h])=>[s*(half+.0065),height+h,z+a]),.003,6,90)
    for(const [a,h] of [[-.09,.012],[.07,.036],[.14,.1]])b.cyl(m.steel,end(s*1.6,a,h),.0075,.006,'x',10)
    // Pressed aluminium posts, wide at the foot, drilled out for weight.
    const x=.43*s,foot=.115,root=z-.055
    const post=(t,a,v)=>{
      const wide=mix(foot,.074,v),zz=mix(root,z-.01,v)+a*wide,base=p.top(Math.min(p.tail-.01,root+a*foot),x)
      return [x+t*.0065,mix(base-.004,height+.004,v),zz]
    }
    loft(b,m.trim,[[-1,0],[-.92,.4],[-1,1],[1,1],[.92,.4],[1,0]],post,1)
    for(const v of [.2,.42,.62,.8])for(const t of [-1.18,1.18]){
      const [px,py,pz]=post(t,0,v)
      b.cyl(m.grille,[px,py,pz],.0245-.007*v,.0012,'x',18)
    }
    for(const a of [-.75,.75]){
      const [px,py,pz]=post(0,a,0)
      b.box(m.trim,[px,py+.006,pz],[.062,.007,.04],.002)
      for(const d of [-1,1])b.cyl(m.steel,[px+d*.022,py+.012,pz],.0065,.007,'y',6)
    }
  }
}
