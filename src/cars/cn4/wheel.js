import {pi,mix} from '../dacia1300/extSurface.js'

// Silver plastic cover over the plain steel wheel, as on the car in Turda:
// eight round-ended ports open towards the rim, a dished face, a flat boss.
const ports=8,inner=.1125,outer=.1565
const dish=r=>{
  const t=Math.min(1,Math.max(0,(r-.04)/.075))
  return .0735+.0105*Math.sin(pi*.5*t)-.0095*Math.max(0,(r-.118)/.04)**1.7
}
export function coveredWheel(b,m,lathe){
  lathe(m.steel,[[-.064,.171],[.056,.174],[.067,.1745],[.0735,.171],[.0735,.167],[.067,.163]],64)
  // Outer ring, clipped over the edge of the rim.
  lathe(m.rim,[[.0665,.1722],[.0745,.1725],[.0785,.1702],[.0798,.1665],[.079,.1625],[.0765,.1588],[dish(outer)+.0002,outer]],72)
  lathe(m.grille,[[.053,.162],[.0525,.1]],48)
  lathe(m.rim,[[.0665,0],[.0855,0],[.0858,.0255],[.0846,.0325],[.081,.0355],[.0772,.0362],[.0745,.0385],[dish(.0425),.0425]],48)
  const step=pi/ports
  const half=r=>r<=inner?0:.0262*Math.max(0,1-((outer-r)/(outer-inner))**2.3)**.5
  const rows=[.0425,.055,.07,.085,.098,.107,inner,inner+.0004,inner+.0015,inner+.0035,inner+.007,inner+.012,inner+.019,inner+.027,inner+.036,outer]
  for(let i=0;i<ports;i++)for(const s of [-1,1]){
    const at=(r,offset,x)=>{const a=2*step*i+s*offset;return [x,r*Math.sin(a),r*Math.cos(a)]}
    const cols=s>0?[0,.04,.12,.3,.6,1]:[1,.6,.3,.12,.04,0]
    b.grid(m.rim,cols,rows,(v,r)=>{
      const edge=half(r)/r
      // The rim of each port is rolled inwards a little.
      const roll=r>inner?.0024*Math.max(0,1-v*(step-edge)*r/.0045)**2:0
      return at(r,mix(edge,step,v),dish(r)-roll)
    })
    const wall=rows.filter(r=>r>=inner)
    b.grid(m.rim,s>0?[1,0]:[0,1],wall,(v,r)=>at(r,half(r)/r,dish(r)-.0024-.0185*v))
  }
  b.cyl(m.rubber,[.077,-.139,.0615],.0042,.02,'x',9)
}
