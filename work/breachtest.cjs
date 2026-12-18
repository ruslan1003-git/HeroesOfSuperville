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
put('barrel',100,0);put('enemy',600,0);toggle();
function scene(){
 init();let e=guards[0],b=barrels[0];Object.assign(e,{hp:10,x:620,y:0,ground:true,range:0,vision:0});
 Object.assign(hero,{hp:10,x:180,y:0,ground:true});
 Object.assign(b,{material:'metal',x:120,y:25,vx:1100,vy:0,flying:true,hits:new Set()});return [b,e]
}
function fire(material,speed,jimmy=true,sign=1,flight=false,height=240){
 let [b,e]=scene();b.dead=true;let a=jimmy?hero:e;
 Object.assign(a,{recoil:!flight,flight,vx:speed*sign,ground:false,y:50,vy:0,walkVx:0});
 let x=a.x,wall={t:'wall',material,x:x+(sign>0?13:-33),w:20,y:0,h:height};items.push(wall);
 viewing=true;
 function tick(){if(flight)thrownTick(a,.008);else recoilTick(a,.008);surfaceTick(.008)}
 tick();let after=Math.abs(a.vx),peak=shownLoads.get(wall)?.peak;
 let hole=metalState.get(wall)?.holes[0],pass=broken.has(wall)||!!hole;
 ok(near(peak,(speed/140)**2),'load '+material+' '+peak);
 if(pass){
  ok(after>0&&after<speed,'residual speed '+after);
  for(let i=0;i<14;i++)tick();
  ok((a.x-x)*sign>43,'passed '+material+' '+a.x);
  if(hole)ok(hole[1]-hole[0]===120&&metalState.get(wall).parts.length,'local metal hole')
 }else ok(!after&&a.x===x+sign*3&&a.hp===10-Math.floor(speed/250),'stopped '+material);
 items.pop();viewing=false;return {pass,after}
}
function near(a,b){return Math.abs(a-b)<.00001}
for(let jimmy of [true,false]){
 let g=fire('glass',850,jimmy),w=fire('wood',850,jimmy,-1);
 ok(g.pass&&w.pass&&g.after>w.after,'material resistance');
 ok(!fire('concrete',850,jimmy).pass,'concrete');
 ok(!fire('wood',510,jimmy).pass,'slow');
 ok(fire('metal',1150,jimmy,-1).pass,'metal');
}
ok(fire('glass',850,false,1,true).pass,'thrown guard');
ok(!fire('glass',450,false,1,true,100).pass,'thick glass stops guard');
let [b,e]=scene();b.dead=true;Object.assign(hero,{vx:1100,recoil:true,y:50});
let walls=['reinforced','wood','glass'].map((material,i)=>({t:'wall',x:300-i*50,y:0,w:20,h:240,material}));
items.push(...walls);
for(let i=0;i<30;i++)update(.008);
ok(broken.has(walls[1])&&broken.has(walls[2])&&!broken.has(walls[0])&&hero.x===290,'two walls and stop '+hero.x);
items.splice(-3);
for(let jimmy of [true,false]){
 let [barrel,guard]=scene(),a=jimmy?hero:guard,start=a.x;
 let wall={t:'wall',x:start+44,y:0,w:20,h:260,material:'wood'};
 items.push(wall);barrel.x=start-39;barrel.vy=30;
 update(.008);ok(a.recoil&&a.hp===6,'barrel hits actor');
 let vx=a.vx;
 for(let i=0;i<22;i++)update(.008);
 ok(broken.has(wall)&&a.x>wall.x+wall.w&&a.vx>0&&a.vx<vx,'full chain '+[jimmy,a.x,a.vx]);
 init();ok(!broken.has(wall),'reset');items.pop()
}
`,env)

