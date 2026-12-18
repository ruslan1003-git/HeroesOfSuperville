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
function shot(jimmy,speed,material='metal',distance=60,sign=1,carry=false){
 let [b,e]=scene(),a=jimmy?hero:e;
 if(carry)hero.carry={t:'barrel',material:'metal'};
 let x=a.x;
 let wall={t:'wall',x:x+sign*distance-(sign<0?40:0),y:0,w:40,h:240,material:'concrete'};
 items.push(wall);b.x=x-sign*37;b.vx=speed*sign;b.material=material;
 barrelTick(.008);
 let startHP=a.hp,v=a.vx;
 ok(a.recoil&&v*sign>0,'impulse '+[jimmy,v]);
 ok(Math.abs(v*actorMass(a)+b.vx*barrelMass(b)-sign*speed*barrelMass(b))<.01,'momentum');
 for(let i=0;i<100&&a.recoil;i++)update(.008);
 let loss=startHP-a.hp;
 ok((a.x-x)*sign>0&&!a.recoil,'recoil ends '+[a.x,x]);
 let final=a.hp;step(5);ok(a.hp===final,'no repeated damage');
 items.pop();return {loss,v}
}
for(let jimmy of [true,false]){
 let fast=shot(jimmy,1100),slow=shot(jimmy,550,'metal',35,-1),light=shot(jimmy,1100,'wood',35),far=shot(jimmy,1100,'metal',200);
 ok(fast.loss===3&&slow.loss===1&&light.loss===1&&far.loss<fast.loss,'wall speed '+[fast.loss,slow.loss,light.loss,far.loss]);
 ok(shot(jimmy,290,'metal',20).loss===0,'low speed');
}
ok(shot(true,1100,'metal',60,1,true).v===556.875,'carried weight');
let [b,e]=scene();b.x=hero.x;b.y=94;b.vx=0;b.vy=-800;barrelTick(.008);ok(hero.vy<0&&hero.vx===0,'vertical momentum');
[b,e]=scene();let wall={t:'wall',x:230,y:0,w:40,h:200,material:'concrete'};items.push(wall);hero.hp=5;
for(let i=0;i<25&&hero.hp>0;i++)update(.008);
ok(hero.hp===5&&notice.includes('стену'),'fatal wall '+notice);
items.pop();
[b,e]=scene();b.dead=true;items.push(wall);hero.vx=800;horizontal(hero,255,items,doors,800);ok(hero.hp===10,'ordinary movement');
`,env)


