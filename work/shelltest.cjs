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
function run(n){while(n--)update(.008)}
for(let kind of ['shaft','pipe','tunnel']){
 $('empty').onclick();let o=put('tunnel',300,180);
 Object.assign(o,{x:300,y:180,w:500,h:140,kind,nodes:[{x:0,y:70},{x:500,y:70}],widths:[140]});
 toggle();Object.assign(hero,{x:420,y:190,vy:0,ground:false});run(30);ok(hero.ground&&hero.y===180,kind+' floor '+hero.y);
 down('Space');run(13);up('Space');ok(hero.y>180&&hero.y<=215&&hero.vy<=0,kind+' ceiling '+hero.y);
 run(45);ok(hero.ground&&hero.y===180,'land');
 for(let sign of [1,-1]){
 let key=sign===1?'KeyD':'KeyA';
 Object.assign(hero,{x:sign===1?288:812,y:190,vy:0,vx:sign*215,ground:false});down(key);run(36);up(key);
 ok(hero.ground&&hero.y===180&&hero.x>300&&hero.x<800,'enter '+sign+' '+[hero.x,hero.y]);
 hero.x=sign===1?784:316;down(key);run(47);up(key);ok(hero.y<180,'exit '+sign)
 }
 Object.assign(hero,{x:420,y:350,vy:0,ground:false});run(40);ok(hero.y===330,'roof');toggle()
}
$('empty').onclick();let gen=put('generator',60,0),o=put('lift',460,0);
Object.assign(o,{mode:'rope',speed:100,pause:0,shaft:true,stops:[{x:0,y:200},{x:0,y:400}]});setupLift(o);
makeCable(port(gen),port(o));sel.visible=false;toggle();let l=lifts[0];
Object.assign(hero,{x:530,y:220,ground:false,vy:0});down('ShiftLeft');run(2);
ok(hero.ledge===l,'catch '+[hero.x,hero.y,l.anchor]);draw();
down('KeyW');run(40);up('KeyW');ok(hero.y>250,'climb');down('KeyS');run(25);up('KeyS');ok(hero.y<245,'descend');
let y0=hero.y;callLift(l,1);run(80);ok(hero.y>y0&&hero.ledge===l,'moving rope '+[l.y,hero.y]);
cutCable(l,hero.ropeHand-30);run(100);ok(l.landed&&hero.ledge===l,'hold after cut below');up('ShiftLeft');run(1);ok(!hero.ledge,'release');
Object.assign(hero,{x:530,y:385,vy:0,grace:0});down('ShiftLeft');run(2);ok(hero.ledge===l,'catch broken rope');down('Space');run(1);up('Space');ok(!hero.ledge&&hero.vy>0,'jump off');up('ShiftLeft');
init();l=lifts[0];Object.assign(hero,{x:530,y:220,ground:false,vy:0});down('ShiftLeft');run(2);cutCable(l,hero.ropeHand+20);run(3);ok(!hero.ledge&&hero.vy<0,'cut above');
`,env)
