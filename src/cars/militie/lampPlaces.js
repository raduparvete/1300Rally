// Both layouts come from photographs. In 1974 one white tube crossed the roof
// above the centre posts, with a small lamp at each end and the loudspeaker
// between them. The later cars had one tall lamp in a tubular frame, with the
// loudspeaker on its right-hand side.
const small={r:.056,h:.128,base:[[.03,0],[.047,.006],[.066,.034],[.0685,.052],[.0665,.06],[.058,.062]],ribs:28}
const tall={r:.091,h:.186,base:[[.127,0],[.129,.012],[.118,.055],[.107,.103],[.1,.116],[.094,.12]],ribs:36}
export const layouts={
  2:{lamps:[[-.462,1.489,.236],[.462,1.489,.236]],horn:[.0,1.502,.236],type:small},
  1:{lamps:[[0,1.474,.115]],horn:[.355,1.524,.03],type:tall}
}
// Middle of each lens in the frame of the car. None on every other car.
export function lampCentres(entry){
  const layout=layouts[entry?.beacons]
  return layout?layout.lamps.map(([x,y,z])=>[x,y+layout.type.base.at(-1)[1]+layout.type.h*.5,z]):[]
}
