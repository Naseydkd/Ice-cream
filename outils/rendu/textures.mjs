// Fabrique les etiquettes imprimees (pot, boite, flacons) avec Chrome. Usage : node textures.mjs SORTIE
import fs from 'node:fs'; import {spawn} from 'node:child_process'; import path from 'node:path'; import {fileURLToPath} from 'node:url'
const R=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'), out=process.argv[2]; fs.mkdirSync(out,{recursive:true})
const logo=fs.readFileSync(R+'/public/logo.svg','utf8'), blanc=logo.replace(/#7cc4bd|#5a4c3a/g,'#fff')
const font=fs.readFileSync(R+'/node_modules/@fontsource-variable/parkinsans/files/parkinsans-latin-wght-normal.woff2').toString('base64')
const M='#7cc4bd',P='#e99bad',B='#4b3527'
const L=(s,x,y,h)=>`<g transform="translate(${x-h*.421} ${y})">${s.replace('<svg ',`<svg width="${h*.8416}" height="${h}" `)}</g>`
const T=(t,x,y,z,c,x2='')=>`<text x="${x}" y="${y}" font-family="C" font-weight="800" letter-spacing="-.03em" font-size="${z}" fill="${c}" text-anchor="middle" ${x2}>${t}</text>`
const pot=(big)=>[2048,720,`<rect width="2048" height="720" fill="#fff"/><rect y="${big?628:612}" width="2048" height="120" fill="${P}"/>${L(logo,1024,big?64:58,big?530:520)}${[430,1618].map(x=>T('Une envie…',x,300,66,M)+T('une glace !',x,374,66,P)).join('')}`]
const fl=(t,c)=>[1200,364,`<rect width="1200" height="364" fill="${c}"/>${T(t,600,210,82,'#fff')}`]
const D={
 'pot':pot(false),'pot-hero':pot(true),
 'boite-face':[1840,280,`<rect width="1840" height="280" fill="${M}"/>${T('Une envie… une glace !',920,178,118,'#fff')}`],
 'boite-dessus':[1840,1000,`<rect width="1840" height="1000" fill="${M}"/>${L(blanc,920,60,880)}`],
 'papier':[640,960,`<rect width="640" height="960" fill="#fbe1e7"/>`],
 'bande':[1200,200,`<rect width="1200" height="200" fill="${M}"/>${[0,300,600,900,1200].map(x=>T('Glacimo',x,122,62,'#fff')).join('')}`],
 'flacon-chocolat':fl('Chocolat','#5a2d18'),'flacon-caramel':fl('Caramel','#a95c10'),'flacon-fraise':fl('Fraise','#c9243a')}
// Chrome ecrit l'image puis tarde parfois a se fermer : on l'arrete des que le fichier est la
await Promise.all(Object.entries(D).map(async([n,[w,h,s]],i)=>{const f=`${out}/${n}.html`,png=`${out}/${n}.png`
 fs.rmSync(png,{force:true}); await new Promise(r=>setTimeout(r,i*2500))
 fs.writeFileSync(f,`<meta charset=utf8><style>@font-face{font-family:C;font-weight:300 800;src:url(data:font/woff2;base64,${font})}body{margin:0}</style><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${s}</svg>`)
 const c=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--disable-gpu','--hide-scrollbars','--no-first-run',`--user-data-dir=${out}/.chrome-${n}`,`--window-size=${w},${h}`,`--screenshot=${png}`,'file://'+f],{stdio:'ignore'})
 for(let k=0;k<150&&!fs.existsSync(png);k++)await new Promise(r=>setTimeout(r,200))
 await new Promise(r=>setTimeout(r,500));c.kill();console.log(n,fs.existsSync(png)?'ok':'ECHEC')
 setTimeout(()=>fs.rmSync(`${out}/.chrome-${n}`,{recursive:true,force:true}),800)}))
