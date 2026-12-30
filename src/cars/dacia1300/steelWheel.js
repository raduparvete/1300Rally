import {pi,seq,mix} from './extSurface.js'

// Spun cover and folded outer lip from the unnumbered 1970 saloon.
// The eight oval ports are openings in the dish, with a rolled edge
// and a dark brake drum recessed behind. X is outboard on both sides.
export function originalWheel(b,m,lathe){
  lathe(m.rim,[[-.064,.171],[.056,.174],[.069,.173],[.076,.168],
    [.077,.164],[.071,.159],[.065,.155],[.064,.149],[.067,.144],[.067,.136]],64)
  lathe(m.chrome,[[.068,.173],[.076,.172],[.079,.169],[.079,.165],[.076,.163]],64)
  pressedCentre(b,m,lathe)
}

// The dish with its hubcap. A wheel that is stretched to a wider tyre places
// every station itself, so that the cap keeps its shape.
export function pressedCentre(b,m,lathe,x=v=>v,stretch=1){
  lathe(m.steel,[[x(.042),.149],[x(.048),.136],[x(.047),.113],[x(.059),.101]],48)
  lathe(m.rim,[[x(.071),.112],[x(.073),.108],[x(.075),.104],[x(.075),.091],[x(.072),.081]],64)
  const outer=pi/8
  for(let i=0;i<8;i++){
    const a=2*outer*i
    const at=(theta,r,out)=>[x(out),r*Math.sin(theta+a),r*Math.cos(theta+a)]
    const rows=seq(12,-pi*.5,pi*.5)
    const ellipse=t=>.164*Math.pow(Math.max(0,Math.cos(t)),.54)
    for(const side of [-1,1]){
      b.grid(m.rim,6,rows,(v,t)=>{
        const k=Math.sin(t),r=.124+k*.012
        return at(side*mix(ellipse(t),outer,v),r,.069-.002*k-.005*(1-v)**6*(1-k**6))
      })
      b.grid(m.steel,1,rows,(v,t)=>{
        const k=Math.sin(t)
        return at(side*ellipse(t),.124+k*.012,.069-.002*k-.005*(1-k**6)-v*.023)
      })
    }
  }
  // Distinct rings catch the sky, the horizon and the road in succession.
  lathe(m.cap,[[x(.068),.095],[x(.074),.101],[x(.077),.103],[x(.081),.102],
    [x(.0818),.1],[x(.081),.097],[x(.079),.095],[x(.08),.091],
    [x(.083),.087],[x(.089),.079],[x(.096),.067],[x(.101),.054],
    [x(.104),.042],[x(.106),.033],[x(.109),.031],[x(.11),.029],[x(.11),.026],
    [x(.108),.025],[x(.108),.019],[x(.11),.014],[x(.111),0]],64)
  lathe(m.steel,[[x(.074),.104],[x(.078),.104],[x(.079),.103]],48)
  b.cyl(m.rubber,[x(.079),.089,.111],.0042,.024/stretch,'x',9)
  b.cyl(m.steel,[x(.092),.089,.111],.0048,.009/stretch,'x',9)
}
