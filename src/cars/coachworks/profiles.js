import {running} from '../raid/geometry.js'
import {stance} from '../wild/stance.js'
import {dressMaxi,dressVarf,dressCoasta} from '../wild/arches.js'
import {perch} from '../../drivingViews.js'
import {loganShape} from '../logan/profile.js'
import {clamp,mix,smooth,pi} from '../dacia1300/extSurface.js'
import {shell as coupe,stations as coupeStations} from './coupe.js'

// Stations are measured from the wheelbase midpoint in metres. -Z faces
// forward. Column order: z, half width, belt height, crease, shoulder
// width and bottom flange. Use separate sections for each bodyshell so a
// door shut, reveal and sill always meet the same curved sheet.
const tables={
  m461:{
    ims:true,axle:1.1675,track:1.4,radius:.371,tyre:.178,sill:.052,
    front:[-.497,-.303],back:[1.663,1.289],post:[.215,.215],
    roof:[.655,1.803,1.752,.069],bow:.016,mirrorZ:-.422,
    frontArch:[.515,.435,.486,2.3],rearArch:[.471,.425,.447,2.15],
    door:[.129],handle:1.124,bonnet:[.428,-.561,-1.78,1.092],boot:[.571,1.844,.592],
    stations:[
      [-1.795,.557,1.075,.906,.105,.483],[-1.701,.592,1.154,.941,.122,.47],[-1.168,.834,1.212,.929,.081,.484],
      [-.497,.647,1.115,.85,.031,.476],[.215,.732,1.115,.85,.021,.476],
      [1.168,.797,1.253,.93,.044,.492],[1.843,.792,1.253,.93,.039,.515]
    ]
  },
  // The Sport is the saloon's shell, shortened and with a lower roof. The
  // glass was placed from two photographs of a car of the mid eighties.
  sport:{
    press:.171,lead:.21,axle:1.12,track:1.312,radius:.286,tyre:.165,sill:.132,
    front:[-.655,-.168],back:[1.5,1.034],post:[.392,.386],quarter:[1.112,.884],
    roof:[.612,1.219,1.222,.036],bow:.075,
    frontArch:[.344,.306,.302,2.1],rearArch:[.34,.30,.277,2.3],
    door:[.291],handle:.862,mirrorZ:-.541,
    bonnet:[.628,-.903,-1.868,.752],boot:[.624,1.502,.962],
    stations:coupeStations
  },
  // Short nose, long engine overhang. The front lid is a clamshell: its
  // shut line runs along the wing from the nose to the door, and from there
  // a pressed fold carries it on to the tail lamps. A second fold runs a
  // hand's width lower. Measured from seven photographs of five cars.
  eleven:{
    shut:.773,louvres:[1.688,.092,.0166,.055],
    axle:1.135,track:1.238,radius:.289,tyre:.145,sill:.05,
    front:[-.662,-.418],back:[1.14,.925],post:[.096,.103],quarter:[.739,.684],
    pillar:[.144,.103,.06,.056],edges:[.082,.066,.052,.03],screen:[.955,.955],
    roof:[.548,1.272,1.262,.05,.055],bow:.064,rearBow:.035,
    frontArch:[.312,.298,.301,2.5],rearArch:[.338,.298,.274,2.9],
    door:[-.012,.662],handle:.828,mirrorZ:-.541,
    bonnet:[.572,-.925,-1.764,.76],boot:[.574,1.33,.927,.056],
    folds:[[-1.79,.769],[-.7,.777],[.1,.784],[.8,.787],[1.5,.78],[1.87,.765],[1.935,.75]],
    cuts:{
      front:[[-.681,.262],[-.69,.34],[-.703,.52],[-.706,.7],[-.704,.777],[-.684,.835],[-.653,.886]],
      centre:[[.104,.262],[.1,.45],[.094,.66],[.096,.784],[.103,.9]],
      back:[[.734,.262],[.737,.29],[.756,.385],[.789,.555],[.797,.66],[.797,.784],[.79,.9]]
    },
    stations:[
      [-1.79,.6,.786,.652,.012,.318],[-1.787,.618,.789,.652,.021,.317],[-1.778,.638,.797,.653,.032,.312],
      [-1.757,.664,.813,.654,.046,.305],
      [-1.68,.697,.833,.656,.062,.292],[-1.42,.717,.856,.659,.077,.262],
      [-1.135,.7225,.872,.661,.083,.235],[-.701,.7235,.886,.662,.086,.214],
      [-.24,.7255,.893,.664,.091,.212],[.23,.725,.9,.666,.094,.212],
      [.8,.714,.903,.666,.099,.222],[1.14,.708,.896,.665,.104,.24],
      [1.388,.702,.873,.664,.1,.284],[1.61,.692,.853,.662,.094,.328],
      [1.742,.682,.838,.66,.085,.352],[1.836,.664,.813,.658,.071,.368],
      [1.885,.65,.793,.656,.058,.375],[1.905,.638,.781,.655,.049,.378],[1.92,.623,.77,.655,.037,.38],
      [1.93,.607,.762,.654,.024,.381],[1.935,.585,.758,.654,.008,.382]
    ]
  },
  pickup:{
    press:-1,lead:.27,axle:1.3375,track:1.327,radius:.315,tyre:.175,
    front:[-.855,-.415],back:[.452,.392],post:[.124,.08],
    pillar:[.12,.052,[.077,.016],0],edges:[.088,.032,.077,.016],
    roof:[.611,1.45,1.489,.066],bow:.076,sweep:[.27,.13,.02,.5],
    frontArch:[.376,.345,.34,2.13],rearArch:[.394,.37,.317,2.4],
    door:[-.045],handle:.876,mirrorZ:-.748,
    bonnet:[.612,-1.204,-2.17,.8,.058],boot:[.617,2.41,.72],
    cuts:{
      front:[[-.884,.438],[-.893,.5],[-.902,.66],[-.9025,.781],[-.886,.88],[-.845,.978]],
      centre:[[.097,.438],[.0945,.6],[.0945,.805],[.104,.9],[.124,1.018]]
    },
    stations:[
      [-2.19,.7,.784,.722,.022,.37],[-2.186,.71,.794,.722,.031,.37],[-2.17,.723,.812,.723,.042,.37],
      [-2.12,.742,.841,.725,.057,.369],[-2,.76,.869,.731,.069,.366],[-1.85,.772,.89,.739,.077,.363],
      [-1.55,.783,.924,.754,.086,.36],[-1.3375,.788,.945,.763,.091,.358],[-.9,.797,.974,.781,.103,.356],
      [-.25,.807,1,.797,.104,.355],[.1,.81,1.015,.806,.098,.355],[.42,.811,1.026,.82,.092,.356],
      [.52,.812,1.03,.827,.082,.357],[.64,.813,1.034,.835,.074,.358],
      [1.3,.814,1.058,.872,.07,.38],[2.1,.812,1.087,.909,.052,.53],[2.28,.804,1.091,.916,.034,.548],
      [2.33,.797,1.0905,.918,.028,.55],[2.362,.784,1.0885,.919,.024,.551],[2.386,.764,1.086,.92,.021,.552],
      [2.402,.737,1.0835,.9205,.019,.553],[2.41,.708,1.0815,.921,.018,.553]
    ]
  }
}

// Shape-preserving Hermite fit. Avoid overshoot at the short crowded
// stations by the wrapped ends of the wings.
function spline(rows,i){
  const n=rows.length-1
  const slopes=rows.slice(1).map((b,j)=>(b[i]-rows[j][i])/(b[0]-rows[j][0]))
  const tangent=[slopes[0]]
  for(let j=1;j<n;j++){
    const a=slopes[j-1],b=slopes[j]
    tangent.push(a*b<=0?0:2*a*b/(a+b))
  }
  tangent.push(slopes[n-1])
  return z=>{
    let j=0
    while(j<n-1&&z>rows[j+1][0])j++
    const a=rows[j],b=rows[j+1],h=b[0]-a[0],t=clamp((z-a[0])/h)
    return mix(a[i],b[i],t*t*(3-2*t))+t*(1-t)*h*((1-t)*tangent[j]-t*tangent[j+1])
  }
}

export function profileFor(key,spec=tables[key]){
  const rows=spec.stations
  const eleven=key==='eleven',pickup=key==='pickup',sport=key==='sport'
  const {halfWidth,belt,crease,shoulder,floor}=sport?coupe:{halfWidth:spline(rows,1),belt:spline(rows,2),
    crease:spline(rows,3),shoulder:spline(rows,4),floor:spline(rows,5)}
  const fold=spec.folds?spline(spec.folds,1):null
  const nose=rows[0][0],tail=rows.at(-1)[0],ledge=z=>halfWidth(z)-shoulder(z)
  const {front,back,axle,door,handle}=spec
  spec.press??=.073;spec.lead??=.09
  const [cap,fore,aft,crown,dome=.019]=spec.roof
  const tip=(end,t)=>{
    const [foot,top]=end<0?front:back
    const radius=end>0&&pickup?.009:.016
    return mix(foot,top,t)+end*radius*Math.sin(t*pi)-end*.012*t*t*(1-t)
  }
  const along=z=>clamp((z-front[1])/(back[1]-front[1]))
  const roofEdge=z=>{
    const f=along(z)
    return mix(fore,aft,f)+.025*Math.sin(pi*f)-.008*(1-Math.sin(pi*f))**6
  }
  const sideGlass=(s,z,t,d=0)=>{
    const x=mix(ledge(z),cap,t)+.012*Math.sin(pi*t)+d
    return [s*x,mix(belt(z),roofEdge(z),t),z]
  }
  const arch=(rear)=>rear?spec.rearArch:spec.frontArch
  const archHeight=z=>{
    const [width,start,rise,p]=arch(z>0)
    const near=clamp(Math.abs(Math.abs(z)-axle)/width)
    return start+rise*(1-near**p)**(1/p)
  }
  // The 1100's side is flat between its two folds and leans in above them.
  const twice=(z,y)=>{
    const rise=crease(z),line=fold(z),down=Math.max(0,rise-y)
    const [span,h,r,n]=arch(z>0),a=Math.abs(Math.abs(z)-axle)
    const w=((a/span)**n+(Math.max(0,y-h)/r)**n)**(1/n)
    const flare=.0085*Math.exp(-(((w-1.024)/.07)**2))*(1-smooth((y-rise+.03)/.05))
    const t=clamp((y-line)/(belt(z)-line)),flat=clamp((y-rise)/(line-rise))
    const step=.0035*smooth((y-rise+.001)/.004)+.0115*flat
    const lean=(shoulder(z)-.015)*(.62*t+.38*t*t)
    const dip=.012*down+.05*down**2+.012*smooth((down-.31)/.1)
    const bead=.0018*Math.exp(-(((rise-y)/.007)**2)),groove=.0022*Math.exp(-(((y-line)/.0036)**2))
    // Finger dishes behind both handles. The rear wing swells out behind
    // the door and leaves a scoop there, a hand's width long.
    const dish=door.reduce((d,q)=>d+.007*Math.exp(-(((z-q-.012)/.075)**4+((y-handle+.002)/.02)**2)),0)
    const scoop=z>.79?.013*Math.exp(-(((z-.79)/.088)**4+((y-.836)/.034)**4)):0
    return halfWidth(z)-step-lean-dip+flare+bead-groove-dish-scoop
  }
  const sideWidth=fold?twice:(z,y)=>{
    const rise=crease(z),u=clamp((y-rise)/(belt(z)-rise))
    const [span,h,r,n]=arch(z>0),a=Math.abs(Math.abs(z)-axle)
    const w=((a/span)**n+(Math.max(0,y-h)/r)**n)**(1/n)
    const flare=(spec.raid?.006:pickup?.019:.013)*Math.exp(-(((w-1.024)/.076)**2))
    const down=Math.max(0,rise-y)
    const dip=pickup?.018*down+.012*smooth((down-.33)/.106):sport?coupe.tuck(z,down):
      .025*down+.097*down**2+.023*smooth((down-.31)/.107)+.014*smooth((down-.421)/.053)
    const pressed=sport?coupe.bevel(z,u):shoulder(z)*(pickup?.5*u+.34*u*u+.16*u**11:.47*u+.42*u*u+.11*smooth((u-.823)/.177))
    const ridge=pickup?.0018*Math.exp(-(((rise-y)/.013)**2)):.0048*Math.exp(-(((rise-y)/.011)**2))
    const roll=pickup?.007*smooth((z-.4)/.1)*smooth((u-.823)/.051)*(1-smooth((u-.922)/.064)):0
    const hollow=sport?.013*Math.exp(-(((z-door[0])/.082)**4+((y-handle+.006)/.029)**2)):0
    return halfWidth(z)-pressed-dip+flare*(1-u)+ridge-roll-hollow
  }
  const top=sport?coupe.top:(z,x)=>{
    if(spec.ims&&z<-.53){
      const r=clamp(Math.abs(x)/(.268+.292*(z+1.795)))
      return 1.235+.032*(z+1.795)-.107*Math.exp(-(z+1.795)/.08)-.062*r*r-.079*r**8
    }
    const r=clamp(Math.abs(x)/ledge(z)),centre=1-r*r
    const front=z<0
    const edge=front?spec.bonnet[0]:spec.boot[0]
    const seam=clamp((Math.abs(z)-(front?-spec.bonnet[1]:spec.boot[1])+.036)/.036)
    const span=front?z-nose:tail-z
    const arch=(.014*centre+.019*(1-r**18))*(1-.18*Math.exp(-span/.042))
    const gutter=.005*Math.exp(-(((Math.abs(x)-edge)/.009)**2))*seam*(front&&eleven?0:1)
    const rim=.0025*Math.exp(-(((Math.abs(x)-edge-.034)/.022)**2))*(front&&eleven?0:1)
    // The valley of the V fades out half way up the bonnet. The middle lies
    // a little lower between two fine creases. Behind a shallow step the
    // lower field widens to the shoulders and holds the row of slots.
    const a=Math.abs(x)
    const low=front&&eleven?Math.max(smooth((.394-a)/.009)*smooth((span-.05)/.08)*.6,
      smooth((z+1.375-.4*clamp(a-.4))/.03)*smooth((.628-a)/.016)):0
    const swage=front&&eleven?-.068*(1-smooth(span/.62))**1.5*(1-clamp(a/.5)**1.3)-.0098*low:
      front?.009*smooth((spec.press-Math.abs(x))/.019)*smooth((span-spec.lead)/.06):0
    return belt(z)+arch+swage*(eleven?1:seam)+rim*seam-gutter
  }
  const bow=(end,t)=>end*(end>0&&pickup?.012:(end>0&&spec.rearBow||spec.bow)*(1-.61*t)+.009*Math.sin(pi*t))
  const roof=(z,u)=>{
    const t=along(z),b=1-u*u
    const dz=mix(bow(-1,1),bow(1,1),t)*b
    return [cap*u,roofEdge(z)+(crown+dome*Math.sin(pi*t))*Math.max(0,b)**.59,z+dz]
  }
  const windscreen=(end,u,t,d=0)=>{
    if(spec.ims&&end<0)return [u*.594,1.399+.366*t+.39*d,-.457+.151*t-.923*d]
    const z=tip(end,t),p=sideGlass(1,z,t),b=1-u*u
    const foot=tip(end,0)+bow(end,0)*b
    const base=top(foot,u*ledge(foot))
    const high=roof(tip(end,1),u)[1]
    return [u*p[0],mix(base,high,t)+.012*Math.sin(pi*t)*b+(pickup&&end>0?.05:.62)*d,z+bow(end,t)*b+end*d*.79]
  }
  // Front edge of the lid behind the cabin. The 1100 has a painted panel
  // between the rear window and its engine cover.
  const lidEdge=key=>spec.boot[3]?spec.boot[1]+spec.boot[3]*key*key:windscreen(1,key,0)[2]-.003
  // The front lid ends just behind its row of slots and sweeps back to meet
  // the doors at the shoulders.
  // The Papuc's lid ends in a shallow bow ahead of its air inlet.
  const hoodEdge=x=>spec.bonnet[1]+(eleven?.265*clamp(Math.abs(x)/.638)**7:
    pickup?spec.bonnet[4]*(Math.min(1.2,Math.abs(x)/spec.bonnet[0])**2-1):0)
  // Slots of the engine cover. The row bows back toward its ends.
  const slotRow=(x,v)=>spec.louvres[0]+v*spec.louvres[1]+spec.louvres[3]*(x/.46)**2
  return {...spec,key,driver:perch(key).driver,eleven,sport,pickup,nose,tail,ledge,belt,halfWidth,floor,crease,roofEdge,arch,archHeight,
    sideWidth,sideGlass,tip,top,roof,windscreen,fold,lidEdge,hoodEdge,slotRow}
}

export const profiles=Object.fromEntries(Object.keys(tables).map(key=>[key,profileFor(key)]))
// The Logan's panels are cuts of a measured skin of its own.
profiles.logan=loganShape

// Cut the opening into the Papuc pressing itself. The cab, bed, bumper
// mounts, glass, door hinges and floor stations still belong to the 1304.
export const competitionTruck=profileFor('pickup',{
  ...tables.pickup,...running,raid:true,
  frontArch:[.409,.362,.443,2.14],rearArch:[.427,.384,.428,2.55]
})
// The tuned cars keep their donor's doors, glass and lamps. Only the wheel
// openings and what stands around them differ.
const wild={
  maxi:profileFor('sport',{...tables.sport,...stance.maxi,wild:'maxi',dress:dressMaxi}),
  varf:profileFor('pickup',{...tables.pickup,...stance.varf,wild:'varf',dress:dressVarf}),
  coasta:profileFor('eleven',{...tables.eleven,...stance.coasta,wild:'coasta',dress:dressCoasta})
}
export const shellFor=entry=>entry?.wild?wild[entry.wild]:entry?.raid?competitionTruck:profiles[entry?.family]
