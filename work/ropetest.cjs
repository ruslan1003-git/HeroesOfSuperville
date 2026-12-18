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
let gen=put('generator',60,0),o=put('lift',460,0);
Object.assign(o,{mode:'rope',speed:100,pause:0,shaft:true,stops:[{x:0,y:200},{x:0,y:400}]});setupLift(o);
function moveTo(x,y){let m=motorBox(o);canvas.onpointerdown(pt(m.x+36,m.y+18));canvas.onpointermove(pt(x,y));canvas.onpointerup(pt(x,y));draw()}
let cx=530;ok(port(o).y===562,'default upper mount');
moveTo(900,320);ok(o.motor.x===cx&&o.motor.y===320,'axis lock');
moveTo(-100,0);ok(o.motor.x===cx&&o.motor.y===0,'below car');
moveTo(0,800);ok(o.motor.x===cx&&o.motor.y===800,'above shaft');
makeCable(port(gen),port(o));sel.visible=false;let doc=state();restore(doc);panel();o=items.find(a=>a.t==='lift');gen=items.find(a=>a.t==='generator');
ok(port(o).y===800&&powered(o),'power after save');
toggle();let l=lifts[0];Object.assign(hero,{x:490,y:216,attack:.2,age:.14,kind:'punch',face:1,pitch:0});
strikeSources(hero);ok(l.broken&&!l.motorBroken&&l.ropeTip===270,'punch height');
step(42);ok(l.landed&&l.y===-100&&l.ropeTip===270,'tip stays, car falls');
function button(i){
 hero.x=stationX(l,l.path[i]);hero.y=l.path[i].y;hero.ground=true;
 edges.add('KeyE');ok(usePanel(hero),'floor button '+i);edges.clear()
}
button(2);tickLifts(.2);ok(l.ropeTip===290&&l.target===2,'speed and direction');
switches.set(gen,false);rebuildPower();tickLifts(.25);ok(l.ropeTip===290,'no power');
switches.set(gen,true);rebuildPower();step(180);ok(l.ropeTip===540&&l.y===-100,'top floor without car');
button(0);step(280);ok(l.ropeTip===140&&l.y===-100,'bottom floor without car');
button(1);step(140);ok(l.ropeTip===340&&l.y===-100,'middle floor');
hitSources(510,400,40,40,{vx:550,vy:0});ok(l.ropeTip===420&&!l.motorBroken,'second cut');
button(0);step(20);breakMotor(l);let y=l.ropeTip;step(35);button(2);step(10);ok(l.ropeTip===y&&l.target===null,'broken drive cannot wind');
enterRoom(0);ok(lifts[0].ropeTip===y,'return to room');
init();l=lifts[0];ok(!l.broken&&!l.motorBroken,'restart');
hitSources(510,275,40,60,{vx:1100,vy:0});ok(l.ropeTip===305&&l.broken&&!l.motorBroken,'projectile cut');
init();l=lifts[0];Object.assign(hero,{x:490,y:216,attack:.2,age:.14,kind:'punch',face:1,pitch:Math.atan(.5)});strikeSources(hero);
ok(Math.abs(l.ropeTip-290)<.01,'angled punch');
init();l=lifts[0];let m=motorBox(l);hitSources(m.x,m.y,40,30,{vx:400,vy:0});ok(l.motorBroken&&!l.broken,'motor only');
draw()
`,env)


