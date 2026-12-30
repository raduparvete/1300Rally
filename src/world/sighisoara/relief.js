import {clamp,mix,noise,smooth} from '../core.js'

// The 16 m height grid would show as facets under an even coat of snow.
// A cubic spline through the same samples keeps the hills round.
export function roundSurvey(data,altitude){
  const n=577,h=new Float32Array(n*n),view=new DataView(data)
  for(let i=0;i<n*n;i++)h[i]=view.getUint16(i*2,true)*.125-altitude
  const w=new Float64Array(8)
  const spline=(t,o)=>{
    const s=1-t
    w[o]=s*s*s/6;w[o+1]=(3*t*t*t-6*t*t+4)/6;w[o+2]=(3*s*s*s-6*s*s+4)/6;w[o+3]=t*t*t/6
  }
  return (x,z)=>{
    const u=clamp(x/16+288,1,n-3),v=clamp((z+864)/16+288,1,n-3),i=Math.floor(u),j=Math.floor(v)
    spline(u-i,0);spline(v-j,4)
    let y=0
    for(let b=0;b<4;b++){
      const k=(j+b-1)*n+i-1
      y+=w[4+b]*(w[0]*h[k]+w[1]*h[k+1]+w[2]*h[k+2]+w[3]*h[k+3])
    }
    return y
  }
}

// Where the open country ends and the first houses stand.
export const townFrom=1760
export const inTown=s=>smooth(1700,1810,s)

// How far the ground stays level with the street on each side. It runs to
// just behind the first wall, or over a pavement where the side is open.
export function aprons(track,margin){
  const n=track.length+2*margin+1,half=track.width/2
  const raw=[new Float32Array(n),new Float32Array(n)],level=[new Float32Array(n),new Float32Array(n)]
  for(let i=0;i<n;i++)for(const k of [0,1]){
    const s=i-margin,room=track.room(s,k?1:-1),town=inTown(s)
    raw[k][i]=mix(.9,room>=24?3.4:clamp(room-half+1.1,.9,11),town)
  }
  for(const k of [0,1])for(let i=0;i<n;i++){
    let sum=0,weight=0
    for(let j=-9;j<=9;j++){
      const m=clamp(i+j,0,n-1),q=10-Math.abs(j)
      sum+=raw[k][m]*q;weight+=q
    }
    level[k][i]=sum/weight
  }
  return (s,right)=>level[right?1:0][clamp(Math.round(s+margin),0,n-1)]
}

// Share of houses and yards in the ground cover, from 0 in the open to 1.
export const builtUp=survey=>(x,z)=>{
  const u=clamp(x/10+319.5,0,638.99),v=clamp((z+864)/10+319.5,0,638.99),i=Math.floor(u),j=Math.floor(v)
  const at=(a,b)=>survey.land[2*(a+640*b)+1]
  const use=mix(mix(at(i,j),at(i+1,j),u-i),mix(at(i,j+1),at(i+1,j+1),u-i),v-j)
  return smooth(150,226,use)
}

// Small folds, molehills and furrows under the snow of the open country.
export function openGround(x,z){
  return 1.5*(noise(x*.019,z*.017)-.5)+.5*(noise(x*.071+4,z*.067)-.5)+.13*(noise(x*.31,z*.29)-.5)
}
