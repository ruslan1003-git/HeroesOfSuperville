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
let t=put('tunnel',200,160);
Object.assign(t,{nodes:[{x:0,y:70},{x:720,y:70}],widths:[140],x:200,y:160});
let ground=put('earth',300,0);Object.assign(ground,{x:300,y:0,w:550,h:520});
let w=put('wall',520,20);Object.assign(w,{x:520,y:20,w:80,h:355,rotation:18,material:'glass'});
let stairs=put('stairs',320,160);let car=put('lift',640,200);car.mode='rope';car.stops=[{x:0,y:420}];setupLift(car);
toggle();Object.assign(hero,{x:240,y:160,ground:true});down('KeyD');
for(let i=0;i<460&&hero.x<880;i++)update(.008);
up('KeyD');ok(hero.x>870&&hero.y===160&&hero.ground,'walk through mixed scene '+[hero.x,hero.y]);
ok(geometry(items).includes(ground)&&geometry(items).includes(w)&&!broken.has(w),'original terrain and tilted glass intact');
ok(beamFraction({x:255,y:220},{x:900,y:220},geometry(items).filter(solid))===1,'clear inside');
ok(beamFraction({x:255,y:400},{x:900,y:400},geometry(items).filter(solid))<.1,'solid outside');
`,env)
