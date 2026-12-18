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
function moveMotor(o,dx,dy){
 let box=motorBox(o),x=box.x+36,y=box.y+18;
 canvas.onpointerdown(pt(x,y));ok(drag?.mode==='motor','grab housing');
 let end=pt(x+dx,y+dy);canvas.onpointermove(end);draw();canvas.onpointerup(end)
}
for(let mode of ['rail','rope']){
 $('empty').onclick();let gen=put('generator',80,0),lift=put('lift',420,80);
 lift.mode=mode;lift.stops=[{x:0,y:180}];lift.pause=0;setupLift(lift);
 let start=port(lift),ropeMode=mode==='rope',originY=ropeMode?422:56;draw();
 ok(start.y===originY&&start.x===464&&wireEnd(start).ref===lift.uid,'socket location '+mode);
 ok(!wireEnd({x:490,y:90}).ref,'no socket on deck');
 moveMotor(lift,120,160);ok(lift.motor.x===(ropeMode?490:610)&&lift.motor.y===(ropeMode?580:220)&&lift.x===420&&lift.stops.length===1,'move during routing');
 $('undo').onclick();lift=items.find(a=>a.t==='lift');gen=items.find(a=>a.t==='generator');ok(!lift.motor,'undo');
 choose('cable');click(110,40);click(start.x,start.y);let lead=sel;
 ok(lead.t==='cable'&&lead.b.ref===lift.uid&&powered(lift),'wire to motor');
 let saved=state();toggle();if(mode==='rope')callLift(lifts[0],1);step(110);
 ok(lifts[0].y>80&&endPoint(lead.b).y===(ropeMode?422:lifts[0].y-24),'travels with deck '+mode);
 toggle();restore(saved);panel();lift=items.find(a=>a.t==='lift');lead=items.find(a=>a.t==='cable');
 lead.b.x=490;lead.b.y=90;
 ok(powered(lift)&&endPoint(lead.b).y===originY,'legacy connection');
 moveMotor(lift,-140,ropeMode?-42:120);let m=port(lift);
 ok(m.x===(ropeMode?464:324)&&m.y===(ropeMode?380:180)&&endPoint(lead.b).x===m.x&&powered(lift),'cable follows');
 restore(state());panel();lift=items.find(a=>a.t==='lift');lead=items.find(a=>a.t==='cable');ok(port(lift).x===(ropeMode?464:324)&&powered(lift),'save');
 toggle();if(mode==='rope')callLift(lifts[0],1);step(110);
 ok(lifts[0].y>80&&endPoint(lead.b).y===(ropeMode?380:180),'stationary motor '+mode);toggle();
 sel=lift;panel();$('props').children.find(a=>a.textContent===(ropeMode?'К верхнему креплению':'Вернуть под платформу')).onclick();ok(!lift.motor&&powered(lift)&&port(lift).y===originY,'remount');
 lift.rotation=90;ok(ropeMode?port(lift).x===464:Math.abs(port(lift).x-456)<.01&&Math.abs(port(lift).y-116)<.01,'rotated');
 lift.rotation=0;moveMotor(lift,120,160);remove();ok(!lead.b.ref&&lead.b.y===(ropeMode?580:220),'delete unplug')
}
`,env)




