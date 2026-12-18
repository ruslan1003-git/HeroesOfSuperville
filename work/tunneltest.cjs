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
function pull(a,b){
 canvas.onpointerdown(pt(a.x,a.y));canvas.onpointermove(pt(b.x,b.y));draw();canvas.onpointerup(pt(b.x,b.y))
}
function option(label,value){let bar=$('props').children,input=bar[bar.indexOf(label)+1];input.value=value;input.onchange();draw()}
let t=put('tunnel',240,0);
ok(t.nodes.length===2&&t.widths[0]===120,'initial rectangle');
option('Материал','stone');ok(t.material==='stone','stone');
click(480,60);ok(t.nodes.length===3&&t.widths.length===2,'extend right');
pull({x:660,y:60},{x:480,y:260});ok(t.nodes[2].x===240&&t.nodes[2].y===260,'bend');
option('Вид','pipe');t.nodes[1].radius=60;ok(tunnelShape(t).parts.length===2,'sharp pipe with old radius');
ok(tunnelShape(t).parts[0].b.x===480&&tunnelShape(t).parts[0].b.y===60,'exact bend');
let w=tunnelShape(t).handles[3];pull(w,offsetPoint(w.mid,w.n,40));ok(t.widths.join()==='120,80','individual widths');
click(240,60);ok(t.nodes.length===4&&t.widths.join()==='120,120,80','extend left');
$('undo').onclick();t=items.find(a=>a.t==='tunnel');ok(t.nodes.length===3,'undo');
sel=t;panel();option('Вид','shaft');ok(tunnelShape(t).parts.length===2,'sharp');option('Вид','tunnel');restore(state());t=items.find(a=>a.t==='tunnel');ok(t.material==='stone'&&tunnelShape(t).parts.length===2&&t.widths[1]===80,'round trip');
for(let kind of ['pipe','shaft','tunnel']){
 $('empty').onclick();put('earth',300,0);put('wall',340,0);put('sealed',460,0);put('door',500,0);let path=put('tunnel',220,0);path.kind=kind;path.nodes[1].x=540;
 toggle();down('KeyD');step(220);up('KeyD');ok(hero.x>780&&!hero.passage&&hero.y===0,'right through obstacles '+kind+' '+hero.x);
 down('KeyA');step(225);up('KeyA');ok(hero.x<210&&!hero.passage,'reverse '+kind+' '+hero.x);toggle()
}
$('empty').onclick();let path=put('tunnel',220,0);
path.nodes.push({x:240,y:260,radius:60},{x:520,y:260,radius:60});path.widths.push(80,120);path.kind='pipe';
let block=put('earth',280,0);block.w=380;block.h=360;let deck=put('wall',680,180);deck.w=300;deck.h=20;
toggle();down('KeyD');step(160);up('KeyD');ok(hero.x<510&&hero.y<100,'no automatic ascent');toggle();
ok(gamePage().includes('tunnelShape'),'export');
`,env)

env.sample=fs.readFileSync('outputs/tunnels.json','utf8');
vm.runInContext(`
restore(sample);panel();toggle();down('KeyD');down('ShiftLeft');for(let i=0;i<2000&&hero.x<2880;i++)update(.008);up('KeyD');up('ShiftLeft');
ok(hero.x>2840&&!hero.passage&&hero.y===0,'complete sample '+hero.x);
down('KeyA');down('ShiftLeft');for(let i=0;i<2000&&hero.x>200;i++)update(.008);up('KeyA');up('ShiftLeft');ok(hero.x<240&&!hero.passage,'return sample '+hero.x)
`,env)


