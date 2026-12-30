import {Wall,away,bearing,clockwise,dish,finish,flatHouse,house,lattice,railing,revolve,rounded,shade,tube,windows} from '../climb/building.js'
import {hard} from '../sighisoara/solid.js'
import {onTerrace,relay,terrace} from './sites.js'

// The television relay on Coștila. Drawn after a photograph from the
// north-west, 84 m from the yard to the tips of its aerials. Heights are
// metres above the yard, bearings degrees clockwise from north.
const stone=0x5c5348,cast=0x85817a,dark=0x3f3b36,red=0x7c241d,white=0xc9c9c4,rust=0x5b2b24
const door=246
const ribs=36

function base(k,c,y){
  const {o,far,fine}=k,step=360/ribs,R=14.35
  // Two rows of narrow windows between ribs that lean out to carry the ring.
  for(let i=0;i<ribs;i++){
    const a0=door+step*(i-.5),a=away(c,a0,R),b=away(c,a0+step,R),wall=new Wall(o,a,b,()=>y,i*.21,fine)
    const L=wall.length,entrance=i<2||i===ribs-1
    const slot=(h,tall,wide)=>({u0:L/2-wide/2,u1:L/2+wide/2,y0:y+h,y1:y+h+tall,kind:finish.panes,tint:0x9b9a92,seed:(i*.31)%1,deep:.32})
    wall.build(y-1.2,y+8,finish.rubble,shade(stone,.92+.14*((i*7)%5)/5),[
      ...entrance||i%2?[]:[slot(3.7,1.15,.62)],
      ...i%3===2?[]:[slot(6.5,1.35,.5)]],{decay:.05})
    // The rib: upright to 4.9 m, then leaning out under the ring.
    const u=bearing(a0),v=[-u[1],u[0]],half=.27,put=(r,h,s)=>[c[0]+u[0]*r+v[0]*half*s,y+h,c[1]+u[1]*r+v[1]*half*s]
    const out=[[R-.1,-1.2],[R+.22,-1.2],[R+.22,4.9],[R+1.5,7.6],[R+1.5,7.95],[R-.1,7.95]]
    for(const s of [-1,1])far.face(out.map(([r,h])=>put(r,h,s)),[v[0]*s,0,v[1]*s],out,finish.concrete,shade(stone,.62),{h:p=>p[1]-y,decay:.3})
    for(const [p,q] of [[1,2],[2,3],[3,4]]){
      const [r0,h0]=out[p],[r1,h1]=out[q],l=Math.hypot(r1-r0,h1-h0)
      far.face([put(r0,h0,-1),put(r0,h0,1),put(r1,h1,1),put(r1,h1,-1)],[u[0]*(h1-h0)/l,-(r1-r0)/l,u[1]*(h1-h0)/l],[[0,0],[.54,0],[.54,l],[0,l]],finish.concrete,shade(stone,.74),{h:p=>p[1]-y,decay:.3})
    }
  }
  const ring=(r0,h0,r1,h1,tint,kind=finish.concrete,decay=.35,n=72)=>tube(far,c,y,[[r0,h0],[r1,h1]],n,kind,tint,{h:h1>12?16:h1,decay})
  // The parapet ring with the flat roof inside it.
  ring(14.2,7.95,16.15,7.95,shade(dark,.8))
  ring(16.15,7.95,16.15,8.25,cast);ring(16.15,8.25,16.0,9.9,cast,finish.concrete,.6);ring(16.0,9.9,15.5,9.95,shade(cast,1.1))
  ring(15.5,9.95,15.5,9.3,cast);ring(15.5,9.3,6.9,9.4,shade(dark,1.15),finish.concrete,.6)
  // The low drum on the roof, with doors on to it.
  ring(7.15,9.3,7.15,12.2,cast,finish.concrete,.5);ring(7.35,12.2,7.35,12.75,shade(cast,1.05));ring(7.15,12.2,7.35,12.2,dark);ring(7.35,12.75,3,12.8,shade(dark,1.2))
  for(const a of [door+13,door+24,door+150,door-120]){
    const wall=new Wall(o,away(c,a-3.7,7.19),away(c,a+3.7,7.19),()=>y+9.4,.4,fine)
    wall.build(y+9.4,y+11.75,finish.concrete,cast,[{u0:.1,u1:.82,y0:y+9.5,y1:y+11.55,arch:.34,blind:true,deep:.22,kind:finish.steel,tint:0x3b2f2a}],{decay:.4})
  }
  railing(o,rounded(c,7.3,30).map(([x,z])=>[x,y+12.75,z]),{closed:true,post:3,size:.06})
  // Machine houses, hatches and small aerials on the roof.
  for(const [a,r,w0,h,d,t] of [[door+38,10.6,2.4,1.5,1.7,0xb9b8b0],[door-62,11.4,1.6,1.9,1.6,0x7d7a72],[door+118,11,3.4,1.3,2.2,0x86837b],[door-140,12,1.3,1.1,1.3,0xa5a49c]]){
    const [x,z]=away(c,a,r);o.block([x,y+9.3,z],w0,h,d,(a-door)*Math.PI/180+.4,finish.steel,t,{h:9,decay:.4})
  }
  dish(o,[...away(c,door+52,14.6)].flatMap((v,i)=>i?[y+10.9,v]:[v]),door+52,1.2,{tint:0xc4c3bd})
  // Entrance: a pale porch with a strip of windows under its flat roof.
  const u=bearing(door),v=[-u[1],u[0]],porch=(r,s)=>[c[0]+u[0]*r+v[0]*s,c[1]+u[1]*r+v[1]*s]
  const walls=flatHouse(k,[porch(17.1,-3.3),porch(17.1,3.3),porch(13.8,3.3),porch(13.8,-3.3)],{base:y-1,top:y+3.05,tint:0xb3b2aa,decay:.25,over:.22,coping:.42,solid:false,
    openings:wall=>wall.length>5&&Math.hypot((wall.a[0]+wall.b[0])/2-c[0],(wall.a[1]+wall.b[1])/2-c[1])>15?[
      {u0:.5,u1:wall.length-1.3,y0:y+1.72,y1:y+2.45,kind:finish.shop,tint:0xb9b9b2,seed:.95,deep:.14},
      {u0:2.5,u1:3.9,y0:y-.02,y1:y+1.62,kind:finish.door,tint:0x33403f,seed:.3,deep:.2}]:[]}).walls
  void walls
  for(const [i,s] of [-1.4,1.4].entries())o.beam([...porch(18.6,s)].flatMap((q,j)=>j?[y-.3,q]:[q]),[...porch(17.2,s)].flatMap((q,j)=>j?[y+.02+i*0,q]:[q]),.12,.5,finish.concrete,cast,{h:.4})
}

function mast(k,c,y){
  const {o,far,fine}=k
  const pipe=(rows,tint,kind,decay=.25,n=28)=>tube(far,c,y,rows,n,kind,tint,{h:16,decay})
  // The concrete shaft up to the disc, then steel in red and white.
  pipe([[3.12,12.6],[3.06,24.7]],0x827c70,finish.concrete,.55)
  // The balcony, and the disc that keeps falling ice off the aerials.
  pipe([[3.05,20.05],[5.9,20.35],[6.0,20.9],[3.05,20.95]],[dark,shade(cast,.8),dark],finish.concrete,.5,40)
  pipe([[3.05,24.1],[7.6,24.45],[8.4,24.85],[8.4,25.05],[7.7,25.3],[3.05,25.45]],[shade(dark,.9),dark,cast,shade(cast,1.05),shade(cast,.9)],finish.concrete,.5,48)
  pipe([[3.08,25.4],[3.08,33.8]],rust,finish.steel,.75);pipe([[3.06,33.8],[3.04,38.1]],0x702019,finish.steel,.45)
  pipe([[3.04,38.1],[3.02,45.6]],white,finish.steel,.35);pipe([[3.02,45.6],[3.0,51.3]],red,finish.steel,.3)
  pipe([[3.0,51.3],[1.36,53.4]],[0x8d8f8c],finish.steel,.4)
  pipe([[1.33,53.4],[1.33,60.3]],white,finish.steel,.3);pipe([[1.33,60.3],[1.33,67]],red,finish.steel,.25)
  pipe([[1.36,67],[1.36,69]],0x39434a,finish.steel,.1);pipe([[1.36,69],[.72,69.8]],0x8a9094,finish.steel,.2)
  pipe([[.71,69.7],[.71,76.9]],white,finish.steel,.25);pipe([[.71,76.9],[.71,83]],red,finish.steel,.2);pipe([[.71,83],[.02,83.02]],dark,finish.steel)
  // Hoops where the lengths of the steel tube are bolted together.
  for(let h=28;h<51;h+=3.9)pipe([[3.1,h],[3.2,h+.05],[3.2,h+.17],[3.1,h+.22]],h<34?rust:h<38?0x5d1c16:h<45?0xa9a9a4:0x651d17,finish.steel,.5,24)
  const top=[0,1,2,3].map(i=>away(c,45+90*i,.66))
  for(const [x,z] of top)far.beam([x,y+82.8,z],[x,y+84,z],.06,.06,finish.steel,0x3a3a3a,{h:16})
  railing(far,top.map(([x,z])=>[x,y+82.95,z]),{closed:true,height:.5,rails:[.5],post:9,size:.05})
  for(let h=70.4;h<82;h+=1.15){const [x,z]=away(c,door+92,.84);far.block([x,y+h,z],.22,.72,.22,0,finish.steel,0x5a5d5e,{h:16})}
  // The caged ladder, with a row of aerials beside it.
  const at=(a,r,h)=>{const [x,z]=away(c,a,r);return [x,y+h,z]}
  for(const s of [-1.6,1.6])far.beam(at(door+62+s*2,3.5,25.4),at(door+62+s*2,3.4,51),.07,.07,finish.steel,0x4b4a48,{h:16})
  for(let h=26;h<51;h+=1.2)o.beam(at(door+58.8,3.5,h),at(door+65.2,3.5,h),.05,.05,finish.steel,0x4b4a48,{h:16})
  for(const [d,r] of [[70,4.4],[76,5.0]]){
    far.beam(at(door+d,r,25.4),at(door+d,r,32.2),.12,.12,finish.steel,0x5c5d5c,{h:16})
    for(let h=26.4;h<32;h+=1.35)far.beam(at(door+d-4,r+.55,h),at(door+d+4,r-.4,h),.09,.09,finish.steel,0x6b6c6a,{h:16})
    for(const h of [27,30.6])far.beam(at(door+d,3,h),at(door+d,r,h),.08,.08,finish.steel,0x5c5d5c,{h:16})
  }
  railing(o,rounded(c,5.85,24).map(([x,z])=>[x,y+20.92,z]),{closed:true,post:3,size:.055})
  railing(o,rounded(c,8.2,28).map(([x,z])=>[x,y+25.1,z]),{closed:true,post:3,size:.045,rails:[1.05],height:1.05})
  // Dishes on brackets round the shaft: [bearing, distance, height, size,
  // looks towards, raised by, shroud].
  const pale=0xbdbcb5,grey=0x7b7a74,drab=0x595650
  for(const [a,r,h,size,to,up,shroud,tint] of [
    [door-78,6.4,17.9,3.3,door-96,3,0,grey],[door-52,4.9,17.0,3.7,door-34,4,0,drab],[door-88,7.9,13.9,2.1,door-104,0,.55,pale],[door-66,6.0,14.5,1.5,door-60,0,.4,drab],
    [door+72,6.1,15.1,4.5,door+88,16,0,drab],[door+84,4.6,18.5,2.2,door+92,0,.8,grey],[door+30,4.4,16.4,1.2,door+30,0,.3,pale],
    [door+140,5.2,16.2,3.7,door+146,2,0,grey],[door+176,5.0,14.9,2.6,door+181,1,.7,pale],[door-128,5.3,16.8,3.2,door-122,2,0,drab],[door-160,4.8,18.4,1.8,door-160,0,.5,pale],
    [door+112,4.7,22.6,1.5,door+112,0,.5,pale],[door-20,4.6,22.4,1.2,door-20,0,.35,pale],[door-104,6.3,22.7,1.3,door-104,0,.4,grey]]){
    const p=at(a,r,h)
    dish(far,p,to,size,{up,shroud,tint,n:size>2.5?20:14})
    const [bx,bz]=bearing(to),back=[p[0]-bx*.12,p[1],p[2]-bz*.12]
    // A pole for each one, stayed to the shaft.
    const foot=h<20?12.8:20.9
    far.beam([back[0],y+foot,back[2]],[back[0],p[1]+size*.42,back[2]],.14,.14,finish.steel,0x4e4d4a,{h:16,decay:.5})
    for(const q of [-.3,.3])far.beam([back[0],p[1]+size*q,back[2]],at(a+q*18,3.0,h+size*q*.8),.08,.08,finish.steel,0x4e4d4a,{h:16,decay:.5})
  }
  // Two tall horns hang between the balcony and the disc.
  for(const [d,s] of [[-86,.62],[-64,.55]]){
    const p=at(door+d,5.2,21.3),h=(door+d)*Math.PI/180
    far.block(p,s*1.5,2.7,s,h,finish.steel,0x55534d,{h:16,decay:.4,under:true})
    far.beam([p[0],p[1]+2.7,p[2]],[p[0],y+24.5,p[2]],.1,.1,finish.steel,0x4e4d4a,{h:16})
  }
  for(let i=0;i<9;i++){const p=at(door+i*41+8,6.0,21.8);fine.beam([p[0],p[1]-1,p[2]],[p[0],p[1]+1.4,p[2]],.05,.05,finish.steel,0x5c5d5c,{h:16})}
}

function yard(k,c,y){
  const {o,fine,far,w}=k,on=(dx,dz)=>{const x=c[0]+dx,z=c[1]+dz;return [x,w.ground(x,z),z]}
  // The lattice mast with its cluster of rods.
  {
    const [x,g,z]=on(3.4,-28),top=lattice(far,[x,z],g,14,{foot:3.5,top:3.4,bays:7,turn:20,leg:.17,brace:.09,tint:0x4a3a36})
    for(let i=0;i<4;i++){
      const p=top(i,g+14)
      far.beam(p,[p[0],p[1]+.7+.5*(i%2),p[2]],.09,.09,finish.steel,0x3f3b39,{h:16})
      w.course.post({x:p[0],y:g,z:p[2]},.16,3,'post')
    }
    far.block([x,g+12.6,z],.5,1.9,.35,.5,finish.steel,0xb5b4ae,{h:16});dish(far,[x+1.9,g+9.4,z+.6],108,1.8,{shroud:.6})
    for(let i=0;i<4;i++){const p=top(i,g);o.block([p[0],g-.5,p[2]],.9,.8,.9,.35,finish.concrete,cast,{h:.3,decay:.4})}
  }
  // The generator hall: flat roof, dark red doors, a glazed watch room.
  const hall=flatHouse(k,relay.hall,{top:319.6+3.3,tint:0x8b867b,openings:(wall,i)=>{
    const g=wall.ground(wall.length/2)
    return i%2?windows(wall,{y:g+1.3,height:.9,width:1.3,pitch:3.2,kind:finish.panes,tint:0xa9a79e}):
      [{u0:2,u1:4.8,y0:g,y1:g+2.5,kind:finish.gate,gate:true,tint:0x5e1d18,deep:.2},...windows(wall,{y:g+1.3,height:.9,width:1.2,margin:6,pitch:3,kind:finish.panes,tint:0xa9a79e})]
  }})
  const [hx,hz]=relay.hall.reduce(([a,b],[x,z])=>[a+x/4,b+z/4],[0,0])
  flatHouse(k,rounded([hx-3,hz+2],2,10),{base:hall.top-.2,top:hall.top+2.3,tint:0xa39d8f,solid:false,over:.35,coping:.24,
    openings:wall=>[{u0:.12,u1:wall.length-.12,y0:hall.top+.85,y1:hall.top+1.85,kind:finish.plain,tint:0x7d7b73,seed:.95,deep:.08}]})
  // The workshop under a pale sheet roof, with its row of chimneys.
  const works=house(k,relay.works,{eave:313.6+3.5,kind:finish.plaster,tint:0xa69c88,tiles:0xa4aaab,pitch:.62,eaves:.55,verge:.4,decay:.12,worn:.4,
    openings:wall=>{const g=wall.high;return wall.length>18?[{u0:3,u1:4.1,y0:g+.02,y1:g+2.1,kind:finish.door,tint:0x4b3a30,seed:.2,deep:.18},...windows(wall,{y:g+1.0,width:.95,height:1.25,margin:5.4,pitch:2.7,trim:0x8d8573,wide:.08,sill:true})]:
      windows(wall,{y:g+1,width:.9,height:1.2,n:3,margin:1.4})}})
  const ring=clockwise(relay.works),at=(u,v)=>{const [a,b,q]=ring;return [a[0]+(b[0]-a[0])*u+(q[0]-b[0])*v,a[1]+(b[1]-a[1])*u+(q[1]-b[1])*v]}
  const long=Math.hypot(ring[1][0]-ring[0][0],ring[1][1]-ring[0][1])>18
  for(const t of [.16,.42,.7,.9]){const [x,z]=long?at(t,.5):at(.5,t);o.block([x,works.ridge-.5,z],.75,1.5,.6,.15,finish.brick,0xb9a99b,{h:9,decay:.4});o.block([x,works.ridge+1,z],.9,.1,.75,.15,finish.concrete,cast,{h:9})}
  // A water tank and a round guard post with a wide cap, by the road.
  const [tx,tg,tz]=on(23,45),[gx,gg,gz]=on(18.5,39.5)
  revolve(o,[tx,tz],tg,[[.86,-.4],[.86,3.4]],20,finish.steel,0x8e8a7e,{h:2,decay:.5});revolve(o,[tx,tz],tg,[[.86,3.4],[.02,3.6]],20,finish.steel,0x7d7a70,{h:4,decay:.5})
  w.course.post({x:tx,y:tg,z:tz},.86,3,'stone')
  const booth=rounded([gx,gz],1.3,12)
  flatHouse(k,booth,{base:gg-.4,top:gg+2.35,tint:0xa8a294,solid:false,over:.38,coping:.26,openings:wall=>[{u0:.06,u1:wall.length-.06,y0:gg+1.05,y1:gg+1.95,kind:finish.plain,tint:0x6f6d66,seed:.95,deep:.06}]})
  revolve(o,[gx,gz],gg,[[1.7,2.35],[.05,2.62]],20,finish.concrete,0x99958a,{h:3,decay:.5})
  w.course.post({x:gx,y:gg,z:gz},1.3,2.4,'stone')
  // Oil drums, a cable reel, stacked slabs.
  for(const [dx,dz,n] of [[20.6,-1.4,3],[25.5,42.6,2],[-11,19.2,2]])for(let i=0;i<n;i++){
    const [x,g,z]=on(dx+.72*i,dz+.25*(i%2));revolve(fine,[x,z],g,[[.29,-.05],[.29,.88],[.02,.89]],12,finish.steel,[0x2f4a58,0x74301f,0x5d5a34][(i+n)%3],{h:.5,decay:.7});w.course.post({x,y:g,z},.29,.88,'post')
  }
}

// Concrete panels between posts, wire mesh where the ground is steep. The
// road runs in through a gap on the west side.
function fence(k,c){
  const {o,fine,w}=k,{fence:ring}=relay,half=w.track.width/2,line=[]
  let run=0
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(l/2.5))
    for(let j=0;j<n;j++)line.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n])
  }
  const clear=([x,z])=>{const p=w.nearest(x,z);return p.d>half+1.5||p.s>w.track.length+300}
  const inside=(x,z)=>Math.hypot(x-c[0],z-c[1])<21.5||k.solids.some(s=>s.ring.some(([u,v])=>Math.hypot(u-x,v-z)<1.1))
  let last=true
  for(let i=0;i<line.length;i++){
    const p=line[i],q=line[(i+1)%line.length],mid=[(p[0]+q[0])/2,(p[1]+q[1])/2]
    const gp=w.ground(...p),gq=w.ground(...q),ok=clear(p)&&clear(q)&&clear(mid)&&!inside(...p)
    if(!clear(p)){last=false;continue}
    const h=Math.atan2(q[1]-p[1],q[0]-p[0]),panels=p[0]<c[0]+31
    if(panels){
      const lean=((i*37)%11-5)*.004
      o.block([p[0],gp-.4,p[1]],.16,2.35,.16,h,finish.concrete,shade(cast,.95),{h:1,decay:.5})
      w.course.post({x:p[0],y:gp,z:p[1]},.1,1.9,'stone')
      if(ok){
        const y0=Math.max(gp,gq)-.1,skip=(i*53)%17===3
        for(let r=0;r<(skip?2:3);r++){
          const y=y0+r*.56,g=(gq-gp)*.0,c0=[mid[0],y,mid[1]]
          o.block(c0,Math.hypot(q[0]-p[0],q[1]-p[1])-.14,.565,.07,h+lean,finish.concrete,shade(0x8d897e,.86+.24*((i*7+r*3)%5)/5),{h:.4+r*.5,decay:.75,seed:i*1.7+r})
          void g
        }
        hard(w,p,q,{thick:.2,height:1.7})
      }
    }else{
      fine.beam([p[0],gp-.3,p[1]],[p[0],gp+1.85,p[1]],.07,.07,finish.steel,0x595b59,{h:1,decay:.6})
      w.course.post({x:p[0],y:gp,z:p[1]},.05,1.8,'post')
      if(ok)for(const t of [.3,.75,1.2,1.65])fine.beam([p[0],gp+t,p[1]],[q[0],gq+t,q[1]],.014,.014,finish.steel,0x6f716f,{h:1})
    }
    // The barrier at the gate: a leaning post, striped, and a hanging bar.
    if(!last&&k.gate===undefined)k.gate=p
    last=ok;run++
  }
  void run
}

// The wall that holds the yard above the road, with its rail and the steps
// at the south end.
function terraceWall(k,y){
  const {o,fine,w}=k,{face,from,to}=terrace,P=(d,t,h)=>{const [x,z]=onTerrace(d,t);return [x,h,z]}
  const line=[onTerrace(11,from),onTerrace(face,from),onTerrace(face,to),onTerrace(11,to)]
  for(let i=1;i<line.length;i++){
    const wall=new Wall(o,line[i],line[i-1],k.ground,.7*i,fine)
    const run=[line[i-1],line[i]],outward=wall.nx*terrace.out[0]+wall.nz*terrace.out[1]
    void outward
    const good=new Wall(o,...(i===2?(wall.nx*terrace.out[0]+wall.nz*terrace.out[1]>0?[line[i],line[i-1]]:run):
      (wall.nx*terrace.along[0]+wall.nz*terrace.along[1])*(i===1?-1:1)>0?[line[i],line[i-1]]:run),k.ground,.7*i,fine)
    good.build(good.low-1,y+.02,finish.rubble,0x7e7568,[],{decay:.05})
    good.bar(-.08,good.length+.08,y+.02,y+.3,-.45,.08,finish.concrete,cast,{fine:false,decay:.5})
    hard(w,good.a,good.b,{thick:.45,height:Math.max(1,y-good.low+.3)})
  }
  const deck=[P(9,from+.2,y+.03),P(face-.3,from+.2,y+.03),P(face-.3,to-.2,y+.03),P(9,to-.2,y+.03)]
  o.face(deck,[0,1,0],[[0,0],[12,0],[12,24],[0,24]],finish.concrete,shade(cast,.9),{h:3,decay:.6})
  railing(fine,[P(face-.2,from+.2,y+.3),P(face-.2,to-1.6,y+.3)],{height:.9,rails:[.9,.45],post:2})
  // Sixteen steps down along the wall.
  const n=17,rise=(y+.03-w.ground(...onTerrace(face+1,to+4.6)))/n
  for(let i=0;i<n;i++){
    const t=to+.3*i+.15,[x,z]=onTerrace(face-.75,t),top=y+.03-rise*(i+1)+rise
    o.block([x,top-1.4,z],1.5,1.4,.31,Math.atan2(terrace.out[1],terrace.out[0]),finish.concrete,shade(cast,.96+.05*(i%2)),{h:1,decay:.4})
  }
  railing(fine,[P(face-.02,to,y+.03),P(face-.02,to+.3*n,y+.03-rise*(n-1))],{height:.95,rails:[.95,.5],post:1.7})
}

export function makeRelay(k){
  const c=[relay.x,relay.z],y=relay.top
  base(k,c,y)
  mast(k,c,y)
  yard(k,c,y)
  terraceWall(k,y)
  fence(k,c)
  k.w.course.post({x:c[0],y:y-1,z:c[1]},14.6,9,'stone')
  k.solids.push({ring:rounded(c,relay.radius,16),eave:y+10,ridge:y+84})
}
