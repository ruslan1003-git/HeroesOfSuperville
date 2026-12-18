const fs=require('fs'),vm=require('vm');let s=fs.readFileSync('work/'+'ed'+'.js','utf8');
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
for(let k of [.3,-.3,.02])for(let embed of [false,true]){
 $('empty').onclick();
 if(embed){let block=put('earth',300,0);Object.assign(block,{x:300,y:0,w:800,h:1100})}
 let t=put('tunnel',200,400);Object.assign(t,{nodes:[{x:0,y:70},{x:1000,y:70+k*1000}],widths:[140],x:200,y:400});
 toggle();
 let walls=openings(items).lining;
 ok(walls.length===2,'pair');
 let mid=x=>470+(x-200)*k, floor=x=>mid(x)-70*Math.hypot(1,k),roof=x=>mid(x)+70*Math.hypot(1,k);
 let blocks=geometry(items).filter(o=>o.cut);ok(blocks.length===0,'terrain '+blocks.length);
 Object.assign(hero,{x:470,y:floor(470)+15,vy:0,ground:false});
 run(40);ok(hero.ground&&Math.abs(hero.y-floor(hero.x))<.00001,'landing');
 down('KeyD');run(200);up('KeyD');run(30);
 ok(hero.x>770&&hero.ground&&Math.abs(hero.y-floor(hero.x))<.00001,'slope '+[hero.x,hero.y]);
 down('Space');run(12);up('Space');ok(hero.y>floor(hero.x)+10&&hero.y<=roof(hero.x)-105+.0001&&hero.vy<=0,'jump '+hero.y);
 run(45);
 let blockers=geometry(items).filter(solid);
 ok(beamFraction({x:400,y:mid(400)},{x:1000,y:mid(1000)},blockers)===1,'sight');
 ok(beamFraction({x:500,y:mid(500)},{x:500,y:mid(500)+180},blockers)<.5,'roof shade');
 let b={t:'barrel',material:'metal',x:600,y:floor(600)+30,w:40,h:60,flying:false,vx:0,vy:0,angle:0,hits:new Set()};barrels.push(b);
 run(60);ok(Math.abs(b.y-floor(b.x))<.001,'barrel '+b.y);
 for(let dir of [1,-1]){
  Object.assign(hero,{slide:1,ground:true,vx:dir*300});moveJimmy(hero,dir,.008,false);
  ok((Math.abs(hero.vx)-300)*dir*k<0,'slide '+hero.vx);
  hero.y=floor(hero.x)
 }
 toggle()
}
`,env)


