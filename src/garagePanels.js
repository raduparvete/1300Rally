// The last fraction of travel is where a lid strikes the latch. A reversal
// before contact simply winds that travel back, with no second release.
class Hinge {
  constructor(name,rise,fall){
    this.name=name
    this.rise=rise
    this.fall=fall
    this.up=false
    this.phase=0
    this.delay=null // Latched. Zero means released and ready to travel.
  }
  advance(dt,play){
    if(this.up){
      if(this.phase===1)return false
      if(this.delay===null){
        play?.('lift'+this.name)
        this.delay=.075
      }
      const wait=Math.min(this.delay,dt)
      this.delay-=wait
      this.phase=Math.min(1,this.phase+(dt-wait)/this.rise)
    }else{
      if(!this.phase){
        this.delay=null
        return false
      }
      this.phase=Math.max(0,this.phase-dt/this.fall)
      if(!this.phase){
        this.delay=null
        play?.('shut'+this.name)
      }
    }
    return true
  }
  // Strongest damping near the open stop, positive speed at the catch.
  get opening(){return this.phase*(2-this.phase)}
}

// The doors stop just short of their check straps, so there is room to walk
// round the car. The slots are those of doors/index.js, rear doors are odd.
const swing=slot=>slot%2?.98:1.12
// Somebody goes round the car: driver's side first.
const turn=[0,2,1,3]

export class GaragePanels {
  constructor(slots=[]){
    this.hatch=new Hinge('Hatch',1.02,.58)
    this.bonnet=new Hinge('Bonnet',.83,.47)
    this.active=null
    this.setDoors(slots)
  }
  // Which doors this car has. They start closed, also after another car.
  setDoors(slots){
    this.doors=turn.filter(i=>slots.includes(i)).map((slot,i)=>
      ({slot,wait:0,lag:i*.13,hinge:new Hinge(slot%2?'RearDoor':'Door',.72+.05*(slot%2),.43)}))
    this.ajar=false
  }
  toggleDoors(){
    if(!this.doors.length)return
    this.ajar=!this.ajar
    for(const d of this.doors)d.wait=d.lag
  }
  select(view){
    const active=view===8?this.hatch:view===6?this.bonnet:null
    if(this.active===active)return
    if(this.active)this.active.up=false
    this.active=active
    if(active)active.up=true
  }
  toggle(){
    if(this.active)this.active.up=!this.active.up
  }
  advance(dt,play){
    if(!(dt>0))return false
    const front=this.bonnet.advance(dt,play)
    const rear=this.hatch.advance(dt,play)
    let side=false
    for(const d of this.doors){
      const late=Math.min(d.wait,dt)
      d.wait-=late
      if(d.wait<=0)d.hinge.up=this.ajar
      if(dt>late&&d.hinge.advance(dt-late,cue=>play?.(cue,d.slot<2?-1:1)))side=true
      if(d.wait>0)side=true
    }
    return front||rear||side
  }
  get pose(){
    return {gate:this.hatch.opening,open:this.bonnet.opening,
      inspection:this.hatch.up||this.hatch.phase>0,doors:this.doorPose,
      swung:this.doors.reduce((sum,d)=>sum+d.hinge.phase,0)}
  }
  // In the form the car's own door damage has, but never stored with it.
  get doorPose(){
    if(!this.doors.some(d=>d.hinge.phase))return null
    const pose=[null,null,null,null]
    for(const {slot,hinge} of this.doors)
      if(hinge.phase)pose[slot]={loose:true,angle:swing(slot)*hinge.opening,drop:0}
    return pose
  }
}
