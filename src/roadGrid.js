import {mix} from './stages.js'
import {liaisonLength} from './liaison.js'
import {isGravel} from './surfaces.js'
import {smooth,deckAt,bedSample,roadHeight,jointHeight,hollowDepth} from './surface.js'
import {snowDepth} from './snow.js'

export function cavity(h,d,s,base,gravel,out={}){
  const {bowl,depth,lip}=hollowDepth(h,d,s,gravel,out)
  const bed=base-depth+lip
  out.pool=bowl>0?smooth(-.002,.005,h.level-bed):0
  out.y=bowl>0?Math.max(bed,Math.min(base,h.level)):bed
  return out
}

function subdivide(base,holes,axis,span,lo,hi){
  const values=base.slice()
  for(const h of holes){
    for(let i=-14;i<=14;i++){
      const q=h[axis]+i*h[span]*.12
      if(q>lo+.003&&q<hi-.003&&!base.some(x=>Math.abs(x-q)<.002))values.push(q)
    }
  }
  values.sort((a,b)=>a-b)
  return values.filter((x,i)=>!i||x-values[i-1]>.002)
}

// Each pair identifies a span between consecutive rows, ordered left to
// right. Advancing either end sweeps exactly one triangle, including when
// a pothole refines the spacing in only one row.
function spans(a,b){
  const ends=[0,0]
  let i=0,j=0
  while(i+1<a.length||j+1<b.length){
    if(j+1===b.length||(i+1<a.length&&a[i]+a[i+1]<=b[j]+b[j+1]))i++
    else j++
    ends.push(i,j)
  }
  return ends
}

// No dependency on a scene or a mesh. The road builder and the loose-part
// solver request the same rows and vertices independently.
export function roadGrid(track,damage){
  const half=track.width*.5
  const N=track.surface!=='asphalt'?36:track.circuit?28:14
  const lanes=Array.from({length:N+1},(_,i)=>half*(2*i/N-1))
  // Ploughed banks need more columns than a trimmed verge.
  const beyond=track.winter?[.15,.3,.46,.62,.8,.98,1.18,1.4,1.64,1.95,2.4]:[.32,.93,1.6,2.4]
  const across=[...beyond.map(t=>-half-t).reverse(),...lanes,...beyond.map(t=>half+t)]
  const uniform=spans(across,across)
  function join(a,b){
    return a===across&&b===across?uniform:spans(a,b)
  }
  // In the order that the surface is laid: gives [start,end] of each length.
  function strips(emit){
    const apron=track.circuit?0:88
    for(let s=track.circuit?0:-82;s<track.length+apron;s+=184)
      emit(s,Math.min(track.length+apron,s+184))
    if(!track.circuit&&!track.layby){
      emit(-liaisonLength,-82)
      emit(track.length+88,track.length+liaisonLength)
    }
  }
  function section(s0,s1){
    const holes=damage.filter(h=>h.s+h.b*1.72>=s0&&h.s-h.b*1.72<=s1)
    const rows=subdivide(Array.from({length:s1-s0+1},(_,i)=>s0+i),holes,'s','b',s0,s1)
    for(const joint of track.bridge||[]){
      for(const delta of [-.25,-.15,-.095,-.048,.048,.095,.15,.25]){
        if(joint+delta>s0&&joint+delta<s1)rows.push(joint+delta)
      }
    }
    if(track.bridge)rows.sort((a,b)=>a-b)
    return {rows,holes}
  }
  function row(s,holes=damage){
    const p=track.sample(s)
    const local=holes.filter(h=>Math.abs(h.s-s)<h.b*1.71)
    const columns=local.length?subdivide(across,local,'d','a',-half,half):across
    const deck=deckAt(track,s)
    return {s,p,local,columns,deck,co:Math.cos(p.heading),si:Math.sin(p.heading)}
  }
  function vertex({s,p,local,deck,co,si},d,ground,out={}){
    const gravel=isGravel(track,s)
    bedSample(s,d,half,gravel,out,track)
    if(track.layby){
      const bowl=((d+1.44-.13*Math.sin(1.6*s))/1.37)**2+((s-1.08)/4.2)**2
      out.level+=.024+.239*(1-smooth(.34,1.32,bowl))
      out.height*=.27
    }
    const t=Math.abs(d)-half,edge=mix(t,.68*t,deck)
    const lateral=deck>0&&t>0?Math.sign(d)*(half+edge):d
    const x=out.x=p.x+co*lateral,z=out.z=p.z+si*lateral
    let y=p.y+(p.bank||0)*lateral
    if(t>0){
      const base=roadHeight(Math.sign(d)*half,s,half,gravel,track)
      y=y+base-.028*edge
      const blend=smooth(.5,2.22,edge)*(1-deck)
      // The steep banks of the hillclimbs need it deeper to stay covered.
      if(ground&&blend)y=mix(y,ground(x,z)-(track.hillclimb?.17:.04),blend)
      // Bury the final row beyond the visible circuit shoulder.
      if(track.circuit&&edge>2.2)y-=.1
    }else y+=out.height+jointHeight(track,s)
    const h=local.find(h=>Math.abs(d-h.d)<1.68*h.a)
    if(h){
      cavity(h,d,s,y,gravel,out)
      out.y=ground?Math.max(Math.min(ground(x,z)+.004,y),out.y):out.y
    }else{
      out.y=y
      out.bowl=out.rim=out.pool=0
    }
    if(track.winter)out.y+=h?Math.min(.012,snowDepth(track,s,d)):snowDepth(track,s,d)
    return out
  }
  return {N,across,join,strips,section,row,vertex}
}
