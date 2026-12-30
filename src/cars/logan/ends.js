import {field,tailSkirt,cast} from './shape.js'

// What a lost bumper uncovers. At the back the vents and rails on the painted
// end of the body. At the front the steel beam, and the radiator between its
// tanks.
export const endWall=(x,y,z)=>Math.max(tailSkirt(x,y,z)+.075,field(x,y,z)+.05)
export const onWall=(x,y,d)=>[x,y,cast(endWall,[x,Math.max(.33,Math.min(.7,y)),1.5],[0,0,1],0,.8)[2]+d]
export const endAt={front:-2.016,rear:2.012}
export const endBow=x=>.18*x*x

const sides=[-1,1]
export function loganEnd(b,{front,rival,skin,dark,plate,steel,edge,wire,at,strip,bead,slot}){
  if(!front){
    const n=rival?1:2
    for(const s of sides){
      // Boot air leaves through flaps low in both corners.
      b.grid(plate,rival?1:2,[-1,-.86,.86,1],(u,v)=>at(s*(.573+(u-.5)*.1),.535+v*.043,Math.abs(v)===1?.001:.009))
      for(let i=0;i<n+1;i++){
        const y=.561-i*.052/n
        b.grid(dark,1,[[-.017,.0115],[.006,.018]],(u,[dy,d])=>at(s*(.573+(u-.5)*.084),y+dy,d))
      }
      slot(s*.228,.539,.047,.02,.004)
      if(!rival){
        b.cyl(wire,at(s*.105,.414,.003),.017,.007,'z',14)
        b.cyl(wire,at(s*.33,.414,.003),.011,.006,'z',12)
        for(let i=0;i<9;i++)b.cyl(edge,at(s*(.05+i*.071),.365,.0012),.0035,.0015,'z',7)
      }
    }
    // Reinforcement below the lock and the loom of the plate lamps.
    strip(plate,-.075,.075,[[.628,.0015],[.632,.007],[.655,.007],[.661,.0015]])
    if(!rival){
      for(const x of [-.045,.045])b.cyl(edge,at(x,.643,.009),.008,.006,'z',6)
      b.line(wire,[at(-.31,.575,.003),at(-.22,.583,.012),at(-.11,.587,.012),at(.02,.578,.011),at(.11,.587,.012)],.0042,16,7)
      for(const x of [-.11,.11])b.box(plate,at(x,.585,.015),[.03,.016,.018],.003)
    }
    return
  }
  // Radiator: fins between two plastic tanks, over the lower crossmember.
  for(const s of sides){
    strip(plate,0,s*.305,[[.33,.006],[.332,.01],[.702,.01],[.704,.006]])
    b.box(dark,at(s*.33,.516,.004),[.052,.4,.03])
    bead(s*.01,s*.62,.312,.014)
    // Stays from the rails up to the lamps.
    b.box(skin,at(s*.545,.525,-.006),[.056,.225,.022])
    strip(steel,0,s*.585,[[.462,.004],[.467,.04],[.488,.047],[.505,.036],[.522,.047],[.543,.04],[.548,.004]])
  }
  const rows=rival?5:11
  for(let i=0;i<rows;i++){
    const y=.35+(i+.5)*.345/rows
    strip(steel,-.3,.3,[[y-.0022,.0106],[y+.0022,.0128]])
  }
  if(rival)return
  for(const s of sides)for(const x of [.2,.41])slot(s*x,.505,.026,.009,.041)
  b.pipe(wire,[at(-.33,.68,.018),at(-.39,.69,.026),at(-.45,.665,.02),at(-.47,.61,.004)],.017,10,8)
  // Horn beside the left rail, washer bottle beside the right one.
  b.cyl(dark,at(-.43,.355,.026),.036,.022,'z',16)
  b.cyl(steel,at(-.43,.355,.039),.024,.006,'z',14)
  b.cyl(edge,at(-.43,.355,.044),.006,.006,'z',6)
}
