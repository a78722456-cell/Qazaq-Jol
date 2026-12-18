export interface ProgressSnapshot {
 position:number;visited:number[];steps:('done'|'skipped'|null)[];self:boolean;checked:boolean;card:boolean
 morning?:string[]
}
export interface Context {
 progressByRoute?:Record<string,ProgressSnapshot>;transitionId?:number;lessonState?:string|null
 cityId:string|null;routeId:string|null;stopId:string|null;taskId:string|null;taskVersion?:string
 promptKk?:string;promptRu?:string;sceneState:Record<string,unknown>;expectedContent:Record<string,unknown>
 criteria:Record<string,string>;practiceMode:string;navigationMode:string;viewMode:string
 focusStopId:string|null;playerStopId:string|null;currentAttemptId:string|null;pendingDestination:string|null
}
export interface Attempt {attemptId:string;attemptNumber:number;taskId:string;context:Context}
export interface InternalAttempt extends Attempt{audioBlob:Blob;mimeType:string;durationMs:number}
export interface Result {
 cityId:string;routeId:string;stopId:string;taskId:string;attemptId:string;transcript:string
 scores:{completion:number|null;coherence:number|null;vocabulary:number|null}
 feedback:{kind:string;quote?:string|null;tip:string;highlightIds?:string[]}
}
export interface Options{
 locale?:'ru';panelSide?:'left'|'right';brandName?:string;initialCityId?:string
 recordingMode?:'internal'|'external';maxScore?:number;showAppNavigation?:boolean;profileKey?:string
 onAttempt?:(a:InternalAttempt,signal:AbortSignal)=>Promise<Result>
 onCancelRecording?:()=>void
 onRequestRecording?:(trip:Trip)=>void|Promise<void>
 onLessonOpen?:(ctx:Context)=>void
 onRouteComplete?:(event:{cityId:string;routeId:string;status:'checked'|'self'})=>void
 onProgressChange?:(progress:Record<string,ProgressSnapshot>)=>void
 onCityChange?:(event:{cityId:string|null;previousCityId:string|null;reason:string})=>void
 onRouteRedirect?:(event:{fromStopId:string;toStopId:string;reason:string})=>void
}
export interface Trip{
 showCountry():boolean;selectCity(id:string):boolean;selectStop(id:string):boolean
 startRoute():boolean;resumeRoute():boolean;getContext():Context
 beginExternalAttempt():Attempt;showResult(r:Result):boolean;cancelAttempt():boolean;destroy():void
}
export interface Jol{mount(element:HTMLElement,options?:Options):Trip}
declare global {interface Window {QazaqJol:Jol}}
