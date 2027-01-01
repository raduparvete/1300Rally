import {seq,tau,mix} from '../dacia1300/extSurface.js'

const carpet=p=>p?.logan?.302:p?.ims?.61:p?.pickup?.442:p?.378:.351

// The front valance under the dash is visible from a ripped-open door.
// Curve the bulkhead into the toe board and carry the boots on rubber
// pedal pads and a ribbed navigator's brace.
export function footwell(b,m,p){
  const [dx,,dz]=p?.driver||[0,0,0]
  const y=carpet(p),scale=p?.eleven?.935:1
  const toe=dz-.611
  const at=t=>[y+.057+.6*t,toe-.8*t]
  // The coupe's floor is pressed further back than its door opening.
  const lip=p?.sport?-.566:p?.front[0]??-.744
  const shell=[[toe+.079,y-.012],[toe+.009,y+.009],[lip+.02,y+.136],[lip+.012,y+.215],[lip,.822]]
  // The player's cars have trimmed walls instead (cabins/footwell.js).
  if(b.compact||p?.logan)b.grid(m.grille,18,shell,(u,[z,h])=>[scale*(u-.5)*1.352,h,z])
  const rib=(x,w,t,r)=>{
    const [h,z]=at(t)
    b.rod(m.rubber,[x-w/2,h,z],[x+w/2,h,z],r,6)
  }
  const base=(x,w,depth)=>{
    const [h,z]=at(0)
    b.box(m.steel,[x,h-.009,z],[w,.014,depth],0,[.644,0,0])
  }
  for(const [x,w] of [[-.448,.051],[-.335,.053],[-.224,.043]]){
    const line=dx+x*scale
    base(line,w,.089)
    b.rod(m.slats,[line,y+.043,toe-.015],[line,.713,p?lip+.024:-.632],.008,6)
    for(let i=-2;i<=2;i++)rib(line,w,i*.014,.003)
  }
  base(.353,.341,.164)
  for(let i=-3;i<=3;i++)rib(.353,.337,i*.021,.004)
}

// The occupants and their shoes are exposed once a striker lets go. Build
// the near mesh in the seating rig, and the compact copy in shell space.
// The cushions are 58 cm off the ground, as measured on a 1300. Heel
// height follows the actual carpet rather than the driver's eye level.
export function seatedLegs(b,p,s,m,compact=false){
  const [,dy,dz]=p?.driver||[0,0,0]
  const x=s*(p?.logan?.35-p.driver[0]:compact&&p?.eleven?.321:.35)
  const value=(a,h,z)=>[x+a,h+(compact?dy:0),z+(compact?dz:0)]
  const height=carpet(p)-dy
  const hip=.651
  const knee=.652
  const {cloth,boot,welt,stripe}=m
  const circle=seq(compact?7:13,0,tau)
  for(const foot of [-1,1]){
    const toe=s<0&&foot>0?.123:.095
    // z, centre height, offset from seat centre, width, vertical and
    // fore/aft radii. Ring planes turn under the kneecap towards the shin.
    const thigh=[
      [.123,hip,.077,.046,.039,0],
      [.084,hip,.079,.086,.081,0],
      [.026,hip,.083,.086,.095,0],
      [-.046,hip,.084,.085,.092,.002],
      [-.081,hip,.086,.079,.086,.003],
      [-.103,hip,.088,.083,.086,.004],
      [-.192,hip+.005,.095,.074,.078,.006],
      [-.237,knee+.006,.103,.071,.071,.009],
      [-.274,knee+.004,.105,.067,.067,.019],
      [-.298,knee-.008,.105,.064,.057,.032],
      [-.319,knee-.031,.106,.064,.044,.047],
      [-.337,knee-.049,.108,.056,.042,.049],
      [-.347,knee-.063,.109,.063,.044,.055],
      [-.383,mix(knee,height,.386),.11,.062,.047,.05],
      [-.429,mix(knee,height,.544),.108,.052,.041,.039],
      [-.451,height+.124,toe,.055,.034,.036],
      [-.467,height+.102,toe,.047,.027,.037],
      [-.474,height+.083,toe,.043,.025,.032]
    ]
    function section(a,[z,h,offset,w,r,l],d=0){
      const crease=compact?1:1+.043*Math.sin(5*a+11*z)+.031*Math.cos(3*a+19*z)
      const side=Math.sin(a)*crease,top=Math.cos(a)*crease
      return value(foot*offset+(w+d)*side,h+r*top,z-l*top)
    }
    b.grid(cloth,circle,thigh,section)
    // Last of the boot, from the rolled heel through the ankle and vamp
    // to the toe resting up against the pedal. The sole rises towards it.
    const last=[
      [-.405,.014,.052,.017],[-.424,.006,.086,.036],[-.449,.001,.111,.044],
      [-.476,.003,.121,.046],[-.5,.008,.111,.047],[-.532,.018,.088,.046],
      [-.58,.042,.107,.05],[-.613,.063,.129,.048],[-.64,.085,.132,.038],
      [-.651,.099,.116,.017],[-.653,.108,.112,.002]
    ]
    function shoe(a,[z,lo,hi,w]){
      const lateral=toe+.019*(-z-.472)
      return value(foot*lateral+Math.sin(a)*w,
        height+mix(lo,hi,.5+.5*Math.cos(a)),z)
    }
    b.grid(boot,circle,last,shoe)
    if(compact)continue
    const out=foot*Math.PI*.5
    b.grid(welt,seq(3,out-.056,out+.056),thigh.slice(1,16),(t,row)=>section(t,row,.0018))
    b.grid(stripe,seq(3,out+.086,out+.16),thigh.slice(3,14),(t,row)=>section(t,row,.0016))
    b.grid(welt,seq(8,Math.PI*.753,Math.PI*1.247),last, (a,row)=>{
      const [x,y,z]=shoe(a,row)
      return [x,y-.002,z]
    })
    for(let i=0;i<4;i++){
      const depth=.491+i*.012,z=-depth
      b.rod(welt,value(foot*toe-.02,height+.116-i*.008,z),value(foot*toe+.02,height+.116-i*.008,z-.006),.0025,5)
    }
  }
}
