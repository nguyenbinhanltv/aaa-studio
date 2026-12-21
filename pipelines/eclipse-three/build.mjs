import {build} from 'esbuild'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {synth,rate} from '../../projects/studio-demo/content/effects/eclipse-three/audio.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const out='../../work/vfx-ref/standalone/eclipse-13/'
mkdirSync(out+'_tmp',{recursive:true})
const {outputFiles}=await build({absWorkingDir:process.cwd(),entryPoints:['app.mjs'],loader:{'.glsl':'text'},minify:true,bundle:true,write:false,legalComments:'inline'})
const license=readFileSync('../../node_modules/three/LICENSE','utf8')
writeFileSync(out+'Eclipse.html',readFileSync('shell.html','utf8').replace('/*bundle*/',()=>outputFiles[0].text+'\n/* Three.js\n'+license+'*/'))
let [l,r]=synth(),wav=Buffer.alloc(44+l.length*4)
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16)
for(let [i,x] of [[20,1],[22,2],[32,4],[34,16]])wav.writeUInt16LE(x,i)
wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*4,28);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
for(let i=0;i<l.length;i++){wav.writeInt16LE(l[i]*32767,44+i*4);wav.writeInt16LE(r[i]*32767,46+i*4)}
writeFileSync(out+'Eclipse.wav',wav)
