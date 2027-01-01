import {language} from './language.js'

// The data sheets give metric horsepower (PS), the R100 mechanical horsepower.
// English shows mechanical horsepower (HP), Romanian metric (CP, the same as PS).
const watts={kW:1000,PS:735.49875,hp:745.69987}
export function horsepower(car,unit=language()==='ro'?'PS':'hp'){
  const [,figure,given]=/^(\d+) (PS|hp|kW)$/.exec(car.power)
  return given===unit?Number(figure):Math.round(figure*watts[given]/watts[unit])
}
// "1,289 cc" in the data. Romanian writes 1.289 cm³.
export const engineSize=car=>language()!=='ro'?car.engine:
  car.electric?'Propulsie electrică':car.engine.replace(',','.').replace('cc','cm³')
export const powerText=car=>horsepower(car)+(language()==='ro'?' CP':' HP')
