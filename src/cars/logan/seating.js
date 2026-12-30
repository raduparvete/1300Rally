// How the crew sits in the Logan, from the measured seats and column. It is a
// tall car: there is room for a grown driver under the roof, leaning back into
// the seat with the arms out to the wheel. The shared figures were drawn for the
// upright 1300, so everything above the hips is stretched and tipped to suit.
// Heights are those of the shared figure, before the seat's own offset.
const hip=.7,taller=.19,back=.13

export const column={centre:[-.394,.984,-.471],lean:-.428,radius:.17,thick:.0155}
// Where the hand meets the gear knob and the handbrake, on the finished car.
export const knob=[0,.778,-.51],brakeGrip=[-.012,.716,-.235]
export const arms=[.302,.284]

export const raise=y=>Math.max(0,y-hip)*taller
export const recline=y=>Math.max(0,y-hip)*back
// Crown and depth of the helmets against the shared figure, for the roof.
export const headroom=raise(1.23)

export function sit(g){
  const p=g.attributes.position,n=g.attributes.normal,k=1+taller
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)
    if(y<=hip)continue
    p.setY(i,y+raise(y))
    p.setZ(i,p.getZ(i)+recline(y))
    if(!n)continue
    const u=n.getX(i),v=(n.getY(i)-back*n.getZ(i))/k,w=n.getZ(i),l=Math.hypot(u,v,w)||1
    n.setXYZ(i,u/l,v/l,w/l)
  }
  return g
}
