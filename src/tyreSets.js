// Four sets of tyres. Friction peaks are for the standard Dacia on its own
// weight. Another car scales them by its figures for asphalt and gravel.
const mix=(a,b,t)=>a+(b-a)*t
export const tyreSets={
  road:{
    name:'Road',note:'Best on dry asphalt. Little bite in snow.',
    asphalt:.91,stone:.58,gravel:.59,mud:.32,packed:.19,loose:.13,slush:.36,ice:.07,
    verge:.93,drainage:1,snowStiffness:.86,iceFall:.42
  },
  gravel:{
    name:'Gravel',note:'Open tread for loose stones and mud.',
    asphalt:.84,stone:.55,gravel:.67,mud:.43,packed:.27,loose:.2,slush:.42,ice:.09,
    verge:1,drainage:.93,snowStiffness:.94,iceFall:.42
  },
  snow:{
    name:'Snow',note:'Soft, sipped tread. Steady on every winter surface.',
    asphalt:.79,stone:.56,gravel:.63,mud:.45,packed:.37,loose:.27,slush:.46,ice:.15,
    verge:1,drainage:.86,snowStiffness:1,iceFall:.36
  },
  studded:{
    name:'Studded',note:'Bites ice and packed snow. Skates on bare stone.',
    asphalt:.7,stone:.42,gravel:.61,mud:.46,packed:.5,loose:.32,slush:.44,ice:.4,
    verge:1.03,drainage:.97,snowStiffness:1.08,iceFall:.2
  }
}
export const tyreKeys=Object.keys(tyreSets)
export const stockTyre=track=>track?.winter?'snow':track?.surface==='gravel'?'gravel':'road'
// The usual tyre of a summer stage is the one modelled with the wheels.
export const treadLook=(track,set)=>!track?.winter&&set===stockTyre(track)?'works':set

// Peak friction on a mix of winter surfaces. Contact shares add up to one.
export function frictionOf(spec,set,c){
  const t=tyreSets[set],hard=spec.asphalt/.91,soft=spec.gravel/.67
  const wet=c.wet??1
  const bare=c.kind==='gravel'?t.gravel*soft:
    hard*(c.kind==='asphalt'?t.asphalt*(1-.2*wet):mix(t.asphalt*.93,t.stone,wet))
  return c.bare*bare+soft*(c.packed*t.packed+c.loose*t.loose+c.slush*t.slush+c.ice*t.ice+c.mud*t.mud)
}

// On the other stages a set scales the car's own grip. The usual set for
// the stage is the reference, so it leaves every figure exactly as it was.
export function treadFactors(track,set){
  const mine=tyreSets[set],usual=tyreSets[stockTyre(track)]
  return Object.freeze(Object.fromEntries(['asphalt','gravel','verge','drainage'].map(k=>[k,mine[k]/usual[k]])))
}
