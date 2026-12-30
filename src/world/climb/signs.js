import {plates,arrowPlate} from '../furniture.js'
import {timingGates} from '../timingGate.js'
import {barrierSteps} from '../barriers.js'
import {canvas,point,random} from '../core.js'
import {valleyOf} from './sides.js'
import {guidepost} from '../bucegi/sites.js'

const red='#b9271c',blue='#164e88',white='#f1ede0',ink='#141c22',yellow='#e0b02a'
function text(c,t,x,y,size,fill=ink,weight=900){
  c.font=weight+' '+size+'px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=fill;c.fillText(t,x,y,460)
}
// Sixteen tiles, four in a row: arrows, boards, sector signs, trail marks.
function paint(track){
  const mountain=track.id==='costila'
  return canvas(2048,1024,ctx=>{
    const plate=(k,bg,draw)=>{ctx.save();ctx.translate(k%4*512,Math.floor(k/4)*256);ctx.fillStyle=bg;ctx.fillRect(0,0,512,256);draw(ctx);ctx.restore()}
    for(let i=0;i<2;i++){
      plate(i,'#f5f2e3',c=>arrowPlate(c,i))
      plate(12+i,'#f5f2e3',c=>{c.fillStyle='#ca291c';c.fillRect(0,0,512,75);c.save();c.scale(2,1);text(c,'SECTOR',128,43,50,white);text(c,String(i+1),128,173,170);c.restore()})
    }
    plate(8,'transparent',c=>{
      c.clearRect(0,0,512,256);c.scale(2,1);c.lineJoin='round';c.fillStyle='#f5f2e3';c.strokeStyle='#ca291c';c.lineWidth=20
      c.beginPath();c.moveTo(128,18);c.lineTo(239,227);c.lineTo(17,227);c.closePath();c.fill();c.stroke();text(c,'!',128,157,137)
    })
    if(mountain){
      // Direction boards of the hiking trails, with the mark at the tail.
      const board=(k,rows)=>plate(k,'#d8cfa8',c=>{
        for(const [i,[name,mark,left]] of rows.entries()){
          c.save();c.translate(0,i*128)
          if(left)c.transform(-1,0,0,1,512,0)
          c.lineWidth=6;c.strokeStyle='#4c4a3f';c.strokeRect(4,4,504,120);c.fillStyle='#4c4a3f';c.beginPath();c.moveTo(456,30);c.lineTo(498,64);c.lineTo(456,98);c.closePath();c.fill()
          c.restore()
          text(c,name,left?296:222,i*128+66,Math.min(54,640/name.length),ink,700)
          trail(c,left?70:400,i*128+64,27,mark)
        }
      })
      board(4,[['Vârful Omu',yellow],['Crucea Caraiman',red+'+']])
      board(5,[['Cabana Caraiman',blue+'+'],['Piatra Arsă',yellow,true]])
      plate(6,'#7a2119',c=>{c.strokeStyle=white;c.lineWidth=8;c.strokeRect(12,12,488,232);text(c,'SALVAMONT',256,134,74,white)})
      plate(7,'#5a3c25',c=>{for(let y=0;y<256;y+=9){c.fillStyle=`rgba(${y%27?'30,16,8':'150,108,70'},.22)`;c.fillRect(0,y,512,3)};text(c,'Babele',256,92,92,'#efe4c4',700);text(c,'monument al naturii',256,184,46,'#efe4c4',700)})
      plate(14,'#5a3c25',c=>{for(let y=0;y<256;y+=9){c.fillStyle=`rgba(${y%27?'30,16,8':'150,108,70'},.22)`;c.fillRect(0,y,512,3)};text(c,'Sfinxul',256,92,92,'#efe4c4',700);text(c,'monument al naturii',256,184,46,'#efe4c4',700)})
      plate(10,white,c=>{for(const [i,m] of [yellow,red+'+',blue+'+',red].entries()){c.save();c.beginPath();c.rect(i*128,0,128,256);c.clip();c.scale(1,2);trail(c,i*128+64,64,44,m);c.restore()}})
    }else{
      // The town ends: its name struck out.
      plate(4,white,c=>{c.strokeStyle=ink;c.lineWidth=10;c.strokeRect(9,9,494,238);text(c,'Brașov',256,140,98);c.strokeStyle=red;c.lineWidth=20;c.beginPath();c.moveTo(20,238);c.lineTo(492,18);c.stroke()})
      plate(5,blue,c=>{c.strokeStyle=white;c.lineWidth=8;c.strokeRect(10,10,492,236);text(c,'Poiana Brașov',256,96,62,white);text(c,'DN1E',256,186,60,white)})
      // Kilometre stones: the number of the road over that of the kilometre.
      for(let i=0;i<5;i++)plate(kilometre[i],'#efece0',c=>{
        c.fillStyle='#b3271b';c.fillRect(0,0,512,104);c.save();c.scale(2.2,1);text(c,'DN 1E',116,58,66,white);text(c,'km '+(i+1),116,182,88);c.restore()
      })
    }
  },false)
}
// A trail mark: a band or a cross on a white square.
function trail(c,x,y,r,mark){
  c.fillStyle='#f4f1e6';c.fillRect(x-r,y-r,2*r,2*r);c.fillStyle=mark.replace('+','')
  if(mark.endsWith('+')){c.fillRect(x-r*.28,y-r*.85,r*.56,r*1.7);c.fillRect(x-r*.85,y-r*.28,r*1.7,r*.56)}
  else c.fillRect(x-r*.33,y-r,r*.66,2*r)
}
const kilometre=[6,7,10,11,14]
const mark=i=>[.5+i*.0625,.25,.0625,.25]

export function* climbFurniture(w){
  const {track,details:m}=w,half=track.width/2,sign=plates(w,paint),mountain=track.id==='costila'
  yield* timingGates(w)
  yield
  for(const [i,s] of track.splits.entries())sign.put(track.sample(s),half+1.04,1.44,.65,.82,12+i)
  yield* barrierSteps(w)
  yield
  if(mountain)poles(w,sign)
  else{
    sign.put(track.sample(52),half+1.67,1.91,2.6,.95,5)
    sign.put(track.sample(2962),half+1.5,1.75,1.5,.72,4)
    // The course runs from km 0+300 to km 5+300 of the DN1E.
    for(const [i,tile] of kilometre.entries()){
      const p=track.sample(700+i*1000),q=point(p,half+1.35),f={x:q.x,y:w.ground(q.x,q.z),z:q.z,heading:p.heading,bank:0,slope:0}
      m.active=w.course?.post(f,.17,.82,'stone')
      m.box(point(f,0,.28),.38,.78,.24,p.heading,0xc9c5b8);m.box(point(f,0,.70),.38,.08,.24,p.heading,0x9e2a1e)
      m.box(point(f,0,.76),.31,.06,.235,p.heading,0x9e2a1e);m.box(point(f,0,.80),.19,.035,.23,p.heading,0x9e2a1e)
      sign.put(f,0,.47,.36,.40,tile,false,-.124)
      m.active=null
    }
  }
  for(const n of track.notes){
    if(mountain&&!n.hairpin||n.severity>3&&!n.hairpin)continue
    const side=n.dir==='left'?1:-1,count=n.hairpin?mountain?3:6:n.severity<3?4:2
    for(let k=0;k<count;k++)sign.put(track.sample(n.s+n.len*(.19+.57*k/(count-1))),side*(half+1.55),1.43,.68,.78,side===1?1:0)
    if(n.hairpin)sign.put(track.sample(n.s-32),half+1.13,1.37,.74,.72,8)
  }
  if(mountain){
    // Boards at the rocks, at the hut of the rescuers and where paths leave.
    for(const [s,d,lift,wide,high,tile,turn] of [[262,-5.4,1.25,1.15,.58,7,.5],[508,4.6,1.25,1.15,.58,14,-.5],[1418,-6.6,2.2,1.3,.65,6,.2]]){
      const p=track.sample(s);sign.put({...p,heading:p.heading+turn},d,lift,wide,high,tile)
    }
    for(const [s,side,tile] of [[612,1,4],[3352,-1,4],[238,1,5]]){
      const p=track.sample(s);sign.put({...p,heading:p.heading+side*.62},side*(half+1.9),2.15,1.15,.62,tile)
    }
  }
  if(mountain){
    // The post where the trails part below the chalet, with boards both ways.
    const {x,z}=guidepost,g=w.ground(x,z)
    m.active=w.course?.post({x,y:g,z},.07,3.1,'post',22,700)
    m.box([x,g+1.3,z],.11,3.6,.11,.3,0x6f6558)
    for(const [lift,tile,row,h] of [[2.86,4,1,2.2],[2.56,4,0,2.75],[2.2,5,1,3.5],[1.9,5,0,.4]]){
      const f={x,y:g,z,heading:h,bank:0,slope:0}
      m.box(point(f,.46,lift,.092),1.16,.27,.05,h,0x6a5a45)
      sign.put(f,.46,lift,1.16,.27,[0,1-(Math.floor(tile/4)+1)*.25+row*.125,.25,.125].map((v,i)=>i?v:(tile%4)*.25),false,.064)
    }
    m.active=null
  }
  sign.finish()

  // Tall poles show the road when it lies under the snow. The wind has bent
  // them all ways. Some carry the marks of the trails.
  function poles(w,sign){
    const rand=random(2741)
    let last=0
    for(let s=-150;s<track.length+110;s+=34+rand()*25){
      if(s>-34&&s<28||s>track.length-14&&s<track.length+30)continue
      const p=track.sample(s),side=rand()<.22?-valleyOf(w,s):valleyOf(w,s),d=side*(half+1.15+rand()*.75),q=point(p,d),g=w.ground(q.x,q.z)
      if(w.valley?.kept(q.x,q.z,3))continue
      const h=2.9+rand()*1.1,a=rand()*6.3,lean=h*(.02+.13*rand()**2),top=[q.x+Math.cos(a)*lean,g+h,q.z+Math.sin(a)*lean],at=t=>[q.x+(top[0]-q.x)*t,g-.4+(h+.4)*t,q.z+(top[2]-q.z)*t]
      m.active=w.course?.post({x:q.x,y:g,z:q.z},.055,h,'post',12,360)
      const steel=rand()<.55,size=steel?.07:.1
      if(steel){for(let i=0;i<5;i++)m.beam(at(i/5),at((i+1)/5),size,size,i%2?0xc9c4b6:0x9b2a1e)}
      else{m.beam(at(0),at(.8),size,size,0x6f6558);m.beam(at(.8),at(1),size*1.04,size*1.04,0x8d2a1d)}
      if(s>last+190&&s>640){
        last=s
        const i=s>3300&&s<3420?1:0,c=at(.46),f={...p,x:c[0],y:c[1],z:c[2],bank:0,slope:0}
        m.box(point(f,0,0,-.05),.2,.2,.02,p.heading,0x8d8a80)
        sign.put(f,0,0,.19,.19,mark(i),false,-.066)
      }
      m.active=null
    }
  }
}
