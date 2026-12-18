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
let g=put('generator',60,0),fan=put('consumer',440,0),lamp=put('lamp',180,260),other=put('lamp',540,240),box=put('junction',180,40);
ok(!isSwitch(box),'default passive');
let cb=$('props').children.find(e=>e.children?.[0]?.type==='checkbox').children[0];cb.checked=true;cb.onchange();ok(isSwitch(box),'checkbox');
makeCable(port(g),port(box));makeCable(port(box),port(fan));makeCable(port(box),port(lamp));makeCable(port(g),port(other));
restore(state());panel();box=items.find(isSwitch);ok(box,'restored');let devices=items.filter(powerDevice);[g,fan,lamp,other]=devices;
toggle();step(2);ok(devices.every(powered),'starts on');
function pressE(){down('KeyE');step(1);up('KeyE')}
pressE();ok(!powered(fan)&&!powered(lamp)&&powered(other)&&powered(g)&&!powered(box),'only downstream disconnected');
ok(items.filter(o=>o.t==='cable').map(o=>powered(o)).join()==='true,false,false,true','upstream stays live');
pressE();ok(devices.every(powered),'reconnected');
pressE();init();ok(devices.every(powered),'reset');toggle();box.isSwitch=false;toggle();pressE();ok(devices.every(powered),'passive junction unchanged');
`,env)
