import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import puppeteer from 'puppeteer-core';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const result=await build({absWorkingDir:process.cwd(),entryPoints:['./app.js'],bundle:true,minify:true,write:false,legalComments:'inline'});
const template=await readFile('template.html','utf8');
const html=template.replace('/*APP*/',()=>result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'));
await writeFile('Apartment-10.html',html);
if(process.argv.includes('--html'))process.exit();
const browser=await puppeteer.launch({
  executablePath:process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']
});
try{
  const page=await browser.newPage();
  page.on('console',m=>console.log(m.text()));
  page.on('pageerror',console.error);
  await page.setViewport({width:1280,height:900});
  await page.goto(new URL('Apartment-10.html',import.meta.url).href);
  const test=await page.evaluate(()=>window.testRoute());
  console.log(test);
  const data=await page.evaluate(async()=>{
    const glb=await window.exportHome();
    const reader=new FileReader();
    return new Promise(resolve=>{
      reader.onload=()=>resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(new Blob([glb]));
    });
  });
  const glb=Buffer.from(data,'base64');
  if(glb.toString('ascii',0,4)!=='glTF'||glb.readUInt32LE(8)!==glb.length)throw Error('Invalid GLB');
  await writeFile('Apartment-10.glb',glb);
  console.log('GLB:',glb.length);
  for(const i of [2,3,1]){
    await page.click(`#levels button:nth-child(${i})`);
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    await page.screenshot({path:`floor-${i}.jpg`,quality:91});
  }
  for(const i of [4,5,8]){
    await page.select('select',String(i));
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    await page.screenshot({path:`room-${i}.jpg`,quality:91});
  }
  if(test.hits.length||test.path.join()!=='3,6,9,6,3,0')throw Error('Check routes');
} finally {await browser.close();}
