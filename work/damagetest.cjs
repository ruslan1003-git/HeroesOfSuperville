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
for(let [material,speed,loss] of [['wood',1100,1],['metal',1100,4],['metal',550,2],['metal',60,0],['hatch',1100,3]]){
 for(let jimmy of [true,false]){
  let [b,e]=scene(),a=jimmy?hero:e;
  if(material==='hatch')Object.assign(b,{t:'hatch',w:120,h:20});else b.material=material;
  b.x=a.x-b.w/2-15;b.vx=speed;barrelTick(.008);
  ok(a.hp===10-loss,material+' '+speed+(jimmy?' Jimmy ':' guard ')+a.hp);
  barrelTick(.008);ok(a.hp===10-loss,'no repeat')
 }
}
let [b,e]=scene();b.x=hero.x;b.y=94;b.vx=0;b.vy=-800;barrelTick(.008);ok(hero.hp===7,'vertical');
[b,e]=scene();b.x=hero.x;launchItem(hero,b);barrelTick(.008);ok(hero.hp===10,'thrower safe');
for(let i=0;i<6;i++)barrelTick(.008);
b.vx=-385;for(let i=0;i<14;i++)barrelTick(.008);ok(hero.hp===8,'return at reduced speed '+hero.hp);
[b,e]=scene();b.dead=true;Object.assign(e,{x:hero.x-48,y:22,vx:1070,vy:0,flight:true});thrownTick(e,.008);ok(hero.hp===7,'thrown guard');
[b,e]=scene();e.down=1;b.x=e.x-53;b.y=0;transferMomentum(.008);ok(e.hp===6,'downed guard hit');
[b,e]=scene();b.dead=true;debris.push({metal:true,x:hero.x-36,y:52,w:40,h:100,life:2,vx:530,vy:0,angle:0,spin:0});advanceDebris(.008);ok(hero.hp===7,'door');
[b,e]=scene();let wall={t:'wall',x:270,y:0,w:40,h:240,material:'concrete'};items.push(wall);b.x=hero.x;b.y=44;launchItem(hero,b);
for(let i=0;i<24;i++)barrelTick(.008);
ok(hero.hp===8&&b.vx<0,'real wall bounce '+hero.hp);items.pop();
[b,e]=scene();b.dead=true;let missile={...e,x:e.x-48,y:22,vx:1070,vy:0,flight:true};guards.push(missile);thrownTick(missile,.008);ok(e.hp===7,'guard vs guard');
[b,e]=scene();hero.hp=1;let oldHero=hero;update(.008);update(.008);update(.008);ok(hero!==oldHero&&hero.hp===5&&notice.includes('Попадание'),'fatal hit resets');
`,env)


