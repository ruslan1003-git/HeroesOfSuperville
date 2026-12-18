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
function stand(x,y){Object.assign(hero,{x,y,ground:true,vx:0,vy:0,roll:0,slide:0,dropUntil:0,ledge:null})}
let gen=put('generator',60,0),o=put('lift',460,0);
Object.assign(o,{mode:'rope',speed:200,pause:.4,shaft:true,stops:[{x:0,y:200},{x:0,y:400}],motor:{x:530,y:76}});setupLift(o);
makeCable(port(gen),port(o));sel.visible=false;
items.push({t:'wall',x:200,y:160,w:680,h:60,material:'concrete'},{t:'earth',x:300,y:245,w:500,h:95},{t:'wall',x:510,y:20,w:40,h:480,material:'glass'});
toggle();let l=lifts[0];stand(530,20);step(4);ok(hero.ground&&hero.y===20,'floor');
key('KeyE');ok(picker&&!picker.motor,'normal panel');key('Escape');
key('KeyQ');ok(picker?.motor,'connect with Q');key('KeyW');key('KeyW');key('KeyE');ok(!picker,'confirm');
for(let i=0;i<220;i++){step(1);if(Math.abs(hero.y-l.y-20)>.01)throw Error('passenger '+[i,hero.x,hero.y,l.y])}
ok(l.at===2&&hero.y===420&&hero.ground,'travels through solid floors');ok(!broken.size,'walls undamaged');
ok(!openingAt(items,450,190)&&openingAt(items,530,190),'shaft bounds');
stand(530,-100);step(5);ok(hero.ground&&hero.y===-100,'pit bottom');
l.motor.y=-50;key('KeyE');ok(picker?.motor,'connect outside cabin');switches.set(gen,false);rebuildPower();step(1);ok(!picker,'lost feed');key('KeyQ');ok(!picker,'no energy');
switches.set(gen,true);rebuildPower();key('KeyQ');key('KeyS');key('KeyE');stand(180,0);step(155);ok(l.y===200,'remote down '+l.y);
cutCable(l,380);step(80);ok(l.landed&&l.y===-100,'fall');stand(530,-80);key('KeyQ');ok(picker?.motor,'broken rope control');key('KeyW');key('KeyE');step(110);ok(l.ropeTip===540&&l.y===-100,'only tip');
key('KeyQ');breakMotor(l);step(1);ok(!picker,'break motor');toggle();o.shaft=false;toggle();ok(!openingAt(items,530,190),'optional');toggle();
$('empty').onclick();gen=put('generator',60,0);o=put('lift',300,0);Object.assign(o,{mode:'rail',speed:160,shaft:true,pause:1,stops:[{x:400,y:220}]});setupLift(o);makeCable(port(gen),port(o));sel.visible=false;
items.push({t:'earth',x:490,y:50,w:180,h:440});toggle();l=lifts[0];stand(370,20);step(245);ok(hero.x>700&&Math.abs(hero.y-l.y-l.h)<.1,'inclined guide '+[hero.x,hero.y,l.x,l.y]);
`,env)

