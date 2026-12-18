const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
process.chdir(__dirname);
const files = fs.readdirSync('work').filter(f=>f.endsWith('.cjs')).sort();
for(const file of files){
 const test=spawnSync(process.execPath,['work/'+file],{encoding:'utf8'});
 if(test.status!==0)throw Error(file+'\n'+test.stdout+'\n'+test.stderr);
 console.log('OK',file);
}
console.log(files.length+' suites passed');
