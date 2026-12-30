import {DoubleSide,MeshBasicMaterial,MeshStandardMaterial,RepeatWrapping} from 'three'
import {texture} from '../dacia1300/extSurface.js'
import {random} from '../../noise.js'
import {tones} from './interior.js'

// Everything printed, woven or grained in the Logan's cabin, drawn here.
const rad=Math.PI/180
const type=(c,text,x,y,size,color='#e9ebec',weight='600')=>{
  c.font=`${weight} ${size}px "Helvetica Neue", Arial, sans-serif`
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=color
  c.fillText(text,x,y)
}
const wrap=(map,repeat=1)=>{map.wrapS=map.wrapT=RepeatWrapping;map.repeat.set(repeat,repeat);return map}

// ---- Fabrics and grains ---------------------------------------------------------
function leather(){
  const r=random(2004)
  return wrap(texture(512,512,(c,w,h)=>{
    c.fillStyle='#9a9a9a';c.fillRect(0,0,w,h)
    // Small rounded cells with dark creases between them.
    for(let i=0;i<5200;i++){
      const x=w*r(),y=h*r(),s=2.6+4.2*r()
      for(const dx of [0,x<12?w:x>w-12?-w:0])for(const dy of [0,y<12?h:y>h-12?-h:0]){
        c.fillStyle=`rgba(${r()<.5?'255,255,255':'30,30,30'},.16)`
        c.beginPath();c.ellipse(x+dx,y+dy,s,s*.72,r()*3.1,0,6.3);c.fill()
        c.strokeStyle='rgba(20,20,20,.2)';c.lineWidth=.8;c.stroke()
      }
    }
  }),1.6)
}
function knit(){
  return wrap(texture(256,256,(c,w,h)=>{
    c.fillStyle='#d4d6da';c.fillRect(0,0,w,h)
    for(let j=0;j<h;j+=4)for(let i=0;i<w;i+=4){
      c.fillStyle=(i/4+j/4)%2?'#f4f5f8':'#a9acb4';c.fillRect(i,j,3,4)
    }
    const r=random(31)
    for(let i=0;i<900;i++){c.fillStyle=`rgba(40,44,60,${.05+.08*r()})`;c.fillRect(w*r(),h*r(),2+7*r(),1.4)}
  }),2.2)
}
// Short dark flecks on the middle of the seats and on the doors.
function flecks(){
  const r=random(1410)
  return wrap(texture(1024,1024,(c,w,h)=>{
    c.fillStyle='#f1f3f8';c.fillRect(0,0,w,h)
    for(let j=0;j<h;j+=8)for(let i=0;i<w;i+=8){c.fillStyle=(i/8+j/8)%2?'rgba(255,255,255,.5)':'rgba(96,102,120,.24)';c.fillRect(i,j,7,8)}
    c.lineCap='round'
    const n=15,step=w/n
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=(i+.5*(j&1)+.56*(r()-.5)+.5)*step,y=(j+.5+.56*(r()-.5))*step,a=r()*3.14,l=6+13*r()
      for(const dx of [0,-w])for(const dy of [0,-h]){
        c.strokeStyle='rgba(44,48,66,.68)';c.lineWidth=11+7*r()
        c.beginPath();c.moveTo(x+dx,y+dy)
        c.quadraticCurveTo(x+dx+l*Math.cos(a+.7),y+dy+l*Math.sin(a+.7),x+dx+1.7*l*Math.cos(a),y+dy+1.7*l*Math.sin(a));c.stroke()
      }
    }
  }),.47)
}
function felt(){
  const r=random(77)
  return wrap(texture(256,256,(c,w,h)=>{
    c.fillStyle='#e6e6e4';c.fillRect(0,0,w,h)
    for(let i=0;i<9000;i++){const v=r()<.5?0:255;c.fillStyle=`rgba(${v},${v},${v},${.04+.07*r()})`;c.fillRect(w*r(),h*r(),1.2+2*r(),1.2)}
  }),1.3)
}

// Finishes for the driver's view. Every colour comes from the photographs.
export function trimPaint(){
  const hide=leather(),cloth=knit(),spots=flecks(),pile=felt()
  const make=(color,roughness,more={})=>new MeshStandardMaterial({color,roughness,metalness:0,side:DoubleSide,...more})
  const grained=(color,roughness,bumpScale)=>make(color,roughness,{bumpMap:hide,bumpScale})
  const m={
    dash:grained(tones.dash,.72,.55),under:grained(tones.under,.66,.5),dark:make(tones.dark,.52),gloss:make(tones.gloss,.6),
    silver:make(tones.silver,.44,{metalness:.32}),card:grained(tones.card,.63,.42),lining:make(tones.lining,.94,{map:pile}),
    cloth:make(tones.cloth,.95,{map:cloth}),weave:make(tones.weave,.95,{map:spots}),shell:grained(tones.shell,.64,.4),
    carpet:make(tones.carpet,1,{map:pile}),leather:grained(tones.leather,.57,.6),rim:grained(tones.rim,.5,.5),pad:grained(tones.pad,.57,.7),
    seam:make(tones.seam,.9),trim:make(tones.trim,.28,{metalness:.75}),metal:make(tones.metal,.42,{metalness:.55}),
    red:make(tones.red,.5),yellow:make(tones.yellow,.5),lens:make(tones.lens,.35)
  }
  m.print=make(0xffffff,.55,{map:consolePrint(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
  for(const [k,v] of Object.entries(m))v.name='Logan '+k
  return m
}

// ---- Symbols ------------------------------------------------------------------------
// Drawn in a box from -1 to 1.
const draw={
  oil(c){c.beginPath();c.moveTo(-.86,-.1);c.lineTo(-.5,.12);c.lineTo(-.5,.5);c.lineTo(.4,.5);c.lineTo(.86,-.28);c.lineTo(.3,.02);c.lineTo(.08,-.18);c.lineTo(-.62,-.18);c.stroke();c.beginPath();c.moveTo(-.16,-.2);c.lineTo(-.16,-.42);c.moveTo(-.36,-.42);c.lineTo(.04,-.42);c.stroke();c.beginPath();c.arc(.88,.12,.09,0,7);c.fill()},
  charge(c){c.strokeRect(-.78,-.36,1.56,.92);c.fillRect(-.58,-.58,.3,.2);c.fillRect(.28,-.58,.3,.2);c.fillRect(-.56,.04,.34,.11);c.fillRect(.24,.04,.34,.11);c.fillRect(.355,-.075,.11,.34)},
  temperature(c){c.beginPath();c.moveTo(0,-.8);c.lineTo(0,.24);c.stroke();c.beginPath();c.arc(0,.34,.2,0,7);c.fill();for(const y of [-.66,-.36,-.06]){c.fillRect(.08,y,.32,.11)}c.beginPath();c.moveTo(-.86,.6);c.quadraticCurveTo(-.64,.42,-.43,.6);c.moveTo(.43,.6);c.quadraticCurveTo(.64,.78,.86,.6);c.stroke()},
  brake(c){c.beginPath();c.arc(0,0,.52,0,7);c.stroke();for(const s of [0,Math.PI]){c.beginPath();c.arc(0,0,.8,s-.8,s+.8);c.stroke()}c.fillRect(-.07,-.33,.14,.4);c.beginPath();c.arc(0,.24,.09,0,7);c.fill()},
  engine(c){c.beginPath();for(const [i,[x,y]] of [[-.62,-.24],[-.3,-.24],[-.16,-.42],[.3,-.42],[.42,-.22],[.6,-.22],[.6,-.04],[.8,-.04],[.8,.5],[.6,.5],[.6,.32],[.44,.52],[-.34,.52],[-.5,.32],[-.62,.32]].entries())i?c.lineTo(x,y):c.moveTo(x,y);c.closePath();c.stroke();c.fillRect(-.88,-.14,.12,.42);c.fillRect(-.12,-.66,.42,.11)},
  reserve(c){c.strokeRect(-.52,-.66,.72,1.3);c.fillRect(-.38,-.5,.44,.36);c.fillRect(-.66,.62,1,.12);c.beginPath();c.moveTo(.22,-.1);c.lineTo(.42,-.1);c.lineTo(.42,.42);c.quadraticCurveTo(.56,.62,.68,.42);c.lineTo(.68,-.3);c.lineTo(.42,-.56);c.stroke()},
  lights(c){c.beginPath();c.arc(.06,0,.52,-1.57,1.57);c.lineTo(-.06,.52);c.quadraticCurveTo(-.3,0,-.06,-.52);c.closePath();c.stroke();for(const y of [-.42,-.14,.14,.42]){c.beginPath();c.moveTo(-.3,y);c.lineTo(-.84,y+.16);c.stroke()}},
  window(c){c.beginPath();c.moveTo(-.6,.5);c.lineTo(-.6,-.1);c.quadraticCurveTo(-.4,-.56,.02,-.56);c.lineTo(.6,-.56);c.lineTo(.6,.5);c.closePath();c.stroke();c.beginPath();c.moveTo(.1,-.3);c.lineTo(.1,.3);c.moveTo(-.1,.1);c.lineTo(.1,.32);c.lineTo(.3,.1);c.stroke()},
  heated(c){c.strokeRect(-.7,-.46,1.4,.92);for(const x of [-.34,0,.34]){c.beginPath();c.moveTo(x,.34);c.bezierCurveTo(x-.2,.1,x+.2,-.1,x,-.34);c.stroke()}},
  lock(c){c.fillRect(-.42,-.06,.84,.62);c.beginPath();c.arc(0,-.08,.29,Math.PI,0);c.stroke()},
  hazard(c){for(const s of [.74,.4]){c.beginPath();c.moveTo(0,-s);c.lineTo(s*.92,s*.62);c.lineTo(-s*.92,s*.62);c.closePath();c.stroke()}}
}
const symbol=(c,name,x,y,size,color,line=.13)=>{
  c.save();c.translate(x,y);c.scale(size,size)
  c.strokeStyle=c.fillStyle=color;c.lineWidth=line;c.lineJoin=c.lineCap='round'
  draw[name](c);c.restore()
}

// ---- Radio, switches, heater and the marks on the wheel ----------------------------------
const sheet=1024
export const areas={
  radio:[0,0,1024,296],switches:[0,300,1000,200],fan:[0,512,256,256],heat:[256,512,256,256],flow:[512,512,256,256],
  gate:[768,512,256,256],badge:[0,776,512,200],bag:[520,776,300,120],side:[520,904,300,60],stalk:[830,776,190,200]
}
// Corner of an area as texture coordinates, v upwards.
export const place=([x,y,w,h])=>(u,v)=>[(x+w*u)/sheet,1-(y+h*(1-v))/sheet]
function relief(c,text,x,y,size,spread){
  c.letterSpacing=spread+'px'
  for(const [d,tone] of [[-2.4,'rgba(4,5,7,.62)'],[2.6,'rgba(214,220,230,.3)'],[0,'rgba(58,61,67,.95)']])type(c,text,x+spread/2,y+d,size,tone,'800')
  c.letterSpacing='0px'
}
function consolePrint(){
  return texture(sheet,sheet,c=>{
    c.clearRect(0,0,sheet,sheet)
    // Radio: legends round the two pads, preset numbers, the name at the slot.
    type(c,'CLARION',520,268,17,'#b9bcbe','700')
    type(c,'RDS',908,40,17,'#c8cbcd');type(c,'4×15W',836,40,15,'#8d9092')
    type(c,'VOL',122,28,16,'#a8abad');type(c,'▲',122,132,18,'#d8dadb');type(c,'▼',122,240,18,'#d8dadb')
    type(c,'◀◀',902,186,17,'#d8dadb');type(c,'▶▶',958,186,17,'#d8dadb');type(c,'SRC',930,262,15,'#a8abad')
    for(let j=0;j<2;j++)for(let i=0;i<3;i++)type(c,String(1+i+3*j),284+68*i,166+66*j,26,'#e6e8e9')
    c.fillStyle='rgba(18,24,34,.95)';c.fillRect(496,142,300,96)
    type(c,'FM 1  104.8',648,190,38,'#d98a34','500')
    // Switches from left to right.
    for(const [i,name] of ['window','heated','hazard','lock','window'].entries())symbol(c,name,100+200*i,i===2?100+300:128+300,i===2?74:46,i===2?'#e2392a':'#dfe2e3',i===2?.12:.15)
    c.fillStyle='rgba(120,124,128,.5)'
    for(const i of [0,1,3,4])for(const k of [-1,0,1])c.fillRect(92+200*i+k*30,338,15,5)
    // Scales round the three heater knobs.
    const ring=(x,marks)=>{for(const [a,text,color,size=30] of marks)type(c,text,x+128+100*Math.sin(a*rad),640-100*Math.cos(a*rad),size,color)}
    ring(0,[[-120,'0','#e6e8e9'],[-60,'1','#e6e8e9'],[0,'2','#e6e8e9'],[60,'3','#e6e8e9'],[120,'4','#e6e8e9']])
    c.lineWidth=13;c.lineCap='butt'
    for(let i=0;i<9;i++){c.strokeStyle=i<4?'#4f86c4':i<5?'#b9bcbe':'#d0372b';c.beginPath();c.arc(384,640,101,(-135-90+i*30+3)*rad,(-135-90+i*30+24)*rad);c.stroke()}
    ring(512,[[-120,'↖','#e6e8e9'],[-60,'↑','#e6e8e9'],[0,'⇡','#e6e8e9'],[60,'↗','#e6e8e9'],[120,'↓','#e6e8e9']])
    // Gate on the knob.
    c.strokeStyle='#d5d8da';c.lineWidth=9;c.beginPath()
    for(const [x,a,b] of [[830,585,695],[896,585,695],[962,585,695]]){c.moveTo(x,a);c.lineTo(x,b)}
    c.moveTo(830,640);c.lineTo(962,640);c.stroke()
    for(const [t,x,y] of [['1',830,556],['3',896,556],['5',962,556],['2',830,726],['4',896,726],['R',962,726]])type(c,t,x,y,36,'#d5d8da')
    // Name on the pad of the wheel, pressed into an oval.
    const oval=(x,y,a,b)=>{
      const g=c.createLinearGradient(0,y-b,0,y+b)
      g.addColorStop(0,'rgba(6,7,9,.55)');g.addColorStop(.3,'rgba(16,18,21,.16)');g.addColorStop(1,'rgba(150,156,166,.13)')
      c.fillStyle=g;c.beginPath();c.ellipse(x,y,a,b,0,0,7);c.fill()
      c.lineWidth=3.5;c.strokeStyle='rgba(8,9,11,.6)';c.beginPath();c.ellipse(x,y,a,b,0,Math.PI,0);c.stroke()
      c.strokeStyle='rgba(190,196,206,.28)';c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI);c.stroke()
    }
    oval(256,876,246,82);relief(c,'DACIA',256,880,96,14)
    oval(670,836,142,54);relief(c,'AIR BAG',670,839,42,4)
    type(c,'AIRBAG',670,934,34,'rgba(20,22,25,.8)','600')
    symbol(c,'lights',925,828,34,'#dfe2e3',.14);type(c,'0',880,900,26);type(c,'≡D',925,900,24);type(c,'AUTO',925,944,17)
  })
}

// ---- Instruments ----------------------------------------------------------------------------
// Clockwise degrees from twelve. Both scales start unevenly, as measured.
export const scales={
  rpm:[[0,-132],[1000,-112],[7000,125]],
  kph:[[0,-128],[20,-113],[200,118]]
}
export function reading(rows,value){
  const v=Math.max(rows[0][0],Math.min(rows.at(-1)[0],value))
  let i=0
  while(i<rows.length-2&&v>rows[i+1][0])i++
  const [a,p]=rows[i],[b,q]=rows[i+1]
  return rad*(p+(q-p)*(v-a)/(b-a))
}
// The panel is .384 m by .144 m. White ink only, so that it can glow.
export const panel={w:.384,h:.144,pitch:.085,ring:.0535,face:.0462,cut:.0445,display:[0,.0425,.06,.032],lamps:[0,-.0235,.042,.044]}
const perMetre=2048/panel.w
export function dialInk(){
  return texture(2048,768,c=>{
    c.clearRect(0,0,2048,768)
    const dial=(x,rows,major,minor,label,size)=>{
      const top=rows.at(-1)[0]
      for(let v=0;v<=top+.5;v+=minor){
        const a=reading(rows,v),big=Math.abs(v/major-Math.round(v/major))<.01,r0=big?.0385:.0417
        c.strokeStyle=big?'#f4f6f7':'#cfd2d4';c.lineWidth=big?7:4
        c.beginPath();c.moveTo(x+r0*perMetre*Math.sin(a),384-r0*perMetre*Math.cos(a));c.lineTo(x+.0452*perMetre*Math.sin(a),384-.0452*perMetre*Math.cos(a));c.stroke()
        if(big&&v)type(c,String(label(v)),x+.0306*perMetre*Math.sin(a),384-.0306*perMetre*Math.cos(a),size,'#f4f6f7','500')
      }
    }
    const [l,r]=[-1,1].map(s=>1024+s*panel.pitch*perMetre)
    dial(l,scales.rpm,1000,500,v=>v/100,46)
    dial(r,scales.kph,20,10,v=>v,39)
    type(c,'× 100',l,300,25,'#d9dcde','500')
    type(c,'km/h',r,300,25,'#d9dcde','500')
  })
}
export const lampSymbols=['lights','charge','temperature','oil','brake','engine','reserve']
export function lampInk(name){
  return texture(128,128,c=>{
    c.clearRect(0,0,128,128)
    symbol(c,name,64,64,50,'#fff',.14)
  })
}
// Liquid crystal: distance, trip, and bars for the tank and the coolant.
export function readout(){
  let canvas,shown=''
  const map=texture(384,205,c=>{canvas=c})
  const material=new MeshBasicMaterial({map,toneMapped:false})
  const digits=(c,text,x,y,size)=>{c.font=`700 ${size}px "Courier New", monospace`;c.textAlign='right';c.textBaseline='middle';c.fillText(text,x,y)}
  return {material,show(total,trip,fuel,heat,lit){
    const bars=Math.round(fuel*8),marks=Math.round(heat*8)
    const text=[Math.floor(total),(trip%1000).toFixed(1),bars,marks,lit].join()
    if(text===shown)return
    shown=text
    const c=canvas
    c.fillStyle=lit?'#c87a22':'#6d7061';c.fillRect(0,0,384,205)
    c.fillStyle=lit?'#241203':'#16180f'
    digits(c,String(Math.floor(total)),318,58,58);digits(c,(trip%1000).toFixed(1),318,136,58)
    c.font='700 24px Arial';c.textAlign='left';c.fillText('km',324,146)
    for(let i=0;i<8;i++){
      const y=170-i*18
      if(i<bars)c.fillRect(20,y,38,12);else c.fillRect(20,y+10,38,2)
      if(i<marks)c.fillRect(70,y,24,12);else c.fillRect(70,y+10,24,2)
    }
    map.needsUpdate=true
  }}
}
