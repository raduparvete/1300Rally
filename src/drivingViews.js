// Both onboard cameras look through the same cabin, glass and mirrors.
// Effects and audio use the interior mix for either driver's position.
export const views=['Cockpit','Hood','Chase','Shoulder']
export const shoulderView=3
export const insideMode=mode=>mode===shoulderView?0:mode

// Keep the lens and cabin steady at rest. Fade motion back in smoothly
// over the first few km/h, in either direction, without gating impacts.
export function rollingMotion(speed=0){
  const t=Math.min(1,Math.max(0,(Math.abs(speed)-.4)/6))
  return t*t*(3-2*t)
}

export function selectView(code,current){
  if(code==='KeyC')return (current+1)%views.length
  if(/^Digit[1-4]$/.test(code))return +code.at(-1)-1
  return null
}

// The shoulder mount is fixed to the cage behind the driver. Place both
// the road and the near pass from its optical centre in car coordinates.
export const mount=Object.freeze({
  x:.347,y:.046,z:.516,
  pitch:.111,yaw:-.018,fov:56.2
})

// Sit just inboard of the column with a clear view over the top of the rim.
export const driverEye=Object.freeze({x:-.034,y:.01,z:.117,pitch:.078})

// Offsets from the saloon seat rails. Use the same hard points for the crew,
// the moving trim shadow map, the road pass and the rear-facing camera.
const perches={
  hipster:{driver:[0,.015,.03],rear:[1.22,.46],deck:[1.085,1.47]},
  m461:{driver:[0,.294,.051],rear:[1.568,.467],deck:[1.294,2.112]},
  standard:{driver:[0,0,0],rear:[1.175,.416],deck:[1.079,2.088]},
  sport:{driver:[0,-.084,.096],rear:[1.126,.489],deck:[1.089,2.171]},
  eleven:{driver:[.021,-.029,.021],rear:[1.169,.432],deck:[1.068,2.128]},
  // Seats, column and eye point of the Logan are measured, each on its own.
  // Its wheel stands further from the seat than in the upright saloon.
  logan:{driver:[-.05,.003,-.11],origin:[-.39,1.245,-.117],rear:[1.232,.36],deck:[1.166,2.128]},
  pickup:{driver:[0,.09,-.116],rear:[1.264,.131],deck:[1.264,2.526],
    rail:{...mount,x:.377,z:.378,pitch:.122,yaw:.011,fov:64.5}}
}
for(const p of Object.values(perches)){
  p.rail??=mount
  const [x,y,z]=p.driver
  p.origin??=[x-.34,1.245+y,.04+z]
}
export const perch=key=>perches[key]??perches.standard
