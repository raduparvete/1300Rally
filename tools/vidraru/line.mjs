// Curves for the surveyed road. A line is a list of [x,z] one metre apart.
export function resample(line,step=1){
  const out=[line[0].slice()]
  let left=step
  for(let i=1;i<line.length;i++){
    let [ax,az]=line[i-1]
    const [bx,bz]=line[i]
    let d=Math.hypot(bx-ax,bz-az)
    while(d>=left){
      ax+=(bx-ax)*left/d;az+=(bz-az)*left/d;d-=left
      out.push([ax,az]);left=step
    }
    left-=d
  }
  return out
}
// Smallest bending that still follows the target: (W + D'SD) p = W target,
// where D takes second differences. Solved directly, five bands wide.
export function relax(target,weight,stiffness){
  const n=target.length,a=Float64Array.from(weight),b=new Float64Array(n),c=new Float64Array(n)
  for(let i=1;i<n-1;i++){
    const w=stiffness[i]
    a[i-1]+=w;a[i]+=4*w;a[i+1]+=w;b[i-1]-=2*w;b[i]-=2*w;c[i-1]+=w
  }
  const width=target[0].length,rhs=target.map((p,i)=>p.map(v=>v*weight[i]))
  const d=new Float64Array(n),l=new Float64Array(n),m=new Float64Array(n)
  for(let i=0;i<n;i++){
    d[i]=a[i]-(i>0?l[i-1]**2*d[i-1]:0)-(i>1?m[i-2]**2*d[i-2]:0)
    l[i]=(b[i]-(i>0?l[i-1]*m[i-1]*d[i-1]:0))/d[i]
    m[i]=c[i]/d[i]
  }
  for(let i=0;i<n;i++)for(let k=0;k<width;k++)rhs[i][k]-=(i>0?l[i-1]*rhs[i-1][k]:0)+(i>1?m[i-2]*rhs[i-2][k]:0)
  for(let i=n-1;i>=0;i--)for(let k=0;k<width;k++)
    rhs[i][k]=rhs[i][k]/d[i]-(i<n-1?l[i]*rhs[i+1][k]:0)-(i<n-2?m[i]*rhs[i+2][k]:0)
  return rhs
}
export function bearings(line){
  const out=[]
  for(let i=0;i<line.length-1;i++){
    let h=Math.atan2(line[i+1][0]-line[i][0],line[i][1]-line[i+1][1])
    if(i)h=out[i-1]+Math.atan2(Math.sin(h-out[i-1]),Math.cos(h-out[i-1]))
    out.push(h)
  }
  out.push(out.at(-1))
  return out
}
