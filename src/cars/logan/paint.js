import {MeshPhysicalMaterial,FrontSide,DoubleSide} from 'three'
import {material,texture} from '../dacia1300/extSurface.js'
import {random} from '../../noise.js'
import {rallyRoles} from './rallyCabin.js'

// Finishes that only the Logan has: grained bumper plastic, clear lamp covers
// over real reflectors, moulded lenses and the shield of 2004.

// A clear cover shows what it reflects and hides only as much as it reflects.
export function clearCover(name,tint=0xffffff){
  const glass=new MeshPhysicalMaterial({name,color:tint,roughness:.035,metalness:0,ior:1.55,transparent:true,depthWrite:false,side:FrontSide})
  glass.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 shine=reflectedLight.indirectSpecular+reflectedLight.directSpecular;
      float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      float hides=clamp(max(.05+.95*pow(1.-facing,5.),max(shine.r,max(shine.g,shine.b))),.02,1.);
      outgoingLight=shine/hides;
      diffuseColor.a=hides;
      #include <opaque_fragment>
    `)
  }
  glass.customProgramCacheKey=()=>'clearCover'
  return glass
}

// Fine leather grain of the unpainted bumpers and rubbing strips.
let grain
function grained(){
  if(grain)return grain
  const r=random(4119)
  grain=texture(256,256,(c,w,h)=>{
    c.fillStyle='#808080';c.fillRect(0,0,w,h)
    for(let i=0;i<5200;i++){
      const v=r()<.5?0:255
      c.fillStyle=`rgba(${v},${v},${v},${.05+.13*r()})`
      c.beginPath();c.ellipse(w*r(),h*r(),.7+1.7*r(),.6+1.1*r(),r()*3.2,0,6.3);c.fill()
    }
  })
  grain.wrapS=grain.wrapT=1000
  grain.repeat.set(9,9)
  return grain
}

// Moulded optics under the smooth outer skin of a lamp. The ribs live in the
// coloured layer, the clear coat above it stays flat.
// Prisms in the back throw daylight straight out again, so the colour is allowed
// to be brighter than a painted one: gain.
function moulded(name,colour,plot,emissive=colour,{glow=.06,gain=1,lit,bump=.8}={}){
  const map=texture(256,512,plot)
  const lens=new MeshPhysicalMaterial({name,color:colour,roughness:.38,metalness:0,map,bumpMap:map,bumpScale:bump,
    clearcoat:.62,clearcoatRoughness:.03,specularIntensity:.5,emissive,emissiveMap:lit?texture(128,256,lit):map,emissiveIntensity:glow,side:DoubleSide})
  lens.color.multiplyScalar(gain)
  return lens
}
const flat=tone=>(c,w,h)=>{c.fillStyle=tone;c.fillRect(0,0,w,h)}
// Vertical flutes that break into round pillows where the bulb shines through.
function pillows(c,w,h,{dark='#6d6d6d',light='#ffffff',flutes=11,clusters=[[.5,.5,.3]]}={}){
  c.fillStyle=dark;c.fillRect(0,0,w,h)
  const step=w/flutes
  for(let i=0;i<flutes;i++){
    const g=c.createLinearGradient(i*step,0,(i+1)*step,0)
    g.addColorStop(0,'rgba(0,0,0,.42)');g.addColorStop(.45,'rgba(255,255,255,.3)');g.addColorStop(1,'rgba(0,0,0,.34)')
    c.fillStyle=g;c.fillRect(i*step,0,step,h)
  }
  const r=random(77)
  for(const [u,v,size] of clusters)for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++){
    const x=(u+i*.085+(j&1?.042:0))*w,y=(v+j*.034)*h,d=hypot2(i*.085/size,j*.034/(size*.55))
    if(d>1)continue
    c.fillStyle=light;c.globalAlpha=(1-d*d)*(.55+.45*r())
    c.beginPath();c.ellipse(x,y,step*.4,step*.52,0,0,6.3);c.fill()
  }
  c.globalAlpha=1
}
const hypot2=(a,b)=>Math.hypot(a,b)

// Bright beads where the bowl behind a lens throws the daylight back. Each
// group: middle, spread, columns and rows, size, colour, how many are lit.
function sparks(c,w,h,groups,seed){
  const r=random(seed)
  for(const [u,v,du,dv,nx,ny,size,rgb,odds] of groups)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const x=(u+du*((i+(j&1)*.5)/(nx-.5)-.5)+.012*(r()-.5))*w,y=(v+dv*(j/(ny-1||1)-.5)+.004*(r()-.5))*h,s=size*w*(.55+.75*r())
    if(r()>odds)continue
    const g=c.createRadialGradient(x,y,0,x,y,s)
    g.addColorStop(0,'rgba(255,232,150,1)');g.addColorStop(.4,`rgba(${rgb},.95)`);g.addColorStop(1,`rgba(${rgb},0)`)
    c.fillStyle=g;c.beginPath();c.ellipse(x,y,s,s*1.25,0,0,6.3);c.fill()
  }
}
const haze=(c,w,h,u,v,r,rgb,a)=>{
  const g=c.createRadialGradient(u*w,v*h,1,u*w,v*h,r*w)
  g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(1,`rgba(${rgb},0)`)
  c.fillStyle=g;c.fillRect(0,0,w,h)
}
const ribs=(c,w,h,n,dark,light)=>{
  for(let i=0;i<n;i++){
    const g=c.createLinearGradient(i*w/n,0,(i+1)*w/n,0)
    g.addColorStop(0,dark);g.addColorStop(.5,light);g.addColorStop(1,dark)
    c.fillStyle=g;c.fillRect(i*w/n,0,w/n,h)
  }
}
// Two bowls one over the other behind the red corner: dark towards the boot,
// sparkling towards the wing, with a grey bridge between them.
function stopCells(c,w,h){
  const g=c.createLinearGradient(0,0,w,0)
  g.addColorStop(0,'#4a0c10');g.addColorStop(.55,'#8c1a1e');g.addColorStop(1,'#b3241c')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  haze(c,w,h,.62,.2,.55,'196,32,34',.8);haze(c,w,h,.6,.75,.62,'214,40,18',.9)
  haze(c,w,h,.1,.62,.3,'30,2,6',.55);haze(c,w,h,.16,.2,.4,'52,20,34',.6)
  const b=c.createLinearGradient(0,.33*h,0,.52*h)
  b.addColorStop(0,'rgba(104,74,84,0)');b.addColorStop(.45,'rgba(104,74,84,.85)');b.addColorStop(1,'rgba(104,74,84,0)')
  c.fillStyle=b;c.fillRect(0,.33*h,w,.19*h)
  ribs(c,w,h,15,'rgba(20,0,0,.2)','rgba(255,170,150,.05)')
  sparks(c,w,h,[[.66,.07,.56,.004,7,1,.022,'255,120,110',.95],[.64,.2,.5,.13,6,5,.026,'255,140,60',.6],[.84,.2,.16,.13,3,5,.034,'255,196,96',.75],
    [.55,.68,.44,.2,5,6,.04,'255,178,84',.7],[.7,.73,.22,.14,3,5,.046,'255,214,130',.85]],4127)
}
// Amber over upright flutes, brightest along its top and low in the middle.
function amberCells(c,w,h){
  c.fillStyle='#a04a00';c.fillRect(0,0,w,h)
  haze(c,w,h,.5,.45,.7,'104,40,0',.7);haze(c,w,h,.42,.78,.5,'214,104,0',.75)
  ribs(c,w,h,13,'rgba(48,14,0,.8)','rgba(240,108,0,.34)')
  sparks(c,w,h,[[.5,.045,.98,.07,13,4,.026,'250,122,0',.7],[.8,.17,.36,.2,6,8,.028,'255,164,0',.55],[.42,.74,.42,.2,7,8,.034,'255,190,0',.72],
    [.5,.8,.86,.3,11,8,.022,'240,112,0',.5],[.12,.62,.16,.26,3,8,.028,'255,164,0',.55]],907)
}
// Fine lines across a white bowl.
function clearCells(c,w,h){
  c.fillStyle='#cfd2d9';c.fillRect(0,0,w,h)
  haze(c,w,h,.16,.5,.42,'128,133,144',.8);haze(c,w,h,.86,.4,.3,'160,170,192',.7);haze(c,w,h,.62,.7,.4,'252,253,255',1);haze(c,w,h,.45,.1,.3,'246,248,252',.9)
  const r=random(61)
  for(let y=0;y<h;y+=h/34){c.fillStyle='rgba(82,88,104,.42)';c.fillRect(0,y,w,h/90)}
  for(let k=0;k<420;k++){const u=.3+.68*r(),v=.2+.5*r();c.fillStyle=`rgba(62,68,88,${.2+.4*r()})`;c.fillRect(u*w,Math.floor(v*34)/34*h,w*.008,h*.022)}
  c.fillStyle='rgba(84,82,90,.7)';c.fillRect(.08*w,.945*h,.84*w,.012*h);c.fillRect(.1*w,.915*h,.8*w,.006*h)
}
// The other lamp keeps the same window in deep red, for the fog lamp.
function fogCells(c,w,h){
  c.fillStyle='#a3170d';c.fillRect(0,0,w,h)
  haze(c,w,h,.5,.5,.5,'70,4,4',.7);haze(c,w,h,.45,.24,.34,'228,96,70',.55);haze(c,w,h,.6,.72,.26,'236,110,84',.6)
  for(let y=0;y<h;y+=h/30){c.fillStyle='rgba(40,0,0,.28)';c.fillRect(0,y,w,h/100)}
  c.strokeStyle='rgba(38,0,2,.65)';c.lineWidth=w*.035;c.beginPath();c.ellipse(w*.5,h*.52,w*.39,h*.42,0,0,6.3);c.stroke()
}
// Clear red, darker where the lens turns away towards the wing.
function redLens(c,w,h){
  c.fillStyle='#c61c05';c.fillRect(0,0,w,h)
  for(const [width,a] of [[.42,.16],[.28,.2],[.16,.26],[.08,.34]]){
    c.strokeStyle=`rgba(62,0,8,${a})`;c.lineWidth=width*w;c.beginPath();c.moveTo(.99*w,h);c.quadraticCurveTo(.99*w,.55*h,.73*w,0);c.stroke()
  }
  // The dark edge creeps in along the boot and the foot as well.
  for(const [width,a] of [[.17,.2],[.1,.32],[.055,.42]]){
    c.strokeStyle=`rgba(38,0,6,${a})`;c.lineWidth=width*w;c.beginPath();c.moveTo(.33*w,.02*h);c.lineTo(.01*w,.965*h);c.lineTo(w,.975*h);c.stroke()
  }
  for(let y=0;y<h;y+=h/96){c.fillStyle='rgba(70,0,0,.1)';c.fillRect(0,y,w,h/220)}
}

// White DACIA on dark blue over a field of small triangles. The strip under it
// carries the small print of the boot lid.
export const artFoot=108/700
export function shieldArt(){
  return texture(512,700,(c,w,H)=>{
    const h=592
    c.fillStyle='#1b1e22';c.fillRect(0,h,w,H-h)
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#d3d8dc'
    c.font='italic 700 66px Arial, sans-serif';c.fillText('by RENAULT',w/2,h+58,w*.88)
    c.fillStyle='#14306f';c.fillRect(0,0,w,h)
    const top=.31*h,step=w/9
    const sky=c.createLinearGradient(0,top,0,h)
    sky.addColorStop(0,'#1f55c4');sky.addColorStop(1,'#153f9f')
    c.fillStyle=sky;c.fillRect(0,top,w,h-top)
    c.save();c.beginPath();c.rect(0,top,w,h-top);c.clip()
    for(let j=0;j*step<h-top;j++)for(let i=0;i<9;i++){
      const x=i*step,y=top+j*step
      c.fillStyle='#3a7be6';c.beginPath();c.moveTo(x+step,y);c.lineTo(x+step,y+step);c.lineTo(x,y+step);c.fill()
      c.fillStyle='rgba(8,24,82,.62)';c.beginPath();c.moveTo(x,y);c.lineTo(x+step,y);c.lineTo(x,y+step);c.fill()
    }
    c.restore()
    c.fillStyle='#14306f';c.fillRect(0,0,w,top-5)
    c.fillStyle='#f4f6fb'
    c.save();c.translate(w/2,h*.185);c.scale(1.24,1)
    c.font='800 92px Arial, sans-serif';c.fillText('DACIA',0,0,w*.7);c.restore()
  })
}

// Road tyre. The sidewall runs round the wheel twice, the tread sixteen times.
// Both pictures double as their own relief.
function rubber(size='185/65 R15 88T',name='ECO TOUR'){
  const wall=texture(2048,256,(c,w,h)=>{
    c.fillStyle='#363431';c.fillRect(0,0,w,h)
    const r=random(5721),line=(v,t,colour)=>{c.fillStyle=colour;c.fillRect(0,h*(1-v)-t/2,w,t)}
    for(let i=0;i<9000;i++){c.fillStyle=`rgba(${i&1?'12,12,12':'92,90,86'},.16)`;c.fillRect(w*r(),h*r(),1+2*r(),1+r())}
    for(const v of [.055,.085,.115])line(v,3,'#1d1c1b')
    line(.15,5,'#4b4945');line(.165,3,'#1c1b1a')
    for(const v of [.80,.86]){line(v,4,'#4a4844');line(v-.018,3,'#1b1a19')}
    // Fine ribbing in the band that carries the names.
    for(let x=0;x<w;x+=9){c.fillStyle=x%18?'#2c2b28':'#403e3a';c.fillRect(x,h*.225,4,h*.045);c.fillRect(x,h*.71,4,h*.045)}
    c.textAlign='center';c.textBaseline='middle'
    const word=(t,x,y,size,weight='900')=>{
      c.font=weight+' '+size+'px Arial, sans-serif'
      for(const [dx,dy,colour] of [[2,2.5,'#131211'],[-1.4,-1.8,'#74716b'],[0,0,'#4d4b46']]){c.fillStyle=colour;c.fillText(t,x+dx,y+dy)}
    }
    word('VICTORIA',360,h*.49,104);word(size,1010,h*.53,58,'700');word('RADIAL TUBELESS',1470,h*.4,34,'700')
    word('MADE IN ROMANIA',1470,h*.6,34,'700');word(name,1850,h*.5,70)
  })
  wall.wrapS=1000
  // The middle stays plain. Tyres with modelled blocks take their colour there.
  const tread=texture(512,512,(c,w,h)=>{
    c.fillStyle='#33312e';c.fillRect(0,0,w,h)
    const r=random(811)
    for(let i=0;i<2600;i++){c.fillStyle=`rgba(${i&1?'10,10,10':'96,92,86'},.15)`;c.fillRect(w*r(),h*r(),1+3*r(),1+2*r())}
    c.strokeStyle='#0c0c0b';c.lineCap='butt'
    const cut=(x,a,b,lean,width)=>{c.lineWidth=width;c.beginPath();c.moveTo(x*w,h*a);c.lineTo((x+lean)*w,h*b);c.stroke()}
    for(const s of [0,1])for(let k=-1;k<=4;k++){
      const y=v=>s?1-v:v,x=(k+.5*s)/4
      cut(x,y(0),y(.31),.05,14);cut(x+.125,y(.12),y(.31),.03,5)
      cut(x+.06,y(.345),y(.4),.05,11);cut(x+.17,y(.355),y(.468),.075,5)
    }
  })
  tread.wrapS=1000
  return {
    tire:material('Tire compound',0xffffff,.8,.02,{map:wall,bumpMap:wall,bumpScale:1.1}),
    tread:material('Tread edge',0xffffff,.86,0,{map:tread,bumpMap:tread,bumpScale:1.4})
  }
}

// The same car as a Battle opponent, whose whole paint is one picture. Finishes
// it has no tone for, such as the clear lamp covers, are left off that car.
export const loganTones=(tone,shield)=>({
  band:tone(0x17191c,.62,.02),mould:tone(0x17181a,.52,.02),handle:tone(0x18191b,.42,.02),slats:tone(0x141517,.66,.02),
  bezel:tone(0x17191b,.36,.1),divide:tone(0xb6bcc0,.3,.35),frit:tone(0x07090a,.12,.2),repeater:tone(0xd9d6cf,.2,.1),
  edge:tone(0x4c0c10,.26,.04),shield
})
// A bulb in front of its bowl, seen through clear glass.
export function clearLamp(c,w,h){
  const g=c.createRadialGradient(w/2,h*.52,0,w/2,h*.52,w*.6)
  for(const [t,v] of [[0,'#fffdf4'],[.09,'#f4f5f4'],[.13,'#4d545a'],[.22,'#6d757b'],[.34,'#e8ecee'],[.6,'#a9b1b6'],[.82,'#d5dadd'],[1,'#596167']])g.addColorStop(t,v)
  c.fillStyle=g;c.fillRect(0,0,w,h)
  for(let i=1;i<7;i++){c.fillStyle='rgba(40,48,54,.16)';c.fillRect(0,h*i/7,w,h*.012)}
}

export function loganFinishes(entry){
  const rough=grained(),battle=!!entry?.battle,cup=!!entry?.cup&&!battle
  const plastic=(name,color,roughness,bump)=>material(name,color,roughness,0,{bumpMap:rough,bumpScale:bump,envMapIntensity:.9})
  return {
    // Battle cars run the gravel tyre and the painted rim of that class.
    rally:entry?.cup?rallyRoles(entry):null,...battle?{}:cup?{...rubber('190/61 R15','RALIU'),rim:material('Painted rally wheel',entry.wheels,.36,.12,{envMapIntensity:.95}),
      flap:material('Mud flaps',entry.flaps,.62,0),strap:material('Tow straps',0xb3141c,.82,0)}:{...rubber(),rim:material('Silver wheel covers',0xb9bec2,.34,.62,{envMapIntensity:1.05})},
    // Dark grey with a soft sheen that hardly picks up the sky.
    band:Object.assign(plastic('Grained bumper',battle||cup?0x15171a:0x44484c,.6,.5),{envMapIntensity:.72}),
    mould:plastic('Black mouldings',0x17181a,.5,.25),
    handle:plastic('Black grips and mirrors',0x18191b,.42,.16),
    repeater:moulded('Side repeaters',0xeef0f0,(c,w,h)=>{
      c.fillStyle='#a9a9a9';c.fillRect(0,0,w,h)
      for(let x=0;x<w;x+=20){const g=c.createLinearGradient(x,0,x+20,0);g.addColorStop(0,'#6f6f6f');g.addColorStop(.5,'#ffffff');g.addColorStop(1,'#8b8b8b');c.fillStyle=g;c.fillRect(x,0,20,h)}
    },0xff9a30,{glow:.01}),
    frit:material('Printed glass border',0x07090a,.06,.22),
    cover:clearCover('Clear lamp cover'),
    bezel:material('Lamp surround',0x17191b,.38,.1),
    bowl:material('Silvered lamp housing',0xd9dde0,.16,.96,{envMapIntensity:1.15}),
    divide:material('Frosted lamp divider',0xc9ced1,.3,.35),
    mesh:material('Air intake mesh',0x0e0f10,.62,.05),
    slats:Object.assign(plastic('Grille blades',0x151618,.7,.2),{envMapIntensity:.5}),
    shield:new MeshPhysicalMaterial({name:'Dacia shield 2004',map:shieldArt(),roughness:.42,metalness:0,specularIntensity:.4,clearcoat:.4,clearcoatRoughness:.12,side:DoubleSide}),
    // The two bulbs sit behind the ribbed corner. Their light only creeps into
    // the plain red part around it.
    tail:moulded('Tail lenses',0xffffff,redLens,0xff1a0c,{bump:0,gain:1.05,lit:(c,w,h)=>{
      c.fillStyle='#1d1d1d';c.fillRect(0,0,w,h)
      for(const [u,v,r,a] of [[.42,.13,.62,.62],[.38,.34,.7,.7]])haze(c,w,h,u,v,r,'255,255,255',a)
    }}),
    brake:moulded('Stop lenses',0xffffff,stopCells,0xff1c0e,{bump:.4,gain:1.1,lit:(c,w,h)=>pillows(c,w,h,{dark:'#707070',clusters:[[.55,.24,.34],[.5,.7,.38]]})}),
    indicator:moulded('Rear indicator',0xffffff,amberCells,0xff8a10,{bump:.6,gain:1.12,lit:(c,w,h)=>pillows(c,w,h,{dark:'#a2a2a2',clusters:[[.5,.12,.34],[.52,.76,.5]]})}),
    reverse:moulded('Reversing lights',0xffffff,clearCells,0xfff6e2,{bump:.3,gain:1.06}),
    reflex:moulded('Rear fog lamp',0xffffff,fogCells,0xff1c0e,{bump:.3,gain:1}),
    // Dark ruby edge of the tail lamps, lit up a little by the sky.
    edge:new MeshPhysicalMaterial({name:'Tail lamp edge',color:0x4c0c10,roughness:.3,clearcoat:.6,clearcoatRoughness:.05,side:DoubleSide})
  }
}
