const fs=require('fs'),vm=require('vm');let s=fs.readFileSync('work/ed.js','utf8');
let grad={addColorStop(){}};let ctx=new Proxy({}, {get(o,k){if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>grad;return o[k]||(()=>({width:20}))},set(o,k,v){o[k]=v;return true}});
let el=()=>({children:[],dataset:{},classList:{toggle(){}},style:{},append(){},replaceChildren(){},getContext:()=>ctx,getBoundingClientRect:()=>({width:1120,height:580,left:0,top:0}),setPointerCapture(){}});
let els={},env={document:{body:el(),getElementById:k=>els[k]??=el(),createElement:el},localStorage:{setItem(){}},addEventListener(){},requestAnimationFrame(){},Path2D:class{},Math,console};
env.location={pathname:'editor.html',hash:''};env.document.querySelector=el;
Object.assign(env,{TextEncoder,TextDecoder,atob,btoa,alert:x=>{throw Error(x)}});env.document.documentElement={outerHTML:fs.readFileSync('outputs/editor.html','utf8')};els.view=el();els.view.focus=()=>{};
vm.createContext(env);vm.runInContext(s,env);
vm.runInContext(`
function step(n=1){while(n--)update(.008);draw()}
function tap(k='KeyF'){edges.add(k);step()}
function ok(v,n){if(!v)throw Error(n)}
$('empty').onclick();items.push({t:'enemy',x:200,y:0,w:40,h:100},{t:'enemy',x:380,y:0,w:40,h:100,range:0,vision:0},{t:'barrel',x:80,y:0,w:40,h:60,material:'wood'});toggle();
for(let mode of ['wake','throw','place']){
 init();let e=guards[0];e.hp=0;e.knocked=true;tap();ok(hero.body===e,'pickup');step(Math.ceil((e.wake-1)/.008));ok(e.held&&e.wake<1.5,'warning');
 if(mode==='wake'){step(150);ok(!hero.body&&e.hp>0&&!e.held&&!e.knocked,'escape')}
 if(mode==='throw'){tap('attack');ok(e.flight&&!hero.body,'throw');step(50);ok(guards[1].down>0,'collision');step(100);ok(!e.flight&&e.ground,'land')}
 if(mode==='place'){tap();ok(!hero.body&&!e.flight&&e.x>hero.x,'place')}
}
for(let material of ['metal','wood']){
 init();let b=barrels[0];b.material=material;hero.x=110;tap();ok(hero.carry===b,'barrel');tap();step(5);ok(!b.dead&&b.x>110&&!b.flying&&!hero.carry,'set down');tap();tap('attack');ok(b.flying,'throw barrel');step(120);ok(!!b.dead===(material==='wood'),'impact')
}
console.log('PASS')
`,env)
