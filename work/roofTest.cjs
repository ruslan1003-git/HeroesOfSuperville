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
function key(c){down(c);step(1);up(c)}
function drop(){down('KeyS');key('Space');up('KeyS');step(36)}
function stand(x,y){Object.assign(hero,{x,y,ground:true,vx:0,vy:0,roll:0,slide:0,dropUntil:0})}
let gen=put('generator',60,0),o=put('lift',460,0);
Object.assign(o,{mode:'rope',speed:100,pause:0,shaft:true,stops:[{x:0,y:200},{x:0,y:400}],motor:{x:530,y:800}});setupLift(o);
makeCable(port(gen),port(o));sel.visible=false;toggle();let l=lifts[0];
stand(530,20);key('KeyE');ok(picker&& !l.roofOpen,'panel');picker=null;
key('Space');step(44);ok(hero.y===20,'closed roof');
down('KeyW');key('KeyE');up('KeyW');ok(l.roofOpen&&!picker,'open from inside');
key('Space');step(74);ok(hero.y===144&&hero.ground,'jump onto roof '+hero.y);
key('KeyE');ok(!l.roofOpen,'close above');key('KeyE');ok(l.roofOpen,'open above');drop();ok(hero.y===20,'drop into cabin '+hero.y);
stand(530,70);down('KeyW');key('KeyE');up('KeyW');ok(l.roofOpen,'blocked closure');
hitSources(515,675,30,30,{vx:550,vy:0});ok(!l.broken&&!l.motorBroken,'protected line');
stand(150,0);l.y=400;items.push({t:'wall',x:440,y:180,w:180,h:20,material:'concrete'});cutCable(l,550);step(70);ok(l.landed&&l.y===l.pit.y,'falls past floor '+l.y);
stand(530,l.y+l.h);key('Space');step(70);ok(hero.y===44,'climb out after fall '+hero.y);toggle();
for(let mat of ['wall','earth']){
 $('empty').onclick();let f=put(mat,240,100);Object.assign(f,{x:240,y:100,w:600,h:60,material:mat==='earth'?'soil':'concrete'});
 let lid=put('hatch',360,140);toggle();stand(420,160);step(6);
 ok(hero.y===160&&barrels[0].y===140,'mounted '+mat);
 key('KeyF');ok(hero.carry,'pickup');step(12);ok(hero.y===160,'remain on deck');drop();ok(hero.y===0,'through '+mat+' '+hero.y);
 key('Space');step(76);ok(hero.y===160,'return '+mat+' '+hero.y);toggle()
}
`,env)
