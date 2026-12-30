import {canvas,point} from '../core.js'
import {arrowPlate,plates} from '../furniture.js'

// The signs along the winter stage: the boards of the rally, the town sign
// in its three languages and an enamel plate wherever a new street begins.
const red='#ca291c',white='#f5f2e3',ink='#141c22',enamel='#1d3c78',brown='#5b3620'
const streets=['Strada|Vasile Lucaciu','Strada|Ilarie Chendi','Strada|Vârtej','Strada|Anton Pann','Strada|Zidul Cetății','Piața|Cetății','Piața|Muzeului','Strada|Turnului',
  'Strada|Hermann Oberth','Piața|Hermann Oberth','Strada|1 Decembrie 1918','Turnul|Croitorilor','Turnul|cu Ceas']
// Tiles as [left, bottom, width, height] of the texture.
const tile={right:0,left:1,town:2,split:[4,5],warning:[.75,.75,.125,.25],crossing:[.875,.75,.125,.25],citadel:[.5,.5,.5,.125],slow:[.5,.625,.125,.125]}
const plate=i=>[(i%4)*.25,.375-.125*Math.floor(i/4),.25,.125]

function paint(){
  const text=(c,t,x,y,size,fill=ink,wide=470)=>{
    c.font='900 '+size+'px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=fill;c.fillText(t,x,y,wide)
  }
  return canvas(2048,1024,ctx=>{
    const at=(x,y,bg,draw,w=512,h=256)=>{ctx.save();ctx.translate(x,y);if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)}draw(ctx);ctx.restore()}
    for(const i of [0,1])at(512*i,0,white,c=>arrowPlate(c,i))
    at(1024,0,white,c=>{
      c.strokeStyle=ink;c.lineWidth=9;c.strokeRect(9,9,494,238)
      text(c,'SIGHIȘOARA',256,72,76)
      c.fillStyle=ink;c.fillRect(56,120,400,4)
      text(c,'SCHÄSSBURG',256,160,50);text(c,'SEGESVÁR',256,213,50)
    })
    at(1536,0,null,c=>{
      c.lineJoin='round';c.fillStyle=white;c.strokeStyle=red;c.lineWidth=20
      c.beginPath();c.moveTo(128,18);c.lineTo(239,227);c.lineTo(17,227);c.closePath();c.fill();c.stroke()
      text(c,'!',128,157,137)
    })
    // A walker on a crossing, white on blue.
    at(1792,0,'#174c94',c=>{
      c.fillStyle=white;c.beginPath();c.moveTo(128,20);c.lineTo(238,226);c.lineTo(18,226);c.closePath();c.fill()
      c.strokeStyle=ink;c.fillStyle=ink;c.lineWidth=13;c.lineCap='round'
      c.beginPath();c.arc(132,88,13,0,7);c.fill()
      for(const l of [[[130,108],[124,152]],[[124,152],[146,196]],[[124,152],[96,194]],[[129,116],[154,138]],[[129,116],[102,136]]]){c.beginPath();c.moveTo(...l[0]);c.lineTo(...l[1]);c.stroke()}
      for(let i=0;i<5;i++)c.fillRect(50+34*i,205,20,14)
    },256)
    for(const i of [0,1])at(512*i,256,white,c=>{
      c.fillStyle=red;c.fillRect(0,0,512,75)
      c.save();c.scale(2,1);text(c,'SECTOR',128,43,50,white,240);text(c,String(i+1),128,173,170);c.restore()
    })
    at(1024,256,null,c=>{
      c.scale(2,1);c.fillStyle=white;c.strokeStyle=red;c.lineWidth=13;c.beginPath();c.arc(64,64,55,0,7);c.fill();c.stroke()
      text(c,'30',64,67,62)
    },256,128)
    at(1024,384,brown,c=>{
      c.strokeStyle=white;c.lineWidth=6;c.strokeRect(8,8,1008,112)
      text(c,'Cetatea Sighișoara',440,66,82,white,760)
      c.fillStyle=white;c.beginPath();c.moveTo(985,64);c.lineTo(925,24);c.lineTo(925,50);c.lineTo(860,50);c.lineTo(860,78);c.lineTo(925,78);c.lineTo(925,104);c.closePath();c.fill()
    },1024,128)
    streets.forEach((name,i)=>at(512*(i%4),512+128*Math.floor(i/4),i>10?brown:enamel,c=>{
      const [kind,own]=name.split('|')
      c.strokeStyle=white;c.lineWidth=6;c.strokeRect(8,8,496,112)
      text(c,kind.toUpperCase(),256,32,27,white);text(c,own,256,81,64,white,456)
    },512,128))
  },false)
}

export function townSigns(k,site){
  const {w,track}=k,half=track.width/2,board=plates(w,paint)
  track.splits.forEach((s,i)=>board.put(track.sample(s),half+1.04,1.44,.65,.82,tile.split[i]))
  board.put(track.sample(1794),half+2.1,2.1,2.3,1.15,tile.town)
  board.put(track.sample(1798),-half-1.3,2.05,.6,.6,tile.slow)
  board.put(track.sample(2769),half+1.35,2.15,1.9,.24,tile.citadel)
  for(const s of [3470,3486])for(const side of [-1,1])if(track.room(s,side)>half+1.7)board.put(track.sample(s),side*(half+1.25),2.3,.62,.62,tile.crossing)
  // Boards on the outside of the slow corners, as on every other stage.
  for(const n of track.notes){
    if(n.severity>3&&!n.hairpin)continue
    const side=n.dir==='left'?1:-1,many=n.hairpin?5:n.severity<3?3:2
    for(let i=0;i<many;i++){
      const s=n.s+n.len*(.2+.56*i/(many-1)),d=half+1.35,q=point(track.sample(s),side*d)
      if(track.room(s,side)>d+.7&&site.open(q.x,q.z,.6)&&!site.lane(q.x,q.z,-.4)&&!w.standing.some(p=>Math.hypot(p.x-q.x,p.z-q.z)<3.6))board.put(track.sample(s),side*d,1.3,.66,.7,side>0?tile.left:tile.right)
    }
    if(n.hairpin&&track.room(n.s-32,1)>half+1.9)board.put(track.sample(n.s-32),half+1.2,1.45,.72,.7,tile.warning)
  }
  // Name plates high on the first corner of each street.
  const starts=track.sections.filter(s=>s[2]!=='gravel').map(s=>[s[0],s[3]])
  for(const [name,at] of [['Turnul Croitorilor',3040],['Turnul cu Ceas',3236],['Strada Zidul Cetății',3078],['Piața Cetății',3198]])starts.push([at,name])
  for(const [from,name] of starts){
    const i=streets.findIndex(s=>s.replace('|',' ')===name)
    if(i<0)continue
    search:for(let s=from+1;s<from+44;s+=.5)for(const side of [1,-1]){
      const hit=site.facing(s,side,11)
      if(!hit||hit.wall.length<3||hit.d<half-.6)continue
      const u=hit.u<hit.wall.length/2?.5:hit.wall.length-.5
      if(Math.abs(hit.u-u)>.6)continue
      const {wall}=hit,[x,y,z]=wall.at(u,wall.ground(u)+3.05,.035)
      board.put({x,y,z,heading:Math.atan2(-wall.nx,wall.nz),bank:0,slope:0},0,0,.74,.21,plate(i),false)
      break search
    }
  }
  board.finish()
}
