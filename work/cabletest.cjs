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
let g=put('generator',60,0),fan=put('consumer',760,0),bulb=put('lamp',600,320);
choose('cable');click(90,40);click(160,220);click(560,220);click(790,40);
let w=sel;ok(w.t==='cable'&&w.points.length===2&&powered(fan),'multipoint');
let mid=nearWire(w,{x:360,y:188});ok(mid.d<.2,'sag '+mid.y);
canvas.onpointerdown({...pt(mid.x,mid.y),shiftKey:true});canvas.onpointerup(pt(mid.x,mid.y));let box=sel;ok(box.t==='junction'&&powered(box)&&powered(fan),'junction');
choose('cable');click(mid.x,mid.y);click(640,330);ok(powered(bulb),'branch');draw();
let branch=sel;branch.material='armored';branch.elasticity=5;panel();
let saved=state();restore(saved);panel();box=items.find(a=>a.t==='junction');fan=items.find(a=>a.t==='consumer');bulb=items.find(a=>a.t==='lamp');branch=items.find(a=>a.t==='cable'&&a.material==='armored');ok(powered(fan)&&powered(bulb)&&wireStrength(branch)===10&&branch.elasticity===5,'save');
toggle();let q=wireCurve(branch)[5],obj={};
for(let i=0;i<15;i++)hitSources(q.x-3,q.y-3,6,6,obj);
ok(wireHealth(branch)===9,'no repeated hits');
for(let i=0;i<9;i++)hitSources(q.x-3,q.y-3,6,6,{});
ok(!powered(bulb)&&powered(fan)&&!wireHealth(branch),'independent outage');draw();
init();ok(powered(bulb)&&wireHealth(branch)===10,'reset');toggle();
choose('cable');click(120,400);click(280,400);click(540,420);down('Enter');ok(sel.t==='cable'&&sel.points.length===1,'free finish');
$('empty').onclick();choose('cable');click(80,240);click(480,240);down('Enter');w=sel;
toggle();hero.x=280;down('ShiftLeft');down('Space');step(28);ok(hero.ledge===w,'grab '+hero.y);
let y=hero.y;step(15);ok(hero.ledge===w&&hero.y<100,'weight '+hero.y);
down('KeyD');step(12);up('KeyD');ok(hero.x>295,'traverse');
up('ShiftLeft');step(5);ok(!hero.ledge,'release');step(80);ok(Math.abs(spanSag(w,0,w.a,w.b)-32)<1,'spring return');
toggle();w.visible=false;toggle();hero.x=280;down('ShiftLeft');down('Space');step(35);ok(!hero.ledge,'hidden no grip');hitSources(260,180,40,60,{});ok(wireHealth(w)===1,'hidden safe');
toggle();w.visible=true;w.a.y=w.b.y=88;w.material='armored';toggle();hero.x=280;
function punch(){canvas.onpointerdown(pt(hero.x+260,54));step(24)}
punch();ok(wireHealth(w)===9,'punch once '+wireHealth(w));for(let i=0;i<9;i++)punch();ok(wireHealth(w)===0,'ten punches');
toggle();w.material='copper';toggle();hero.x=280;punch();ok(!wireHealth(w),'copper');
`,env)
env.sample=fs.readFileSync('outputs/cables.json','utf8');
vm.runInContext(`
toggle();restore(sample);panel();toggle();
ok(items.filter(powerDevice).every(powered),'demo supply');
let [copper,armored,feed,hidden]=items.filter(a=>a.t==='cable'),[mainLight,backup]=items.filter(o=>o.t==='lamp');
copper.background=true;down('ShiftLeft');down('Space');step(28);ok(hero.ledge!==copper&&powered(mainLight),'background powered without grip');up('Space');up('ShiftLeft');copper.background=false;init();down('ShiftLeft');down('Space');step(28);ok(hero.ledge===copper,'demo grab');
damageWires(new Set(),part=>part.x>160&&part.x<210);
ok(!hero.ledge&&!powered(mainLight)&&powered(backup)&&powered(hidden),'cut on grip and isolated hidden supply');
init();barrels.push({x:810,y:210,vx:540,vy:0,w:40,h:60,flying:true,hits:new Set(),material:'metal',angle:0});step(12);ok(wireHealth(armored)===9,'actual thrown barrel');
toggle();choose('select');let xy=wireCurve(copper)[3];canvas.onpointerdown({...pt(xy.x,xy.y),shiftKey:false});canvas.onpointerup(pt(xy.x,xy.y));ok(sel===copper,'select span');
let checkbox=$('props').children.find(e=>e.children?.[0]?.type==='checkbox').children[0];checkbox.checked=false;checkbox.onchange();ok(!copper.visible&&powered(copper),'checkbox');
`,env)


