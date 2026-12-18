const fs=require('fs'),vm=require('vm');
for(let name of ['editor','prototype','Game/index','lift-test','patrol-test','power-test','cable-test','shock-test','hatch-test','tunnel-test','air-test','shaft-test']){
 let html=fs.readFileSync('outputs/'+name+'.html','utf8'),code=html.split('<script>')[1].split('</script>')[0];
 if(code!==fs.readFileSync('work/ed.js','utf8'))throw Error(name);
 let setup=fs.readFileSync('work/walltest.cjs','utf8').split('vm.createContext(env)')[0];
 new Function('require','name','html',setup+`
 env.location.pathname=name+'.html';els.payload={content:html.match(/id="payload" content="([^"]*)"/)[1]};
 vm.createContext(env);vm.runInContext(s,env);
 vm.runInContext("if(!playing)toggle();for(let i=0;i<40;i++)update(.008);draw();if(levels.some(l=>l.rooms.some(r=>r.items.some(o=>['floor','platform','glass'].includes(o.t)))))throw Error('migration');",env);
 if(name==='power-test') vm.runInContext('if(!lifts.every(powered)||!items.filter(powerDevice).every(powered)||!nearbySource(hero))throw Error(123)',env);console.log(name,'OK')
 `)(require,name,html)
}






