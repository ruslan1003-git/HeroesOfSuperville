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
function cable(x,y,a,b){choose('cable');click(x,y);canvas.onpointermove(pt(a,b));draw();click(a,b);if(tool==='cable')down('Enter');return sel}
let gen=put('generator',220,0),fan=put('consumer',440,0),lamp=put('lamp',280,240),rail=put('lift',640,0);
rail.stops=[{x:0,y:200}];rail.pause=0;choose('select');sel=null;
let rope=put('lift',900,0);rope.mode='rope';rope.stops=[{x:0,y:200}];setupLift(rope);choose('select');sel=null;
toggle();step(20);ok(lifts[0].y===0&&!powered(lifts[1]),'no free power');callLift(lifts[1],1);ok(!lifts[1].queue.length,'reject call');toggle();
let cable1=cable(250,40,360,140);ok(cable1.t==='cable'&&powered(cable1),'wire from source');
cable(360,140,470,40);cable(320,250,360,140);cable(360,140,port(rail).x,port(rail).y);
choose('cable');canvas.onpointerdown(pt(360,140));canvas.onpointerup(pt(port(rope).x,port(rope).y));draw();
ok([lamp,fan,rail,rope].every(powered),'branched supply and drag');
ok(statusOf(cable1)==='Под напряжением'&&statusOf(fan)==='Работает','statuses');
click(320,250);ok(sel===lamp,'lamp selected');
canvas.onpointerdown(pt(440,-40));canvas.onpointermove(pt(510,40));canvas.onpointerup(pt(510,40));ok(lamp.range===200&&lamp.beam===380,'beam handles '+lamp.range+' '+lamp.beam);
lamp.rotation=90;let q=beamPoint(lamp,0);ok(q.x===110&&Math.abs(q.y-250)<.01,'rotated lamp');
ok(beamFraction({x:0,y:200},{x:0,y:0},[{x:-100,y:80,h:20,w:200}])===.5,'lighting occlusion');
lamp.rotation=0;let saved=state();restore(saved);panel();gen=items.find(a=>a.t==='generator');fan=items.find(a=>a.t==='consumer');lamp=items.find(a=>a.t==='lamp');ok(powered(fan)&&powered(lamp)&&lamp.beam===380,'roundtrip');
toggle();step(10);callLift(lifts[1],1);step(130);ok(lifts.every(l=>l.y>0),'both moving '+lifts.map(l=>l.y));hero.x=215;down('KeyE');step(1);up('KeyE');let yy=lifts.map(l=>l.y);step(20);ok(!powered(fan)&&!powered(lamp)&&lifts.every((l,i)=>l.y===yy[i]),'switch off and freeze');down('KeyE');step(5);up('KeyE');ok(powered(fan)&&lifts.every((l,i)=>l.y!==yy[i]),'resume');
canvas.onpointerdown(mouse(870,405));step(15);ok(damaged.has(gen)&&!powered(fan),'punch');down('KeyE');step(2);up('KeyE');ok(!powered(fan),'broken stays off');
init();ok(powered(fan),'new test restored');
barrels.push({x:190,y:12,vx:540,vy:0,w:40,h:60,flying:true,hits:new Set(),material:'metal',angle:0});step(4);ok(!powered(fan)&&damaged.has(gen),'barrel');
toggle();ok(powered(fan)&&!state().includes('damaged'),'runtime isolated');
sel=gen;remove();ok(!powered(fan),'delete source');$('undo').onclick();ok(items.some(o=>o.t==='consumer'&&powered(o)),'undo network');draw();
`,env)

vm.runInContext(`
let lamp2=items.find(a=>a.t==='lamp'),gen2=items.find(a=>a.t==='generator');
let lead=items.find(a=>a.t==='cable'&&a.a.ref===lamp2.uid);
sel=lead;panel();
let anchor=port(lamp2);
function dragTo(a,b){canvas.onpointerdown(pt(a.x,a.y));canvas.onpointermove(pt(b.x,b.y));canvas.onpointerup(pt(b.x,b.y));draw()}
dragTo(anchor,{x:540,y:240});ok(!powered(lamp2),'detached');
dragTo({x:540,y:240},anchor);ok(powered(lamp2),'reattached');
choose('select');sel=null;dragTo(anchor,{x:anchor.x+60,y:anchor.y});ok(endPoint(lead.a).x===anchor.x+60,'follows device');
gen2.enabled=false;panel();ok(!powered(lamp2),'disabled at start');
toggle(true);canvas.onpointermove(pt(250,40));draw();ok(paused&&!powered(lifts[0]),'power in preview');toggle();
ok(gamePage().includes('powerDevice')&&gamePage().includes('id="payload" content="ey'),'export');
`,env)


