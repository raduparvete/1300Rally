import {finish,shade} from './masonry.js'

// One straight wall seen from outside. u runs along it from the first corner,
// y is a height in the world and out the distance in front of its face.
export class Wall{
  constructor(o,a,b,ground,seed=0,fine=o){
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1
    Object.assign(this,{o,fine,a,b,length:l,seed,ex:dx/l,ez:dz/l,nx:dz/l,nz:-dx/l})
    this.normal=[this.nx,0,this.nz]
    this.eave=Infinity
    // The ground beside the wall, sampled every few metres.
    const n=Math.max(1,Math.ceil(l/3.4))
    this.foot=Array.from({length:n+1},(_,i)=>ground(a[0]+dx*i/n+this.nx*.12,a[1]+dz*i/n+this.nz*.12))
    this.low=Math.min(...this.foot);this.high=Math.max(...this.foot)
  }
  at(u,y,out=0){return [this.a[0]+this.ex*u+this.nx*out,y,this.a[1]+this.ez*u+this.nz*out]}
  ground(u){
    const n=this.foot.length-1,k=Math.max(0,Math.min(n-1e-6,u/this.length*n)),i=Math.floor(k)
    return this.foot[i]+(this.foot[i+1]-this.foot[i])*(k-i)
  }
  skin(u,y){return [u+this.seed*37.1,y]}
  // A rectangle in the plane of the wall.
  flat(u0,y0,u1,y1,out,kind,tint,o={}){
    if(u1-u0<.004||y1-y0<.004)return
    // A row just below the eaves carries their shade.
    if(y1>this.eave-.02&&y0<this.eave-1.4&&!o.fine){
      this.flat(u0,y0,u1,y1-1.2,out,kind,tint,o)
      y0=y1-1.2
    }
    this.shape([[u0,y0],[u1,y0],[u1,y1],[u0,y1]],out,kind,tint,o)
  }
  // The same for any polygon given as [u,y] pairs.
  shape(points,out,kind,tint,o={}){
    ;(o.fine?this.fine:this.o).face(points.map(q=>this.at(q[0],q[1],out)),this.normal,points.map(q=>this.skin(q[0],q[1])),kind,tint,
      {...o,h:points.map(q=>q[1]-this.ground(q[0])),glow:points.map(q=>q[1]>this.eave+.05?1:(this.eave-q[1])/20)})
  }
  // A face that leads from the wall inwards or outwards along two points.
  edge([u0,y0],[u1,y1],near,far,normal,kind,tint,o={}){
    const n=[this.ex*normal[0],normal[1],this.ez*normal[0]],l=Math.hypot(u1-u0,y1-y0),d=Math.abs(near-far)
    const h=y=>y-this.ground(u0)
    ;(o.fine?this.fine:this.o).face([this.at(u0,y0,near),this.at(u1,y1,near),this.at(u1,y1,far),this.at(u0,y0,far)],n,
      [[u0,y0],[u0+l,y0],[u0+l,y0+d],[u0,y0+d]],kind,tint,{...o,h:[h(y0),h(y1),h(y1),h(y0)]})
  }
  // A moulding: a bar that stands proud of the wall.
  bar(u0,u1,y0,y1,near,far,kind,tint,{snow=0,ends=true,under=true,decay=.12,fine=true}={}){
    const o={fine,decay}
    this.flat(u0,y0,u1,y1,far,kind,tint,o)
    this.edge([u0,y1],[u1,y1],near,far,[0,1],kind,tint,{...o,snow})
    if(under)this.edge([u0,y0],[u1,y0],near,far,[0,-1],kind,tint,o)
    if(ends){
      this.edge([u0,y0],[u0,y1],near,far,[-1,0],kind,tint,o)
      this.edge([u1,y0],[u1,y1],near,far,[1,0],kind,tint,o)
    }
  }
  // Snow lying on a ledge, deepest against the wall.
  drift(u0,u1,y,near,far,depth){
    const f=this.fine,h=y-this.ground((u0+u1)/2),o={h,snow:1},lip=far+.018,front=depth*.36
    const P=(u,k,out)=>this.at(u,y+k,out),d=(depth-front)/(far-near||1),l=Math.hypot(d,1)
    f.face([P(u0,0,lip),P(u1,0,lip),P(u1,front,lip),P(u0,front,lip)],this.normal,[[u0,0],[u1,0],[u1,1],[u0,1]],finish.snow,0xffffff,o)
    f.face([P(u0,front,lip),P(u1,front,lip),P(u1,depth,near),P(u0,depth,near)],[this.nx*d/l,1/l,this.nz*d/l],[[u0,0],[u1,0],[u1,1],[u0,1]],finish.snow,0xffffff,o)
    for(const [u,s] of [[u0,-1],[u1,1]])
      f.face([P(u,0,near),P(u,0,lip),P(u,front,lip),P(u,depth,near)],[this.ex*s,0,this.ez*s],[[0,0],[1,0],[1,1],[0,1]],finish.snow,0xffffff,o)
  }
  // Points round the top of an opening from its left spring to its right.
  arc(q,grow=0){
    if(q.curve){
      if(!grow)return q.curve
      const c=(q.u0+q.u1)/2,y=Math.min(q.curve[0][1],q.curve.at(-1)[1])
      return q.curve.map(([u,v],i,p)=>{
        const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1
        return i===0||i===p.length-1?[u+Math.sign(u-c)*grow,v]:[u-dy/l*grow,v+dx/l*grow]
      })
    }
    const n=q.arch>.4?12:8,c=(q.u0+q.u1)/2,a=(q.u1-q.u0)/2+grow,b=q.arch+grow,y=q.y1-q.arch
    return Array.from({length:n+1},(_,i)=>{
      const t=Math.PI*(1-i/n),k=q.point?1-Math.abs(Math.cos(t))**1.55:Math.sin(t)
      return [c+a*Math.cos(t),y+b*k]
    })
  }

  // The wall itself with every opening cut out of it, and all that belongs
  // to an opening: reveals, leaves, surround, sill and the snow on it.
  //   {u0,u1,y0,y1,kind,tint,glow,deep,arch,trim,wide,proud,sill,hood,shutters}
  build(base,top,kind,tint,openings=[],{decay=.2,plane=0}={}){
    const us=new Set([0,this.length]),ys=new Set([base,top])
    for(const q of openings){us.add(q.u0);us.add(q.u1);ys.add(q.y0);ys.add(q.y1)}
    // Follow a sloping street closely where the wall meets it.
    if(this.high-this.low>.5&&this.high+.6<top)ys.add(this.high+.05)
    const xs=[...us].sort((a,b)=>a-b),rows=[...ys].filter(y=>y>=base&&y<=top).sort((a,b)=>a-b)
    for(let j=1;j<rows.length;j++){
      const y0=rows[j-1],y1=rows[j],mid=(y0+y1)/2
      if(y1-y0<.004)continue
      const cut=openings.filter(q=>q.y0<mid&&q.y1>mid)
      if(!cut.length&&!openings.some(q=>Math.abs(q.y0-y1)<.01||Math.abs(q.y1-y0)<.01)){
        this.flat(0,y0,this.length,y1,plane,kind,tint,{decay})
        continue
      }
      for(let i=1;i<xs.length;i++){
        const u=(xs[i-1]+xs[i])/2
        if(!cut.some(q=>q.u0<u&&q.u1>u))this.flat(xs[i-1],y0,xs[i],y1,plane,kind,tint,{decay})
      }
    }
    for(const q of openings)this.opening(q,kind,tint,{decay,plane})
  }
  opening(q,kind,tint,{decay=.2,plane=0}={}){
    const {u0,u1,y0,y1}=q,deep=plane-(q.deep??.16),trim=q.trim??tint,wide=q.wide??0
    const proud=wide?plane+(q.proud??.035):plane,o={decay:decay*.6},inner=shade(tint,.86)
    const p=q.arch||q.curve?this.arc(q):null
    const left=p?p[0][1]:y1,right=p?p.at(-1)[1]:y1
    if(q.blind){
      this.flat(u0,y0,u1,y1,deep,q.kind??kind,q.tint??shade(tint,.8),{decay})
      this.edge([u0,y0],[u1,y0],deep,proud,[0,1],kind,inner,{...o,snow:.9})
    }else if(!q.open){
      const w=u1-u0,h=y1-y0
      if(q.gate)this.flat(u0,y0,u1,y1,deep,finish.gate,q.tint,{decay:.2})
      else this.o.joinery([this.at(u1,y0,deep),this.at(u0,y0,deep),this.at(u0,y1,deep),this.at(u1,y1,deep)],
        this.normal,q.kind??finish.casement,q.tint??0xd8d2c4,w,h,q.seed??.5,q.glow??0)
      this.edge([u0,y0],[u1,y0],deep,proud,[0,1],kind,inner,o)
    }
    if(!q.curve){
      this.edge([u0,y0],[u0,left],deep,proud,[1,0],kind,inner,o)
      this.edge([u1,y0],[u1,right],deep,proud,[-1,0],kind,inner,o)
    }
    if(!p)this.edge([u0,y1],[u1,y1],deep,proud,[0,-1],kind,inner,o)
    else{
      const c=p.reduce((m,q,i)=>q[1]>p[m][1]?i:m,0)
      this.shape([[u0,y1],...p.slice(0,c+1)],plane,kind,tint,{decay})
      this.shape([[u1,y1],...p.slice(c).reverse()],plane,kind,tint,{decay})
      if(!q.curve)for(let i=1;i<p.length;i++){
        const a=p[i-1],b=p[i],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1
        this.edge(a,b,deep,proud,[dy/l,-dx/l],kind,inner,o)
      }
    }
    if(wide){
      const t={fine:true,decay:.1},foot=q.sill?y0:q.foot??y0
      const face=q.stone??finish.smooth
      this.flat(u0-wide,foot,u0,left,proud,face,trim,t)
      this.flat(u1,foot,u1+wide,right,proud,face,trim,t)
      this.edge([u0-wide,foot],[u0-wide,left],plane,proud,[-1,0],face,trim,t)
      this.edge([u1+wide,foot],[u1+wide,right],plane,proud,[1,0],face,trim,t)
      if(!p){
        this.flat(u0-wide,y1,u1+wide,y1+wide,proud,finish.smooth,trim,t)
        this.edge([u0-wide,y1+wide],[u1+wide,y1+wide],plane,proud,[0,1],finish.smooth,trim,{...t,snow:.7})
      }else{
        const r=this.arc(q,wide)
        for(let i=1;i<p.length;i++){
          this.shape([p[i-1],p[i],r[i],r[i-1]],proud,face,trim,t)
          const a=r[i-1],b=r[i],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1
          this.edge(a,b,plane,proud,[-dy/l,dx/l],face,trim,t)
        }
      }
      if(q.key){
        const c=(u0+u1)/2
        this.bar(c-.11,c+.11,y1-.04,y1+wide+.09,plane,proud+.05,finish.smooth,trim,{snow:.6})
      }
    }
    if(q.sill){
      const far=plane+.11+(wide?.03:0),k=wide+.05
      this.bar(u0-k,u1+k,y0-.075,y0,plane-.01,far,finish.smooth,q.sillTint??trim,{snow:1})
      if(q.snow)this.drift(u0-k+.02,u1+k-.02,y0,deep+.03,far-.01,.05+.08*q.snow)
    }
    if(q.hood){
      const y=y1+wide+.11
      this.bar(u0-wide-.07,u1+wide+.07,y,y+.07,plane,plane+.13,finish.smooth,trim,{snow:1})
      this.bar(u0-wide-.03,u1+wide+.03,y-.06,y,plane,plane+.075,finish.smooth,trim)
      if(q.snow)this.drift(u0-wide-.05,u1+wide+.05,y+.07,plane,plane+.12,.05+.08*q.snow)
    }
    if(q.shutters){
      // Each leaf stands folded back against the wall beside the window.
      const w=Math.min((u1-u0)/2,.62),gap=wide+.03
      for(const [x0,x1] of [[u0-gap-w,u0-gap],[u1+gap,u1+gap+w]]){
        this.fine.joinery([this.at(x1,y0,plane+.075),this.at(x0,y0,plane+.075),this.at(x0,y1,plane+.075),this.at(x1,y1,plane+.075)],
          this.normal,finish.shutter,q.shutters,w,y1-y0,q.seed??.5)
        this.edge([x0,y0],[x0,y1],plane+.03,plane+.075,[-1,0],finish.smooth,q.shutters,{fine:true})
        this.edge([x1,y0],[x1,y1],plane+.03,plane+.075,[1,0],finish.smooth,q.shutters,{fine:true})
        this.edge([x0,y1],[x1,y1],plane+.03,plane+.075,[0,1],finish.smooth,q.shutters,{fine:true,snow:1})
      }
    }
  }
  // Dressed corner stones, long and short in turn.
  quoins(y0,y1,tint,ends=[true,true]){
    let k=0
    for(let y=y0;y<y1-.12;y+=.36,k++){
      const w=k&1?.3:.46,top=Math.min(y1,y+.335)
      if(ends[0])this.bar(0,w,y,top,0,.03,finish.smooth,tint,{ends:true,under:false})
      if(ends[1])this.bar(this.length-w,this.length,y,top,0,.03,finish.smooth,tint,{ends:true,under:false})
    }
  }
}
