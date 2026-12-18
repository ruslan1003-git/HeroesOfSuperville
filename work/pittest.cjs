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
function pt(x,y){return mouse((x-cam)*zoom,base+(pan-y)*zoom)}
function click(x,y){let p=pt(x,y);canvas.onpointerdown(p);canvas.onpointerup(p)}
function put(t,x,y){choose(t);click(x,y);draw();return sel}
for(let mode of ['rail','rope']){
 $('empty').onclick();let gen=put('generator',60,0),o=put('lift',460,0);
 Object.assign(o,{mode,pause:0,shaft:true,motor:{x:330,y:mode==='rope'?480:54},stops:[{x:0,y:420}]});setupLift(o);
 makeCable(port(gen),port(o));let feed=sel;feed.visible=false;
 let doc=state();toggle();
 function go(){
  let l=lifts[0];if(mode==='rope')callLift(l,1);step(85);
  ok(l.y>0&&l.y<400,'moving '+mode);return l
 }
 let l=go(),m=motorBox(l);hero.x=m.x-20;hero.y=m.y+18-54;hero.ground=true;canvas.onpointerdown(pt(m.x+36,m.y+18));step(1);
 ok(!l.motorBroken,'windup');step(8);
 ok(l.motorBroken&&!l.broken&&powered(l)&&!driveReady(l)&&signal(l)==='#ff4949','punch stops powered motor');
 let y=l.y;step(90);ok(l.y===y&&l.vy===0,'no fall');callLift(l,0);ok(!l.queue.length,'no calls');
 switches.set(gen,false);rebuildPower();switches.set(gen,true);rebuildPower();step(5);ok(l.y===y,'power cycle');
 enterRoom(0);ok(lifts[0].motorBroken,'room persistence');init();
 l=go();barrels.push({t:'barrel',material:'metal',x:m.x-24,y:m.y-4,w:40,h:60,flying:true,vx:550,vy:0,angle:0,hits:new Set()});step(4);
 ok(l.motorBroken&&!l.broken,'barrel');y=l.y;step(40);ok(y===l.y,'barrel stop');
 init();l=lifts[0];ok(!l.motorBroken,'reset');
 delete o.motor;let box=motorBox(l);hitSources(box.x,box.y,30,18,{metal:true});ok(l.motorBroken,'projectile');
 if(mode==='rope'){
  ok(l.pit.y===-100&&l.pit.h-l.h===100,'five cells');
  cutCable(l);step(65);ok(l.landed&&l.y===-100,'rope cut even after motor damage '+l.y);
  init();l=go();hero.x=l.x+70;hero.y=0;hero.vy=0;hero.ground=false;step(35);
  ok(hero.y===-100&&hero.ground,'walkable pit '+hero.y);
  ok(geometry(items).some(a=>a.t==='earth'&&contains(a,{x:450,y:-20})),'ground outside');
 }else ok(!l.pit,'no rail pit');
 o.motor={x:330,y:54};toggle();ok(!state().includes('motorBroken')&&!state().includes('pitFloor'),'runtime only')
}
$('empty').onclick();let car=put('lift',420,200);car.mode='rope';car.stops=[{x:0,y:-200}];setupLift(car);toggle();
let lift=lifts[0];ok(lift.pit.y===-100,'lowest stop with shaft off');
let m=motorBox(lift);hero.x=m.x-23;hero.y=m.y+18-54;hero.face=1;hero.pitch=0;hero.kind='punch';hero.age=.1;hero.attack=.2;strikeSources(hero);
ok(lift.motorBroken,'mounted motor hit');draw()
`,env)


