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
let land=put('earth',300,160),bar=$('props');
ok(land.material==='surface','default');
let list=()=>bar.children[bar.children.indexOf('Материал')+1];
ok(list().children.map(x=>x.textContent).join()==='Камень,Почва,Поверхность','options');
let colors=[],patterns=0;ctx.fillRect=()=>colors.push(ctx.fillStyle);ctx.createPattern=()=>{patterns++;return 'rock'};
for(let value of ['surface','soil','stone']){
 let input=list();input.value=value;input.onchange();
 colors=[];paint(land);paint(land);
 ok(land.material===value&&colors.includes('#a1cf63')===(value==='surface')&&colors.includes('rock')===(value==='stone'),'paint '+value);
 restore(state());land=items.find(a=>a.y===160);ok(land.material===value,'save '+value);sel=land;panel();
}
ok(patterns===1,'texture cache');delete land.material;restore(state());ok(items.find(a=>a.y===160).material==='surface','legacy');
function point(o,sx,sy){
 let c=Math.cos(angle(o)),s=Math.sin(angle(o));
 return {x:o.x+o.w/2+(c*sx*o.w+s*sy*o.h)/2,y:o.y+o.h/2+(c*sy*o.h-s*sx*o.w)/2}
}
function resize(o,sx,sy,rot){
 sel=o;o.rotation=rot;panel();draw();
 let fixed=point(o,-sx,-sy),from=point(o,sx,sy),c=Math.cos(angle(o)),s=Math.sin(angle(o)),w=o.w,h=o.h;
 let end=pt(from.x+c*sx*40+s*sy*20,from.y+c*sy*20-s*sx*40);
 canvas.onpointerdown(pt(from.x,from.y));if(drag?.mode!=='size')throw Error('handle '+[o.t,rot,sx,sy,drag?.mode]);
 canvas.onpointermove(end);canvas.onpointerup(end);draw();let after=point(o,-sx,-sy);
 if(o.w!==w+40||o.h!==h+20||Math.hypot(fixed.x-after.x,fixed.y-after.y)>.72)throw Error('geometry '+[o.t,rot,sx,sy,o.w,o.h]);
}
for(let t of Object.keys(types).filter(t=>!['select','cable','glass','floor','platform'].includes(t))){
 $('empty').onclick();let o=put(t,420,120);resize(o,-1,-1,0);resize(o,1,-1,90);resize(o,-1,-1,37);resize(o,1,1,180);restore(state());draw();ok(true,t)
}
$('empty').onclick();let enemy=put('enemy',580,0);resize(enemy,-1,-1,0);let cx=enemy.x+enemy.w/2,cy=enemy.y;
canvas.onpointerdown(pt(cx+140,cy));canvas.onpointermove(pt(cx+200,cy));canvas.onpointerup(pt(cx+200,cy));
ok(rightOf(enemy)===200&&leftOf(enemy)===140,'patrol after resize');
toggle();step(1);ok(guards[0].spriteW===80&&guards[0].spriteH===120,'enemy size in game');
toggle();$('empty').onclick();let car=put('lift',380,140);resize(car,-1,-1,0);let floor=pathOf(car)[0];
click(floor.x+100,floor.y+200);ok(car.stops.length===1&&car.stops[0].y===200,'lift route after resize')
`,env)

