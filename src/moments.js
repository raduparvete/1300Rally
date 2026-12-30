// Keep a sparse index alongside the tape. Only the live solver records a
// moment. Reading a chapter, seeking and opening the camera cannot add one.
const degrees=180/Math.PI
const names={
  rack:'Rack released',river:'River entry',roll:'Rollover',break:'Breakthrough',
  impact:'Impact',failure:'Mechanical failure',off:'Off the road',bank:'Snow bank',
  slide:'Slide',spray:'Splash',speed:'Top speed',turn:'Cornering',brake:'Braking',air:'Airborne'
}
const weight={rack:13,river:12,roll:11,break:10,failure:9,impact:8,air:7,bank:6.5,slide:6,spray:5,speed:4,turn:3,brake:2,off:1}
function label({kind,value}){
  let detail=''
  if(kind==='speed'||kind==='impact'||kind==='break'||kind==='bank')detail=Math.round(value)+' km/h'
  if(kind==='slide')detail=Math.round(value)+'°'
  if(kind==='turn'||kind==='brake')detail=(value/9.81).toFixed(2)+' g'
  if(kind==='air')detail=value.toFixed(2)+' s'
  return names[kind]+(detail?' · '+detail:'')
}

export class MomentLog{
  constructor(hz){
    this.hz=hz
    this.peaks=[]
    this.reset()
  }
  reset(car){
    this.last=Object.create(null)
    this.accel=this.lateral=this.flight=0
    this.serial=car?.condition.serial??0
    this.released=car?.carrier?.releasedAt
    this.failed=car?.condition.failure
    this.wet=!!car?.excursion?.wetSeconds
    this.off=!!car?.field
  }
  trim(start){
    this.peaks=this.peaks.filter(p=>p.tick>=start)
    for(const k in this.last)if(this.last[k].tick<start)delete this.last[k]
  }
  peak(kind,tick,value){
    const old=this.last[kind]
    // Bound a long recording to at most one sample of each kind per
    // two-second window. Keep the actual tick of each extremum.
    if(old&&tick-old.start<2*this.hz){
      if(value>old.value){old.tick=tick;old.value=value}
      return
    }
    const p={kind,tick,start:tick,value}
    this.last[kind]=p
    this.peaks.push(p)
  }
  observe(v,tick){
    const c=v.condition,f=v.excursion
    if(this.serial!==c.serial){
      for(const e of c.events){
        if(e.id<=this.serial||(!e.breakaway&&e.delta<1.6)||e.closing<2.1)continue
        this.peak(e.breakaway?'break':'impact',tick,3.6*Math.hypot(e.u,e.v))
      }
      this.serial=c.serial
    }
    const released=v.carrier?.releasedAt
    if(released!=null&&released!==this.released)this.peak('rack',tick,1)
    this.released=released
    if(c.failure&&!this.failed)this.peak('failure',tick,1)
    this.failed=c.failure
    if(f){
      if(f.wetSeconds&&!this.wet)this.peak('river',tick,1)
      this.wet=!!f.wetSeconds
      const {x,z}=f.rotation
      // Negative vertical component of the roof normal.
      const inverted=2*(x*x+z*z)-1
      if(inverted>.08)this.peak('roll',tick,inverted)
      return
    }
    this.wet=false
    const speed=v.speed
    if(v.field&&!this.off&&speed>20)this.peak('off',tick,speed)
    this.off=!!v.field
    if(speed>20&&v.u>0)this.peak('speed',tick,speed)
    let supported=false
    for(const tyre of v.tyres){
      if(tyre.normal>.02)supported=true
    }
    if(!supported)this.flight++
    else{
      if(this.flight>.14*this.hz)this.peak('air',tick-Math.ceil(this.flight*.5),this.flight/this.hz)
      this.flight=0
    }
    this.accel+=.088*(-v.ax-this.accel)
    this.lateral+=.088*(v.ay-this.lateral)
    if(!supported||speed<24||v.u<4.2)return
    // Snow gives half the grip, so a hard corner or stop shows smaller forces.
    const winter=v.track.winter
    if(winter&&v.plough>.3)this.peak('bank',tick,speed)
    if(Math.abs(v.v)>2&&Math.abs(v.v)>.162*v.u)
      this.peak('slide',tick,Math.abs(Math.atan2(v.v,v.u))*degrees)
    if(v.film.splash>.082)this.peak('spray',tick,v.film.splash)
    if(v.field)return
    if(Math.abs(this.lateral)>(winter?2.1:3.54))this.peak('turn',tick,Math.abs(this.lateral))
    if(v.brake>.28&&this.accel>(winter?1.9:3.32))this.peak('brake',tick,this.accel)
  }

  select(start,end){
    const chosen=[],used=new Set()
    const space=Math.max(2.6*this.hz,(end-start)*.036,Math.min(11*this.hz,(end-start)*.058))
    const ordered=this.peaks.filter(p=>p.tick>=start&&p.tick<=end)
      .sort((a,b)=>weight[b.kind]-weight[a.kind]||b.value-a.value||a.tick-b.tick)
    // Let a rack separating from the roof stand for the whole crash.
    // Choose different kinds of action. Never label the second best
    // speed as the fastest if the actual peak coincided with a slide.
    for(const p of ordered){
      if(used.has(p.kind))continue
      if(p.kind==='speed')used.add(p.kind)
      if(chosen.some(q=>Math.abs(p.tick-q.tick)<space))continue
      chosen.push({kind:p.kind,tick:p.tick,label:label(p)})
      used.add(p.kind)
      if(chosen.length===8)break
    }
    return chosen.sort((a,b)=>a.tick-b.tick)
  }
}
