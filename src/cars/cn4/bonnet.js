const clamp=n=>Math.min(1,Math.max(0,n)),smooth=n=>clamp(n)**2*(3-2*clamp(n))

// The later bonnet has no narrow spine. A wide plateau starts at both ends of
// the scuttle, narrows forwards and fades into the rolled nose.
const start=.707,shut=.889
const edge=z=>start-.27*clamp((-z-1)/.7)
export function plateau(z,u){
  return .0125*smooth((-z-.935)/.17)*smooth((z+1.86)/.42)*(1-smooth((Math.abs(u)-edge(z)+.038)/.076))
}
// Let the columns of the sheet run along the shoulders of that plateau. A
// crease that crosses them at an angle would catch the light in steps.
export function alongPlateau(z,u){
  const a=Math.abs(u)
  if(a>=shut)return u
  const e=edge(z),turned=a<start?a*e/start:e+(shut-e)*(a-start)/(shut-start)
  return Math.sign(u)*(a+(turned-a)*smooth((z+1.94)/.2))
}
const spine=(z,a)=>.0095*smooth((-z-.91)/.14)*smooth((z+1.93)/.11)*(1-smooth((a-.083)/.023))
// It also turns down further over the grille than the first one did.
const roll=(z,a)=>.021*(1-Math.sqrt(1-clamp(1-(z+1.988)/.135)**2))*(1-a**10)
export const laterBonnet=(z,u)=>z<0?plateau(z,u)-spine(z,Math.abs(u))-roll(z,Math.abs(u)):0
