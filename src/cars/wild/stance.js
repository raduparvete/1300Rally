// Where the wheels stand and how far the bodywork reaches, in metres. Shared by
// the tyres on the road, the panels and the shadows. The Maxi's are close to a
// Renault 5 Maxi Turbo: 1.77 m wide on 16-inch wheels, wider at the back.
export const stance={
  maxi:{track:1.46,radius:.3,tyre:.215,rearTyre:.255,halfWidth:.885,
    frontArch:[.345,.315,.365,2.3],rearArch:[.36,.315,.365,2.3],
    // Outer faces of the box arches, front and rear.
    reach:[.866,.885],
    // The rear lid turns about the back edge of the roof: height, station.
    lidHinge:[1.236,1.045],lidTurn:1.15,engineAt:'middle'},
  // A Break let down on its springs, on 195/60 R13 tyres in place of 155 R13.
  // The rear doors reach into the arches, so the wings stay as they were and the
  // lower tyre is what leaves the springs their travel.
  lup:{track:1.32,radius:.282,tyre:.195,halfWidth:.818,drop:.03},
  // The pickup for the mountain: 1.82 m wide, 35 mm closer to the road, on the
  // same 235/40 R18 slicks with a cut tread at all four corners.
  varf:{track:1.55,radius:.313,tyre:.235,halfWidth:.91,drop:.035,
    frontArch:[.375,.345,.405,2.3],rearArch:[.375,.345,.405,2.3],reach:[.893,.905]},
  // The small one, 1.66 m wide. The rear doors end 20 mm ahead of the wheel
  // opening, so the box over it starts there with an upright face.
  coasta:{track:1.37,radius:.285,tyre:.19,rearTyre:.235,halfWidth:.83,drop:.025,
    frontArch:[.335,.3,.365,2.35],rearArch:[.313,.3,.365,2.6],reach:[.808,.83],
    // The engine cover never closes further than this, in radians.
    lidProp:.47}
}
// The Sport's engine and gearbox stand this much further back, in metres. The
// differential then lies on the rear axle and the pulleys behind the seats.
export const maxiShift=2.34

// The radiator of the Vârf stands behind the cab, tilted into the air that comes
// over the roof. Its middle, half width, height and lean.
export const bedRadiator={y:.94,z:.88,half:.4,height:.44,lean:.5}

// Opening in the bonnet of the Vârf, narrower towards the windscreen.
export const varfOutlet={long:[-1.94,-1.52],half:z=>{const t=Math.min(1,Math.max(0,(z+1.86)/.36));return .285-.06*t*t*(3-2*t)}}

// Cars with a stripped cabin and a cage. Gives the name of their fittings.
export const bareCabin=entry=>['maxi','varf','coasta'].includes(entry?.wild)?entry.wild:false
