// Compiles a surveyed centreline into the same one-metre points as the
// designed stages. The survey covers the untimed roads at both ends too.
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const degree=Math.PI/180

function numbers(text,Type){
  const raw=atob(text),bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  return new Type(bytes.buffer)
}
function blur(list,reach){
  const n=list.length,out=new Float64Array(n),weights=[]
  for(let k=0;k<=reach*2;k++)weights.push(Math.exp(-2*(k/reach)**2))
  for(let i=0;i<n;i++){
    let sum=0,total=0
    for(let k=-reach*2;k<=reach*2;k++){
      const j=i+k<0?0:i+k>=n?n-1:i+k,w=weights[k<0?-k:k]
      sum+=w*list[j];total+=w
    }
    out[i]=sum/total
  }
  return out
}

export function severityOf(radius){
  return radius<33?1:radius<43?2:radius<55?3:radius<78?4:radius<120?5:6
}

// Read the corners back from the finished line, as a crew writing notes on
// the recce would. Short kinks inside a longer bend belong to that bend.
function corners(bearing,turn,first,last){
  const runs=[]
  let run=null
  for(let i=first;i<=last;i++){
    const k=turn[i],side=Math.abs(k)>1/150?Math.sign(k):0
    if(run&&side!==run.side){
      if(!side&&i-run.to<9)continue
      runs.push(run);run=null
    }
    if(!side)continue
    if(!run)run={from:i,to:i,side}
    run.to=i
  }
  if(run)runs.push(run)
  return runs.flatMap(({from,to,side})=>{
    const delta=bearing[to]-bearing[from],len=to-from
    if(Math.abs(delta)<9*degree||len<5)return []
    // Rate the tightest point and say where it comes.
    let peak=0,at=from
    for(let i=from;i<=to;i++)if(Math.abs(turn[i])>peak){peak=Math.abs(turn[i]);at=i}
    const where=(at-from)/len,mean=Math.abs(delta)/len
    const modifier=len>26&&peak>1.7*mean?where>.6?'Tightens':where<.36?'Opens':'':''
    return [{s:from-first,len,apex:modifier==='Tightens'?.4:modifier?-.4:0,modifier,start:bearing[from],delta,
      radius:1/peak,dir:side>0?'right':'left',hairpin:Math.abs(delta)>=125*degree,severity:severityOf(1/peak)}]
  })
}

export function surveyedRoad(route){
  const {origin,lead,altitude}=route,length=route.length
  const bearing=Float64Array.from(numbers(route.bearings,Int16Array),v=>v/5000),n=bearing.length
  const heights=numbers(route.heights,Uint16Array)
  // Four-metre levels through a smooth curve, so the grade has no steps.
  const level=i=>{
    const u=Math.max(0,Math.min(heights.length-1,i/4)),k=Math.min(heights.length-2,Math.floor(u)),f=u-k
    const h=j=>heights[Math.max(0,Math.min(heights.length-1,j))]/100
    const [a,b,c,d]=[h(k-1),h(k),h(k+1),h(k+2)]
    return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
  }
  // How fast the heading turns at each point, from the four bearings around it.
  const turn=new Float64Array(n),along=i=>bearing[Math.max(0,Math.min(n-1,i))]
  for(let i=0;i<n;i++)turn[i]=.25*(along(i+1)+along(i)-along(i-1)-along(i-2))
  // Gravel bends lean into the corner. Paved streets are cambered for the
  // gutters and hardly bank at all. An open road has no streets.
  const paved=route.sections?route.sections.find(s=>s[2]!=='gravel')[0]+lead:Infinity
  const tilt=blur(turn.map((k,i)=>Math.max(-.066,Math.min(.066,-k*(1.2-.98*smooth((i-paved+18)/36))))),5)
  const points=[],base=level(lead)
  let [x,z]=origin
  for(let i=0;i<n;i++){
    // The stored bearing i leads from point i to point i+1.
    const heading=i?.5*(bearing[i-1]+bearing[i]):bearing[0]
    points.push({x,y:level(i)-base,z,s:i-lead,heading,slope:level(i+.5)-level(i-.5),bank:tilt[i],curvature:turn[i]})
    x+=Math.sin(bearing[i]);z-=Math.cos(bearing[i])
  }
  const room=route.room&&numbers(route.room,Uint8Array)
  return {
    altitude,length,points:points.slice(lead,lead+length+1),
    entry:points.slice(0,lead+1).reverse(),
    exit:points.slice(lead+length),
    notes:corners(bearing,turn,lead,lead+length),
    // Clear metres from the centreline to the first wall on either side.
    room:room&&function(s,side){
      const u=Math.max(0,Math.min(room.length/2-1.001,(s+lead)/2)),k=Math.floor(u),f=u-k,o=side>0?1:0
      return (room[2*k+o]*(1-f)+room[2*k+2+o]*f)/10
    }
  }
}
