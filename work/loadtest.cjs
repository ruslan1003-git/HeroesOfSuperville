const fs=require('fs'),vm=require('vm');let s=fs.readFileSync('work/ed.js','utf8');
let grad={addColorStop(){}};let ctx=new Proxy({}, {get(o,k){if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>grad;return o[k]||(()=>({width:20}))},set(o,k,v){o[k]=v;return true}});
let el=()=>({children:[],dataset:{},classList:{toggle(){}},style:{},append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},getContext:()=>ctx,getBoundingClientRect:()=>({width:1120,height:580,left:0,top:0}),setPointerCapture(){}});
let els={},env={document:{body:el(),getElementById:k=>els[k]??=el(),createElement:el},localStorage:{setItem(){}},addEventListener(){},requestAnimationFrame(){},Path2D:class{},Math,console};
env.location={pathname:'editor.html',hash:''};env.document.querySelector=el;
Object.assign(env,{TextEncoder,TextDecoder,atob,btoa,alert:x=>{throw Error(x)}});env.document.documentElement={outerHTML:fs.readFileSync('outputs/editor.html','utf8')};els.view=el();els.view.focus=()=>{};
vm.createContext(env);vm.runInContext(s,env);
vm.runInContext(`
function ok(b,n){if(!b)throw Error(n); console.log(n)}
$('empty').onclick();
let w={t:'wall',x:80,y:180,w:400,h:20,material:'wood'};items.push(w);toggle();
function reset(cap=2){init();w.w=6000/cap;w.platform=false;w.rotation=0;hero.y=200}
function drop(a,speed){Object.assign(a,{ground:false,vy:-speed,y:199});vertical(a,201)}
function check(expect,n){barrelTick(.008);surfaceTick(.008);ok(broken.has(w)===expect,n)}
function barrel(material='metal',vy=0){let b={material,x:250,y:200+(vy?1:0),w:40,h:60,vx:0,vy,angle:0};barrels.push(b);return b}
function enemy(){let e=patrol({x:220,y:200});guards.push(e);return e}
reset();drop(hero,600);check(false,'600 / capacity 2');draw();ok(hero.impactLoad===2,'display');
barrel('wood');check(false,'no repeated impact');
reset();drop(hero,601);check(true,'601 / capacity 2');
reset();w.platform=true;drop(hero,1200);check(true,'platform');ok(hero.hp===4&&hero.impactLoad===5,'damage and peak');
reset();let e=enemy();e.held=true;hero.body=e;check(false,'body counted once');drop(hero,400);check(true,'landing with body');
reset();hero.carry=barrel('wood');check(false,'wood in hands');drop(hero,500);check(true,'landing with wood');
reset();hero.carry=barrel();check(true,'metal in hands');
reset();barrel('wood');barrel('wood');check(false,'two wood');barrel('wood');check(true,'three wood');
reset();hero.x=10;barrel();check(false,'metal resting');
reset();hero.x=10;barrel('metal',-480);check(true,'metal falling');
reset();hero.x=10;drop(enemy(),650);check(true,'guard falling');
reset();drop(hero,300);drop(enemy(),300);check(true,'combined landing');
reset();w.rotation=15;hero.y=sliceAt(w,hero.x).top;let b=barrel();b.y=sliceAt(w,b.x).top;check(true,'slope');
reset();hero.ground=false;hero.y=400;for(let i=0;i<80;i++)update(.008);ok(broken.has(w),'live fall');
`,env)


