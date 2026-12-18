// Match only a word actually present on these gates. Never prefer the correct answer.
const plain=(text:string)=>text.toLowerCase().normalize('NFC').replace(/[^а-яёәіңғүұқөһ]+/gu,' ').trim()
const letters:Record<string,string>={ә:'а',і:'и',ң:'н',ғ:'г',ү:'у',ұ:'у',қ:'к',ө:'о',һ:'х',ё:'е'}
const folded=(s:string)=>s.replace(/[әіңғүұқөһё]/gu,c=>letters[c])

export function matchGate(choices:string[],heard:string){
 const tokens=plain(heard).split(' ').filter(Boolean)
 const found=new Set<number>()
 for(const token of tokens){
  const exact=choices.indexOf(token)
  if(exact>=0){found.add(exact);continue}
  if(token.length<3)continue
  const ids=choices.map((word,i)=>folded(word)===folded(token)?i:-1).filter(n=>n!==-1)
  if(ids.length>1)return -1
  if(ids.length===1)found.add(ids[0])
 }
 return found.size===1?[...found][0]:-1
}

