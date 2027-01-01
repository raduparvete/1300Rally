// An engine replayed from recordings of real rev sweeps. Every sample of a
// sweep knows its crank speed, so the player can run straight through the
// recording while it fits and otherwise step to another place with the same
// revs, landing on the same point of the firing order. Nothing loops, and the
// note never slips against the crank.
//
// This function is also sent as text to the audio thread. Keep everything
// it needs inside it. No imports and no outer constants.
export function motorReplay(rate,spec,shelf){
  const {seed=1,tail='road',inlet='boxed',cabin='cabin',idle='puffs',tick='ticks',idleTop=1500,far=0,size=1,level=1,rasp=0,tickover=1,carry=1}=spec
  const native=shelf.rate,every=shelf.step,thin=shelf.thin,points=64
  let state=(Math.imul(seed|0,0x9e3779b1)^0x6d2b79f5)|0||1
  const random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296}
  const sat=x=>x<0?0:x>1?1:x
  // Decibels over the mastered level of the sweeps, for 16-bit samples.
  const gainOf=x=>Math.pow(10,(x+20)/20)/32768

  // How loud each emitter is at a given speed: throttle shut, half and full.
  const revs=[900,1300,2000,3000,4000,5000,6000,7000]
  const curves={
    tail:[[-31,-32,-33,-32,-29,-25,-22.5,-21],[-28,-27,-26,-23.5,-21,-18,-15,-12.5],[-24,-22,-21,-17.5,-15.5,-12.6,-9.8,-7.2]],
    inlet:[[-48,-48,-51,-50,-47,-43,-42,-41],[-29,-27,-22.8,-20,-17.7,-15,-12.8,-10.5],[-25.4,-23.5,-18.6,-15.4,-12,-8.8,-7.6,-4.6]],
    block:[[-28.2,-27.5,-27.6,-25,-22.6,-20.3,-18.6,-17],[-27,-26,-24.8,-22,-19.7,-17.8,-15.8,-15],[-26,-24,-21.4,-18.5,-16.3,-15.4,-12.6,-13]]
  }
  function curve(table,rpm,load){
    let i=0
    while(i<revs.length-2&&rpm>revs[i+1])i++
    const u=Math.max(-.6,Math.min(1.3,(rpm-revs[i])/(revs[i+1]-revs[i])))
    const at=row=>row[i]+(row[i+1]-row[i])*u
    return gainOf((load<.45?at(table[0])+(at(table[1])-at(table[0]))*load/.45:at(table[1])+(at(table[2])-at(table[1]))*(load-.45)/.55))
  }

  // Places in the recordings where a step may land, sorted by speed.
  function landings(takes){
    if(takes.landings)return takes.landings
    const list=[]
    takes.forEach((take,k)=>{
      for(let at=64;at<take.pcm.length-native*.11;at+=256)list.push([Math.log(speedAt(take,at)),k,at])
    })
    list.sort((a,b)=>a[0]-b[0])
    return takes.landings={log:Float32Array.from(list,p=>p[0]),take:Uint8Array.from(list,p=>p[1]),at:Uint32Array.from(list,p=>p[2])}
  }
  function speedAt(take,at){
    const r=take.rpm
    if(r.length<2)return r[0]
    const x=at/every,i=Math.min(r.length-2,x|0)
    return r[i]+(r[i+1]-r[i])*(x-i)
  }
  function sampleAt(pcm,at){
    const i=at|0,f=at-i
    if(i<1||i+2>=pcm.length)return 0
    const a=pcm[i-1],b=pcm[i],c=pcm[i+1],d=pcm[i+2]
    return ((((b-c)*1.5+(d-a)*.5)*f+a-2.5*b+2*c-.5*d)*f+(c-a)*.5)*f+b
  }
  // One turn of the camshaft (or several), as evenly spaced points.
  function turn(take,at,out){
    const step=120/speedAt(take,at)*native/points/thin,a=take.low
    let x=at/thin,sum=0
    for(let i=0;i<out.length;i++,x+=step){
      const k=Math.min(a.length-2,x|0)
      sum+=out[i]=a[k]+(a[k+1]-a[k])*(x-k)
    }
    sum/=out.length
    for(let i=0;i<out.length;i++)out[i]-=sum
    return out
  }

  const reference=new Float32Array(points),ahead=new Float32Array(points*2),likeness=new Float32Array(points)
  function layer(takes,{steady=false}={}){
    if(!takes?.length)return null
    const spots=landings(takes)
    const first=spots.log[0],last=spots.log[spots.log.length-1]
    const recent=Array.from({length:7},()=>({take:-1,at:0}))
    let slot=0,stay=.3,head=null,old=null,fade=1,fadeStep=0,match=0,age=0,limit=0
    const lower=x=>{
      let a=0,b=spots.log.length
      while(a<b){const m=(a+b)>>1;if(spots.log[m]<x)a=m+1;else b=m}
      return a
    }
    function step(rpm,rising,guide){
      const want=Math.max(first+.02,Math.min(last-.02,Math.log(rpm)))
      let width=.04,lo,hi
      do{lo=lower(want-width);hi=lower(want+width);width*=1.5}while(hi-lo<14&&width<.6)
      const from=head||guide
      if(from)turn(from.take,from.at,reference)
      let power=1e-6
      for(let i=0;i<points;i++)power+=reference[i]*reference[i]
      let best=null,score=-9
      for(let n=0;n<9;n++){
        const p=lo+Math.floor(random()*Math.max(1,hi-lo)),k=spots.take[p],take=takes[k]
        let at=spots.at[p],fit=0,shift=0
        const cycle=120/speedAt(take,at)*native
        if(from){
          turn(take,at,ahead)
          let energy=1e-6
          for(let i=0;i<points;i++)energy+=ahead[i]*ahead[i]
          for(let s=0;s<points;s++){
            let c=0
            for(let i=0;i<points;i++)c+=reference[i]*ahead[i+s]
            likeness[s]=c
            if(c>likeness[shift])shift=s
          }
          fit=Math.min(1,likeness[shift]/Math.sqrt(power*energy))
          if(shift&&shift<points-1){
            const before=likeness[shift-1],next=likeness[shift+1],bend=before-2*likeness[shift]+next
            if(bend<0)shift+=.5*(before-next)/bend
          }
        }
        at+=shift/points*cycle
        if(at>take.pcm.length-native*.075)fit-=1
        // Prefer fresh material, the same microphone, and a sweep that is
        // already going the way the engine is.
        const slope=speedAt(take,Math.min(take.pcm.length-1,at+native*.1))-speedAt(take,at)
        let value=fit+(head?.take===take?stay:0)+(slope*rising>0?.1:0)+random()*.07
        for(const r of recent)if(r.take===k&&Math.abs(r.at-at)<native*.09)value-=.5
        if(value>score){score=value;best={take,at,k,fit}}
      }
      // Loyal for a while, then ready for a change of microphone.
      stay=head&&head.take!==best.take?.42:stay*.93
      recent[slot]={take:best.k,at:best.at};slot=(slot+1)%recent.length
      old=head;head={take:best.take,at:best.at};match=sat(best.fit)*.72
      fade=old?0:1
      fadeStep=1/(rate*Math.max(.011,Math.min(.045,(steady?1.6:1)*115/rpm)))
      age=0;limit=rate*(steady?.9+1.3*random():.24+.42*random())
    }
    return {
      get head(){return head},
      idle(){head=old=null},
      // Adds n samples from `out[from]`, with the gain gliding from a to b.
      add(out,from,n,rpm,pace,rising,a,b,guide){
        if(!head)step(rpm,rising,guide)
        const now=speedAt(head.take,head.at),miss=Math.abs(Math.log(now/rpm))
        const reach=rpm>now&&now>Math.exp(last)*.97||rpm<now&&now<Math.exp(first)*1.03?9:.075
        const end=head.at>head.take.pcm.length-native*.06
        if(fade>=1&&(end||age>limit||!steady&&miss>reach)||fade>.4&&miss>.3&&!steady&&reach<1)step(rpm,rising,guide)
        const ratio=native/rate*rpm*pace,go=ratio/speedAt(head.take,head.at),was=old?ratio/speedAt(old.take,old.at):0
        const pcm=head.take.pcm,past=old?.take.pcm,glide=(b-a)/n
        let at=head.at,before=old?old.at:0,g=a
        for(let i=0;i<n;i++){
          let y=sampleAt(pcm,at)
          if(fade<1){
            const q=fade*Math.PI/2,u=Math.sin(q),w=Math.cos(q)
            y=(y*u+sampleAt(past,before)*w)/Math.sqrt(1+2*u*w*match)
            before+=was;fade+=fadeStep
          }
          out[from+i]+=y*g;at+=go;g+=glide
        }
        head.at=at;age+=n
        if(old)old.at=before
        if(fade>=1)old=null
      }
    }
  }

  const voice=(name,part)=>shelf.voices[name]?.[part]
  const pull=layer(voice(tail,'pull')),lift=layer(voice(tail,'lift')||voice(tail,'pull')),puffs=layer(voice(idle,'pull'),{steady:true})
  const horn=far?null:layer(voice(inlet,'pull')),room=far?null:layer(voice(cabin,'pull')),ticks=far?null:layer(voice(tick,'pull'),{steady:true})
  const all=[pull,lift,puffs,horn,room,ticks]
  const gains=new Float64Array(all.length)
  const names=['rpm','load','throttle','cut','open','run','pace']
  const now=Float64Array.of(850,0,0,0,0,1,1)
  // A small high shelf darkens each voice as the throttle closes.
  const shade=()=>{let y=0;const k=1-Math.exp(-2*Math.PI*1150/rate);return (x,high)=>{y+=k*(x-y);return y+(x-y)*high}}
  const tailTone=shade(),blockTone=shade(),torn=shade()
  // M-207. Layer the four exhaust pulses over the utility sweeps. Two
  // crank turns per cycle, with slightly different strengths in firing
  // order (1, 2, 4, 3). The long silencer rolls off the upper harmonics.
  const firing=[1,.91,1.06,.96]
  const pole=1-Math.exp(-2*Math.PI*470/rate)
  let phase=0,muffled=0
  let wander=0,wanderTo=0,wanderIn=0,charge=0,lastRpm=850,trend=0

  // Outputs: tailpipe, intake, engine block.
  function render(out,n,to){
    for(const o of out)o.fill(0)
    if(!(to.run>1e-4)&&now[5]<1e-4){now[0]=to.rpm||now[0];for(const l of all)l?.idle();gains.fill(0);return out}
    const [tailOut,inletOut,blockOut]=out
    const chunk=32
    for(let from=0;from<n;from+=chunk){
      const m=Math.min(chunk,n-from),q=m/(n-from)
      for(let k=0;k<names.length;k++){const v=to[names[k]];if(Number.isFinite(v))now[k]+=(v-now[k])*q}
      const pace=Math.max(.25,now[6]),throttle=sat(now[2]),cut=sat(now[3]),open=sat(now[4]),run=Math.max(0,now[5])
      wanderIn-=m
      if(wanderIn<0){wanderTo=(random()+random()-1);wanderIn=rate*(.06+.14*random())}
      wander+=(wanderTo-wander)*.02
      const slow=sat((2300-now[0])/1400)
      const rpm=Math.max(260,now[0])*(1+wander*(.0022+.012*slow))
      trend+=((now[0]-lastRpm)*rate/m-trend)*.03;lastRpm=now[0]
      const rising=trend>150?1:trend<-150?-1:0
      // The cylinders fill a few turns after the plate opens.
      const load=sat(now[1])
      charge+=(load-charge)*(1-Math.exp(-m/(rate*(load>charge?.018:.034))))
      const alive=run*(1-.86*cut)
      const still=1-sat((rpm-(idleTop-420))/420),moving=Math.sqrt(1-still),rest=Math.sqrt(still)
      const drive=Math.sin(sat(charge*1.18)*Math.PI/2),coast=Math.cos(sat(charge*1.18)*Math.PI/2)
      const T=curve(curves.tail,rpm,charge)*size*level*(far?carry:1)*alive
      const I=far?0:curve(curves.inlet,rpm,Math.min(charge,throttle+.05))*level*alive
      const B=far?0:curve(curves.block,rpm,charge)*level*run*(1-.4*cut)
      const want=[T*moving*drive,T*moving*coast,T*rest*tickover,I,B*moving,B*rest]
      for(let i=0;i<all.length;i++){
        const l=all[i]
        if(!l)continue
        const a=gains[i]
        let b=want[i]
        if(b<3e-9&&a<3e-9){gains[i]=0;l.idle();continue}
        const target=i<3?tailOut:i===3?inletOut:blockOut
        const guide=i===0?lift.head||puffs?.head:i===1?pull.head||puffs?.head:i===2?lift.head||pull.head:null
        l.add(target,from,m,rpm,pace,rising,a,b,guide)
        gains[i]=b
      }
      const bright=.5+.5*Math.pow(charge,.7)+.25*slow,cabinBright=.55+.45*charge
      for(let i=from;i<from+m;i++){
        let x=tailTone(tailOut[i],bright+rasp*charge)
        if(spec.m207){
          phase=(phase+rpm*pace/(30*rate))%4
          const a=(phase%1)*2*Math.PI
          const pulse=Math.sin(a)+.68*Math.sin(2*a)+.39*Math.sin(3*a)+.2*Math.sin(5*a)
          muffled+=pole*(x-muffled)
          x=.38*x+.62*muffled+pulse*firing[Math.floor(phase)]*T*32768*(.017+.013*charge)
        }
        if(open>.001){
          // With the silencer gone the gas leaves hard-edged and louder.
          const raw=x*(1+1.5*open)
          x+=(torn(raw/(1+Math.abs(raw)*.9*open),1+1.1*open)-x)*open
        }
        tailOut[i]=x
        if(!far)blockOut[i]=blockTone(blockOut[i],cabinBright)
      }
    }
    return out
  }
  return {render}
}
