// Hard points in the wheelbase-centred frame used by all Dacia assemblies.
// The two pressings share their floor, door apertures and scuttle. The
// extra roof, third side lights, filler, rear panel and liftgate are unique
// to the Break. Side and rear proportions follow the preserved 1976 car.
export const breakTail=2.183
export const breakHinge=[0,1.392,1.714]
// Effective cabin limits after trim, listener [x,z], rear tyre [x,z].
// The roof panel and glass are sloped. This is a geometric approximation.
export const loadBay={front:-.805,back:1.984,width:1.347,listener:[-.32,.04],axle:[.656,1.2205]}
export const breakSweep=(x,y)=>-.046*x*x+.057*(Math.min(y,.79)-.74)-.23*Math.max(0,.405-y)
export const clusters={
  stop:[.6706,.632,breakTail+.043],
  tail:[.673,.573,breakTail+.041],
  reverse:[.387,.594,breakTail+.058]
}
export const breakLights=Object.fromEntries(Object.entries(clusters).map(([name,[x,y,z]])=>
  [name,[x,y,z+breakSweep(x,y)]]))
