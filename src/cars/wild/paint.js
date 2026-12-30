import {above,contours,summit} from './varf/map.js'

// Drawn in millimetres from the axle midpoint, on the same sheet as the wings,
// doors and box arches, so every band runs on across the joints.
function write(c,word,x,y,w,h,tint,font='italic 900'){
  c.save()
  c.translate(x,y)
  c.fillStyle=tint;c.textAlign='center';c.textBaseline='middle'
  c.font=font+' '+h+'px Arial, sans-serif'
  c.scale(w/c.measureText(word).width,1)
  c.fillText(word,0,0)
  c.restore()
}
const fill=(c,colour,points)=>{
  c.beginPath()
  for(const [x,y] of points)c.lineTo(x,y)
  c.closePath();c.fillStyle=colour;c.fill()
}
const orange='#ef6a1c'

export function wildFlanks(c,e,s){
  const x=z=>-s*z
  const path=(colour,...pts)=>fill(c,colour,pts.map(([z,y])=>[x(z),-y]))
  if(e.wild==='varf')return mapFlank(c,e,x)
  if(e.wild==='coasta')return climb(c,e,x)
  if(e.id==='haiduc'){
    // Three bands climb from the front wheel to the tail, over a red base.
    const rise=(d,l)=>[[-1130,366+d],[-560-l,366+d],[470-l,560+d*.9],[1120-l*1.15,1000]]
    for(const [d,l,tint] of [[150,150,e.detail],[84,84,orange],[14,14,'#f3f0e6'],[0,0,e.accent]])
      path(tint,...rise(d,l),[2400,1000],[2400,0],[-1130,0])
    write(c,'HAIDUC',x(1762),-748,340,72,'#fff7e6')
    write(c,'DACIA 1410 MAXI',x(40),-262,760,70,'#fff7e6')
  }else{
    // Cream sill and a dragon's back of scales running up over the rear wheel.
    path(e.accent,[-2400,0],[-2400,354],[-420,354],[330,430],[2400,430],[2400,0])
    path(e.detail,[-2400,354],[-420,354],[330,430],[2400,430],[2400,452],[322,452],[-424,376],[-2400,376])
    for(let i=0;i<5;i++){
      const z=430+i*196,h=505+Math.min(i,5)*47
      path('#084a31',[z,h],[z+190,h+60],[z+286,h+232],[z+150,h+176])
      path(i%2?e.detail:e.accent,[z+20,h+26],[z+176,h+78],[z+256,h+206],[z+140,h+158])
    }
    write(c,'BALAUR',x(1762),-748,340,72,e.accent)
    write(c,'DACIA 1410 MAXI',x(40),-262,760,70,'#0a3f2b')
  }
}
export function wildUpper(c,e){
  const stripe=(x,width,tint)=>{c.fillStyle=tint;c.fillRect(x,-2400,width,4800)}
  if(e.wild==='varf')return drawMap(c,e,'upper',(z,y)=>[y,z],[-2400,2400,-1000,1000])
  if(e.wild==='coasta')return overRoof(c,e)
  if(e.id==='haiduc'){
    stripe(-512,196,e.accent);stripe(-302,56,orange);stripe(-234,56,e.detail)
  }else{
    for(const s of [-1,1]){
      c.fillStyle=e.accent;c.fillRect(s>0?250:-388,-2400,138,4800)
      c.fillStyle=e.detail;c.fillRect(s>0?404:-432,-2400,28,4800)
    }
  }
}

// Heights in the colours of a relief map, then the lines on top of them.
function drawMap(c,e,place,to,area){
  for(const [level,tint] of e.tints){
    c.beginPath()
    for(const shape of above(e,level,...area,place)){
      shape.forEach(([z,y],i)=>i?c.lineTo(...to(z,y)):c.moveTo(...to(z,y)))
      c.closePath()
    }
    c.fillStyle=tint;c.fill()
  }
  c.strokeStyle=e.lines;c.lineJoin='round'
  for(const {index,closed,points} of contours(e,...area,place)){
    if(points.length<5)continue
    c.beginPath()
    // A smooth curve through the middles of the short pieces.
    const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],n=points.length
    const first=closed?mid(points[n-1],points[0]):points[0]
    c.moveTo(...to(...first))
    for(let i=closed?0:1;i<n-(closed?0:1);i++){
      c.quadraticCurveTo(...to(...points[i]),...to(...mid(points[i],points[(i+1)%n])))
    }
    if(!closed)c.lineTo(...to(...points[n-1]))
    c.lineWidth=index?7.5:3.4
    c.stroke()
  }
}
function mapFlank(c,e,x){
  drawMap(c,e,'flank',(z,y)=>[x(z),-y],[-2400,2400,0,1132])
  // Dark foot along the sills and up to the bumpers.
  fill(c,e.skirt,[[-2400,0],[-2400,372],[2400,372],[2400,0]].map(([z,y])=>[x(z),-y]))
  fill(c,e.detail,[[-2400,372],[-2400,389],[2400,389],[2400,372]].map(([z,y])=>[x(z),-y]))
  // The sign for a summit and its height, as printed on the map.
  const [z,y]=summit('flank')
  fill(c,e.label,[[z-24,y-17],[z+24,y-17],[z,y+25]].map(([z,y])=>[x(z),-y]))
  write(c,String(e.peak),x(z),-y+62,168,60,e.label,'900')
  write(c,e.name.toUpperCase(),x(z),-y+126,322,46,e.label,'900')
  write(c,'DACIA 1304 VÂRF',x(-60),-268,860,72,e.foot)
}

// The road up the hill: asphalt with a dashed line in the middle, laid over the
// car in hairpins that climb from the front wheel to the engine.
const lanes=74
function asphalt(c,e,trace){
  for(const [width,tint,dash] of [[lanes+16,e.line,[]],[lanes,e.road,[]],[7,e.line,[46,34]]]){
    c.beginPath();trace()
    c.lineWidth=width;c.strokeStyle=tint;c.lineJoin='round';c.lineCap='butt';c.setLineDash(dash);c.stroke()
  }
  c.setLineDash([])
}
function climb(c,e,x){
  const at=(z,y)=>[x(z),-y],turn=66
  // Three runs across the doors, each a little higher at its far end.
  const runs=[[-2400,322,720,392],[720,392+2*turn,60,560],[60,560+2*turn,2400,800]]
  asphalt(c,e,()=>{
    c.moveTo(...at(runs[0][0],runs[0][1]))
    runs.forEach(([z0,y0,z1,y1],i)=>{
      c.lineTo(...at(z1,y1))
      const next=runs[i+1]
      if(!next)return
      // Half a turn round the end of the run.
      const side=Math.sign(z1-z0),[z2,y2]=next,k=1.32*(y2-y1)/2
      c.bezierCurveTo(...at(z1+side*k,y1+side*k*(y1-y0)/(z1-z0)),...at(z2+side*k,y2+side*k*(next[3]-y2)/(next[2]-z2)*-1),...at(z2,y2))
    })
  })
  write(c,e.name.toUpperCase(),x(1735),-600,250,54,e.ink)
  write(c,'DACIA 1100 S COASTĂ',x(-20),-282,700,46,e.ink)
}
function overRoof(c,e){
  asphalt(c,e,()=>{c.moveTo(-215,-2400);c.lineTo(-215,2400)})
  c.fillStyle=e.detail;c.fillRect(-126,-2400,22,4800)
}
