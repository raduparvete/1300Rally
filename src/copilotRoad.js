import {lines} from './copilotCues.js'
import {waterCalls,flooded} from './hydrology.js'
import {iceCalls} from './snow.js'
import {surfaceKind} from './surfaces.js'

// What the co-driver reads about the road. Everything comes from the same
// survey as the screen, the tyres and the scenery. Nothing asks for a stage by
// name, so a new stage is called without a new recording.
const cap=s=>s[0].toUpperCase()+s.slice(1)
export function cornerLine(n){
  const grade=n.dir+(n.hairpin?'Hairpin':n.severity)
  // A long corner is worth a word, unless its change of radius says more.
  return n.len>=95&&!n.modifier&&!n.hairpin&&n.severity>2?grade+'Long':grade+n.modifier
}
export function linkedLine(n){
  const id=cornerLine(n),whole='now'+cap(id)
  return lines[whole]?[whole]:['now',id]
}
const steps=[30,40,50,60,70,80,100,120,150,200,300]
export const distanceLine=m=>'in'+steps.reduce((a,b)=>Math.abs(b-m)<Math.abs(a-m)?b:a)

const bend=(track,s)=>track.notes.find(n=>s>=n.s&&s<=n.s+n.len)
const slope=(track,a,b)=>{
  let sum=0
  for(let s=a;s<b;s++)sum+=track.points[Math.max(0,Math.min(track.length,s))].slope
  return sum/(b-a)
}
const side=d=>d>0?'Right':'Left'
// A hole on the inside of a corner. Whoever cuts it, finds it.
export const guarded=(track,n)=>track.potholes.some(p=>p.depth>.07&&p.s>n.s&&p.s<n.s+n.len&&
  Math.abs(p.d)>.9&&p.d>0===(n.dir==='right'))

const plans=new WeakMap()
export function roadCalls(track){
  if(!plans.has(track))plans.set(track,survey(track).sort((a,b)=>a.s-b.s))
  return plans.get(track)
}
function survey(track){
  const out=[],add=(s,id,more)=>out.push({s,id,...more}),gap=(s,id,least)=>out.every(c=>c.id!==id||Math.abs(c.s-s)>least)
  for(const sheet of waterCalls(track))add(sheet[0]-sheet[2],Math.abs(sheet[1])<.6?'waterAll':'water'+side(sheet[1]),{sheet})
  for(const p of track.potholes){
    const n=bend(track,p.s)
    if(p.depth<.088||Math.abs(p.d)<.6||n&&guarded(track,n))continue
    const id='holes'+side(p.d)
    if(gap(p.s,id,140))add(p.s,id)
  }
  if(track.gallery)add(track.gallery[0],track.tunnel?'tunnel':'gallery')
  if(track.bridge)add(track.bridge[0],'bridge')
  for(const t of track.tunnels??[])add(t.from,'tunnel')
  // The crest of a dam is no bridge, although the road is a deck there too.
  for(const b of track.spans??[])if(!b.crest)add(b.from,'bridge')
  for(let s=40;s<track.length-60;s+=5){
    const down=slope(track,s,s+50)
    if(down<-.085&&slope(track,s-40,s)>down+.035&&gap(s,'descent',200))add(s,'descent')
  }
  for(let s=20;s<track.length-20;s++)
    if(slope(track,s-20,s-5)-slope(track,s+5,s+20)>.085&&gap(s,'crest',120))add(s,'crest')
  for(const [s,d,long,half] of iceCalls(track))add(s-long,Math.abs(d)<.65&&half>1.05?'ice':'ice'+side(d))
  for(const [from] of track.sections?.slice(1)??[]){
    const id={asphalt:'toAsphalt',setts:'toSetts',cobbles:'toCobbles'}[surfaceKind(track,from)]
    if(id&&surfaceKind(track,from-1)!==surfaceKind(track,from))add(from,id)
  }
  for(const p of track.passages??[])add(p.from,'gate')
  if(track.room){
    let from=null
    for(let s=0;s<track.length;s++){
      const tight=Math.min(track.room(s,-1),track.room(s,1))<2.7&&!track.passages?.some(p=>s>p.from-8&&s<p.to+8)
      if(tight)from??=s
      else{
        if(from!=null&&s-from>5&&gap(from,'wall',60))add(from,'wall')
        from=null
      }
    }
  }
  return out
}
// A sheet of water is there only on a wet road.
export const present=(track,call,climate)=>!call.sheet||flooded(track,call.sheet,climate.wetness,climate)

// Before the start: what kind of road and weather is waiting.
export function startLine(track,climate,forecast=''){
  const wet=climate.wetness>.5,loose=track.surface==='gravel',paved=track.surface==='asphalt'
  if(track.winter)return 'startSnow'
  if(/^(Fog|Dawn fog)/.test(climate.dynamic?forecast:climate.name??'')&&wet)return 'startFog'
  // Damp is enough on a stage where water gathers: the potholes hold some
  // from the last shower, and the next one floods the called stretches.
  const climb=track.grade??slope(track,0,track.length)
  if(paved&&climate.wetness>.3&&climb>.03&&waterCalls(track).length)return 'startWetClimb'
  if(loose&&wet)return 'startWetGravel'
  if(track.width<7&&track.points.filter(p=>p.slope<-.01).length>.95*track.points.length)return 'startDownhill'
  if(loose&&climate.wind>3)return 'startWindyGravel'
  const grades=track.notes.map(n=>n.hairpin?0:n.severity)
  if(paved&&climate.wetness<.2&&grades.reduce((a,b)=>a+b,0)>4*grades.length)return 'startDryTarmac'
  return null
}
