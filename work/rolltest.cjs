const fs=require('fs'),vm=require('vm');let s=fs.readFileSync('work/ed.js','utf8');
let grad={addColorStop(){}};let ctx=new Proxy({}, {get(o,k){if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>grad;return o[k]||(()=>({width:20}))},set(o,k,v){o[k]=v;return true}});
let el=()=>({children:[],dataset:{},classList:{toggle(){}},style:{},append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},getContext:()=>ctx,getBoundingClientRect:()=>({width:1120,height:580,left:0,top:0}),setPointerCapture(){}});
let els={},env={document:{body:el(),getElementById:k=>els[k]??=el(),createElement:el},localStorage:{setItem(){}},handlers:{},addEventListener(k,f){env.handlers[k]=f},requestAnimationFrame(){},Path2D:class{},Math,console};
env.location={pathname:'editor.html',hash:''};env.document.querySelector=el;
Object.assign(env,{TextEncoder,TextDecoder,atob,btoa,alert:x=>{throw Error(x)}});env.document.documentElement={outerHTML:fs.readFileSync('outputs/editor.html','utf8')};els.view=el();els.view.focus=()=>{};
vm.createContext(env);vm.runInContext(s,env);
env.handlers=env.handlers;
vm.runInContext(`
function ok(b,n){if(!b)throw Error(n);console.log(n)}
function down(code){handlers.keydown({code,target:canvas,preventDefault(){}})}
function up(code){handlers.keyup({code})}
function step(n){while(n--)frame(previous+16)}
function mouse(x,y,button=0){return {clientX:x,clientY:y,button,pointerId:1,preventDefault(){}}}
$('empty').onclick();
let w={x:100,y:180,w:100,h:20,t:'wall',material:'metal',grip:'bottom'};
items.push(w);$('preview').onclick();
for(let [material,n] of Object.entries({metal:110,wood:60,glass:21,reinforced:500,concrete:220}))ok(capacity({...w,material})===n,material);
hero.y=200;let log=[];ctx.fillText=(t)=>log.push(t);
canvas.onpointermove(mouse((hero.x-cam)*zoom,base+(pan-190)*zoom));step(1);
ok(log.some(l=>l.includes('Нагрузка  1 чел.'))&&log.some(l=>l.includes('90')&&l.includes('100'))&&log.some(l=>l.includes('110')),'hover before simulation');
let t=clock;hero.y=201;hero.ground=false;hero.vy=-590;down('KeyN');step(6);
ok(paused&&Math.abs(clock-t-1/60)<1e-8,'one frame');
ok(shownLoads.get(w).peak===2&&shownLoads.get(w).current===1&&log.some(l=>l.includes('Пик за кадр')),'load peak');
$('nextFrame').onclick();step(4);ok(Math.abs(clock-t-2/60)<1e-8&&shownLoads.get(w).peak===1,'button step, peak reset');
function force(n){press(w,hero.x,200,0,-1,n);surfaceTick(.008)}
force(89);ok(sliceAt(w,180).top===196,'90');force(99);ok(sliceAt(w,180).top===192,'100');force(109);ok(!sliceAt(w,180),'110');
down('Escape');items.splice(items.indexOf(w),1);toggle();
function roll(){down('KeyS');down('Space');update(.008);up('Space');draw()}
down('Space');let high=0;for(let i=0;i<150;i++){update(.008);high=Math.max(high,hero.y)}
ok(Math.abs(high/118.8-1.5)<.01,'jump '+high);
init();roll();step(22);ok(hero.roll>0&&hero.x>245&&hero.crouch,'ground roll');up('KeyS');step(6);ok(!hero.roll&&!hero.crouch,'recover');
init();Object.assign(hero,{vx:350,slide:1});down('KeyS');step(10);let ref=hero.vx;
init();Object.assign(hero,{vx:350,slide:1});roll();for(let i=0;i<19;i++)update(.008);ok(hero.vx===ref&&hero.slide&&hero.roll,'slide speed '+ref);
init();Object.assign(hero,{y:3400,vy:-30,ground:false,attack:.3});roll();down('KeyD');step(6);ok(hero.vx>150&&hero.airControl>1.8&&!hero.attack,'air steering '+hero.vx);step(120);ok(!hero.airControl,'expires');
init();Object.assign(hero,{y:180,ground:false,ladder:{x:140,y:0,w:60,h:240}});roll();ok(!hero.ladder&&hero.roll&&hero.vy<0,'ladder');
init();items.push(w);Object.assign(hero,{y:58,ground:false,ledge:w,under:true});down('ShiftLeft');roll();step(4);ok(!hero.ledge&&hero.y<58&&hero.roll,'rail');
init();w.platform=true;hero.y=200;roll();step(4);ok(hero.y<200&&!hero.ground&&hero.roll,'platform');
init();Object.assign(hero,{y:90,vy:130,ground:false});roll();ok(hero.vy>0&&hero.roll&&!hero.airControl,'rising');
`,env)
