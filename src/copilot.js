import {paceNotes,nextNote} from './stages.js'
import {forecastLabel} from './forecast.js'
import {serviceTime} from './damage.js'
import {snowAt,newSnow} from './snow.js'
import {callLength} from './copilotRadio.js'
import {cornerLine,linkedLine,distanceLine,guarded,roadCalls,present,startLine} from './copilotRoad.js'
import {faults,covers,endingLine} from './copilotCar.js'

// Decides what the co-driver says and when. It only reads the car and the
// stage, and hands the names of the lines to the radio. Corners come first:
// anything else must be over in time for the next one.
const slowest=8,breath=.22
const pending=(list,key)=>list.some(x=>x.key===key)
export class Copilot{
  constructor(radio,random=Math.random){
    this.radio=radio;this.random=random
    // Which take or wording was heard last, kept from one start to the next.
    this.heard=new Map()
    this.turn=(id,_,count)=>{
      const last=this.heard.get(id)??Math.floor(this.random()*count)
      this.heard.set(id,last+1)
      return last%count
    }
  }
  oneOf(ids){return ids[this.turn('/'+ids[0],0,ids.length)]}

  // A car on the start line. What it brought along is not news.
  ride(v){
    const c=v.condition
    this.radio.quiet()
    this.v=v
    this.clock=0;this.until=0;this.look=0;this.current=null
    this.corner=0;this.passed=0
    this.road=roadCalls(v.track).slice()
    this.queue=[]
    this.active=new Set(faults.filter(f=>f.shows(c,v)).map(f=>f.key))
    this.told=new Map()
    this.hits=c.serial;this.landings=v.roadContacts?.count??0;this.blow=null;this.touchAt=this.landAt=-60
    this.lastChat=0;this.skyAt=-60;this.praised=0
    this.out=null;this.off=0;this.offAt=-60;this.missed=false;this.failure=c.failure
    this.sky={rain:v.climate.rain>.12,heavy:v.climate.rain>.75,fog:v.climate.fogBank>.5,snow:v.climate.snow>.12,
      blizzard:v.climate.snow>.75,wet:v.climate.wetness,dried:false}
    this.hotBrakes=0;this.stud=0
    if(v.track.winter&&v.tyreSet==='road')this.tell('tyres',['roadTyresOnSnow'],2,40)
  }

  // Before a first start. True if there is something to wait for.
  begin(battered=false){
    if(!this.radio.heard)return false
    const v=this.v
    const id=battered&&serviceTime(v.condition)?'startDamaged':
      startLine(v.track,v.climate,forecastLabel(v.track))??this.oneOf(['ready1','ready2','ready3'])
    return this.say([id])
  }
  count(n){this.say([n?'count'+n:'go'],{cut:true})}
  wait(dt){this.clock+=dt}

  say(ids,{cut=false,corners=null,firm=false}={}){
    if(!ids.length||!this.radio.play(ids,this.turn,{cut}))return false
    this.current={corners,firm,ids}
    this.until=this.clock+callLength(ids)
    return true
  }
  // Something to say as soon as there is room. Later than `life` it is stale.
  tell(key,ids,weight,life=12,delay=0){
    if(pending(this.queue,key))return
    this.queue.push({key,ids,weight,from:this.clock+delay,end:this.clock+delay+life})
  }
  // The game stopped. A corner that was cut off is read again.
  hold(){
    if(this.current?.corners!=null&&this.clock<this.until)this.corner=Math.min(this.corner,this.current.corners)
    this.until=this.clock
    this.radio.quiet()
  }

  split(i,time,best){
    this.tell('split',[best?this.oneOf(time<best?['ahead1','ahead2']:['behind1','behind2']):i?'split2':'split1'],2,9)
  }
  // The car stands on the road again, with the next corner still to come.
  placed(){
    const v=this.v
    this.corner=nextNote(v.track,v.s)
    this.queue=this.queue.filter(x=>x.key!=='off')
    this.out=null;this.off=0;this.blow=null;this.hits=v.condition.serial;this.landings=v.roadContacts?.count??0
  }
  recovered(){
    const rolled=this.out?.rolled
    this.placed()
    this.say([rolled?'upright':this.oneOf(['recovered1','recovered2'])],{cut:true,firm:true})
  }
  // Service leaves the car where it was, often short of a corner.
  repaired(){
    this.placed()
    this.tell('repaired',['repaired'],3,10)
  }

  finished({best,previous,complete}){
    const v=this.v,c=v.condition
    const id=best&&previous?this.oneOf(['finishBest1','finishBest2']):v.penalty?'finishPenalty':
      serviceTime(c)>=10?'finishDamaged':this.oneOf(['finish1','finish2'])
    this.say([id],{cut:true})
    if(complete)this.radio.play(['rallyOver'],this.turn,{after:.5})
  }

  drive(v,dt){
    this.clock+=dt
    const c=v.condition
    if(c.failure){
      if(this.failure)return
      this.failure=c.failure
      this.queue=[]
      const id=endingLine(c.failure),stop=this.oneOf(['stop1','stop2'])
      this.say([id??stop],{cut:true})
      if(id)this.radio.play([stop],this.turn,{after:.45})
      return
    }
    this.look-=dt
    if(this.look<=0){this.look=.1;this.watch(v,c)}
    if(this.clock<this.until+breath){
      // A corner that is nearly here goes over anything but another corner.
      if(this.current?.corners!=null||this.current?.firm||this.out)return
      const n=v.track.notes[this.corner],call=n&&this.due(v)&&(n.s-v.s)/Math.max(slowest,v.u)<callLength([cornerLine(n)])+.35
      if(!call)return
    }
    if(this.out||v.field?.missed){this.chat(v,0);return}
    if(!this.callCorner(v)&&!this.callRoad(v))this.chat(v,this.room(v))
  }

  // Seconds that are free before the next corner has to be read.
  room(v,least=.8){
    const n=v.track.notes[this.corner],speed=Math.max(slowest,v.u)
    const end=(v.track.length-v.s)/speed-.6
    return n?Math.min(end,(n.s-v.s)/speed-callLength([cornerLine(n)])-least):end
  }

  // The screen shows a corner when it is this close. A corner that follows
  // too soon for that is read while the car is still in the one before it.
  due(v){
    const {track,s}=v,i=this.corner,n=track.notes[i],speed=Math.max(0,v.u)
    if(!n||n.s-s>Math.max(108,speed*6.2))return false
    if(paceNotes(track,s,speed).includes(n))return true
    const before=track.notes[i-1]
    if(!before||s<before.s)return false
    const left=n.s-before.s-before.len*.76
    return left/Math.max(slowest,speed)<callLength(['in50',cornerLine(n)])+1.2
  }
  callCorner(v){
    const {track,s}=v,notes=track.notes,speed=Math.max(slowest,v.u)
    // Corners that went by unread are of no use any more.
    this.corner=Math.max(this.corner,nextNote(track,s))
    while(notes[this.corner]&&(notes[this.corner].s-s)/speed<-.15)this.corner++
    const i=this.corner,n=notes[i]
    if(!n||!this.due(v))return false
    const time=(n.s-s)/speed,before=notes[i-1],gap=before?n.s-before.s-before.len:n.s
    const near=Math.min(gap,n.s-s),plain=[cornerLine(n)]
    const linked=before&&gap<30&&s<before.s+before.len
    const lead=linked?linkedLine(n):near>=30&&before?[distanceLine(near),...plain]:plain
    let ids=callLength(lead)<=time+.3?lead:linked?lead:plain,last=i
    const fits=more=>callLength([...ids,...more])<=time+.4*n.len/speed
    if(guarded(track,n)&&callLength([...ids,'dontCut'])<=time)ids=[...ids,'dontCut']
    const next=notes[i+1]
    if(next&&next.s-n.s-n.len<30&&paceNotes(track,s,Math.max(0,v.u)).includes(next)&&fits(linkedLine(next))){
      ids=[...ids,...linkedLine(next)];last=i+1
    }
    if(last===notes.length-1&&callLength([...ids,'lastCorner'])<=time)ids=[...ids,'lastCorner']
    this.corner=last+1
    if(this.say(ids,{cut:true,corners:i}))this.passed+=last+1-i
    return true
  }

  callRoad(v){
    const {track,s}=v,speed=Math.max(slowest,v.u)
    while(this.road.length&&this.road[0].s<s+speed*.8)this.road.shift()
    // The road is read in its own order: never past a corner still to come.
    const limit=Math.min(track.notes[this.corner]?.s??Infinity,s+speed*6.5)+10,room=this.room(v,.4)
    for(const [i,call] of this.road.entries()){
      if(call.s>limit)return false
      const length=callLength([call.id]),time=(call.s-s)/speed
      if(length+.3>time||length>room||!present(track,call,v.climate))continue
      this.road.splice(i,1)
      // The same words again within a few seconds are noise.
      const kind=call.id.replace(/(Left|Right|All)$/,''),since=key=>this.clock-(this.told.get(key)??-60)
      if(since(call.id)<18||since('/'+kind)<9)return false
      this.told.set(call.id,this.clock).set('/'+kind,this.clock)
      return this.say([call.id])
    }
    return false
  }

  chat(v,room){
    this.queue=this.queue.filter(x=>x.end>this.clock&&(!x.key.startsWith('fault:')||this.active.has(x.key.slice(6))))
    const free=this.out||v.u<4
    let pick=null
    for(const x of this.queue){
      if(x.from>this.clock||pick&&pick.weight>=x.weight)continue
      if(x.weight<2&&this.clock-this.lastChat<8||x.key==='sky'&&this.clock-this.skyAt<14)continue
      if(free||callLength(x.ids)<=(x.weight>2?room+.6:room))pick=x
    }
    if(!pick)return false
    this.queue.splice(this.queue.indexOf(pick),1)
    this.lastChat=this.clock+callLength(pick.ids)
    if(pick.key==='sky')this.skyAt=this.clock
    return this.say(pick.ids)
  }

  // Ten times a second: what has changed since the last look?
  watch(v,c){
    const now=this.clock
    if(this.watchLeaving(v,now))return
    let fresh=false
    const covered=new Set()
    for(const f of faults){
      if(!f.shows(c,v,this.active.has(f.key))){this.active.delete(f.key);continue}
      for(const key of covers[f.key]??[])covered.add(key)
      if(this.active.has(f.key))continue
      this.active.add(f.key)
      if(covered.has(f.key)||now-(this.told.get(f.key)??-60)<45)continue
      fresh=true
      this.told.set(f.key,now)
      const ids=typeof f.ids==='function'?f.ids(v):f.ids
      // Let the noise of the blow pass first.
      this.tell('fault:'+f.key,[this.oneOf(ids)],f.weight,f.weight>1?30:18,.7)
    }
    this.queue=this.queue.filter(x=>!x.key.startsWith('fault:')||!covered.has(x.key.slice(6)))
    this.watchBlows(v,c,now,fresh)
    this.watchSky(v.climate)
    this.watchState(v,c,now)
  }

  watchLeaving(v,now){
    const f=v.excursion
    if(f){
      if(!this.out){
        this.out={at:now,over:0,rolled:false}
        this.queue=[]
        this.say(['off1'],{cut:true})
      }
      const q=f.rotation,up=1-2*(q.x*q.x+q.z*q.z)
      this.out.over=up<.25?this.out.over+.1:0
      if(this.out.over>.35&&!this.out.rolled){
        this.out.rolled=true
        this.tell('rolled',['rolled'],3,8)
      }
      return true
    }
    // The game itself put the car back on the road.
    if(this.out){this.recovered();return true}
    const missed=!!v.field?.missed
    if(missed&&!this.missed)this.say(['finishMissed'],{cut:true})
    this.missed=missed
    this.off=v.field&&Math.abs(v.offset)>v.track.width*.5+1.1?this.off+.1:0
    if(this.off>.7&&now-this.offAt>25&&!missed){
      this.offAt=now
      this.tell('off',[this.oneOf(['off1','off2'])],3,3)
    }
    return false
  }

  watchBlows(v,c,now,fresh){
    for(const e of c.events)if(e.id>this.hits&&!e.breakaway)
      this.blow={at:now,size:Math.max(e.delta,this.blow?.size??0),news:this.blow?.news}
    this.hits=c.serial
    if(this.blow){
      this.blow.news||=fresh
      if(now-this.blow.at>.8){
        const {size,news}=this.blow
        this.blow=null
        if(!news&&size>2.8)this.tell('blow',[this.oneOf(['knock1','knock2'])],2,5)
        else if(!news&&size>1&&now-this.touchAt>25){this.touchAt=now;this.tell('blow',['touch'],2,3)}
      }
    }
    const contacts=v.roadContacts
    if(!contacts||contacts.count===this.landings)return
    const hard=contacts.events.slice(this.landings-contacts.count).some(e=>e.kind==='landing'&&e.force>.6)
    this.landings=contacts.count
    if(hard&&!fresh&&!this.blow&&now-this.landAt>40){this.landAt=now;this.tell('landing',['landing'],2,4,.5)}
  }

  watchSky(w){
    if(!w.dynamic)return
    const sky=this.sky,turn=(key,on,off,start,end)=>{
      if(!sky[key]&&on){sky[key]=true;if(start)this.tell('sky',[start],2,18)}
      else if(sky[key]&&off){sky[key]=false;if(end)this.tell('sky',[end],2,18)}
    }
    sky.wet=Math.max(sky.wet,w.wetness)
    if(sky.rain)sky.dried=false
    turn('heavy',w.rain>.75,w.rain<.5,'rainHeavy')
    turn('rain',w.rain>.12,w.rain<.03,'rainStarts',w.wetness>.3?'rainStops':null)
    turn('fog',w.fogBank>.6,w.fogBank<.2,'fogComing')
    turn('blizzard',w.snow>.75,w.snow<.5,'snowHeavy')
    turn('snow',w.snow>.12,w.snow<.03,null,'snowStops')
    if(!sky.rain&&!sky.dried&&sky.wet>.5&&w.wetness<sky.wet-.22){
      sky.dried=true;sky.wet=w.wetness
      this.tell('sky',['drying'],1,15)
    }
  }

  watchState(v,c,now){
    const fade=Math.max(...v.tyres.map(t=>t.fade||0)),level=fade>.17?2:fade>.06?1:0
    if(level>this.hotBrakes)this.tell('brakes',['brakesHot'+level],2,10)
    if(level||fade<.02)this.hotBrakes=Math.max(level,level&&this.hotBrakes)
    if(v.track.winter&&v.tyreSet==='studded'&&this.stud!==null){
      const at=snowAt(v.track,v.s,v.offset,this.snow??=newSnow())
      this.stud=at.kind!=='gravel'&&at.bare>.7&&v.u>9?this.stud+.1:0
      if(this.stud>.8){this.stud=null;this.tell('studs',['studsOnStone'],1,12)}
    }
    // A good word after a hard stretch, twice in a stage at most.
    if(this.praised<2&&this.passed>=(this.praised?17:8)&&now-this.lastChat>20&&!this.active.size&&!pending(this.queue,'fine')){
      this.praised++
      const well=['fine3']
      if(!serviceTime(c)&&!c.strikes.length)well.unshift('fine1')
      if(c.temperature<98&&c.pressure>.9)well.push('fine2')
      this.tell('fine',[well[Math.floor(this.random()*well.length)]],1,25)
    }
  }
}
