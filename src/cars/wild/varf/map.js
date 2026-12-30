// The livery of the Vârf is a walker's map of the peak each car is named after:
// contour lines every 20 m with a heavier one every 100 m, drawn from a height
// field in the millimetres of the body. The field is invented, its summit has
// the published height of the mountain.
const foot=2040,step=20,cell=40
// Where the summit lies on the flanks and on the sheet of the bonnet and roof,
// how far its slopes reach, and the hills around it: position, reach, height.
const sheets={
  flank:{top:[655,905],reach:[1010,470],hills:[[-1480,860,470,300,.3],[1990,980,430,260,.36],[-460,240,560,190,.16]]},
  upper:{top:[-1560,-210],reach:[760,560],hills:[[-60,330,620,420,.42],[-1980,480,300,260,.24],[1500,-300,700,500,.3]]}
}
export function relief(e,z,y,place='flank'){
  const {top,reach,hills}=sheets[place],dz=(z-top[0])/reach[0],dy=(y-top[1])/reach[1]
  const turn=Math.atan2(dy,dz)+(e.id==='negoiu'?1.9:0)
  // Ridges run out from the summit, and the ground gets rougher lower down.
  const d=Math.hypot(dz,dy)*(1+.2*Math.sin(3*turn+.6)+.09*Math.sin(7*turn+2.1)),away=1-Math.exp(-4*d*d)
  let r=Math.exp(-1.15*d)
  for(const [a,b,w,h,k] of hills)r+=k*away*Math.exp(-(((z-a)/w)**2+((y-b)/h)**2))
  r+=.026*away*(Math.sin(z/143+1.7*Math.sin(y/121))+Math.sin(y/97-z/231))
  return foot+(e.peak-foot)*Math.min(1,r)
}

// Heights at the corners of a square grid.
function grid(e,z0,z1,y0,y1,place){
  const n=Math.round((z1-z0)/cell),k=Math.round((y1-y0)/cell),dz=(z1-z0)/n,dy=(y1-y0)/k
  const h=Array.from({length:k+1},(_,j)=>Array.from({length:n+1},(_,i)=>relief(e,z0+i*dz,y0+j*dy,place)))
  return {n,k,h,at:(i,j)=>[z0+i*dz,y0+j*dy]}
}
// Walk every contour line from cell to cell.
export function contours(e,z0,z1,y0,y1,place='flank'){
  const {n,k,h,at}=grid(e,z0,z1,y0,y1,place),lines=[]
  const high=Math.max(...h.flat())
  for(let level=Math.ceil(foot/step)*step;level<high;level+=step){
    const spots=new Map(),joins=new Map()
    // The crossing on one side of a cell, shared with its neighbour.
    const cross=(i,j,up)=>{
      const a=h[j][i],b=up?h[j+1][i]:h[j][i+1]
      if(a>level===b>level)return null
      const id=(j*(n+1)+i)*2+up
      if(!spots.has(id)){
        const t=(level-a)/(b-a)
        spots.set(id,at(i+(up?0:t),j+(up?t:0)))
      }
      return id
    }
    const join=(a,b)=>{for(const [p,q] of [[a,b],[b,a]])joins.set(p,[...(joins.get(p)||[]),q])}
    for(let j=0;j<k;j++)for(let i=0;i<n;i++){
      const ids=[cross(i,j,0),cross(i+1,j,1),cross(i,j+1,0),cross(i,j,1)].filter(q=>q!=null)
      if(ids.length===2)join(...ids)
      else if(ids.length===4){join(ids[0],ids[1]);join(ids[2],ids[3])}
    }
    const seen=new Set()
    const walk=start=>{
      const path=[start];seen.add(start)
      for(let q=start;;){
        const next=joins.get(q).find(x=>!seen.has(x))
        if(next==null)break
        seen.add(next);path.push(next);q=next
      }
      const closed=path.length>2&&joins.get(path.at(-1)).includes(start)
      lines.push({level,index:level%100===0,closed,points:path.map(q=>spots.get(q))})
    }
    for(const [q,ends] of joins)if(ends.length===1&&!seen.has(q))walk(q)
    for(const q of joins.keys())if(!seen.has(q))walk(q)
  }
  return lines
}
// The ground above a height as one path, cell by cell.
export function above(e,level,z0,z1,y0,y1,place='flank'){
  const {n,k,h,at}=grid(e,z0,z1,y0,y1,place),shapes=[]
  for(let j=0;j<k;j++)for(let i=0;i<n;i++){
    const ring=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],out=[]
    for(let q=0;q<4;q++){
      const [a,b]=[ring[q],ring[(q+1)%4]],u=h[a[1]][a[0]],v=h[b[1]][b[0]]
      if(u>level)out.push(at(...a))
      if(u>level!==v>level){const t=(level-u)/(v-u);out.push(at(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))}
    }
    if(out.length>2)shapes.push(out)
  }
  return shapes
}
export const summit=place=>sheets[place].top
