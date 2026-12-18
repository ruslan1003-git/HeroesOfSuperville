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
let g=put('generator',60,0),b=put('generator',460,0);
b.enabled=false;
choose('cable');click(90,40);click(90,250);click(490,250);click(490,40);
let w=sel;toggle(true);
function cut(){damageWires(new Set(),part=>part.x>=278&&part.x<299);return wireWear.get(w).cut}
let c=cut(),[left,right]=c.ends;
let tip=end=>end.points.at(-1),pt0=JSON.stringify(c);
ok(left.live&&!right.live,'A live, B off');
step(8);ok(JSON.stringify(c)===pt0,'frozen on pause');
down('KeyN');ok(JSON.stringify(c)!==pt0,'frame advances chains');down('KeyP');
hero.x=850;
let xs=[],rs=[];for(let i=0;i<200;i++){step(1);xs.push(tip(left).x);rs.push(tip(right).x)}
ok(Math.min(...xs)<75&&Math.max(...rs)>505,'swing both ways');
ok(left.points[0].x===100&&right.points[0].x===500&&left.points[0].y===260,'fixed nearest supports');
step(460);ok(Math.abs(tip(left).x-100)<30&&Math.abs(tip(right).x-500)<30,'hang '+JSON.stringify([tip(left).x,tip(right).x]));
let h=hero;h.x=tip(right).x;h.y=tip(right).y-40;
tickLooseWires(.001);ok(h.hp===5,'safe end harmless');
let e=patrol({x:tip(left).x-20,y:tip(left).y-50,range:0,vision:0});guards.push(e);
h.x=tip(left).x;h.y=e.y;tickLooseWires(.001);
ok(h.hp===4&&e.hp===2&&e.down>0&&h.shockUntil>clock,'both shocked');
tickLooseWires(.001);ok(h.hp===4&&e.hp===2,'damage cooldown');
switches.set(b,true);rebuildPower();ok(left.live&&right.live,'both live');
switches.set(g,false);rebuildPower();ok(!left.live&&right.live,'reversed');
destroySource(b);ok(!right.live&&!left.live,'all off');
clock+=1;tickLooseWires(.008);ok(h.hp===4&&e.hp===2,'no shock after power loss');
init();ok(!wireWear.size&&powered(w),'reset');
`,env)

env.sample=fs.readFileSync('outputs/shock.json','utf8');
vm.runInContext(`
toggle();restore(sample);toggle();step(2);
let target=pt(340,60);canvas.onpointerdown(target);step(26);
ok(wireWear.size===1,'sample punch');
step(35);console.log(hero.hp,guards[0].hp);
ok(hero.hp<5&&guards[0].hp<3,'both actors hit in sample');
`,env)
