const {min,max,sqrt}=Math

// Triangles over a cloud of points, each circle round a triangle being empty.
export function delaunay(points){
  const n=points.length
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
  for(const [x,y] of points){x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y)}
  const size=max(x1-x0,y1-y0)||1,cx=(x0+x1)/2,cy=(y0+y1)/2
  const X=new Float64Array(n+3),Y=new Float64Array(n+3)
  points.forEach(([x,y],i)=>{X[i]=x;Y[i]=y})
  X[n]=cx-90*size;Y[n]=cy-50*size;X[n+1]=cx+90*size;Y[n+1]=cy-50*size;X[n+2]=cx;Y[n+2]=cy+90*size
  const V=[n,n+1,n+2],N=[-1,-1,-1],spare=[],mark=[0]
  const inside=(t,x,y)=>{
    const a=V[3*t],b=V[3*t+1],c=V[3*t+2]
    const ax=X[a]-x,ay=Y[a]-y,bx=X[b]-x,by=Y[b]-y,cx=X[c]-x,cy=Y[c]-y
    return (ax*ax+ay*ay)*(bx*cy-cx*by)-(bx*bx+by*by)*(ax*cy-cx*ay)+(cx*cx+cy*cy)*(ax*by-bx*ay)>0
  }
  // Neighbours in the list are neighbours on the sheet: each search is short.
  const strips=max(1,Math.round(sqrt(n/3))),strip=i=>min(strips-1,Math.floor((Y[i]-y0)/(y1-y0||1)*strips))
  const order=points.map((_,i)=>i).sort((a,b)=>strip(a)-strip(b)||(strip(a)&1?X[b]-X[a]:X[a]-X[b]))
  let last=0,stamp=0
  for(const i of order){
    const x=X[i],y=Y[i]
    let t=last,steps=0
    search:for(;steps<4*n+50;steps++){
      for(let k=0;k<3;k++){
        const e=(k+steps)%3,a=V[3*t+e],b=V[3*t+(e+1)%3]
        if((X[b]-X[a])*(y-Y[a])-(Y[b]-Y[a])*(x-X[a])<0){t=N[3*t+e];continue search}
      }
      break
    }
    stamp++
    const hole=[t],rim=[]
    mark[t]=stamp
    for(let h=0;h<hole.length;h++){
      const u=hole[h]
      for(let e=0;e<3;e++){
        const w=N[3*u+e]
        if(w>=0&&mark[w]===stamp)continue
        if(w>=0&&inside(w,x,y)){mark[w]=stamp;hole.push(w)}
        else rim.push(V[3*u+e],V[3*u+(e+1)%3],w)
      }
    }
    const from=new Map()
    spare.push(...hole)
    const fresh=[]
    for(let r=0;r<rim.length;r+=3){
      const a=rim[r],b=rim[r+1],w=rim[r+2],q=spare.length?spare.pop():V.length/3
      V[3*q]=a;V[3*q+1]=b;V[3*q+2]=i
      N[3*q]=w;N[3*q+1]=N[3*q+2]=-1
      mark[q]=0
      if(w>=0)for(let e=0;e<3;e++)if(V[3*w+e]===b&&V[3*w+(e+1)%3]===a)N[3*w+e]=q
      from.set(a,q)
      fresh.push(q)
    }
    for(const q of fresh){
      const next=from.get(V[3*q+1])
      N[3*q+1]=next
      N[3*next+2]=q
    }
    last=fresh[0]
  }
  for(const t of spare)V[3*t]=-1
  return {V,N,X,Y,n}
}

// Keep the triangles inside the loops. Crossing a loop switches sides.
export function trim({V,N,n},rims){
  const wall=new Set()
  for(const [a,b] of rims)wall.add(a*n+b).add(b*n+a)
  const count=V.length/3,state=new Int8Array(count).fill(-1),stack=[],found=new Set()
  for(let t=0;t<count;t++)if(V[3*t]>=0&&(V[3*t]>=n||V[3*t+1]>=n||V[3*t+2]>=n)){state[t]=0;stack.push(t);break}
  while(stack.length){
    const t=stack.pop()
    for(let e=0;e<3;e++){
      const w=N[3*t+e],a=V[3*t+e],b=V[3*t+(e+1)%3],edge=a<n&&b<n&&wall.has(a*n+b)
      if(edge)found.add(min(a,b)*n+max(a,b))
      if(w<0||state[w]>=0)continue
      state[w]=edge?1-state[t]:state[t]
      stack.push(w)
    }
  }
  const index=[]
  for(let t=0;t<count;t++)if(state[t]===1)index.push(V[3*t],V[3*t+1],V[3*t+2])
  return {index,state,missing:rims.filter(([a,b])=>!found.has(min(a,b)*n+max(a,b)))}
}
