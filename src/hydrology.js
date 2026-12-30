import {isGravel} from './surfaces.js'
import {bedSample,roadWater,roadWetness,ridgeRunoff,springRunoff,smooth} from './surface.js'
import {clamp,mix} from './stages.js'
import {noise} from './noise.js'
import {liaisonLength} from './liaison.js'

// One continuous survey in road metres for the contact patches and the GPU.
// Store 256 m strips side by side, duplicating the last row of each strip.
// One R8 texture, or RG8 where local drying adds a thin film channel.
const samples=4,span=256,steps=span*samples,columns=49
const zero=.35,unit=.002
const maps=new WeakMap()

// Thin sheets running down from the rock face or along a worn wheel track.
// Each entry gives station, centre, longitudinal and transverse radii,
// skew (metres downhill per metre across), and the peak water level.
const runoff={
  transalpina:[
    [74,.72,6.83,1.59,-1.27,.738],[169,-1.14,5.6,1.77,.91,.753],
    [264,-1.63,4.32,1.48,-.77,.742],[371,.14,7.6,2.77,-1.2,.791],
    [453,1.29,5.38,1.76,-.88,.749],[574,-1.36,8.25,1.72,.23,.747],
    [606,.53,5.77,3.04,-1.42,.799],[740,-.39,4.28,1.8,-1.58,.74],
    [827,.81,4.79,1.42,-.49,.738],[971,-1.79,7.9,1.7,-.93,.74],
    [1116,-.41,6.54,2.84,-1.06,.784],[1361,-.72,6.3,1.3,-1.75,.734],
    [1488,.96,4.83,1.95,-.47,.751],[1628,-1.45,5.41,1.63,-1.42,.741],
    [1808,-.52,5.82,2.8,-1.63,.786],[2004,1.72,7.16,1.21,.49,.729],
    [2126,.97,5.45,1.71,-.56,.731],[2305,-.88,5.4,1.53,-.42,.748],
    [2400,.25,6.14,2.65,-1.16,.779],[2513,-1.01,4.7,1.71,.89,.741],
    [2711,-.83,6.89,1.71,-.78,.754],...ridgeRunoff
  ],
  // Seepage from the cuts, and what the tyres carry out of the tunnels.
  vidraru:[
    [118,-1.62,5.4,1.31,.62,.741],[291,1.18,6.2,1.42,-.71,.752],[472,-1.44,6.9,1.72,.54,.793],
    [702,.86,5.1,1.38,-.92,.744],[861,-1.31,6.4,1.49,.77,.757],[1136,-1.12,7.2,1.93,-.58,.798],
    [1371,1.24,5.6,1.41,.83,.749],[1712,-1.38,6.8,1.84,.66,.802],[1851,.42,4.9,1.62,-.81,.905],
    [2071,-.37,5.8,1.77,.72,.921],[2092,1.16,5.2,1.36,-1.04,.836],[2239,-1.52,6.3,1.79,.59,.794],
    [2556,.61,5.3,1.58,-.68,.897],[3069,1.21,6.7,1.79,.63,.797],[3186,1.42,7.1,1.41,-.63,.752],
    [3361,-1.08,5.4,1.33,.71,.742],[3538,1.36,6.6,1.76,-.74,.791],[3742,1.17,5.9,1.47,.64,.756],[3889,-1.29,5.2,1.35,-.86,.738]
  ],
  // Down the inside of the bends and over the road where a street joins it.
  poiana:[
    [71,1.62,6.4,1.62,-.71,.752],[296,-1.74,7.2,1.88,.64,.788],[468,1.38,5.3,1.41,-.82,.741],[702,-1.86,6.8,1.73,.77,.761],
    [912,1.51,5.8,1.76,-.66,.789],[1049,-1.92,7.4,2.04,.88,.803],[1238,1.44,5.1,1.38,-.91,.739],[1476,1.79,6.1,1.71,-.58,.757],
    [1656,1.66,6.6,1.84,.73,.791],[1874,-1.31,5.4,1.42,-.79,.746],[2126,1.62,6.9,1.87,.61,.793],[2412,-1.72,6.3,1.62,-.69,.758],
    [2608,.94,5.2,1.51,.87,.742],[2908,-1.58,5.9,1.61,-.63,.753],[3264,1.88,7.1,1.96,.81,.801],[3478,-1.12,5.6,1.44,-.76,.743],
    [3706,1.27,6.2,1.53,.68,.749],[3978,-1.69,6.7,1.66,-.72,.756],[4326,1.66,6.4,1.79,.84,.791],[4446,-1.18,6.1,1.57,-.65,.752],
    [4676,1.74,6.8,1.89,.78,.797],[4904,-1.42,5.3,1.43,-.86,.744]
  ],
  brasov:[
    [61,-2.16,7.2,1.52,.47,.763],[136,1.41,6.6,2.13,-1.16,.728],
    [199,3.54,8.52,2.1,-.28,.732],[294,-2.73,5.17,2.4,.74,.772],
    [373,3.23,7.84,1.71,.69,.718],[429,-2.1,5.72,2.11,-.83,.784],
    [501,-3.48,7.8,1.78,-1.33,.761],[593,1.97,6.69,2.2,-.53,.729],
    [658,-1.12,8.74,2.46,.57,.795],[735,2.98,7.2,2.32,-1.2,.756],
    [834,-1.99,5.74,1.71,.83,.745],[918,3.17,5.26,1.65,-.69,.784],
    [976,-.48,6.67,1.78,1.15,.732],[1051,-2.59,6.07,2.01,-.54,.764],
    [1109,3.44,6.57,1.92,.98,.732]
  ],
  balea:[
    [59,.96,6.1,1.58,-.83,.746],[111,-1.34,4.2,1.37,.78,.725],
    [149,-.13,5.9,1.68,-1.11,.763],[208,.84,8.2,1.32,-.52,.762],
    [251,-1.04,5.7,1.51,.91,.741],[321,1.16,4.7,1.84,-1.56,.711],
    [443,.23,4.6,2.38,-1.73,.737],[522,-.96,6.7,1.4,.74,.772],
    [676,1.34,6.1,1.86,.64,.738],[762,-.14,4.2,2.81,-1.26,.729],
    [939,-1.23,6.5,1.38,.47,.751],[1068,.56,7.3,1.65,-.79,.746],
    [1281,-1.11,4.6,2.16,-.86,.729],[1449,.58,5.1,1.91,-1.26,.748],
    [1578,-.52,6.8,1.35,.93,.739],[1662,1.14,7.1,1.96,.28,.737],
    [1819,-1.01,4.8,1.74,1.12,.728],[1988,.65,6.6,1.31,-.42,.742],
    [2136,.48,5.7,1.64,.77,.749],[2259,.42,7.6,2.93,-1.23,.752],
    [2273,.69,4.8,3.8,-1.64,.785],[2314,-1.15,5.1,1.55,.59,.757],
    [2432,.87,5.9,1.34,-.78,.732],[2562,1.87,7.19,1.18,-.83,.721],
    [2660,-1.23,7.1,1.91,-.76,.752],[2785,2.1,4.6,1.85,.86,.724],
    [2942,-.81,5.34,2.12,-.74,.741],[3038,.65,6,1.38,-1.12,.728],[3188,-1.36,5.7,1.2,-.63,.713]
  ],
  santa:[
    [49,.94,5.1,1.32,.68,.728],[174,-.85,7.1,1.71,-.61,.723],
    [384,.8,6.5,1.46,-.32,.705],[641,-.65,5.2,1.7,-.64,.749],
    [955,-.53,7.1,1.49,.62,.738],[1011,.35,4.9,1.69,-1.28,.721],
    [1055,-.74,4.1,1.53,.81,.725],[1171,.31,4.5,2.1,1.03,.718],
    [1405,.94,7.4,1.48,-.29,.715],[1611,-.62,5.1,1.55,.51,.737],
    [1926,.58,7.3,1.44,.36,.728],[2154,-.45,5.7,1.75,-.91,.714],
    [2302,.77,7.5,1.47,-.44,.731],[2489,-1.7,6.51,1.23,.82,.747],[2587,.65,6.1,1.22,-.72,.723],
    [2712,-1.15,5.5,1.95,.76,.759],[2874,.65,5.34,1.29,-1.25,.737],
    [3015,-.83,6.2,1.31,.81,.746],[3196,1.13,7.1,1.37,-.76,.731]
  ]
}

// Call only the major flows picked out on reconnaissance. Look up their
// actual extent and level in the same survey used by the tyres and shaders.
// Patches in a wheel rut and shallow sheen elsewhere need no special call.
const calls={
  transalpina:[371,606,1116,1808,2400,2860,3526],
  balea:[149,762,1068,2259,2660,3038],
  santa:[174,955,1055,1611,2154,2712,3196],
  vidraru:[472,1136,1712,2239,3069,3538],
  poiana:[912,1049,1656,2126,3264,4326,4676]
}
// The sheets on that list, in the order of the road.
export const waterCalls=track=>(calls[track.id]??[]).map(s=>runoff[track.id].find(entry=>entry[0]===s)).filter(Boolean)
export const flooded=(track,sheet,wetness,climate)=>(wetness>.55||track.id==='transalpina'&&!!climate?.dynamic)&&
  roadWater(sheet[5],sampleFilm(track,sheet[0],sheet[1],wetness,climate))>.55
export function waterCall(track,note,wetness,climate){
  if(!calls[track.id])return null
  for(const s of calls[track.id]){
    if(s>=note.s+note.len)continue
    const sheet=runoff[track.id].find(entry=>entry[0]===s)
    // The lip can be wet even if the flow peaks just before turn-in.
    if(sheet&&s+sheet[2]>=note.s&&flooded(track,sheet,wetness,climate))return sheet
  }
  return null
}

function bake(track){
  const half=track.width*.5
  const strips=Math.ceil((track.length+2*liaisonLength)/span)
  const channels=track.id==='transalpina'?2:1
  const width=columns*strips,height=steps+1,bytes=new Uint8Array(width*height*channels)
  const sheets=runoff[track.id]||[],bed={}
  for(let strip=0;strip<strips;strip++)for(let row=0;row<=steps;row++){
    const s=span*strip+row/samples-liaisonLength,gravel=isGravel(track,s)
    const sheet=sheets.find(a=>Math.abs(a[0]-s)<a[2]+a[3]*Math.abs(a[4]))
    for(let i=0;i<columns;i++){
      const d=(i/(columns-1)*2-1)*half
      const surface=bedSample(s,d,half,gravel,bed,track)
      const u=track.circuit&&s===track.length?0:s
      const broken=noise(d*3.1+u*.17,u*1.83)-.5
      let level=surface.level+(gravel?.007:.044)+.043*broken
      if(sheet){
        const cross=d-sheet[1]
        const along=s-sheet[0]-cross*sheet[4]
        const radius=(cross/sheet[3])**2+(along/sheet[2])**2
        const runoff=sheet[5]-.25*radius+.15*(surface.level-.51)+.047*broken
        level=Math.max(level,runoff)
      }
      const offset=(strip*columns+i+row*width)*channels
      bytes[offset]=clamp(Math.round((level-zero)/unit),0,255)
      if(channels===2)bytes[offset+1]=Math.round(255*roadWetness(track,s,d,1))
    }
  }
  return {bytes,width,height,half,strips,channels}
}

export function waterSurvey(track){
  // Movie timing limits change at the control. The original survey
  // already covers both liaisons, including the last tyre beyond the line.
  track=track.measuredRoad??track
  if(!maps.has(track))maps.set(track,bake(track))
  return maps.get(track)
}

// Same linear interpolation and half-texel offset as roadSurvey() in GLSL.
export function readSurvey(field,s,d,channel=0){
  const y=clamp(s+liaisonLength,0,field.strips*span)*samples
  const strip=Math.min(Math.floor(y/steps),field.strips-1)
  const row=Math.min(Math.floor(y)-strip*steps,steps-1)
  const x=clamp(.5+.5*d/field.half,0,1)*(columns-1)
  const col=Math.min(Math.floor(x),columns-2)
  const {bytes,width,channels}=field
  const i=(row*width+strip*columns+col)*channels+channel,j=i+width*channels
  const value=mix(mix(bytes[i],bytes[i+channels],x-col),mix(bytes[j],bytes[j+channels],x-col),y-strip*steps-row)
  return channel===1?value/255:zero+unit*value
}

// On the exposed ridge the surface dries in patches. Use the actual G
// channel the driver sees, with the same filtering at a wet/dry boundary.
export function sampleFilm(track,s,d,wet,climate){
  const ridge=track.id==='transalpina'&&track.points
  const exposure=ridge?readSurvey(waterSurvey(track),s,d,1):1
  let value=ridge?wet*exposure:roadWetness(track,s,d,wet)
  if(!climate?.dynamic)return value
  if(track.id==='transalpina')value=mix(value,wet,climate.ridgeSoak)
  const bend=track.circuit?Math.PI*2*Math.round(track.length/163)/track.length:.0385
  const line=Math.abs(d-1.09*Math.sin(s*bend)-.39*Math.sin(3*s*bend))
  const path=1-smooth(.11,.54,Math.abs(line-.72))
  value*=1-climate.drying*(.28+.72*path)
  // The spring is fed from the cut above the road, even between fronts.
  // Retain the surveyed diagonal channel and feather its damp apron.
  if(ridge&&Math.abs(s-springRunoff[0])<15){
    const fall=s-springRunoff[0]-(d-springRunoff[1])*springRunoff[4]
    value=Math.max(value,.83*exposure*(1-smooth(2,5.6,Math.abs(fall))))
  }
  return value
}

export function sampleWater(track,s,d,wet,shoulder,t){
  const level=readSurvey(waterSurvey(track),s,d)
  let cover=roadWater(level,wet)*(1-.89*shoulder)
  if(track.bridge){
    const [a,b]=track.bridge
    cover*=smooth(.052,.09,Math.min(Math.abs(s-a),Math.abs(s-b)))
  }
  // Standing depth in millimetres. Damp pavement has no free-standing water.
  t.water=cover
  t.depth=cover*clamp(1.35+61*(level+.42*(wet-1)-.61),.38,12)
}

export const pondGLSL=/* glsl */ `
  uniform highp sampler2D ponds;
  vec2 roadSurvey(vec2 ground,float halfWidth){
    float y=(ground.y+${liaisonLength}.)*${samples}.;
    float strip=floor(y/${steps}.);
    float x=clamp(.5+.5*ground.x/halfWidth,0.,1.)*${columns-1}.;
    vec2 uv=vec2(strip*${columns}.+x,y-strip*${steps}.)+.5;
    vec2 sampleRG=textureLod(ponds,uv/vec2(textureSize(ponds,0)),0.).rg;
    return vec2(${zero}+${255*unit}*sampleRG.r,sampleRG.g);
  }
`
