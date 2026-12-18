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
put('barrel',240,0);put('barrel',360,0);put('barrel',480,0);put('enemy',600,0);toggle();
let [a,b,c]=barrels,e=guards[0];
function resetPair(v,w,kind='barrel'){
 Object.assign(a,{material:'metal',x:200,y:40,vx:v,vy:0,dead:false,flying:true,hits:new Set(),wireHits:new Set()});
 Object.assign(b,{material:'metal',x:241,y:40,vx:w,vy:0,dead:false,flying:!!w,t:kind,hits:new Set(),wireHits:new Set()});
 c.dead=true;e.x=700;e.hp=0;e.flight=false
}
function near(x,y){return Math.abs(x-y)<.00001}
resetPair(0,0);a.y=100;a.vy=-500;b.y=0;b.x=a.x;step(100);ok(a.y===60&&b.y===0,"stack "+[a.y,b.y]);resetPair(600,0);transferMomentum(.008);ok(near(a.vx,195)&&near(b.vx,405)&&b.flying,'equal masses');
transferMomentum(.008);ok(near(b.vx,405),'no duplicate');
resetPair(600,-200,'hatch');transferMomentum(.008);ok(near(a.vx*1.5+b.vx,700)&&near(b.vx,448),'moving hatch, momentum conservation');
resetPair(600,300);transferMomentum(.008);ok(near(b.vx,502.5),'catch up');
resetPair(600,600);transferMomentum(.008);ok(b.vx===600&&a.vx===600,'same direction');
resetPair(-600,300);transferMomentum(.008);ok(a.vx===-600&&b.vx===300,'separating');
resetPair(600,0);a.material='wood';transferMomentum(.008);ok(a.dead&&near(b.vx,202.5),'light barrel breaks after transfer');
resetPair(600,0);b.material='wood';transferMomentum(.008);ok(b.dead&&near(a.vx,397.5),'wood target');
resetPair(10,20);a.y=101;a.vy=-500;b.vy=100;b.x=200;b.flying=true;transferMomentum(.008);ok(a.vx===10&&b.vx===20&&near(b.vy,-305)&&near(a.vy,-95),'vertical impact');
resetPair(600,0);b.dead=true;e.x=250;e.y=40;e.vy=0;transferMomentum(.008);ok(e.flight&&near(e.vx,486),'barrel vs guard');
resetPair(0,0);a.dead=true;e.x=191;e.y=40;e.vy=0;e.flight=true;e.vx=600;transferMomentum(.008);ok(b.flying&&near(b.vx,324),'guard vs barrel');
resetPair(900,0);a.y=b.y=0;Object.assign(c,{x:330,y:0,material:'metal',dead:false,vx:0,vy:0,flying:false});step(12);ok(c.x>330&&c.flying,'ground chain '+[a.x,b.x,c.x]);step(90);ok(!c.flying&&!a.flying&&!b.flying,'friction stops all');
`,env)

