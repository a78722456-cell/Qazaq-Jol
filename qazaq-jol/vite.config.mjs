import {defineConfig} from 'vite'
import fs from 'node:fs'
export default defineConfig({
  base:'./', esbuild:{jsx:'automatic'},
  plugins:[{
    name:'qazaq-speech',
    resolveId(id){ if(id==='virtual:speech')return '\0speech' },
    load(id){
      if(id!=='\0speech')return
      const read=p=>{const path='src/speech/'+p;this.addWatchFile(path);return fs.readFileSync(path,'utf8')}
      return 'const styles='+JSON.stringify(read('style.css'))+'\n'+
        ['tasks','icons','map','bag','story','scenes','results','recording','trainer'].map(k=>read(k+'.js')).join('\n')+
        '\nexport {mount as mountSpeech, tasks, covers, svg, at, park, school, library, backpack, storyArt, drawBag, drawStory, sceneController, initialScene, escapeText, icon, criteria};'
    }
  }],
  build:{lib:{entry:'src/integration/app.ts',name:'QazaqJol',formats:['iife'],fileName:()=> 'embed/qazaq-jol.js'},target:'es2022'}
})
