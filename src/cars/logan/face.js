import {field,nose,cast,chart,union,inter,ramp,mix,smooth,archPoint} from './shape.js'
import {cut,lattice,through,settle,lay,strip,pack,raw,gradient,unit} from './cut.js'
import {proud,nosed,facing,shrink,both,loft,fan,ribbon,count,endUV,upToWheel} from './fit.js'
import {artFoot} from './paint.js'
import {seq,tau} from '../dacia1300/extSurface.js'

// The front of the car: headlamps in their real layers, the bumper with its
// grey band and painted lower part, the chrome framed grille and the fog
// lamps. Outlines are [x, y] read off a photograph through its solved camera.
const {hypot,max,min,abs,cos,sin,atan2,PI}=Math
const rad=PI/180
const across=(f,x,y)=>cast(f,[x,y,-1.5],[0,0,-1],0,.8)
const band=proud(nose,.0035),low=proud(nose,-.002)
const ledge={inset:.002,roll:.004,depth:.045},foot={inset:.0015,roll:.003,depth:.02}
const brim={inset:.001,roll:.007,depth:.03},arch={inset:.001,roll:.006,depth:.026}
const mirror=list=>list.map(([x,...k])=>[-x,...k])
// How far a polyline is, and the value its keys carry there. Every piece of it
// counts by its nearness, so nothing jumps where two pieces are equally far.
const nearest=(line,x,y)=>{
  let sum=0,carried=0,weight=0
  for(let i=1;i<line.length;i++){
    const [a,b,p=0]=line[i-1],[c,d,q=0]=line[i],dx=c-a,dy=d-b
    const t=max(0,min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy))),e=(x-a-dx*t)**2+(y-b-dy*t)**2+1e-7
    sum+=e**-4
    const w=e**-2.5
    weight+=w;carried+=w*(p+(q-p)*t)
  }
  return [max(0,sum**-.125-3.2e-4),carried/weight]
}

// Grille opening: outer edge of the chrome frame, then its inner edge.
const limbOut=[[0,.5855],[.048,.587],[.076,.591],[.103,.596],[.127,.604],[.156,.615],[.192,.63],[.237,.65],[.279,.67],[.315,.69],[.349,.71],[.377,.73],[.404,.75],[.4235,.764]]
const limbIn=[[0,.594],[.023,.594],[.08,.598],[.105,.607],[.129,.616],[.162,.63],[.209,.65],[.252,.67],[.29,.69],[.327,.71],[.363,.73],[.38,.741]]
const barOut=[[.4235,.764],[.309,.768],[.184,.7705],[.042,.773],[0,.7735]]
const barIn=[[.38,.741],[.31,.7432],[.186,.746],[.048,.748],[0,.7485]]
// Painted moulding round it. The third number is how far its outer edge stands
// off the plain nose: it runs from the crown of the grille down to the lamps.
const skirt=[[0,.541,0],[.1,.545,0],[.2,.562,.002],[.29,.582,.002],[.342,.592,-.004],[.382,.602,-.008],[.405,.613,-.012],[.415,.63,-.018],
  [.429,.65,-.018],[.443,.67,-.017],[.459,.69,-.015],[.474,.71,-.013],[.49,.73,-.01],[.503,.747,-.007],[.5085,.757,-.004]]
const crown=(x,y,z)=>{
  const a=abs(x),[d]=nearest(limbOut,a,y),[e,h]=nearest(skirt,a,y)
  return nose(x,y,z)-mix(.0115,h,smooth(d/(d+e||1)))
}

function moulding(){
  const sheet=nosed(crown),N=facing(crown,-1),lay2=(x,y)=>across(crown,x,y)
  const outer=through(skirt.map(([x,y])=>[x,y]),lay2,.012),inner=through(limbOut,lay2,.012)
  const top=through([[.4235,.764],[.46,.762],[.5085,.757]],lay2,.012)
  const seam=[0,.5,1].map(t=>across(crown,0,mix(.5855,.541,t)))
  const edge={inset:.0024,roll:.0022,depth:.016}
  const mesh=cut(crown,sheet,[[[{...raw,depth:0},outer],[edge,[...top].reverse()],[edge,[...inner].reverse()],[raw,seam]]],
    lattice(.02,.62,.54,.77,.022,.017),{seam:true})
  return mesh
}

// Chrome frame: a bright lip standing off the paint and a deep inner face.
const frameSection=[[0,-.012],[0,.009],[.02,.0128],[.07,.0148],[.16,.0152],[.25,.0138],[.31,.011]]
const frameFace=[[.31,.011],[.5,.006],[.75,0],[.97,-.0055]]
const frameWall=[[.97,-.0055],[1,-.012],[1.0,-.034]]
function frame(b,m){
  const on=keys=>through(keys,(x,y)=>across(nose,x,y),.01)
  // The rally cars leave the surround in the black of the grille.
  const bright=m.cup?m.mould:m.chrome
  for(const [a,c] of [[limbOut,limbIn],[barOut,barIn]])for(const [rows,mat] of [[frameSection,bright],[frameFace,bright],[frameWall,m.grille]])
    both(b,mat,ribbon(nose,on(a),on(c),rows,{step:.013}))
}

// Four black blades across the opening, and darkness behind them.
function grille(b,m){
  const edgeAt=y=>{
    for(let i=1;i<limbIn.length;i++){const [a,p]=limbIn[i-1],[c,q]=limbIn[i];if(y<=q&&q>p)return mix(a,c,max(0,(y-p)/(q-p)))}
    return .385
  }
  for(const y of [.7405,.704,.6665,.629]){
    const w=max(.05,edgeAt(y-.004)+.012),n=max(6,Math.round(2*w/.034)),xs=seq(n,-w,w)
    const blade=[[.0125,.034],[.0105,.02],[.0075,.0145],[.002,.0128],[-.004,.0138],[-.0078,.0175],[-.0085,.024],[-.0085,.05]]
    lay(b,m.slats,loft(blade.map(([dy,d])=>xs.map(x=>{const p=across(nose,abs(x),y+dy);return [x,y+dy,p[2]+d]}))),null)
  }
  const xs=seq(26,-.42,.42)
  lay(b,m.grille,loft(seq(8,.58,.7755).map(y=>xs.map(x=>{const p=across(nose,abs(x),y);return [x,y,p[2]+.052]}))),null)
}

// The 2004 shield on its black pod.
export const shieldKeys=[[0,.742],[.03,.7418],[.0475,.7405],[.0525,.735],[.053,.72],[.052,.702],[.0475,.687],[.0395,.671],[.026,.6565],[.009,.6435],[0,.6395]]
export function shield(b,m,keys,f,at,uv,{proudness=.004,rim=.0046}={}){
  const loop=[...keys,...mirror(keys).reverse().slice(1,-1)]
  const line=through(loop,at,.0052,true),middle=[0,(keys[0][1]+keys.at(-1)[1])/2]
  const small=k=>loop.map(([x,y])=>{const l=hypot(x-middle[0],y-middle[1]);return [x-(x-middle[0])/l*k,y-(y-middle[1])/l*k]})
  const inner=through(small(rim),at,.0052,true)
  const h=proudness,n=line.length,I=count(inner,n,true),O=count(line,n,true)
  const up=(p,d)=>{const N=unit(gradient(f,p));return p.map((v,k)=>v+N[k]*d)}
  const row=(t,d)=>O.map((p,i)=>up(settle(f,p.map((v,k)=>v+(I[i][k]-v)*t)),d))
  lay(b,m.chrome,loft([row(0,h-.006),row(0,h-.0006),row(.15,h+.0006),row(.5,h+.0011),row(.85,h+.0006),row(1,h-.0006),row(1,h-.002)],{loop:true}),null)
  // The enamel is slightly domed under its clear coat.
  const c=at(...middle),discs=[1,.82,.6,.36,.12].map(k=>I.map(p=>up(settle(f,p.map((v,i)=>c[i]+(v-c[i])*k)),h-.0008+.0012*(1-k*k))))
  lay(b,m.shield,loft(discs,{loop:true}),uv)
  lay(b,m.shield,fan(discs.at(-1),up(c,h+.0004),unit(gradient(f,c))),uv)
  return {O,up}
}

// Lower opening: outer lip, then the edge of the mesh at the back of the bevel.
const lipLine={
  top:[[.046,.4165],[.3,.4155],[.4,.416],[.5,.4175],[.5195,.4185]],
  outer:[[.5195,.4185],[.523,.412],[.518,.4],[.513,.385],[.506,.37],[.498,.355],[.485,.34],[.474,.33],[.454,.3165],[.428,.3105]],
  foot:[[.428,.3105],[.416,.309],[.37,.305],[.299,.302],[.222,.299],[.105,.293],[.055,.2915],[.046,.297]],
  post:[[.046,.297],[.046,.35],[.046,.4165]]
}
const meshLine={
  top:[[.049,.41],[.3,.409],[.4,.409],[.462,.409]],
  outer:[[.462,.409],[.4665,.405],[.459,.385],[.447,.358],[.436,.343],[.423,.334],[.4,.329]],
  foot:[[.4,.329],[.31,.3245],[.208,.3195],[.095,.3155],[.055,.3155],[.049,.319]],
  post:[[.049,.319],[.049,.36],[.049,.41]]
}
const deep={top:.034,outer:.039,foot:.036,post:.03}

function honeycomb(b,m){
  if(b.compact)return
  // Hexagons 25 mm across, drawn as real ribs 11 mm deep.
  const p=[],n=[],index=[],r=.0145,w=.0016,d=.011
  const inside=(x,y)=>{
    x=abs(x);if(x<.04||y<.306||y>.414)return false
    const side=meshLine.outer.concat(meshLine.foot);let lim=.47
    for(let i=1;i<meshLine.outer.length;i++){const [a,c]=meshLine.outer[i-1],[e,g]=meshLine.outer[i];if(y<=c&&y>=g)lim=min(lim,mix(a,e,(c-y)/(c-g||1)))}
    return x<lim+.012&&(y>.322||x<.44)
  }
  const at=(x,y,k)=>{const q=across(nose,abs(x),y);return [x,y,q[2]+.047+k]}
  const rib=(x0,y0,x1,y1)=>{
    if(!inside((x0+x1)/2,(y0+y1)/2))return
    const l=hypot(x1-x0,y1-y0),ux=-(y1-y0)/l*w,uy=(x1-x0)/l*w
    const c=[[x0+ux,y0+uy],[x1+ux,y1+uy],[x1-ux,y1-uy],[x0-ux,y0-uy]]
    const add=(a,N)=>{const s=p.length;for(const q of a){p.push(q);n.push(N)}index.push(s,s+1,s+2,s,s+2,s+3)}
    const F=c.map(([x,y])=>at(x,y,0)),B=c.map(([x,y])=>at(x,y,d))
    add(F,[0,0,-1]);add([F[1],F[0],B[0],B[1]],[ux/w,uy/w,0]);add([F[3],F[2],B[2],B[3]],[-ux/w,-uy/w,0])
  }
  const dx=1.5*r,dy=r*Math.sqrt(3)
  for(let i=-24;i<=24;i++)for(let j=0;j<7;j++){
    const x=i*dx,y=.303+(j+(i&1?.5:0))*dy,v=k=>[x+r*cos(k*60*rad),y+r*sin(k*60*rad)]
    for(let k=0;k<3;k++)rib(...v(k),...v(k+1))
  }
  lay(b,m.mesh,pack(p,n,index),null)
}

const fogAt=[.6445,.3675],fogFront=-1.9355
const fogLoop=[[.673,.413],[.653,.4215],[.628,.4215],[.605,.411],[.588,.391],[.5785,.367],[.58,.338],[.591,.3155],[.612,.3045],[.638,.3045],[.66,.313],[.677,.331],[.6885,.357],[.688,.386]]

function lowerPart(b,m){
  const sheet=nosed(low),N=facing(low,-1),A=(x,y)=>across(low,x,y),step=.013
  const front=keys=>through(keys,A,step)
  const flank=keys=>through(N(keys),sheet.at,step)
  const top=flank([[0,.484],[.25,.484],[.5,.4845],[.65,.4845],[-1.9,.484,1],[-1.8,.484,1],[-1.7,.4845,1],[archPoint(-1,150.2*rad)[0],.4838,1]])
  const side=seq(20,150.2,189.4).map(a=>{const [z,y]=archPoint(-1,a*rad,.0005);return cast(low,[.3,y,z],[1,0,0],0,.75)})
  const [z0,y0]=archPoint(-1,189.4*rad,.0005)
  const under=flank([[z0,y0,1],[-1.66,.2505,1],[-1.71,.249,1],[-1.735,.248,1],[-1.777,.2505,1],[.712,.247],[.685,.2445],[.624,.244],[.556,.2475],[.457,.25],[.304,.2525],[.092,.254],[0,.254]])
  const seam=seq(6,.254,.484).map(y=>A(0,y))
  const lips=Object.fromEntries(Object.entries(lipLine).map(([k,v])=>[k,front(v)]))
  const hole=[lips.top,lips.outer,lips.foot,lips.post],fog=through(fogLoop,A,.0105,true)
  const rim={inset:0,roll:.003,depth:0}
  const mesh=cut(low,sheet,[[[raw,top],[arch,side],[brim,under],[raw,seam]],hole.map(l=>[raw,l]),[[{inset:.001,roll:.0035,depth:.008},fog]]],
    lattice(.02,1.12,.25,.49,.027,.0215),{seam:true})
  both(b,m.ends,mesh,endUV)
  // Painted bevel into the opening.
  for(const k of ['top','outer','foot','post']){
    const a=lips[k],c=front(meshLine[k])
    both(b,m.ends,ribbon(low,a,c,[[0,0],[.07,-.0008],[.16,-.0035],[.5,-deep[k]*.5],[.85,-deep[k]*.93],[1,-deep[k]]],{step:.013}),endUV)
    both(b,m.grille,ribbon(low,a,c,[[1,-deep[k]],[1,-.075]],{step:.02}))
  }
  honeycomb(b,m)
  // Fog lamp: a dark cup with its own small mirror, level with the skin on the
  // wheel's side. Towards the middle the paint runs down to it in a scoop.
  const [cx,cy]=fogAt,z=fogFront
  const ring=rows=>loft(rows.map(([r,d])=>seq(36,0,tau).map(a=>[cx+r*cos(a),cy+r*sin(a),z+d])))
  if(m.cup){
    // A blank in the colour of the car, let into the empty opening.
    both(b,m.grille,ring([[.0446,.0295],[.0442,.034],[.0428,.034]]))
    both(b,m.ends,ring([[.0428,.034],[.0426,.0285],[.0414,.0268],[.038,.0262],[.0335,.0268],[.031,.0272],[.02,.0266],[.0002,.0262]]),endUV)
  }else{
  both(b,m.bezel,ring([[.0442,.05],[.0442,.0175],[.0434,.0145],[.0418,.0135],[.0396,.0145],[.0338,.021],[.0305,.0275]]))
  both(b,m.chrome,ring([[.0305,.0275],[.0297,.0265],[.0288,.0275]]))
  for(const s of [-1,1])b.grid(m.fog,seq(36,0,tau),[0,.35,.65,.88,1],(a,t)=>[s*cx+.0288*t*cos(a),cy+.0288*t*sin(a),z+.0275-.0035*(1-t*t)],(a,t)=>[.5-.5*t*cos(a),.5+.5*t*sin(a)])
  }
  const rimAt=fog.map(p=>{const n=unit(gradient(low,p));return p.map((v,k)=>v-n[k]*.006)})
  both(b,m.ends,loft([0,.14,.3,.5,.72,.9,1].map(t=>rimAt.map(p=>{
    const a=atan2(p[1]-cy,p[0]-cx),q=[cx+.0446*cos(a),cy+.0446*sin(a),z+.0295],down=1-(1-t)**2.4
    return [mix(p[0],q[0],t),mix(p[1],q[1],t),mix(p[2],q[2],down)]
  })),{loop:true}),endUV)
}

const bandTop=[[0,.5485],[.05,.55],[.1,.553],[.15,.56],[.2,.57],[.244,.5795],[.293,.59],[.342,.6],[.374,.6075],[.405,.6145],[.439,.62],[.501,.6235],[.577,.625],[.645,.625],[.703,.6255],[.753,.627]]
function greyBand(b,m){
  const sheet=nosed(band),N=facing(band,-1),step=.013,flank=keys=>through(N(keys),sheet.at,step)
  const [z0,y0]=archPoint(-1,115.6*rad)
  const top=flank([...bandTop,[-1.8285,.6285,1],[-1.779,.6305,1],[-1.742,.6345,1],[-1.703,.6375,1],[-1.665,.64,1],[-1.579,.6445,1],[-1.52,.648,1],[z0,y0+.001,1]])
  const wheel=seq(24,115.6,152).map(a=>{const [z,y]=archPoint(-1,a*rad,.0005);return cast(band,[.3,y,z],[1,0,0],0,.75)})
  const [z1,y1]=archPoint(-1,152*rad,.0005)
  const under=flank([[z1,y1,1],[-1.704,.4775,1],[-1.752,.478,1],[-1.796,.4775,1],[-1.834,.477,1],[.741,.474],[.689,.4745],[.607,.4755],[.447,.4755],[.25,.4755],[0,.4755]])
  const seam=[.4755,.499,.524,.5485].map(y=>across(band,0,y))
  const mesh=cut(band,sheet,[[[ledge,top],[arch,wheel],[foot,under],[raw,seam]]],
    [...lattice(.02,1.62,.485,.615,.028,.0215),...lattice(.5,1.62,.6,.66,.028,.012)],{seam:true})
  both(b,m.band,mesh,(x,y,z)=>{const [s]=chart(x,z);return [Math.sign(x||1)*s,y]})
  // The square cover over the towing eye.
  const c=[[.4775,.5125],[.519,.5125],[.519,.4785],[.4775,.4785]],r=.004
  const loop=c.flatMap(([x,y],i)=>{const u=i===0||i===3?1:-1,v=i<2?-1:1;return i%2?[[x,y+v*r],[x+u*r,y]].slice(0).reverse():[[x,y+v*r],[x+u*r,y]]})
  lay(b,m.grille,strip(band,through([[.4785,.511],[.498,.5125],[.518,.511],[.519,.495],[.518,.48],[.498,.479],[.4785,.48],[.4775,.495]],(x,y)=>across(band,x,y),.006,true),[[-.0008,.0004],[.0008,.0004]],{loop:true}),null,1)
}

// Number plate in its black holder.
export function registration(b,m,mat,{y,z,end,w=.52,h=.112,thick=.012,lean=0}){
  // u to the right, v up the plate, d towards the reader.
  const at=(u,v,d)=>[u,y+v*cos(lean)+d*sin(lean),z+end*(d*cos(lean)-v*sin(lean))]
  const loop=(W,H,r,d,n=6)=>{
    const out=[]
    for(const [sx,sy,from] of [[1,1,0],[-1,1,90],[-1,-1,180],[1,-1,270]])for(let i=0;i<=n;i++){const a=(from+90*i/n)*rad;out.push(at(sx*(W/2-r)+r*cos(a),sy*(H/2-r)+r*sin(a),d))}
    return out
  }
  lay(b,m.mould,loft([loop(w+.02,h+.02,.009,-thick-.012),loop(w+.02,h+.02,.009,.0005),loop(w+.017,h+.017,.008,.0022),loop(w+.007,h+.007,.006,.0022),loop(w+.0045,h+.0045,.005,-.002)],{loop:true}),null)
  lay(b,m.mould,loft([loop(w+.0045,h+.0045,.005,-.002),loop(w*.5,.01,.004,-.002)],{loop:true}),null)
  // The rolled white rim of the plate itself.
  const plate=[[0,-.0016],[.0002,.0002],[.0022,.0012],[.0042,.0012],[.0058,.0002]]
  const print=(x,yy)=>[end<0?.5-x/w:.5+x/w,.5+(yy-y)/(h*cos(lean))]
  lay(b,mat,loft(plate.map(([k,d])=>loop(w-2*k,h-2*k,.008-k*.5,d)),{loop:true}),print)
  lay(b,mat,fan(loop(w-.0116,h-.0116,.0051,.0002),at(0,0,.0002),[0,sin(lean),end*cos(lean)]),print)
}

// ---- Headlamps -----------------------------------------------------------
const lens=(x,y,z)=>{
  const [s]=chart(x,z),t=max(0,min(1,(y-.63)/.165))
  return union(field(x,y,z),nose(x,y,z)+.006,.05)-.009*4*t*(1-t)*(1-ramp(s,.72,.84))
}
const under=d=>(x,y,z)=>lens(x,y,z)+d
const outline=[[.7624,.7627,-1.7468],[.7683,.7464,-1.7489],[.774,.7193,-1.7553],[.7772,.6922,-1.7615],[.7788,.665,-1.7673],[.7795,.646,-1.7705],[.7765,.6365,-1.776],[.766,.6335,-1.79],[.736,.633,-1.832],[.65,.6305,-1.906],[.542,.628,-1.957],[.45,.6275,-1.986],
  [.4295,.6285,-1.991],[.4315,.6345,-1.99],[.451,.6655,-1.962],[.469,.6935,-1.944],[.487,.719,-1.923],[.515,.7505,-1.893],[.533,.762,-1.883],[.552,.769,-1.873],[.602,.7805,-1.848],[.667,.788,-1.816],[.7075,.7912,-1.787],[.718,.791,-1.7765],[.7317,.7892,-1.7641],[.7436,.784,-1.7554],[.7544,.7755,-1.7483]]
// The inner outlines lie on their own layers, as [way round the nose, height].
// The black surround hardly shows on the wheel's side and broadens inwards.
const bezelIn=[[.7466,.7862],[.7001,.7838],[.66,.7802],[.633,.7765],[.6095,.7715],[.591,.7635],[.569,.7505],[.5474,.7305],[.5263,.707],[.509,.6855],[.4915,.6655],[.475,.6455],[.4725,.6405],[.479,.6382],
  [.5518,.638],[.6204,.638],[.6729,.638],[.735,.638],[.7815,.6388],[.7925,.641],[.7952,.65],[.797,.665],[.8003,.6922],[.803,.7193],[.8045,.7464],[.803,.7612],[.7982,.7723],[.7885,.7793],[.7763,.784],[.7605,.7862]]
const bowl=[[.6901,.7765],[.6568,.774],[.6206,.7665],[.5985,.7565],[.5839,.746],[.5659,.73],[.5481,.712],[.5304,.694],[.5165,.678],[.5117,.6655],[.5141,.656],[.5238,.6475],[.535,.6445],[.5688,.6435],[.6202,.643],[.657,.6428],[.6616,.6455],[.6668,.6569],[.6755,.6749],[.6825,.6928],[.6897,.7107],[.6946,.7285],[.698,.7462],[.6978,.7639],[.6955,.7735]]
const blinker=[[.7385,.7795],[.7279,.7637],[.7164,.7461],[.707,.7284],[.698,.7106],[.6907,.6928],[.6837,.6748],[.6767,.6569],[.6735,.6455],[.677,.6425],[.7026,.642],[.7356,.642],[.7795,.6425],[.7905,.6445],[.7938,.65],[.7956,.665],[.7988,.6922],[.8015,.7193],[.8029,.7464],[.8012,.76],[.7965,.77],[.787,.777],[.7755,.7812],[.7605,.7832],[.747,.7828]]
export const lampChart={head:{at:[.5965,.71],span:[.0915,.0685]},position:{at:[.7235,.7125],span:[.0465,.0715]},fog:{at:fogAt,span:[.0288,.0288]}}

function headlamps({body:b},m){
  const sheet=nosed(lens)
  const drawn=keys=>keys.map(([x,y,z])=>{
    // Follow the ray from the spine through the point, so steep sides work too.
    const p=z?[x,y,z]:across(lens,x,y)
    return sheet.to(settle(lens,p))
  })
  const glassLine=drawn(outline)
  const ring=(keys,d,step=.0095)=>{const f=under(d),k=nosed(f);return through(keys,k.at,step,true)}
  const cover=cut(lens,sheet,[[[{inset:.0006,roll:.0034,depth:.016},ring(glassLine,0,.011)]]],lattice(.42,1.06,.63,.79,.024,.0195))
  both(b,m.cover,cover)
  const tucked=shrink(through(glassLine,(a,c)=>[a,c],.009,true),.0035,.0095)
  const layer=(d,outer,holes,fill=.03)=>{const f=under(d),k=nosed(f);return cut(f,k,[[[raw,outer.map(q=>k.at(...q))]],...holes.map(([kind,h])=>[[kind,h.map(q=>k.at(...q))]])],lattice(.42,1.06,.63,.79,fill))}
  const [inner,cup,side]=[bezelIn,bowl,blinker].map(keys=>through(keys,(a,c)=>[a,c],.0085,true))
  both(b,m.bezel,layer(.008,tucked,[[{inset:0,roll:.0022,depth:.011},inner]]))
  both(b,m.divide,layer(.0125,tucked,[[{inset:0,roll:.0016,depth:.012},cup],[{inset:0,roll:.0016,depth:.012},side]]))
  const patch=(mat,loop,d,{at:[cx,cy],span:[w,h]})=>{
    const f=under(d),k=nosed(f),grown=shrink(loop,-.003,.012)
    const mesh=cut(f,k,[[[raw,grown.map(q=>k.at(...q))]]],lattice(.42,1.06,.63,.79,.03),{rows:0})
    for(const s of [-1,1])lay(b,mat,mesh,(x,y)=>[.5-.5*(x-s*cx)/w,.5+.5*(y-cy)/h],s)
  }
  patch(m.head,cup,.021,lampChart.head)
  patch(m.position,side,.021,lampChart.position)
  if(b.compact)return
  // A comb of dark teeth runs down the outer edge, a fine one along the foot.
  const teeth=(from,to,n,tall,mat)=>{
    const f=under(.0088),k=nosed(f),A=through(from,k.at,.004),B=through(to,k.at,.004)
    const a=count(A,n),c=count(B,n),p=[],N=[],index=[]
    a.forEach((q,i)=>{
      const r=c[i],v=p.length,up=a[min(n,i+1)].map((v,k)=>v-a[max(0,i-1)][k]),l=hypot(...up),g=unit(gradient(f,q))
      for(const [o,t] of [[q,-1],[r,-1],[r,1],[q,1]]){p.push(o.map((v,k)=>v+up[k]/l*tall*t));N.push(g)}
      index.push(v,v+1,v+2,v,v+2,v+3)
    })
    both(b,mat,pack(p,N,index))
  }
  teeth([[.8047,.7464],[.8032,.7193],[.8006,.6922],[.7974,.665],[.795,.645]],[[.7955,.7467],[.794,.7197],[.7914,.6926],[.7884,.6655],[.7862,.6456]],17,.0011,m.bezel)
  teeth(drawn([[.49,.6365],[.56,.6368],[.66,.6372]]),drawn([[.4925,.6405],[.56,.6408],[.66,.6412]]),70,.0007,m.bowl)
}

export function loganFace(batches,m,entry){
  const {body,front}=batches
  headlamps(batches,m)
  both(front,m.ends,moulding(),endUV)
  frame(front,m)
  grille(front,m)
  const at=(x,y)=>across(nose,x,y)
  const {O,up}=shield(front,m,shieldKeys,nose,at,(x,y)=>[.5-x/.106,artFoot+(1-artFoot)*(y-.6395)/.1025],{proudness:.006})
  lay(front,m.slats,loft([O.map(p=>up(p,.0025)),O.map(p=>[p[0]*.92,p[1],p[2]+.03])],{loop:true}),null)
  greyBand(front,m)
  lowerPart(front,m)
  registration(front,m,m.plate,{y:.4585,z:-2.0885,end:-1})
  // Nothing behind the bumper is lit.
  const back=nosed((x,y,z)=>inter(nose(x,y,z)+.062,field(x,y,z)+.05,.03)),rows=seq(9,.25,.755)
  both(body,m.grille,loft(rows.map(y=>seq(18,0,upToWheel(back,y,1.03,-1)).map(s=>back.at(s,y)))))
}
