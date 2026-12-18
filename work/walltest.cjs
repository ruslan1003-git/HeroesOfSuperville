const fs=require('fs'),vm=require('vm');let s=fs.readFileSync('work/ed.js','utf8');
let grad={addColorStop(){}};let ctx=new Proxy({}, {get(o,k){if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>grad;return o[k]||(()=>({width:20}))},set(o,k,v){o[k]=v;return true}});
let el=()=>({children:[],dataset:{},classList:{toggle(){}},style:{},append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},getContext:()=>ctx,getBoundingClientRect:()=>({width:1120,height:580,left:0,top:0}),setPointerCapture(){}});
let els={},env={document:{body:el(),getElementById:k=>els[k]??=el(),createElement:el},localStorage:{setItem(){}},addEventListener(){},requestAnimationFrame(){},Path2D:class{},Math,console};
env.location={pathname:'editor.html',hash:''};env.document.querySelector=el;
Object.assign(env,{TextEncoder,TextDecoder,atob,btoa,alert:x=>{throw Error(x)}});env.document.documentElement={outerHTML:fs.readFileSync('outputs/editor.html','utf8')};els.view=el();els.view.focus=()=>{};
vm.createContext(env);vm.runInContext(s,env);
vm.runInContext(`
function ok(b,n){if(!b)throw Error(n);console.log(n)}
function step(n){while(n--)update(.008);draw()}
ok(!$('tools').children.some(b=>['floor','platform','glass'].includes(b.dataset.t)),'tools');
ok(items.some(o=>o.t==='wall'&&o.material==='glass')&&items.some(o=>o.t==='wall'&&o.platform),'old map');
toggle();step(40);toggle();
$('empty').onclick();choose('wall');let o=sel=prefab({x:80,y:180});o.w=200;o.h=20;items.push(o);panel();
function prop(label){let a=$('props').children;return a[a.indexOf(label)+1]}
let box=$('props').children.find(e=>e.children?.[0]?.type==='checkbox').children[0];
box.checked=true;box.onchange();ok(o.platform&&!$('props').children.includes('Зацеп'),'platform UI');
box.checked=false;box.onchange();let dd=prop('Зацеп');dd.value='bottom';dd.onchange();
for(let m in materials){let dropdown=prop('Материал');dropdown.value=m;dropdown.onchange();draw();ok(capacity(o)===materials[m].strength/2,m)}
restore(state());o=items.at(-1);ok(o.grip==='bottom'&&!o.platform&&o.material==='reinforced','roundtrip');
toggle();keys.add('ShiftLeft');edges.add('Space');step(50);ok(hero.ledge===o&&hero.under&&hero.y===58,'rail '+hero.y);
keys.add('KeyD');step(100);ok(hero.x>260,'traverse');edges.add('KeyW');step(50);ok(hero.ground&&hero.y===200,'pull '+hero.y);
init();o.grip='none';keys.add('ShiftLeft');edges.add('Space');step(80);ok(!hero.ledge&&hero.y<76,'none');
init();o.grip='all';keys.add('ShiftLeft');edges.add('Space');step(40);ok(hero.ledge===o&&hero.y===72,'all '+hero.y);
keys.clear();step(60);ok(hero.ground&&hero.y===0,'release');
init();o.platform=true;hero.y=200;keys.add('KeyS');edges.add('Space');step(80);ok(hero.y===0,'drop');
init();o.material='glass';o.w=1400;hero.y=200;step(1);ok(!broken.has(o),'one person');
guards.push({x:160,y:200,ground:true});surfaceTick(.008);ok(broken.has(o)&&!oneWay(o),'overload');
init();o.platform=false;o.x=215;o.y=0;o.w=20;o.h=160;canvas.onpointerdown({button:0,clientX:740,clientY:405});step(15);ok(!solid(o)&&broken.has(o),'glass punch');
init();o.t='back';ok(!solid(o)&&!oneWay(o),'background');o.t='wall';o.grip='bottom';for(let i=0;i<360;i+=5){o.rotation=i;draw()}console.log('rotation');
`,env)


