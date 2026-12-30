// The two moulded halves round the steering column, from the hub to the
// dash, where they grow into the fascia. In the wheel's own axes, with z
// towards the driver. Seen from outside and from the driver's seat.
export function columnCowl(family,depth){
  const square=family==='sport'||family==='pickup',n=square?5:3.2,size=family==='eleven'?.86:square?1.1:1
  // Distance behind the wheel, half width, half height, drop.
  const rows=[[.019,.02,.02,0],[.021,.033,.031,0],[.027,.039,.036,0],[.05,.044,.042,.002],[.095,.047,.047,.006],
    [depth*.62,.05,.054,.011],[depth*.86,.054,.062,.017],[depth+.012,.059,.071,.023],[depth+.07,.064,.08,.03]]
  const ring=([z,w,h,drop],a,d=0)=>{
    const c=Math.cos(a),s=Math.sin(a),r=(Math.abs(c)**n+Math.abs(s)**n)**(-1/n)
    return [(w*size+d)*r*c,(h*size+d)*r*s-drop,-z]
  }
  const seam=a=>rows.slice(2).map(row=>ring(row,a,.0004))
  const screws=[.075,.15].map(z=>[0,-.052*size-z*.06,-z])
  return {rows,ring,seam,screws}
}
