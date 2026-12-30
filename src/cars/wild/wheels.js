import {seq,tau,mix} from '../dacia1300/extSurface.js'

// Moulds for a wheel of 290 mm radius and 155 mm width. The hub stretches them
// to the car, so the wider rear rims also get the deeper dish.
export function lowTyre(m,lathe){
  lathe(m.tire,[[-.066,.189],[-.078,.2],[-.083,.226],[-.077,.257],[-.066,.276],[-.056,.282],
    [.056,.282],[.066,.276],[.077,.257],[.083,.227],[.0825,.214],[.079,.2],[.07,.194]],64)
  lathe(m.tread,[[.077,.258],[.0805,.25],[.0805,.245],[.0785,.24]],48)
}

// Three-piece wheel: polished outer dish, cast centre bolted into it from the
// front, and five wheel nuts in a recess.
export function splitRim(b,m,lathe){
  lathe(m.grille,[[-.066,.188],[-.02,.182],[.004,.166],[.012,.15]],48)
  lathe(m.lip,[[.076,.2],[.082,.203],[.0862,.2032],[.0878,.2012],[.0872,.1985],[.0845,.195],[.0795,.189],[.071,.183],[.056,.1775],[.034,.172],[.02,.1655],[.0135,.157],[.0125,.1475]],72)
  lathe(m.rim,[[.0125,.1555],[.0185,.1545],[.0215,.1505],[.0215,.1415],[.0205,.1375],[.0145,.1345],[.002,.134]],60)
  for(let i=0;i<20;i++){
    const a=(i+.5)*tau/20
    b.cyl(m.lip,[.0232,.1462*Math.cos(a),.1462*Math.sin(a)],.0042,.005,'x',6)
  }
  // Ten flat spokes, waisted in the middle.
  const face=[[.004,-1],[.018,-1],[.0225,-.72],[.0225,.72],[.018,1],[.004,1]]
  const stations=[[.052,.0165,.004],[.068,.0142,.003],[.09,.0128,.0015],[.112,.0138,.0005],[.128,.017,0],[.139,.0225,-.0005]]
  for(let i=0;i<10;i++){
    const a=i*tau/10,c=Math.cos(a),q=Math.sin(a)
    b.grid(m.rim,stations,face,([r,w,lift],[x,u])=>[x+lift,r*c-w*u*q,r*q+w*u*c])
  }
  lathe(m.rim,[[-.004,.066],[.02,.0665],[.0255,.064],[.0265,.059],[.0225,.05],[.0125,.046],[.0125,.022]],48)
  for(let i=0;i<5;i++){
    const a=(i+.5)*tau/5,y=.0345*Math.cos(a),z=.0345*Math.sin(a)
    b.cyl(m.steel,[.0195,y,z],.0088,.016,'x',6)
    b.cyl(m.grille,[.0282,y,z],.0042,.002,'x',10)
  }
  lathe(m.lip,[[.012,.0225],[.026,.022],[.0295,.0195],[.0305,.0145],[.0285,.0]],32)
  b.cyl(m.rubber,[.045,.1735,0],.0036,.02,'x',8)
}

// One-piece cast wheel of the Vârf: seven pairs of slim spokes that run out to
// the edge of the rim, in one colour with a machined lip.
export function pairedSpokes(b,m,lathe){
  lathe(m.grille,[[-.066,.188],[-.022,.184],[-.01,.176],[-.004,.16]],48)
  lathe(m.rim,[[.0745,.2005],[.0725,.1955],[.066,.1905],[.05,.1865],[.03,.1845],[.006,.184]],72)
  lathe(m.lip,[[.0745,.2005],[.0805,.2035],[.0842,.203],[.0848,.2],[.082,.1965],[.0725,.1955]],72)
  const face=[[-.012,-1],[.006,-1],[.0115,-.62],[.0115,.62],[.006,1],[-.012,1]]
  // Distance from the hub, half width, how far the pair has parted, how far out.
  const stations=[[.046,.0085,.0095,.03],[.068,.0078,.0125,.037],[.1,.0072,.0175,.0435],[.135,.0074,.0235,.0495],[.165,.0082,.0285,.055],[.183,.0112,.0315,.0605],[.1905,.0145,.0325,.0615]]
  for(let i=0;i<7;i++)for(const s of [-1,1]){
    const a=i*tau/7,c=Math.cos(a),q=Math.sin(a)
    b.grid(m.rim,stations,face,([r,w,part,out],[x,u])=>{const t=s*part+u*w;return [out+x,r*c-t*q,r*q+t*c]})
  }
  lathe(m.rim,[[0,.056],[.03,.057],[.037,.0545],[.0395,.05],[.0385,.044],[.029,.0415],[.021,.0405],[.021,.02]],56)
  for(let i=0;i<5;i++){
    const a=(i+.5)*tau/5,y=.0305*Math.cos(a),z=.0305*Math.sin(a)
    b.cyl(m.red,[.0265,y,z],.0072,.018,'x',6)
    b.cyl(m.steel,[.0362,y,z],.0034,.002,'x',10)
  }
  lathe(m.lip,[[.018,.0195],[.033,.019],[.0365,.0165],[.037,.0125],[.036,0]],32)
  b.cyl(m.rubber,[.05,.1815,0],.0036,.02,'x',8)
}

// Cast magnesium, eight broad spokes with a rib down the middle. The road car's
// three wheel nuts stay.
export function magnesium(b,m,lathe){
  lathe(m.rim,[[-.064,.176],[-.04,.17],[-.01,.1635],[.004,.156],[.006,.147],[-.004,.142]],56)
  lathe(m.rim,[[.004,.156],[.03,.1605],[.054,.1625],[.0665,.1635]],64)
  lathe(m.lip,[[.058,.179],[.0695,.1785],[.0762,.174],[.0772,.1695],[.0735,.1655],[.0665,.1632]],72)
  const face=[[-.006,-1],[.011,-1],[.0145,-.8],[.0155,-.24],[.0225,-.13],[.0225,.13],[.0155,.24],[.0145,.8],[.011,1],[-.006,1]]
  const stations=[[.066,.0145,.0095],[.09,.0152,.0055],[.12,.0178,.002],[.14,.0215,-.001],[.1535,.0275,-.0045]]
  for(let i=0;i<8;i++){
    const a=(i+.5)*tau/8,c=Math.cos(a),q=Math.sin(a)
    b.grid(m.rim,stations,face,([r,w,out],[x,u])=>[out+x,r*c-w*u*q,r*q+w*u*c])
  }
  // The three nuts sit far apart, in a raised ring around the hub.
  lathe(m.rim,[[-.002,.081],[.022,.0805],[.0285,.0775],[.03,.073],[.03,.05],[.026,.046],[.02,.0445],[.02,.03]],56)
  lathe(m.lip,[[.016,.0315],[.03,.0305],[.034,.027],[.0345,.02],[.033,0]],32)
  for(let i=0;i<3;i++){
    const a=i*tau/3,y=.062*Math.cos(a),z=.062*Math.sin(a)
    b.cyl(m.steel,[.033,y,z],.0105,.014,'x',6)
    b.cyl(m.grille,[.0405,y,z],.0046,.002,'x',10)
  }
  b.cyl(m.rubber,[.052,.1625,0],.0036,.02,'x',8)
}
