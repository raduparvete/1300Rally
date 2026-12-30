import {field,nose,tailBand,tailSkirt,cast,topAt,archPoint,archRadius,hubs} from './shape.js'
import {through,spread} from './cut.js'

// Every shut line and outline of the right side, read off photographs of real
// cars and laid on the skin. Each line is drawn once and shared by the panels
// on both sides of it.
const rad=Math.PI/180
export const side=(z,y,f=field)=>cast(f,[.3,y,z],[1,0,0],0,.75)
export const above=(x,z)=>[x,topAt(x,z),z]
export const ahead=(x,y,f=field)=>cast(f,[x,y,-1.2],[0,0,-1],0,1.2)
export const behind=(x,y,f=field)=>cast(f,[x,y,1.3],[0,0,1],0,1.2)
// Seen from a point low in the middle of the roof: for lines close to its edge.
const eaves=(x,y,z)=>{
  const h=Math.min(1.2,topAt(.4,z)-.16),l=Math.hypot(x-.4,y-h)
  return cast(field,[.4,h,z],[(x-.4)/l,(y-h)/l,0],0,.7)
}
// Lines that meet share one corner point.
const pin=(list,first,last)=>[...(first?[first]:[list[0]]),...list.slice(1,-1),...(last?[last]:[list.at(-1)])]

export const windows={
  front:[[-.612,.931],[-.45,.9385],[-.2,.95],[.04,.9625],[.088,.9675],[.1005,.985],[.139,1.18],[.1845,1.39],[.182,1.4115],[.158,1.4165],[.05,1.4105],[-.05,1.4005],[-.129,1.387],[-.205,1.3645],[-.275,1.335],[-.419,1.2585],[-.542,1.1805],[-.597,1.134],[-.622,1.088],[-.634,1.045],[-.6405,.998],[-.6385,.952],[-.63,.936]],
  rear:[[.268,.981],[.5,.9935],[.8,1.0075],[.96,1.0115],[.9825,1.024],[.988,1.055],[.9975,1.15],[1.0,1.205],[.992,1.241],[.9685,1.277],[.89,1.344],[.806,1.4065],[.776,1.4255],[.735,1.4345],[.6,1.4395],[.42,1.4435],[.31,1.443],[.2935,1.4335],[.288,1.41],[.273,1.2],[.255,1.01],[.2555,.9885]]
}

let drawn
export function lines(){
  if(drawn)return drawn
  const on=(keys,lay,step)=>through(keys,lay,step)
  const arc=(end,from,to,d=0,step=.012)=>{
    const n=Math.max(2,Math.round(Math.abs(to-from)*rad*archRadius(end,(from+to)/2*rad)/step))
    return Array.from({length:n+1},(_,i)=>{const [z,y]=archPoint(end,(from+(to-from)*i/n)*rad,d);return side(z,y)})
  }
  const l=drawn={
    // Doors, as [z, y] from the side and [x, y, z] along the roof.
    doorFront:on([[-.838,.317],[-.85,.38],[-.862,.47],[-.869,.6],[-.87,.786],[-.857,.932],[-.846,1.0]],side).slice(0,-1)
      .concat(on([[.776,1.0,-.846],[.77,1.03,-.8415],[.752,1.0475,-.8375],[.7205,1.0555,-.834]],eaves)),
    doorTop:on([[.7205,1.0555,-.834],[.7135,1.119,-.75],[.697,1.199,-.634],[.6805,1.258,-.55],[.6575,1.317,-.457],[.6385,1.361,-.381],[.6215,1.401,-.3],[.6085,1.437,-.22],[.5985,1.468,-.13],[.594,1.485,-.03],[.5915,1.494,.1],[.5905,1.5,.256]],eaves),
    rearDoorTop:on([[.5905,1.5,.256],[.59,1.502,.45],[.5905,1.4985,.65],[.5975,1.491,.8]],eaves),
    centre:on([[.256,1.4965],[.222,1.291],[.182,1.037],[.14,.765],[.1285,.57],[.128,.317]],side),
    rearDoorBack:on([[.6,1.4895,.822],[.62,1.462,.88],[.64,1.42,.945],[.665,1.36,1.0],[.693,1.285,1.066],[.709,1.232,1.0965],[.722,1.18,1.1075],[.738,1.12,1.11]],eaves)
      .concat(on([[1.11,1.11],[1.1105,1.0],[1.1095,.869],[1.0985,.788],[1.066,.728],[1.013,.684],[.972,.64],[.937,.577],[.905,.5],[.878,.42],[.854,.358],[.828,.3265],[.785,.317]],side)),
    footFront:on([[-.838,.317],[.128,.317]],side,.02),
    footRear:on([[.128,.317],[.785,.317]],side,.02),
    sillSeam:on([[-.838,.317],[-.8385,.27],[-.838,.2285]],side),
    sillFoot:on([[-.838,.2285],[0,.2285],[1.0155,.2335]],side,.024),
    wingFoot:on([[-.838,.2285],[-.973,.2295]],side),
    // Wheel openings, from the sill over the top to the bumper.
    archFront:arc(-1,-12.7,115.5),
    archRear:arc(1,194,74),
    bumperArchFront:arc(-1,115.5,196,.0005),
    bumperArchRear:arc(1,74,-3,.0005),
    // Bonnet and lamps.
    wingTop:on([[.7205,-.834],[.7235,-.87],[.7255,-.91],[.7245,-.95],[.725,-1.0],[.7275,-1.06]],above),
    bonnetSide:on([[.7275,-1.06],[.7305,-1.2],[.728,-1.37],[.7245,-1.5],[.721,-1.62],[.7145,-1.71],[.7045,-1.787]],above),
    bonnetBack:on([[0,-1.188],[.17,-1.182],[.35,-1.168],[.48,-1.148],[.6,-1.116],[.68,-1.084],[.7275,-1.06]],above),
    lampTop:on([[.512,.768],[.53,.773],[.548,.778],[.567,.782],[.596,.7855],[.623,.788],[.658,.791],[.689,.7925],[.7045,.794]],ahead),
    grilleTop:on([[0,.782],[.164,.779],[.292,.775],[.405,.7715],[.465,.769],[.512,.768]],ahead),
    lampSide:[above(.7045,-1.787),...on([[.719,.794,-1.771],[.73,.792,-1.762],[.739,.787,-1.753],[.748,.781,-1.746],[.755,.773,-1.741],[.761,.764,-1.738],[.766,.751,-1.738],[.769,.737,-1.741],[.772,.718,-1.745],[.773,.7,-1.748],[.772,.682,-1.752],[.771,.664,-1.754],[.77,.645,-1.756],[.768,.633,-1.757]],(x,y,z)=>cast(field,[.45,.68,-1.55],(d=>d.map(v=>v/Math.hypot(...d)))([x-.45,y-.68,z+1.55]),0,.6))],
    bandSide:on([[-1.757,.633],[-1.715,.637],[-1.669,.6405],[-1.63,.6425],[-1.59,.644],[-1.542,.6455],[-1.4773,.6483]],side),
    // Screen, roof and rear window, seen from above.
    screenSide:on([[.7245,-.95],[.7255,-.91],[.7235,-.87],[.7205,-.834],[.7125,-.75],[.692,-.64],[.671,-.55],[.6505,-.46],[.6335,-.39],[.6225,-.345]],above),
    screenTop:on([[0,-.415],[.12,-.4145],[.28,-.4075],[.4,-.392],[.5,-.366],[.572,-.343],[.605,-.333],[.6225,-.345]],above),
    screenFoot:on([[0,-1.092],[.25,-1.086],[.42,-1.072],[.54,-1.045],[.64,-1.004],[.692,-.975],[.7245,-.95]],above),
    ditch:on([[.6225,-.345],[.606,-.3],[.588,-.24],[.573,-.15],[.565,-.03],[.561,.15],[.56,.45],[.561,.75],[.566,.95],[.58,1.05],[.601,1.112]],above),
    backTop:on([[0,1.127],[.2,1.1285],[.4,1.1275],[.52,1.122],[.601,1.112]],above),
    backSide:on([[.601,1.112],[.617,1.18],[.631,1.27],[.642,1.37],[.6495,1.47],[.6505,1.54],[.646,1.606]],above),
    lidFront:on([[0,1.708],[.12,1.7065],[.24,1.6965],[.37,1.6775],[.48,1.656],[.57,1.632],[.646,1.606]],above),
    lidSide:on([[.646,1.606],[.6395,1.645],[.633,1.7],[.625,1.775],[.618,1.85],[.613,1.915],[.609,1.958]],above)
      .concat(on([[.6065,1.0765],[.603,1.048],[.5965,1.008],[.587,.962],[.576,.912],[.5645,.862],[.553,.815],[.541,.775],[.5285,.741],[.514,.7115],[.4965,.69],[.473,.6765],[.44,.6705]],behind)),
    lidFoot:on([[.44,.6705],[.3,.6695],[0,.6715]],behind,.02),
    lampTopRear:on([[.6065,1.0765],[.625,1.0755],[.65,1.0745],[.672,1.0705],[.688,1.0625],[.6985,1.047]],behind),
    lampOuter:on([[.6985,1.047],[.7095,1.017],[.722,.975],[.736,.92],[.7465,.86],[.7535,.8],[.7565,.7305]],behind),
    lampFoot:on([[.7565,.7305],[.68,.7325],[.6,.7345],[.5265,.7365]],behind),
    bandSideRear:on([[.7565,.7305,1.94],[.785,.7272,1.86],[.8,.7222,1.78],[.818,.7185,1.7],[.829,.7138,1.613],[.845,.7015,1.55],[.858,.685,1.475],[.862,.672,1.42]],(x,y,z)=>cast(field,[.3,y,1.2],(d=>d.map(v=>v/Math.hypot(...d)))([x-.3,0,z-1.2]),0,.95)),
    flap:through([[1.25,.975],[1.333,.9715],[1.3625,.95],[1.3765,.9],[1.382,.861],[1.3685,.8435],[1.33,.839],[1.24,.8415],[1.2115,.853],[1.2025,.895],[1.206,.943],[1.2205,.968]],side,.011,true)
  }
  const corner={wing:l.doorFront.at(-1),roof:eaves(.5905,1.5,.256),rear:eaves(.6,1.4895,.822),lamp:l.bonnetSide.at(-1),band:l.lampSide.at(-1)}
  l.doorTop=pin(l.doorTop,corner.wing,corner.roof)
  l.rearDoorTop=pin(l.rearDoorTop,corner.roof,corner.rear)
  l.centre=pin(l.centre,corner.roof,l.footFront.at(-1))
  l.rearDoorBack=pin(l.rearDoorBack,corner.rear,l.footRear.at(-1))
  l.wingTop=pin(l.wingTop,corner.wing,l.bonnetSide[0])
  l.lampTop=pin(l.lampTop,l.grilleTop.at(-1),corner.lamp)
  l.bandSide=pin(l.bandSide,corner.band,l.archFront.at(-1))
  l.bandSideRear=pin(l.bandSideRear,l.lampOuter.at(-1),l.archRear.at(-1))
  l.lampFoot=pin(l.lampFoot,l.lampOuter.at(-1))
  l.windowFront=through(windows.front,side,.0115,true)
  l.windowRear=through(windows.rear,side,.0115,true)
  return l
}
