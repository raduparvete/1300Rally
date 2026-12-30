import {mix,seq} from '../../dacia1300/extSurface.js'

const sides=[-1,1]
// The tubes around the crew. The hoop behind the seats comes with every 1100 in
// rally trim; these run forward along the pillars and back over the rear wheels.
export function coastaCage(b,m,p,tube){
  const pane=(s,t)=>{const [x,y,z]=p.windscreen(-1,.9,t,-.055);return [s*Math.abs(x),y,z]}
  for(const s of sides){
    const roof=z=>{const [x,y]=p.roof(z,.84);return [s*Math.abs(x),y-.041,z]}
    b.line(tube,[[s*.575,.37,-.63],[s*.582,.72,-.672],...[.03,.35,.7,.94].map(t=>pane(s,t)),roof(-.02),roof(.2),roof(.43)],.019,10,52)
    b.rod(tube,[s*.574,.43,-.62],[s*.578,.86,.45],.019,12)
    b.rod(tube,[s*.58,.76,-.668],[s*.576,.42,.46],.019,12)
    b.rod(m.rubber,[s*.5755,.62,-.147],[s*.578,.82,.351],.0265,12)
    b.box(tube,[s*.577,.594,-.193],[.012,.09,.1],.003)
    b.box(tube,[s*.574,.366,-.62],[.07,.006,.09],.002)
    // Stay from the top of the hoop to the shelf over the tank.
    const [x,y,z]=roof(.46)
    b.rod(tube,[x-s*.02,y-.012,z],[s*.47,.93,1.02],.019,12)
    b.box(tube,[s*.47,.921,1.02],[.08,.006,.1],.002)
    for(const [dx,dz] of [[-.027,-.036],[.027,-.036],[-.027,.036],[.027,.036]])b.cyl(m.steel,[s*.47+dx,.927,1.02+dz],.0065,.006,'y',8)
  }
  const [l,r]=sides.map(s=>pane(s,.95))
  b.line(tube,[l,[0,l[1]+.018,l[2]+.012],r],.0185,10,20)
  b.rod(tube,[-.58,.722,-.668],[.58,.722,-.668],.0185,12)
  // Bar for the shoulder belts, and one diagonal behind it.
  b.rod(tube,[-.578,.862,.462],[.578,.862,.462],.019,12)
  const [x,y,z]=p.roof(.46,.7)
  b.rod(tube,[Math.abs(x),y-.05,z],[-.57,.42,.49],.019,12)
}

// Bare metal behind the seats: the wall in front of the tank and the shelf.
export function bareRear(b,m,p,paint){
  const front=.721,shelf=.905
  const face=(u,t)=>[u*.55,mix(.378,shelf,t),front-.004*Math.cos(t*Math.PI*6)**8]
  b.grid(paint,seq(20,-1,1),seq(24),face)
  for(const s of sides)for(const t of [.1,.35,.6,.85]){const [x,y,z]=face(s*.93,t);b.cyl(m.steel,[x,y,z-.004],.0055,.004,'z',8)}
  b.grid(paint,28,6,(u,t)=>{
    const x=(u-.5)*1.2,to=p.windscreen(1,2*u-1,0)
    return [x,mix(shelf,to[1]-.03,t),mix(front,to[2]-.004,t)]
  })
}
