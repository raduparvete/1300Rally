import {batch,mix,seq,smooth} from '../dacia1300/extSurface.js'
import {panelY} from '../dacia1300/extBody.js'

const sides=[-1,1]
const edge=[-1,-.974,-.906,-.743,-.4,0,.4,.743,.906,.974,1]

// Form each part on the bonnet's stamped crown. The same geometry is
// used on the outside, in the driver's near pass and on the flying lid.
function louvres(b,m,at,x,z,width,n,pitch,sweep=0){
  const pt=(u,t,h)=>at(x+u*width,z+t+u*sweep,h)
  const d=n*pitch+.019
  const corner=(u,t)=>Math.pow(u,8)*(.5-t)*.022+t*d
  b.grid(m.slats,edge,5,(u,t)=>pt(u,corner(u,t),.003))
  b.grid(m.grille,edge,4,(u,t)=>pt(.939*u,corner(u,t)*.934+d*.036,.0043))
  for(let i=0;i<n;i++){
    const a=.008+pitch*i
    const slot=(u,t,h)=>pt(u*.932,a+t*pitch,.004+h*pitch*(1-u**6))
    b.grid(m.slats,edge,[[0,0],[.27,.14],[.78,.41],[.85,.41],[.865,.337],[.301,.012]],
      (u,[t,h])=>slot(u,t,h))
    b.grid(m.grille,edge,1,(u,t)=>slot(u,.715,.32*t))
  }
  for(const s of sides)for(const t of [.014,d-.014])
    b.cyl(m.trim,pt(s*.915,t,.006),.0045,.004,'y',6)
}

// A leather tie and folded buckle on the 1100's front luggage cover.
// The engine and its cooling slots are at the opposite end of the car.
function strap(b,m,at,s){
  const point=(u,t,h=0)=>at(s*(.446+.019*u+.034*t),-1.687+.278*t,
    .004+.009*smooth((.5-Math.abs(t-.45))/.41)+h)
  const rows=seq(14)
  b.grid(m.slats,[-1,-.85,.85,1],rows,(u,t)=>point(u,t,.005*(1-u**6)))
  for(const u of sides){
    b.grid(m.grille,rows,[0,.004],(t,h)=>point(u,t,-h))
    b.rod(m.trim,point(1.38*u,.36,.011),point(1.38*u,.54,.011),.004)
  }
  for(const t of [.36,.54])b.rod(m.trim,point(-1.38,t,.012),point(1.38,t,.012),.005)
  for(const t of [.027,.093,.912,.973])b.cyl(m.trim,point(0,t,.006),.006,.005,'y',9)
  for(const t of [.62,.687,.75])b.cyl(m.grille,point(0,t,.005),.003,.002,'y',7)
  b.rod(m.trim,point(0,.35,.013),point(0,.505,.01),.0031,6)
}

// Rounded air guide with a recessed black throat, folded hem and a pair
// of sloped returns. Set the direction by the sign of the length.
function duct(b,m,at,x,z,w,length,height,sweep=0){
  const guide=(u,t,lift=1)=>at(x+u*w*(1-.185*t),z+length*t+u*sweep,
    .004+lift*height*(1-t*t)*(1-u**8))
  b.grid(m.slats,edge,9,(u,t)=>guide(u,t))
  b.grid(m.grille,edge,2,(u,v)=>guide(u,.059,v))
  b.grid(m.slats,edge,[0,1],(u,t)=>guide(u,0,1-.131*t))
  for(const s of sides){
    b.grid(m.slats,6,[-1,1],(t,u)=>at(x+w*s*(.992-.177*t)+u*.011,
      z+length*t+s*sweep,.004+.0014*(u+1)))
    for(const v of [.069,.757])b.cyl(m.trim,guide(s*.998,v),.006,.008,'y',6)
    b.rod(m.slats,guide(s*.363,.034,0),guide(s*.363,.034),.005,5)
  }
}

// Spring pin through a round plate, with its cross bar.
export function bonnetPin(b,m,at,x,z){
  b.cyl(m.grille,at(x,z,.002),.029,.008,'y',16)
  b.cyl(m.trim,at(x,z,.008),.024,.005,'y',16)
  b.cyl(m.slats,at(x,z,.014),.008,.014,'y',8)
  b.line(m.trim,[at(x+.012,z,.017),at(x-.032,z+.01,.018),at(x-.047,z,.017),
    at(x-.041,z-.012,.016),at(x-.006,z,.016)],.0024,4,10)
}

export function fittings(b,m,e,p){
  const at=(x,z,h)=>[x,(p?p.top(z,x):panelY(x,z))+h,z]
  if(e.gordini)return louvres(b,m,at,-.167,-1.318,.192,5,.042,-.023)
  if(p?.pickup&&!p.raid)return duct(b,m,at,0,-1.494,.229,.188,.055)
  for(const s of sides){
    if(p?.ims)louvres(b,m,at,.15*s,-1.347,.083,4,.034)
    else if(p?.eleven)strap(b,m,at,s)
    else if(p?.sport)duct(b,m,at,.438*s,-1.282,.088,-.281,.049,s*.043)
    else if(p?.logan){
      // Out of the radiator between the painted horns.
      louvres(b,m,at,.137*s,-1.79,.098,5,.036,s*.008)
      bonnetPin(b,m,at,.5*s,-1.815)
    }else if(p?.raid)louvres(b,m,at,.368*s,-1.67,.069,7,.037,s*.02)
    else if(e.estate)louvres(b,m,at,.3*s,-1.491,.095,6,.037)
    else if(e.works)duct(b,m,at,.438*s,-1.325,.109,-.278,.044,s*.031)
    else louvres(b,m,at,.538*s,-1.374,.064,4,.034)
    if(p?.sport)bonnetPin(b,m,at,.476*s,-1.674)
  }
}

export function cabinFittings(shell,m,entry,top){
  const b=batch('Bonnet fittings')
  fittings(b,{slats:m.graphite,trim:m.metal,grille:m.seam},entry)
  b.form(g=>{
    const a=g.attributes.position
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),z=a.getZ(i),lift=a.getY(i)-panelY(x,z)
      const [u,h,d]=top(x,(-.833-z)/1.153)
      a.setXYZ(i,u,h+lift,d)
    }
    g.computeVertexNormals()
  })
  shell.add(b.finish())
}
