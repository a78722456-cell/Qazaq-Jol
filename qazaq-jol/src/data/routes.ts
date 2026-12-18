export type Point = [number,number]
export type Kind = 'park'|'steps'|'blue'|'star'|'match'|'order'|'speech'
export interface Stop {
  stopId:string;cityId:string;routeId:string;names:[string,string];short:string
  source:string;coordinates:Point;kind:Kind;lessonId:string;goal:string;art:string
  number?:number;final?:boolean
  scheme:{wide:Point;phone:Point}
}
export interface City {
  cityId:string;names:[string,string];aliases:string[];coordinates:Point;source:string
  theme:string;routeId:string;orderedStopIds:string[];illustration:string;lessonId:string;
  phrase:string;stops:Stop[]
}
type Item=[string,string,string,Point,string,Kind,string,string]
function city(cityId:string,ru:string,kk:string,aliases:string[],coordinates:Point,source:string,
  theme:string,illustration:string,lessonId:string,phrase:string,items:Item[]):City{
  const routeId=cityId+'-walk'
  const stops=items.map<Stop>(([name,kz,short,coordinates,source,kind,goal,art],i)=>({
    cityId,routeId,stopId:cityId+'-0'+(i+1),names:[name,kz],short,coordinates,source,kind,goal,art,lessonId,
    scheme:{wide:[[360,535],[728,300],[1090,545]][i] as Point,phone:[[245,220],[555,685],[250,1160]][i] as Point}
  }))
  return {cityId,names:[ru,kk],aliases,coordinates,theme,illustration,lessonId,phrase,source,routeId,
    orderedStopIds:stops.map(s=>s.stopId),stops}
}
export const cities:City[]=[
  city('atyrau','Атырау','Атырау',['atyrau','Жайық','Жайық өзені'],[51.916874,47.106799],
    'https://yandex.kz/maps/ru/geo/atyrau/53168230/','На берегу Жайыка','bridge','lost-backpack','сары жұлдыз — жёлтая звезда',[
      ['Площадь Исатая и Махамбета','Исатай мен Махамбет алаңы','Площадь Исатая и Махамбета',[51.90292,47.10686],'https://mapcarta.com/ru/W720427843','blue','Помоги сайгаку найти синий рюкзак.','riders'],
      ['Центральный мост','Орталық көпір','Центральный мост',[51.91940,47.10493],'https://kazakhstan.travel/ru/attractions/131','star','Найди особую примету рюкзака для прохожего.','bridge'],
      ['Молодёжный парк на набережной Жайыка','Жайық жағалауындағы Жастар саябағы','Набережная Жайыка',[51.91641,47.09844],'https://kazakhstan.travel/ru/attractions/132','speech','Помоги сотруднику бюро находок узнать твой рюкзак.','quay']
  ]),
  city('astana','Астана','Астана',['astana','Нұр-Сұлтан','Нур-Султан'],[71.430429,51.128201],
    'https://yandex.kz/maps/ru/geo/astana/53168241/','Музеи и площади','tower','route-library','оңға бұрыл — поверни направо',[
      ['Площадь Независимости','Тәуелсіздік алаңы','Площадь Независимости',[71.469506,51.122169],'https://yandex.kz/maps/ru/163/astana/geo/tauelsizdik_alangy/1693693137/','park','Юный турист ищет дорогу. Найди на схеме парк.','square'],
      ['Монумент «Қазақ Елі»','«Қазақ Елі» монументі','Қазақ Елі',[71.469926,51.122144],'https://experience.tripster.ru/sights/37436-monument-kazak-eli/','steps','Расположи три действия по пути к библиотеке.','monument'],
      ['Национальный музей Республики Казахстан','Қазақстан Республикасының Ұлттық музейі','Национальный музей',[71.469237,51.118229],'https://experience.tripster.ru/sights/60610-nacionalnyj-muzej-respubliki-kazahstan/','speech','Помоги новому ученику добраться до библиотеки.','museum']
  ]),
  city('almaty','Алматы','Алматы',['almaty','Алма-Ата','Алма Ата'],[76.945645,43.237163],
    'https://yandex.kz/maps/ru/geo/almaty/53168302/','Утро в городе','mountains','morning-story','содан кейін — затем',[
      ['Парк имени 28 гвардейцев-панфиловцев','28 гвардияшы-панфиловшылар саябағы','Парк панфиловцев',[76.95472,43.25972],'https://kazakhstan.travel/ru/attractions/402','match','Как ты собирался на экскурсию? Подбери слова к картинкам.','park'],
      ['Музей народных музыкальных инструментов имени Ыхласа','Ықылас атындағы халық музыкалық аспаптар музейі','Музей Ыхласа',[76.95689,43.25942],'https://cultural.kz/slider/images/221.pdf#page=71','order','Собери утро по часам, чтобы рассказать о нём другу.','music'],
      ['Вознесенский кафедральный собор','Вознесенск кафедралды соборы','Вознесенский собор',[76.95323,43.25876],'https://arkona.kz/location/voznesenskijj-kafedralnyjj-sobor/','speech','Расскажи спутнику, как начался твой день.','church']
  ])
]
export const allStops=cities.flatMap(c=>c.stops)
export const owner=(id:string)=>cities.find(c=>c.cityId===id)
export const place=(id:string)=>allStops.find(s=>s.stopId===id)
export const norm=(s:string)=>s.toLowerCase().replace(/[ёәғқңөұүіһ]/g,ch=>'еагкноууих'['ёәғқңөұүіһ'.indexOf(ch)]).replace(/[^\p{L}\p{N}]/gu,'')
export function validate(catalog:City[],lessonIds:string[]){
  const keys=new Set<string>()
  for(const c of catalog){
    const valid=(p:Point)=>p?.length===2 && p[0]>=46 && p[0]<=88 && p[1]>=40 && p[1]<=56
    if(!valid(c.coordinates)||c.stops.length!==3||c.orderedStopIds.length!==3||c.names.some(n=>!n.trim())||!lessonIds.includes(c.lessonId))throw Error('Данные города '+c.cityId)
    for(const key of [c.cityId,c.routeId,...c.orderedStopIds]){
      if(!key || keys.has(key))throw Error('Повтор ID '+key)
      keys.add(key)
    }
    c.stops.forEach((p,i)=>{
      if(!valid(p.coordinates)||p.cityId!==c.cityId||p.routeId!==c.routeId||p.stopId!==c.orderedStopIds[i]||
        p.names.some(n=>!n.trim())||!p.source||p.lessonId!==c.lessonId||((i===2)!==(p.kind==='speech'))||
        p.coordinates.some((v,k)=>Math.abs(v-c.coordinates[k])>.35))throw Error('Данные точки '+p.stopId)
    })
  }
}

