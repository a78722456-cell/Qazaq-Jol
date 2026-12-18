import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {audioSource} from '../atlas/sounds.mjs'

// Separate page so the atlas loads neither Three.js nor the game fonts until needed.
const {outputFiles}=await build({
 entryPoints:['runner/main.tsx'],bundle:true,write:false,outdir:'dist',
 loader:{'.woff2':'dataurl','.woff':'dataurl'},jsx:'automatic',format:'iife',
 define:{'process.env.NODE_ENV':'"production"'},minify:true,target:'es2022',
})
const take=ext=>outputFiles.find(file=>file.path.endsWith(ext)).text
const shared=audioSource(true)+'\n'+readFileSync('atlas/voice-commands.js','utf8')
writeFileSync('dist/runner.html',`<!doctype html><html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Жол жарысы · Qazaq Runner</title><style>${take('.css')}</style></head>
<body style="margin:0"><div id="root"></div>
<script>${shared}</script><script>${take('.js').replace(/<\/script/gi,'<\\/script')}</script></body></html>`)
