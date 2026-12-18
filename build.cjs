const fs = require('node:fs');
const path = require('node:path');
process.chdir(__dirname);
const source = fs.readFileSync('work/ed.js', 'utf8');
new Function(source);
const template = fs.readFileSync('work/template.html','utf8');
for (const name of ['editor','prototype','Game/index','lift-test','patrol-test','power-test','cable-test','shock-test','hatch-test','tunnel-test','air-test','shaft-test']) {
  const file = path.join('outputs', name+'.html');
  const data = JSON.parse(fs.readFileSync('work/payloads.json','utf8'))[name];
  if (data === undefined) throw Error('Missing campaign for '+name);
  const payload = data ? Buffer.from(JSON.stringify(data)).toString('base64') : '';
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,template.replace('<!--PAYLOAD-->',payload).replace('/*GAME_SOURCE*/',()=>source));
}
