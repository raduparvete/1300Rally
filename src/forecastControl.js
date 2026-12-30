import {tr} from './language.js'
import {icon} from './icons.js'

export function forecastControl(dynamic=false){
  return `<button type="button" class="forecastChoice" data-act="weather" aria-pressed="${dynamic}" aria-keyshortcuts="W">
    ${icon('rain')}<span>${tr('Dynamic weather')}</span><strong>${tr(dynamic?'On':'Off')}</strong><kbd>W</kbd>
  </button>`
}
