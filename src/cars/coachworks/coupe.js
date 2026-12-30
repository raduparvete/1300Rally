import {saloon,stamp,floor,shoulderDepth,bevel,tuck,panelY} from '../dacia1300/extBody.js'
import {mix,pi} from '../dacia1300/extSurface.js'

// The 1410 Sport was built from saloon shells: 201 mm came out between the
// wheels and the roof was lowered, while the wings, bonnet, boot and both
// ends stayed the same pressings. Each half keeps its distance to its own
// wheels, and the cut closes under the longer doors.
const half=.1005,reach=.72
export const saloonZ=z=>z+half*Math.sin(.5*pi*Math.max(-1,Math.min(1,z/reach)))
export const coupeZ=z=>z-Math.sign(z)*half
const cut=f=>(z,...a)=>f(saloonZ(z),...a)

export const shell={
  nose:coupeZ(-1.988),tail:coupeZ(saloon.tail),
  halfWidth:cut(saloon.halfWidth),belt:cut(saloon.belt),crease:cut(stamp),shoulder:cut(shoulderDepth),floor:cut(floor),
  bevel:cut(bevel),tuck:cut(tuck),top:(z,x)=>panelY(x,saloonZ(z))
}
// Rows of the pressing where the light turns: wrapped ends, wheels, posts.
const cuts=[0,.032,.146,.49,.768,1.23,1.75,2.3,2.8,3.28,3.64,3.86,3.945,1].map(d=>d===1?shell.tail:shell.nose+d)
export const stations=cuts.map(z=>[z,shell.halfWidth(z),shell.belt(z),shell.crease(z),shell.shoulder(z),shell.floor(z)])
