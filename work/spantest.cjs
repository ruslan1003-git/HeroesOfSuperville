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
choose('cable');click(120,200);click(320,200);click(520,200);down('Enter');up('Enter');let w=sel;
click(420,184);draw();ok(sel===w&&selectedSpan.index===1&&!items.some(o=>o.t==='junction'),'span 2');
click(220,184);ok(selectedSpan.index===0,'span 1');
click(320,200);ok(!items.some(o=>o.t==='junction'),'bend click');
let checkbox=label=>$('props').children.find(e=>e.children?.includes(label)).children[0];
let bg=checkbox(' Фон');bg.checked=true;bg.onchange();ok(w.background&&w.visible,'background checkbox');
canvas.onpointerdown({...pt(320,200),shiftKey:true});canvas.onpointerup(pt(320,200));ok(sel.t==='junction'&&items.filter(o=>o.t==='cable'&&o.background).length===2,'shift bend');
restore(state());w=items.find(o=>o.t==='cable');toggle();hitSources(210,172,20,24,{});ok(w.background&&wireHealth(w)===1,'projectile immunity');
strikeSources({x:180,y:134,face:1,attack:.2,age:.14,kind:'punch'});ok(!wireHealth(w),'direct punch');toggle();
function doorTest(upper,sign,type='door'){
 $('empty').onclick();let d=put(type,220,0);d.material='metal';toggle();step(5);
 let door=doors[0];hero.x=door.x-54;hero.y=door.y;hero.ground=true;
 if(upper)down('ShiftLeft');canvas.onpointerdown(pt(hero.x+sign*140,54));step(1);
 ok(hero.attack&&door.state==='closed','windup '+hero.kind);up('ShiftLeft');step(14);
 ok((door.state==='broken')===(upper&&sign===1),'contact '+upper+' '+sign+' '+type+' '+door.state);
 if(door.state==='broken')ok(debris.filter(b=>b.metal).length===1,'single metal door');toggle()
}
doorTest(true,1);doorTest(false,1);doorTest(true,-1);doorTest(true,1,'portal');

$('empty').onclick();let lift=put('lift',240,0);Object.assign(lift,{mode:'rope',shaft:true,side:-1,stops:[{x:0,y:200}]});setupLift(lift);toggle();step(4);
let l=lifts[0];hero.x=l.x-54;hero.y=0;hero.ground=true;l.cab[-1].open=l.gates[0].open=0;
down('ShiftLeft');canvas.onpointerdown(pt(l.x+50,54));step(1);up('ShiftLeft');
ok(!l.cab[-1].broken&&!l.gates[0].broken,'gate windup');step(14);
ok(l.cab[-1].broken&&l.gates[0].broken&&debris.filter(b=>b.metal).length===1,'paired lift gates');
`,env)
