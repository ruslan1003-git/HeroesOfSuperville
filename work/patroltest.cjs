const fs=require('fs'),vm=require('vm');let s=fs.readFileSync('work/ed.js','utf8');
let grad={addColorStop(){}};let ctx=new Proxy({}, {get(o,k){if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>grad;return o[k]||(()=>({width:20}))},set(o,k,v){o[k]=v;return true}});
let el=()=>({children:[],dataset:{},classList:{toggle(){}},style:{},append(){},replaceChildren(){},getContext:()=>ctx,getBoundingClientRect:()=>({width:1120,height:580,left:0,top:0}),setPointerCapture(){}});
let els={},env={document:{body:el(),getElementById:k=>els[k]??=el(),createElement:el},localStorage:{setItem(){}},addEventListener(){},requestAnimationFrame(){},Path2D:class{},Math,console};
env.location={pathname:'editor.html',hash:''};env.document.querySelector=el;
Object.assign(env,{TextEncoder,TextDecoder,atob,btoa,alert:x=>{throw Error(x)}});env.document.documentElement={outerHTML:fs.readFileSync('outputs/editor.html','utf8')};els.view=el();els.view.focus=()=>{};
vm.createContext(env);vm.runInContext(s,env);
vm.runInContext(`
function ok(v,n){if(!v)throw Error(n)}
function point(x,y){return {clientX:x,clientY:y,button:0,pointerId:1}}
function grab(x,y,b=x,c=y){canvas.onpointerdown(point(x,y));if(x!==b||y!==c)canvas.onpointermove(point(b,c));canvas.onpointerup();draw()}
$('empty').onclick();items.push({t:'enemy',x:580,y:0,w:40,h:100});sel=items.at(-1);panel();grab(305,398,420,398);ok(sel.vision===180,'vision');grab(740,460,800,460);ok(rightOf(sel)===200&&leftOf(sel)===140,'range');grab(540,460);grab(584,499);ok(selectedPause.seconds===2.5,'wait');grab(540,482,520,482);ok(selectedPause.dx===-80,'drag');grab(680,460);ok(sel.pauses.length===2,'pair');restore(state());toggle();
let e=guards[0];function step(n){while(n-->0)update(.008)}
step(163);ok(e.x===520&&e.pauseLeft>2,'stop');step(300);ok(e.x===520,'wait');step(30);ok(e.x<520,'resume');
let visits=[];for(let i=0;i<3000;i++){let p=e.pauseLeft;step(1);if(e.pauseLeft>p)visits.push([e.x,e.face]);if(visits.length===3)break}
console.log(visits);ok(visits.length===3&&visits[0][1]===1,'reverse');hero.x=e.x+e.face*100;step(5);ok(e.alert&&e.pauseLeft===0,'chase');hero.x=90;step(1700);ok(!e.returning&&!e.alert,'return');console.log('PASS')
`,env);

