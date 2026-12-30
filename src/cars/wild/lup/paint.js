// Forty winters in the open: chalky enamel, rust along the seams, a wing from
// another car. Drawn in millimetres over the plain coat, so none of it depends
// on the car's number or livery.
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const tau=Math.PI*2

function blot(c,x,y,rx,ry,colour,strength){
  c.save();c.translate(x,y);c.scale(rx,ry)
  const g=c.createRadialGradient(0,0,.05,0,0,1)
  g.addColorStop(0,`rgba(${colour},${strength})`);g.addColorStop(.55,`rgba(${colour},${strength*.55})`);g.addColorStop(1,`rgba(${colour},0)`)
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
// A patch with an uneven rim: a stained halo, lifted paint, bare rust, pits.
function rust(c,r,x,y,size,run=0){
  const shape=(k,colour)=>{
    c.beginPath()
    for(let i=0;i<13;i++){
      const a=i*tau/13,d=size*k*(.62+.62*r())
      c.lineTo(x+d*Math.cos(a)*1.25,y+d*Math.sin(a)*.8)
    }
    c.closePath();c.fillStyle=colour;c.fill()
  }
  blot(c,x,y,size*3.1,size*2.2,'132,84,46',.36)
  shape(1.15,'rgba(222,208,186,.5)');shape(1,'#7c4626');shape(.62,'#5a3019')
  for(let i=0;i<size*.7;i++){
    const a=r()*tau,d=size*(1+r()*1.5),q=1+r()*size*.16
    c.beginPath();c.arc(x+d*Math.cos(a)*1.3,y+d*Math.sin(a),q,0,tau);c.fillStyle=r()<.5?'#7a4527':'#935a33';c.fill()
  }
  // Rain draws the rust down the panel.
  for(let i=0;run&&i<3;i++){
    const w=2+r()*4,at=x+(r()-.5)*size*1.4,g=c.createLinearGradient(0,y,0,y+run)
    g.addColorStop(0,'rgba(128,74,38,.42)');g.addColorStop(1,'rgba(128,74,38,0)')
    c.fillStyle=g;c.fillRect(at,y,w,run*(.6+.4*r()))
  }
}
function scratch(c,points,width,colour){
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y)
  c.lineWidth=width;c.lineCap='round';c.strokeStyle=colour;c.stroke()
}
function chalk(c,r,n,x,y,w,h,strength){
  for(let i=0;i<n;i++){
    const pale=r()<.62
    blot(c,x+w*r(),y+h*r(),130+r()*330,60+r()*150,pale?'242,240,230':'60,58,52',strength*(pale?1:.45)*(.4+r()))
  }
}
// z runs from nose to tail, y from the road up, both in mm.
// How far a patch has eaten in: 1 is a coin, 2 a hand.
const seams=[[-742,366,1.5],[-690,358,.8],[150,361,1],[236,366,1.6],[420,358,.7],[742,362,1.1],[812,380,1.5]]
const arches=[[-1556,452,1.2],[-1512,545,.7],[-884,402,1.7],[-920,520,.8],[886,482,1.5],[952,578,1],[1068,628,.8],[1398,616,1.2],[1512,512,1],[1572,398,1.8],[1650,372,1]]

export function wornSide(c,w,h,s,e){
  const grandpa=e.id==='bunicul',r=random(s*17+(grandpa?611:402)+90),up=y=>1000-y
  c.save();c.translate(w*.5,0);c.scale(-s*w/4800,h/1000)
  // The replaced wing never stood in the sun as long as the car did.
  if(e.wing&&e.wing.side===s){
    c.beginPath()
    for(const [z,y] of [[-2400,1000],[-740,1000],[-758,918],[-778,880],[-792,800],[-793,687],[-784,473],[-776,347],[-757,200],[-2400,200]])c.lineTo(z,up(y))
    c.closePath();c.fillStyle=e.wing.colour;c.fill()
  }
  chalk(c,r,34,-2300,0,4600,620,.1)
  // Bleached along the shoulder, dull below the rubbing strip.
  const fade=c.createLinearGradient(0,0,0,1000)
  fade.addColorStop(0,'rgba(248,245,234,.24)');fade.addColorStop(.24,'rgba(248,245,234,.08)');fade.addColorStop(.42,'rgba(248,245,234,0)')
  fade.addColorStop(.6,'rgba(92,74,52,.05)');fade.addColorStop(.76,'rgba(92,74,52,.26)');fade.addColorStop(1,'rgba(72,56,38,.42)')
  c.fillStyle=fade;c.fillRect(-2400,0,4800,1000)
  // It starts in the door seams and where the arches throw up salt. Each side
  // has gone its own way.
  for(const [list,run] of [[seams,0],[arches,46]])for(const [z,y,deep] of list){
    const size=deep*(6+r()*7)*(r()<.22?.35:1)
    rust(c,r,z+(r()-.5)*26,up(y+size*.7),size,run*deep*.7)
    for(let i=0;i<5*deep;i++)rust(c,r,z+(r()-.5)*150*deep,up(y+r()*42*deep),1.5+r()*3.6)
  }
  // Keys around the locks, a car park on the doors, a gatepost at the back.
  for(let i=0;i<13;i++){
    const z=60+r()*70,y=795+r()*32,a=r()*tau
    scratch(c,[[z,up(y)],[z+(14+r()*20)*Math.cos(a),up(y+(8+r()*12)*Math.sin(a))]],.9,'rgba(238,234,222,.55)')
  }
  scratch(c,s<0?[[330,up(690)],[560,up(702)],[812,up(695)],[985,up(722)]]:[[-610,up(612)],[-380,up(604)],[-120,up(618)]],1.7,'rgba(226,220,206,.75)')
  scratch(c,s<0?[[372,up(684)],[640,up(697)],[790,up(690)]]:[[-560,up(605)],[-330,up(598)]],1.1,'rgba(96,60,38,.6)')
  const post=s<0?1770:1840
  for(let i=0;i<24;i++){
    const y=430+r()*120,z=post+r()*70
    scratch(c,[[z,up(y)],[z+90+r()*160,up(y+(r()-.5)*16)]],.8+r()*2.2,i%4?'rgba(214,208,196,.5)':'rgba(44,42,40,.45)')
  }
  for(let i=0;i<70;i++){
    // Stone chips behind the front wheel and ahead of the rear one.
    const z=r()<.5?-780+r()*r()*560:520+r()*340,y=265+r()*r()*230,q=1+r()*2.2
    c.beginPath();c.arc(z,up(y),q,0,tau);c.fillStyle=r()<.4?'rgba(110,66,40,.8)':'rgba(84,80,74,.6)';c.fill()
  }
  c.restore()
}

export function wornTop(c,w,h,e){
  const r=random(e.id==='bunicul'?2741:931)
  c.save();c.translate(w*.5,h*.5);c.scale(w/2000,h/4800)
  c.fillStyle='rgba(246,243,232,.12)';c.fillRect(-1000,-2400,2000,4800)
  chalk(c,r,30,-720,-2050,1440,1050,.2)
  chalk(c,r,42,-660,-760,1320,2480,.2)
  // The sun took the top coat off where the panels lie flat.
  for(const [z,x,a,b] of [[-1500,-150,330,300],[-1640,280,240,190],[60,-90,420,380],[940,160,400,460]])blot(c,x,z,a,b,'250,247,238',.34)
  // Stone chips on the nose, more of them towards the edge.
  for(let i=0;i<150;i++){
    const z=-2035+r()*r()*560,x=(r()-.5)*1240,q=.9+r()*2.6
    c.beginPath();c.arc(x,z,q,0,tau);c.fillStyle=r()<.55?'rgba(112,64,36,.85)':'rgba(70,66,60,.65)';c.fill()
  }
  for(let i=0;i<9;i++)rust(c,r,-560+i*140+(r()-.5)*70,-2006+r()*22,2.4+r()*5)
  for(const s of [-1,1]){
    // Along the gutters and the foot of the windscreen.
    for(let i=0;i<9;i++)rust(c,r,s*(575+r()*24),-420+i*235+(r()-.5)*90,1.8+r()*4.6)
    rust(c,r,s*590,-690,8+r()*5);rust(c,r,s*520,-1012,5+r()*5)
  }
  // Sap and rings left by whatever stood on the bonnet.
  for(const [x,z,q] of [[214,-1420,46],[-318,-1310,39]]){c.beginPath();c.arc(x,z,q,0,tau);c.lineWidth=2.4;c.strokeStyle='rgba(86,74,58,.2)';c.stroke()}
  c.restore()
}

export function wornTail(c,w,h,e){
  const r=random(e.id==='bunicul'?77:58)
  c.save();c.translate(w*.5,0);c.scale(w/2000,h/1000)
  chalk(c,r,12,-900,0,1800,420,.12)
  const grime=c.createLinearGradient(0,250,0,1000)
  grime.addColorStop(0,'rgba(86,68,46,0)');grime.addColorStop(.5,'rgba(86,68,46,.16)');grime.addColorStop(1,'rgba(62,50,36,.4)')
  c.fillStyle=grime;c.fillRect(-1000,250,2000,750)
  for(const [x,y,q] of [[-470,498,7],[-180,506,5],[250,502,9],[486,494,6],[-590,300,4],[592,262,5]])rust(c,r,x,y,q,y<400?60:0)
  for(let i=0;i<14;i++)scratch(c,[[(r()-.5)*700,440+r()*40],[(r()-.5)*700,452+r()*44]].map(([x,y],k,a)=>[k?a[0][0]+40+r()*80:x,y]),.9,'rgba(232,227,214,.4)')
  c.restore()
}

// Chalked enamel scatters the light, tired chrome no longer mirrors it.
export function weather(m){
  const dull=(mat,roughness,coat,light)=>Object.assign(mat,{roughness,metalness:.01,clearcoat:coat,clearcoatRoughness:.34,envMapIntensity:light})
  for(const mat of [m.side[0],m.side[1],m.hatch,m.ends,m.ivory,m.arch])dull(mat,.46,.3,.86)
  dull(m.deck,.6,.1,.74)
  m.bumper.roughness=.25;m.bumper.color.setHex(0xc9c6bf)
  m.chrome.roughness=.2;m.chrome.color.setHex(0xcfcdc6)
  m.cap.roughness=.2;m.cap.color.setHex(0xc4c3bd)
  m.rim.color.setHex(0x9b9a92);m.rim.roughness=.58;m.rim.metalness=.3
  m.rubber.color.setHex(0x232321);m.rubber.roughness=.86
  m.trim.roughness=.46
  return m
}
