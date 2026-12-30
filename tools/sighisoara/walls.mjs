// Bake the scans that the town's walls and roofs share, all as 1024 px
// colour plus relief (normal x, normal y, height). The rounded beaver-tail
// tiles and the bricks are laid here, one by one, from patches of the
// scanned clay tiles. Every source is already in masters/surfaces/ground (CC0).
//   node tools/sighisoara/walls.mjs <empty work folder>
import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {noise,random} from '../../src/noise.js'
const N=1024,out=process.argv[2],ground=fileURLToPath(new URL('../../masters/surfaces/ground/',import.meta.url))
if(!out)throw Error('Give a work folder')
const read=name=>new Uint8Array(execFileSync('magick',[ground+name+'.webp','-resize',N+'x'+N+'!','-depth','8','rgb:-'],{maxBuffer:1<<26}))
function write(name,rgb,quality){
  writeFileSync(`${out}/${name}.rgb`,rgb)
  execFileSync('magick',['-size',N+'x'+N,'-depth','8',`rgb:${out}/${name}.rgb`,`${out}/${name}.png`])
  execFileSync('cwebp',['-quiet','-m','6','-q',String(quality),`${out}/${name}.png`,'-o',ground+name+'.webp'])
}
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),wrap=i=>(i%N+N)%N
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
// Noise that repeats over the tile, n cells across. n is a power of two.
const field=(x,y,n)=>noise(x/N*n,y/N*n,n-1)
const luminance=a=>Float32Array.from({length:N*N},(_,i)=>(.3*a[3*i]+.59*a[3*i+1]+.11*a[3*i+2])/255)
function blur(a,r){
  if(!r)return a
  const pass=(src,step,other)=>{
    const dst=new Float32Array(N*N)
    for(let j=0;j<N;j++){
      let sum=0
      for(let i=-r;i<=r;i++)sum+=src[wrap(i)*step+j*other]
      for(let i=0;i<N;i++){
        dst[i*step+j*other]=sum/(2*r+1)
        sum+=src[wrap(i+r+1)*step+j*other]-src[wrap(i-r)*step+j*other]
      }
    }
    return dst
  }
  return pass(pass(a,1,N),N,1)
}
// Surface normals from a height field, y up the wall.
function relief(name,h,strength,quality=88){
  const rgb=new Uint8Array(3*N*N)
  let low=Infinity,high=-Infinity
  const sorted=Float32Array.from(h).sort()
  low=sorted[Math.floor(.01*N*N)];high=sorted[Math.floor(.99*N*N)]
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const i=x+y*N
    const dx=(h[wrap(x-1)+y*N]-h[wrap(x+1)+y*N])*strength
    const dy=(h[x+wrap(y+1)*N]-h[x+wrap(y-1)*N])*strength
    const n=1/Math.hypot(dx,dy,1)
    rgb[3*i]=Math.round(255*(.5+.5*dx*n));rgb[3*i+1]=Math.round(255*(.5+.5*dy*n))
    rgb[3*i+2]=Math.round(255*clamp((h[i]-low)/(high-low||1)))
  }
  write(name,rgb,quality)
}
// The scans that came without a normal map take theirs from their shading.
function fromShade(name,fine,wide,strength,dark=1){
  const l=luminance(read(name+'_diff')),a=blur(l,fine),b=blur(l,wide)
  relief(name+'_relief',a.map((v,i)=>dark*(v-b[i])),strength)
}
// Those with one keep it and only gain a height.
function fromNormal(name,wide){
  const n=read(name+'_nor_gl'),l=luminance(read(name+'_diff')),a=blur(l,2),b=blur(l,wide),rgb=new Uint8Array(n)
  const d=a.map((v,i)=>v-b[i]),sorted=Float32Array.from(d).sort(),low=sorted[Math.floor(.01*N*N)],high=sorted[Math.floor(.99*N*N)]
  for(let i=0;i<N*N;i++)rgb[3*i+2]=Math.round(255*clamp((d[i]-low)/(high-low)))
  write(name+'_relief',rgb,88)
}
fromShade('white_plaster_rough_01',1,24,7)
// The stones are darker than the mortar that they stand proud of.
fromShade('old_stone_wall',2,60,7,-1)
for(const name of ['clay_roof_tiles_03','weathered_brown_planks','wooden_gate'])fromNormal(name,80)

const clay=read('clay_roof_tiles_03_diff'),old=read('roof_tiles_14_diff'),plaster=read('white_plaster_rough_01_diff')
const take=(a,x,y,c)=>a[3*(wrap(Math.round(x))+N*wrap(Math.round(y)))+c]/255
// The colour of the scanned clay without its pressed pattern, and the pores
// of rough plaster to give it a surface again.
const smear=[0,1,2].map(c=>blur(Float32Array.from({length:N*N},(_,i)=>clay[3*i+c]/255),13))
const pores=luminance(plaster),flat=blur(pores,22),pore=(x,y)=>{
  const i=wrap(Math.round(x))+N*wrap(Math.round(y))
  return 1+1.7*(pores[i]-flat[i])
}
const rng=random(1894)

// Beaver-tail tiles: 14 across and 16 rows, each row half a tile along.
{
  const across=14,rows=16,w=N/across,h=N/rows
  const tiles=Array.from({length:across*rows},()=>({
    x:Math.floor(rng()*12)*(N/12)+20,y:Math.floor(rng()*8)*(N/8)+26,
    shade:.62+.5*rng(),soot:rng()**1.6,red:rng(),tilt:(rng()-.5)*.16,lift:rng()*.13,drop:(rng()-.5)*5
  }))
  const rgb=new Uint8Array(3*N*N),height=new Float32Array(N*N)
  const at=(r,x)=>{
    const shift=(r&1)*.5,u=x/w-shift,i=Math.floor(u),t=tiles[wrap(i+across)%across+across*((r%rows+rows)%rows)]
    const c=u-i-.5
    return {t,c,end:(r+1)*h+t.drop-24*(1-Math.sqrt(Math.max(0,1-(1.93*c)**2)))}
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    let r=Math.floor(y/h)-1,a=at(r,x),before=null
    while(y>=a.end){before=a.end;r++;a=at(r,x)}
    before??=at(r-1,x).end
    const {t,c}=a,down=y-before,left=a.end-y,i=x+y*N
    const gap=1-smooth(.455,.49,Math.abs(c)),lip=smooth(0,3.4,left),shade=smooth(-1,9,down)
    const lichen=smooth(.62,.8,field(x,y,16)*.6+field(x,y,64)*.4),soot=clamp(t.soot*.9+.5*(field(x,y,8)-.5)+.25*(field(x,y,128)-.5))
    for(let k=0;k<3;k++){
      const fresh=smear[k][wrap(Math.round(t.x+c*58))+N*wrap(Math.round(t.y+((y-r*h)%70)))]*pore(x*1.3+t.x,y*1.3+t.y),worn=take(old,x*1.7+t.x,y*1.7+t.y,k)
      let v=fresh*(1-.42*soot)+worn*.42*soot
      v*=t.shade*[1.02,.98,.95][k]*(1-.58*soot*[.85,1,1.05][k])
      v=v*(1-.5*lichen*(1-t.red))+[.42,.41,.34][k]*.5*lichen*(1-t.red)
      v*=(.3+.7*gap)*(.42+.58*shade)*(.7+.3*lip)
      rgb[3*i+k]=Math.round(255*clamp(v))
    }
    height[i]=(.35+.5*clamp((down+18)/(h+30))+t.lift+t.tilt*c*2)*(.35+.65*gap)*(.55+.45*lip)+.05*(field(x,y,128)-.5)
  }
  write('beaver_tail_tiles_diff',rgb,86)
  relief('beaver_tail_tiles_relief',blur(height,1),3.6)
}

// Two metres of soft handmade brick, stretchers and headers in turn.
{
  const courses=26,h=N/courses,rgb=new Uint8Array(3*N*N),height=new Float32Array(N*N)
  const bricks=Array.from({length:courses*14},()=>({x:rng()*N,y:rng()*N,shade:.55+.5*rng(),dark:rng()**2.2,lift:rng()*.22}))
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const wave=2.6*(field(x,y,16)-.5)+2.2*(field(x,y,64)-.5),r=Math.floor(clamp(y+wave,0,N-1)/h),n=r&1?14:7,w=N/n
    const u=wrap(x+wave*1.4+(r%4)*w*.25)/w,i=Math.floor(u)%n,b=bricks[r*14+i],k=x+y*N
    const ex=Math.min(u-Math.floor(u),1-(u-Math.floor(u)))*w,ey=Math.min((y+wave)-r*h,(r+1)*h-(y+wave))
    const face=smooth(1.6,5.2,Math.min(ex,ey)+3*(field(x,y,128)-.5))
    for(let c=0;c<3;c++){
      const body=[.55,.30,.205][c]*pore(b.x+x*1.5,b.y+y*1.5)**2*b.shade*(1-.5*b.dark)*(1+.22*(field(x,y,32)-.5))
      const joint=take(plaster,x*1.3,y*1.3,c)*[.62,.585,.53][c]
      rgb[3*k+c]=Math.round(255*clamp(joint+(body-joint)*face))
    }
    height[k]=face*(.6+b.lift)+.16*field(x,y,64)
  }
  write('handmade_brick_diff',rgb,86)
  relief('handmade_brick_relief',blur(height,1),3)
}
