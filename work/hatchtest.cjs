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
let back=put('back',60,0);back.w=620;back.h=420;
let lid=put('hatch',120,140);ok(lid.t==='hatch'&&!lid.transparent,'editor');
let check=$('props').children.find(e=>e.children?.[0]?.type==='checkbox').children[0];
check.checked=true;check.onchange();draw();restore(state());lid=items.find(a=>a.t==='hatch');ok(lid.transparent,'grille saved');
let gen=put('generator',520,0),lamp=put('lamp',140,320);makeCable(port(gen),port(lamp));
let enemy=put('enemy',370,0);enemy.vision=300;enemy.range=0;enemy.facing=-1;
items.push({t:'wall',x:60,y:120,w:80,h:20,material:'concrete'},{t:'wall',x:220,y:120,w:460,h:20,material:'concrete'});
toggle();let h=hero,e=guards[0],b=barrels[0];
ok(h.visibility===100,'lit');let above={x:180,y:160};
ok(sight(above,h,items,doors),'through grate');
b.transparent=false;step(3);ok(h.visibility===50&&!sight(above,h,items,doors)&&!e.alert,'solid blocks light and sight '+h.visibility);
b.transparent=true;step(2);ok(h.visibility===100&&e.alert,'light reveals Jimmy');
switches.set(gen,false);rebuildPower();step(1);ok(h.visibility===50,'powered off');
ok(detection({vision:300},h)===150,'half detection');h.x=720;step(1);ok(h.visibility===100,'outdoors');
h.x=180;h.y=200;h.vy=-90;h.ground=false;step(28);ok(h.y===160&&b.y===140,'walkable grate '+h.y);
down('KeyF');step(1);up('KeyF');ok(h.carry===b&&actorMass(h)===2&&!covers().length,'carry and weight');step(10);ok(h.y===160,'deck remains');down('KeyS');down('Space');step(1);up('KeyS');up('Space');step(45);ok(h.y===0,'fall through uncovered opening');
h.face=1;down('KeyF');step(1);up('KeyF');ok(!h.carry&&!b.dead&&b.y===0,'place '+b.y);
down('KeyF');step(1);up('KeyF');ok(h.carry===b,'repick');canvas.onpointerdown(pt(800,54));step(1);ok(!h.carry&&b.flying&&b.vx>0,'throw');step(45);ok(!b.dead&&b.y===0,'lands intact');
init();hero.y=20;hero.x=180;barrels[0].y=0;hero.ground=true;down('KeyS');down('KeyD');step(55);ok(hero.x>240,'walk off '+hero.x);
`,env)

env.sample=fs.readFileSync('outputs/hatches.json','utf8');
vm.runInContext(`
toggle();restore(sample);panel();draw();toggle();step(3);
ok(guards[0].alert&&hero.visibility===100,'demo grille');
hero.x=660;step(4);ok(hero.visibility===50&&!guards[1].alert,'demo opaque');
step(35);ok(barrels.every(b=>b.y===140)&&guards[1].y===160,'flush support');
hero.x=640;hero.y=160;hero.vy=0;hero.ground=true;down('KeyF');step(1);up('KeyF');ok(hero.carry?.t==='hatch'&&actorMass(hero)===2,'pickup flush');
step(6);ok(hero.y===160,'demo deck');down('KeyS');down('Space');step(1);up('KeyS');up('Space');step(35);ok(hero.y===0&&hero.visibility===100,'demo hole and lighting');
init();hero.x=460;hero.y=160;step(2);ok(hero.visibility===50,'dark indoor');
hero.x=1000;step(2);ok(hero.visibility===100,'outdoor sample');
`,env)

