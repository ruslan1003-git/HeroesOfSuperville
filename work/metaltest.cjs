const fs=require('fs'),vm=require('vm');let s=fs.readFileSync('work/ed.js','utf8');
let grad={addColorStop(){}};let ctx=new Proxy({}, {get(o,k){if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>grad;return o[k]||(()=>({width:20}))},set(o,k,v){o[k]=v;return true}});
let el=()=>({children:[],dataset:{},classList:{toggle(){}},style:{},append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},getContext:()=>ctx,getBoundingClientRect:()=>({width:1120,height:580,left:0,top:0}),setPointerCapture(){}});
let els={},env={document:{body:el(),getElementById:k=>els[k]??=el(),createElement:el},localStorage:{setItem(){}},addEventListener(){},requestAnimationFrame(){},Path2D:class{},Math,console};
env.location={pathname:'editor.html',hash:''};env.document.querySelector=el;
Object.assign(env,{TextEncoder,TextDecoder,atob,btoa,alert:x=>{throw Error(x)}});env.document.documentElement={outerHTML:fs.readFileSync('outputs/editor.html','utf8')};els.view=el();els.view.focus=()=>{};
vm.createContext(env);vm.runInContext(s,env);
vm.runInContext(`
function ok(b,n){if(!b)throw Error(n);console.log(n)}
function step(n){while(n--)update(.008);draw()}
$('empty').onclick();
let w={t:'wall',x:100,y:180,w:100,h:20,material:'metal',grip:'none'};items.push(w);sel=w;panel();
for(let [material,n] of Object.entries({glass:21,wood:60,metal:110,concrete:220,reinforced:500}))ok(capacity({...w,material})===n,material);
toggle();hero.x=150;hero.y=200;
function force(n,x=150,y=200,dx=0,dy=-1){press(w,x,y,dx,dy,n);surfaceTick(.008);draw()}
function top(x=150){return sliceAt(w,x)?.top}
force(88.99);ok(top()===200,'below');
force(89);ok(top()===196&&hero.y===196,'20%');step(50);ok(top()===200&&hero.y===200,'recovered '+hero.y);
force(99);step(50);ok(top()===192&&hero.y===192,'40% '+hero.y);
force(109);ok(!top()&&top(119)&&top(181)&&!top(121)&&!top(179),'60 gap');step(90);ok(hero.y===0,'fall through');
init();ok(top()===200,'reset');
Object.assign(w,{x:220,y:0,w:20,h:940});hero.x=205;hero.y=0;
function strike(){canvas.onpointerdown({button:0,clientX:800,clientY:405});step(35)}
keys.add('ShiftLeft');strike();ok(metalState.get(w)?.holes[0]?.[1]===120,'kick opening');
horizontal(hero,265);ok(hero.x===265,'pass');hero.y=170;hero.x=205;horizontal(hero,265);ok(hero.x===210,'intact');
init();Object.assign(w,{x:50,y:180,w:2200,h:20,platform:true});hero.x=350;hero.y=201;hero.ground=false;hero.vy=-1220;step(5);ok(!top(350)&&top(400),'impact opening');
init();Object.assign(w,{x:50,y:180,w:3000,h:20,platform:false});hero.x=350;hero.y=201;hero.ground=false;hero.vy=-860;step(5);ok(top(350)===196,'impact elastic '+top(350));step(55);ok(top(350)===200,'restored');
init();Object.assign(w,{x:200,y:0,w:20,h:300,rotation:90});force(40,210,150);ok(!top(210)&&top(260),'rotated');
init();Object.assign(w,{x:300,y:0,w:20,h:240,rotation:0,platform:false});
force(37.5,300,120,1,0);ok(metalState.get(w).parts.some(p=>p.x===304),'right elastic');step(50);ok(!metalState.has(w),'side release');
force(42,300,120,-1,0);step(60);ok(metalState.get(w).parts.some(p=>p.x===292),'left permanent');
force(46,300,120,-1,0);ok(metalState.get(w).holes.length===1,'same point punch through');
init();Object.assign(w,{x:40,y:180,w:500,h:20,rotation:0});force(22,130);force(22,350);ok(!top(130)&&!top(350)&&top(240),'two holes');
init();w.rotation=15;force(22,290,190);ok(!top(290)&&top(200),'incline');
init();Object.assign(w,{x:300,y:0,w:20,h:940,rotation:0});barrels.push({t:'barrel',x:279,y:30,w:40,h:60,angle:0,vx:550,vy:0,material:'metal',flying:true,hits:new Set()});step(4);ok(metalState.get(w)?.holes.length===1,'thrown barrel');
toggle();ok(!metalState.size&&!state().includes('dents'),'editor isolated');
`,env)


