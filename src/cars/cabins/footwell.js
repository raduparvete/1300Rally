import {mix,seq,smooth} from '../dacia1300/extSurface.js'
import {apertures} from '../doors/pressings.js'
import {opening} from '../doors/trim.js'
import {dye} from './weave.js'

// Trimmed walls of the front footwell. They start at the weatherstrip of
// the front door, run forward over the wheel housing and close in front of
// the pedals, so no bare pressing shows below the dash.
const trimBoard=dye(0x1c1d20,.86),carpet=dye(0x1a1b1d,.95),bead=dye(0x101112,.8)
export function frontFootwell(b,form,p,{floor,wall,bare,shafts}){
  const board=bare||trimBoard
  const die=apertures(p),top=.985
  for(const s of [-1,1]){
    const {side}=opening(form,die,s,0)
    const start=t=>side(0,t,.121)
    const inner=p?.eleven?.6:.632
    b.grid(board,[0,.12,.3,.5,.7,.86,.95,1],seq(12,0,top),(v,t)=>{
      const [x,y,z]=start(t),depth=Math.min(z-.03,wall)
      // Straight along the kick panel, then a round corner to the wall.
      const forward=smooth(Math.min(1,v/.72)*.5)*2,inward=smooth((v-.55)/.45)
      return [mix(x,s*inner,inward),mix(floor-.01,y,(y-start(0)[1])/(start(1)[1]-start(0)[1])),mix(z,depth,Math.min(1,forward))]
    })
    b.line(bead,seq(12,.01,top).map(start),.0065,6,24)
  }
  // Where the wall stands behind the front edge of the door, its ends
  // sweep forward to the post.
  const post=opening(form,die,1,0).side(0,.5,.121)
  const ends=[-1,-.985,-.95,-.91,-.87,-.83].map(u=>u*(post[0]+.004))
  // The scuttle falls away to the sides. Stay below it where the wall sweeps
  // out in front of the screen.
  const low=.9-.045*(p?.eleven?1:0)
  b.grid(board,[...ends,...seq(8,-.52,.52),...ends.map(x=>-x).reverse()],[floor-.01,.5,.66,.8,.9],(x,y)=>
    [x,Math.min(y,mix(.9,low,smooth((Math.abs(x)/post[0]-.7)/.13))),mix(wall,Math.min(wall,post[2]-.012),smooth((Math.abs(x)/post[0]-.83)/.17))])
  // A cut mat runs up the toe board, underneath the pedal pads. Below the tunnel
  // of a 4×4 it leaves room for the shafts.
  for(const xs of bare?[]:shafts?[seq(5,-.62,-.095),seq(5,.095,.62)]:[seq(10,-.62,.62)])b.grid(carpet,xs,[0,.3,.6,.8,.92,1],(x,t)=>[x,floor+.004+.11*t**7,mix(wall+.16,wall+.004,t)])
}
