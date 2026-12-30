// Plan view of the 1970 bonnet. The centre edge forms a shallow V,
// tightening as the press turns the leading end of each front wing.
// Offsets in metres. Shared by the sheet metal, optics and inside view.
export function noseSweep(x){
  const k=Math.max(0,Math.abs(x)-.626)
  return .02*x*x+.119*(Math.hypot(x,.11)-.11)-.031+1.79*k*k
}
export const noseSlope=x=>.04*x+.119*x/Math.hypot(x,.11)+Math.sign(x)*3.58*Math.max(0,Math.abs(x)-.626)
export const headlamp={offset:.551,height:.642,depth:-2.027}
export function headlampCentre(s){
  const {offset,height,depth}=headlamp
  const x=s*offset
  return [x,height,depth-.008+.072*x*x+.1*(.64-height)+noseSweep(x)]
}
export function formNose(geo){
  const {position,normal}=geo.attributes
  for(let i=0;i<position.count;i++){
    const z=position.getZ(i)
    if(z>=-1.583)continue
    const t=Math.min(1,(-z-1.583)/.389)
    const w=t*t*(3-2*t)
    const x=position.getX(i)
    const dz=noseSweep(x)
    const dx=noseSlope(x)
    const nz=normal.getZ(i)/(1-dz*6*t*(1-t)/.389)
    normal.setXYZ(i,normal.getX(i)-w*dx*nz,normal.getY(i),nz)
    position.setZ(i,z+w*dz)
  }
}
