import {tr,counted,decimal} from './language.js'
import {surfaceName} from './surfaces.js'
import {clamp,stages} from './stages.js'
import {assetURL} from './assetBytes.js'
import {localWeather} from './climate.js'
import {waterCall} from './hydrology.js'
import {icon} from './icons.js'

// The photographs come from the playable car and roads. Keep literal references
// so the portable builder can also pack them into the offline HTML.
const albums={
  'hipster':{
    balea:{'fjord':'/itinerary/balea-fjord.webp'},
    santa:{'fjord':'/itinerary/santa-fjord.webp'},
    apuseni:{'fjord':'/itinerary/apuseni-fjord.webp'},
    bicaz:{'fjord':'/itinerary/bicaz-fjord.webp'},
    dobrogea:{'fjord':'/itinerary/dobrogea-fjord.webp'},
    transalpina:{'fjord':'/itinerary/transalpina-fjord.webp'},
    sighisoara:{'fjord':'/itinerary/sighisoara-fjord.webp'},
    vidraru:{'fjord':'/itinerary/vidraru-fjord.webp'},
    costila:{'fjord':'/itinerary/costila-fjord.webp'},
    poiana:{'fjord':'/itinerary/poiana-fjord.webp'}
  },
  'aro-m461':{
    balea:{'muscel':'/itinerary/balea-muscel.webp','campulung':'/itinerary/balea-campulung.webp'},
    santa:{'muscel':'/itinerary/santa-muscel.webp','campulung':'/itinerary/santa-campulung.webp'},
    apuseni:{'muscel':'/itinerary/apuseni-muscel.webp','campulung':'/itinerary/apuseni-campulung.webp'},
    bicaz:{'muscel':'/itinerary/bicaz-muscel.webp','campulung':'/itinerary/bicaz-campulung.webp'},
    dobrogea:{'muscel':'/itinerary/dobrogea-muscel.webp','campulung':'/itinerary/dobrogea-campulung.webp'},
    transalpina:{'muscel':'/itinerary/transalpina-muscel.webp','campulung':'/itinerary/transalpina-campulung.webp'},
    sighisoara:{'muscel':'/itinerary/sighisoara-muscel.webp','campulung':'/itinerary/sighisoara-campulung.webp'},
    vidraru:{'muscel':'/itinerary/vidraru-muscel.webp','campulung':'/itinerary/vidraru-campulung.webp'},
    costila:{'muscel':'/itinerary/costila-muscel.webp','campulung':'/itinerary/costila-campulung.webp'},
    poiana:{'muscel':'/itinerary/poiana-muscel.webp','campulung':'/itinerary/poiana-campulung.webp'}
  },
  'battle-aro-m461':{
    balea:{'battle-aro-m461':'/itinerary/balea-battle-aro-m461.webp'},
    santa:{'battle-aro-m461':'/itinerary/santa-battle-aro-m461.webp'},
    apuseni:{'battle-aro-m461':'/itinerary/apuseni-battle-aro-m461.webp'},
    bicaz:{'battle-aro-m461':'/itinerary/bicaz-battle-aro-m461.webp'},
    dobrogea:{'battle-aro-m461':'/itinerary/dobrogea-battle-aro-m461.webp'},
    transalpina:{'battle-aro-m461':'/itinerary/transalpina-battle-aro-m461.webp'},
    sighisoara:{'battle-aro-m461':'/itinerary/sighisoara-battle-aro-m461.webp'},
    vidraru:{'battle-aro-m461':'/itinerary/vidraru-battle-aro-m461.webp'},
    costila:{'battle-aro-m461':'/itinerary/costila-battle-aro-m461.webp'},
    poiana:{'battle-aro-m461':'/itinerary/poiana-battle-aro-m461.webp'}
  },
  '1410-sport':{
    balea:{galben:'/itinerary/balea-galben.webp',brasov:'/itinerary/balea-brasov.webp',sprint:'/itinerary/balea-sprint.webp'},
    santa:{galben:'/itinerary/santa-galben.webp',brasov:'/itinerary/santa-brasov.webp',sprint:'/itinerary/santa-sprint.webp'},
    apuseni:{galben:'/itinerary/apuseni-galben.webp',brasov:'/itinerary/apuseni-brasov.webp',sprint:'/itinerary/apuseni-sprint.webp'},
    bicaz:{galben:'/itinerary/bicaz-galben.webp',brasov:'/itinerary/bicaz-brasov.webp',sprint:'/itinerary/bicaz-sprint.webp'},
    dobrogea:{galben:'/itinerary/dobrogea-galben.webp',brasov:'/itinerary/dobrogea-brasov.webp',sprint:'/itinerary/dobrogea-sprint.webp'},
    transalpina:{galben:'/itinerary/transalpina-galben.webp',brasov:'/itinerary/transalpina-brasov.webp',sprint:'/itinerary/transalpina-sprint.webp'},
    sighisoara:{galben:'/itinerary/sighisoara-galben.webp',brasov:'/itinerary/sighisoara-brasov.webp',sprint:'/itinerary/sighisoara-sprint.webp'},
    vidraru:{galben:'/itinerary/vidraru-galben.webp',brasov:'/itinerary/vidraru-brasov.webp',sprint:'/itinerary/vidraru-sprint.webp'},
    costila:{galben:'/itinerary/costila-galben.webp',brasov:'/itinerary/costila-brasov.webp',sprint:'/itinerary/costila-sprint.webp'},
    poiana:{galben:'/itinerary/poiana-galben.webp',brasov:'/itinerary/poiana-brasov.webp',sprint:'/itinerary/poiana-sprint.webp'}
  },
  '1100-s':{
    balea:{canar:'/itinerary/balea-canar.webp',argedava:'/itinerary/balea-argedava.webp',vultur:'/itinerary/balea-vultur.webp'},
    santa:{canar:'/itinerary/santa-canar.webp',argedava:'/itinerary/santa-argedava.webp',vultur:'/itinerary/santa-vultur.webp'},
    apuseni:{canar:'/itinerary/apuseni-canar.webp',argedava:'/itinerary/apuseni-argedava.webp',vultur:'/itinerary/apuseni-vultur.webp'},
    bicaz:{canar:'/itinerary/bicaz-canar.webp',argedava:'/itinerary/bicaz-argedava.webp',vultur:'/itinerary/bicaz-vultur.webp'},
    dobrogea:{canar:'/itinerary/dobrogea-canar.webp',argedava:'/itinerary/dobrogea-argedava.webp',vultur:'/itinerary/dobrogea-vultur.webp'},
    transalpina:{canar:'/itinerary/transalpina-canar.webp',argedava:'/itinerary/transalpina-argedava.webp',vultur:'/itinerary/transalpina-vultur.webp'},
    sighisoara:{canar:'/itinerary/sighisoara-canar.webp',argedava:'/itinerary/sighisoara-argedava.webp',vultur:'/itinerary/sighisoara-vultur.webp'},
    vidraru:{canar:'/itinerary/vidraru-canar.webp',argedava:'/itinerary/vidraru-argedava.webp',vultur:'/itinerary/vidraru-vultur.webp'},
    costila:{canar:'/itinerary/costila-canar.webp',argedava:'/itinerary/costila-argedava.webp',vultur:'/itinerary/costila-vultur.webp'},
    poiana:{canar:'/itinerary/poiana-canar.webp',argedava:'/itinerary/poiana-argedava.webp',vultur:'/itinerary/poiana-vultur.webp'}
  },
  '1304-4x4':{
    balea:{molid:'/itinerary/balea-molid.webp',asistenta:'/itinerary/balea-asistenta.webp',bucegi:'/itinerary/balea-bucegi.webp'},
    santa:{molid:'/itinerary/santa-molid.webp',asistenta:'/itinerary/santa-asistenta.webp',bucegi:'/itinerary/santa-bucegi.webp'},
    apuseni:{molid:'/itinerary/apuseni-molid.webp',asistenta:'/itinerary/apuseni-asistenta.webp',bucegi:'/itinerary/apuseni-bucegi.webp'},
    bicaz:{molid:'/itinerary/bicaz-molid.webp',asistenta:'/itinerary/bicaz-asistenta.webp',bucegi:'/itinerary/bicaz-bucegi.webp'},
    dobrogea:{molid:'/itinerary/dobrogea-molid.webp',asistenta:'/itinerary/dobrogea-asistenta.webp',bucegi:'/itinerary/dobrogea-bucegi.webp'},
    transalpina:{molid:'/itinerary/transalpina-molid.webp',asistenta:'/itinerary/transalpina-asistenta.webp',bucegi:'/itinerary/transalpina-bucegi.webp'},
    sighisoara:{molid:'/itinerary/sighisoara-molid.webp',asistenta:'/itinerary/sighisoara-asistenta.webp',bucegi:'/itinerary/sighisoara-bucegi.webp'},
    vidraru:{molid:'/itinerary/vidraru-molid.webp',asistenta:'/itinerary/vidraru-asistenta.webp',bucegi:'/itinerary/vidraru-bucegi.webp'},
    costila:{molid:'/itinerary/costila-molid.webp',asistenta:'/itinerary/costila-asistenta.webp',bucegi:'/itinerary/costila-bucegi.webp'},
    poiana:{molid:'/itinerary/poiana-molid.webp',asistenta:'/itinerary/poiana-asistenta.webp',bucegi:'/itinerary/poiana-bucegi.webp'}
  },
  '1304-r':{
    balea:{jar:'/itinerary/balea-jar.webp',viscol:'/itinerary/balea-viscol.webp',corb:'/itinerary/balea-corb.webp'},
    santa:{jar:'/itinerary/santa-jar.webp',viscol:'/itinerary/santa-viscol.webp',corb:'/itinerary/santa-corb.webp'},
    apuseni:{jar:'/itinerary/apuseni-jar.webp',viscol:'/itinerary/apuseni-viscol.webp',corb:'/itinerary/apuseni-corb.webp'},
    bicaz:{jar:'/itinerary/bicaz-jar.webp',viscol:'/itinerary/bicaz-viscol.webp',corb:'/itinerary/bicaz-corb.webp'},
    dobrogea:{jar:'/itinerary/dobrogea-jar.webp',viscol:'/itinerary/dobrogea-viscol.webp',corb:'/itinerary/dobrogea-corb.webp'},
    transalpina:{jar:'/itinerary/transalpina-jar.webp',viscol:'/itinerary/transalpina-viscol.webp',corb:'/itinerary/transalpina-corb.webp'},
    sighisoara:{jar:'/itinerary/sighisoara-jar.webp',viscol:'/itinerary/sighisoara-viscol.webp',corb:'/itinerary/sighisoara-corb.webp'},
    vidraru:{jar:'/itinerary/vidraru-jar.webp',viscol:'/itinerary/vidraru-viscol.webp',corb:'/itinerary/vidraru-corb.webp'},
    costila:{jar:'/itinerary/costila-jar.webp',viscol:'/itinerary/costila-viscol.webp',corb:'/itinerary/costila-corb.webp'},
    poiana:{jar:'/itinerary/poiana-jar.webp',viscol:'/itinerary/poiana-viscol.webp',corb:'/itinerary/poiana-corb.webp'}
  },
  '1300-break':{
    balea:{
      pitesti:'/itinerary/balea-pitesti.webp',
      salvamont:'/itinerary/balea-salvamont.webp',
      carpati:'/itinerary/balea-carpati.webp',
      fulger:'/itinerary/balea-fulger.webp',
      delta:'/itinerary/balea-delta.webp',
      posta:'/itinerary/balea-posta.webp',
      mandarin:'/itinerary/balea-mandarin.webp',
      visiniu:'/itinerary/balea-visiniu.webp',
      'delta-beer':'/itinerary/balea-delta-beer.webp'
    },
    santa:{
      pitesti:'/itinerary/santa-pitesti.webp',
      salvamont:'/itinerary/santa-salvamont.webp',
      carpati:'/itinerary/santa-carpati.webp',
      fulger:'/itinerary/santa-fulger.webp',
      delta:'/itinerary/santa-delta.webp',
      posta:'/itinerary/santa-posta.webp',
      mandarin:'/itinerary/santa-mandarin.webp',
      visiniu:'/itinerary/santa-visiniu.webp',
      'delta-beer':'/itinerary/santa-delta-beer.webp'
    },
    apuseni:{
      pitesti:'/itinerary/apuseni-pitesti.webp',
      salvamont:'/itinerary/apuseni-salvamont.webp',
      carpati:'/itinerary/apuseni-carpati.webp',
      fulger:'/itinerary/apuseni-fulger.webp',
      delta:'/itinerary/apuseni-delta.webp',
      posta:'/itinerary/apuseni-posta.webp',
      mandarin:'/itinerary/apuseni-mandarin.webp',
      visiniu:'/itinerary/apuseni-visiniu.webp',
      'delta-beer':'/itinerary/apuseni-delta-beer.webp'
    },
    bicaz:{
      pitesti:'/itinerary/bicaz-pitesti.webp',
      salvamont:'/itinerary/bicaz-salvamont.webp',
      carpati:'/itinerary/bicaz-carpati.webp',
      fulger:'/itinerary/bicaz-fulger.webp',
      delta:'/itinerary/bicaz-delta.webp',
      posta:'/itinerary/bicaz-posta.webp',
      mandarin:'/itinerary/bicaz-mandarin.webp',
      visiniu:'/itinerary/bicaz-visiniu.webp',
      'delta-beer':'/itinerary/bicaz-delta-beer.webp'
    },
    dobrogea:{
      pitesti:'/itinerary/dobrogea-pitesti.webp',
      salvamont:'/itinerary/dobrogea-salvamont.webp',
      carpati:'/itinerary/dobrogea-carpati.webp',
      fulger:'/itinerary/dobrogea-fulger.webp',
      delta:'/itinerary/dobrogea-delta.webp',
      posta:'/itinerary/dobrogea-posta.webp',
      mandarin:'/itinerary/dobrogea-mandarin.webp',
      visiniu:'/itinerary/dobrogea-visiniu.webp',
      'delta-beer':'/itinerary/dobrogea-delta-beer.webp'
    },
    transalpina:{
      pitesti:'/itinerary/transalpina-pitesti.webp',
      salvamont:'/itinerary/transalpina-salvamont.webp',
      carpati:'/itinerary/transalpina-carpati.webp',
      fulger:'/itinerary/transalpina-fulger.webp',
      delta:'/itinerary/transalpina-delta.webp',
      posta:'/itinerary/transalpina-posta.webp',
      mandarin:'/itinerary/transalpina-mandarin.webp',
      visiniu:'/itinerary/transalpina-visiniu.webp',
      'delta-beer':'/itinerary/transalpina-delta-beer.webp'
    },
    sighisoara:{
      pitesti:'/itinerary/sighisoara-pitesti.webp',
      salvamont:'/itinerary/sighisoara-salvamont.webp',
      carpati:'/itinerary/sighisoara-carpati.webp',
      fulger:'/itinerary/sighisoara-fulger.webp',
      delta:'/itinerary/sighisoara-delta.webp',
      posta:'/itinerary/sighisoara-posta.webp',
      mandarin:'/itinerary/sighisoara-mandarin.webp',
      visiniu:'/itinerary/sighisoara-visiniu.webp',
      'delta-beer':'/itinerary/sighisoara-delta-beer.webp'
    },
    vidraru:{
      pitesti:'/itinerary/vidraru-pitesti.webp',
      salvamont:'/itinerary/vidraru-salvamont.webp',
      carpati:'/itinerary/vidraru-carpati.webp',
      fulger:'/itinerary/vidraru-fulger.webp',
      delta:'/itinerary/vidraru-delta.webp',
      posta:'/itinerary/vidraru-posta.webp',
      mandarin:'/itinerary/vidraru-mandarin.webp',
      visiniu:'/itinerary/vidraru-visiniu.webp',
      'delta-beer':'/itinerary/vidraru-delta-beer.webp'
    },
    costila:{
      pitesti:'/itinerary/costila-pitesti.webp',
      salvamont:'/itinerary/costila-salvamont.webp',
      carpati:'/itinerary/costila-carpati.webp',
      fulger:'/itinerary/costila-fulger.webp',
      delta:'/itinerary/costila-delta.webp',
      posta:'/itinerary/costila-posta.webp',
      mandarin:'/itinerary/costila-mandarin.webp',
      visiniu:'/itinerary/costila-visiniu.webp',
      'delta-beer':'/itinerary/costila-delta-beer.webp'
    },
    poiana:{
      pitesti:'/itinerary/poiana-pitesti.webp',
      salvamont:'/itinerary/poiana-salvamont.webp',
      carpati:'/itinerary/poiana-carpati.webp',
      fulger:'/itinerary/poiana-fulger.webp',
      delta:'/itinerary/poiana-delta.webp',
      posta:'/itinerary/poiana-posta.webp',
      mandarin:'/itinerary/poiana-mandarin.webp',
      visiniu:'/itinerary/poiana-visiniu.webp',
      'delta-beer':'/itinerary/poiana-delta-beer.webp'
    }
  },
  '1300-r100':{
    balea:{cobalt:'/itinerary/balea-cobalt.webp'},
    santa:{cobalt:'/itinerary/santa-cobalt.webp'},
    apuseni:{cobalt:'/itinerary/apuseni-cobalt.webp'},
    bicaz:{cobalt:'/itinerary/bicaz-cobalt.webp'},
    dobrogea:{cobalt:'/itinerary/dobrogea-cobalt.webp'},
    transalpina:{cobalt:'/itinerary/transalpina-cobalt.webp'},
    sighisoara:{cobalt:'/itinerary/sighisoara-cobalt.webp'},
    vidraru:{cobalt:'/itinerary/vidraru-cobalt.webp'},
    costila:{cobalt:'/itinerary/costila-cobalt.webp'},
    poiana:{cobalt:'/itinerary/poiana-cobalt.webp'}
  },
  '1300-807':{
    balea:{bleu:'/itinerary/balea-bleu.webp'},
    santa:{bleu:'/itinerary/santa-bleu.webp'},
    apuseni:{bleu:'/itinerary/apuseni-bleu.webp'},
    bicaz:{bleu:'/itinerary/bicaz-bleu.webp'},
    dobrogea:{bleu:'/itinerary/dobrogea-bleu.webp'},
    transalpina:{bleu:'/itinerary/transalpina-bleu.webp'},
    sighisoara:{bleu:'/itinerary/sighisoara-bleu.webp'},
    vidraru:{bleu:'/itinerary/vidraru-bleu.webp'},
    costila:{bleu:'/itinerary/costila-bleu.webp'},
    poiana:{bleu:'/itinerary/poiana-bleu.webp'}
  },
  '1300-17':{
    balea:{ivory:'/itinerary/balea-ivory.webp',tour:'/itinerary/balea-tour.webp',ruby:'/itinerary/balea-ruby.webp','militia-arhiva':'/itinerary/balea-militia-arhiva.webp','militia-circulatie':'/itinerary/balea-militia-circulatie.webp'},
    santa:{ivory:'/itinerary/santa-ivory.webp',tour:'/itinerary/santa-tour.webp',ruby:'/itinerary/santa-ruby.webp','militia-arhiva':'/itinerary/santa-militia-arhiva.webp','militia-circulatie':'/itinerary/santa-militia-circulatie.webp'},
    apuseni:{ivory:'/itinerary/apuseni-ivory.webp',tour:'/itinerary/apuseni-tour.webp',ruby:'/itinerary/apuseni-ruby.webp','militia-arhiva':'/itinerary/apuseni-militia-arhiva.webp','militia-circulatie':'/itinerary/apuseni-militia-circulatie.webp'},
    bicaz:{ivory:'/itinerary/bicaz-ivory.webp',tour:'/itinerary/bicaz-tour.webp',ruby:'/itinerary/bicaz-ruby.webp','militia-arhiva':'/itinerary/bicaz-militia-arhiva.webp','militia-circulatie':'/itinerary/bicaz-militia-circulatie.webp'},
    dobrogea:{ivory:'/itinerary/dobrogea-ivory.webp',tour:'/itinerary/dobrogea-tour.webp',ruby:'/itinerary/dobrogea-ruby.webp','militia-arhiva':'/itinerary/dobrogea-militia-arhiva.webp','militia-circulatie':'/itinerary/dobrogea-militia-circulatie.webp'},
    transalpina:{ivory:'/itinerary/transalpina-ivory.webp',tour:'/itinerary/transalpina-tour.webp',ruby:'/itinerary/transalpina-ruby.webp','militia-arhiva':'/itinerary/transalpina-militia-arhiva.webp','militia-circulatie':'/itinerary/transalpina-militia-circulatie.webp'},
    sighisoara:{ivory:'/itinerary/sighisoara-ivory.webp',tour:'/itinerary/sighisoara-tour.webp',ruby:'/itinerary/sighisoara-ruby.webp','militia-arhiva':'/itinerary/sighisoara-militia-arhiva.webp','militia-circulatie':'/itinerary/sighisoara-militia-circulatie.webp'},
    vidraru:{ivory:'/itinerary/vidraru-ivory.webp',tour:'/itinerary/vidraru-tour.webp',ruby:'/itinerary/vidraru-ruby.webp','militia-arhiva':'/itinerary/vidraru-militia-arhiva.webp','militia-circulatie':'/itinerary/vidraru-militia-circulatie.webp'},
    costila:{ivory:'/itinerary/costila-ivory.webp',tour:'/itinerary/costila-tour.webp',ruby:'/itinerary/costila-ruby.webp','militia-arhiva':'/itinerary/costila-militia-arhiva.webp','militia-circulatie':'/itinerary/costila-militia-circulatie.webp'},
    poiana:{ivory:'/itinerary/poiana-ivory.webp',tour:'/itinerary/poiana-tour.webp',ruby:'/itinerary/poiana-ruby.webp','militia-arhiva':'/itinerary/poiana-militia-arhiva.webp','militia-circulatie':'/itinerary/poiana-militia-circulatie.webp'}
  },
  'logan':{
    balea:{pasiune:'/itinerary/balea-pasiune.webp',platina:'/itinerary/balea-platina.webp',bleumarin:'/itinerary/balea-bleumarin.webp'},
    santa:{pasiune:'/itinerary/santa-pasiune.webp',platina:'/itinerary/santa-platina.webp',bleumarin:'/itinerary/santa-bleumarin.webp'},
    apuseni:{pasiune:'/itinerary/apuseni-pasiune.webp',platina:'/itinerary/apuseni-platina.webp',bleumarin:'/itinerary/apuseni-bleumarin.webp'},
    bicaz:{pasiune:'/itinerary/bicaz-pasiune.webp',platina:'/itinerary/bicaz-platina.webp',bleumarin:'/itinerary/bicaz-bleumarin.webp'},
    dobrogea:{pasiune:'/itinerary/dobrogea-pasiune.webp',platina:'/itinerary/dobrogea-platina.webp',bleumarin:'/itinerary/dobrogea-bleumarin.webp'},
    transalpina:{pasiune:'/itinerary/transalpina-pasiune.webp',platina:'/itinerary/transalpina-platina.webp',bleumarin:'/itinerary/transalpina-bleumarin.webp'},
    sighisoara:{pasiune:'/itinerary/sighisoara-pasiune.webp',platina:'/itinerary/sighisoara-platina.webp',bleumarin:'/itinerary/sighisoara-bleumarin.webp'},
    vidraru:{pasiune:'/itinerary/vidraru-pasiune.webp',platina:'/itinerary/vidraru-platina.webp',bleumarin:'/itinerary/vidraru-bleumarin.webp'},
    costila:{pasiune:'/itinerary/costila-pasiune.webp',platina:'/itinerary/costila-platina.webp',bleumarin:'/itinerary/costila-bleumarin.webp'},
    poiana:{pasiune:'/itinerary/poiana-pasiune.webp',platina:'/itinerary/poiana-platina.webp',bleumarin:'/itinerary/poiana-bleumarin.webp'}
  },
  'logan-cupa':{
    balea:{mioveni:'/itinerary/balea-mioveni.webp',marisel:'/itinerary/balea-marisel.webp',draco:'/itinerary/balea-draco.webp'},
    santa:{mioveni:'/itinerary/santa-mioveni.webp',marisel:'/itinerary/santa-marisel.webp',draco:'/itinerary/santa-draco.webp'},
    apuseni:{mioveni:'/itinerary/apuseni-mioveni.webp',marisel:'/itinerary/apuseni-marisel.webp',draco:'/itinerary/apuseni-draco.webp'},
    bicaz:{mioveni:'/itinerary/bicaz-mioveni.webp',marisel:'/itinerary/bicaz-marisel.webp',draco:'/itinerary/bicaz-draco.webp'},
    dobrogea:{mioveni:'/itinerary/dobrogea-mioveni.webp',marisel:'/itinerary/dobrogea-marisel.webp',draco:'/itinerary/dobrogea-draco.webp'},
    transalpina:{mioveni:'/itinerary/transalpina-mioveni.webp',marisel:'/itinerary/transalpina-marisel.webp',draco:'/itinerary/transalpina-draco.webp'},
    sighisoara:{mioveni:'/itinerary/sighisoara-mioveni.webp',marisel:'/itinerary/sighisoara-marisel.webp',draco:'/itinerary/sighisoara-draco.webp'},
    vidraru:{mioveni:'/itinerary/vidraru-mioveni.webp',marisel:'/itinerary/vidraru-marisel.webp',draco:'/itinerary/vidraru-draco.webp'},
    costila:{mioveni:'/itinerary/costila-mioveni.webp',marisel:'/itinerary/costila-marisel.webp',draco:'/itinerary/costila-draco.webp'},
    poiana:{mioveni:'/itinerary/poiana-mioveni.webp',marisel:'/itinerary/poiana-marisel.webp',draco:'/itinerary/poiana-draco.webp'}
  },
  '1410-maxi':{
    balea:{haiduc:'/itinerary/balea-haiduc.webp',balaur:'/itinerary/balea-balaur.webp'},
    santa:{haiduc:'/itinerary/santa-haiduc.webp',balaur:'/itinerary/santa-balaur.webp'},
    apuseni:{haiduc:'/itinerary/apuseni-haiduc.webp',balaur:'/itinerary/apuseni-balaur.webp'},
    bicaz:{haiduc:'/itinerary/bicaz-haiduc.webp',balaur:'/itinerary/bicaz-balaur.webp'},
    dobrogea:{haiduc:'/itinerary/dobrogea-haiduc.webp',balaur:'/itinerary/dobrogea-balaur.webp'},
    transalpina:{haiduc:'/itinerary/transalpina-haiduc.webp',balaur:'/itinerary/transalpina-balaur.webp'},
    sighisoara:{haiduc:'/itinerary/sighisoara-haiduc.webp',balaur:'/itinerary/sighisoara-balaur.webp'},
    vidraru:{haiduc:'/itinerary/vidraru-haiduc.webp',balaur:'/itinerary/vidraru-balaur.webp'},
    costila:{haiduc:'/itinerary/costila-haiduc.webp',balaur:'/itinerary/costila-balaur.webp'},
    poiana:{haiduc:'/itinerary/poiana-haiduc.webp',balaur:'/itinerary/poiana-balaur.webp'}
  },
  '1300-break-lup':{
    balea:{navetistul:'/itinerary/balea-navetistul.webp',bunicul:'/itinerary/balea-bunicul.webp'},
    santa:{navetistul:'/itinerary/santa-navetistul.webp',bunicul:'/itinerary/santa-bunicul.webp'},
    apuseni:{navetistul:'/itinerary/apuseni-navetistul.webp',bunicul:'/itinerary/apuseni-bunicul.webp'},
    bicaz:{navetistul:'/itinerary/bicaz-navetistul.webp',bunicul:'/itinerary/bicaz-bunicul.webp'},
    dobrogea:{navetistul:'/itinerary/dobrogea-navetistul.webp',bunicul:'/itinerary/dobrogea-bunicul.webp'},
    transalpina:{navetistul:'/itinerary/transalpina-navetistul.webp',bunicul:'/itinerary/transalpina-bunicul.webp'},
    sighisoara:{navetistul:'/itinerary/sighisoara-navetistul.webp',bunicul:'/itinerary/sighisoara-bunicul.webp'},
    vidraru:{navetistul:'/itinerary/vidraru-navetistul.webp',bunicul:'/itinerary/vidraru-bunicul.webp'},
    costila:{navetistul:'/itinerary/costila-navetistul.webp',bunicul:'/itinerary/costila-bunicul.webp'},
    poiana:{navetistul:'/itinerary/poiana-navetistul.webp',bunicul:'/itinerary/poiana-bunicul.webp'}
  },
  '1304-varf':{
    balea:{moldoveanu:'/itinerary/balea-moldoveanu.webp',negoiu:'/itinerary/balea-negoiu.webp'},
    santa:{moldoveanu:'/itinerary/santa-moldoveanu.webp',negoiu:'/itinerary/santa-negoiu.webp'},
    apuseni:{moldoveanu:'/itinerary/apuseni-moldoveanu.webp',negoiu:'/itinerary/apuseni-negoiu.webp'},
    bicaz:{moldoveanu:'/itinerary/bicaz-moldoveanu.webp',negoiu:'/itinerary/bicaz-negoiu.webp'},
    dobrogea:{moldoveanu:'/itinerary/dobrogea-moldoveanu.webp',negoiu:'/itinerary/dobrogea-negoiu.webp'},
    transalpina:{moldoveanu:'/itinerary/transalpina-moldoveanu.webp',negoiu:'/itinerary/transalpina-negoiu.webp'},
    sighisoara:{moldoveanu:'/itinerary/sighisoara-moldoveanu.webp',negoiu:'/itinerary/sighisoara-negoiu.webp'},
    vidraru:{moldoveanu:'/itinerary/vidraru-moldoveanu.webp',negoiu:'/itinerary/vidraru-negoiu.webp'},
    costila:{moldoveanu:'/itinerary/costila-moldoveanu.webp',negoiu:'/itinerary/costila-negoiu.webp'},
    poiana:{moldoveanu:'/itinerary/poiana-moldoveanu.webp',negoiu:'/itinerary/poiana-negoiu.webp'}
  },
  '1100-s-coasta':{
    balea:{feleac:'/itinerary/balea-feleac.webp',rasnov:'/itinerary/balea-rasnov.webp'},
    santa:{feleac:'/itinerary/santa-feleac.webp',rasnov:'/itinerary/santa-rasnov.webp'},
    apuseni:{feleac:'/itinerary/apuseni-feleac.webp',rasnov:'/itinerary/apuseni-rasnov.webp'},
    bicaz:{feleac:'/itinerary/bicaz-feleac.webp',rasnov:'/itinerary/bicaz-rasnov.webp'},
    dobrogea:{feleac:'/itinerary/dobrogea-feleac.webp',rasnov:'/itinerary/dobrogea-rasnov.webp'},
    transalpina:{feleac:'/itinerary/transalpina-feleac.webp',rasnov:'/itinerary/transalpina-rasnov.webp'},
    sighisoara:{feleac:'/itinerary/sighisoara-feleac.webp',rasnov:'/itinerary/sighisoara-rasnov.webp'},
    vidraru:{feleac:'/itinerary/vidraru-feleac.webp',rasnov:'/itinerary/vidraru-rasnov.webp'},
    costila:{feleac:'/itinerary/costila-feleac.webp',rasnov:'/itinerary/costila-rasnov.webp'},
    poiana:{feleac:'/itinerary/poiana-feleac.webp',rasnov:'/itinerary/poiana-rasnov.webp'}
  },
  'battle-1300-17':{
    balea:{'battle-1300-17':'/itinerary/balea-battle-1300-17.webp'},
    santa:{'battle-1300-17':'/itinerary/santa-battle-1300-17.webp'},
    apuseni:{'battle-1300-17':'/itinerary/apuseni-battle-1300-17.webp'},
    bicaz:{'battle-1300-17':'/itinerary/bicaz-battle-1300-17.webp'},
    dobrogea:{'battle-1300-17':'/itinerary/dobrogea-battle-1300-17.webp'},
    transalpina:{'battle-1300-17':'/itinerary/transalpina-battle-1300-17.webp'},
    sighisoara:{'battle-1300-17':'/itinerary/sighisoara-battle-1300-17.webp'},
    vidraru:{'battle-1300-17':'/itinerary/vidraru-battle-1300-17.webp'},
    costila:{'battle-1300-17':'/itinerary/costila-battle-1300-17.webp'},
    poiana:{'battle-1300-17':'/itinerary/poiana-battle-1300-17.webp'}
  },
  'battle-1300-r100':{
    balea:{'battle-1300-r100':'/itinerary/balea-battle-1300-r100.webp'},
    santa:{'battle-1300-r100':'/itinerary/santa-battle-1300-r100.webp'},
    apuseni:{'battle-1300-r100':'/itinerary/apuseni-battle-1300-r100.webp'},
    bicaz:{'battle-1300-r100':'/itinerary/bicaz-battle-1300-r100.webp'},
    dobrogea:{'battle-1300-r100':'/itinerary/dobrogea-battle-1300-r100.webp'},
    transalpina:{'battle-1300-r100':'/itinerary/transalpina-battle-1300-r100.webp'},
    sighisoara:{'battle-1300-r100':'/itinerary/sighisoara-battle-1300-r100.webp'},
    vidraru:{'battle-1300-r100':'/itinerary/vidraru-battle-1300-r100.webp'},
    costila:{'battle-1300-r100':'/itinerary/costila-battle-1300-r100.webp'},
    poiana:{'battle-1300-r100':'/itinerary/poiana-battle-1300-r100.webp'}
  },
  'battle-1300-807':{
    balea:{'battle-1300-807':'/itinerary/balea-battle-1300-807.webp'},
    santa:{'battle-1300-807':'/itinerary/santa-battle-1300-807.webp'},
    apuseni:{'battle-1300-807':'/itinerary/apuseni-battle-1300-807.webp'},
    bicaz:{'battle-1300-807':'/itinerary/bicaz-battle-1300-807.webp'},
    dobrogea:{'battle-1300-807':'/itinerary/dobrogea-battle-1300-807.webp'},
    transalpina:{'battle-1300-807':'/itinerary/transalpina-battle-1300-807.webp'},
    sighisoara:{'battle-1300-807':'/itinerary/sighisoara-battle-1300-807.webp'},
    vidraru:{'battle-1300-807':'/itinerary/vidraru-battle-1300-807.webp'},
    costila:{'battle-1300-807':'/itinerary/costila-battle-1300-807.webp'},
    poiana:{'battle-1300-807':'/itinerary/poiana-battle-1300-807.webp'}
  },
  'battle-1300-break':{
    balea:{'battle-1300-break':'/itinerary/balea-battle-1300-break.webp'},
    santa:{'battle-1300-break':'/itinerary/santa-battle-1300-break.webp'},
    apuseni:{'battle-1300-break':'/itinerary/apuseni-battle-1300-break.webp'},
    bicaz:{'battle-1300-break':'/itinerary/bicaz-battle-1300-break.webp'},
    dobrogea:{'battle-1300-break':'/itinerary/dobrogea-battle-1300-break.webp'},
    transalpina:{'battle-1300-break':'/itinerary/transalpina-battle-1300-break.webp'},
    sighisoara:{'battle-1300-break':'/itinerary/sighisoara-battle-1300-break.webp'},
    vidraru:{'battle-1300-break':'/itinerary/vidraru-battle-1300-break.webp'},
    costila:{'battle-1300-break':'/itinerary/costila-battle-1300-break.webp'},
    poiana:{'battle-1300-break':'/itinerary/poiana-battle-1300-break.webp'}
  },
  'battle-1410-sport':{
    balea:{'battle-1410-sport':'/itinerary/balea-battle-1410-sport.webp'},
    santa:{'battle-1410-sport':'/itinerary/santa-battle-1410-sport.webp'},
    apuseni:{'battle-1410-sport':'/itinerary/apuseni-battle-1410-sport.webp'},
    bicaz:{'battle-1410-sport':'/itinerary/bicaz-battle-1410-sport.webp'},
    dobrogea:{'battle-1410-sport':'/itinerary/dobrogea-battle-1410-sport.webp'},
    transalpina:{'battle-1410-sport':'/itinerary/transalpina-battle-1410-sport.webp'},
    sighisoara:{'battle-1410-sport':'/itinerary/sighisoara-battle-1410-sport.webp'},
    vidraru:{'battle-1410-sport':'/itinerary/vidraru-battle-1410-sport.webp'},
    costila:{'battle-1410-sport':'/itinerary/costila-battle-1410-sport.webp'},
    poiana:{'battle-1410-sport':'/itinerary/poiana-battle-1410-sport.webp'}
  },
  'battle-1100-s':{
    balea:{'battle-1100-s':'/itinerary/balea-battle-1100-s.webp'},
    santa:{'battle-1100-s':'/itinerary/santa-battle-1100-s.webp'},
    apuseni:{'battle-1100-s':'/itinerary/apuseni-battle-1100-s.webp'},
    bicaz:{'battle-1100-s':'/itinerary/bicaz-battle-1100-s.webp'},
    dobrogea:{'battle-1100-s':'/itinerary/dobrogea-battle-1100-s.webp'},
    transalpina:{'battle-1100-s':'/itinerary/transalpina-battle-1100-s.webp'},
    sighisoara:{'battle-1100-s':'/itinerary/sighisoara-battle-1100-s.webp'},
    vidraru:{'battle-1100-s':'/itinerary/vidraru-battle-1100-s.webp'},
    costila:{'battle-1100-s':'/itinerary/costila-battle-1100-s.webp'},
    poiana:{'battle-1100-s':'/itinerary/poiana-battle-1100-s.webp'}
  },
  'battle-1304-4x4':{
    balea:{'battle-1304-4x4':'/itinerary/balea-battle-1304-4x4.webp'},
    santa:{'battle-1304-4x4':'/itinerary/santa-battle-1304-4x4.webp'},
    apuseni:{'battle-1304-4x4':'/itinerary/apuseni-battle-1304-4x4.webp'},
    bicaz:{'battle-1304-4x4':'/itinerary/bicaz-battle-1304-4x4.webp'},
    dobrogea:{'battle-1304-4x4':'/itinerary/dobrogea-battle-1304-4x4.webp'},
    transalpina:{'battle-1304-4x4':'/itinerary/transalpina-battle-1304-4x4.webp'},
    sighisoara:{'battle-1304-4x4':'/itinerary/sighisoara-battle-1304-4x4.webp'},
    vidraru:{'battle-1304-4x4':'/itinerary/vidraru-battle-1304-4x4.webp'},
    costila:{'battle-1304-4x4':'/itinerary/costila-battle-1304-4x4.webp'},
    poiana:{'battle-1304-4x4':'/itinerary/poiana-battle-1304-4x4.webp'}
  },
  'battle-1304-r':{
    balea:{'battle-1304-r':'/itinerary/balea-battle-1304-r.webp'},
    santa:{'battle-1304-r':'/itinerary/santa-battle-1304-r.webp'},
    apuseni:{'battle-1304-r':'/itinerary/apuseni-battle-1304-r.webp'},
    bicaz:{'battle-1304-r':'/itinerary/bicaz-battle-1304-r.webp'},
    dobrogea:{'battle-1304-r':'/itinerary/dobrogea-battle-1304-r.webp'},
    transalpina:{'battle-1304-r':'/itinerary/transalpina-battle-1304-r.webp'},
    sighisoara:{'battle-1304-r':'/itinerary/sighisoara-battle-1304-r.webp'},
    vidraru:{'battle-1304-r':'/itinerary/vidraru-battle-1304-r.webp'},
    costila:{'battle-1304-r':'/itinerary/costila-battle-1304-r.webp'},
    poiana:{'battle-1304-r':'/itinerary/poiana-battle-1304-r.webp'}
  },
  'battle-logan':{
    balea:{'battle-logan':'/itinerary/balea-battle-logan.webp'},
    santa:{'battle-logan':'/itinerary/santa-battle-logan.webp'},
    apuseni:{'battle-logan':'/itinerary/apuseni-battle-logan.webp'},
    bicaz:{'battle-logan':'/itinerary/bicaz-battle-logan.webp'},
    dobrogea:{'battle-logan':'/itinerary/dobrogea-battle-logan.webp'},
    transalpina:{'battle-logan':'/itinerary/transalpina-battle-logan.webp'},
    sighisoara:{'battle-logan':'/itinerary/sighisoara-battle-logan.webp'},
    vidraru:{'battle-logan':'/itinerary/vidraru-battle-logan.webp'},
    costila:{'battle-logan':'/itinerary/costila-battle-logan.webp'},
    poiana:{'battle-logan':'/itinerary/poiana-battle-logan.webp'}
  },
  'battle-logan-cupa':{
    balea:{'battle-logan-cupa':'/itinerary/balea-battle-logan-cupa.webp'},
    santa:{'battle-logan-cupa':'/itinerary/santa-battle-logan-cupa.webp'},
    apuseni:{'battle-logan-cupa':'/itinerary/apuseni-battle-logan-cupa.webp'},
    bicaz:{'battle-logan-cupa':'/itinerary/bicaz-battle-logan-cupa.webp'},
    dobrogea:{'battle-logan-cupa':'/itinerary/dobrogea-battle-logan-cupa.webp'},
    transalpina:{'battle-logan-cupa':'/itinerary/transalpina-battle-logan-cupa.webp'},
    sighisoara:{'battle-logan-cupa':'/itinerary/sighisoara-battle-logan-cupa.webp'},
    vidraru:{'battle-logan-cupa':'/itinerary/vidraru-battle-logan-cupa.webp'},
    costila:{'battle-logan-cupa':'/itinerary/costila-battle-logan-cupa.webp'},
    poiana:{'battle-logan-cupa':'/itinerary/poiana-battle-logan-cupa.webp'}
  },
  '1310-cn4':{
    balea:{'rosu-cn4':'/itinerary/balea-rosu-cn4.webp','alb-cn4':'/itinerary/balea-alb-cn4.webp','gri-cn4':'/itinerary/balea-gri-cn4.webp'},
    santa:{'rosu-cn4':'/itinerary/santa-rosu-cn4.webp','alb-cn4':'/itinerary/santa-alb-cn4.webp','gri-cn4':'/itinerary/santa-gri-cn4.webp'},
    apuseni:{'rosu-cn4':'/itinerary/apuseni-rosu-cn4.webp','alb-cn4':'/itinerary/apuseni-alb-cn4.webp','gri-cn4':'/itinerary/apuseni-gri-cn4.webp'},
    bicaz:{'rosu-cn4':'/itinerary/bicaz-rosu-cn4.webp','alb-cn4':'/itinerary/bicaz-alb-cn4.webp','gri-cn4':'/itinerary/bicaz-gri-cn4.webp'},
    dobrogea:{'rosu-cn4':'/itinerary/dobrogea-rosu-cn4.webp','alb-cn4':'/itinerary/dobrogea-alb-cn4.webp','gri-cn4':'/itinerary/dobrogea-gri-cn4.webp'},
    transalpina:{'rosu-cn4':'/itinerary/transalpina-rosu-cn4.webp','alb-cn4':'/itinerary/transalpina-alb-cn4.webp','gri-cn4':'/itinerary/transalpina-gri-cn4.webp'},
    sighisoara:{'rosu-cn4':'/itinerary/sighisoara-rosu-cn4.webp','alb-cn4':'/itinerary/sighisoara-alb-cn4.webp','gri-cn4':'/itinerary/sighisoara-gri-cn4.webp'},
    vidraru:{'rosu-cn4':'/itinerary/vidraru-rosu-cn4.webp','alb-cn4':'/itinerary/vidraru-alb-cn4.webp','gri-cn4':'/itinerary/vidraru-gri-cn4.webp'},
    costila:{'rosu-cn4':'/itinerary/costila-rosu-cn4.webp','alb-cn4':'/itinerary/costila-alb-cn4.webp','gri-cn4':'/itinerary/costila-gri-cn4.webp'},
    poiana:{'rosu-cn4':'/itinerary/poiana-rosu-cn4.webp','alb-cn4':'/itinerary/poiana-alb-cn4.webp','gri-cn4':'/itinerary/poiana-gri-cn4.webp'}
  }
}
export function eventPhoto(t,car){
  return assetURL(albums[car.id]?.[t.id]?.[car.livery?.id])
}
export const stageKind=t=>t.hillclimb?'HC':'SS'
// SS is the special stage of an English roadbook, PS that of a Romanian one.
export const stageNumber=i=>tr(stageKind(stages[i]))+' '+String(stages[i].number).padStart(2,'0')
export const distance=m=>decimal((m/1000).toFixed(2))+' km'
const mapWidth=420,mapHeight=70
const profWidth=340,profHeight=82
const cache=new WeakMap()
// What lies at a point of the route, such as "Split 1 · 4 left".
export const placeName=({parts})=>parts.map(([text,values])=>tr(text,values)).join(' · ')
const round=v=>Math.round(v*10)/10
function path(track,project){
  // At this size each pixel represents 4–9 m. Sample more densely at
  // switchbacks and include the exact endpoints, irrespective of spacing.
  let line='',s=0
  for(;;){
    const p=project(s)
    line+=(s?'L':'M')+p.x+' '+p.y
    if(s===track.length)return line
    s=Math.min(s+(Math.abs(track.points[s].curvature)>.017?2:6),track.length)
  }
}

export function itinerary(t){
  if(cache.has(t))return cache.get(t)
  const bounds=project=>{
    const values=t.points.map(project),lo=Math.min(...values),hi=Math.max(...values)
    return {lo,hi,centre:(lo+hi)*.5,span:Math.max(.001,hi-lo)}
  }
  // Align start and finish horizontally. Preserve equal scale on the axes,
  // so a tight bend on the route has the correct radius and direction.
  const first=t.points[0],last=t.points.at(-1),ex=last.x-first.x,ez=last.z-first.z,d=Math.hypot(ex,ez)||1
  const along=p=>(p.x*ex+p.z*ez)/d
  const across=p=>(p.z*ex-p.x*ez)/d
  const length=bounds(along),lateral=bounds(across),height=bounds(p=>p.y)
  const scale=Math.min((mapWidth-24)/length.span,(mapHeight-22)/lateral.span)
  function map(s){
    const p=t.sample(clamp(s,0,t.length))
    return {x:round(mapWidth*.5+(along(p)-length.centre)*scale),y:round(mapHeight*.5+(across(p)-lateral.centre)*scale)}
  }
  function profile(s){
    const p=t.sample(clamp(s,0,t.length))
    return {x:round(profWidth*p.s/t.length),y:round(5+(profHeight-14)*(height.hi-p.y)/height.span)}
  }
  function location(s){
    s=Math.round(clamp(s,0,t.length))
    const {y,slope}=t.points[s]
    const note=t.notes.find(n=>s>=n.s&&s<n.s+n.len)
    const split=t.splits.findIndex(q=>Math.abs(s-q)<10)
    // The survey is kept, so it holds the words and leaves the language open.
    const corner=note?(note.hairpin?['Hairpin '+note.dir]:['{n} '+note.dir,{n:note.severity}]):null
    const gate=s<10?['Start']:s>t.length-10?['Finish']:split>=0?['Split {n}',{n:split+1}]:null
    const sheet=note&&waterCall(t,note,localWeather(t).wetness)
    const water=sheet&&s<=sheet[0]+sheet[2]?'Water':''
    const parts=[gate,corner,note?.modifier&&[note.modifier],water&&[water]].filter(Boolean)
    if(!parts.length)parts.push(['Straight'])
    return {s,parts,altitude:t.startAltitude+Math.round(y),grade:Math.round(slope*100),map:map(s),profile:profile(s)}
  }
  const route={
    map,profile,location,scale,mapLine:path(t,map),profileLine:path(t,profile),
    sections:[0,...t.splits,t.length].map(location),
    hairpins:t.notes.filter(n=>n.hairpin).map(n=>location(n.s+n.len/2))
  }
  cache.set(t,route)
  return route
}

const positive=v=>(v>0?'+':v<0?'−':'')+Math.abs(v)
const dot=({x,y},r,kind='')=>`<circle cx="${x}" cy="${y}" r="${r}" class="${kind}"/>`
function mapSVG(route){
  const first=route.sections[0].map,last=route.sections.at(-1).map
  return `<svg aria-hidden="true" class="trace" viewBox="0 0 ${mapWidth} ${mapHeight}" fill="none">
    <path d="${route.mapLine}" stroke="#0a1116" stroke-width="8" stroke-linejoin="round"/>
    <path d="${route.mapLine}" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round"/>
    ${route.sections.slice(1,-1).map(p=>dot(p.map,4.6,'sectorDot')).join('')}
    ${dot(first,6.6,'startDot')}
    <g transform="translate(${last.x} ${last.y})"><path d="M-1 0v-21h21v15h-21" stroke="#10171c" stroke-width="4" fill="white"/>
    <path fill="#10171c" d="M0-20h7v7h-7zm7 7h6v6h-6zm6-7h6v7h-6z"/></g>
    ${dot(last,4.75,'endDot')}
    <g class="cursorMap">${dot({x:0,y:0},8,'startDot')}</g>
  </svg>`
}
function profileSVG(route){
  const floor=profHeight
  return `<svg aria-hidden="true" class="slope" viewBox="0 0 ${profWidth} ${floor}" preserveAspectRatio="none">
    <defs><linearGradient id="hypsometric" x2="0" y2="100%"><stop stop-color="#ffbf35" stop-opacity=".48"/><stop offset="1" stop-color="#ffbf35" stop-opacity=".035"/></linearGradient></defs>
    <path d="${route.profileLine}V${floor}H0Z" fill="url(#hypsometric)"/>
    <path d="M0 ${floor}H${profWidth}" stroke="#ffffff62" stroke-width="1"/>
    ${route.sections.slice(1,-1).map(({profile:p})=>`<path d="M${p.x} 0v${floor}" stroke="#ffffff77" stroke-dasharray="4 4"/>`).join('')}
    <path d="${route.profileLine}" stroke="var(--gold)" stroke-width="2.9" fill="none" stroke-linejoin="round"/>
    ${route.sections.map(p=>dot(p.profile,4.25,'sectorDot')).join('')}
    <path class="cursorLine" d="M0 0V${floor}" stroke="white" stroke-width="2"/>
    <circle class="cursorProfile endDot" r="5.6"/>
  </svg>`
}

export function roadSurvey(track,weather=localWeather(track)){
  const r=itinerary(track),n=r.hairpins.length
  const road=surfaceName(track)
  return `<div class="fieldNotes">
    <div class="routeCaption"><h3${tr(road).length>12?' class="long"':''}>${icon('road')}${tr(road)}</h3>
      <span>${counted(track.notes.length,'corner','corners')}${n?' · '+counted(n,'hairpin','hairpins'):''}</span></div>
    ${mapSVG(r)}
    <div class="routeWeather">${icon(weather.rain>0?'rain':weather.snow>0?'snow':'sun')}${tr(weather.name)}</div>
  </div>
  <div class="profilePlot">
    <div class="routeCaption"><h3>${icon('mountain')}${tr('Elevation')}</h3><span>${positive(track.elevation)} m</span></div>
    <div class="profilePlotInner" role="slider" aria-label="${tr('Inspect the stage profile')}" aria-valuemin="0" aria-valuemax="${track.length}" aria-valuenow="0" tabindex="0">
      ${profileSVG(r)}
      <div class="profileTooltip"></div>
    </div>
    <div class="elevRange"><span>${r.sections[0].altitude} m</span><span>${r.sections.at(-1).altitude} m</span></div>
  </div>`
}

export function bindSurvey(parent,track){
  const range=parent.querySelector('.profilePlotInner')
  const mapPoint=parent.querySelector('.cursorMap')
  const probe=parent.querySelector('.cursorProfile')
  const line=parent.querySelector('.cursorLine')
  const label=parent.querySelector('.profileTooltip')
  const data=itinerary(track)
  let station=0
  function move(s){
    const p=data.location(s)
    station=p.s
    label.textContent=`${p.s} m · ${placeName(p)} · ${positive(p.grade)}%`
    range.setAttribute('aria-valuenow',p.s)
    range.setAttribute('aria-valuetext',label.textContent+' · '+tr('{n} m altitude',{n:p.altitude}))
    mapPoint.setAttribute('transform',`translate(${p.map.x} ${p.map.y})`)
    probe.setAttribute('cx',p.profile.x)
    probe.setAttribute('cy',p.profile.y)
    line.setAttribute('transform',`translate(${p.profile.x} 0)`)
    parent.classList.add('inspectRoute')
  }
  function pointer(e){
    const rect=range.getBoundingClientRect()
    move(track.length*(e.clientX-rect.left)/rect.width)
  }
  const out=()=>parent.classList.remove('inspectRoute')
  range.onpointermove=pointer
  range.onpointerdown=e=>{range.setPointerCapture(e.pointerId);pointer(e)}
  range.onpointerleave=()=>{if(!range.matches(':focus-visible'))out()}
  range.onfocus=()=>move(station)
  range.onblur=out
  // Consume the navigation keys before they reach the menu's global controls.
  range.onkeydown=e=>{
    const steps={ArrowLeft:-10,ArrowRight:10,ArrowDown:-100,ArrowUp:100,Home:-track.length,End:track.length}
    if(Object.hasOwn(steps,e.code)){
      e.preventDefault();e.stopPropagation()
      move(station+steps[e.code])
    }
  }
}
