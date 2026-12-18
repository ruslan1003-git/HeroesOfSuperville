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
function scene(x,y,w,h,kind='shaft'){
 $('empty').onclick();let floor=items.find(a=>a.t==='earth');floor.y=-300;floor.h=200;
 let block=put('earth',300,-100);Object.assign(block,{x:300,y:-100,w:400,h:400});
 let route=put('tunnel',x,y);Object.assign(route,{x,y,w,h,kind,nodes:[{x:0,y:h/2},{x:w,y:h/2}],widths:[h]});
 toggle();hero.x=260;hero.y=0;hero.ground=true;return route
}
function run(n){for(let j=0;j<n;j++)update(.008)}
let path=scene(300,0,400,200);items.push({t:'wall',material:'concrete',platform:true,x:100,y:-20,w:200,h:20},{t:'wall',material:'concrete',platform:true,x:700,y:-20,w:200,h:20});
let blocks=geometry(items).filter(o=>o.cut);ok(!blocks.length&&geometry(items).some(o=>o.t==='earth'&&o.x===300&&o.y===-100&&o.h===400&&items.includes(o)),'intact terrain');
down('KeyD');run(105);up('KeyD');run(25);ok(hero.x>370&&hero.ground,'walk through flush left end');
let x=hero.x;down('Space');run(16);up('Space');ok(hero.y>30&&hero.x===x&&!hero.ground,'jump inside');run(10);ok(hero.y<=95&&hero.vy<=0,'solid ceiling');run(80);ok(hero.ground&&hero.y===0,'real floor');
hero.x=650;hero.vx=200;hero.y=40;hero.ground=false;hero.vy=160;down('KeyD');run(45);up('KeyD');ok(hero.x>700&&hero.y!==0,'exit while airborne '+[hero.x,hero.y]);
hero.x=740;hero.vx=0;hero.y=0;hero.ground=true;down('KeyA');run(70);up('KeyA');ok(hero.x<670,'right end entry');
hero.x=270;hero.y=-100;hero.ground=true;hero.vx=0;down('KeyD');run(50);up('KeyD');ok(hero.x===290,'no bypass below opening '+hero.x);
hero.x=320;hero.y=300;hero.vx=0;hero.ground=true;down('KeyD');run(70);up('KeyD');ok(hero.y===300,'walk on roof');
toggle();
path=scene(280,0,440,80,'pipe');items.push({t:'earth',x:100,y:-20,w:200,h:20});hero.y=0;down('KeyD');run(140);up('KeyD');ok(hero.x>345&&hero.crouch,'low entrance '+[hero.x,hero.y]);
toggle();
path=scene(280,0,440,120);toggle();Object.assign(path,{nodes:[{x:200,y:-120},{x:200,y:340}],widths:[120]});toggle();hero.x=480;hero.y=310;hero.ground=false;run(130);ok(hero.ground&&hero.y===-120,'vertical fall '+hero.y);
down('KeyW');run(40);up('KeyW');ok(hero.y===-120,'no automatic climb');
down('Space');run(60);up('Space');ok(hero.y>20,'jump up from bottom');toggle();
path=scene(280,0,440,140);toggle();let block=items.find(o=>o.t==='earth'&&o.x===300);items.splice(items.indexOf(block),1);toggle();hero.x=450;hero.y=0;hero.ground=false;run(72);ok(hero.y===0&&hero.ground,'suspended tunnel supports Jimmy');toggle()
`,env)






env.sample=fs.readFileSync('outputs/tunnels.json','utf8');
vm.runInContext(`
restore(sample);panel();toggle();hero.x=1230;hero.y=0;hero.ground=true;down('KeyW');run(202);up('KeyW');ok(hero.y>200,'ladder through open junction '+hero.y);
hero.x=1230;hero.y=290;hero.ladder=null;hero.ground=false;hero.vy=0;run(116);ok(hero.ground&&hero.y<1,'fall through junction '+hero.y);toggle();
$('empty').onclick();let w=put('wall',320,0);w.w=240;w.h=320;w.material='glass';let o=put('tunnel',320,0);
let enemy=put('enemy',220,0);enemy.facing=1;enemy.right=490;enemy.left=0;enemy.vision=0;
toggle();hero.x=110;hero.y=0;let barrel={t:'barrel',material:'metal',x:200,y:45,w:40,h:60,flying:true,vx:1100,vy:85,angle:0,hits:new Set()};barrels.push(barrel);let g=guards[0];g.y=320;
run(45);ok(barrel.x>560&&!broken.has(w),'throw through opening in glass');init();g=guards[0];run(700);ok(g.x>560,'guard walks through '+g.x);
`,env)



