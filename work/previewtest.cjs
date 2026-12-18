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
cam=185;pan=42;zoom=.65;$('preview').onclick();
ok(viewing&&paused&&playing&&cam===185&&pan===42&&zoom===.65,'preview');
let freeze=()=>JSON.stringify([clock,hero,guards,debris,particles,doors,barrels,lifts]);
let before=freeze();
down('ArrowRight');down('ArrowUp');down('KeyD');down('Space');canvas.onpointerdown(mouse(500,500));step(15);up('ArrowRight');up('ArrowUp');
ok(cam>185&&pan>42&&before===freeze()&&!keys.size&&!edges.size,'pause + arrows');
let cx=cam,cy=pan;canvas.onpointerdown(mouse(300,300,2));canvas.onpointermove(mouse(150,250));canvas.onpointerup();ok(cam>cx&&pan<cy,'pan mouse');
canvas.onwheel({...mouse(150,250),deltaY:-1});ok(zoom>.65,'zoom');
down('KeyC');ok(Math.abs((hero.x-cam)*zoom-W/2)<.01,'center');
cx=cam;cy=pan;down('KeyP');step(8);ok(!paused&&clock>0&&cam===cx&&pan===cy&&!hero.attack,'play independent');
down('KeyD');step(10);up('KeyD');$('pauseView').onclick();before=freeze();step(30);ok(paused&&before===freeze(),'mid step pause');
down('Escape');ok(!viewing&&!paused&&!playing&&cam===185&&pan===42&&zoom===.65,'restore editor');
$('empty').onclick();let roof={x:240,y:80,w:160,h:20,t:'wall',material:'concrete',platform:false,grip:'none'};items.push(roof);toggle();ok(!paused&&!viewing,'normal test');
down('KeyD');down('KeyS');step(60);up('KeyS');step(10);ok(hero.x>250&&hero.crouch,'stay low '+hero.x);
down('ShiftLeft');down('Space');step(12);ok(hero.crouch&&!hero.run&&hero.y===0,'no stand, jump or run');up('ShiftLeft');up('Space');step(120);ok(!hero.crouch&&hero.x>410,'stand outside');
init();Object.assign(hero,{x:300,slide:1,vx:260});step(1);ok(hero.crouch&&!hero.slide,'slide to crouch');
roof.platform=true;step(1);ok(!hero.crouch,'one-way ignored');roof.platform=false;roof.rotation=4;step(1);ok(hero.crouch,'slope');roof.rotation=0;roof.y=105;step(1);ok(!hero.crouch,'exact fit');
roof.y=80;roof.x=120;init();ok(hero.crouch,'spawn in passage');broken.add(roof);step(1);ok(!hero.crouch,'broken roof');
`,env)
