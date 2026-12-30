// Two corners of the Clock Tower on the side of the citadel, and its depth
// towards the lower town.
export const west=[251.4,-1172.75],north=[262.5,-1181.15],deep=8.8
export const foot=3250
export function belfry(track){
  const dx=north[0]-west[0],dz=north[1]-west[1],l=Math.hypot(dx,dz)
  return {x:(west[0]+north[0]-dz/l*deep)/2,y:track.sample(foot).y+30,z:(west[1]+north[1]+dx/l*deep)/2}
}

// It keeps one time for its dials and its bell. A stage starts at
// twenty-five past four and the clock runs with the weather.
const start=16*60+25,gap=2.45
export const towerMinutes=clock=>start+clock/60

// The bell gives one stroke for every quarter of the hour. Returns the clock
// times of the strokes after `from`, up to and including `to`.
export function towerStrokes(from,to){
  const list=[]
  for(let q=Math.floor((towerMinutes(from)-1)/15);q<=towerMinutes(to)/15;q++){
    const at=(q*15-start)*60
    for(let i=0;i<=(q+3)%4;i++){
      const t=at+i*gap
      if(from<t&&t<=to&&t>=0)list.push(t)
    }
  }
  return list
}
