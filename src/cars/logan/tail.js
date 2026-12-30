import {field,tailBand,bandCrease,tailSkirt,cast,archPoint,mix,ramp,smooth} from './shape.js'
import {cut,net,lattice,through,lay,raw,gradient,unit} from './cut.js'
import {proud,tailed,facing,shrink,both,loft,fan,ribbon,count,endUV,floorOf,upToWheel} from './fit.js'
import {shield,registration,shieldKeys} from './face.js'
import {write} from './letters.js'
import {artFoot} from './paint.js'
import {endWall} from './ends.js'
import {behind,lines} from './lines.js'
import {seq,tau} from '../dacia1300/extSurface.js'

// The back of the car: tail lamps built up in layers, the bumper with its grey
// band and deep plate recess, and the badges on the boot lid. Outlines are
// [x, y] from straight behind, read off a photograph through its solved camera.
const {cos,sin,PI,hypot,min,max}=Math
const plain=(...p)=>p
const rad=PI/180
const across=(f,x,y)=>cast(f,[x,y,1.5],[0,0,1],0,.8)
const low=proud(tailSkirt,-.0015)
const ledge={inset:.0012,roll:.0032,depth:.03},foot0={inset:.0015,roll:.0035,depth:.02}
const arch={inset:.001,roll:.006,depth:.026},brim={inset:.001,roll:.007,depth:.03}
const crease={inset:.0019,roll:.0016,depth:.009}
const rim=(f,from,to,d=.0005,step=.012)=>{
  const n=Math.round(Math.abs(to-from)*rad*.36/step)
  return seq(n,from,to).map(a=>{const [z,y]=archPoint(1,a*rad,d);return cast(f,[.3,y,z],[1,0,0],0,.75)})
}

// The fold where the band turns into the shelf below the boot lid. It climbs
// beside the lid's corner to the foot of the lamp.
const fold=[[0,.6565],[.15,.6565],[.3,.657],[.4,.6585],[.445,.6615],[.478,.6675],[.5,.678],[.517,.6925],[.5295,.7075],[.5385,.722],[.5441,.735]]
function greyBand(b,m){
  const sheet=tailed(tailBand),N=facing(tailBand,1),l=lines(),flat=line=>line.map(sheet.to)
  const wheel=flat(rim(tailBand,74,38.6)),[z0,y0]=archPoint(1,74*rad),[z1,y1]=archPoint(1,38.6*rad)
  const under=through(N([[0,.5875],[.2,.587],[.39,.586],[.53,.586],[.654,.5835],[.7326,.5795],[1.968,.576,1],[1.811,.564,1],[1.7,.553,1],[z1,y1,1]]),plain,.004)
  const ridge=through(N(fold),plain,.004),seat=flat([...l.lampFoot].reverse().concat(l.bandSideRear.slice(1))).map(([s,y])=>[s,y-.0015])
  const top=through([...ridge.filter((_,i)=>i%4===0),ridge.at(-1),...seat.filter(([s],i)=>s>ridge.at(-1)[0]+.008&&s<seat.at(-1)[0]-.012&&i%2===0),...N([[z0,y0,1]])],plain,.002)
  // Columns stand closer together where the fold climbs.
  const picks=[],close=s=>smooth((s-.4)/.05)*(1-smooth((s-.53)/.05))
  for(let i=0,run=1;i<top.length;i++){if(i)run+=hypot(top[i][0]-top[i-1][0],top[i][1]-top[i-1][1])/(.026-.0155*close(top[i][0]));if(run>=1||i===top.length-1){picks.push(top[i]);run-=1}}
  const n=picks.length,s0=picks[0][0],s1=picks[n-1][0]
  let foot=picks.map(p=>p[0])
  for(let k=0;k<30;k++)foot=foot.map((s,i)=>i&&i<n-1?(foot[i-1]+2*s+foot[i+1])/4:s)
  const spot=(line,k,v)=>{let i=1;while(i<line.length-1&&(line[i][k]-v)*(line.at(-1)[k]-line[0][k])<0)i++;const [p,q]=[line[i-1],line[i]];return p[1-k]+(q[1-k]-p[1-k])*(v-p[k])/((q[k]-p[k])||1)}
  const sill=foot.map(s=>{const v=under.at(-1)[0]*(s-s0)/(s1-s0);return [v,spot(under,0,v)]})
  sill[n-1]=under.at(-1)
  const at=(i,y)=>{
    const [a,p]=sill[i],[c,q]=picks[i],t=(y-p)/(q-p),s=a+(c-a)*t
    const near=smooth(1-(s1-picks[i][0])/.16)
    return near>0?s+near*(spot(wheel,1,wheel.at(-1)[1]+(wheel[0][1]-wheel.at(-1)[1])*t)-(under.at(-1)[0]+(s1-under.at(-1)[0])*t)):s
  }
  const steps=[[0,-1],[.34,-1],[.7,-1],[1,-1],[1,-.5],[1,0],[1,.5],[1,1],[.72,2],[.42,2],[.18,2],[0,2]]
  const rows=steps.map(([k,part])=>picks.map(([s,q],i)=>{
    const p=sill[i][1],w=min(bandCrease(s),(p+q)/2+.02),h=min(mix(.007,.022,ramp(s,.6,.8)),(q-w)*.45)
    const y=part===2?q-(q-w-h)*k:part>-1&&k===1?w+h*part:p+(w-h-p)*k
    return sheet.at(at(i,y),y)
  }))
  rows[0]=sill.map(p=>sheet.at(...p));rows[rows.length-1]=picks.map(p=>sheet.at(...p))
  // Its upper edge: open along the shelf, rolled in along lamp and wing.
  const corner=picks.findIndex(([s])=>s>=ridge.at(-1)[0]-.004)
  const edges=[foot0,arch,Array(n-1).fill().map((_,i)=>n-1-i>corner?ledge:raw),raw]
  both(b,m.band,net(tailBand,rows,edges,{seam:true}),(x,y,z)=>[Math.sign(x||1)*(z<1.2?2.5-z:hypot(x,z-1.2)),y])
  // The shelf: a small round over the fold, then up and in below the lid.
  const lip=picks.slice(0,corner+1),edge=[...l.lidFoot].reverse().concat([...l.lidSide].reverse().slice(1).filter(p=>p[1]<.7465))
  const P=lip.map(p=>sheet.at(...p)),Q=count(edge,P.length-1)
  const shelf=[0,.25,.5,.75,1].map(t=>[t,0]).concat([[1,.3],[1,.62],[1,1],[1,1.35]])
  const face=P.map((p,i)=>{
    const a=P[max(0,i-1)],c=P[min(P.length-1,i+1)],n0=unit(gradient(tailBand,p)),T=c.map((v,k)=>v-a[k])
    let up=unit([T[1]*n0[2]-T[2]*n0[1],T[2]*n0[0]-T[0]*n0[2],T[0]*n0[1]-T[1]*n0[0]])
    const q=[Q[i][0],Q[i][1]-.0055,Q[i][2]-.001],D=unit(q.map((v,k)=>v-p[k]))
    if(up[0]*D[0]+up[1]*D[1]+up[2]*D[2]<0)up=up.map(v=>-v)
    const r=.0045,A=p.map((v,k)=>v+up[k]*r),B=A.map((v,k)=>v+D[k]*r)
    return ([t,far])=>far?B.map((v,k)=>v+(q[k]-v)*far):p.map((v,k)=>v*(1-t)*(1-t)+2*A[k]*t*(1-t)+B[k]*t*t)
  })
  const mesh=loft(shelf.map(row=>face.map(at=>at(row))))
  for(let i=0;i<mesh.position.length;i+=3)if(Math.abs(mesh.position[i])<1e-5){mesh.position[i]=0;mesh.normal[i]=0}
  both(b,m.band,mesh,(x,y,z)=>[Math.sign(x||1)*hypot(x,z-1.2),y+(2.16-z)*.5])
}

// Plate recess: its outer corner line and the edge of the floor 30 mm in.
const recessOut=[[.383,.603],[.38,.588],[.366,.545],[.351,.505],[.337,.4675]],recessLow=[[.337,.4675],[.325,.4575],[.296,.447],[.24,.4425],[.1,.442],[0,.442]]
const floorOut=[[.302,.603],[.3,.588],[.2965,.545],[.291,.505],[.285,.4755]],floorLow=[[.285,.4755],[.277,.464],[.26,.4555],[.22,.4525],[.1,.4525],[0,.4525]]
const hook=[[.456,.521],[.464,.535],[.482,.542],[.505,.539],[.5185,.527],[.522,.503],[.515,.48],[.498,.4645],[.48,.4625],[.463,.471],[.457,.493]]
const notch=[[.476,.351],[.468,.392],[.457,.41],[.44,.4165],[.392,.413],[.366,.401],[.347,.378],[.331,.35]]

function skirt(b,m){
  const sheet=tailed(low),N=facing(low,1),A=(x,y)=>across(low,x,y),step=.013
  const flank=keys=>through(N(keys),sheet.at,step),front=keys=>through(keys,A,step)
  const [z0,y0]=archPoint(1,37.4*rad),[z1,y1]=archPoint(1,23*rad),[z2,y2]=archPoint(1,-1.6*rad)
  const top=flank([[.383,.603],[.53,.6],[.654,.597],[.7326,.593],[1.968,.589,1],[1.811,.577,1],[1.7,.565,1],[z0,y0,1]])
  const bend=[[.337,.4675],[.4,.469],[.453,.4695],[.53,.47],[.632,.4693],[.7,.4655],[.7305,.4635],[1.9877,.4618,1],[1.873,.4574,1],[1.74,.452,1],[z1,y1,1]]
  const line=flank(bend),high=rim(low,37.4,23),deep=rim(low,23,-1.6)
  const corner=flank([[z2,y2,1],[1.71,.2995,1],[1.767,.309,1],[1.834,.318,1],[1.928,.327,1],[.7147,.333],[.6915,.3372],[.644,.345],[.564,.3505],[.476,.351]])
  const middle=flank([[.331,.35],[.17,.35],[.09,.3485],[0,.348]]),straight=flank([[.476,.351],[.41,.351],[.331,.35]])
  const side=front(recessOut),under=front(recessLow),seam=seq(3,.348,.442).map(y=>A(0,y))
  const hole={inset:0,roll:.0035,depth:.03}
  // The towing eye sits in a hole that crosses the crease.
  const eye=through(hook,A,.0095,true),near=(x)=>line.reduce((a,p,i)=>Math.abs(p[0]-x)<Math.abs(line[a][0]-x)?i:a,0)
  const level=p=>{const q=line[near(p[0])];return p[1]-q[1]}
  const left=near(.4595),right=near(.5085),turn=eye.findIndex((p,i)=>level(p)<0&&level(eye[(i+eye.length-1)%eye.length])>=0)
  const ring=[...eye.slice(turn),...eye.slice(0,turn)],split=ring.findIndex(p=>level(p)>=0)
  const lowArc=ring.slice(0,split),highArc=ring.slice(split)
  const ordered=(list,from)=>hypot(...list[0].map((v,k)=>v-from[k]))<hypot(...list.at(-1).map((v,k)=>v-from[k]))?list:[...list].reverse()
  const back=list=>[...list].reverse()
  const cutEye=arc=>[[crease,line.slice(0,left)],[hole,ordered(arc,line[left])],[crease,line.slice(right+1)]]
  const fill=lattice(.02,1.62,.36,.585,.029,.023)
  for(const s of [-1,1]){
    const towed=s>0
    const upper=[[raw,top],[arch,high],...(towed?back(cutEye(highArc)).map(([k,l])=>[k,back(l)]):[[crease,back(line)]]),[raw,back(side)]]
    const lower=[...(towed?cutEye(lowArc):[[crease,line]]),[arch,deep],[brim,corner],...(towed?[[brim,straight]]:[[hole,front(notch)]]),[brim,middle],[raw,seam],[raw,back(under)]]
    for(const outline of [upper,lower])lay(b,(m.back||m.ends),cut(low,sheet,[outline],fill,{seam:true}),endUV,s)
  }
  // Slanted walls and the floor behind the plate.
  const D=-.03,wall=[[0,0],[.06,-.0008],[.15,-.004],[.5,D*.52],[.86,D*.95],[1,D]]
  both(b,(m.back||m.ends),ribbon(low,side,front(floorOut),wall,{step:.014}),endUV)
  both(b,(m.back||m.ends),ribbon(low,under,front(floorLow),wall,{step:.022}),endUV)
  const floor=proud(low,D),F=(x,y)=>across(floor,x,y),plan=tailed(floor)
  const edge=[[raw,through(floorOut,F,.016)],[raw,through(floorLow,F,.03)],[raw,[F(0,.4525),F(0,.53),F(0,.603)]],[raw,through([[0,.603],[.302,.603]],F,.03)]]
  both(b,(m.back||m.ends),cut(floor,plan,[edge],lattice(.02,.3,.47,.59,.06,.05),{rows:0,seam:true}),endUV)
  // The style line is a fine groove right round the bumper.
  for(const part of [line.slice(0,left),line.slice(right+1)])both(b,m.grille,floorOf(part,low,false,.006,.0062))
  // Painted loop in a deep pocket, with the round end of its bar below.
  const c=[.489,.5025],z=across(low,...c)[2]
  const well=rows=>loft(rows.map(([k,d])=>hook.map(([x,y])=>{const p=A(x,y);return [c[0]+(x-c[0])*k,c[1]+(y-c[1])*k,p[2]-d]})),{loop:true})
  lay(b,(m.back||m.ends),well([[1,.004],[.98,.01],[.945,.02]]),endUV)
  lay(b,m.garnet,well([[.945,.02],[.92,.027],[.84,.036]]),null)
  lay(b,m.grille,fan(hook.map(([x,y])=>[c[0]+(x-c[0])*.86,c[1]+(y-c[1])*.86,z-.036]),[...c,z-.036],[0,0,1]),null)
  const metal=m.cup?m.steel:m.ivory
  b.grid(metal,seq(24,0,tau),seq(10,0,tau),(a,t)=>{const r=.0205+.0078*cos(t);return [.4895+r*cos(a),.5045+r*sin(a)*.4+.0078*sin(t)*.92,z-.0105+r*sin(a)*.92-.0078*sin(t)*.4]})
  b.grid(metal,seq(14,0,tau),[[.0002,.0035],[.004,.003],[.0072,.0008],[.0088,-.003],[.0088,-.028]].map((v,i)=>i),(a,i)=>{const [r,d]=[[.0002,.0035],[.004,.003],[.0072,.0008],[.0088,-.003],[.0088,-.028]][i];return [.4895+r*cos(a),.483+r*sin(a),z-.0145+d]})
  // Pocket round the tail pipe on the left.
  const pocket=d=>notch.map(([x,y])=>{const p=A(x,y);return [p[0],p[1],p[2]-d]}),deepest=pocket(.075)
  lay(b,m.grille,loft([pocket(.03),deepest]),null,-1)
  lay(b,m.grille,loft([deepest,deepest.map(([x,,z])=>[x,.3,z])]),null,-1)
  registration(b,m,m.rearPlate,{y:.5135,z:2.13,end:1})
  // Plate lamps under the overhang of the band.
  for(const s of [-1,1])b.box(m.mould,[s*.105,.588,2.116],[.062,.012,.03],.003)
}

// ---- Tail lamps ----------------------------------------------------------
const lens=proud(field,.0012)
const lampLoop=[[.615,1.068],[.6085,1.056],[.604,1.046],[.5995,1.0175],[.595,.987],[.579,.926],[.56,.849],[.543,.786],[.531,.744],[.5305,.7355],[.538,.733],[.6,.731],[.69,.727],[.748,.7265],[.7555,.731],[.7565,.75],[.756,.778],[.751,.847],[.738,.924],[.72,.985],[.701,1.04],[.6965,1.052],[.689,1.063],[.664,1.071],[.637,1.074],[.623,1.0725]]
const amber=[[.5895,.9285],[.626,.929],[.6563,.9285],[.655,.9],[.653,.879],[.6485,.862],[.641,.849],[.632,.8405],[.62,.834],[.592,.8275],[.566,.8225],[.5615,.8245],[.5645,.838],[.5757,.881],[.5868,.921]]
const flutes=[[.5915,.9345],[.63,.934],[.6605,.934],[.6635,.985],[.6675,1.03],[.6695,1.05],[.664,1.0585],[.638,1.06],[.6235,1.0565],[.6135,1.041],[.6065,1.0],[.5975,.955]]
const clear=[[.6069,.8069],[.6129,.8145],[.6581,.8223],[.6938,.8272],[.6986,.8243],[.7072,.8129],[.7126,.7995],[.7125,.7932],[.7103,.7804],[.6972,.7464],[.693,.7427],[.6609,.7431],[.6251,.7432],[.6186,.7491],[.6078,.7703],[.6047,.7814],[.6044,.7932]]
const box=keys=>{const x=keys.map(k=>k[0]),y=keys.map(k=>k[1]),a=min(...x),c=min(...y),w=max(...x)-a,h=max(...y)-c;return (X,Y)=>[(Math.abs(X)-a)/w,(Y-c)/h]}

function tailLamps({body:b},m){
  const sheet=tailed(lens),at=(x,y)=>behind(x,y,lens)
  const line=through(lampLoop,at,.0125,true)
  both(b,m.cover,cut(lens,sheet,[[[{inset:.0004,roll:.0026,depth:.013},line]]],lattice(.62,1.12,.74,1.06,.032,.026)))
  const flat=line.map(sheet.to),under=d=>{const f=proud(lens,-d);return {f,k:tailed(f)}}
  const loops=d=>{const {k}=under(d);return pts=>pts.map(q=>k.at(...q))}
  // Straight from key to key, so that the corners of the windows stay sharp.
  const drawn=keys=>keys.flatMap((p,i)=>{const q=keys[(i+1)%keys.length],n=Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/.0105));return Array.from({length:n},(_,j)=>sheet.to(at(mix(p[0],q[0],j/n),mix(p[1],q[1],j/n))))})
  const tucked=shrink(flat,.0022,.0125),inner=shrink(flat,.006,.0125).map(([s,y])=>[s+.001*ramp(s,.6,.68),y+.0032*(1-ramp(y,.735,.775))])
  // Dark ruby where the lens turns towards the metal.
  {const {f,k}=under(.0055),p=loops(.0055);both(b,m.edge,cut(f,k,[[[raw,p(tucked)]],[[{inset:0,roll:.0012,depth:.004},p(inner)]]],[]))}
  const d=.0085,{f,k}=under(d),p=loops(d)
  const windows=[amber,flutes,clear].map(drawn)
  both(b,m.tail,cut(f,k,[[[raw,p(tucked)]],...windows.map(w=>[[{inset:0,roll:.0008,depth:.004},p(w)]])],lattice(.62,1.12,.74,1.06,.034,.03)),(x,y)=>[(Math.abs(x)-.53)/.23,(y-.72)/.36])
  const pane=(mat,keys,loop,s,rise=0)=>{
    const {f,k}=under(d+.0028-rise),mesh=cut(f,k,[[[raw,shrink(loop,-.0022,.0125).map(q=>k.at(...q))]]],lattice(.62,1.12,.74,1.06,.03),{rows:0})
    for(const side of s?[s]:[-1,1])lay(b,mat,mesh,box(keys),side)
  }
  pane(m.indicator,amber,windows[0])
  pane(m.brake,flutes,windows[1])
  pane(m.reverse,clear,windows[2],1,.004)
  pane(m.reflex,clear,windows[2],-1,.004)
}

// ---- Boot lid ------------------------------------------------------------
function lid({trunk:b},m){
  const at=(x,y)=>{const p=behind(Math.abs(x),y);return [x,y,p[2]]}
  const keys=shieldKeys.map(([x,y])=>[x*.83,.938+(y-.6395)*.995])
  shield(b,m,keys,field,at,(x,y)=>[.5+x/.088,artFoot+(1-artFoot)*(y-.938)/.102],{proudness:.0045,rim:.0044})
  // Lock barrel with its collar.
  const p=at(0,.865),n=unit(gradient(field,p)),ring=rows=>loft(rows.map(([r,d])=>seq(28,0,tau).map(a=>[r*cos(a),.865+r*sin(a)*n[2],p[2]-r*sin(a)*n[1]].map((v,k)=>v+n[k]*d))))
  lay(b,m.chrome,ring([[.0142,-.001],[.0142,.0022],[.0132,.0036],[.0116,.0038],[.0108,.0028],[.0106,.0012],[.004,.0009],[.0002,.0009]]),null)
  b.box(m.grille,[0,.865,p[2]+.0016],[.0022,.0085,.0012])
  // Bright letters on a black foot that frames each stroke.
  for(const [word,o] of [['LOGAN',{x0:-.5563,x1:-.4205,y0:1.0007,tall:.0162}],['1.6 MPI',{x0:.4322,x1:.5304,y0:.9935,tall:.0168,slant:.13}]]){
    write(b,m.mould,field,at,word,{...o,w:.0045,h:.0017})
    write(b,m.chrome,field,at,word,{...o,w:.003,h:.0042})
  }
  // Small dark plate with the maker's name.
  const name=[-.503,-.412,.9765,.9935],loop=(d,k=0)=>[[name[0]+k,name[2]+k],[(name[0]+name[1])/2,name[2]+k],[name[1]-k,name[2]+k],[name[1]-k,name[3]-k],[(name[0]+name[1])/2,name[3]-k],[name[0]+k,name[3]-k]].map(([x,y])=>{const q=at(x,y),N=unit(gradient(field,q));return q.map((v,i)=>v+N[i]*d)})
  lay(b,m.mould,loft([loop(-.0005),loop(.0016),loop(.0022,.0006)],{loop:true}),null)
  const face=loop(.0022,.0006)
  lay(b,m.shield,loft([[face[0],face[1],face[2]],[face[5],face[4],face[3]]]),(x,y)=>[(x-name[0])/(name[1]-name[0]),artFoot*(.06+.88*(y-name[2])/(name[3]-name[2]))])
}

export function loganTail(batches,m){
  const {rear}=batches
  tailLamps(batches,m)
  greyBand(rear,m)
  skirt(rear,m)
  lid(batches,m)
  // Painted end of the body behind the bumper, round to the wheel arches.
  const back=tailed(endWall)
  both(batches.body,m.arch,loft(seq(6,.33,.7).map(y=>seq(16,0,upToWheel(back,y,1.0,1)).map(s=>back.at(s,y)))))
}
