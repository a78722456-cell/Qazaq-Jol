import {createChecker} from './adapter.js'
export function installInternal(element, serverUrl, options={}){
  return window.QazaqJol.mount(element,{
    ...options,recordingMode:'internal',
    onAttempt:serverUrl?createChecker(serverUrl):undefined
  })
}
