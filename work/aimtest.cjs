const fs=require('fs'),vm=require('vm');let s=fs.readFileSync('work/ed.js','utf8');
let grad={addColorStop(){}};let ctx=new Proxy({}, {get(o,k){if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>grad;return o[k]||(()=>({width:20}))},set(o,k,v){o[k]=v;return true}});
let el=()=>({children:[],dataset:{},classList:{toggle(){}},style:{},append(){},replaceChildren(){},getContext:()=>ctx,getBoundingClientRect:()=>({width:1120,height:580,left:0,top:0}),setPointerCapture(){}});
let els={},env={document:{body:el(),getElementById:k=>els[k]??=el(),createElement:el},localStorage:{setItem(){}},addEventListener(){},requestAnimationFrame(){},Path2D:class{},Math,console};
env.location={pathname:'editor.html',hash:''};env.document.querySelector=el;
Object.assign(env,{TextEncoder,TextDecoder,atob,btoa,alert:x=>{throw Error(x)}});env.document.documentElement={outerHTML:fs.readFileSync('outputs/editor.html','utf8')};els.view=el();els.view.focus=()=>{};
vm.createContext(env);vm.runInContext(s,env);
vm.runInContext(`
function ok(b,n){if(!b)throw Error(n); console.log(n)}
function step(n){while(n--)update(.008);draw()}
$('empty').onclick();
items.push({t:'enemy',x:820,y:0,vision:0,range:0,w:40,h:100},{t:'barrel',x:650,y:0,w:40,h:60,material:'metal'});
toggle();
hero.y=1800;hero.ground=false;step(155);ok(hero.vy===-1500,'cap '+hero.vy);step(180);ok(hero.hp===1,'hp '+hero.hp);
for(let speed of [1199,1200]){hero.hp=5;hero.vy=-speed;hero.ground=false;hero.y=-.2;vertical(hero,.5);ok(hero.hp===(speed===1199?5:4),'threshold '+speed+' hp '+hero.hp)}
init();canvas.onpointermove({clientX:50,clientY:100});keys.add('KeyD');step(25);ok(hero.face===-1&&hero.vx>0,'backpedal');
function click(x){canvas.onpointerdown({button:0,clientX:x,clientY:200});step(1)}
click(900);ok(hero.face===1&&hero.attack>0,'attack '+hero.face+' '+hero.attack);
init();hero.carry=barrels[0];click(50);ok(barrels[0].vx<0,'barrel');
init();hero.body=guards[0];hero.body.held=true;hero.body.wake=10;click(900);ok(guards[0].vx>0,'body');
`,env)
vm.runInContext(`
keys.clear();
for(let side of [-1,1]){
init();let e=guards[0];e.x=hero.x+side*45;e.y=hero.y;let hp=e.hp;click(50);step(13);ok(side<0?e.hp<hp:e.hp===hp,'hit side '+side+' '+hp+' -> '+e.hp)
}
`,env)
vm.runInContext(`
for(let [x,y] of [[0,1],[0,-1],[1,1],[-1,-1],[-1,1],[1,-1],[1,0],[-1,0]]){
 init();hero.y=180;hero.ground=false;pan=180;
 let event={button:0,clientX:(hero.x-cam)*zoom+70*x,clientY:base-54*zoom-70*y};
 canvas.onpointermove(event);aim(hero);draw();
 let d=direction(hero),len=Math.hypot(x,y);
 ok(Math.abs(d.x-x/len)<1e-6&&Math.abs(d.y-y/len)<1e-6,'aim '+x+','+y);
 for(let sign of [1,-1]){let box={x:hero.x+45*d.x*sign-3,y:hero.y+54+45*d.y*sign-3,w:6,h:6};if(inStrike(hero,box,52)!==(sign===1))throw Error('hitbox')}
 hero.carry=barrels[0];canvas.onpointerdown(event);aim(hero);hands(hero);
 if(Math.abs(barrels[0].vx-1100*d.x)>.01||Math.abs(barrels[0].vy-1100*d.y)>.01)throw Error('barrel vector')
 hero.body=guards[0];hero.body.held=true;canvas.onpointerdown(event);aim(hero);hands(hero);
 if(Math.abs(guards[0].vx-1070*d.x)>.01||Math.abs(guards[0].vy-1070*d.y)>.01)throw Error('guard vector')
}
for(let y of [100,0]){
 init();let e=guards[0];e.x=hero.x+(y?0:45);e.y=y;
 canvas.onpointerdown({button:0,clientX:340,clientY:base-170});step(12);
 ok(e.hp===(y?2:3),'vertical punch '+y+' hp '+e.hp)
}
`,env)


