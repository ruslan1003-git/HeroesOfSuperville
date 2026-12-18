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
function scene(type,material='metal'){
 $('empty').onclick();let o=put(type,220,0);o.material=material;toggle();step(3);
 let b=barrels[0]||guards[0];hero.x=180;hero.y=0;hero.ground=true;b.x=230;b.y=0;b.vy=0;return b
}
function hit(y=54){
 canvas.onpointerdown(pt(300,y));step(1);ok(!barrels[0]?.flying&&!guards[0]?.flight,'windup');step(6)
}
let b=scene('barrel');hit();ok(b.flying&&b.x>230&&b.y>0,'metal launch');let dx=b.vx;step(5);ok(b.vx===dx&&Math.abs(dx-550*Math.sqrt(.75))<.01,'single impact');toggle();
b=scene('barrel','wood');hit();ok(b.dead,'wood shatters');toggle();
b=scene('hatch');b.x=hero.x+b.w/2+115;ok(nearestBarrel()===b,'extended reach');b.x+=10;ok(!nearestBarrel(),'outside reach');b.x=hero.x+30+b.w/2;down('KeyS');hit(26);step(8);up('KeyS');ok(b.flying&&b.y>0,'hatch sweep');toggle();
let e=scene('enemy');e.ground=true;e.hp=0;e.knocked=true;down('KeyS');hit(26);step(8);up('KeyS');ok(e.flight&&e.y>0&&e.x>230,'KO launch');toggle();
e=scene('enemy');e.ground=true;e.down=1.5;let hp=e.hp;down('KeyS');hit(26);step(8);up('KeyS');ok(e.flight&&e.hp===hp-1,'downed enemy takes one hit');toggle();
b=scene('barrel');b.x=hero.x+b.w/2+80;ok(!nearestBarrel(),'barrel reach unchanged');b.x=240;items.push({t:'wall',x:200,y:0,w:15,h:120,material:'concrete'});hit();ok(!b.flying,'wall blocks punch');
`,env)
env.sample=fs.readFileSync('outputs/hatches.json','utf8');
vm.runInContext(`
toggle();restore(sample);panel();toggle();step(3);
b=barrels[0];hero.x=b.x-b.w/2-15;hero.y=160;hero.vy=0;hero.ground=true;
let startX=b.x;down("ShiftLeft");canvas.onpointerdown(pt(hero.x+32,158));step(21);
ok(b.flying&&b.y>160&&b.x>startX,'flush lid clears rim '+[b.x,b.y]);
`,env)


