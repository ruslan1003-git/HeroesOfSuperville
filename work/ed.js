
const original='<!doctype html>'+document.documentElement.outerHTML;
const $=id=>document.getElementById(id),canvas=$('view'),ctx=canvas.getContext('2d'),keys=new Set(),edges=new Set(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let W=1120,H=580,base=460;
function fitWorkspace(){
 const width=playing?1120:Math.max(1120,canvas.clientWidth||0);
 const height=playing||!canvas.clientWidth||!canvas.clientHeight?580:Math.round(canvas.clientHeight*width/canvas.clientWidth);
 if(width!==W){W=width;canvas.width=width}
 if(height!==H){H=height;canvas.height=height;base=height-Math.min(120,Math.round(height*.21))}
}
let viewing=false,paused=false,panDrag=null;
const cameraKeys=new Set();
const shownLoads=new Map();
let hoverPoint=null,frameNumber=0;
function advanceTime(seconds){
 if(viewing)shownLoads.clear();
 while(seconds>1e-8&&!waiting){
  let dt=Math.min(.008,seconds);update(dt);checkExit();seconds-=dt
 }
}
function nextFrame(){
 if(!viewing||!paused||waiting)return;
 advanceTime(1/60);frameNumber++;
 $('viewState').textContent='Пауза · +'+frameNumber+' кадр.';
 canvas.focus()
}
$('nextFrame').onclick=nextFrame;
function pauseView(stop){
 frameNumber=0;$('nextFrame').disabled=!stop;
 paused=stop;keys.clear();edges.clear();clickAim=null;
 $('pauseView').textContent=paused?'▶ Продолжить · P':'Ⅱ Пауза · P';
 $('viewState').textContent=paused?'Просмотр · Пауза':'Просмотр · Игра';
 $('viewState').style.color=paused?'#ffcd79':'#82e2c6'
}
function centerView(){
 cam=hero.x-W/(2*zoom);pan=hero.y+50+(H/2-base)/zoom;
 canvas.focus()
}
function flyCamera(dt){
 let x=+cameraKeys.has('ArrowRight')-cameraKeys.has('ArrowLeft');
 let y=+cameraKeys.has('ArrowUp')-cameraKeys.has('ArrowDown');
 let step=dt*650/(zoom*Math.max(1,Math.hypot(x,y)));
 cam+=x*step;pan+=y*step
}
$('preview').onclick=()=>{if(!playing){toggle(true);canvas.focus()}};
$('pauseView').onclick=()=>{if(viewing&&!waiting){pauseView(!paused);canvas.focus()}};
$('centerView').onclick=()=>{if(viewing)centerView()};
let hero,cam=0,clock=0,previous=0,notice='',noticeTime=0,flash=0,targets=[],particles=[],doors=[],playing=false;
const types={tunnel:['◫ Тоннель',240,120],junction:['▣ Распредкоробка',20,20],generator:['ϟ Источник питания',60,80],cable:['⌁ Кабель',20,20],consumer:['◉ Потребитель',60,80],lamp:['☀ Светильник',80,20],lift:['↕ Лифт',140,20],exit:['⇥ Переход на уровень',40,100],select:['↖  Выделение'],wall:['▥  Стена',40,160],floor:['▬  Пол',240,20],door:['▯  Дверь',40,120],portal:['⇄ Дверь-фон',80,120],tree:['♣ Дерево',100,140],enemy:['⚔ Противник',40,100],target:['◎ Мишень',40,80],glass:['◩ Окно',100,100],sealed:['▣ Закрытая дверь',40,120],sealedBack:['▣ Закрытая дверь-фон',80,120],ladder:['☷ Вертикальная лестница',60,160],hatch:['▤ Люк',120,20],barrel:['◉ Бочка',40,60],window:['⊞ Окно-фон',80,80],stairs:['◢  Лестница',200,160],platform:['━  Платформа',140,20],earth:['▰  Земля',320,100],back:['▤  Фон стены',300,320],spawn:['⚑  Старт',40,100]};
let items=[],sel=null,tool='select',drag=null,zoom=1,pan=0,past=[],future=[],ghost=null;
const snap=n=>Math.round(n/20)*20;
let rooms=[],active=0,start=0,cache=new Map(),debris=[];
const portals=r=>r.items.filter(o=>o.t==='portal');
function nextId(){return Math.max(0,...portals(rooms[active]).map(o=>o.id))+1}
// Room-local electrical network. References follow moving editor objects.
const terminals=['junction','generator','consumer','lamp','lift'];
let cableStart=null,cableCursor=null,cableDown=null;
const switches=new Map(),damaged=new Set(),live=new Set(),nodes=new Map();
function powerDevice(o){return o&&terminals.includes(o.t)}
function electricalDefaults(o){
 if(powerDevice(o)){
  if(typeof o.uid!=='string'||!o.uid)o.uid=uid();
  if(o.t==='junction')o.isSwitch=o.isSwitch===true;
  if(o.t==='generator')o.enabled=o.enabled!==false;
  if(o.t==='lamp'){
   o.range=Number.isFinite(o.range)?clamp(o.range,20,6000):280;
   o.beam=Number.isFinite(o.beam)?clamp(o.beam,20,6000):240
  }
 }
 if(o.t==='cable'){
  o.background=o.background===true;o.visible=o.background||o.visible!==false;o.material=o.material==='armored'?'armored':'copper';
  o.elasticity=Number.isFinite(o.elasticity)?clamp(o.elasticity,0,100):8;
  if(!Array.isArray(o.points))o.points=[];
  for(let p of o.points)if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.max(Math.abs(p.x),Math.abs(p.y))>120000)throw Error('Точка кабеля')
 }
 if(o.t==='cable')for(let e of [o.a,o.b]){
  if(!e||!Number.isFinite(e.x)||!Number.isFinite(e.y)||Math.max(Math.abs(e.x),Math.abs(e.y))>120000)throw Error('Кабель');
  if(typeof e.ref!=='string')delete e.ref
 }
 return o
}
// The rail motor may be remote. The hoist motor is constrained to the vertical rope.
function ropeBottom(l){return l.broken?l.ropeTip:l.y+l.h+120}
function ropeMotor(l,y=l.motor?.y){
 let top=l.anchor??(l.y+l.h+160+Math.max(0,...l.stops.map(p=>p.y)));
 return {x:l.x+l.w/2,y:y??top-18}
}
function constrainMotor(o){
 if(o.mode==='rope'&&o.motor)o.motor=ropeMotor(o)
}
function motorBox(o){
 let l=playing&&!o.source?lifts.find(a=>a.source===o)||o:o;
 if(l.mode==='rope'){
  let p=ropeMotor(l);return {x:p.x-36,y:p.y-18,w:72,h:36,rotation:0}
 }
 let offset=l.h/2+24,rotation=l.motor?0:l.rotation||0;
 let x=l.motor?.x??(l.x+l.w/2-offset*Math.sin(angle(l)));
 let y=l.motor?.y??(l.y+l.h/2-offset*Math.cos(angle(l)));
 return {x:x-36,y:y-18,w:72,h:36,rotation}
}
function port(o){
 if(o.t==='lift'){
  let m=motorBox(o);
  return {x:m.x+36-26*Math.cos(angle(m)),y:m.y+18+26*Math.sin(angle(m)),ref:o.uid}
 }
 return {x:o.x+o.w/2,y:o.y+o.h/2,ref:o.uid}
}
function deviceHit(o,p){return contains(o.t==='lift'?motorBox(o):o,p)}
function endPoint(e){return nodes.has(e.ref)?port(nodes.get(e.ref)):e}
function netKey(e){return e.ref?'#'+e.ref:e.x+','+e.y}
function isSwitch(o){return o.t==='junction'&&o.isSwitch===true}
function switchClosed(o){return !playing||switches.get(o)!==false}
function sourceOn(o){return playing?(!damaged.has(o)&&(switches.get(o)??o.enabled!==false)):o.enabled!==false}
function powered(o){return live.has(o.source||o)}
function rebuildPower(){
 nodes.clear();live.clear();
 let connections=new Map(),queue=[],seen=new Set();
 function connect(key,c){if(!connections.has(key))connections.set(key,[]);connections.get(key).push(c)}
 function visit(key){if(!seen.has(key)){seen.add(key);queue.push(key)}}
 for(let o of items){
  if(powerDevice(o)){
   nodes.set(o.uid,o);
   if(o.t==='generator'&&sourceOn(o)){live.add(o);visit('#'+o.uid)}
  }
  if(o.t==='cable'&&wireHealth(o)>0){connect(netKey(o.a),o);connect(netKey(o.b),o)}
 }
 for(let i=0;i<queue.length;i++){
  for(let wire of connections.get(queue[i])||[]){
   if(live.has(wire))continue;
   live.add(wire);
   for(let end of [wire.a,wire.b]){
    let node=nodes.get(end.ref);
    if(node){if(node.t!=='generator'&&(!isSwitch(node)||switchClosed(node))){live.add(node);visit(netKey(end))}}
    else if(!end.ref)visit(netKey(end))
   }
  }
 }
 if(playing)for(let [o,m] of wireWear)if(m.cut&&items.includes(o)){
  for(let end of m.cut.ends)end.live=seen.has(netKey(o[end.key]))
 }
}
function statusOf(o){
 if(o.t==='lift'&&o.motorBroken)return 'Двигатель сломан';
 if(o.t==='lift'&&o.broken)return powered(o)?'Обрыв · Двигатель исправен':'Обрыв · Нет питания';
 if(isSwitch(o))return !switchClosed(o)?'Цепь разомкнута':powered(o)?'Цепь замкнута':'Цепь замкнута · Нет питания';
 if(o.t==='generator')return playing&&damaged.has(o)?'Сломан':sourceOn(o)?'Включён':'Отключён';
 if(o.t==='cable')return !wireHealth(o)?'Оборван':powered(o)?'Под напряжением':'Без напряжения';
 return powered(o)?'Работает':'Нет питания'
}
function unplug(o){
 if(!powerDevice(o))return;
 for(let c of items)if(c.t==='cable')for(let k of ['a','b'])if(c[k].ref===o.uid){
  let {x,y}=port(o);c[k]={x,y}
 }
}
function wireEnd(p,except){
 let devices=items.filter(powerDevice).reverse();
 let near=devices.find(o=>deviceHit(o,p))||devices.find(o=>{
  let q=port(o);return !(o.t==='lift'&&contains(o,p))&&Math.hypot(q.x-p.x,q.y-p.y)<14/zoom
 });
 if(near)return port(near);
 for(let c of items)if(c.t==='cable'&&c!==except)for(let e of [c.a,c.b]){
  let q=endPoint(e);if(Math.hypot(q.x-p.x,q.y-p.y)<12/zoom)return {...q}
 }
 return {x:snap(p.x),y:snap(p.y)}
}
let bends=[],selectedSpan=null;
function selectSpan(o,u){
 sel=o;selectedSpan={o,index:clamp(Math.floor(u),0,o.points.length)};panel()
}
const wireWear=new Map(),wireMotion=new Map();
function wireStrength(o){return o.material==='armored'?10:1}
function wireHealth(o){return wireStrength(o)-(playing?wireWear.get(o)?.hits||0:0)}
function physical(o){return o.t==='cable'&&o.visible!==false&&wireHealth(o)>0}
function supportsOf(o){return [endPoint(o.a),...(o.points||[]),endPoint(o.b)]}
function spanPoint(a,b,t,sag){
 return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t-4*t*(1-t)*sag}
}
function spanSag(o,i,a,b){
 return Math.abs(b.x-a.x)*((o.elasticity??8)/100+(playing?wireMotion.get(o)?.get(i)?.offset||0:0))
}
function wireCurve(o){
 let anchors=supportsOf(o),curve=[];
 for(let i=0;i<anchors.length-1;i++){
  let a=anchors[i],b=anchors[i+1],sag=spanSag(o,i,a,b);
  let n=clamp(Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/14),2,96);
  if(!i)curve.push({...a,u:0});
  for(let j=1;j<=n;j++)curve.push({...spanPoint(a,b,j/n,sag),u:i+j/n})
 }
 return curve
}
function nearWire(o,p){
 let q=wireCurve(o),best={d:Infinity};
 for(let j=1;j<q.length;j++){
  let a=q[j-1],b=q[j],dx=b.x-a.x,dy=b.y-a.y;
  let k=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
  let x=a.x+k*dx,y=a.y+k*dy,d=Math.hypot(p.x-x,p.y-y);
  if(d<best.d)best={x,y,d,u:a.u+k*(b.u-a.u)}
 }
 return best
}
function wireDistance(o,p){return nearWire(o,p).d}
function wireAt(p,except){
 let chosen=null,d=8/zoom;
 for(let o of items)if(o.t==='cable'&&o!==except){
  let q=nearWire(o,p);if(q.d<d){chosen={o,q};d=q.d}
 }
 return chosen
}
function makeCable(a,b,points=[]){
 if(!a||!b||netKey(a)===netKey(b)&&!points.length)return;
 let old=state();
 sel=electricalDefaults({t:'cable',a:{...a},b:{...b},points:points.slice(),x:Math.round(a.x),y:Math.round(a.y),w:20,h:20});
 items.push(sel);choose('select');commit(old)
}
function finishLine(){
 if(cableStart&&bends.length)makeCable(cableStart,bends.at(-1),bends.slice(0,-1))
}
function junctionAt(o,q){
 let old=state(),u=q.u,all=supportsOf(o),i=Math.round(u);
 if(Math.hypot(all[i].x-q.x,all[i].y-q.y)<8/zoom){q=all[i];u=i}
 let box=electricalDefaults({t:'junction',x:Math.round(q.x)-10,y:Math.round(q.y)-10,w:20,h:20});
 let joint=port(box);
 if(u===0||u===all.length-1){
  let e=u===0?o.a:o.b;
  if(e.ref)return nodes.get(e.ref);
  for(let c of items)if(c.t==='cable')for(let k of ['a','b'])if(netKey(c[k])===netKey(e))c[k]={...joint}
 }else{
  let tail={...o,a:{...joint},x:joint.x,y:joint.y,points:o.points.slice(Math.floor(u))};
  o.points=o.points.slice(0,Math.ceil(u)-1);o.b={...joint};items.push(tail)
 }
 items.push(box);sel=box;commit(old);return box
}
function routeWireClick(p,free){
 let e=free?{x:Math.round(p.x),y:Math.round(p.y)}:wireEnd(p);
 if(!cableStart&&!free&&!e.ref){
  let found=wireAt(p);
  if(found&&found.q.u>0&&found.q.u<found.o.points.length+1){
   choose('select');selectSpan(found.o,found.q.u);return
  }
 }
 if(free){
  let found=wireAt(p);
  if(found)e=port(junctionAt(found.o,found.q))
 }
 cableCursor=e;
 if(!cableStart){cableStart=e;cableDown=p}
 else if(e.ref)makeCable(cableStart,e,bends);
 else if(bends.length&&netKey(bends.at(-1))===netKey(e))finishLine();
 else if(netKey(bends.at(-1)||cableStart)!==netKey(e))bends.push(e);
 if(tool==='cable')panel()
}
function wireProps(o,bar,dropdown,btn){
 if(selectedSpan?.o===o)bar.append('Участок '+(selectedSpan.index+1)+' из '+(o.points.length+1)+' · Свойства кабеля');
 let label=document.createElement('label'),check=document.createElement('input');
 check.type='checkbox';check.checked=o.visible;check.style.cssText='width:17px;height:17px;vertical-align:middle;accent-color:#72dfc1';
 check.onchange=()=>edit(()=>{o.visible=check.checked;if(!o.visible)o.background=false});label.append(check,' Видимый');bar.append(label);
 let bgLabel=document.createElement('label'),bg=document.createElement('input');
 bg.type='checkbox';bg.checked=o.background;bg.style.cssText=check.style.cssText;
 bgLabel.title='Виден в игре. Зацепиться нельзя. Повреждается только прямым ударом Джимми.';
 bg.onchange=()=>edit(()=>{o.background=bg.checked;if(o.background)o.visible=true});
 bgLabel.append(bg,' Фон');bar.append(bgLabel);
 dropdown('Материал',[['copper','Медь'],['armored','Армированный']],o.material,v=>o.material=v);
 bar.append('Прочность '+wireStrength(o));
 let amount=document.createElement('input');
 Object.assign(amount,{type:'number',min:0,max:100,step:1,value:o.elasticity});
 amount.title='Провисание в процентах длины горизонтального пролёта';
 amount.onchange=()=>edit(()=>o.elasticity=clamp(+amount.value,0,100));
 bar.append('Упругость, %',amount);
 if(o.points.length)btn('Убрать последнюю точку',()=>edit(()=>o.points.pop()))
}
// Fixed-step Verlet chains pinned at the nearest supports, in world coordinates.
const wireDt=1/180;
function splitWire(path,a,b){
 let u=(a.u+b.u)/2,span=Math.floor(u);
 let breakPoint={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
 function side(key,section,kick){
  let points=[...section,breakPoint].map((p,i)=>{
   let prev=section[i-1],len=i?Math.hypot(p.x-prev.x,p.y-prev.y):0;
   return {x:p.x,y:p.y,px:p.x-kick*wireDt*i/section.length,py:p.y,len}
  });
  return {key,points,live:false,flash:0}
 }
 return {span,lag:0,ends:[
  side('a',path.filter(p=>p.u>=span&&p.u<u),-92),
  side('b',path.filter(p=>p.u<=span+1&&p.u>u).reverse(),92)
 ]}
}
function loosePaths(o,path,cut){
 let [a,b]=cut.ends;
 return [path.filter(p=>p.u<cut.span).concat(a.points),
  path.filter(p=>p.u>cut.span+1).reverse().concat(b.points)]
}
function simulateEnd(end,floors){
 let ps=end.points;
 for(let i=1;i<ps.length;i++){
  let p=ps[i],vx=(p.x-p.px)*.996,vy=(p.y-p.py)*.996;
  p.px=p.x;p.py=p.y;p.x+=vx;p.y+=vy-gravity*wireDt*wireDt
 }
 for(let pass=0;pass<10;pass++)for(let i=1;i<ps.length;i++){
  let a=ps[i-1],b=ps[i],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
  if(!d)continue;
  let k=(1-b.len/d)*(i===1?1:.5);
  if(i>1){a.x+=dx*k;a.y+=dy*k}
  b.x-=dx*k;b.y-=dy*k
 }
 for(let i=1;i<ps.length;i++){
  let p=ps[i];
  for(let o of floors){
   let top;
   if(o.rotation||o.planes)top=sliceAt(o,p.x)?.top;
   else if(p.x>=o.x&&p.x<=o.x+o.w)top=o.y+o.h;
   if(top==null||p.py<top+2.9||p.y>=top+3||o.t!=='lining'&&openingAt(items,p.x,top))continue;
   p.y=top+3;p.py=p.y;p.px+=.22*(p.x-p.px)
  }
 }
}
function touchesTip(a,p,q){
 let held=a.held,flat=a!==hero&&(a.down>0||a.flight||held);
 let x=held?hero.x+hero.face*24:a.x,y=held?hero.y+(hero.crouch?32:58):a.y;
 let w=flat?30:14,h=flat?26:a.slide||a.crouch?75:105;
 let lo=0,hi=1;
 for(let [v,s,min,max] of [[p.x,q.x-p.x,x-w-5,x+w+5],[p.y,q.y-p.y,y-5,y+h+5]]){
  if(Math.abs(s)<1e-8){if(v<min||v>max)return false;continue}
  let l=(min-v)/s,r=(max-v)/s;
  lo=Math.max(lo,Math.min(l,r));hi=Math.min(hi,Math.max(l,r))
 }
 return lo<=hi
}
function shockActor(a,p){
 if(a.hp<=0||a.shockUntil>clock)return;
 a.shockUntil=clock+.85;
 let dir=Math.sign(a.x-p.x)||-a.face;
 if(a===hero){
  picker=null;a.shockFatal=a.hp===1;
  Object.assign(a,{hp:a.hp-1,safe:.85,attack:0,roll:0,slide:0,kickTime:0,ledge:null,ladder:null,pull:0,under:false,grace:.4,off:.35,ground:false,vx:dir*185,vy:Math.max(a.vy,115)});
  tell('Удар током · −1 HP')
 }else{
  if(a.held&&hero.body===a){
   hero.body=null;Object.assign(a,{held:false,x:hero.x+hero.face*24,y:hero.y+25,ground:false,vy:0})
  }
  a.ride=null;a.climbing=null;hurt(a,dir,true)
 }
 spark(a.x,a.y+38,'#93eaff',16)
}
function tickLooseWires(dt){
 if(!wireWear.size)return;
 let floors;
 for(let [o,m] of wireWear){
  if(!m.cut||!items.includes(o))continue;
  floors??=geometry(items).filter(a=>solid(a)||oneWay(a)).concat(cabinSurfaces(items));
  let cut=m.cut;
  cut.lag+=dt;
  let steps=Math.floor(cut.lag/wireDt);cut.lag-=steps*wireDt;
  for(let end of cut.ends){
   let p=end.points.at(-1),old={x:p.x,y:p.y};
   for(let j=0;j<steps;j++)simulateEnd(end,floors);
   if(!end.live){end.flash=0;continue}
   end.flash-=dt;
   if(end.flash<=0){
    spark(p.x,p.y,'#b3f7ff',4);end.flash=.06+Math.random()*.12
   }
   for(let a of [hero,...guards])if(a.hp>0&&touchesTip(a,old,p))shockActor(a,p)
  }
 }
}
function drawTip(end){
 let p=end.points.at(-1),x=p.x-cam,y=base-p.y;
 ctx.save();ellipseAt(x,y,4,4,end.live?'#fffbd9':'#d18b55');
 if(end.live){
  ctx.shadowBlur=10;ctx.shadowColor='#65d9ff';ctx.strokeStyle='#cfffff';ctx.lineWidth=1.8;
  let phase=Math.floor(clock*26)+p.x*.1;
  for(let i=0;i<4;i++){
   let a=phase+i*1.57,r=8+8*seeded(phase+i);
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a+.45)*r*.55,y+Math.sin(a+.45)*r*.55);
   ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);ctx.stroke()
  }
  ellipseAt(x,y,3,3,'#ffffff')
 }
 ctx.restore()
}

function wireArt(o,selected=false){
 if(playing&&!o.visible)return;
 let path=wireCurve(o),on=powered(o),cut=playing&&wireWear.get(o)?.cut;
 let anchors=supportsOf(o);
 if(selected&&selectedSpan?.o===o){
  let i=selectedSpan.index;
  path=path.filter(p=>p.u>=i&&p.u<=i+1);anchors=anchors.slice(i,i+2)
 }
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 if(!playing&&o.visible===false)ctx.setLineDash([8/zoom,6/zoom]);
 function stroke(points,energized=on){
  if(points.length<2)return;
  let pts=points.map(p=>[p.x,p.y]),heavy=o.material==='armored';
  if(selected)strokeWorld(pts,'#6be3d7',Math.max(11/zoom,11));
  strokeWorld(pts,'#101d2a',heavy?8:6);strokeWorld(pts,energized?'#ffc348':heavy?'#91a7bd':'#b36e4d',heavy?4.8:2.8);
  if(heavy){ctx.save();ctx.setLineDash([2,7]);strokeWorld(pts,'#20313c99',4);ctx.restore()}
 }
 if(cut){
  let lines=loosePaths(o,path,cut);
  cut.ends.forEach((end,i)=>stroke(lines[i],end.live));
  for(let end of cut.ends)drawTip(end)
 }else stroke(path);
 ctx.setLineDash([]);
 for(let e of anchors)if(!e.ref||selected){
  let r=selected?6/zoom:4;ellipseAt(e.x-cam,base-e.y,r+2,r+2,'#192632');ellipseAt(e.x-cam,base-e.y,r,r,selected?'#99fff5':on?'#ffd166':'#b2c1c6')
 }
 ctx.restore()
}
function updateWireMotion(dt){
 for(let [o,spans] of wireMotion){
  for(let [i,m] of spans){
   let target=hero.ledge===o&&hero.wireSpan===i?Math.min(.24,o.elasticity*.009)*Math.sin(Math.PI*hero.wireT):0;
   m.v+=((target-m.offset)*155-m.v*10)*dt;m.offset+=m.v*dt;
   if(!target&&hero.ledge!==o&&Math.abs(m.offset)+Math.abs(m.v)<.0001)spans.delete(i)
  }
  if(!spans.size)wireMotion.delete(o)
 }
}
function canGripWire(o){return physical(o)&&!o.background}
function gripTop(l){return Math.max(l.anchor,ropeMotor(l).y)}
function ropePose(l,hand,returnSide=false){
 let x=l.x+l.w/2+(returnSide?16:0),roof=l.y+l.h+124,y=Math.max(roof,hand-108);
 if(hand<roof+20||geometry(items).some(o=>solid(o)&&sceneOverlap(o,x-8,y,16,101)))return null;
 return {x,y,returnSide,ropeHand:hand,ropeLast:ropeBottom(l)}
}
function catchRope(h){
 if(h.body||h.carry||h.slide||h.roll||h.ladder||h.ledge)return false;
 for(let l of lifts){
  if(l.mode!=='rope'||h.y<l.y+l.h+123)continue;
  let dx=h.x-l.x-l.w/2,motor=ropeMotor(l).y;
  let returnSide=dx>8&&motor<l.anchor&&h.y+121>=motor;
  if(Math.abs(dx-(returnSide?16:0))>16)continue;
  let bottom=returnSide?motor:ropeBottom(l),top=gripTop(l),hand=clamp(h.y+108,bottom,top);
  if(hand<h.y+20||hand>h.y+121||bottom>=top)continue;
  let pose=ropePose(l,hand,returnSide);if(!pose||Math.abs(pose.y-h.y)>14)continue;
  Object.assign(h,pose,{ledge:l,under:true,ground:false,attack:0,run:false,crouch:false,vx:0,vy:0,move:0});
  return true
 }
 return false
}
function letGoRope(h,jump=false,dir=0){
 Object.assign(h,{ledge:null,under:false,grace:.34,ground:false,vy:jump?420:-60,vx:jump?dir*210:0});
 if(jump)edges.delete('Space');
 return false
}
function ropeGrip(h,shift,dir,dt){
 let l=h.ledge,bottom=h.returnSide?ropeMotor(l).y:ropeBottom(l),jump=edges.has('Space');
 if(!shift||jump||!lifts.includes(l)||bottom>=gripTop(l))return letGoRope(h,jump,dir);
 let climb=picker?.motor?0:Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
 let next=h.ropeHand+(h.returnSide||h.ropeHand>l.anchor?0:bottom-h.ropeLast)+climb*135*dt;
 let pose=ropePose(l,clamp(next,Math.max(bottom,l.y+l.h+144),gripTop(l)),h.returnSide);
 if(!pose){
  if(h.ropeHand<bottom||h.y<l.y+l.h+123)return letGoRope(h);
  h.ropeLast=bottom;h.move=0;return true
 }
 h.move=Math.abs(pose.y-h.y);h.step+=h.move*.13;
 Object.assign(h,pose);h.yaw+=((h.face>0?.25:Math.PI-.25)-h.yaw)*Math.min(1,dt*24);
 return true
}
function wireCatch(h){
 if(h.body||h.carry)return false;
 for(let o of items)if(canGripWire(o)){
  let q=nearWire(o,{x:h.x,y:h.y+108});
  if(q.d>13||geometry(items).some(a=>solid(a)&&sceneOverlap(a,q.x-8,q.y-108,16,101)))continue;
  let i=Math.min(o.points.length,Math.floor(q.u));
  Object.assign(h,{ledge:o,wireSpan:i,wireT:q.u-i,x:q.x,y:q.y-108,ground:false,under:true,attack:0,run:false,crouch:false,vx:0,vy:0,slide:0});return true
 }
 return false
}
function wireGrip(h,shift,dir,dt){
 let o=h.ledge;
 if(!shift||!canGripWire(o)||edges.has('Space')){
  h.ledge=null;h.under=false;h.grace=.34;h.vy=edges.has('Space')?420:-60;edges.delete('Space');return false
 }
 let pts=supportsOf(o),i=h.wireSpan,t=h.wireT,a=pts[i],b=pts[i+1];
 let dx=b.x-a.x,dy=b.y-a.y,sag=spanSag(o,i,a,b);
 let drive=dir*Math.sign(dx)||(+keys.has('KeyW')-keys.has('KeyS'))*Math.sign(dy);
 t+=drive*115*dt/Math.max(1,Math.hypot(dx,dy-4*sag*(1-2*t)));
 if(t>1&&i<pts.length-2){i++;t=0}else if(t<0&&i>0){i--;t=1}
 t=clamp(t,0,1);a=pts[i];b=pts[i+1];
 let p=spanPoint(a,b,t,spanSag(o,i,a,b));
 if(!geometry(items).some(v=>solid(v)&&sceneOverlap(v,p.x-8,p.y-108,16,101))){
  h.move=Math.hypot(h.x-p.x,h.y-p.y);h.step+=h.move*.13;
  h.x=p.x;h.y=p.y-108;h.wireSpan=i;h.wireT=t
 }
 if(!wireMotion.has(o))wireMotion.set(o,new Map());
 let spans=wireMotion.get(o);if(!spans.has(h.wireSpan))spans.set(h.wireSpan,{offset:0,v:0});
 h.yaw+=((h.face>0?.25:Math.PI-.25)-h.yaw)*Math.min(1,dt*24);return true
}
function damageWires(hits,test,projectile=false){
 for(let o of items)if(physical(o)&&(!projectile||!o.background)&&!hits.has(o)){
  let pts=wireCurve(o);
  for(let i=1;i<pts.length;i++){
   let a=pts[i-1],b=pts[i],dx=b.x-a.x,dy=b.y-a.y,w=Math.hypot(dx,dy);
   if(!w||!test({x:(a.x+b.x-w)/2,y:(a.y+b.y)/2-3,w,h:6,rotation:-Math.atan2(dy,dx)*180/Math.PI}))continue;
   hits.add(o);
   let m=wireWear.get(o)||{hits:0};m.hits++;wireWear.set(o,m);
   spark((a.x+b.x)/2,(a.y+b.y)/2,'#ffd77c',10);
   if(!wireHealth(o)){
    m.cut=splitWire(pts,a,b);rebuildPower();tell('Кабель оборван');
    if(hero.ledge===o)Object.assign(hero,{ledge:null,under:false,grace:.3,vy:-60})
   }else tell('Прочность кабеля · '+wireHealth(o)+' / '+wireStrength(o));
   break
  }
 }
}

function beamPoint(o,side){
 let a=angle(o),x=side*o.beam/2,y=o.h/2+o.range;
 return {x:o.x+o.w/2+x*Math.cos(a)-y*Math.sin(a),y:o.y+o.h/2-x*Math.sin(a)-y*Math.cos(a)}
}
function inspectDevice(){
 if(!viewing||!hoverPoint||panDrag)return false;
 let {u,v}=hoverPoint,p={x:cam+u/zoom,y:pan+(base-v)/zoom};
 let o=lifts.find(l=>contains(motorBox(l),p))||items.find(a=>powerDevice(a)&&a.t!=='lift'&&contains(a,p))
  
  ||items.find(a=>a.t==='cable'&&a.visible&&!wireWear.get(a)?.cut&&wireDistance(a,p)<6/zoom);
 let tip=null;
 for(let [wire,m] of wireWear)if(m.cut&&items.includes(wire)){
  let paths=loosePaths(wire,wireCurve(wire),m.cut);
  let i=paths.findIndex(line=>line.some((a,j)=>{
   if(!j)return false;let b=line[j-1],dx=b.x-a.x,dy=b.y-a.y;
   let t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
   return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)<9/zoom
  }));
  if(i>=0){o=wire;tip=m.cut.ends[i];break}
 }
 if(!o)return false;
 let text=tip?(tip.live?'⚡ Обрыв · Под напряжением':'Обрыв · Без напряжения'): (o.t==='lift'?'Двигатель':types[o.t][0])+' · '+statusOf(o)+(o.t==='cable'?' · '+wireHealth(o)+' / '+wireStrength(o):'');
 ctx.save();ctx.font='bold 14px system-ui';ctx.textAlign='left';
 let w=ctx.measureText(text).width+26,x=clamp(u+15,4,W-w-4),y=clamp(v-48,4,H-40);
 ctx.fillStyle='#102330f2';ctx.beginPath();ctx.roundRect(x,y,w,36,9);ctx.fill();
 ctx.fillStyle=o.motorBroken?'#ff8177':tip?.live?'#ffe87e':powered(o)?'#85ffdb':'#ffc278';ctx.fillText(text,x+13,y+23);ctx.restore();return true
}
function powerDown(p,old,event){
 if(tool==='cable'){routeWireClick(p,event.shiftKey);return true}
 if(tool!=='select')return false;
 let motor=items.slice().reverse().find(o=>o.t==='lift'&&deviceHit(o,p));
 if(motor&&!(sel?.t==='cable'&&[sel.a,sel.b].some(e=>e.ref===motor.uid&&Math.hypot(port(motor).x-p.x,port(motor).y-p.y)<11/zoom))){
  let box=motorBox(motor);
  sel=motor;drag={p,old,mode:'motor',cx:box.x+36,cy:box.y+18};panel();return true
 }
 let found=!routing&&!items.some(o=>powerDevice(o)&&deviceHit(o,p))&&wireAt(p);
 if(found&&event.shiftKey){junctionAt(found.o,found.q);return true}
 if(sel?.t==='lamp')for(let side of [-1,0,1]){
  let q=beamPoint(sel,side);
  if(Math.hypot(q.x-p.x,q.y-p.y)<10/zoom){drag={p,old,mode:'beam',side};return true}
 }
 if(sel?.t==='cable'){
  let idx=sel.points.findIndex(q=>Math.hypot(p.x-q.x,p.y-q.y)<9/zoom);
  if(idx>=0){drag={p,old,mode:'bend',idx};return true}
 }
 if(sel?.t==='cable')for(let k of ['a','b']){
  let q=endPoint(sel[k]);
  if(Math.hypot(q.x-p.x,q.y-p.y)<11/zoom){drag={p,old,mode:'wire',k};return true}
 }
 if(found){selectSpan(found.o,found.q.u);return true}
 return false
}
function powerPanel(o,bar,btn,dropdown){
 if(o.t==='generator')dropdown('При запуске',[[1,'Включён'],[0,'Отключён']],+o.enabled,v=>o.enabled=!!+v);
 if(o.t==='lamp')for(let [k,label] of [['range','Дальность'],['beam','Ширина потока']]){
  let i=document.createElement('input');Object.assign(i,{type:'number',min:20,max:6000,step:10,value:o[k]});
  i.onchange=()=>edit(()=>o[k]=clamp(Math.round(+i.value),20,6000));bar.append(label,i)
 }
 let badge=document.createElement('b');badge.style.color=powered(o)?'#81efbd':'#ffb77a';badge.textContent=statusOf(o);bar.append(badge);
 if(powerDevice(o))btn(o.t==='lift'?'＋ Кабель от двигателя':'＋ Кабель',()=>{choose('cable');cableStart=port(o);sel=null;panel()});
 if(o.t==='junction'){
  let label=document.createElement('label'),check=document.createElement('input');
  check.type='checkbox';check.checked=isSwitch(o);
  check.style.cssText='width:17px;height:17px;vertical-align:middle;accent-color:#72dfc1';
  check.onchange=()=>edit(()=>o.isSwitch=check.checked);
  label.append(check,' Выключатель');bar.append(label);
  for(let c of items.filter(c=>c.t==='cable'&&(c.a.ref===o.uid||c.b.ref===o.uid)))btn('Кабель №'+(items.indexOf(c)+1),()=>{sel=c;choose('select');panel()})
 }
 if(o.t==='cable'){
  wireProps(o,bar,dropdown,btn);
  for(let k of ['a','b']){
   let rows=[['','Свободный конец'],...items.filter(powerDevice).map(a=>[a.uid,a.t==='lift'?'Двигатель лифта ('+Math.round(port(a).x)+', '+Math.round(port(a).y)+')':types[a.t][0]+' ('+a.x+', '+a.y+')'])];
   dropdown(k==='a'?'Начало':'Конец',rows,o[k].ref||'',v=>{
    let {x,y}=endPoint(o[k]);o[k]=v?port(nodes.get(v)):{x,y}
   })
  }
  btn('Удалить кабель',remove)
 }
}
function nearbySource(h){
 return items.filter(o=>(o.t==='generator'||isSwitch(o))&&touches(h.x-34,h.y,68,96,o)).sort((a,b)=>Math.abs(port(a).x-h.x)-Math.abs(port(b).x-h.x))[0]
}
function toggleSource(h){
 let o=nearbySource(h);if(!o||picker)return false;
 if(isSwitch(o)){
  switches.set(o,!switchClosed(o));rebuildPower();tell(statusOf(o));return true
 }
 if(!damaged.has(o)){switches.set(o,!sourceOn(o));rebuildPower()}
 tell('Источник питания · '+statusOf(o));return true
}
function destroySource(o){
 if(damaged.has(o))return;
 damaged.add(o);rebuildPower();spark(o.x+o.w/2,o.y+o.h/2,'#ffb247',28);tell('Источник питания сломан')
}
function breakMotor(l){
 if(l.motorBroken)return;
 l.motorBroken=true;l.queue.length=0;l.target=null;
 if(picker?.l===l)picker=null;
 if(!l.broken){l.vy=0;l.prevTop=l.y+l.h}
 let m=motorBox(l);
 spark(m.x+36,m.y+18,'#ff9348',26);tell('Двигатель лифта сломан')
}
function hitSources(x,y,w,h,projectile){
 if(projectile)for(let l of lifts){
  if(projectile.ropeHits?.has(l))continue;
  let box=motorBox(l);
  if(touches(x,y,w,h,box)){breakMotor(l);(projectile.ropeHits??=new Set()).add(l);continue}
  if(l.mode!=='rope')continue;
  let cx=l.x+l.w/2,bottom=ropeBottom(l);
  if(x>cx+3||x+w<cx-3||y>l.anchor||y+h<bottom)continue;
  let hitY=Math.abs(projectile.vy)>Math.abs(projectile.vx)?(projectile.vy>0?y+h:y):y+h/2;
  cutCable(l,clamp(hitY,bottom,l.anchor));(projectile.ropeHits??=new Set()).add(l)
 }
 if(projectile)damageWires(projectile.wireHits??=new Set(),c=>touches(x,y,w,h,c),true);
 for(let o of items)if(o.t==='generator'&&!damaged.has(o)&&touches(x,y,w,h,o))destroySource(o)
}
function strikeSources(h){
 let spin=h.kind!=='punch';
 if(!h.attack||h.quiet||h.age<(spin?.16:.06)||h.age>(spin?.36:.24))return;
 h.victims??=new Set();
 strikeLiftables(h,h.kind==='tail'?86:spin?64:50,h.kind==='sweep'?12:aimHeight(h));
 if(h.upperStrike&&!h.doorHit)h.doorHit=strikeDoors(h);
 for(let l of lifts){
  if(h.victims.has(l))continue;
  let reach=h.kind==='tail'?86:spin?64:50,origin=h.kind==='sweep'?12:aimHeight(h);
  if(inStrike(h,motorBox(l),reach,8,origin)){breakMotor(l);h.victims.add(l);continue}
  if(l.mode!=='rope')continue;
  let cx=l.x+l.w/2,lo=ropeBottom(l),d=direction(h);
  if(h.y+origin>l.anchor&&d.y>=0)continue;
  if(lo>=l.anchor||!inStrike(h,{x:cx-3,y:lo,w:6,h:l.anchor-lo},reach,8,origin))continue;
  let t=Math.abs(d.x)>.001?clamp((cx-h.x)/d.x,reach*.25,reach):reach;
  cutCable(l,clamp(h.y+origin+d.y*t,lo,l.anchor));h.victims.add(l)
 }
 damageWires(h.victims,o=>inStrike(h,o,h.kind==='tail'?86:spin?64:50,8,h.kind==='sweep'?12:aimHeight(h)));
 for(let o of items)if(o.t==='generator'&&!damaged.has(o)&&inStrike(h,o,h.kind==='tail'?86:spin?64:50,8,h.kind==='sweep'?12:aimHeight(h)))destroySource(o)
}
function powerArt(o){
 let on=powered(o),dead=playing&&damaged.has(o);
 if(o.t==='junction'){
  if(isSwitch(o)){
   let closed=switchClosed(o);
   ctx.save();ctx.translate(o.x-cam,base-o.y-o.h);ctx.scale(o.w/20,o.h/20);
   ctx.fillStyle='#13202c';ctx.fillRect(0,0,20,20);
   ctx.fillStyle=closed?(on?'#76f1bd':'#acbfca'):'#ff805c';ctx.fillRect(2,2,16,16);
   ctx.fillStyle='#182a37';ctx.fillRect(5,3,10,14);
   ctx.fillStyle='#f8f2d5';ctx.fillRect(6,closed?4:10,8,6);
   ctx.restore();return
  }
  if(playing&&!items.some(c=>c.t==='cable'&&c.visible&&(c.a.ref===o.uid||c.b.ref===o.uid)))return;
  let x=o.x-cam,y=base-o.y-o.h;
  ctx.fillStyle='#192532';ctx.fillRect(x,y,o.w,o.h);ctx.fillStyle=on?'#ffc348':'#a7bbc6';ctx.fillRect(x+3,y+3,o.w-6,o.h-6);
  ellipseAt(x+o.w/2,y+o.h/2,4,4,'#243342');return
 }
 ctx.save();ctx.translate(o.x-cam,base-o.y-o.h);ctx.scale(o.w/60,o.h/(o.t==='lamp'?20:80));
 function box(x,y,w,h,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
 if(o.t==='lamp'){
  box(0,0,60,17,5,'#182937');box(3,2,54,8,3,'#64798b');box(5,9,50,9,3,'#222e39');
  ctx.shadowBlur=on?18:0;ctx.shadowColor='#ffe276';box(7,11,46,7,3,on?'#fff5b9':'#8699a4')
 }else{
  let generator=o.t==='generator';
  box(0,0,60,80,5,'#152333');box(3,3,54,72,4,generator?'#bb6f29':'#39617a');
  box(5,4,50,4,2,generator?'#ffcd72':'#8cb9c9');box(7,13,46,42,4,'#1b2c39');
  if(generator){
   ctx.fillStyle=dead?'#625b54':'#ffd170';ctx.beginPath();ctx.moveTo(32,16);ctx.lineTo(17,37);ctx.lineTo(28,37);ctx.lineTo(25,52);ctx.lineTo(43,28);ctx.lineTo(32,28);ctx.closePath();ctx.fill()
  }else{
   ctx.save();ctx.translate(30,34);ctx.rotate(on?clock*5:0);
   for(let j=0;j<5;j++){ctx.rotate(Math.PI*2/5);box(-4,-17,9,15,4,on?'#7fe3d3':'#697e89')}
   ellipseAt(0,0,6,6,'#16242e');ctx.restore()
  }
  for(let i=0;i<3;i++)box(9,60+i*4,22,2,1,'#192a35');
  if(dead){ctx.strokeStyle='#fc705b';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(14,17);ctx.lineTo(46,51);ctx.moveTo(46,17);ctx.lineTo(14,51);ctx.stroke()}
  ellipseAt(44,65,8,8,'#1a2631');ctx.shadowColor=on?'#74ffd4':'#ff774f';ctx.shadowBlur=on?12:0;
  ellipseAt(44,65,5,5,on?'#83ffc6':dead?'#ff664a':'#566674')
 }
 ctx.restore()
}
// Clip rays against each solid in its own local coordinate system.
// A permanent aperture belongs to the level. Only its removable lid is a body.
function hatchFrame(o,objects){
 let c=Math.cos(angle(o)),s=Math.sin(angle(o)),cx=o.x+o.w/2,cy=o.y+o.h/2;
 let top=o.h/2,bottom=-top;
 // Measure the connected floor along the local normal, including stacked layers.
 let layers=[];
 for(let a of objects){
  if(!['earth','wall','sealed','platform','stairs'].includes(a.t))continue;
  let p=localPoint(a,{x:cx,y:cy}),q=localPoint(a,{x:cx+s,y:cy+c});
  let lo=-Infinity,hi=Infinity;
  for(let axis of ['x','y']){
   let d=q[axis]-p[axis],size=axis==='x'?a.w:a.h;
   if(Math.abs(d)<1e-8){if(p[axis]<=0||p[axis]>=size)hi=-Infinity;continue}
   let f=-p[axis]/d,g=(size-p[axis])/d;
   lo=Math.max(lo,Math.min(f,g));hi=Math.min(hi,Math.max(f,g))
  }
  if(lo<hi&&lo<top-.001)layers.push([lo,hi])
 }
 layers.sort((a,b)=>b[1]-a[1]);
 for(let [lo,hi] of layers)if(hi>=bottom-.001)bottom=Math.min(bottom,lo);
 let p=(x,y)=>({x:cx+c*x+s*y,y:cy-s*x+c*y});
 let points=[p(-o.w/2,top),p(o.w/2,top),p(o.w/2,bottom),p(-o.w/2,bottom)];
 let deck={t:'platform',hatchDeck:true,x:o.x,y:o.y,w:o.w,h:o.h,rotation:o.rotation||0};
 return {source:o,points,deck,depth:top-bottom}
}
function frameArt(f){
 let o=f.source,w=o.w,h=f.depth;
 ctx.save();ctx.translate(o.x+o.w/2-cam,base-o.y-o.h/2);ctx.rotate(angle(o));ctx.translate(-w/2,-o.h/2);
 ctx.fillStyle='#132533';ctx.fillRect(0,0,w,h);
 ctx.fillStyle='#263e4d';ctx.fillRect(5,3,w-10,h-3);
 for(let x of [0,w-5]){
  ctx.fillStyle='#52707c';ctx.fillRect(x,0,5,h);
  ctx.fillStyle='#a1b5b6';ctx.fillRect(x,0,1,h);
  ctx.fillStyle='#f6b74e';for(let j=6;j<h;j+=20)ctx.fillRect(x,j,5,4)
 }
 ctx.fillStyle='#79e0ca';ctx.fillRect(0,0,w,2);
 for(let x=6;x<w-5;x+=12)ctx.fillRect(x,3,6,2);
 ctx.restore()
}
function fixedLid(b){
 let o=b.mount;
 return !!o&&b!==hero?.carry&&!b.flying&&!b.vx&&!b.vy&&Math.abs(b.x-o.x-o.w/2)<=Math.min(b.w/4,12)&&Math.abs(b.y-o.y)<.01
}
function hatchDrop(h){
 let decks=openings(items)?.decks||[];
 let on=o=>Math.abs((sliceAt(o,h.x)?.top??Infinity)-h.y)<1;
 return decks.some(on)&&!covers().some(on)||lifts.some(l=>l.mode==='rope'&&l.roofOpen&&slabs(l).some(o=>o.hatchDeck&&on(o)))
}
// A placed hatch has one runtime body. The level object stays unchanged.
function hatchShape(b){
 return {t:'cover',body:b,x:b.x-b.w/2,y:b.y,w:b.w,h:b.h,rotation:(b.angle||0)*180/Math.PI,transparent:b.transparent}
}
function covers(objects=items,optical=false){
 if(!playing)return objects.filter(o=>o.t==='hatch'&&(!optical||!o.transparent));
 let list=objects===items?barrels:barrelMap.get(rooms.findIndex(r=>r.items===objects))||[];
 let result=[];
 for(let b of list){
  if(b.t!=='hatch'||b.dead||b===hero?.carry||optical&&b.transparent||!optical&&(b.flying||b.vy!==0))continue;
  result.push(hatchShape(b))
 }
 return result
}
function surfaces(objects){
 let plates=covers(objects),baseList=geometry(objects);
 return plates.length?baseList.concat(plates):baseList
}
function lightBlockers(){
 let walls=geometry(items).filter(o=>(solid(o)||oneWay(o))&&!glass(o));
 if(playing)walls.push(...doorBlocks(),...cabinSurfaces(items));
 return walls.concat(covers(items,true))
}
function visibilityAt(h){
 let p={x:h.x,y:h.y+(h.slide||h.crouch?32:55)};
 if(!items.some(o=>o.t==='back'&&!broken.has(o)&&contains(o,p)))return 100;
 let blockers;
 for(let lamp of items){
  if(lamp.t!=='lamp'||!powered(lamp))continue;
  let q=localPoint(lamp,p),t=-q.y/lamp.range;
  if(t<0||t>1)continue;
  let half=lamp.w*.38*(1-t)+lamp.beam*.5*t,k=(q.x-lamp.w/2)/half;
  if(Math.abs(k)>1)continue;
  let a=angle(lamp),dx=lamp.w*.38*k;
  let start={x:lamp.x+lamp.w/2+Math.cos(a)*dx-Math.sin(a)*lamp.h/2,
             y:lamp.y+lamp.h/2-Math.sin(a)*dx-Math.cos(a)*lamp.h/2};
  if(beamFraction(start,p,blockers??=lightBlockers())>=1)return 100
 }
 return 50
}
function hatchArt(b){
 let {w,h}=b;
 ctx.save();ctx.translate(b.x-cam,base-b.y-h/2);ctx.rotate(b.angle||0);ctx.translate(-w/2,-h/2);
 function rect(x,y,width,height,color){ctx.fillStyle=color;ctx.fillRect(x,y,width,height)}
 if(b.transparent){
  rect(0,0,w,4,'#1c303e');rect(0,h-4,w,4,'#13232e');
  for(let i=0;i<w-3;i+=10){rect(i,2,4,h-4,'#203946');rect(i,2,1.6,h-4,'#b1c7ce')}
  for(let i=13;i<h-5;i+=12)rect(0,i,w,2,'#41606f')
 }else{
  rect(0,0,w,h,'#233546');rect(4,4,w-8,h-8,'#546b7b');
  for(let i=10;i<w-9;i+=12)rect(i,5,3,h-10,'#3a5261');
  rect(w/2-9,h/2-4,18,8,'#1d303e');rect(w/2-7,h/2-2,14,3,'#9babb0')
 }
 rect(0,0,w,2,'#bdd6d7');rect(0,h-2,w,2,'#122434');
 for(let x of [0,w-7]){
  rect(x,1,7,h-2,'#334958');rect(x+1,2,5,3,'#edbb62');rect(x+1,h-6,5,3,'#edbb62')
 }
 ctx.restore()
}
// Distribute weight across the lips of an opening instead of loading only its centre.
function hatchRims(b){
 // A flush lid rests on the two edges of a matching opening.
 if(b.t!=='hatch')return null;
 if(b.rotation%180)return fixedLid(b)?[]:null;
 let left=b.x-b.w/2,right=b.x+b.w/2;
 let sides=[[],[]];
 for(let o of geometry(items)){
  if(!solid(o)&&!oneWay(o))continue;
  let [lo,hi]=span(o);
  if(Math.abs(hi-left)<.01)sides[0].push({o,top:sliceAt(o,hi)?.top,x:left});
  if(Math.abs(lo-right)<.01)sides[1].push({o,top:sliceAt(o,lo)?.top,x:right})
 }
 for(let a of sides[0])for(let c of sides[1])if(Math.abs(a.top-c.top)<.01&&Math.abs(a.top-b.y-b.h)<.1)return [a,c];
 return fixedLid(b)?[]:null
}

function loadHatch(b,weight,y=b.y){
 let rims=hatchRims(b);
 if(rims){
  for(let {o,x,top} of rims)if(o.t==='wall'){
   let sheet=o.sheet||o;barrelLoads.set(sheet,(barrelLoads.get(sheet)||0)+weight/2);
   press(sheet,x,top,0,-1,weight/2)
  }
  return
 }
 let supports=[],total=0;
 for(let o of geometry(items)){
  if(!solid(o)&&!oneWay(o))continue;
  let [l,r]=span(o),left=Math.max(l,b.x-b.w/2),right=Math.min(r,b.x+b.w/2);
  if(left>=right)continue;
  let x=clamp(b.x,left,right);
  let section=sliceAt(o,x);if(!section||Math.abs(section.top-y)>1)continue;
  supports.push({o,x,width:right-left});total+=right-left
 }
 for(let {o,x,width} of supports){
  if(o.t!=='wall')continue;
  let sheet=o.sheet||o,share=weight*width/total;
  barrelLoads.set(sheet,(barrelLoads.get(sheet)||0)+share);
  press(sheet,x,y,0,-1,share)
 }
}

function beamFraction(a,b,blockers,objects=items){
 let mask=openings(objects);
 let max=1;
 for(let o of blockers){
  if(o.hatchDeck)continue;
  if(o.planes){max=slopeRay(o,a,b,max);continue}
  let p=localPoint(o,a),q=localPoint(o,b),lo=0,hi=max;
  for(let axis of ['x','y']){
   let d=q[axis]-p[axis],size=axis==='x'?o.w:o.h;
   if(Math.abs(d)<1e-8){if(p[axis]<0||p[axis]>size)hi=-1;continue}
   let f=-p[axis]/d,g=(size-p[axis])/d;
   lo=Math.max(lo,Math.min(f,g));hi=Math.min(hi,Math.max(f,g))
  }
  if(lo<=hi&&hi>0)max=o.t==='lining'||o.t==='cover'||o.t==='cabin'?lo:Math.min(max,exposedContact(mask,a,b,lo,hi))
 }
 return max
}
function lights(){
 let lamps=items.filter(o=>o.t==='lamp'&&powered(o));
 if(!lamps.length)return;
 let walls=lightBlockers();
 for(let o of lamps){
  let a=angle(o),c=Math.cos(a),s=Math.sin(a),start={x:o.x+o.w/2-s*o.h/2,y:o.y+o.h/2-c*o.h/2},end=beamPoint(o,0);
  let blockers=walls.filter(w=>Math.hypot(w.x+w.w/2-start.x,w.y+w.h/2-start.y)<=o.range+o.beam+o.w+Math.hypot(w.w,w.h)/2);
  let x=start.x-cam,y=base-start.y,ends=[],n=clamp(Math.ceil(o.beam/5),24,96);
  ctx.save();ctx.globalCompositeOperation='screen';
  ctx.beginPath();ctx.moveTo(x-c*o.w*.38,y-s*o.w*.38);
  for(let j=0;j<=n;j++){
   let k=j*2/n-1,p={x:start.x+c*k*o.w*.38,y:start.y-s*k*o.w*.38},q=beamPoint(o,k);
   let t=beamFraction(p,q,blockers),u=p.x+(q.x-p.x)*t-cam,v=base-p.y-(q.y-p.y)*t;
   ctx.lineTo(u,v);ends.push([u,v,t])
  }
  ctx.lineTo(x+c*o.w*.38,y+s*o.w*.38);ctx.closePath();
  let g=ctx.createLinearGradient(x,y,end.x-cam,base-end.y);
  g.addColorStop(0,'#fff2abdf');g.addColorStop(.35,'#ffd56d80');g.addColorStop(1,'#ffc4501a');ctx.fillStyle=g;ctx.fill();
  ctx.strokeStyle='#ffe699aa';ctx.lineWidth=4;ctx.shadowBlur=12;ctx.shadowColor='#ffc245';ctx.beginPath();
  for(let i=1;i<ends.length;i++){
   let [u,v,t]=ends[i],[a,b,f]=ends[i-1];
   if(t<1&&f<1&&Math.abs(t-f)<.04){ctx.moveTo(a,b);ctx.lineTo(u,v)}
  }
  ctx.stroke();ctx.restore()
 }
}
function powerHandles(){
 if(sel?.t==='lift'&&tool==='select'){let p=port(sel);ellipseAt(p.x-cam,base-p.y,4/zoom,4/zoom,'#ffcf52')}
 if(tool==='cable'||sel?.t==='cable'){
  for(let o of items)if(powerDevice(o)){let p=port(o);ellipseAt(p.x-cam,base-p.y,9/zoom,9/zoom,'#132b37');ellipseAt(p.x-cam,base-p.y,6/zoom,6/zoom,powered(o)?'#ffcd59':'#88f2df')}
  if(cableStart&&(cableCursor||bends.length))wireArt({a:cableStart,b:cableCursor||bends.at(-1),points:bends},true);
  if(sel?.t==='cable')wireArt(sel,true)
 }
 if(sel?.t==='lamp'&&tool==='select'){
  let o=sel,p=port(o),points=[-1,0,1].map(k=>beamPoint(o,k));
  ctx.save();ctx.setLineDash([6/zoom,4/zoom]);strokeWorld([p,...points,p].map(q=>[q.x,q.y]),'#ffef9a',1.8/zoom);ctx.restore();
  points.forEach((q,i)=>{ellipseAt(q.x-cam,base-q.y,9/zoom,9/zoom,'#173044');ellipseAt(q.x-cam,base-q.y,6/zoom,6/zoom,i===1?'#8fffe1':'#ffcc66')})
 }
}

function activate(n){bends=[];cableStart=cableCursor=cableDown=null;routing=null;active=n;items=rooms[n].items;items.forEach(surfaceDefaults);items.forEach(electricalDefaults);rebuildPower();sel=null;drag=null;ghost=null}
function migrate(arr,split=false){
 let list=split?[{name:'Двор и мастерская',items:arr.filter(o=>o.x<3000)},{name:'Кладовая',items:arr.filter(o=>o.x>=3000).map(o=>({...o,x:o.x-3060})).concat({t:'spawn',x:360,y:0,w:40,h:100})}]:[{name:'Комната 1',items:arr}];
 let all=list.flatMap((r,n)=>portals(r).map((o,i)=>({o,n,id:i+1})));
 for(let p of all){let q=all.find(a=>a!==p&&a.o.link===p.o.link);Object.assign(p.o,{id:p.id,to:q?.n??p.n,dest:q?.id||0})}
 return {rooms:list,active:0,start:0}
}
function switchTo(n){activate(n);home();panel();persist()}
$('rooms').onchange=e=>switchTo(+e.target.value);
$('addRoom').onclick=()=>edit(()=>{rooms.push({name:'Комната '+(rooms.length+1),items:[{t:'spawn',x:200,y:0,w:40,h:100},{t:'floor',x:60,y:-20,w:980,h:20}]});activate(rooms.length-1);home()});
$('roomName').onchange=e=>edit(()=>rooms[active].name=e.target.value.trim()||'Комната '+(active+1));
$('first').onclick=()=>edit(()=>start=active);
function roomOptions(){return rooms.map((r,n)=>[n,(n===start?'★ ':'')+(n+1)+' · '+r.name])}
function options(el,rows,v){el.replaceChildren();for(let [k,label] of rows){let a=document.createElement('option');a.value=k;a.textContent=label;el.append(a)}el.value=v}

function example(){
 items=[];function add(t,x,y,w,h){items.push({t,x,y,w:w||types[t][1],h:h||types[t][2]})}
 add('earth',100,-100,1780);add('spawn',300,0);
 for(let x=140;x<900;x+=120)add('tree',x,0);
 add('barrel',380,0);add('ladder',700,0,60,160);add('glass',880,0,20,120);add('platform',420,60,200);add('platform',660,140,160);
 add('back',920,0,960,340);add('floor',900,340,1000);
 add('floor',920,140,260);add('stairs',1180,0,240,160);add('floor',1420,140,460);
 add('wall',1860,0,20,340);
 for(let x of [960,1120,1280,1460,1580,1760])add('window',x,200);
 for(let x of [1440,1720])add('window',x,40);
 add('door',1080,0);add('door',1560,0);add('door',1680,160);
 add('enemy',780,0);add('enemy',1740,0);add('enemy',3600,0);add('target',560,0);add('target',1480,0);add('target',1780,160);
 add('back',3200,0,760,300);add('floor',3200,-20,760);add('floor',3200,300,760);
 for(let x of [3200,3940])add('wall',x,0,20,300);
 for(let x of [3300,3500,3700,3820])add('window',x,160);
 add('platform',3500,60,180);add('platform',3700,140,200);add('target',3820,0);add('sealedBack',3420,0);add('sealed',3900,0);add('barrel',3540,0);items.at(-1).material='metal';
 for(let x of [940,3300]){add('portal',x,0);items.at(-1).link=1}
 items.find(o=>o.x===1560&&o.t==='door').material='metal';
 restore(JSON.stringify(migrate(items,true)))
}
let liftMap=new Map(),lifts=[],routing=null;
let picker=null;
function driveReady(l){return !l.motorBroken&&!l.broken&&powered(l)}
function onboard(l,a){return a.ground&&Math.abs(a.y-l.y-l.h)<1&&a.x>=l.x&&a.x<=l.x+l.w}
function stationX(l,p){return p.x+p.side*(l.w/2+26)}
function floorAt(l,y){return l.path.findIndex(p=>Math.abs(p.y-y)<25)}
function callLift(l,i){
 if(l.mode==='rope'&&l.broken){
  if(powered(l)&&!l.motorBroken&&l.path[i]&&l.target!==i&&!l.queue.includes(i))l.queue.push(i);
  return
 }
 if(!driveReady(l))return;
 if(!l.broken&&i===l.at&&l.target===null){reopen(l);return}
 if(l.broken||i<0||i>=l.path.length||i===l.target||l.queue.includes(i)||l.target===null&&l.at===i)return;
 l.queue.push(i)
}
function stationNear(a){
 for(let l of lifts)if(l.mode==='rope'){
 if(!l.broken&&onboard(l,a))return {l,inCar:true};
 for(let [i,p] of l.path.entries())if(Math.abs(stationX(l,p)-a.x)<35&&Math.abs(p.y-a.y)<25)return {l,i}
 }
}
function nearDrive(h){
 if(!h.ground&&!h.ladder&&!h.ledge)return;
 return lifts.filter(l=>l.mode==='rope'&&touches(h.x-32,h.y-16,64,138,motorBox(l)))
  .sort((a,b)=>Math.abs(ropeMotor(a).y-h.y-54)-Math.abs(ropeMotor(b).y-h.y-54))[0]
}
function useDrive(h){
 let l=picker?.motor?picker.l:nearDrive(h);
 if(!l||picker&&!picker.motor)return false;
 if(!picker){
  if(!edges.has('KeyQ')&&(!edges.has('KeyE')||stationNear(h)||roofNear(h)||nearbySource(h)))return false;
  edges.delete('KeyE');
  if(l.motorBroken||!powered(l)){tell(l.motorBroken?'Двигатель сломан':'Двигатель без питания');return true}
  picker={motor:true,l,i:l.target??l.at};noticeTime=0;
  return true
 }
 if(l.motorBroken||!powered(l)||nearDrive(h)!==l||edges.has('Space')||h.ledge&&!keys.has('ShiftLeft')&&!keys.has('ShiftRight')){
  picker=null;tell('Связь с двигателем прервана');return false
 }
 if(edges.has('KeyW'))picker.i=Math.min(l.path.length-1,picker.i+1);
 if(edges.has('KeyS'))picker.i=Math.max(0,picker.i-1);
 if(edges.has('KeyE')){
  let i=picker.i;picker=null;edges.delete('KeyE');callLift(l,i);
  tell((l.broken?'Трос · Этаж ':'Кабина · Этаж ')+(i+1))
 }
 return true
}
function usePanel(h){
 if(picker){
 let {l}=picker;
 if(!driveReady(l)||!onboard(l,h)){picker=null;return false}
 if(edges.has('KeyW'))picker.i=Math.min(l.path.length-1,picker.i+1);
 if(edges.has('KeyS'))picker.i=Math.max(0,picker.i-1);
 if(edges.has('KeyE')){let i=picker.i;picker=null;callLift(l,i);tell('Этаж '+(i+1));noticeTime=.7}
 return true
 }
 if(!edges.has('KeyE'))return false;
 let near=stationNear(h);if(!near)return false;
 let {l,i,inCar}=near;
 if(l.motorBroken)tell('Двигатель лифта сломан');else if(!powered(l))tell('Лифт · Нет питания');
 else if(l.broken){callLift(l,i);tell('Обрыв · Вызов троса на этаж '+(i+1))}
 else if(inCar){picker={l,i:l.target??l.at};noticeTime=0}
 else{callLift(l,i);tell(l.at===i&&l.target===null?'Кабина на этаже':'Вызов принят · '+(i+1));noticeTime=1}
 return true
}
function makeGate(){return {open:0,broken:false,kicked:0}}
function gateX(l,side){return l.x+(side===1?l.w:0)}
function atDoor(l,p){
 return [hero,...guards].some(a=>a.hp>0&&Math.abs(a.x-gateX(l,p.side))<17&&a.y<p.y+111&&a.y+(a.slide>0||a.crouch?72:102)>p.y+2)
}
function reopen(l){l.phase='opening';l.wait=l.pause}
function eachGate(l,fn){
 for(let side of [-1,1])fn(l.cab[side],gateX(l,side),l.y+l.h,side,true);
 if(l.shaft)l.path.forEach((p,i)=>fn(l.gates[i],gateX(l,p.side),p.y,p.side,false))
}
function gateTick(l,dt){
 let stopped=!l.broken&&l.target===null,p=l.path[l.at];
 let occupied=stopped&&atDoor(l,p);
 if(occupied&&l.phase==='closing')reopen(l);
 let opening=stopped&&['opening','open'].includes(l.phase);
 let closed=true,ready=true;
 eachGate(l,(g,x,y,side,car)=>{
 if(g.broken)return;
 let activeGate=stopped&&side===p.side&&(car||Math.abs(y-p.y)<.1);
 let want=activeGate&&opening||g.kicked>clock;
 if(!want&&g.open>0&&atDoor(l,{side,y}))want=true;
 g.open=clamp(g.open+dt*(want?(g.kicked>clock?9:2.9):-2.45),0,1);
 if(activeGate&&g.open<1)ready=false;
 if((car||activeGate)&&g.open>0)closed=false
 });
 if(!stopped)return;
 if(l.phase==='opening'&&ready){l.phase='open';l.wait=l.pause}
 else if(l.phase==='open'){
 l.wait=Math.max(0,l.wait-dt);
 if(!l.wait&&!occupied&&(picker?.l!==l||picker.motor))l.phase='closing'
 }else if(l.phase==='closing'&&closed)l.phase='closed';
}
function dispatch(l,dt){
 if(!driveReady(l))return;
 gateTick(l,dt);
 if(l.target===null){
 if(l.phase!=='closed'||picker?.l===l&&!picker.motor||!l.queue.length)return;
 if([...Object.values(l.cab),...l.gates].some(g=>!g.broken&&(g.open>0||g.kicked>clock)))return;
 if(atDoor(l,l.path[l.at])){reopen(l);return}
 l.target=l.queue.shift()
 }
 let dy=l.path[l.target].y-l.h-l.y;
 if(Math.abs(dy)<=l.speed*dt){l.y+=dy;l.at=l.target;l.target=null;reopen(l)}
 else l.y+=Math.sign(dy)*l.speed*dt
}
function strikeDoors(h){
 let reach=h.kind==='tail'?86:64;
 let door=doors.filter(d=>d.state==='closed'&&inStrike(h,{...d,x:d.x-d.w/2},reach))
  .sort((a,b)=>Math.abs(a.x-h.x)-Math.abs(b.x-h.x))[0];
 if(gateAttack(h,reach,door))return true;
 if(!door)return false;
 door.dir=h.face;door.state='broken';door.anim=1;shatter(door);tell('Дверь выломана');return true
}
function gateAttack(h,reach=0,door=null){
 let hit=reach>0;
 if(picker||(!hit&&(!(keys.has('ShiftLeft')||keys.has('ShiftRight'))||!edges.has('KeyE'))))return;
 let nearby=[];
 for(let l of lifts)if(l.mode==='rope')eachGate(l,(g,x,y,side,car)=>{
 if(!g.broken&&g.open<.97&&inStrike(h,{x:x-5,y,w:10,h:108},reach||45))nearby.push({g,x,y,l,car})
 });
 if(!nearby.length)return;
 nearby.sort((a,b)=>Math.abs(a.x-h.x)-Math.abs(b.x-h.x));
 let {x,y,l}=nearby[0];
 if(door&&Math.abs(door.x-h.x)<Math.abs(x-h.x))return;
 
 for(let a of nearby)if(a.x===x&&a.l===l&&Math.abs(a.y-y)<2){
 if(hit)a.g.broken=true;else a.g.kicked=clock+3
 }
 if(hit)shatter({x,y,w:28,h:108,dir:h.face,material:'metal'});
 else{spark(x,y+54);if(l.target===null&&Math.abs(l.path[l.at].y-y)<2)reopen(l)}
 tell(hit?'Двери сорваны с петель':'Двери выбиты');if(!hit)edges.delete('KeyE');return true
}
function gateArt(l){
 if(l.mode!=='rope')return;
 eachGate(l,(g,x,y,side,car)=>{
 if(g.broken)return;
 x=x-cam+side*(car?-4:5);y=base-y;
 let len=112*(1-g.open*g.open*(3-2*g.open));
 ctx.fillStyle='#192837';ctx.fillRect(x-5,y-116,10,5);
 if(len<1)return;
 ctx.fillStyle=car?'#a7c0cf':'#647e92';ctx.fillRect(x-4,y-112,8,len);
 ctx.fillStyle='#31495d';for(let j=9;j<len;j+=13)ctx.fillRect(x-4,y-112+j,8,2);
 ctx.fillStyle='#ffba41';ctx.fillRect(x-5,y-116+len,10,4)
 })
}
const gravity=1250,terminal=790,guardLimit=320,jimmyTerminal=1500,jimmyLimit=1200;
function gravityStep(a,dt){
 a.vy=Math.max(a===hero?-jimmyTerminal:-terminal,a.vy-gravity*dt);
 a.y+=a.vy*dt
}
// One unit is a stationary character. Contacts are valid for one physics step.
const landingsThisStep=new Map(),barrelLoads=new Map();
function barrelMass(b){return b.t==='hatch'?1:b.material==='metal'?1.5:.5}
function actorMass(a){return 1+(a.body?1:0)+(a.carry?barrelMass(a.carry):0)}
function peakLoad(mass,speed){return mass*(1+(Math.max(0,speed)/600)**2)}
function landing(a,speed){
 if(a.hp<=0)return;
 let jimmy=a===hero,limit=jimmy?jimmyLimit:guardLimit;
 let damage=speed<limit?0:1+Math.floor((speed-limit)/80);
 if(jimmy&&speed>120){a.impactLoad=peakLoad(actorMass(a),speed);a.impact=speed;a.impactTime=clock+1.6;a.fallLoss=damage}
 if(!damage)return;
 a.hp=Math.max(0,a.hp-damage);
 if(jimmy){a.safe=Math.max(a.safe,.45);a.rise=.13}
 else{a.down=Math.max(a.down,1.3);a.wind=0;a.ride=null}
 if(jimmy||guards.includes(a))spark(a.x,a.y+6,'#ff815e',14)
}
function showMotion(h){
 let vx=h.displayX||0,vy=h.displayY||0,v=Math.hypot(vx,vy),impact=h.impactTime>clock;
 ctx.save();ctx.translate(W-244,14);ctx.fillStyle='#102331ee';ctx.beginPath();ctx.roundRect(0,0,230,impact?180:130,11);ctx.fill();
 for(let i=0;i<5;i++){ctx.fillStyle=i<h.hp?'#ff735f':'#465263';ctx.fillRect(14+i*27,12,23,8)}
 ctx.textAlign='left';ctx.font='bold 17px system-ui';ctx.fillStyle='#f7f8e8';ctx.fillText(Math.round(v)+' ед/с',14,45);
 ctx.font='14px monospace';ctx.fillStyle='#91ddd6';ctx.fillText('X '+Math.round(vx),14,68);ctx.fillStyle=vy<=-jimmyLimit?'#ff8569':'#ffdf95';ctx.fillText('Y '+Math.round(vy),14,88);
 if(impact){ctx.fillStyle=h.fallLoss?'#ff927a':'#bad7e5';ctx.fillText('Посадка '+Math.round(h.impact)+'  −'+h.fallLoss+' HP',14,115);ctx.fillStyle='#ffdf95';ctx.fillText('Пик Джимми '+h.impactLoad.toFixed(2).replace('.',',')+' чел.',14,139)}
 ctx.fillStyle=h.visibility===50?'#9bd9ff':'#ffdc80';ctx.font='bold 15px system-ui';
 ctx.fillText('Видимость  '+(h.visibility??100)+'%',14,impact?166:115);
 ctx.translate(185,52);ellipseAt(0,0,34,34,'#0a1926');ctx.lineWidth=1;ctx.strokeStyle='#395666';ctx.beginPath();ctx.moveTo(-31,0);ctx.lineTo(31,0);ctx.moveTo(0,-31);ctx.lineTo(0,31);ctx.stroke();
 let color=vy<=-jimmyLimit?'#ff775b':'#79ead3';ellipseAt(0,0,3,3,color);
 if(v>.5){let len=Math.min(31,10+21*v/jimmyTerminal);ctx.rotate(Math.atan2(-vy,vx));ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(len,0);ctx.moveTo(len-6,-4);ctx.lineTo(len,0);ctx.lineTo(len-6,4);ctx.stroke()}
 ctx.restore()
}
function incline(a,x,y){
 if(!a.planes&&(!a.rotation||a.t!=='wall')||broken.has(a.sheet||a))return null;
 let s=sliceAt(a,x);if(!s||Math.abs(s.top-y)>1)return null;
 let left=sliceAt(a,x-.05),right=sliceAt(a,x+.05);
 if(!left&&!right)return null;
 return clamp(((right||s).top-(left||s).top)/(left&&right?.1:.05),-3,3)
}

function moveJimmy(h,dir,dt,started){
 let speed=Math.abs(h.vx),sign=Math.sign(h.vx);
 if(h.kickTime)h.vx=h.wallDir*330;
 else if(h.slide>0&&h.ground){
 let slope=0;
 let inBore=openingAt(items,h.x,h.y+36);
 for(let a of items)if(!inBore&&a.t==='stairs'&&h.x>=a.x&&h.x<=a.x+a.w){
 let k=a.h/a.w*(a.flip?-1:1);
 if(Math.abs(h.y-a.y-(a.flip?a.h:0)-k*(h.x-a.x))<6)slope=k*sign
 }
 for(let a of inBore?openings(items).lining:geometry(items)){let k=incline(a,h.x,h.y);if(k!==null){slope=k*sign;break}}
 if(!started)h.vx=sign*clamp(speed+dt*(slope<-.00001?-slope*850:-400-slope*920),0,680);
 if(Math.abs(h.vx)<8)h.slide=0
 }else if(h.roll&&h.rollDrive&&h.ground){
  h.vx=h.rollDir*Math.max(0,Math.abs(h.vx)-dt*180)
 }else if(h.ground){
 let cap=h.crouch?94:h.run?365:215,accel=dir? (h.crouch?730:h.run?1260:1100):1480;
 if(dir*h.vx<0)accel=6000;else if(h.turn>0)accel=3300;
 let goal=dir*cap;if(h.attack&&h.kind==='kick')goal=0;
 h.vx+=clamp(goal-h.vx,-accel*dt,accel*dt)
 }else if(dir&&!started){
 let goal=dir*((keys.has('ShiftLeft')||keys.has('ShiftRight'))?365:215);
 let control=h.airControl>0?1750:520;
 if(dir*h.vx<Math.abs(goal))h.vx+=clamp(goal-h.vx,-control*dt,control*dt)
 }
 let before=h.x,requested=h.x+h.vx*dt;
 horizontal(h,requested,items,doors,h.vx);
 if(Math.abs(requested-h.x)>.001){h.vx=0;h.slide=0}
 h.move=Math.abs(h.x-before);h.step+=h.move/16
}

function signal(l){return l.broken||l.motorBroken?'#ff4949':!powered(l)?'#485563':l.target!=null?'#ffcf36':'#55f798'}
function landings(l){
 if(l.mode!=='rope')return;
 ctx.save();ctx.font='bold 14px system-ui';ctx.textAlign='center';
 for(let [i,p] of l.path.entries()){
 let x=stationX(l,p)-cam,y=base-p.y,cx=p.x-cam;
 if(!playing){
 ctx.strokeStyle='#ffdc78';ctx.lineWidth=2;ctx.setLineDash([6,3]);ctx.beginPath();ctx.moveTo(cx-l.w/2-10,y);ctx.lineTo(cx+l.w/2+10,y);ctx.stroke();ctx.setLineDash([]);
 ctx.fillStyle='#ffdf86';ctx.fillText(String(i+1),x,y-88)
 }
 ctx.fillStyle='#1a2a3a';ctx.fillRect(x-9,y-56,18,29);ctx.fillStyle='#9bb6c3';ctx.fillRect(x-7,y-54,14,25);
 ellipseAt(x,y-42,6,6,'#163044');ellipseAt(x,y-42,4,4,l.motorBroken||!powered(l)?'#4c5a63':l.queue.includes(i)||l.target===i?'#ffdc60':'#f1ffff');
 if(l.shaft){ellipseAt(x,y-70,9,9,'#162535');ctx.shadowColor=signal(l);ctx.shadowBlur=9;ellipseAt(x,y-70,6,6,signal(l));ctx.shadowBlur=0}
 }
 ctx.restore()
}
function screen(l){
 if(l.mode!=='rope')return;
 let x=l.x-cam+l.w/2,y=base-l.y-l.h-105;
 ctx.save();ctx.fillStyle='#07161d';ctx.fillRect(x-23,y-12,46,24);ctx.fillStyle=signal(l);ctx.textAlign='center';ctx.font='bold 18px monospace';ctx.fillText(l.broken||l.motorBroken?'×':!powered(l)?'—':String((l.target??l.at)+1),x,y+6);ctx.restore()
}
function arrows(o){
 if(o.mode!=='rope')return;
 ctx.save();for(let p of pathOf(o)){
 ctx.save();ctx.translate(p.x-cam,base-p.y);ctx.scale(p.side,1);
 ctx.fillStyle='#143649';ctx.strokeStyle='#71ffdb';ctx.lineWidth=2;
 ctx.beginPath();for(let [x,y] of [[15,-5],[35,-5],[35,-12],[52,0],[35,12],[35,5],[15,5]])ctx.lineTo(x,y);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
 }ctx.restore()
}
function guardRide(e,goal,dt){
 let ride=e.ride;
 if(ride&&!driveReady(ride.l)){e.ride=null;return false}
 if(!ride&&goal&&Math.abs(goal.y-e.y)>50){
 for(let l of lifts){
 if(l.mode!=='rope'||!driveReady(l)||goal.ref&&l.source.uid!==goal.ref)continue;
 let a=floorAt(l,e.y),b=floorAt(l,goal.y);
 if(a<0||b<0||a===b)continue;
 let p=l.path[a];
 if(!onboard(l,e)&&(e.x-p.x)*p.side<0)continue;
 ride=e.ride={l,a,b,phase:'wait',timeout:0};break
 }
 }
 if(!ride)return false;
 let {l,a,b,phase}=ride,p=l.path[a],q=l.path[b];
 let walk=x=>{
 let dx=x-e.x;if(Math.abs(dx)<3)return true;
 e.face=Math.sign(dx);let old=e.x;
 let door=doors.find(d=>d.t==='door'&&d.state==='closed'&&Math.abs(d.x-e.x)<d.w/2+25&&(d.x-e.x)*dx>0&&Math.abs(d.y-e.y)<55);
 if(door){door.state='open';door.closeAt=clock+3;door.dir=e.face}
 horizontal(e,e.x+e.face*Math.min(Math.abs(dx),180*dt));
 e.moving=e.x!==old;e.step+=Math.abs(e.x-old)/12;
 if(!e.moving)ride.timeout+=dt;else ride.timeout=0;
 if(ride.timeout>1.5)e.ride=null;
 return false
 };
 if(phase==='wait'){
 if(onboard(l,e)&&l.target===null&&l.at===a)ride.phase='board';
 else if(walk(stationX(l,p))){callLift(l,a);if(l.at===a&&l.target===null)ride.phase='board'}
 }else if(phase==='board'){
 if(l.at!==a||l.target!==null){ride.phase='wait';return true}
 if(l.phase!=='open'){reopen(l);return true}l.wait=Math.max(.08,l.wait);
 if(walk(p.x)&&onboard(l,e)){callLift(l,b);ride.phase='travel'}
 }else if(phase==='travel'){
 if(!onboard(l,e)){e.ride=null;return false}
 if(l.at===b&&l.target===null)ride.phase='leave';
 }else{if(l.phase!=='open'){reopen(l);return true}l.wait=Math.max(l.wait,.08);if(walk(stationX(l,q)))e.ride=null}
 return true
}

function setupLift(o){
 if(o.motor&&(!Number.isFinite(o.motor.x)||!Number.isFinite(o.motor.y)||Math.max(Math.abs(o.motor.x),Math.abs(o.motor.y))>100000))delete o.motor;
 o.mode=o.mode==='rope'?'rope':'rail';o.speed=Number.isFinite(o.speed)?clamp(o.speed,10,800):120;o.shaft=!!o.shaft;
 o.pause=Number.isFinite(o.pause)?clamp(o.pause,0,30):1;
 if(!Array.isArray(o.stops))o.stops=[];
 if(o.stops.length>1000||o.stops.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.max(Math.abs(p.x),Math.abs(p.y))>200000))throw Error();
 o.side=o.side===-1?-1:1;let used=new Set([0]);if(o.mode==='rope')o.stops=o.stops.filter(p=>!used.has(p.y)&&used.add(p.y));o.stops=o.stops.map(p=>({side:p.side===-1?-1:1,x:o.mode==='rope'?0:p.x,y:p.y})).filter((p,i,a)=>p.x!==(a[i-1]?.x??0)||p.y!==(a[i-1]?.y??0));
 constrainMotor(o);return o
}
function pathOf(o){return [{x:0,y:0,side:o.side},...o.stops].map((p,i)=>({x:o.x+o.w/2+p.x,y:o.y+o.h+p.y,side:p.side===-1?-1:1,idx:i}))}
function liftPanel(o,bar,btn,dropdown){
 bar.append(o.mode==='rope'?'Двигатель · Любая высота на оси троса':o.motor?'Двигатель закреплён · X '+o.motor.x+' Y '+o.motor.y:'Двигатель под платформой · Перетащи корпус для установки на карте');
 if(o.motor)btn(o.mode==='rope'?'К верхнему креплению':'Вернуть под платформу',()=>edit(()=>delete o.motor));
 dropdown('Лифт',[['rail','Направляющая'],['rope','Трос']],o.mode,v=>editMode(v));
 function editMode(v){if(o.mode!==v)delete o.motor;o.mode=v;setupLift(o)}
 function numeric(label,key,min,max,step){let i=document.createElement('input');Object.assign(i,{type:'number',min,max,step,value:o[key]});i.onchange=()=>edit(()=>o[key]=clamp(+i.value,min,max));bar.append(label,i)}
 numeric('Скорость, ед/с','speed',10,800,10);numeric('Стоянка, с','pause',0,30,.1);if(o.mode==='rope')bar.append('До попытки закрыть двери после открытия.');
 dropdown('Шахта',[[0,'Нет'],[1,'Да']],+o.shaft,v=>o.shaft=!!+v);
 btn(routing===o?'✓ Готово':'＋ Задать путь',()=>{choose('select');routing=routing===o?null:o;panel()});
 if(o.stops.length){btn('Убрать последнюю',()=>edit(()=>o.stops.pop()));btn('Очистить путь',()=>edit(()=>o.stops=[]))}
 bar.append('Точек '+(o.stops.length+1)+' · '+(routing===o?'Щёлкай на карте для добавления остановок. Тяни за номер, чтобы передвинуть. Enter — готово.':'Первая точка — середина настила.')+(o.mode==='rope'?' Перетащи стрелку через центр точки, чтобы выбрать выход. Этажи нумеруются снизу вверх. Кабина едет по вызову.':''))
}
function placePoint(o,p,i){
 let x=o.mode==='rope'?0:snap(p.x-o.x-o.w/2),y=snap(p.y-o.y-o.h);
 if(i===undefined){if(o.stops.length<1000)o.stops.push({x,y});setupLift(o)}else o.stops[i]={...o.stops[i],x,y}
}
const pitDepth=5*20;
function liftPit(o,lowest){
 let bottom=lowest.y-o.h-pitDepth;
 return {x:o.x,y:bottom,w:o.w,h:pitDepth+o.h,
  floor:{t:'earth',material:'stone',x:o.x,y:bottom-8,w:o.w,h:8,pitFloor:true}}
}
function runtimeLift(o){
 let path=pathOf(o);if(o.mode==='rope')path.sort((a,b)=>a.y-b.y);
 return {...o,source:o,path,motorBroken:false,roofOpen:false,roofSlide:0,pit:o.mode==='rope'?liftPit(o,path[0]):null,gates:path.map(makeGate),cab:{1:makeGate(),'-1':makeGate()},phase:'opening',queue:[],target:null,at:path.findIndex(p=>!p.idx),next:1,dir:1,wait:o.mode==='rope'?0:o.pause,anchor:Math.max(...path.map(p=>p.y))+160,vy:0,broken:false,landed:false}
}
function cutCable(l,y=ropeBottom(l)){
 if(l.mode!=='rope')return;
 if(y>l.anchor||y<ropeBottom(l))return;
 let tip=y;
 if(l.broken&&tip<=l.ropeTip+.01)return;
 if(!l.broken){l.broken=true;l.vy=0;l.queue=[];l.target=null;if(picker?.l===l)picker=null}
 l.ropeTip=tip;
 if(hero?.ledge===l&&!hero.returnSide){
  if(hero.ropeHand<tip)letGoRope(hero);
  else hero.ropeLast=tip
 }
 spark(l.x+l.w/2,tip,'#ffb053',20);tell('Трос оборван')
}
// The detached end travels to the former roof attachment height of each stop.
function windRope(l,dt){
 if(l.motorBroken||!powered(l))return;
 if(l.target===null){
  if(!l.queue.length)return;
  l.target=l.queue.shift()
 }
 let goal=l.path[l.target].y+120,delta=goal-l.ropeTip,move=l.speed*dt;
 if(Math.abs(delta)<=move){l.ropeTip=goal;l.target=null}
 else l.ropeTip+=Math.sign(delta)*move
}
function roofGap(l){
 let w=Math.min(80,Math.max(12,l.w-24)),x=l.x+(l.w-w)/2;
 return {x,w,y:l.y+l.h+114,h:10}
}
function slabs(l){
 let roof=roofGap(l),edge=roof.x-l.x;
 let deck={t:'cabin',x:l.x,y:l.y,w:l.w,h:l.h};
 if(!l.roofOpen)return [deck,{t:'cabin',x:l.x,y:roof.y,w:l.w,h:10}];
 return [deck,{t:'cabin',x:l.x,y:roof.y,w:edge,h:10},
  {t:'cabin',x:roof.x+roof.w,y:roof.y,w:edge,h:10},
  {...roof,t:'platform',hatchDeck:true}]
}
function roofNear(h){
 for(let l of lifts){
  if(l.mode!=='rope')continue;
  let gap=roofGap(l),dy=h.y-l.y-l.h;
  if(h.x<gap.x-10||h.x>gap.x+gap.w+10||dy< -3||dy>132)continue;
  return {l,above:dy>=114}
 }
}
function toggleRoof(h){
 let near=roofNear(h);
 if(!near||picker||!near.above&&!keys.has('KeyW'))return false;
 let l=near.l,gap=roofGap(l);
 if(l.roofOpen&&([hero,...guards].some(a=>!a.held&&touches(a.x-10,a.y,20,a.crouch?75:105,gap))||
   barrels.some(b=>!b.dead&&b!==hero.carry&&touches(b.x-b.w/2,b.y,b.w,b.h,gap)))){
  tell('Проём занят');return true
 }
 l.roofOpen=!l.roofOpen;
 tell(l.roofOpen?'Люк открыт · Пробел снизу · S + Пробел сверху':'Люк закрыт');
 return true
}
function cabinSurfaces(objects){
 let cars=objects===items?lifts:liftMap.get(rooms.findIndex(r=>r.items===objects))||[];
 return cars.filter(l=>l.mode==='rope').flatMap(slabs).filter(o=>!o.hatchDeck)
}
function tickLifts(dt){
 for(let l of lifts){
 let x=l.x,y=l.y,top=y+l.h,cx=x+l.w/2,h=hero;
 l.roofSlide=clamp(l.roofSlide+(l.roofOpen?1:-1)*dt*6,0,1);
 if(!l.broken&&!driveReady(l)){l.prevTop=top;continue}
 if(l.broken){
 windRope(l,dt);gateTick(l,dt);if(!l.landed){
 gravityStep(l,dt);
 if(l.y<=l.pit.y){
  l.y=l.pit.y;l.landed=true;l.impact=-l.vy;l.vy=0;spark(cx,l.y,'#ffb36b',26)
 }
 }
 }else if(l.mode==='rope'){dispatch(l,dt)}else if(l.wait>0)l.wait-=dt;
 else if(l.path.length>1){
 let p=l.path[l.next],dx=p.x-cx,dy=p.y-top,d=Math.hypot(dx,dy),step=l.speed*dt;
 if(d<=step){l.x=p.x-l.w/2;l.y=p.y-l.h;l.wait=l.pause;if(l.next===0||l.next===l.path.length-1)l.dir*=-1;l.next+=l.dir}
 else{l.x+=step*dx/d;l.y+=step*dy/d}
 }
 l.prevTop=top;
 for(let a of [hero,...guards])if(!a.held&&a.ground&&!a.ladder&&!a.ledge&&(l.shaft||!openingAt(items,a.x,a.y))&&(Math.abs(a.y-top)<.05||l.mode==='rope'&&Math.abs(a.y-top-124)<.05)&&a.x>=x&&a.x<=x+l.w){
 horizontal(a,a.x+l.x-x);a.y+=l.y-y;if(l.impact)landing(a,l.impact)
 }
 l.impact=0;for(let b of barrels)if(!b.dead&&!b.flying&&b!==hero.carry&&(Math.abs(b.y-top)<.05||l.mode==='rope'&&Math.abs(b.y-top-124)<.05)&&b.x>=x&&b.x<=x+l.w){b.x+=l.x-x;b.y+=l.y-y}
 }
}
function liftTrack(o,l){
 let path=l.path,rope=l.mode==='rope',x=o.x+o.w/2;
 ctx.save();ctx.translate(-cam,base);ctx.lineJoin='round';ctx.lineCap='butt';
 function route(w,col,dx=0){
 ctx.beginPath();for(let p of path)ctx.lineTo(p.x+dx,-p.y+8);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()
 }
 if(l.shaft){
 if(rope){
 let bottom=l.pit.y;
 ctx.fillStyle='#192737';ctx.fillRect(x-o.w/2,-l.anchor,o.w,l.anchor-bottom);
 for(let j of [-1,1]){ctx.fillStyle='#435565';ctx.fillRect(x+j*(o.w/2+8)-4,-l.anchor,8,l.anchor-bottom)}
 for(let y=bottom;y<l.anchor;y+=40){ctx.fillStyle='#b7d1dc33';ctx.fillRect(x-o.w/2-12,-y,o.w+24,4)}
 }else{
  ctx.fillStyle='#192737';ctx.strokeStyle='#425364';ctx.lineWidth=4;
  for(let pts of shaftPolygons(o)){ctx.beginPath();for(let p of pts)ctx.lineTo(p.x,-p.y);ctx.closePath();ctx.fill();ctx.stroke()}
 }
 }
 if(rope){
 // Return strand runs behind the working rope. Only the latter is a hit target.
 let motorY=ropeMotor(l).y,returnX=motorY<l.anchor?x+16:x;
 let start=Math.min(-motorY,-l.anchor),length=Math.abs(motorY-l.anchor);
 ctx.fillStyle='#152a34';ctx.fillRect(returnX-4,start,8,length);
 ctx.fillStyle='#74b6bf';ctx.fillRect(returnX-2,start,4,length);
 ctx.fillStyle='#c2e0dc';ctx.fillRect(returnX-1,start,1,length);
 ctx.fillStyle='#273442';ctx.fillRect(x-25,-l.anchor-8,50,12);
 if(returnX!==x){ctx.fillStyle='#74b6bf';ctx.fillRect(x,-l.anchor-2,18,4)}
 let tip=ropeBottom(l),len=l.anchor-tip;
 ctx.fillStyle='#303940';ctx.fillRect(x-3,-l.anchor,6,len);
 ctx.fillStyle='#a5bdc6';ctx.fillRect(x-1,-l.anchor,2,len);
 if(l.broken){
  ctx.fillStyle='#7996a3';for(let y=tip+10;y<l.anchor-2;y+=18)ctx.fillRect(x-2,-y,4,2);
  ctx.strokeStyle='#c2d4d8';ctx.lineWidth=1.6;
  for(let i=-1;i<=1;i++){ctx.beginPath();ctx.moveTo(x+i,-tip-3);ctx.lineTo(x+i*5,-tip+5+i*2);ctx.stroke()}
  ctx.fillStyle='#ec9745';ctx.fillRect(x-4,-tip-5,8,4)
 }
 ellipseAt(x,-l.anchor,9,9,'#c38b31');ellipseAt(x,-l.anchor,4,4,'#293948')
 }else{route(13,'#273949');route(7,'#8599a5');route(2,'#d7e6ea')}
 for(let p of path)if(!rope||!playing)ellipseAt(p.x,-p.y+8,6,6,'#e6aa49');
 ctx.restore()
}
function drawPit(l){
 let p=l.pit;if(!p)return;
 ctx.save();ctx.translate(p.x-cam,base-p.y);
 let w=p.w,h=p.h;
 let shade=ctx.createLinearGradient(0,-h,0,0);
 shade.addColorStop(0,'#1b2c39');shade.addColorStop(1,'#0c141c');
 ctx.fillStyle=shade;ctx.fillRect(0,-h,w,h);
 ctx.fillStyle='#374d5a';
 for(let i=0;i<pitDepth/20;i++)ctx.fillRect(0,-pitDepth+i*20,w,2);
 for(let x of [0,w-5]){
  ctx.fillStyle='#516575';ctx.fillRect(x,-h,5,h);
  ctx.fillStyle='#8796a2';ctx.fillRect(x,-h,1,h)
 }
 ctx.fillStyle='#283948';ctx.fillRect(0,0,w,8);
 ctx.fillStyle='#8c9ca3';ctx.fillRect(0,0,w,2);
 for(let x=6;x<w-8;x+=16){
  ctx.fillStyle='#f9b548';ctx.fillRect(x,2,8,4)
 }
 ctx.restore()
}
function drawMotor(l){
 let m=motorBox(l),on=powered(l),selected=!playing&&(sel===l.source||sel===l);
 if(selected&&l.motor&&l.mode!=='rope'){
  ctx.save();ctx.setLineDash([6/zoom,5/zoom]);
  strokeWorld([[l.x+l.w/2,l.y],[m.x+36,m.y+18]],'#ffda83',1.8/zoom);ctx.restore()
 }
 ctx.save();ctx.translate(m.x+36-cam,base-m.y-18);ctx.rotate(angle(m));
 function box(x,y,w,h,r,c){
  ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()
 }
 if(l.mode!=='rope'&&!l.motor)for(let x of [-23,16])box(x,-25,7,10,1,'#506370');
 if(selected)box(-39,-21,78,42,8,'#ffdf78');
 box(-36,-18,72,36,6,'#13232f');box(-33,-15,66,29,4,'#526976');
 box(-31,-14,62,3,1,'#95afba');box(-30,10,60,3,1,'#314450');
 box(-16,-11,28,21,3,'#20313d');
 for(let i=0;i<5;i++)box(-14+i*5,-10,3,19,1,'#78929a');
 box(15,-10,14,20,2,'#203340');
 if(l.motorBroken){
  box(-16,-11,28,21,3,'#2b2428');
  ctx.strokeStyle='#ff8055';ctx.lineWidth=2.5;ctx.beginPath();
  ctx.moveTo(-9,-7);ctx.lineTo(5,6);ctx.moveTo(-9,6);ctx.lineTo(5,-7);ctx.stroke()
 }
 ellipseAt(22,-3,4,4,l.motorBroken?'#ff6657':on?(l.target!==null?'#ffcf36':'#71efae'):'#869199');
 box(19,4,6,2,1,'#9babb0');
 ellipseAt(-26,0,9,9,'#122433');ellipseAt(-26,0,6.5,6.5,on?'#ffc244':'#a8b8c2');
 ellipseAt(-26,0,3.5,3.5,'#243642');
 ctx.restore()
}
function liftDeck(l){
 let x=l.x-cam,y=base-l.y-l.h,w=l.w;
 ctx.save();ctx.translate(x,y);
 function rect(a,b,c,d,col){ctx.fillStyle=col;ctx.fillRect(a,b,c,d)}
 if(l.mode==='rope'){
 rect(0,-114,w,114,'#16293499');
 let gap=roofGap(l),edge=gap.x-l.x,leaf=gap.w/2*(1-l.roofSlide);
 for(let a of [0,w-edge]){rect(a,-124,edge,10,'#263745');rect(a,-124,edge,4,'#ffc75e')}
 rect(edge,-124,gap.w,2,'#70dec8');
 for(let a of [edge,w-edge-leaf]){
  rect(a,-124,leaf,10,'#405765');rect(a,-124,leaf,3,'#9bced6');
  if(leaf>8)rect(a+leaf/2-3,-121,6,5,'#ffcb69')
 }
 for(let i of [0,w-7])rect(i,-116,7,116,'#445765');
 rect(7,-48,w-14,4,'#839ba4');if(!l.roofOpen)rect(w/2-12,-114,24,4,l.broken||l.motorBroken?'#ff634e':!powered(l)?'#495462':'#ffeba0')
 }
 rect(0,0,w,l.h,'#20313d');rect(0,0,w,5,'#ffcc58');rect(3,l.h-4,w-6,3,'#658794');
 for(let i=5;i<w-9;i+=17){ctx.fillStyle='#e6a439';ctx.beginPath();ctx.moveTo(i,7);ctx.lineTo(i+8,7);ctx.lineTo(i+4,14);ctx.lineTo(i-4,14);ctx.fill()}
 ctx.restore()
}
function markers(){
 if(playing||sel?.t!=='lift')return;
 ctx.save();ctx.font='bold 14px system-ui';ctx.textAlign='center';
 pathOf(sel).forEach((p,i)=>{let x=p.x-cam,y=base-p.y;ellipseAt(x,y,13,13,i?'#136e75':'#ba6420');ctx.fillStyle='white';ctx.fillText(sel.mode==='rope'?1+sel.stops.filter(t=>sel.y+sel.h+t.y<p.y).length+(sel.y+sel.h<p.y?1:0):i+1,x,y+5)});ctx.restore();arrows(sel)
}

function parseLevel(doc){
 if(Array.isArray(doc))doc=migrate(doc,doc.some(o=>o.t==='portal'&&o.x===3300)&&doc.some(o=>o.t==='portal'&&o.x===940));
 let rs=doc.rooms;if(!Array.isArray(rs)||!rs.length||![doc.active,doc.start].every(i=>Number.isInteger(i)&&rs[i]))throw Error();
 for(let r of rs){let data=r.items;if(typeof r.name!=='string')throw Error();if(!Array.isArray(data)||data.length>3000||data.filter(o=>o.t==='spawn').length!==1||!data.every(o=>Object.hasOwn(types,o.t)&&o.t!=='select'&&['x','y','w','h'].every(k=>Number.isInteger(o[k])&&Math.abs(o[k])<=100000)&&o.w>=20&&o.h>=20&&o.w<=6000&&o.h<=6000))throw Error();
 let ids=new Set();for(let o of data){electricalDefaults(o);surfaceDefaults(o);if(o.rotation!==undefined)o.rotation=Number.isFinite(o.rotation)?degrees(o.rotation):0;if(o.t==='lift')setupLift(o);if(['portal','door','sealed','sealedBack','barrel'].includes(o.t))o.material=o.material==='metal'?'metal':'wood';
 if(o.t==='enemy'){
 for(let k of ['left','right'])if(o[k]!==undefined)o[k]=clamp(Number(o[k])||0,0,3000);
 if(o.waypoints!==undefined&&(!Array.isArray(o.waypoints)||o.waypoints.some(p=>!['walk','lift','stairs','ladder'].includes(p.via)||![p.dx,p.dy,p.seconds].every(Number.isFinite))))throw Error();
 if(o.pauses!==undefined&&(!Array.isArray(o.pauses)||o.pauses.some(p=>!Number.isFinite(p.dx)||!Number.isFinite(p.seconds)||Math.abs(p.dx)>3000||p.seconds<0||p.seconds>600)))throw Error();o.vision=visionValue(o);o.range=Number.isFinite(o.range)?clamp(o.range,0,3000):140}if(o.t==='portal'){if(!Number.isSafeInteger(o.id)||o.id<1||ids.has(o.id)||!Number.isInteger(o.to)||!rs[o.to]||!Number.isInteger(o.dest))throw Error();ids.add(o.id)}}
 }
 return {rooms:rs,start:doc.start,active:doc.active}
}
let levels=[],index=0,waiting=false,insideExit=false,testingRoom=null;
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
function sync(){if(levels[index]&&!playing)Object.assign(levels[index],{rooms,active,start})}
function state(){sync();return JSON.stringify({version:3,index,levels})}
function selectLevel(n){
 index=n;let l=levels[n];rooms=l.rooms;start=l.start;activate(l.active);insideExit=false
}
function restore(raw){
 let doc=JSON.parse(raw);
 let list=doc?.version===3?doc.levels:[{...parseLevel(doc),id:uid(),name:typeof doc?.name==='string'?doc.name:'Двор и мастерская'}];
 if(!Array.isArray(list)||!list.length||new Set(list.map(l=>l.id)).size!==list.length)throw Error();
 for(let l of list){
 if(typeof l.name!=='string'||typeof l.id!=='string'||!l.id||['next','end'].includes(l.id))throw Error();
 parseLevel(l);
 for(let room of l.rooms)for(let t of room.items)if(t.t==='exit'&&t.go&&!['end','next'].includes(t.go)&&!list.some(a=>a.id===t.go))throw Error()
 }
 let n=doc?.version===3?doc.index:0;if(!Number.isInteger(n)||!list[n])throw Error();
 levels=list;selectLevel(n)
}
function levelPanel(){
 options($('levels'),levels.map((l,i)=>[i,(i===0?'★ ':'')+(i+1)+' · '+l.name]),index);
 $('levelName').value=levels[index].name;$('earlier').disabled=!index;$('later').disabled=index===levels.length-1;$('removeLevel').disabled=levels.length===1
}
function blank(name){
 return {id:uid(),name,start:0,active:0,rooms:[{name:'Вход',items:[{t:'spawn',x:160,y:0,w:40,h:100},{t:'earth',x:60,y:-100,w:980,h:100}]}]}
}
function reorder(delta){edit(()=>{let n=index+delta;if(!levels[n])return;[levels[index],levels[n]]=[levels[n],levels[index]];index=n})}
$('earlier').onclick=()=>reorder(-1);$('later').onclick=()=>reorder(1);
$('levels').onchange=e=>{sync();selectLevel(+e.target.value);home();panel();persist()};
$('levelName').onchange=e=>edit(()=>levels[index].name=e.target.value.trim()||'Уровень '+(index+1));
$('addLevel').onclick=()=>edit(()=>{levels.push(blank('Уровень '+(levels.length+1)));selectLevel(levels.length-1);home()});
$('removeLevel').onclick=()=>{if(levels.length<2)return;let id=levels[index].id;
 if(levels.some(l=>l.id!==id&&l.rooms.some(r=>r.items.some(o=>o.t==='exit'&&o.go===id)))){alert('Сначала переназначь переходы на этот уровень.');return}
 edit(()=>{levels.splice(index,1);selectLevel(Math.min(index,levels.length-1));home()})};
$('importLevel').onclick=()=>$('single').click();
$('single').onchange=async e=>{try{
 let file=e.target.files[0],doc=JSON.parse(await file.text());
 let l=doc?.version===3?doc.levels[doc.index]:doc;
 let data=parseLevel(l);for(let r of data.rooms)for(let o of r.items)if(o.t==='exit'&&o.go!=='end')o.go='next';
 edit(()=>{levels.push({...data,id:uid(),name:typeof l.name==='string'?l.name:file.name.replace(/\.json$/i,'')});selectLevel(levels.length-1);home()})
 }catch{alert('Не удалось импортировать уровень')}e.target.value=''};
function download(name,data,type){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
function gamePage(){
 const bytes=new TextEncoder().encode(state());let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return original.replace('id="payload" content=""','id="payload" content="'+btoa(raw)+'"')
}
$('export').onclick=()=>download('Jimmy.html',gamePage(),'text/html;charset=utf-8');
$('run').onclick=()=>{
 let url=URL.createObjectURL(new Blob([gamePage()],{type:'text/html;charset=utf-8'}));
 if(!window.open(url,'_blank')){sync();toggle();showMenu(false)}
 setTimeout(()=>URL.revokeObjectURL(url),60000)
};
function showMenu(win){
 waiting=true;keys.clear();edges.clear();$('menu').hidden=false;
 $('heading').textContent=win?'Кампания пройдена':'Джимми';
 $('summary').textContent=levels.length+' ур. · Старт — '+levels[0].name;
 $('leave').textContent=game?'Открыть JSON':'В редактор'
}
function startLevel(n){
 testingRoom=null;selectLevel(n);waiting=false;$('menu').hidden=true;init();tell((n+1)+' · '+levels[n].name);
 canvas.focus()
}
function projectFiles(){
 const campaign=JSON.parse(state()),files={'index.html':gamePage()};
 let manifest={version:3,index:0,levels:campaign.levels.map((l,i)=>{
 let file='levels/'+String(i+1).padStart(2,'0')+'.json';
 files[file]=JSON.stringify(l,null,2);return {id:l.id,name:l.name,file}
 })};
 files['campaign.json']=JSON.stringify(manifest,null,2);return files
}
function zip(files){
 let data=[],dir=[],offset=0,count=0;
 const num=(v,n=4)=>Array.from({length:n},(_,i)=>(v>>>(8*i))&255),short=v=>num(v,2);
 for(let [path,content] of Object.entries(files)){
 let name=new TextEncoder().encode(path),bytes=new TextEncoder().encode(content),crc=-1;
 for(let b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
 let shared=[...short(20),...short(0),...short(0),...short(0),...short(33),...num(~crc),...num(bytes.length),...num(bytes.length),...short(name.length),0,0];
 let head=Uint8Array.from([...num(0x04034b50),...shared,...name]);
 data.push(head,bytes);dir.push(...num(0x02014b50),...short(20),...shared,...num(0),...short(0),...num(0),...num(offset),...name);
 offset+=head.length+bytes.length;count++
 }
 return new Blob([...data,Uint8Array.from(dir),Uint8Array.from([...num(0x06054b50),0,0,0,0,...short(count),...short(count),...num(dir.length),...num(offset),0,0])],{type:'application/zip'})
}
$('project').onclick=()=>download('Jimmy-project.zip',zip(projectFiles()),'application/zip');
let manualCampaign=false;
async function newGame(){
 if(!manualCampaign&&location.pathname.endsWith('/index.html')&&/^https?:$/.test(location.protocol)){
 $('newGame').disabled=true;
 try{
 async function read(path){let res=await fetch(path,{cache:'no-store'});if(!res.ok)throw Error();return res.json()}
 let doc=await read('campaign.json');
 doc.levels=await Promise.all(doc.levels.map(async l=>{
 if(!/^levels\/[a-zA-Z0-9_-]+\.json$/.test(l.file))throw Error();
 return {...await read(l.file),id:l.id,name:l.name}
 }));doc.index=0;restore(JSON.stringify(doc))
 }catch{ $('summary').textContent='Ошибка чтения проекта. Проверь campaign.json и файлы уровней.';return }
 finally{$('newGame').disabled=false}
 }
 startLevel(0)
}

$('newGame').onclick=newGame;
$('leave').onclick=()=>{if(game)$('file').click();else toggle()};
function checkExit(){
 let t=items.find(o=>o.t==='exit'&&touches(hero.x-10,hero.y+1,20,hero.crouch?70:98,o));
 if(!t){insideExit=false;return}
 if(insideExit)return;
 insideExit=true;
 let next=t.go==='end'?levels.length:(!t.go||t.go==='next'?index+1:levels.findIndex(l=>l.id===t.go));
 if(next===levels.length)showMenu(true);else if(next>=0)startLevel(next)
}
function demo(){
 example();levels[0].rooms[0].items.push({t:'exit',x:1800,y:160,w:40,h:120,go:'next'});
 let b=blank('Сторожевая башня');b.rooms[0].name='Галерея';
 function add(t,x,y,w,h){b.rooms[0].items.push({t,x,y,w,h})}
 add('back',300,0,700,320);add('window',380,180,80,80);add('window',720,180,80,80);add('window',860,180,80,80);
 add('stairs',420,0,240,140);add('floor',660,120,340,20);add('enemy',780,140,40,100);add('barrel',320,0,40,60);add('exit',940,140,40,120);b.rooms[0].items.forEach(surfaceDefaults);levels.push(b)
}

function persist(){try{localStorage.setItem('monkey.level.1',state())}catch{$('msg').textContent='Автосохранение недоступно. Скачай JSON.'}}
function commit(old){if(sel?.t==='lift')constrainMotor(sel);if(old!==state()){past.push(old);if(past.length>80)past.shift();future=[];persist()}panel()}
function edit(fn){let old=state();fn();commit(old)}
function historyMove(from,to){if(!from.length)return;to.push(state());restore(from.pop());persist();panel()}
function home(){fitWorkspace();cam=0;pan=0;zoom=items.some(o=>o.t==='portal'&&o.x===940)?Math.min(.56,base/620):1;if(zoom<1)pan=620-base/zoom;sel=null;choose('select')}
function choose(t){bends=[];cableStart=cableCursor=cableDown=null;if(t==='cable'){sel=null;$('props').replaceChildren();$('props').append('Щелчок — точка · Enter — завершить · Shift + ЛКМ по кабелю — распредкоробка · Shift на пустом месте — без привязки · Esc — отмена')}routing=null;tool=t;ghost=null;for(let el of $('tools').children)el.classList.toggle('active',el.dataset.t===t);canvas.style.cursor=t==='select'?'default':'crosshair'}
for(let [t,[name]] of Object.entries(types)){if(['glass','floor','platform'].includes(t))continue;let b=document.createElement('button');b.textContent=name;b.dataset.t=t;if(t==='cable')b.title='ЛКМ по кабелю — выделить участок в режиме выделения. Shift + ЛКМ — распредкоробка.';b.onclick=()=>choose(t);$('tools').append(b)}
function remove(){if(sel&&sel.t!=='spawn')edit(()=>{if(sel.t==='portal')for(let r of rooms)for(let p of portals(r))if(p.to===active&&p.dest===sel.id)p.dest=0;unplug(sel);items.splice(items.indexOf(sel),1);sel=null})}
const materials={
 glass:{name:'Стекло',strength: 21,color:'#c8faff'},
 wood:{name:'Дерево',strength: 60,color:'#cd915d'},
 metal:{name:'Металл',strength: 110,color:'#8ca8ba'},
 concrete:{name:'Бетон',strength: 220,color:'#b3a99d'},
 reinforced:{name:'Железобетон',strength: 500,color:'#77818b'}
};
const elasticLimit=90,plasticLimit=100;
function rating(o,n){return n*5*Math.min(o.h,o.w)/Math.max(o.h,o.w)}
function capacity(o){return rating(o,materials[o.material].strength)}
function fmtLoad(n){return Number(n.toFixed(3)).toString().replace('.',',')}
const terrainNames={stone:'Камень',soil:'Почва',surface:'Поверхность'};
let tunnelIndex=0;
const tunnelCache=new WeakMap();
function setupTunnel(o){
 if(!['pipe','shaft','tunnel'].includes(o.kind))o.kind='tunnel';
 o.material=o.material==='stone'?'stone':'soil';
 o.nodes??=[{x:0,y:o.h/2},{x:o.w,y:o.h/2}];
 if(!Array.isArray(o.nodes)||o.nodes.length<2||o.nodes.length>1001)throw Error('Точки тоннеля');
 for(let p of o.nodes){
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||Math.max(Math.abs(p.x),Math.abs(p.y))>200000)throw Error('Координаты тоннеля');
  delete p.radius
 }
 o.widths=o.nodes.slice(1).map((_,i)=>clamp(Number.isFinite(o.widths?.[i])?o.widths[i]:o.h,80,6000));
 return o
}
function unitTo(a,b){
 let len=Math.hypot(b.x-a.x,b.y-a.y)||.00001;
 return {x:(b.x-a.x)/len,y:(b.y-a.y)/len,len}
}
function offsetPoint(a,d,t){return {x:a.x+d.x*t,y:a.y+d.y*t}}
function tunnelShape(o){
 let key=JSON.stringify(o),cache=tunnelCache.get(o);if(cache?.key===key)return cache;
 let c=Math.cos(angle(o)),s=Math.sin(angle(o));
 let pts=o.nodes.map(p=>({x:o.x+o.w/2+(p.x-o.w/2)*c+(p.y-o.h/2)*s,y:o.y+o.h/2+(p.y-o.h/2)*c-(p.x-o.w/2)*s}));
 let parts=[],handles=[],length=0;
 for(let i=0;i<pts.length-1;i++){
  let a=pts[i],b=pts[i+1];

  let mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2},d=unitTo(a,b);
  if(d.len<.01)continue;
  parts.push({a,b,i,d,at:length,w:o.widths[i]});length+=d.len;
  for(let sign of [-1,1]){
   let n={x:-d.y*sign,y:d.x*sign};handles.push({...offsetPoint(mid,n,o.widths[i]/2),mid,n,i})
  }

 }
 cache={key,pts,parts,handles,length};tunnelCache.set(o,cache);return cache
}
function tunnelPick(o,p){
 let best=Infinity,index=-1,{parts,length}=tunnelShape(o);
 for(let {a,d,w,at,i} of parts){
  let u=(p.x-a.x)*d.x+(p.y-a.y)*d.y;
  if((at===0&&u<0)||(at+d.len===length&&u>d.len))continue;
  let q=offsetPoint(a,d,clamp(u,0,d.len)),dist=Math.hypot(p.x-q.x,p.y-q.y);
  if(dist<best&&dist<=w/2){best=dist;index=i}
 }
 return index
}
function tunnelPanel(o,bar,btn,dropdown){
 tunnelIndex=clamp(tunnelIndex,0,o.widths.length-1);
 dropdown('Вид',[['pipe','Труба'],['shaft','Шахта'],['tunnel','Тоннель']],o.kind,v=>o.kind=v);
 if(o.kind==='tunnel')dropdown('Материал',[['soil','Земля'],['stone','Камень']],o.material,v=>o.material=v);
 dropdown('Отрезок',o.widths.map((w,i)=>[i,'№ '+(i+1)]),tunnelIndex,v=>tunnelIndex=+v);
 function number(label,value,min,set){
  let input=document.createElement('input');Object.assign(input,{type:'number',step:10,min,max:6000,value});
  input.onchange=()=>edit(()=>set(clamp(+input.value,min,6000)));bar.append(label,input)
 }
 number('Толщина',o.widths[tunnelIndex],80,v=>o.widths[tunnelIndex]=v);

 if(o.nodes.length>2){
  btn('Убрать начало',()=>edit(()=>{o.nodes.shift();o.widths.shift();tunnelIndex=0}));
  btn('Убрать конец',()=>edit(()=>{o.nodes.pop();o.widths.pop()}))
 }
 bar.append('＋ продлить · голубые точки — толщина')
}
function extendTunnel(o,i){
 let first=i===0,a=o.nodes[i],b=o.nodes[first?1:i-1],d=unitTo(b,a);
 if(o.nodes.length>=1001)return;
 let p={x:a.x+Math.round(d.x*180),y:a.y+Math.round(d.y*180)};
 if(first){o.nodes.unshift(p);o.widths.unshift(o.widths[0]);tunnelIndex=0}
 else{o.nodes.push(p);o.widths.push(o.widths.at(-1));tunnelIndex=o.widths.length-1}
}
function tunnelDown(o,p,old){
 let shape=tunnelShape(o),near=a=>Math.hypot(p.x-a.x,p.y-a.y)*zoom<11;
 let i=shape.pts.findIndex(near);
 if(i>=0){drag={p,old,mode:'tNode',i,initial:{...o.nodes[i]}};return true}
 let a=shape.handles.find(near);
 if(a){tunnelIndex=a.i;drag={p,old,mode:'tWidth',a};return true}

 return false
}
function tunnelDrag(o,p){
 let {mode,a,i,initial,p:q}=drag;
 if(mode==='tNode'){
  if(!drag.moved&&Math.hypot(p.u-q.u,p.v-q.v)<3)return;
  let start=localPoint(o,q),end=localPoint(o,p);
  let x=initial.x+snap(end.x-start.x),y=initial.y+snap(end.y-start.y);
  drag.moved=true;
  if(Math.max(Math.abs(x),Math.abs(y))>200000||[o.nodes[i-1],o.nodes[i+1]].some(k=>k&&Math.hypot(x-k.x,y-k.y)<20))return;
  Object.assign(o.nodes[i],{x,y});tunnelIndex=Math.min(i,o.widths.length-1)
 }else if(mode==='tWidth'){
  let r=(p.x-a.mid.x)*a.n.x+(p.y-a.mid.y)*a.n.y;
  o.widths[a.i]=clamp(snap(r*2),80,6000)

 }
}

// A selection frame in the object's local axes, including the changing cross sections.
function tunnelFrame(o){
 let x=Infinity,y=Infinity,right=-Infinity,top=-Infinity;
 for(let i=0;i<o.widths.length;i++){
  let a=o.nodes[i],b=o.nodes[i+1],d=unitTo(a,b),r=o.widths[i]/2;
  for(let p of [a,b]){
   x=Math.min(x,p.x-Math.abs(d.y)*r);right=Math.max(right,p.x+Math.abs(d.y)*r);
   y=Math.min(y,p.y-Math.abs(d.x)*r);top=Math.max(top,p.y+Math.abs(d.x)*r)
  }
 }
 let w=Math.max(20,right-x),h=Math.max(80,top-y);
 let dx=x+(w-o.w)/2,dy=y+(h-o.h)/2,c=Math.cos(angle(o)),s=Math.sin(angle(o));
 return {x:o.x+(o.w-w)/2+c*dx+s*dy,y:o.y+(o.h-h)/2+c*dy-s*dx,w,h,rotation:o.rotation||0,left:x,bottom:y}
}
function startTunnelCorner(o,p,old){
 let frame=tunnelFrame(o);
 if(!beginCornerDrag(frame,p,old))return false;
 drag.original={...o};return true
}
function scaleTunnel(o,frame,original){
 let sx=o.w/frame.w,sy=o.h/frame.h;
 o.nodes=original.nodes.map(p=>({x:(p.x-frame.left)*sx,y:(p.y-frame.bottom)*sy}));
 o.widths=original.widths.map((w,i)=>{
  let d=unitTo(original.nodes[i],original.nodes[i+1]);
  return clamp(Math.round(w*Math.hypot(sx*d.y,sy*d.x)),80,6000)
 })
}


function tunnelArt(o,pass='all'){
 let {parts,pts}=tunnelShape(o);if(!parts.length)return;
 let raw=o.kind==='tunnel',pipe=o.kind==='pipe',stone=o.material==='stone';
 let colors=raw?(stone?['#202831','#5e6876','#9099a1','#303946']:['#33241f','#865537','#b88352','#392c29']):
  pipe?['#0b202e','#547787','#95bfcb','#173948']:['#141c2b','#505c70','#9ca7b5','#232c3a'];
 ctx.save();ctx.translate(-cam,base);ctx.scale(1,-1);ctx.lineCap='butt';
 function poly(points,color){
  ctx.fillStyle=color;ctx.beginPath();for(let p of points)ctx.lineTo(p.x,p.y);ctx.closePath();ctx.fill()
 }
 function cross(p,d,r,color,w){
  let n={x:-d.y,y:d.x},a=offsetPoint(p,n,-r),b=offsetPoint(p,n,r);
  ctx.lineWidth=w;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()
 }
 for(let [layer,inset] of [-10,-7,-3,0].entries()){
  if(pass==='shell'&&layer===3||pass==='inside'&&layer!==3)continue;
  let col=colors[layer];
  for(let [k,s] of parts.entries()){
   let {a,b,d,w}=s,r=w/2-inset,n={x:-d.y,y:d.x};
   if(raw){
    let edge=[],count=Math.min(800,Math.ceil(d.len/12));
    for(let side of [-1,1])for(let j=0;j<=count;j++){
     let t=side===1?count-j:j;
     let noise=t&&t<count?(seeded(k*17+t*3+side)*2-1)*(stone?7:5):0;
     edge.push(offsetPoint(offsetPoint(a,d,t*d.len/count),n,side*(r+noise)))
    }
    poly(edge,col)
   }else{
    ctx.lineWidth=r*2;ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()

   }
   if(k){
    let prev=parts[k-1],m={x:-prev.d.y,y:prev.d.x},pr=prev.w/2-inset;
    for(let side of [-1,1]){

     let start=offsetPoint(a,m,pr*side),end=offsetPoint(a,n,r*side);
     let dot=m.x*n.x+m.y*n.y;
     let corner=offsetPoint(a,{x:m.x+n.x,y:m.y+n.y},side*Math.min(r,pr)*(1/Math.max(.5,1+dot)));
     poly([a,start,corner,end],col)
    }
   }
  }
 }
 if(pass==='shell'){ctx.restore();return}
 for(let [i,s] of parts.entries()){
  let {a,d,w}=s,n={x:-d.y,y:d.x};
  if(raw){
   for(let j=7;j<d.len-4;j+=13){
    let seed=i*353+j,side=seeded(seed)>.5?1:-1;
    let p=offsetPoint(offsetPoint(a,d,j),n,side*(w/2+1-seeded(seed+1)*6));
    poly([offsetPoint(p,d,-5),offsetPoint(p,d,4),offsetPoint(p,n,-side*(2+5*seeded(seed+2)))],colors[seeded(seed+3)>.5?1:2])
   }
  }else if(d.len>36){
   for(let j=34;j<d.len-22;j+=pipe?96:62){
    let p=offsetPoint(a,d,j);
    cross(p,d,w/2+2,pipe?'#6298a455':'#475265',pipe?6:3);
    for(let side of [-1,1]){
     let q=offsetPoint(p,n,side*(w/2+4));ellipseAt(q.x,q.y,2,2,'#d4e1e7')
    }
   }
  }
 }
 ctx.restore()
}
function tunnelHandles(o){
 let {pts,handles}=tunnelShape(o);
 ctx.save();ctx.translate(-cam,base);ctx.scale(1,-1);
 function dot(p,r,c){
  ellipseAt(p.x,p.y,r/zoom,r/zoom,c);ctx.strokeStyle='#132838';ctx.lineWidth=2/zoom;ctx.stroke()
 }
 ctx.setLineDash([6/zoom,5/zoom]);ctx.lineWidth=2/zoom;ctx.strokeStyle='#a1f2eb';
 ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);for(let p of pts.slice(1))ctx.lineTo(p.x,p.y);ctx.stroke();ctx.setLineDash([]);
 for(let h of handles){
  let a=h.mid;

  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(h.x,h.y);
  ctx.strokeStyle=h.i===tunnelIndex?'#81fff4':'#60adbd';ctx.stroke();
  dot(h,7,'#60f0eb')
 }
 for(let [i,p] of pts.entries()){
  let end=i===0||i===pts.length-1;
  dot(p,end?10:7,end?'#ffe38b':'#f4fcff');
  if(end){ctx.fillStyle='#192837';ctx.fillRect(p.x-5/zoom,p.y-1/zoom,10/zoom,2/zoom);ctx.fillRect(p.x-1/zoom,p.y-5/zoom,2/zoom,10/zoom)}
 }
 ctx.restore()
}


// The editor owns the original level shapes. Cache the union of open cross sections
// for a play session only. The first and last segment have flat, uncapped ends.
let tunnelCuts=new WeakMap();
// Shaft dimensions are fixed to the level, independent of the moving deck.
function shaftPolygons(o){
 let path=pathOf(o),w=o.w/2;
 if(o.mode==='rope'){
  let low=Math.min(...path.map(p=>p.y))-o.h-pitDepth,high=Math.max(...path.map(p=>p.y))+160;
  return [[{x:o.x,y:low},{x:o.x+o.w,y:low},{x:o.x+o.w,y:high},{x:o.x,y:high}]]
 }
 // Sweep the full width and standing clearance of the guide platform along each leg.
 let legs=[];
 for(let i=1;i<Math.max(2,path.length);i++){
  let a=path[i-1],b=path[i]||a;
  if(b.x<a.x)[a,b]=[b,a];
  let low=-o.h,high=110;
  if(b.y<a.y)[low,high]=[high,low];
  legs.push([{x:a.x-w,y:a.y+low},{x:a.x+w,y:a.y+low},{x:b.x+w,y:b.y+low},
   {x:b.x+w,y:b.y+high},{x:b.x-w,y:b.y+high},{x:a.x-w,y:a.y+high}])
 }
 return legs
}
function shaftAt(objects,x,y){
 let mask=openings(objects);
 return !!mask?.shafts.length&&openIntervals(mask.shafts,x).some(([a,b])=>y>=a-.001&&y<=b+.001)
}
function openings(objects){
 if(!playing)return null;
 if(tunnelCuts.has(objects))return tunnelCuts.get(objects);
 let shapes=[],outer=[];
 function polygon(points,segment=false){
  shapes.push({points,segment,left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),
   low:Math.min(...points.map(p=>p.y)),high:Math.max(...points.map(p=>p.y))})
 }
 for(let extra of [10,0]){
 if(!extra){outer=shapes;shapes=[]}
 for(let o of objects)if(o.t==='tunnel'){
  let {parts}=tunnelShape(o);
  for(let [i,{a,b,d,w}] of parts.entries()){
   let n={x:-d.y,y:d.x},r=w/2+extra;
   polygon([offsetPoint(a,n,r),offsetPoint(b,n,r),offsetPoint(b,n,-r),offsetPoint(a,n,-r)],true);
   if(!i)continue;
   let prev=parts[i-1],m={x:-prev.d.y,y:prev.d.x},pr=prev.w/2+extra;
   for(let side of [-1,1]){

    let dot=m.x*n.x+m.y*n.y;
    let corner=offsetPoint(a,{x:m.x+n.x,y:m.y+n.y},side*Math.min(r,pr)*(1/Math.max(.5,1+dot)));
    polygon([a,offsetPoint(a,m,pr*side),corner,offsetPoint(a,n,r*side)])
   }
  }
 }
 }
 let frames=objects.filter(o=>o.t==='hatch').map(o=>hatchFrame(o,objects));
 let count=shapes.length;
 for(let f of frames)polygon(f.points);
 let start=shapes.length;
 for(let o of objects)if(o.t==='lift'&&o.shaft)for(let pts of shaftPolygons(o))polygon(pts);
 let shafts=shapes.slice(start);
 let lining=count?(frames.length||shafts.length?subtractBores({t:'lining'},outer,shapes).parts:tunnelLining(outer,shapes)):[]; 
 let decks=frames.map(f=>f.deck);
 let mask=shapes.length?{shapes,frames,decks,lining,shafts}:null;
 tunnelCuts.set(objects,mask);return mask
}
function openIntervals(shapes,x){
 let intervals=[];
 for(let {left,right,points} of shapes){
  if(x<left||x>=right)continue;
  let lo=Infinity,hi=-Infinity;
  for(let i=0;i<points.length;i++){
   let a=points[i],b=points[(i+1)%points.length];
   if((a.x>x)===(b.x>x))continue;
   let y=a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x);
   lo=Math.min(lo,y);hi=Math.max(hi,y)
  }
  if(hi>lo)intervals.push([lo,hi])
 }
 intervals.sort((a,b)=>a[0]-b[0]);
 let result=[];
 for(let pair of intervals){
  let last=result.at(-1);
  if(last&&pair[0]<last[1]+.001)last[1]=Math.max(last[1],pair[1]);else result.push(pair)
 }
 return result
}
// Convex pieces store the supporting lines of their edges. Bounds are only
// used for early rejection. The actual contact height is evaluated at x.
function slopePiece(base,points){
 let xs=points.map(p=>p.x),ys=points.map(p=>p.y);
 let x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
 let piece={...base,x,y,w,h,rotation:0};
 if(new Set(points.map(p=>p.x+"/"+p.y)).size===4&&points.every(p=>(p.x===x||p.x===x+w)&&(p.y===y||p.y===y+h)))return piece;
 let planes=[],cx=xs.reduce((a,b)=>a+b)/xs.length,cy=ys.reduce((a,b)=>a+b)/ys.length;
 for(let i=0;i<points.length;i++){
  let a=points[i],b=points[(i+1)%points.length],u=b.y-a.y,v=a.x-b.x;
  if(Math.abs(u)+Math.abs(v)<1e-8)continue;
  if(u*(cx-a.x)+v*(cy-a.y)>0){u=-u;v=-v}
  let scale=Math.hypot(u,v);u/=scale;v/=scale;
  planes.push({u,v,c:u*a.x+v*a.y})
 }
 piece.planes=planes;return piece
}
function slopeSection(o,x){
 if(x<o.x-1e-7||x>o.x+o.w+1e-7)return null;
 let bottom=o.y,top=o.y+o.h;
 for(let {u,v,c} of o.planes){
  if(v>1e-10)top=Math.min(top,(c-u*x)/v);
  if(v< -1e-10)bottom=Math.max(bottom,(c-u*x)/v)
 }
 return top<bottom-1e-6?null:{bottom,top}
}
function slopeRay(o,a,b,limit){
 let lo=0,hi=limit;
 for(let {u,v,c} of o.planes){
  let d=u*(b.x-a.x)+v*(b.y-a.y),r=c-u*a.x-v*a.y;
  if(Math.abs(d)<1e-9){if(r<0)return limit;continue}
  if(d>0)hi=Math.min(hi,r/d);else lo=Math.max(lo,r/d);
  if(hi<lo)return limit
 }
 return hi>0?lo:limit
}
// Split only at vertices and edge intersections. Between consecutive events
// the order of the edges is fixed, so each solid interval is a trapezoid.
function subtractBores(base,solids,bores){
 let edges=[],cuts=new Set(),parts=[],changed=false;
 let left=Math.min(...solids.map(s=>s.left)),right=Math.max(...solids.map(s=>s.right));
 for(let shape of [...solids,...bores]){
  let pts=shape.points;
  for(let i=0;i<pts.length;i++){
   let a=pts[i],b=pts[(i+1)%pts.length];
   if(a.x>=left&&a.x<=right)cuts.add(a.x);
   if(a.x>b.x)[a,b]=[b,a];
   if(b.x-a.x<1e-8||a.x>=right||b.x<=left)continue;
   let m=(b.y-a.y)/(b.x-a.x),c=a.y-m*a.x;
   edges.push({a:a.x,b:b.x,m,c,shape})
  }
 }
 edges.sort((a,b)=>a.a-b.a);
 for(let i=0;i<edges.length;i++){
  let e=edges[i];
  for(let j=i+1;j<edges.length&&edges[j].a<e.b;j++){
   let f=edges[j];if(Math.abs(e.m-f.m)<1e-10)continue;
   let x=(f.c-e.c)/(e.m-f.m);
   if(x>Math.max(f.a,left)+1e-7&&x<Math.min(e.b,f.b,right)-1e-7)cuts.add(x)
  }
 }
 let xs=[...cuts].sort((a,b)=>a-b),prev=new Map(),bands=[];
 for(let i=1;i<xs.length;i++){
  let x=xs[i-1],end=xs[i],mid=(x+end)/2;
  if(end-x<1e-7)continue;
  let sections=new Map(),next=new Map();
  for(let e of edges){
   if(e.a>=mid||e.b<=mid)continue;
   e.y=e.m*mid+e.c;
   let s=sections.get(e.shape);
   if(!s)sections.set(e.shape,{lo:e,hi:e});
   else if(e.y<s.lo.y)s.lo=e;else if(e.y>s.hi.y)s.hi=e
  }
  function union(group){
   let list=group.map(o=>sections.get(o)).filter(Boolean).sort((a,b)=>a.lo.y-b.lo.y),out=[];
   for(let s of list){
    let last=out.at(-1);
    if(!last||s.lo.y>last.hi.y+1e-7)out.push(s);
    else if(s.hi.y>last.hi.y)last.hi=s.hi
   }
   return out
  }
  function band(lo,hi){
   if(hi.y-lo.y<1e-7)return;
   let key=[lo.m,lo.c,hi.m,hi.c].map(n=>n.toFixed(7)).join('/');
   let b=prev.get(key);
   if(b&&Math.abs(b.end-x)<1e-7)b.end=end;
   else{b={x,end,lo,hi};bands.push(b)}
   next.set(key,b)
  }
  let holes=union(bores);
  for(let {lo,hi} of union(solids)){
   for(let hole of holes){
    if(hole.lo.y>=hi.y-1e-7)break;
    if(hole.hi.y<=lo.y+1e-7)continue;
    changed=true;band(lo,hole.lo);lo=hole.hi
   }
   band(lo,hi)
  }
  prev=next
 }
 for(let {x,end,lo,hi} of bands){
  let p=(e,x)=>({x,y:e.m*x+e.c});
  parts.push(slopePiece(base,[p(lo,x),p(lo,end),p(hi,end),p(hi,x)]))
 }
 return {parts,changed}
}
function tunnelLining(outer,inner){
 let walls=[],shell=[],holes=[],base={t:'lining'};
 for(let i=0;i<outer.length;i++){
  let o=outer[i],a=o.points,b=inner[i].points;
  if(o.segment&&!outer.some(s=>s!==o&&s.left<o.right&&s.right>o.left&&s.low<o.high&&s.high>o.low)){
   for(let j of [0,2])walls.push(slopePiece(base,[a[j],a[j+1],b[j+1],b[j]]))
  }else{shell.push(o);holes.push(inner[i])}
 }
 if(shell.length)walls.push(...subtractBores(base,shell,holes).parts);
 return walls
}
function doorBlocks(ds=doors,objects=items){
 return ds.filter(d=>d.t==='door'&&d.state==='closed').map(d=>({...d,t:'sealed',x:d.x-d.w/2}))
}
// The bore owns its interior. Never split the terrain or build fragments of
// overlapping objects. Test the actual contact in the relevant room.
function corridor(objects,x,y){
 let mask=openings(objects);
 return mask&&openIntervals(mask.shapes,x).find(([a,b])=>y>=a-1e-6&&y<=b+1e-6)
}
function sceneOverlap(o,x,y,w,h,objects=items){
 return touches(x,y,w,h,o)&&(o.t==='lining'||!openingAt(objects,x+w/2,y+h/2))
}
// A light or sight ray can enter and leave several overlapping passages.
// Only the part of its contact interval outside all passages blocks the ray.
function exposedContact(mask,a,b,lo,hi){
 if(!mask)return lo;
 let dx=b.x-a.x,dy=b.y-a.y,ts=[lo,hi];
 for(let shape of mask.shapes){
  if(shape.left>Math.max(a.x,b.x)||shape.right<Math.min(a.x,b.x)||shape.low>Math.max(a.y,b.y)||shape.high<Math.min(a.y,b.y))continue;
  let pts=shape.points;
  for(let i=0;i<pts.length;i++){
   let p=pts[i],q=pts[(i+1)%pts.length],u=q.x-p.x,v=q.y-p.y,det=dx*v-dy*u;
   if(Math.abs(det)<1e-9)continue;
   let t=((p.x-a.x)*v-(p.y-a.y)*u)/det,k=((p.x-a.x)*dy-(p.y-a.y)*dx)/det;
   if(t>lo&&t<hi&&k>=0&&k<=1)ts.push(t)
  }
 }
 ts.sort((a,b)=>a-b);
 for(let i=1;i<ts.length;i++){
  if(ts[i]-ts[i-1]<1e-8)continue;
  let t=(ts[i]+ts[i-1])/2,y=a.y+t*dy;
  if(!openIntervals(mask.shapes,a.x+t*dx).some(([l,h])=>y>=l&&y<=h))return ts[i-1]
 }
 return 1
}
function openingAt(objects,x,y){
 return !!corridor(objects,x,y)
}

function surfaceDefaults(o){
 if(o.t==='tunnel')setupTunnel(o);
 if(o.t==='earth'&&!Object.hasOwn(terrainNames,o.material))o.material='surface';
 if(o.t==='hatch')o.transparent=o.transparent===true;
 if(['floor','platform','glass'].includes(o.t)){
  o.platform=o.t==='platform';
  if(o.t==='glass')o.material='glass';
  o.t='wall'
 }
 if(o.t==='wall'||o.t==='back'){
  if(!Object.hasOwn(materials,o.material))o.material=o.t==='back'?'wood':'concrete';
  if(o.t==='wall'){
   o.platform=o.platform===true;
   if(!['all','bottom','none'].includes(o.grip))o.grip='all'
  }
 }
}
function oneWay(o){return o.t==='platform'||(o.t==='wall'&&o.platform&&!broken.has(o.sheet||o))}
function glass(o){return o.material==='glass'&&['wall','back'].includes(o.t)&&!broken.has(o.sheet||o)}
function degrees(n){return ((Math.round(n)%360)+360)%360}
function angle(o){return (o.rotation||0)*Math.PI/180}
function localPoint(o,p){
 let u=p.x-o.x-o.w/2,v=p.y-o.y-o.h/2,c=Math.cos(angle(o)),s=Math.sin(angle(o));
 return {x:c*u-s*v+o.w/2,y:s*u+c*v+o.h/2}
}
function contains(o,p){if(o.t==='tunnel')return tunnelPick(o,p)>=0;let a=localPoint(o,p);return a.x>=0&&a.x<=o.w&&a.y>=0&&a.y<=o.h}
function rotateDraw(o,fn){
 if(!o.rotation)return fn();
 let x=o.x+o.w/2-cam,y=base-o.y-o.h/2;
 ctx.save();ctx.translate(x,y);ctx.rotate(angle(o));ctx.translate(-x,-y);fn();ctx.restore()
}
// Local axes point right and up. Signs also identify the fixed opposite corner.
const sizeCorners=[[1,1],[-1,-1],[1,-1]];
function cornerSize(o){return Math.min(6/zoom,o.w*.23,o.h*.23)}
function beginCornerDrag(o,p,old){
 let a=localPoint(o,p),radius=cornerSize(o)*1.6;
 let points=[[ -1,1 ],...sizeCorners];
 let distance=([i,j])=>Math.hypot(a.x-(i>0?o.w:0),a.y-(j>0?o.h:0));
 let [sx,sy]=points.sort((a,b)=>distance(a)-distance(b))[0];
 let rotate=sx<0&&sy>0;
 if(distance([sx,sy])>(rotate?Math.min(12/zoom,o.w*.48,o.h*.48):radius))return false;
 drag={p,old,mode:rotate?'rotate':'size',sx,sy,o:{...o},initial:Math.atan2(o.y+o.h/2-p.y,p.x-o.x-o.w/2)};
 return true
}
function selection(o){
 if(o.t==='tunnel'){selection(tunnelFrame(o));tunnelHandles(o);return}
 rotateDraw(o,()=>{
 let x=o.x-cam,y=base-o.y-o.h;
 ctx.strokeStyle='#ffed84';ctx.lineWidth=2/zoom;ctx.strokeRect(x,y,o.w,o.h);
 let radius=cornerSize(o);
  for(let [sx,sy] of sizeCorners){
   let cx=x+(sx>0?o.w:0),cy=y+(sy<0?o.h:0);
   ctx.fillStyle='#fff099';ctx.fillRect(cx-radius,cy-radius,2*radius,2*radius);
   ctx.lineWidth=Math.min(1.5/zoom,radius/3);ctx.strokeStyle='#253849';ctx.strokeRect(cx-radius,cy-radius,2*radius,2*radius)
  }
 ctx.lineWidth=2/zoom;ellipseAt(x,y,10/zoom,10/zoom,'#123b45');ctx.strokeStyle='#82ffe0';ctx.stroke();
 ctx.fillStyle='#abffe8';ctx.textAlign='center';ctx.font='bold '+15/zoom+'px system-ui';ctx.fillText('↻',x,y+5/zoom);ctx.textAlign='left'
 })
}
function sliceAt(o,x){
 if(o.planes)return slopeSection(o,x);
 let form=metalState.get(o);
 if(form){
  let section=null;
  for(let p of form.parts){let a=sliceAt(p,x);if(!a)continue;
   if(!section)section=a;else{section.top=Math.max(section.top,a.top);section.bottom=Math.min(section.bottom,a.bottom)}
  }
  return section
 }
 let c=Math.cos(angle(o)),s=Math.sin(angle(o)),u=x-o.x-o.w/2,cy=o.y+o.h/2;
 let lo=-Infinity,hi=Infinity;
 for(let [b,m,r] of [[c*u,-s,o.w/2],[s*u,c,o.h/2]]){
 if(Math.abs(m)<1e-8){if(Math.abs(b)>r+.00001)return null;continue}
 let a=(-r-b)/m,d=(r-b)/m;lo=Math.max(lo,Math.min(a,d));hi=Math.min(hi,Math.max(a,d))
 }
 return lo>hi+.00001?null:{bottom:cy+lo,top:cy+hi}
}
function onSurface(a,o){
 if(!a.ground||a.ledge||a.ladder)return false;
 if(o.t!=='cover'&&openingAt(items,a.x,a.y))return false;
 let sec=sliceAt(o,a.x);return sec&&Math.abs(a.y-sec.top)<1
}
function nearestBody(){
 let h=hero;
 return guards.filter(e=>!e.held&&!e.flight&&(e.knocked||e.down>0||e.hp<=0)&&Math.abs(e.x-h.x)<66&&Math.abs(e.y-h.y)<50&&sight(e,h,items,doors)&&!geometry(items).some(o=>glass(o)&&solid(o)&&sceneOverlap(o,Math.min(e.x,h.x),h.y+1,Math.abs(e.x-h.x),30))).sort((a,b)=>Math.abs(a.x-h.x)-Math.abs(b.x-h.x))[0]
}
function bodyArt(x,y,face,sleep){
 ctx.save();ctx.translate(x-cam,base-y);ctx.scale(face,1);
 ellipseAt(-14,-7,26,7,'#233047');ellipseAt(7,-11,19,10,'#455574');
 ellipseAt(28,-13,13,12,'#243047');ctx.fillStyle='#dc6049';ctx.fillRect(12,-21,5,17);
 if(sleep){ctx.fillStyle='#ffdf86';ctx.font='bold 14px system-ui';ctx.fillText('Z z',22,-30)}
 ctx.restore()
}

let selectedPause=null,addPause=false,patrolOwner=null;
function pauseList(o){return o.pauses||[]}
function leftOf(o){return o.left??o.range??140}
function rightOf(o){return o.right??o.range??140}
function outside(o,x){return x< -leftOf(o)||x>rightOf(o)}
function widen(o,x){if(x< -leftOf(o))o.left=-x;if(x>rightOf(o))o.right=x}
let plotting=false,wp=-1;
function lookControl(p,bar){
 let a=document.createElement('select');
 options(a,[[0,'По ходу движения'],[-1,'← Влево'],[1,'Вправо →']],p.look||0);
 a.onchange=()=>edit(()=>p.look=+a.value);bar.append('Взгляд при ожидании',a)
}
function lookMark(p){return p.look===-1?' ←':p.look===1?' →':''}
function beginPause(e,p){
 e.pauseLeft=p?.seconds||0;
 if(e.pauseLeft>0&&Math.abs(p.look)===1){e.resumeFace=e.face;e.face=p.look}
}
function waitAtPoint(e,dt){
 e.pauseLeft=Math.max(0,e.pauseLeft-dt);
 if(!e.pauseLeft&&e.resumeFace){e.face=e.resumeFace;e.resumeFace=0}
}
function routePanel(o,bar,btn){
 let loop=document.createElement('input');loop.type='checkbox';loop.style.width='auto';loop.checked=!!o.loop;
 loop.onchange=()=>edit(()=>o.loop=loop.checked);let tag=document.createElement('label');tag.append(loop,' Замкнуть маршрут');bar.append(tag);
 let path=o.waypoints||[];
 btn(plotting?'✓ Готово':'＋ Продолжить маршрут',()=>{choose('select');plotting=!plotting;panel()});
 bar.append('Укажи точки по порядку. Щелчок по лестнице добавляет оба конца. У лифта щёлкни на линии нужного этажа. '+(o.loop?'После последней точки патруль идёт к первой.':'Обратно патруль идёт тем же путём.'));
 if(path.length){
 let list=document.createElement('select');
 options(list,path.map((p,i)=>[i,(i+1)+' · '+({walk:'Пешком',stairs:'Ступени',ladder:'Лестница',lift:'Лифт'}[p.via])+' · '+p.seconds+' с']),wp);
 list.onchange=()=>{wp=+list.value;panel()};bar.append(list);
 let p=path[wp];if(p){
 let t=document.createElement('input');Object.assign(t,{type:'number',min:0,max:600,step:.5,value:p.seconds});t.onchange=()=>edit(()=>p.seconds=clamp(+t.value,0,600));bar.append('Ожидание, с',t);lookControl(p,bar);
 btn('Удалить точку',()=>edit(()=>{path.splice(wp,1);wp=Math.min(wp,path.length-1)}))
 }
 btn('Очистить маршрут',()=>edit(()=>{o.waypoints=[];wp=-1}))
 }
}
function routeClick(o,p){
 let points=o.waypoints??=[],origin=o.x+o.w/2;
 function add(x,y,via='walk',ref=null){
 let dx=x-origin,dy=y-o.y,prev=points.at(-1);
 if(Math.hypot((prev?.dx||0)-dx,(prev?.dy||0)-dy)<2)return;
 points.push({dx,dy,via,ref,seconds:0});wp=points.length-1
 }
 let last=o.y+(points.at(-1)?.dy||0);
 for(let l of items.filter(a=>a.t==='lift')){
 let path=pathOf(l),b=path.find(q=>Math.abs(p.x-q.x)<=l.w/2+15&&Math.abs(q.y-p.y)<22);
 if(!b)continue;
 let a=path.reduce((a,q)=>Math.abs(q.y-last)<Math.abs(a.y-last)?q:a);
 if(Math.abs(a.y-last)>26){alert('Сначала поставь точку на этаже посадки.');return}
 let x=q=>l.mode==='rope'?stationX(l,q):q.x;
 add(x(a),a.y);add(x(b),b.y,'lift',l.uid??=uid());return
 }
 let a=items.find(a=>['stairs','ladder'].includes(a.t)&&contains(a,p));
 if(a){
 let low=a.t==='ladder'?a.x+a.w/2:a.x+(a.flip?a.w:0),high=a.t==='ladder'?low:a.x+(a.flip?0:a.w);
 let up=Math.abs(last-a.y)<=Math.abs(last-a.y-a.h);
 add(up?low:high,up?a.y:a.y+a.h);add(up?high:low,up?a.y+a.h:a.y,a.t,a.uid??=uid());return
 }
 let x=snap(p.x),y=snap(p.y);
 let surface=items.filter(a=>['wall','earth'].includes(a.t)&&x>=a.x&&x<=a.x+a.w).map(a=>a.y+a.h).sort((a,b)=>Math.abs(a-p.y)-Math.abs(b-p.y))[0];
 if(Math.abs(surface-p.y)<50)y=surface;
 add(x,y)
}
function routeDraw(o,line,dot,label){
 let x=0,y=0;
 for(let [i,p] of (o.waypoints||[]).entries()){
 let a=p.dx*zoom,b=-p.dy*zoom,col=i===wp?'#ffde65':p.via==='lift'?'#d2afff':'#74f3cb';
 line(x,y,a,b,'#18333d',6);line(x,y,a,b,col,3);dot(a,b,col);ctx.fillStyle='#132838';ctx.fillText(i+1,a,b+4);
 if(p.seconds)label(a,b+23,p.seconds+' с'+lookMark(p),col,68);x=a;y=b
 }
 if(o.loop&&o.waypoints?.length>1){
 let p=o.waypoints[0],a=p.dx*zoom,b=-p.dy*zoom;
 ctx.setLineDash([6,5]);line(x,y-8,a,b-8,'#ffb649',3);ctx.setLineDash([]);
 let d=Math.atan2(b-y,a-x),mx=(a+x)/2,my=(b+y)/2-8;
 for(let sign of [-1,1])line(mx,my,mx-12*Math.cos(d+sign*.55),my-12*Math.sin(d+sign*.55),'#ffb649',3)
 }
}
function nextPatrol(e){
 let points=e.points;
 if(!points.length)return null;
 let i=e.pointIndex,pt=points[i],link=points[e.direction===1?i:i+1];
 if(e.wrap){
 link={via:'walk'};
 let ladder=items.find(a=>a.t==='ladder'&&Math.abs(a.x+a.w/2-e.x)<10&&Math.abs(e.home+pt.dx-e.x)<12&&Math.abs(e.y-e.homeY-pt.dy)>20&&Math.abs(a.h-Math.abs(e.y-e.homeY-pt.dy))<10);
 if(ladder)link={via:'ladder',ref:ladder.uid}
 }
 return {x:e.home+(pt?.dx||0),y:e.homeY+(pt?.dy||0),ref:link?.ref,via:link?.via,look:pt?.look,seconds:pt?.seconds||0}
}
function arrive(e,goal){
 beginPause(e,goal);
 if(e.loop){e.wrap=e.pointIndex===e.points.length-1;e.pointIndex=(e.pointIndex+1)%e.points.length;e.direction=1;return}
 if(e.pointIndex===e.points.length-1)e.direction=-1;
 if(e.pointIndex===-1)e.direction=1;
 e.pointIndex+=e.direction
}
function specialLeg(e,goal,dt){
 let obj=items.find(a=>a.uid===goal.ref);
 if(!obj&&goal.via!=='ladder')return false;
 if(goal.via==='ladder'&&Math.abs(e.x-goal.x)<6&&Math.abs(e.y-goal.y)>2){
 e.climbing=goal.y;e.vy=0;e.x=goal.x;return true
 }
 if(goal.via==='lift'){
 let l=lifts.find(l=>l.source===obj);
 if(!l||!driveReady(l)){e.ride=null;return true}
 if(l.mode==='rope')return guardRide(e,goal,dt);
 if(Math.abs(e.x-goal.x)<5&&Math.abs(e.y-goal.y)<5)return false;
 if(onboard(l,e)){horizontal(e,e.x+clamp(l.x+l.w/2-e.x,-100*dt,100*dt));return true}
 if(Math.abs(l.y+l.h-e.y)>6||Math.abs(l.x+l.w/2-e.x)>l.w/2+12)return true;
 e.x=clamp(e.x,l.x+1,l.x+l.w-1);e.y=l.y+l.h;return true
 }
 return false
}

function pausePanel(o,bar,btn){
 btn(addPause?'Отменить добавление':'＋ Остановка',()=>{choose('select');addPause=!addPause;panel()});
 bar.append(addPause?'Щёлкни на маршруте. Ближняя граница расширится, если точка за её пределами.':'Тяни жёлтую ручку обзора или красные границы патруля. Щелчок по красной линии добавит остановку.');
 if(pauseList(o).length){
 let select=document.createElement('select');
 options(select,[[-1,'Остановки · '+o.pauses.length],...o.pauses.map((p,i)=>[i,'№ '+(i+1)+' · X '+(o.x+o.w/2+p.dx)+' · '+p.seconds+' с'+(outside(o,p.dx)?' (вне маршрута)':'')])],o.pauses.indexOf(selectedPause));
 select.onchange=()=>{selectedPause=o.pauses[+select.value];panel()};bar.append(select)
 }
 if(selectedPause){
 let i=document.createElement('input');Object.assign(i,{type:'number',step:.5,min:0,max:600,value:selectedPause.seconds});
 i.onchange=()=>edit(()=>selectedPause.seconds=clamp(Math.round(+i.value*10)/10,0,600));bar.append('Ожидание, с',i);lookControl(selectedPause,bar);
 btn('Удалить остановку',()=>edit(()=>{o.pauses.splice(o.pauses.indexOf(selectedPause),1);selectedPause=null}))
 }
}
function enemyMap(o){
 let x=o.x+o.w/2-cam,y=base-o.y,r=(o.range??140)*zoom,v=visionValue(o)*zoom*(o.facing===1?1:-1);
 ctx.save();ctx.translate(x,y);ctx.scale(1/zoom,1/zoom);ctx.textAlign='center';ctx.font='bold 13px system-ui';
 function line(a,b,c,d,color,w){ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke()}
 function dot(a,b,color){ellipseAt(a,b,8,8,color);ctx.strokeStyle='#162536';ctx.lineWidth=2;ctx.stroke()}
 function label(a,b,text,color,w){ctx.fillStyle='#132232ed';ctx.fillRect(a-w/2,b-15,w,21);ctx.fillStyle=color;ctx.fillText(text,a,b)}
 let eye=-62*zoom;
 line(0,eye,v,eye,'#ffdb59',3);line(0,eye+5,v*160/295,eye+5,'#71f9ce',2);dot(v,eye,'#ffdb59');
 label(v,eye-16,'Обзор '+visionValue(o),'#ffdf69',108);
 if(o.custom){routeDraw(o,line,dot,label);ctx.restore();return}
 line(-leftOf(o)*zoom,0,rightOf(o)*zoom,0,'#ff6e5f',4);
 for(let a of [-leftOf(o)*zoom,rightOf(o)*zoom])dot(a,0,'#ff7563');
 label(0,72,'← '+leftOf(o)+'   |   '+rightOf(o)+' →','#ff9787',140);
 pauseList(o).forEach((p,i)=>{
 let a=p.dx*zoom,col=p===selectedPause?'#ffde65':outside(o,p.dx)?'#98a2af':'#8df1ec';
 line(a,0,a,21,col,2);dot(a,22,col);ctx.fillStyle='#122638';ctx.fillText(i+1,a,26);
 if(p!==selectedPause)label(a,43,p.seconds+' с'+lookMark(p),col,66)
 });
 if(selectedPause)label(selectedPause.dx*zoom,44,'−     '+selectedPause.seconds+' с     +','#ffdf69',116);
 ctx.restore()
}
function mapDown(o,p,old){
 let dx=p.x-o.x-o.w/2,x=dx*zoom,y=(o.y-p.y)*zoom,r=o.range??140;
 let hit=(a,b)=>Math.hypot(x-a,y-b)<11;
 if(o.custom){
 let idx=(o.waypoints||[]).findIndex(k=>hit(k.dx*zoom,-k.dy*zoom));
 if(idx>=0){wp=idx;drag={mode:'waypoint',old,p};panel();return true}
 if(plotting){edit(()=>routeClick(o,p));return true}
 if(hit(visionValue(o)*zoom*(o.facing===1?1:-1),-62*zoom)){drag={mode:'vision',old,p};return true}
 return false
 }
 let list=pauseList(o);
 if(selectedPause&&Math.abs(y-39)<11&&Math.abs(x-selectedPause.dx*zoom)<58){
 let diff=x-selectedPause.dx*zoom;if(Math.abs(diff)>26)edit(()=>selectedPause.seconds=clamp(Math.round(10*selectedPause.seconds+Math.sign(diff)*5)/10,0,600));return true}
 let stop=list.find(k=>hit(k.dx*zoom,22));
 if(stop){selectedPause=stop;addPause=false;drag={mode:'pause',old,p};panel();return true}
 if(!addPause&&hit(visionValue(o)*zoom*(o.facing===1?1:-1),-62*zoom)){drag={mode:'vision',old,p};return true}
 if(!addPause&&(hit(rightOf(o)*zoom,0)||hit(-leftOf(o)*zoom,0))){drag={mode:'radius',old,p,side:!rightOf(o)&&!leftOf(o)?null:hit(rightOf(o)*zoom,0)?'right':'left'};return true}
 if(addPause||Math.abs(y)<7&&!outside(o,dx)){
 let offset=clamp(snap(dx),-3000,3000);
 edit(()=>{o.pauses??=[];selectedPause=list.find(k=>k.dx===offset);
 if(!selectedPause){selectedPause={dx:offset,seconds:2};o.pauses.push(selectedPause)}
 widen(o,offset);addPause=false});return true
 }
 return false
}
function mapDrag(o,p,mode){
 let dx=p.x-o.x-o.w/2;
 if(mode==='vision')o.vision=clamp(Math.round(dx*(o.facing===1?1:-1)),0,100000);
 else if(mode==='radius'){drag.side??=dx<0?'left':'right';o[drag.side]=clamp(snap(dx*(drag.side==='left'?-1:1)),0,3000)}
 else if(mode==='waypoint'){let a=o.waypoints[wp];a.dx=snap(dx);a.dy=snap(p.y-o.y)}
 else if(mode==='pause'){
 let offset=clamp(snap(dx),-3000,3000);
 if(!o.pauses.some(k=>k!==selectedPause&&k.dx===offset)){selectedPause.dx=offset;widen(o,offset)}
 }else return false;
 return true
}
function pauseOnRoute(e,before){
 if(!e.pauses.length||before===e.x)return;
 let sign=Math.sign(e.x-before),nearest=null;
 for(let p of e.pauses){
 let x=e.home+p.dx;
 if(outside(e,p.dx)||sign*(x-before)<=0||sign*(x-e.x)>0)continue;
 if(!nearest||sign*(x-nearest.x)<0)nearest={x,seconds:p.seconds,look:p.look}
 }
 if(nearest){e.x=nearest.x;beginPause(e,nearest)}
}

function panel(){
 if(selectedSpan&&(selectedSpan.o!==sel||selectedSpan.index>sel.points.length))selectedSpan=null;
 rebuildPower();
 if(patrolOwner!==sel){plotting=false;wp=sel?.waypoints?.length?0:-1;selectedPause=null;addPause=false;patrolOwner=sel}
 if(selectedPause&&!sel?.pauses?.includes(selectedPause))selectedPause=null;
 if(routing!==sel)routing=null;levelPanel();
 options($('rooms'),roomOptions(),active);$('roomName').value=rooms[active].name;$('first').disabled=start===active;
 let bar=$('props');bar.replaceChildren();
 function btn(text,fn){let b=document.createElement('button');b.textContent=text;b.onclick=fn;bar.append(b)}
 btn('⌂ Обзор',home);bar.append(' '+items.length+' объектов  ·  ');
 if(!sel){
  if(tool==='cable'){
   bar.append('Кабель · Щелчок — точка · Shift + ЛКМ по кабелю — распредкоробка · Shift на пустом месте — без привязки · Esc — отмена');
   if(bends.length){btn('✓ Завершить · Enter',finishLine);btn('Убрать точку',()=>{bends.pop();panel()})}
  }
  return
 }
 bar.append(types[sel.t][0]);
 if(powerDevice(sel)||sel.t==='cable')powerPanel(sel,bar,btn,dropdown);
 if(sel.t==='cable')return;
 if(sel.t==='tunnel')tunnelPanel(sel,bar,btn,dropdown);
 let dial=document.createElement('input');dial.type='number';dial.value=sel.rotation||0;dial.step=1;dial.onchange=()=>edit(()=>sel.rotation=degrees(+dial.value));bar.append('Угол °',dial);btn('↻ 90°',()=>edit(()=>sel.rotation=degrees((sel.rotation||0)+90)));
 for(let [k,name] of Object.entries(sel.t==='tunnel'?{x:'X',y:'Y'}:{x:'X',y:'Y',w:'Ш',h:'В'})){let i=document.createElement('input');i.type='number';i.step=20;i.value=sel[k];i.onchange=()=>edit(()=>sel[k]=clamp(snap(+i.value),'wh'.includes(k)?20:-100000,'wh'.includes(k)?6000:100000));bar.append(name,i)}
 function dropdown(label,rows,v,fn){let a=document.createElement('select');options(a,rows,v);a.onchange=()=>edit(()=>fn(a.value));bar.append(label,a)}
 if(sel.t==='hatch'){
  let label=document.createElement('label'),check=document.createElement('input');
  check.type='checkbox';check.checked=!!sel.transparent;
  check.style.cssText='width:17px;height:17px;vertical-align:middle;accent-color:#72dfc1';
  check.onchange=()=>edit(()=>sel.transparent=check.checked);
  label.append(check,' Прозрачность');bar.append(label,'Вес 1')
 }
 if(sel.t==='earth')dropdown('Материал',Object.entries(terrainNames),sel.material||'surface',v=>sel.material=v);
 if(sel.t==='lift')liftPanel(sel,bar,btn,dropdown);if(['portal','door','sealed','sealedBack','barrel'].includes(sel.t))dropdown('Материал',[['wood','Дерево'],['metal','Металл']],sel.material||'wood',v=>sel.material=v);
 if(sel.t==='portal'){
 bar.append('№ '+sel.id);
 dropdown('Куда',roomOptions(),sel.to,v=>{sel.to=+v;sel.dest=0});
 let list=portals(rooms[sel.to]).filter(o=>o!==sel);
 let target=list.find(o=>o.id===sel.dest);
 dropdown('Выход',[[0,'Выбери дверь'],...list.map(o=>[o.id,'№ '+o.id+'  ('+o.x+', '+o.y+')'])],target?.id||0,v=>sel.dest=+v);
 if(target){btn('Связать обратно',()=>edit(()=>{target.to=active;target.dest=sel.id}));btn('К выходу',()=>{switchTo(sel.to);sel=target;cam=target.x-440/zoom;pan=target.y;panel()})}
 else bar.append(list.length?'Выход не выбран':'Размести дверь-фон в комнате назначения')
 }
 if(sel.t==='exit'){
 dropdown('Назначение',[['next','Следующий по порядку'],...levels.map((l,i)=>[l.id,(i+1)+' · '+l.name]),['end','Завершить кампанию']],sel.go||'next',v=>sel.go=v);
 bar.append('В игре зона невидима. После последнего уровня — финал.')
 }
 if(sel.t==='wall'||sel.t==='back'){
  dropdown('Материал',Object.entries(materials).map(([id,m])=>[id,m.name]),sel.material,v=>sel.material=v);
  if(sel.t==='wall'){
   let label=document.createElement('label'),box=document.createElement('input');
   box.type='checkbox';box.style.cssText='width:17px;height:17px;vertical-align:middle;accent-color:#72dfc1';box.checked=sel.platform;box.onchange=()=>edit(()=>sel.platform=box.checked);
   label.append(box,' Платформа');bar.append(label);
   if(!sel.platform)dropdown('Зацеп',[['all','Весь'],['bottom','Снизу'],['none','Нет']],sel.grip,v=>sel.grip=v);
  }
  let load=document.createElement('span');
  load.textContent=(sel.material==='metal'
   ?'20% упруго от '+fmtLoad(rating(sel,elasticLimit))+' · 40% навсегда от '+fmtLoad(rating(sel,plasticLimit))+' · Пробитие от '+fmtLoad(capacity(sel))
   :'Нагрузка до '+fmtLoad(capacity(sel)))+' чел.'+(sel.t==='back'?' · Фон без столкновений':'');
  load.title='Эталон 1 × 5 клеток · прочность × 5 × толщина / длина';
  if(capacity(sel)<1&&sel.t==='wall'){load.style.color='#ffb16d';load.textContent+=' · Не выдержит одного персонажа'}
  bar.append(load);
 }
 if(sel.t==='enemy'){dropdown('Взгляд на старте',[[-1,'← Влево'],[1,'Вправо →']],sel.facing===1?1:-1,v=>sel.facing=Number(v));dropdown('Патруль',[[0,'По границам'],[1,'По точкам']],sel.custom?1:0,v=>{sel.custom=v==='1';plotting=sel.custom;addPause=false});
 if(!sel.custom)for(let k of ['left','right']){let i=document.createElement('input');i.type='number';i.min=0;i.max=3000;i.step=20;i.value=k==='left'?leftOf(sel):rightOf(sel);i.onchange=()=>edit(()=>sel[k]=clamp(snap(+i.value),0,3000));bar.append(k==='left'?'Влево':'Вправо',i)}
 let v=document.createElement('input');v.type='number';v.min=0;v.max=100000;v.step=1;v.value=visionValue(sel);
 v.onchange=()=>edit(()=>sel.vision=visionValue({vision:v.value===''?295:+v.value}));
 bar.append('Дальность обнаружения',v,visionValue(sel)?'ед. · '+(visionValue(sel)/20)+' кл. · В приседе '+Math.round(visionValue(sel)*160/295)+' ед.':'Обнаружение отключено');if(sel.custom)routePanel(sel,bar,btn);else pausePanel(sel,bar,btn)}
 if(sel.t==='stairs')btn('Отразить',()=>edit(()=>sel.flip=!sel.flip));
 if(sel.t!=='spawn'){btn('Копия',()=>edit(()=>{sel={...structuredClone(sel),uid:sel.uid?uid():undefined,x:sel.x+40,...(sel.t==='lift'&&sel.motor?{motor:{x:Math.min(100000,sel.motor.x+40),y:sel.motor.y}}:{}),...(sel.t==='portal'?{id:nextId()}:{})};items.push(sel)}));btn('Удалить',remove)}
}
$('undo').onclick=()=>historyMove(past,future);$('redo').onclick=()=>historyMove(future,past);
$('empty').onclick=()=>edit(()=>{levels=[blank('Уровень 1')];selectLevel(0);home()});
$('demo').onclick=()=>edit(()=>{demo();home()});
$('save').onclick=()=>download('campaign.json',state(),'application/json');
$('load').onclick=()=>$('file').click();
$('file').onchange=async e=>{try{let raw=await e.target.files[0].text();if(playing){restore(raw);manualCampaign=true;view={cam:0,pan:0,zoom:1,room:active,level:index};startLevel(0)}else edit(()=>{restore(raw);home()})}catch{alert('Не удалось открыть кампанию. Проверь JSON.')}e.target.value=''};
function pos(e){let r=canvas.getBoundingClientRect(),u=(e.clientX-r.left)*W/r.width,v=(e.clientY-r.top)*H/r.height;return {u,v,x:cam+u/zoom,y:pan+(base-v)/zoom}}
const layers=['back','tree','earth','window','sealedBack','portal','floor','platform','stairs','wall','lift','ladder','glass','sealed','door','hatch','barrel','target','enemy','spawn','exit','cable','generator','consumer','lamp','junction','tunnel'];function ordered(){return [...items].sort((a,b)=>layers.indexOf(a.t)-layers.indexOf(b.t))}
function prefab(p){let [,w,h]=types[tool];
 if(tool==='cable')return null;
 if(tool==='tunnel')return setupTunnel({t:tool,x:snap(p.x),y:snap(p.y),w,h});
 if(tool==='earth')return {t:tool,x:snap(p.x),y:snap(p.y),w,h,material:'surface'};
 if(tool==='hatch')return {t:tool,x:snap(p.x),y:snap(p.y),w,h,transparent:false};
 if(powerDevice({t:tool})&&tool!=='lift')return {t:tool,x:snap(p.x),y:snap(p.y),w,h,enabled:true,...(tool==='lamp'?{range:280,beam:240}:{})};if(tool==='lift')return setupLift({t:tool,x:snap(p.x),y:snap(p.y),w,h});return {...(tool==='wall'?{material:'concrete',platform:false,grip:'all'}:tool==='back'?{material:'concrete'}:{}),...(tool==='exit'?{go:'next'}:{}),...(tool==='portal'?{id:nextId(),to:active,dest:0}:{}),...(['portal','door','sealed','sealedBack','barrel'].includes(tool)?{material:'wood'}:{}),t:tool,x:snap(p.x),y:snap(p.y),w,h}}
canvas.oncontextmenu=e=>e.preventDefault();
let pointerAim=null,clickAim=null;
function aimHeight(h){return h.slide?22:h.crouch?26:54}
function direction(h){
 let a=h.pitch||0;
 return {x:h.face*Math.cos(a),y:Math.sin(a)}
}
// Clip the attacking limb against the target in its local coordinates.
function inStrike(h,o,length,radius=8,origin=aimHeight(h)){
 let d=direction(h),p=localPoint(o,{x:h.x,y:h.y+origin});
 let t=localPoint(o,{x:h.x+d.x*length,y:h.y+origin+d.y*length});
 let start=0.25,end=1;
 for(let axis of ['x','y']){
  let v=t[axis]-p[axis],lo=-radius-p[axis],hi=(axis==='x'?o.w:o.h)+radius-p[axis];
  if(Math.abs(v)<1e-8){if(lo>0||hi<0)return false;continue}
  start=Math.max(start,Math.min(lo/v,hi/v));end=Math.min(end,Math.max(lo/v,hi/v))
 }
 if(start>end)return false;
 if(o.t==='wall'||o.t==='back'||o.t==='door'||o.t==='sealed'){
  let a={x:h.x,y:h.y+origin},b={x:a.x+d.x*length,y:a.y+d.y*length};
  return exposedContact(openings(items),a,b,start,end)<1
 }
 return true
}
function hitsPerson(h,e,length){
 return inStrike(h,{x:e.x-12,y:e.y,w:24,h:90},length,6,h.kind==='sweep'?12:aimHeight(h))
}
function aim(h){
 let p=clickAim??pointerAim;clickAim=null;
 if(!p||h.attack>0)return;
 let dx=p.u-(h.x-cam)*zoom,dy=base+(pan-h.y-aimHeight(h))*zoom-p.v;
 if(Math.hypot(dx,dy)<1)return;
 h.pitch=Math.atan2(dy,Math.abs(dx));
 let f=Math.sign(dx)||h.face;
 if(h.face!==f){
 if(h.ground&&!h.slide){h.turn=.15;h.oldDir=h.face}
 h.face=f
 }
 if(edges.has('attack'))h.yaw=f>0?.25:Math.PI-.25
}
canvas.onpointerdown=e=>{
 if(viewing&&!waiting&&(e.button===2||e.button===1)){
  canvas.setPointerCapture(e.pointerId);panDrag={p:pos(e),cam,pan};return
 }
 if(paused)return;
 if(playing){if(!e.button&&!picker&&!waiting){clickAim=pointerAim=pos(e);edges.add('attack')}return}
 canvas.setPointerCapture(e.pointerId);let p=pos(e),old=state();
 if(e.button||e.altKey){drag={p,cam,pan,mode:'pan'};return}
 if(sel?.t==='tunnel'&&tool==='select'&&(tunnelDown(sel,p,old)||startTunnelCorner(sel,p,old)))return;
 if(sel&&!['cable','tunnel'].includes(sel.t)&&tool==='select'&&beginCornerDrag(sel,p,old))return;
 if(tool==='select'&&!routing&&!plotting&&!e.shiftKey&&!(sel?.t==='cable')){
  let passage=ordered().reverse().find(a=>a.t==='tunnel'&&contains(a,p));
  if(passage){sel=passage;tunnelIndex=tunnelPick(sel,p);drag={p,old,mode:'move',o:{...sel}};panel();return}
 }
 if(powerDown(p,old,e))return;
 if(sel?.t==='enemy'&&tool==='select'&&mapDown(sel,p,old))return;
 if(sel?.t==='lift'&&sel.mode==='rope'&&tool==='select'){
 let a=pathOf(sel).find(a=>Math.abs(p.y-a.y)<14&&(p.x-a.x)*a.side>=14&&(p.x-a.x)*a.side<=55);
 if(a){drag={p,old,mode:'arrow',idx:a.idx};return}
 }
 if(routing&&routing===sel){
 let i=pathOf(sel).findIndex(a=>Math.hypot(a.x-p.x,a.y-p.y)<15);
 if(i===0)drag={p,old,mode:"move",o:{...sel}};else if(i>0)drag={p,old,mode:'point',idx:i-1};
 else if(i<0)edit(()=>placePoint(sel,p));
 return
 }
 if(tool!=='select'){sel=electricalDefaults(prefab(p));if(tool==='spawn')rooms[active].items=items=items.filter(o=>o.t!=='spawn');items.push(sel);choose('select');if(sel.t==='lift')routing=sel}

 else{
  let order=ordered().reverse();
  sel=order.find(o=>powerDevice(o)&&contains(o,p))||order.find(o=>o.t==='cable'&&wireDistance(o,p)<7/zoom)||order.find(o=>o.t!=='cable'&&contains(o,p));
 }
 if(sel?.t==='cable'){routing=null;panel();return}
 if(sel)drag={p,old,mode:'move',o:{...sel}};panel()
};
canvas.onpointermove=e=>{
 if(viewing)hoverPoint=pos(e);
 if(viewing&&panDrag){
  let p=pos(e);cam=panDrag.cam+(panDrag.p.u-p.u)/zoom;pan=panDrag.pan+(p.v-panDrag.p.v)/zoom;return
 }
 if(paused)return;
 if(playing){pointerAim=pos(e);return}let p=pos(e);if(tool==='cable')cableCursor=e.shiftKey?{x:p.x,y:p.y}:wireEnd(p);ghost=tool==='select'?null:prefab(p);if(!drag)return;
 let {mode,o,p:q}=drag;
 if(['tNode','tWidth'].includes(mode)){tunnelDrag(sel,p);return}
 if(mode==='motor'){
  if(!drag.moved&&Math.hypot(p.u-q.u,p.v-q.v)<3)return;
  drag.moved=true;
  let coord=n=>clamp(Math.round(n/(e.shiftKey?1:10))*(e.shiftKey?1:10),-100000,100000);
  sel.motor=sel.mode==='rope'?ropeMotor(sel,coord(drag.cy+p.y-q.y)):{x:coord(drag.cx+p.x-q.x),y:coord(drag.cy+p.y-q.y)};return
 }
 if(mode==='beam'){
  let a=localPoint(sel,p);sel.range=clamp(Math.round(-a.y),20,6000);
  if(drag.side)sel.beam=clamp(Math.round(2*Math.abs(a.x-sel.w/2)),20,6000);
  return
 }
 if(mode==='bend'){if(Math.hypot(p.u-q.u,p.v-q.v)<3&&!drag.moved)return;drag.moved=true;sel.points[drag.idx]={x:Math.round(p.x),y:Math.round(p.y)};return}
 if(mode==='wire'){sel[drag.k]=wireEnd(p,sel);rebuildPower();return}
 if(sel?.t==='enemy'&&mapDrag(sel,p,mode))return;if(mode==='rotate'){
 let a=Math.atan2(o.y+o.h/2-p.y,p.x-o.x-o.w/2),step=e.shiftKey?15:1;
 sel.rotation=degrees(Math.round(((o.rotation||0)+(a-drag.initial)*180/Math.PI)/step)*step);if(sel.t==='tunnel'){let b=tunnelFrame(sel);sel.x=Math.round(sel.x+o.x-b.x);sel.y=Math.round(sel.y+o.y-b.y)}return}
 if(mode==='arrow'){let point=drag.idx?sel.stops[drag.idx-1]:sel;point.side=p.x<sel.x+sel.w/2?-1:1;return}if(mode==='point'){placePoint(sel,p,drag.idx);return}if(mode==='pan'){cam=drag.cam+(q.u-p.u)/zoom;pan=drag.pan+(p.v-q.v)/zoom;return}
 let dx=snap(p.x-q.x),dy=snap(p.y-q.y);
 if(mode==='size'){
 let {sx,sy}=drag,a=localPoint(o,p),b=localPoint(o,q);
 sel.w=clamp(Math.round(o.w)+snap(sx*(a.x-b.x)),20,6000);sel.h=clamp(Math.round(o.h)+snap(sy*(a.y-b.y)),sel.t==='tunnel'?80:20,6000);
 let dw=sel.w-o.w,dh=sel.h-o.h,c=Math.cos(angle(o)),sn=Math.sin(angle(o));
 sel.x=clamp(o.x+Math.round(((c*sx-1)*dw+sn*sy*dh)/2),-100000,100000);
 sel.y=clamp(o.y+Math.round(((c*sy-1)*dh-sn*sx*dw)/2),-100000,100000)
 if(sel.t==='tunnel'){sel.x=Math.round(sel.x);sel.y=Math.round(sel.y);scaleTunnel(sel,o,drag.original)}
 }else{sel.x=clamp(o.x+dx,-100000,100000);sel.y=clamp(o.y+dy,-100000,100000)}
};
canvas.onpointerleave=()=>{hoverPoint=ghost=null};
canvas.onpointerup=canvas.onpointercancel=e=>{panDrag=null;if(playing)return;
 if(cableDown&&cableStart){
  if(e&&e.type!=='pointercancel'&&Math.hypot(pos(e).u-cableDown.u,pos(e).v-cableDown.v)>6)makeCable(cableStart,wireEnd(pos(e)),bends);
  cableDown=null
 }if(drag?.mode==='tNode'&&!drag.moved&&e?.type!=='pointercancel'){
  let i=drag.i;tunnelIndex=Math.min(i,sel.widths.length-1);
  if(i===0||i===sel.nodes.length-1)extendTunnel(sel,i)
 }
 if(drag?.mode==='bend'&&!drag.moved&&e?.type!=='pointercancel'){selectSpan(sel,drag.idx+1);drag=null;return}if(drag?.mode==='point')setupLift(sel);if(drag?.old)commit(drag.old);drag=null};
canvas.onwheel=e=>{e.preventDefault();if(playing&&(!viewing||waiting))return;panDrag=null;let p=pos(e);zoom=clamp(zoom*(e.deltaY>0?.85:1/.85),.2,2.5);cam=p.x-p.u/zoom;pan=p.y-(base-p.v)/zoom};
function tell(s){notice=s;noticeTime=2}
function nearDoor(directional=false){return doors.filter(d=>!directional||inStrike(hero,{...d,x:d.x-d.w/2},45)).filter(d=>(d.t==='portal'||['closed','open'].includes(d.state))&&Math.abs(d.x-hero.x)<d.w/2+44&&Math.abs(d.y-hero.y)<45).sort((a,b)=>Math.abs(a.x-hero.x)-Math.abs(b.x-hero.x))[0]}
function doorAction(force){
 let d=nearDoor(force!=='open');if(!d)return false;
 if(d.t==='portal'&&d.state!=='closed'&&force==='open'){
 if(!portals(rooms[d.to]).some(o=>o.id===d.dest)){tell('У двери нет выхода');return true}
 rememberExit(d);enterRoom(d.to);let dest=doors.find(o=>o.t==='portal'&&o.id===d.dest);if(dest.state==='closed')dest.state='open';Object.assign(hero,{vx:0,x:dest.x,y:dest.y,ground:true,vy:0,slide:0,attack:0});cam=hero.x-400;pan=hero.y-70;noticeTime=0;return true}
 if(d.state==='broken'||d.state==='kicked')return false;
 if(d.state==='closed'&&!d.swing)d.dir=hero.face;
 if(force==='kick'){d.state='kicked';d.anim=1;spark(d.x,d.y+43,'#d9aa70',16);tell('Дверь выбита')}
 else {d.state=d.state==='closed'?'open':'closed';d.anim=0;tell(d.state==='open'?'Дверь открыта':'Дверь закрыта')}
 if(d.t==='portal')noticeTime=.45;else d.closeAt=clock+3;
 return true
}
const bind=['KeyQ','KeyF','KeyW','KeyA','KeyD','KeyS','Space','ShiftLeft','ShiftRight','KeyE','KeyR','ArrowLeft','ArrowRight'];
function shatter(d){
 let metal=d.material==='metal';
 for(let i=0;i<(metal?1:24);i++){
 let w=metal?d.w:d.w/4,h=metal?d.h:d.h/6;
 debris.push({metal,ignoreJimmy:true,w,h,x:d.x+(metal?0:(i%4-1.5)*w),y:d.y+(metal?h/2:(Math.floor(i/4)+.5)*h),vx:d.dir*(metal?530:Math.random()*315-65),vy:metal?290:Math.random()*330,angle:0,spin:d.dir*(metal?6:Math.random()*24-12),life:metal?4:2.6,shade:i%3})
 }
 spark(d.x,d.y+55,metal?'#ffe784':'#be8756',17)
}
function advanceDebris(dt){
 for(let p of debris){
 p.life-=dt;if(p.rest)continue;
 let old=p.y;p.vy-=960*dt;p.y+=p.vy*dt;p.x+=p.vx*dt;p.angle+=p.spin*dt;
 if(p.metal){
  hitSources(p.x-p.w/2,p.y-p.h/2,p.w,p.h,p);
  let c=Math.abs(Math.cos(p.angle)),s=Math.abs(Math.sin(p.angle)),w=c*p.w+s*p.h,h=s*p.w+c*p.h;
  projectileContact(p,2,p.x-w/2,p.y-h/2,w,h,true)
 }
 let half=(Math.abs(Math.cos(p.angle))*p.h+Math.abs(Math.sin(p.angle))*p.w)/2;
 for(let o of geometry(items)){
 if(glass(o))continue;if(!solid(o)&&!oneWay(o))continue;
 if(o.t!=='lining'&&openingAt(items,p.x,p.y))continue;
 let sec=o.planes?slopeSection(o,p.x):o;
 if(!sec)continue;
 let top=o.planes?sec.top:o.y+o.h;
 if(o.t==='wall'&&solid(o)&&p.y>(o.planes?sec.bottom:o.y)&&p.y<top&&p.x>=o.x&&p.x<=o.x+o.w){if(p.metal&&Math.abs(p.vx)>80)press(o,p.x,p.y,Math.sign(p.vx),0,18*(p.vx/530)**2);
  p.x=o.planes?p.x-p.vx*dt:p.vx>0?o.x-1:o.x+o.w+1;p.vx*=-.23;p.ignoreJimmy=false}
 if(p.x<o.x||p.x>o.x+o.w||old<top||p.vy>=0||p.y-half>top)continue;
 if(p.metal)press(o,p.x,top,0,-1,peakLoad(2,-p.vy));
  p.y=top+half;p.vx*=.55;p.vy*=-.26;p.spin*=.48;
 if(p.vy<58){p.rest=true;p.angle=Math.PI/2;p.y=top+p.w/2}
 break
 }
 }
 debris=debris.filter(p=>p.life>0)
}
function drawDebris(){
 for(let p of debris){
 ctx.save();ctx.globalAlpha=Math.min(1,p.life*2);ctx.translate(p.x-cam,base-p.y);ctx.rotate(p.angle);
 let w=p.w,h=p.h;ctx.translate(-w/2,-h/2);
 if(p.metal){ctx.fillStyle='#283c51';ctx.fillRect(0,0,w,h);ctx.fillStyle='#93aec3';ctx.fillRect(3,3,w-6,h-6);ctx.fillStyle='#456176';for(let j of [.1,.55])ctx.fillRect(6,h*j,w-12,h*.34);ctx.fillStyle='#fcd176';ctx.fillRect(w-10,h*.47,7,5)}
 else{ctx.fillStyle=['#a66431','#d19a58','#824622'][p.shade];ctx.beginPath();ctx.moveTo(0,h*.15);ctx.lineTo(w,0);ctx.lineTo(w*.8,h);ctx.lineTo(w*.4,h*.7);ctx.lineTo(0,h);ctx.fill();ctx.fillStyle='#f3be7e';ctx.fillRect(1,h*.2,1.5,h*.6)}
 ctx.restore()
 }
}

function spark(x,y,color='#ffdc8a',count=15){for(let i=0;i<count;i++)particles.push({x,y,vx:(Math.random()-.5)*250,vy:Math.random()*190,life:.55,color})}
let broken=new Set(),barrelMap=new Map(),barrels=[],shards=[];
function breakSurface(o){
 o=o.sheet||o;
 if(broken.has(o))return;
 broken.add(o);if(hero.ledge===o){hero.ledge=null;hero.pull=0;hero.grace=.3}
 for(let i=0;i<Math.min(70,10+o.w*o.h/160);i++)shards.push({color:materials[o.material].color,x:o.x+Math.random()*o.w,y:o.y+Math.random()*o.h,vx:Math.random()*330-165,vy:Math.random()*220,life:.65+Math.random()*.35})
 tell(o.material==='glass'?'Стекло разбито':'Перегрузка · '+materials[o.material].name)
}
function touches(x,y,w,h,o){
 if(o.planes){
  if(x>=o.x+o.w||x+w<=o.x||y>=o.y+o.h||y+h<=o.y)return false;
  return o.planes.every(({u,v,c})=>u*(u<0?x+w:x)+v*(v<0?y+h:y)<c-1e-7)
 }
 if(o.rotation){
 let c=Math.cos(angle(o)),s=Math.sin(angle(o)),a=Math.abs(c),b=Math.abs(s),dx=x+w/2-o.x-o.w/2,dy=y+h/2-o.y-o.h/2;
 return 2*Math.abs(dx)<w+a*o.w+b*o.h&&2*Math.abs(dy)<h+b*o.w+a*o.h&&2*Math.abs(c*dx-s*dy)<o.w+a*w+b*h&&2*Math.abs(s*dx+c*dy)<o.h+b*w+a*h
 }
 return  x<o.x+o.w&&x+w>o.x&&y<o.y+o.h&&y+h>o.y}
// Keep damage outside the level document. Each strip retains its original sheet's rating.
const metalState=new Map(),forces=new Map();
// Cut the recess only in runtime geometry. The editor keeps the original ground and floors.
function pitSections(o,p){
 let top=o.y+o.h,right=o.x+o.w,edge=p.x+p.w;
 if(o.rotation||o.pitFloor||!(o.t==='earth'||o.t==='wall'&&o.w>=o.h)||
    right<=p.x||o.x>=edge||top<=p.y||top>p.y+p.h+.01)return [o];
 let pieces=[];
 function add(x,y,w,h){
  if(w>0&&h>0)pieces.push({...o,x,y,w,h,sheet:o.sheet||o})
 }
 add(o.x,o.y,p.x-o.x,o.h);
 add(edge,o.y,right-edge,o.h);
 let left=Math.max(p.x,o.x);
 add(left,o.y,Math.min(right,edge)-left,p.y-o.y);
 return pieces
}
function geometry(objects){
 let result=metalState.size?objects.flatMap(o=>metalState.get(o)?.parts||o):objects;
 if(!playing)return result;
 let cars=objects===items?lifts:liftMap.get(rooms.findIndex(r=>r.items===objects))||lifts;
 for(let l of cars)if(l.pit){
  result=result.flatMap(o=>pitSections(o,l.pit));
  result.push(l.pit.floor)
 }
 let room=objects===items||rooms.some(room=>room.items===objects)?objects:items;
 let mask=openings(room);
 return mask?result.concat(mask.lining,mask.decks):result
}
function press(piece,x,y,dx,dy,weight,bodyImpact=false){
 let o=piece.sheet||piece;
 if(o.t!=='wall'||(!bodyImpact&&o.material!=='metal')||!(weight>0))return;
 let byDir=forces.get(o);if(!byDir)forces.set(o,byDir=new Map());
 let key=dx?dx:2*dy,f=byDir.get(key);
 if(!f)byDir.set(key,f={dx,dy,total:0,peak:0});
 f.total+=weight;
 // Keep the point on a real support even when there are several separated loads.
 if(weight>f.peak){let p=localPoint(o,{x,y});f.at=clamp(o.w>=o.h?p.x:p.y,0,Math.max(o.w,o.h));f.peak=weight}
 return f
}
function strikeMetal(o,h){
 if(!h.attack||h.quiet||h.victims?.has(o))return;
 let spin=h.kind!=='punch';
 if(h.age<(spin?.16:.06)||h.age>(spin?.35:.23))return;
 let reach=h.kind==='tail'?86:spin?64:50,origin=h.kind==='sweep'?12:aimHeight(h),d=direction(h);
 let side=Math.abs(d.x)>Math.abs(d.y);
 if(o.platform&&(side||d.y>0))return;
 let p=(metalState.get(o)?.parts||[o]).find(part=>inStrike(h,part,reach,6,origin));
 if(!p)return;
 let distance=reach;
 for(let i=12;i<=reach;i+=2){
  if(touches(h.x+d.x*i-6,h.y+origin+d.y*i-6,12,12,p)){distance=i;break}
 }
 let x=h.x+d.x*distance,y=h.y+origin+d.y*distance;
 let force=({punch:6,sweep:8,kick:12,tail:14})[h.kind]||6;
 press(o,x,y,side?Math.sign(d.x):0,side?0:Math.sign(d.y),force);
 h.victims?.add(o)
}
function rebuildSheet(o,m){
 let wide=o.w>=o.h,L=Math.max(o.w,o.h),T=Math.min(o.w,o.h);
 let c=Math.cos(angle(o)),s=Math.sin(angle(o)),ux=wide?c:s,uy=wide?-s:c;
 let cuts=new Set([0,L]);
 for(let [a,b] of m.holes){cuts.add(a);cuts.add(b)}
 let radius=Math.max(50,T*1.5);
 for(let dent of m.dents)for(let i=-6;i<=6;i++)cuts.add(clamp(dent.at+i*radius/6,0,L));
 let pts=[...cuts].sort((a,b)=>a-b),parts=[];
 for(let i=1;i<pts.length;i++){
  let a=pts[i-1],b=pts[i],mid=(a+b)/2;
  if(b-a<.00001||m.holes.some(([lo,hi])=>lo<=mid&&mid<=hi))continue;
  let dx=0,dy=0,bent=0,best=0;
  for(let f of m.dents){
   let u=Math.min(1,Math.min(Math.abs(a-f.at),Math.abs(b-f.at))/radius);
   let depth=T*f.amount*(1-u*u*(3-2*u));
   if(depth>best){best=depth;dx=f.dx*depth;dy=f.dy*depth;bent=f.fixed?2:1}
  }
  let w=wide?b-a:T,h=wide?T:b-a;
  parts.push({...o,sheet:o,bent,w,h,x:o.x+(o.w-w)/2+ux*(mid-L/2)+dx,y:o.y+(o.h-h)/2+uy*(mid-L/2)+dy})
 }
 m.parts=parts
}
function flex(o,dt){
 let m=metalState.get(o),loads=forces.get(o),changed=false;
 if(!m&&!loads)return;
 for(let f of loads?.values()||[]){
  if(f.total+1e-8<rating(o,elasticLimit))continue;
  if(!m){m={dents:[],holes:[],parts:[]}}
  let L=Math.max(o.w,o.h);
  if(f.total+1e-8>=capacity(o)){
   let width=Math.min(L,f.dx?120:60),lo=clamp(f.at-width/2,0,L-width),hi=lo+width;
   if(m.holes.some(([a,b])=>a<=f.at&&f.at<=b))continue;
   m.holes.push([lo,hi]);m.dents=m.dents.filter(d=>d.at<lo||d.at>hi);
   let a=angle(o),v=f.at-L/2;
   spark(o.x+o.w/2+v*(o.w>=o.h?Math.cos(a):Math.sin(a)),o.y+o.h/2+v*(o.w>=o.h?-Math.sin(a):Math.cos(a)),'#ffb758',24);
   tell('Металл пробит');changed=true;continue
  }
  let fixed=f.total+1e-8>=rating(o,plasticLimit);
  let d=m.dents.find(p=>Math.abs(p.at-f.at)<6);
  if(d?.fixed)continue;
  if(!d){d={};m.dents.push(d)}
  let amount=fixed?.4:.2;
  if(d.amount!==amount||d.dx!==f.dx||d.dy!==f.dy){
   Object.assign(d,{at:f.at,dx:f.dx,dy:f.dy,amount,fixed});changed=true;
   if(fixed)tell('Остаточная деформация · 40%')
  }
  d.hold=.12
 }
 if(!m)return;
 for(let d of m.dents)if(!d.fixed&&(d.hold-=dt)<=0){d.amount=Math.max(0,d.amount-dt*1.25);changed=true}
 if(!changed)return;
 m.dents=m.dents.filter(d=>d.amount>0);
 let riders=[hero,...guards,...barrels].filter(a=>{
  if(a.held||a.dead||a===hero.carry||a.ledge||a.ladder)return false;
  return (a.ground||['barrel','hatch'].includes(a.t)&&!a.vy)&&Math.abs((sliceAt(o,a.x)?.top??Infinity)-a.y)<1
 });
 if(m.dents.length||m.holes.length){rebuildSheet(o,m);metalState.set(o,m)}else metalState.delete(o);
 for(let a of riders){
  let section=sliceAt(o,a.x);
  if(section)a.y=section.top;else a.ground=false
 }
 if(hero.ledge===o&&!sliceAt(o,hero.x)){hero.ledge=null;hero.grace=.3;hero.pull=0}
}

function surfaceTick(dt){
 let h=hero,supported=[h,...guards.filter(e=>!e.held&&e!==h.body&&(e.ground||landingsThisStep.has(e)))];
 for(let lid of covers())for(let a of supported){
  let hit=landingsThisStep.get(a);
  if(onSurface(hit||a,lid))loadHatch(lid.body,hit?hit.load:actorMass(a))
 }
 for(let o of items)if((o.t==='wall'||glass(o))&&!broken.has(o)){
 if(o.t==='wall'){
   let load=barrelLoads.get(o)||0,metal=o.material==='metal';
   for(let a of supported){
    let hit=landingsThisStep.get(a);
    if(a.ledge===o||onSurface(hit||a,o)){
     let weight=hit?hit.load:actorMass(a);load+=weight;
     if(metal)press(o,(hit||a).x,(hit||a).y,0,-1,weight)
    }
   }
   if(metal)strikeMetal(o,h);
   if(viewing){
    let current=load;
    for(let f of forces.get(o)?.values()||[])current=Math.max(current,f.total);
    shownLoads.set(o,{current,peak:Math.max(current,shownLoads.get(o)?.peak||0)})
   }
   if(metal){flex(o,dt);continue}
   if(load>capacity(o)){breakSurface(o);continue}
  }
  if(!glass(o))continue;
 let spinning=['kick','tail','sweep'].includes(h.kind),reach=h.kind==='tail'?98:spinning?76:60;
 let sections=[o];
 let hit=h.attack>0&&!h.quiet&&h.age>(spinning?.16:.06)&&h.age<(spinning?.35:.23)&&sections.some(part=>inStrike(h,part,reach-10,8,h.kind==='sweep'?12:aimHeight(h)));
 if(hit||debris.some(p=>p.metal&&!p.rest&&!openingAt(items,p.x,p.y)&&Math.abs(p.vx)>65&&sections.some(part=>touches(p.x-p.w/2,p.y-p.h/2,p.w,p.h,part))))breakSurface(o)
 }
 if(viewing)for(let o of [...items.filter(a=>a.t==='earth'||a.t==='stairs'),...lifts]){
  let current=unbreakableLoad(o);
  shownLoads.set(o,{current,peak:Math.max(current,shownLoads.get(o)?.peak||0)})
 }
 landingsThisStep.clear();barrelLoads.clear();forces.clear();
 for(let p of shards){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy-=960*dt}
 shards=shards.filter(p=>p.life>0)
}
function stealthTarget(){
 let h=hero;
 if(!h.crouch||!h.ground||h.body||h.carry)return;
 return guards.find(e=>e.hp>0&&!e.held&&!e.down&&hitsPerson(h,e,50)&&(h.x-e.x)*e.face<0&&Math.abs(h.x-e.x)<60&&Math.abs(h.y-e.y)<35&&sight(e,h,items,doors)&&!geometry(items).some(o=>glass(o)&&solid(o)&&sceneOverlap(o,Math.min(h.x,e.x),h.y+5,Math.abs(h.x-e.x),65)))
}
function climb(h,dir,dt){
 let v=+keys.has('KeyW')- +keys.has('KeyS');
 h.off=Math.max(0,(h.off||0)-dt);
 if(!h.ladder&&(!h.dropLadder||v>0)&&!h.off&&!h.ledge&&v&&!h.body&&!h.carry&&!edges.has('Space')&&(!dir||v>0)){
 let l=items.find(o=>o.t==='ladder'&&Math.abs(h.x-o.x-o.w/2)<=o.w/2+8&&h.y>=o.y-5&&h.y<=o.y+o.h+5&&(v>0?h.y<o.y+o.h-1:h.y>o.y+1));
 if(l){Object.assign(h,{vx:0,ladder:l,x:l.x+l.w/2,ground:false,slide:0,crouch:false,run:false,vy:0,attack:0})}
 }
 let l=h.ladder;
 if(!keys.has('KeyS'))h.dropLadder=false;
 if(!l)return false;
 if(edges.has('Space')||(dir&&!v&&!h.attack&&!edges.has('attack'))){
 h.ladder=null;h.off=.28;h.vy=edges.has('Space')?420:0;return false
 }
 if(pointerAim===null&&dir)h.face=dir;
 if(edges.has('attack')&&!h.attack)Object.assign(h,{attack:.52,age:0,kind:'tail',upperStrike:false,quiet:false,victims:new Set(),struck:false});
 h.attack=Math.max(0,h.attack-dt);h.age+=dt;
 h.yaw+=((h.face>0?.25:Math.PI-.25)-h.yaw)*Math.min(1,dt*24);
 h.y+=v*dt*145;h.step+=v*dt*10;h.move=Math.abs(v);
 if(h.y>=l.y+l.h||h.y<=l.y){h.y=clamp(h.y,l.y,l.y+l.h);h.ladder=null;h.off=0;h.ground=true;h.vy=0}
 return true
}
function hatchInReach(b){
 let a={x:hero.x,y:hero.y+aimHeight(hero)};
 let p={x:clamp(hero.x,b.x-b.w/2+1,b.x+b.w/2-1),y:b.y+b.h+1};
 return beamFraction(a,p,[...geometry(items).filter(solid),...cabinSurfaces(items),
  ...doorBlocks()])===1
}
function nearestBarrel(){
 return barrels.filter(b=>!b.dead&&!b.flying&&Math.abs(b.x-hero.x)<(b.t==='hatch'?120:65)+b.w/2&&Math.abs(b.y-hero.y)<60&&(b.t!=='hatch'||hatchInReach(b))).sort((a,b)=>Math.abs(a.x-hero.x)-Math.abs(b.x-hero.x))[0]
}
function setDownX(h,width,height){
 let probe={x:h.x,y:h.y,ground:h.ground,crouch:true};
 let x=h.x+h.face*(width/2+17);
 horizontal(probe,x);
 if(Math.abs(probe.x-x)>1)return null;
 for(let o of [...geometry(items).filter(solid),...doorBlocks(),...barrels.filter(b=>b!==h.carry&&!b.dead).map(b=>({...b,x:b.x-b.w/2}))]){
 if(sceneOverlap(o,x-width/2,h.y+1,width,height-1))return null
 }
 return x
}
const itemThrowSpeed=1100,guardThrowSpeed=1070;
function launchVelocity(h,speed,hit=false,resting=false){
 let d=direction(h);
 if(hit){
  speed*=.5;
  // Lift a resting target clear of the ground, preserving the launch speed.
  if(resting&&d.y<.5)d={x:h.face*Math.sqrt(.75),y:.5}
 }
 return {vx:speed*d.x,vy:speed*d.y}
}
function launchGuard(h,e,hit=false){
 Object.assign(e,launchVelocity(h,guardThrowSpeed,hit,e.ground),{
  flight:true,recoil:false,ignoreJimmy:true,damagedActors:new Set(),hits:new Set(),slidingImpact:false,ropeHits:new Set(),wireHits:new Set(),ground:false,face:h.face,climbing:null,
  wind:0,push:0,ride:null,alert:false,search:0,delay:.65
 })
}
function launchItem(h,b,hit=false){
 let rim=hit&&hatchRims(b);
 Object.assign(b,launchVelocity(h,itemThrowSpeed,hit,!b.vy),{
  flying:true,ignoreJimmy:true,damagedActors:new Set(),support:null,slidingImpact:false,ropeHits:new Set(),wireHits:new Set(),hits:new Set(),rimTop:rim?b.y+b.h:null
 })
}
function smashBarrel(b){
 b.dead=true;spark(b.x,b.y+20,'#cf8744',30)
}
function strikeLiftables(h,reach,origin){
 let d=direction(h),a={x:h.x,y:h.y+origin},end={x:h.x+d.x*reach,y:a.y+d.y*reach};
 let blockers;
 function contact(target,box){
  if(h.victims.has(target)||!inStrike(h,box,reach,8,origin))return false;
  blockers??=[...surfaces(items).filter(solid),...cabinSurfaces(items),
   ...doorBlocks()];
  let limit=beamFraction(a,end,blockers.filter(o=>o.body!==target));
  if(limit<1&&!inStrike(h,box,reach*limit,1,origin))return false;
  h.victims.add(target);return true
 }
 for(let b of barrels){
  if(b.dead||b===h.carry||!contact(b,hatchShape(b)))continue;
  if(b.material==='metal')launchItem(h,b,true);
  else smashBarrel(b)
 }
 for(let e of guards){
  if(e.held||!(e.knocked||e.down>0||e.hp<=0||e.flight))continue;
  if(!contact(e,{x:e.x-29,y:e.y,w:58,h:26}))continue;
  if(e.hp>0)hurt(e,h.face,true);
  launchGuard(h,e,true)
 }
}
function releaseGuard(h,mode){
 let e=h.body,launch=mode==='throw',escape=mode==='escape';
 let x=launch||escape?h.x:setDownX(h,64,26);
 if(x===null){tell('Впереди нет места');return}
 h.body=null;
 Object.assign(e,{held:false,x,y:h.y,ground:h.ground,vy:0,wind:0,wait:0,hurt:0,push:0,ride:null,alert:false,search:0,delay:.65,down:e.hp>0?1.7:0});
 if(escape){
 horizontal(e,h.x+54*h.face);
 if(Math.abs(e.x-h.x)<26)horizontal(e,h.x-54*h.face);
 Object.assign(e,{face:Math.sign(h.x-e.x)||-h.face,hp:Math.max(1,e.hp),knocked:false,down:0,vy:180,ground:false,pauseLeft:0});
 tell('Противник вырвался!');noticeTime=1.2
 }else if(launch){
 e.y=h.y+(h.crouch?28:58);launchGuard(h,e);
 }else{tell('Противник на земле');noticeTime=.6}
 if(e.relocated){e.home=e.x;e.homeY=h.y;e.relocated=false}
}
function wakeTick(h,dt){
 let e=h.body;if(!e)return;
 e.wake-=dt;
 if(e.wake<=0){releaseGuard(h,'escape');edges.delete('attack');edges.delete('KeyF')}
}
// A throw can damage each actor once. Ignore Jimmy until the projectile leaves his body.
function projectileDamage(mass,vx,vy){
 let momentum=mass*Math.hypot(vx,vy);
 return momentum<120?0:Math.max(1,Math.round(momentum/400))
}
function actorVelocityX(a){
 if(a===hero||a.flight||a.recoil)return a.vx||0;
 return a.hurt>0?a.push||0:a.walkVx||0
}
// Resolve along the incoming trajectory, leaving tangential movement intact.
function hitCharacter(p,a,mass){
 if(p.damagedActors?.has(a))return false;
 let speed=Math.hypot(p.vx,p.vy);if(speed<1)return false;
 let nx=p.vx/speed,ny=p.vy/speed,vx=actorVelocityX(a),vy=a.vy||0;
 let closing=speed-vx*nx-vy*ny;if(closing<=0)return false;
 let weight=actorMass(a),impulse=1.35*closing/(1/mass+1/weight);
 if(!impactActor(p,a,mass))return false;
 p.vx-=nx*impulse/mass;p.vy-=ny*impulse/mass;
 a.vx=vx+nx*impulse/weight;a.vy=vy+ny*impulse/weight;
 if(a.vy>0)a.ground=false;
 if(!a.flight)a.recoil=true;
 if(a!==hero)Object.assign(a,{push:0,ride:null,climbing:null,moving:false,walkVx:0});
 return true
}
// Lateral impacts use the same material ratings as supported weight.
// Load is proportional to kinetic energy. A breach consumes the wall's resistance.
function breachWall(a,piece,x){
 let wall=piece.sheet||piece;
 let mass=actorMass(a),speed=Math.abs(a.vx),dir=Math.sign(a.vx);
 let force=mass*(speed/140)**2,limit=capacity(wall);
 let y=a.y+(a.flight?13:a.crouch?37.5:52.5);
 let f=press(piece,x,y,dir,0,force,true);
 if(!f)return false;
 if(viewing)shownLoads.set(wall,{current:f.total,peak:Math.max(f.total,shownLoads.get(wall)?.peak||0)});
 if(force<=limit)return false;
 if(wall.material==='metal'){
  // Cut immediately at this contact, before the next motion or collision test.
  let p=localPoint(wall,{x,y});
  f.at=clamp(wall.w>=wall.h?p.x:p.y,0,Math.max(wall.w,wall.h));
  flex(wall,0)
 }else breakSurface(wall);
 a.vx*=Math.sqrt(1-limit/force);
 hitWall(a,speed-Math.abs(a.vx));
 return true
}
function hitWall(a,speed){
 if(a.hp<=0||speed<250)return;
 let damage=Math.floor(speed/250);
 a.hp=Math.max(0,a.hp-damage);
 spark(a.x,a.y+(a.flight?13:42),'#ff9966',14);
 if(a===hero){
  a.wallFatal=!a.hp;a.safe=Math.max(a.safe,.35);
  tell('Удар о стену · −'+damage+' HP')
 }else{a.down=Math.max(a.down,1.7);a.hurt=.27;a.wind=0}
}
function recoilTick(a,dt,objects=items,ds=doors){
 let x=a.x,goal=x+a.vx*dt;
 if(horizontal(a,goal,objects,ds,a.vx))a.vx=0;
 let old=a.y;gravityStep(a,dt);vertical(a,old,objects);
 let drag=(a.ground?1480:120)*dt;
 a.vx=Math.sign(a.vx)*Math.max(0,Math.abs(a.vx)-drag);
 if(a===hero)a.move=Math.abs(a.x-x);
 if(!a.vx&&a.ground)a.recoil=false
}
function impactActor(p,target,mass){
 if(target.hp<=0||target.held||target===p||p.damagedActors?.has(target))return false;
 let damage=projectileDamage(mass,p.vx,p.vy);
 (p.damagedActors??=new Set()).add(target);
 if(!damage)return true;
 let dir=Math.sign(p.vx);
 if(target===hero){
  picker=null;
  Object.assign(target,{hp:Math.max(0,target.hp-damage),safe:.45,attack:0,slide:0,roll:0,
   ledge:null,ladder:null,pull:0,under:false,grace:.35,kickTime:0});
  target.projectileFatal=!target.hp;
  spark(target.x,target.y+45,'#ff815e',14);tell('Попадание · −'+damage+' HP')
 }else hurt(target,dir,true,damage);
 return true
}
function projectileContact(p,mass,x,y,w,h,door=false){
 for(let a of [hero,...guards]){
  if(a===p||a.held||a.hp<=0||(!door&&a!==hero&&looseGuard(a)))continue;
  let low=a!==hero&&looseGuard(a);
  let box={x:a.x-(low?29:16),y:a.y,w:low?58:32,h:low?26:a.slide?40:a.crouch?75:90};
  let overlap=touches(x,y,w,h,box);
  if(a===hero&&p.ignoreJimmy){
   if(!overlap)p.ignoreJimmy=false;
   continue
  }
  if(!overlap||!hitCharacter(p,a,mass))continue;
  (p.hits??=new Set()).add(a);
  if(hero.attack&&hero.victims?.has(p))hero.victims.add(a);
  if(!door)return true
 }
 return false
}
function looseGuard(e){
 return !e.held&&(e.flight||e.down>0||e.knocked||e.hp<=0)
}
function movableBody(o,guard){
 return {o,guard,w:guard?58:o.w,h:guard?26:o.h,mass:guard?1:barrelMass(o),
  moving:guard?!!o.flight:!!o.flying,
  vx:guard?actorVelocityX(o):o.vx||0,vy:o.vy||0}
}
// Entry time of two moving boxes along each axis. Only closing contacts transfer momentum.
function movableContact(a,b,dt){
 let dx=b.o.x-a.o.x,dy=b.o.y-a.o.y+(b.h-a.h)/2;
 let sx=(a.w+b.w)/2,sy=(a.h+b.h)/2;
 // A standing guard just knocked down is still in the same contact.
 if(a.guard&&b.guard&&(a.o.hits?.has(b.o)||b.o.hits?.has(a.o))){
  if(Math.abs(dx)<=sx&&Math.abs(dy)<=sy)return;
  a.o.hits?.delete(b.o);b.o.hits?.delete(a.o)
 }
 if(a.guard!==b.guard){
  let projectile=a.guard?b.o:a.o,target=a.guard?a.o:b.o;
  if(projectile.hits?.has(target)){
   if(Math.abs(dx)<=sx&&Math.abs(dy)<=sy)return;
   projectile.hits.delete(target)
  }
 }
 let vx=a.vx-b.vx,vy=a.vy-b.vy;
 let gapX=Math.abs(dx)-sx,gapY=Math.abs(dy)-sy;
 if(gapX>Math.abs(vx)*dt||gapY>Math.abs(vy)*dt)return;
 let tx=vx?(dx-Math.sign(vx)*sx)/vx:-Infinity;
 let ty=vy?(dy-Math.sign(vy)*sy)/vy:-Infinity;
 let time=Math.max(0,tx,ty);
 if(time>dt||Math.abs(dx-vx*time)>sx+1e-6||Math.abs(dy-vy*time)>sy+1e-6)return;
 let xAxis=time>0?tx>=ty:gapX>=gapY;
 let sign=Math.sign(xAxis?dx:dy)||1;
 let speed=sign*(xAxis?vx:vy);
 if(speed<=0)return;
 return {time,axis:xAxis?'vx':'vy',sign,speed}
}
function applyMomentum(body,axis,dv){
 let {o,guard}=body;
 body[axis]+=dv;
 // The rim supports a closed hatch against downward pressure.
 if(!guard&&!body.moving&&axis==='vy'&&dv<0&&hatchRims(o)){
  body.vy=0;return
 }
 if(!guard&&o.material!=='metal'){smashBarrel(o);return}
 if(!body.moving){
  o.damagedActors=new Set();o.ignoreJimmy=false;
  if(guard){
   Object.assign(o,{flight:true,recoil:false,hits:new Set(),ground:false,ropeHits:new Set(),wireHits:new Set(),push:0,ride:null,climbing:null,wind:0,alert:false,search:0,delay:.65})
  }else{
   Object.assign(o,{flying:true,ropeHits:new Set(),wireHits:new Set(),hits:new Set()})
  }
  body.moving=true
 }
 Object.assign(o,{vx:body.vx,vy:body.vy,slidingImpact:true})
}
function transferMomentum(dt){
 if(!barrels.some(b=>b.flying&&!b.dead)&&!guards.some(e=>e.flight))return;
 let bodies=barrels.filter(b=>!b.dead&&b!==hero.carry).map(b=>movableBody(b,false));
 for(let e of guards)if(looseGuard(e))bodies.push(movableBody(e,true));
 let contacts=[];
 for(let i=0;i<bodies.length;i++){
  let a=bodies[i];if(!a.moving)continue;
  for(let j=0;j<bodies.length;j++){
   let b=bodies[j];if(i===j||b.moving&&j<i)continue;
   let c=movableContact(a,b,dt);if(c)contacts.push({a,b,time:c.time})
  }
 }
 contacts.sort((p,q)=>p.time-q.time);
 for(let {a,b} of contacts){
  if(a.o.dead||b.o.dead)continue;
  let c=movableContact(a,b,dt);if(!c)continue;
  // Equal and opposite normal impulses. Tangential velocities are unchanged.
  let restitution=c.speed<40?0:.35;
  if(b.guard&&a.moving)impactActor(a.o,b.o,a.mass);
  if(a.guard&&b.moving)impactActor(b.o,a.o,b.mass);
  let impulse=(1+restitution)*c.speed*c.sign/(1/a.mass+1/b.mass);
  applyMomentum(a,c.axis,-impulse/a.mass);
  applyMomentum(b,c.axis, impulse/b.mass);
  if(c.axis==='vy'){
   let [upper,lower]=c.sign>0?[b,a]:[a,b];
   if(!upper.guard&&!lower.guard)upper.o.support=lower.o
  }
 }
}
function slideAfterImpact(o,dt){
 if(!o.slidingImpact)return 0;
 let speed=Math.max(0,Math.abs(o.vx)-950*dt);
 return Math.sign(o.vx)*speed
}
function thrownTick(e,dt){
 let old=e.y;
 gravityStep(e,dt);
 let dest=e.x+e.vx*dt;hitSources(dest-29,e.y,58,25,e);
 for(let o of items)if(glass(o)&&!solid(o)&&sceneOverlap(o,dest-29,e.y,58,25))breakSurface(o);
 if(horizontal(e,dest))e.vx=0;
 vertical(e,old);
 projectileContact(e,1,e.x-29,e.y,58,26);
 if(e.ground){e.vx=slideAfterImpact(e,dt);if(e.vx)return}
 if(e.ground||e.y<Math.min(...items.map(o=>o.y))-220){e.slidingImpact=false;e.flight=false;e.vx=0;e.down=e.hp>0?1.7:0;if(!e.ground)e.hp=0}
}
function hands(h){
 let launch=edges.has('attack'),f=edges.has('KeyF');
 if(h.body||h.carry){
 if(!launch&&!f)return;
 edges.delete('attack');edges.delete('KeyF');
 if(h.body){releaseGuard(h,launch?'throw':'place');return}
 let b=h.carry,x=launch?h.x:setDownX(h,b.w,b.h);
 if(x===null){tell('Впереди нет места');return}
 Object.assign(b,{x,y:h.y+(launch?(h.crouch?14:44):0),vx:0,vy:0,flying:false,angle:angle(b)});
 if(launch)launchItem(h,b);h.carry=null;return
 }
 if(!f||h.ledge||h.ladder)return;
 let e=nearestBody();
 if(e){Object.assign(e,{held:true,recoil:false,vx:0,alert:false,wind:0,wake:4+Math.random()*3});h.body=e}
 else h.carry=nearestBarrel();
 if(h.body||h.carry){h.attack=0;edges.delete('attack');noticeTime=0}
}

function settleStack(b,dt){
 let base=b.support;if(!base)return;
 let top=base.y+base.h;
 if(base.dead||base===hero.carry||b.dead||b===hero.carry||
    Math.abs(b.x-base.x)>=(b.w+base.w)/2||b.y>top+12||b.y<base.y){
  b.support=null;return
 }
 if(b.y>top)return;
 b.y=top;
 if(!base.vy&&b.vy<=0){
  b.vy=0;b.vx=slideAfterImpact(b,dt);
  if(!b.vx){b.flying=false;b.slidingImpact=false;b.angle=angle(b)}
 }
}
function barrelTick(dt){
 barrelLoads.clear();
 for(let b of barrels){
 if(b.dead||b===hero.carry)continue;if(b.y< -110000){b.dead=true;continue}
 if(b.t==='hatch'&&!b.flying&&!b.vx&&!b.vy&&hatchRims(b)){loadHatch(b,1);continue}
  let x=b.x,y=b.y,falling=b.vy<0;b.vy-=1050*dt;b.y+=b.vy*dt;
 // A flush lid must clear the rim before moving sideways.
 if(b.rimTop!=null&&(b.y>=b.rimTop||b.vy<=0))b.rimTop=null;
 if(b.rimTop==null)b.x+=b.vx*dt;b.angle+=b.vx*dt/34;
 let impact=false;
 if(b.flying||b.vy< -90)hitSources(b.x-b.w/2,b.y,b.w,b.h,b.flying?b:null);
 let passage=openingAt(items,b.x,b.y+b.h/2);
 let shaftParts=passage&&shaftAt(items,b.x,b.y+b.h/2)?lifts.filter(l=>l.shaft).flatMap(l=>l.mode==='rope'?[...slabs(l),l.pit.floor]:[{...l,t:'platform'}]):[];
 for(let o of passage?openings(items).lining.concat(openings(items).decks,covers().filter(o=>o.body!==b),shaftParts):[...geometry(items).filter(o=>solid(o)||oneWay(o)||o.t==='stairs'),...covers().filter(o=>o.body!==b),...lifts.flatMap(l=>l.mode==='rope'?slabs(l):[{...l,t:'platform'}]),...doorBlocks()]){
 if(!touches(b.x-b.w/2,b.y,b.w,b.h,o))continue;
 if(o.t!=='lining'&&!o.hatchDeck&&o.t!=='cover'&&!shaftParts.includes(o)&&openingAt(items,clamp(b.x,o.x,o.x+o.w-1e-6),b.y+b.h/2))continue;
 let top=o.y+o.h,bottom=o.y,stepUp=.1;
 if(o.planes){
  let sec=slopeSection(o,b.x);if(!sec||b.y>=sec.top||b.y+b.h<=sec.bottom)continue;
  top=sec.top;bottom=sec.bottom;
  let prior=slopeSection(o,x);
  if(prior&&y>=prior.top-.1)stepUp+=Math.abs(prior.top-top)
 }
 if(o.rotation&&(o.t==='wall'||o.hatchDeck)){
  let [lo,hi]=span(o),sec=sliceAt(o,clamp(b.x,lo,hi));
  if(!sec)continue;
  top=sec.top;if(b.y>top)continue
 }
 if(o.t==='stairs'){let f=clamp((b.x-o.x)/o.w,0,1);top=o.y+o.h*(o.flip?1-f:f);if(b.y>top)continue}
 if(glass(o)&&b.flying){breakSurface(o);impact=true;if(b.material!=='metal')break;continue}
 if(y>=top-stepUp&&b.vy<=0){
  if(o.t==='cover'){loadHatch(o.body,peakLoad(barrelMass(b),falling||y>top+.01?-b.vy:0))}
  else if(b.t==='hatch'){
   loadHatch(b,peakLoad(1,falling||y>top+.01?-b.vy:0),top)
  }else if(o.t==='wall'){
   let speed=falling||y>top+.01?-b.vy:0;
   let sheet=o.sheet||o,weight=peakLoad(barrelMass(b),speed);
   barrelLoads.set(sheet,(barrelLoads.get(sheet)||0)+weight);
   press(sheet,b.x,top,0,-1,weight)
  }
  b.y=top;b.vy=0;b.vx=slideAfterImpact(b,dt);b.angle=angle(b)}
 else if(oneWay(o)||o.t==='stairs')continue;
 else if(y+b.h<=bottom+.1){press(o,b.x,bottom,0,1,peakLoad(barrelMass(b),b.vy));b.y=bottom-b.h;b.vy=-Math.abs(b.vy)*.4;b.ignoreJimmy=false}
 else{if(b.flying&&b.vx)press(o,b.x,b.y+b.h/2,Math.sign(b.vx),0,8*barrelMass(b)*(b.vx/550)**2);
  b.x=o.planes?x:x<o.x+o.w/2?o.x-b.w/2:o.x+o.w+b.w/2;b.vx*=-.35;b.ignoreJimmy=false}
 impact=true
 }
 if(b.flying&&b.rimTop==null&&projectileContact(b,barrelMass(b),b.x-b.w/2,b.y,b.w,b.h)){
  impact=true
 }
 if(impact&&b.flying){
 if(b.material!=='metal')smashBarrel(b);
 if(!b.vx&&!b.vy){b.flying=false;b.slidingImpact=false}
 }
 }
}
function barrelArt(b){
 if(b.t==='hatch'){hatchArt(b);return}
 let m=b.material==='metal',w=b.w,h=b.h;
 ctx.save();ctx.translate(b.x-cam,base-b.y-h/2);ctx.rotate(b.angle||0);ctx.translate(-w/2,-h/2);
 ctx.fillStyle=m?'#516d84':'#8c4c28';ctx.fillRect(0,0,w,h);
 ctx.fillStyle=m?'#91b0c2':'#cd8541';for(let i=0;i<6;i++)ctx.fillRect(i*w/6+1,0,w/6-2,h);
 for(let y of [0,.18,.75,.93]){ctx.fillStyle='#283948';ctx.fillRect(-1,h*y,w+2,h*.075);ctx.fillStyle='#a5b3b0';ctx.fillRect(-1,h*y,w+2,1.5)}
 ellipseAt(w/2,0,w/2,4,m?'#c3d6df':'#deb078');ctx.restore()
}
function extraArt(){
 for(let b of barrels)if(!b.dead&&b!==hero.carry)barrelArt(b);
 for(let p of shards){ctx.fillStyle=p.color;ctx.beginPath();ctx.moveTo(p.x-cam,base-p.y);ctx.lineTo(p.x-cam+6,base-p.y+2);ctx.lineTo(p.x-cam+2,base-p.y-8);ctx.fill()}
}

function wallSide(h){
 if(openingAt(items,h.x,h.y+50))return 0;
 for(let o of geometry(items))if(o.t==='wall'&&solid(o)&&h.y<o.y+o.h&&h.y+98>o.y){
 if(Math.abs(h.x-o.x+10)<6)return 1;
 if(Math.abs(h.x-o.x-o.w-10)<6)return -1
 }return 0
}
function hangHeight(o,x,under){
 let [a,b]=span(o),section=sliceAt(o,clamp(x,a,b));
 if(!section)return NaN;return (under?section.bottom-(o.grip==='bottom'?14:0):section.top)-108
}
function grip(h,shift,dir,dt){
 let o=h.ledge;if(!o)return false;if(o.t==='lift')return ropeGrip(h,shift,dir,dt);if(o.t==='cable')return wireGrip(h,shift,dir,dt);
 let [a,b]=span(o),left=h.x<(a+b)/2;
 if(!shift&&!h.pull){
  h.ledge=null;h.grace=.3;h.vy=-60;
  if(!h.under&&solid(o))h.x=left?a-10:b+10;
  h.under=false;return false
 }
 if(edges.has('KeyW')&&!h.pull){
  if(h.under&&Math.min(h.x-a,b-h.x)>19){tell('Для подъёма переместись к краю');return true}
  let x=clamp(h.x,a+10,b-10),top=sliceAt(o,x)?.top;if(top==null)return true;
  if(top-h.y>168||overhead(x,top,.1,75,o)){tell('Нет места для подъёма');return true}
  h.pull=.001;h.pullX=x;h.pullY=h.y;h.pullTop=top;
  if(h.under)h.x=left?a-10:b+10
 }
 if(h.pull){
  h.pull=Math.min(1,h.pull+dt*2.9);
  if(!h.under||h.pull>.65)h.x+=(h.pullX-h.x)*Math.min(1,dt*18);
  h.y=h.pullY+(h.pullTop-h.pullY)*h.pull*h.pull*(3-2*h.pull);
  if(h.pull===1)Object.assign(h,{x:h.pullX,ledge:null,under:false,pull:0,y:h.pullTop,ground:true,grace:.25})
 }else{
  let prev=h.x,x=clamp(prev+dir*110*dt,a-(h.under?0:10),b+(h.under?0:10)),y=hangHeight(o,x,h.under);
  if(Math.abs(y-h.y)<12&&!items.some(p=>p!==o&&solid(p)&&sceneOverlap(p,x-8,y,16,101))){h.x=x;h.y=y}
  h.step+=Math.abs(h.x-prev)*.13;h.move=Math.abs(h.x-prev);h.yaw+=((h.face>0?.25:Math.PI-.25)-h.yaw)*Math.min(1,dt*24)
 }
 return true
}
function catchEdge(h,shift){
 if(!shift||h.grace>0||h.dropUntil>clock)return;
 if(catchRope(h)||h.ground||wireCatch(h)||openingAt(items,h.x,h.y+100))return;
 for(let o of geometry(items)){
  if(!['wall','earth'].includes(o.t)||broken.has(o.sheet||o)||(!oneWay(o)&&o.grip==='none'))continue;
  let [a,b]=span(o);
  if(h.x<a-18||h.x>b+18)continue;
  let under=o.t==='wall'&&!oneWay(o)&&h.x>=a&&h.x<=b&&Math.abs(h.y-hangHeight(o,h.x,true))<=9;
  if(!under&&(h.vy>0||o.grip==='bottom'&&!oneWay(o)||o.t==='earth'&&Math.min(Math.abs(h.x-a),Math.abs(h.x-b))>19))continue;
  let y=hangHeight(o,h.x,under);
  if(!Number.isFinite(y)||Math.abs(h.y-y)>9||geometry(items).some(p=>p!==o&&solid(p)&&sceneOverlap(p,h.x-7,y,14,100)))continue;
  Object.assign(h,{vx:0,ledge:o,under,y,vy:0,attack:0,slide:0,run:false,crouch:false});return
 }
}
function sight(e,h,objects,ds){
 let a={x:e.x,y:e.y+62},b={x:h.x,y:h.y+62-(h.crouch?24:0)};
 let blockers=[...covers(objects,true),...geometry(objects).filter(o=>solid(o)&&!glass(o)),...doorBlocks(ds,objects)];
 return beamFraction(a,b,blockers,objects)>=1
}
function rememberExit(d){
 for(let [n,list] of rosters)for(let e of list){
 if(!e.hp||e.down||e.held)continue;
 let sees=n===active&&(hero.x-e.x)*e.face>0&&Math.abs(hero.x-e.x)<=detection(e,hero)&&Math.abs(hero.y-e.y)<225&&sight(e,hero,items,doors);
 if(sees){
 e.route.push({room:active,id:d.id,to:d.to,dest:d.dest,time:clock});e.search=6;e.returning=false;e.alert=false;e.wind=0
 }
 }
}
function passage(e,n,path,back){
 let from=cache.get(n).find(o=>o.t==='portal'&&o.id===path.id);
 if(!from)return false;
 if(Math.abs(from.x-e.x)>12||Math.abs(from.y-e.y)>20)return false;
 if(from.state==='closed'){from.state='open';from.dir=e.face;e.wait=.3;return true}
 let dest=cache.get(path.to)?.find(o=>o.t==='portal'&&o.id===path.dest);
 if(!dest)return false;
 if(dest.state==='closed')dest.state='open';
 if(back)e.breadcrumbs.pop();else{
 e.scan=0;e.route.shift();e.breadcrumbs.push({room:path.to,id:dest.id,to:n,dest:from.id})
 }
 let list=rosters.get(n);list.splice(list.indexOf(e),1);rosters.get(path.to).push(e);
 Object.assign(e,{x:dest.x,y:dest.y,ground:true,vy:0,wait:.22,wind:0,alert:false,last:{x:dest.x,y:dest.y},search:back?0:4.5,stuck:0});
 return true
}
function guide(e,goal,objects){
 let ramp=objects.find(o=>o.t==='stairs'&&e.x>=o.x&&e.x<=o.x+o.w&&Math.abs(e.y-o.y-o.h*(o.flip?1-(e.x-o.x)/o.w:(e.x-o.x)/o.w))<5);
 if(ramp&&Math.abs(goal.y-e.y)>14)return (goal.y>e.y?1:-1)*(ramp.flip?-1:1);
 if(Math.abs(goal.y-e.y)>60){
 let up=goal.y>e.y;
 let choices=objects.filter(o=>o.t==='stairs'&&Math.abs(o.y+(up?0:o.h)-e.y)<18);
 let entry=o=>o.x+((up===!!o.flip)?o.w:0);
 let a=choices.sort((a,b)=>Math.abs(entry(a)-e.x)-Math.abs(entry(b)-e.x))[0];
 if(a){let delta=entry(a)-e.x;return Math.abs(delta)<4?(up?1:-1)*(a.flip?-1:1):Math.sign(delta)}
 }
 return Math.abs(goal.x-e.x)>3?Math.sign(goal.x-e.x):0
}
function pursue(e,n,objects,ds,dt){
 let path=e.returning?e.breadcrumbs.at(-1):e.route[0];
 let goal=path?ds.find(d=>d.t==='portal'&&d.id===path.id):e.alert?hero:e.search>0?e.last:e.returning?{x:e.home,y:e.homeY}:null;
 if(e.returning&&!path&&e.points.length&&!e.ride){
 let nearest=[{dx:0,dy:0},...e.points].map((p,i)=>({i:i-1,d:Math.abs(e.home+p.dx-e.x),h:Math.abs(e.homeY+p.dy-e.y)})).filter(a=>a.h<16).sort((a,b)=>a.d-b.d)[0];
 if(nearest){e.wrap=false;e.pointIndex=e.loop?Math.max(0,nearest.i):nearest.i;e.direction=e.loop||nearest.i<0?1:-1;e.returning=false;goal=null}
 }
 let custom=!goal&&e.points.length>0;
 if(custom){
 if(e.pauseLeft>0){waitAtPoint(e,dt);return}
 goal=nextPatrol(e);
 if(!e.ride&&Math.abs(goal.x-e.x)<8&&Math.abs(goal.y-e.y)<11){e.x=goal.x;e.y=goal.y;arrive(e,goal);return}
 if(n===active&&(goal.ref||goal.via==='ladder')&&specialLeg(e,goal,dt))return;
 }
 if(n===active&&(!custom||goal.via==='walk')&&guardRide(e,goal,dt))return;
 if(path&&passage(e,n,path,e.returning))return;
 if(e.returning&&!path&&Math.abs(e.x-e.home)<8&&Math.abs(e.y-e.homeY)<20){e.returning=false;e.direction=1;e.pointIndex=0;goal=null;e.x=e.home;e.face=e.homeFace;beginPause(e,e.pauses.find(p=>p.dx===0))}
 if(e.search>0&&!e.alert&&!path&&goal&&(e.scan||Math.abs(e.x-goal.x)<12)){
 if(!e.scan)e.look=e.face;e.scan=(e.scan||0)+dt;
 goal={x:e.last.x+e.look*(Math.floor(e.scan/1.45)%2?-85:85),y:e.last.y}
 }
 let dir=goal?guide(e,goal,objects):e.face;
 if(!goal&&e.pauseLeft>0){waitAtPoint(e,dt);return}
 if(!goal&&!e.left&&!e.right){e.face=e.homeFace;e.moving=false;return}
 if(!goal){if(e.x>=e.home+e.right)dir=-1;else if(e.x<=e.home-e.left)dir=1}
 if(!dir)return;
 e.face=dir;
 let door=ds.find(d=>d.t==='door'&&d.state==='closed'&&!openingAt(objects,d.x,e.y+45)&&(d.x-e.x)*dir>0&&Math.abs(d.x-e.x)<d.w/2+29&&Math.abs(d.y-e.y)<60);
 if(door){door.dir=dir;door.state='open';door.closeAt=clock+3;e.wait=.28;return}
 let before=e.x;
 if(supported(e,e.x+dir*7,objects))horizontal(e,e.x+dir*(e.alert||e.route.length?225:goal?118:63)*dt,objects,ds);
 if(!goal){e.x=clamp(e.x,e.home-e.left,e.home+e.right);pauseOnRoute(e,before)}
 if(before===e.x){if(!goal)e.face*=-1;e.stuck+=dt;if(e.stuck>2&&e.route.length){e.route=[];e.search=0;e.returning=true}}else e.stuck=0;
 e.step+=Math.abs(e.x-before)/12;e.moving=e.x!==before
}

function update(dt){
 let h=hero,x=h.x,y=h.y,room=active;
 physics(dt);
 if(h!==hero)return;
 if(h.hp<=0){let speed=h.impact,shock=h.shockFatal;init();tell(h.wallFatal?'Удар о стену · Повтор':h.projectileFatal?'Попадание предметом · Повтор':shock?'Удар током · Повтор':'Падение · '+Math.round(speed||0)+' ед/с · Повтор');return}
 if(dt>0&&room===active){h.displayX=(h.x-x)/dt;h.displayY=(h.y-y)/dt}
 else h.displayX=h.displayY=0
}
// Test only the space needed above Jimmy's crouched collision box.
function overhead(x,y,low=75,high=105,ignore=null){
 let inside=openingAt(items,x,y+40);
 if(inside)return openings(items).lining.concat(covers(),shaftAt(items,x,y+40)?cabinSurfaces(items):[]).some(o=>o!==ignore&&touches(x-10,y+low,20,high-low,o));
 let intersects=o=>o!==ignore&&o.sheet!==ignore&&touches(x-10,y+low,20,high-low,o)&&(o.t==='cover'||o.t==='lining'||!openingAt(items,x,clamp(y+low,o.y,o.y+o.h)));
 return surfaces(items).some(o=>solid(o)&&intersects(o))||
  cabinSurfaces(items).some(intersects)||
  doorBlocks().some(intersects)
}
function keepLow(h){
 
 if(h.roll){h.crouch=true;return}
 if(!h.ledge&&!h.ladder&&!h.slide&&(h.ground||h.crouch)){
  h.crouch=!!(h.ground&&keys.has('KeyS'))||overhead(h.x,h.y);
  if(h.crouch)h.run=false
 }
}
const rollDuration=.4;
function beginRoll(h){
 let hanging=!!(h.ladder||h.ledge);
 if(!h.ground&&!hanging&&!h.slide&&!h.roll)h.vx*=2;
 let drop=h.ground&&!h.slide&&(hatchDrop(h)||[...items,...lifts.filter(l=>l.mode!=='rope')].some(o=>oneWay(o)&&o.rotation?incline(o,h.x,h.y)!==null:(oneWay(o)||['lift','stairs'].includes(o.t))&&h.x>=o.x&&h.x<=o.x+o.w&&Math.abs(o.y+o.h*(o.t==='stairs'?(o.flip?1-(h.x-o.x)/o.w:(h.x-o.x)/o.w):1)-h.y)<1)||items.some(o=>o.t==='ladder'&&Math.abs(h.x-o.x-o.w/2)<=o.w/2+8&&Math.abs(h.y-o.y-o.h)<2));
 let dir=+keys.has('KeyD')-keys.has('KeyA')||+keys.has('ArrowRight')-keys.has('ArrowLeft')||Math.sign(h.vx)||h.face;
 if(h.ledge&&!h.under&&solid(h.ledge)){
  let [a,b]=span(h.ledge);h.x=h.x<(a+b)/2?a-10:b+10
 }
 if(hanging||drop){
  h.ground=false;h.vy=-135;h.dropUntil=clock+.28;h.dropLadder=true
 }
 if(!h.ground&&h.vy<0)h.airControl=2;
 h.rollDrive=h.ground&&!h.slide;
 h.rollDir=h.slide?Math.sign(h.vx)||dir:dir;
 if(h.rollDrive)h.vx=h.rollDir*Math.max(Math.abs(h.vx),280);
 Object.assign(h,{roll:rollDuration,attack:0,turn:0,run:false,crouch:true,ladder:null,ledge:null,pull:0,under:false,off:.48,grace:.48,kickTime:0});
 picker=null;edges.delete('Space');edges.delete('attack');edges.delete('KeyE')
}
function physics(dt){
 landingsThisStep.clear();barrelLoads.clear();
 clock+=dt;noticeTime-=dt;flash-=dt;let h=hero;
 if(edges.has('KeyR')){init();return}
 h.roll=Math.max(0,(h.roll||0)-dt);
 h.airControl=Math.max(0,(h.airControl||0)-dt);
 aim(h);wakeTick(h,dt);
 if(h.recoil){
  updateWireMotion(dt);tickLifts(dt);recoilTick(h,dt)
 }else{
 let driveInput=!h.roll&&useDrive(h);
 if(!driveInput&&!h.roll&&edges.has('KeyE')&&(toggleRoof(h)||toggleSource(h)))edges.delete('KeyE');
 strikeSources(h);updateWireMotion(dt);tickLifts(dt);
 if(keys.has('KeyS')&&edges.has('Space'))beginRoll(h);
 if(!driveInput&&!h.roll&&!h.body&&!h.carry)gateAttack(h);
 let panelInput=driveInput||!h.roll&&!h.ledge&&!h.ladder&&usePanel(h);
 if(driveInput){
  h.vx=0;h.move=0;
  if(h.ledge?.t==='lift')ropeGrip(h,true,0,dt);
  else if(!h.ledge&&!h.ladder){let old=h.y;gravityStep(h,dt);vertical(h,old)}
 }
 if(!panelInput&&!h.roll&&!h.ledge&&!h.ladder&&edges.has('KeyE'))interact();
 let dir=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
 let shift=keys.has('ShiftLeft')||keys.has('ShiftRight');
 h.grace=Math.max(0,(h.grace||0)-dt);h.kickTime=Math.max(0,(h.kickTime||0)-dt);
 if(!panelInput){if(!h.roll)hands(h);
 if(h.roll||(!climb(h,dir,dt)&&!grip(h,shift,dir,dt))){
 let wasGround=h.ground,wasSlide=h.slide;
 h.turn=Math.max(0,(h.turn||0)-dt);h.rise=Math.max(0,(h.rise||0)-dt);
 if(h.slide&&!h.roll&&!keys.has('KeyS')){h.slide=0;h.vx*=.32;h.rise=.13}
 if(pointerAim===null&&dir&&h.slide<=0&&h.attack<=0&&!h.kickTime){
 if(h.ground&&dir!==h.face&&Math.abs(h.vx)>60){h.turn=.15;h.oldDir=h.face}
 h.face=dir
 }
 let side=wallSide(h);
 let confined=(h.ground||h.crouch||h.slide>0)&&overhead(h.x,h.y);
 if(!h.roll&&side&&shift&&edges.has('Space')&&!h.kickTime&&!confined){
 Object.assign(h,{kickTime:.25,grace:.32,vy:610,ground:false,wallDir:-side,slide:0});edges.delete('Space')
 }
 h.run=!h.roll&&!confined&&shift&&!!dir&&h.ground&&!keys.has('KeyS')&&h.slide<=0;
 if(!h.roll&&edges.has('KeyS')&&shift&&h.ground&&Math.abs(h.vx)>8&&!h.slide){h.slide=1.2}
 h.crouch=!!h.roll||!!(confined||keys.has('KeyS')&&h.ground)&&h.slide<=0;
 if(!h.roll&&edges.has('Space')&&h.ground&&h.slide<=0&&!confined){h.vy=550*Math.sqrt(1.5);h.ground=false;h.crouch=false}
 if(!h.roll&&edges.has('attack')&&h.attack<=0&&h.slide<=0){
  let victim=stealthTarget();h.quiet=!!victim;
  if(victim){victim.hp=0;victim.knocked=true;h.kind='punch';h.age=0;h.attack=.32;h.victims=new Set();h.struck=true;tell('Бесшумный нокаут')}
  else{
   h.kind=!h.ground||h.run?'tail':h.crouch?'sweep':shift?'kick':'punch';
   h.upperStrike=shift&&(h.kind==='kick'||h.kind==='tail');h.doorHit=false;
   h.attack=({tail:.52,sweep:.43,kick:.52,punch:.32})[h.kind];h.age=0;h.victims=new Set();h.struck=false;
  }
 }
 moveJimmy(h,dir,dt,wasGround&&!h.ground||!wasSlide&&h.slide>0||h.roll===rollDuration&&!h.ground&&h.vx!==0);
 let goal=h.face>0?.25:Math.PI-.25;
 h.yaw+=clamp(goal-h.yaw,-dt*28,dt*28);
 h.slide=h.slide>0&&h.ground&&Math.abs(h.vx)>=8?1:0;h.age+=dt;h.attack=Math.max(0,h.attack-dt);
 let old=h.y;gravityStep(h,dt);
 vertical(h,old);if(h.ground)h.airControl=0;if(!h.roll)catchEdge(h,shift)
 }else{h.vx=0;h.move=0;h.attack=Math.max(0,h.attack-dt);h.age+=dt}
 }
 }
 keepLow(h);
 if(h.hp<=0)return;
 if(h.y<Math.min(...items.map(o=>o.t==='tunnel'?Math.min(...tunnelShape(o).pts.map(p=>p.y))-Math.max(...o.widths):o.y))-220){init();flash=.3;tell('Падение — возврат на старт');return}
 if(h.attack>0&&h.age>(h.kind==='punch'?.08:.16)&&!h.struck){
  let reach=h.kind==='tail'?85:h.kind==='kick'?65:50;
  for(let a of targets)if(hitsPerson(h,a,reach)){a.hit=.55;spark(a.x,a.y+45);h.struck=true}
 }
 for(let d of doors)if(d.t==='door'&&['open','kicked'].includes(d.state)&&clock>=d.closeAt&&!guards.some(e=>e.hp>0&&Math.abs(e.x-d.x)<d.w/2+12&&Math.abs(e.y-d.y)<95)&&!(Math.abs(h.x-d.x)<d.w/2+11&&h.y<d.y+d.h&&h.y+105>d.y))d.state='closed';
 advanceDebris(dt);transferMomentum(dt);barrelTick(dt);for(let b of barrels)settleStack(b,dt);tickGuards(dt);surfaceTick(dt);tickLooseWires(dt);
 for(let d of doors)d.swing=clamp((d.swing||0)+(d.state==='closed'?-1:1)*dt*(d.state==='kicked'?6:2.35),0,1);
 for(let d of doors)if(d.state==='kicked'||d.state==='broken')d.anim=Math.max(0,d.anim-dt*1.6);
 for(let a of targets)a.hit=Math.max(0,a.hit-dt);
 for(let p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy-=520*dt;p.life-=dt}particles=particles.filter(p=>p.life>0);
 if(!viewing){cam+=(h.x-400-cam)*dt*6;pan+=(h.y-70-pan)*dt*5;}edges.clear();
}
function P(x,y,z=0){return [x-cam+z*.50,base-y+z*.32]}
function seeded(n){let a=Math.sin(n*127.1+311.7)*43758.5453;return a-Math.floor(a)}
function ellipseAt(x,y,rx,ry,col){ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function strokeWorld(pts,col,width=1){ctx.beginPath();pts.forEach((v,i)=>{let [x,y]=P(...v);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.strokeStyle=col;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
function backdrop(){
 let sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#83bdc9');sky.addColorStop(.52,'#d7e4c5');sky.addColorStop(1,'#f3d9aa');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 let sun=ctx.createRadialGradient(864,85,5,864,85,105);sun.addColorStop(0,'#fff3c9cc');sun.addColorStop(1,'#fff3c900');ctx.fillStyle=sun;ctx.fillRect(735,0,260,200);ellipseAt(864,85,30,30,'#fff0bd');
 for(let i=0;i<8;i++){let x=((i*203-cam*.12)%1500+1500)%1500-120,y=43+seeded(i+8)*95;ctx.globalAlpha=.55;ellipseAt(x,y,44,7,'#fff5dc');ellipseAt(x-12,y-5,20,8,'#fff5dc');ellipseAt(x+15,y-4,17,7,'#fff5dc')}ctx.globalAlpha=1;
 for(let l=0;l<3;l++){let shift=cam*(.10+l*.06);ctx.beginPath();ctx.moveTo(0,360);for(let x=0;x<=W+10;x+=10){let y=210+l*34+Math.sin((x+shift)*.009+l*2)*22+Math.sin((x+shift)*.019+l)*12;ctx.lineTo(x,y)}ctx.lineTo(W,390);ctx.lineTo(0,390);ctx.closePath();ctx.fillStyle=['#a4bca3','#83a68c','#648f79'][l];ctx.fill()}
}
function monkey(){
 const h=hero,k=h.attack?h.kind:'',u=k?h.age/(k==='punch'?.32:k==='sweep'?.43:.52):0;
 let spin=k&&k!=='punch',a=h.yaw+(spin?2*Math.PI*u*u*(3-2*u):0),c=Math.cos(a),s=Math.sin(a);
 let reach=Math.sin(Math.PI*u)**2,walk=h.ground&&h.move&&!spin&&h.slide<=0,step=walk?Math.sin(h.step)*(h.crouch?.5:1)*(h.vx*h.face<0?-1:1):0;
 let pivot=Math.sin(Math.PI*(h.turn||0)/.15),low=h.slide>0?32:h.crouch?26:32*(h.rise||0)/.13,bob=low+Math.abs(step)*3+pivot*7;
 let zlist=[],rolling=h.roll>0,phase=rolling?1-h.roll/rollDuration:0;
 if(rolling){bob=17;step=0;pivot=0}
 ctx.save();ctx.translate(h.x-cam,base-h.y);
 if(h.safe>0&&Math.sin(clock*32)>0)ctx.globalAlpha=.55;
 if(h.ground)ellipseAt(0,0,23,5,'#35262144');
 if(rolling){
  ctx.translate(0,-35);ctx.rotate(h.rollDir*2*Math.PI*phase);
  ctx.translate(0,34)
 }
 function q(x,y,z=0){return [c*x-s*z+(h.oldDir||0)*pivot*y*.105,-y+.09*(s*x+c*z),s*x+c*z]}
 function ball(p,w,b,color,edge='#562c21'){
 zlist.push([p[2],()=>{ctx.save();ctx.translate(p[0],p[1]);ctx.rotate(p[3]||0);ellipseAt(0,0,w,b,color);if(edge){ctx.strokeStyle=edge;ctx.lineWidth=1.3;ctx.stroke()}ctx.restore()}])
 }
 function stick(p,t,w,col,trim=true){
 zlist.push([(p[2]+t[2])/2,()=>{ctx.lineCap='round';ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(t[0],t[1]);if(trim){ctx.lineWidth=w+2;ctx.strokeStyle='#632f20';ctx.stroke()}ctx.lineWidth=w;ctx.strokeStyle=col;ctx.stroke()}])
 }
 let tilt=h.pitch||0,up=Math.sin(tilt),out=Math.cos(tilt);
 let root=q(-6,35-bob),prev=root;
 for(let i=1;i<=16;i++){
 let v=i/16,ext=k==='tail'?reach:0;
 let p=q(-6-(45*Math.sin(v*2.35)*(1-ext)+86*v*ext*out),35-bob+(1-ext)*(13*v-13*Math.sin(v*5)+4*Math.sin(clock*4)*v)+ext*(12*out+86*up)*v,7*Math.sin(v*4)+pivot*v*26);
 if(rolling)p=q(-6-21*Math.sin(v*4.4),18+15*(1-Math.cos(v*4.4)),6*Math.sin(v*3));
 stick(prev,p,8-2*v,'#bb6533');prev=p
 }
 for(let j of [-1,1]){
 let hit=j===1&&(k==='kick'||k==='sweep')?reach:0;
 let foot=q((j*(9+step*17+pivot*9))*(1-hit)-hit*64*out,6+hit*((k==='kick'?48:5)+64*up)+(h.ground?Math.max(0,j*Math.cos(h.step))*Math.abs(step)*13:12+j*7),j*7);
 let knee=q(8+j*step*10-38*hit*out,20-low*.32+hit*((k==='kick'?24:0)+32*up),j*9);
 if(rolling){foot=q(6,10+j*3,j*9);knee=q(21,27+j*2,j*10)}
 if(h.kickTime){foot=q(-20,21+j*13,j*7);knee=q(-4,33,j*7)}
 if(h.ladder&&!spin){foot=q(6,18-j*12*Math.sin(h.step),j*13);knee=q(-10,36,j*15)}
 stick(q(0,34-bob,j*6),knee,12,'#8e4727');stick(knee,foot,10,'#b46431');ball(foot,9,5,'#e89e5f');
 let punch=k==='punch'&&j===1?reach:0,elbow=q(-3-j*step*11+(3+26*out)*punch,44-bob+(13+25*up)*punch,j*16);
 let fist=q(13-j*step*15+(50*out-13)*punch,49-bob+(8+50*up)*punch,j*(14+spin*9));
 if(h.body){elbow=q(14,47-bob,j*16);fist=q(24,62-bob,j*12)}
 if(h.carry){elbow=q(14,39-bob,j*14);fist=q(27,52-bob,j*15)}
 if(rolling){elbow=q(19,36,j*15);fist=q(14,19,j*13)}
 if(h.ladder&&!spin){elbow=q(6,72,j*18);fist=q(7,85+j*16*Math.sin(h.step),j*15)}
 if(h.ledge){let lift=1-(h.pull||0),swing=h.move?Math.sin(h.step)*j*4:0;elbow=q(6,61+21*lift,j*19);fist=h.ledge.t==='lift'?q(0,h.ropeHand-h.y+swing,j*5):q(5,48+61*lift+swing,j*14)}
 stick(q(0,60-bob,j*11),elbow,10,'#a85b2a');stick(elbow,fist,9,'#bc7139');ball(fist,7,7,'#efaf70')
 }
 ball(q(0,49-bob),13+Math.abs(s)*3,21,'#ffc635');stick(q(0,34-bob,-10),q(0,34-bob,10),4,'#a55521');
 for(let j of [-1,1])stick(q(9,65-bob,j*7),q(13,49-bob,j*2),3,'#fff093');
 let Y=rolling?48:82-bob;
 function headPoint(x,y,z=0){
  let angle=(rolling?.75:-tilt)*c,co=Math.cos(angle),si=Math.sin(angle);
  let p=q(x,y,z),center=q(0,Y),dx=p[0]-center[0],dy=p[1]-center[1];
  return [center[0]+dx*co-dy*si,center[1]+dx*si+dy*co,p[2],angle]
 }

 for(let j of [-1,1]){ball(headPoint(-6,Y,j*17),9,10,'#a4572c');ball(headPoint(-5,Y,j*18),5,6,'#efab72',null)}
 ball(headPoint(0,Y),19,21,'#a85b2b');
 for(let j of [-1,1]){
 let eye=headPoint(14,Y+1,j*7);
 if(eye[2]>0){ball(eye,6,9,'#ffce94',null);ball(headPoint(17,Y+2,j*7),2.6,4.4,'#281c20',null);ball(headPoint(18,Y+4,j*7),1,1,'white',null)}
 }
 if(s>-.1){ball(headPoint(15,Y-7),10+3*Math.abs(s),9,'#f2ae70');ball(headPoint(23,Y-5),3,2,'#633124',null);stick(headPoint(20,Y-11,-4),headPoint(21,Y-11,4),1.6,'#7f4024',false)}
 for(let i=0;i<24;i++){let b=i*Math.PI/12;stick(headPoint(19*Math.cos(b),Y+10,19*Math.sin(b)),headPoint(19*Math.cos(b+.27),Y+10,19*Math.sin(b+.27)),6,'#ed3734',false)}
 for(let j of [0,1])stick(headPoint(-17,Y+10),headPoint(-35+j*6,Y+4-j*10+3*Math.sin(clock*9),4*j),5,'#db2b33');
 zlist.sort((a,b)=>a[0]-b[0]).forEach(v=>v[1]());ctx.restore()
}
let guards=[],rosters=new Map();
function visionValue(o){return Number.isFinite(o.vision)?clamp(Math.round(o.vision),0,100000):295}
function detection(e,h){return e.vision*((h.visibility??100)/100)*(e.alert?460:h.crouch?160:295)/295}
function patrol(o){const facing=o.facing===1?1:-1;return {spriteW:o.w||40,spriteH:o.h||100,loop:!!o.loop,points:o.custom?o.waypoints||[]:[],direction:1,pointIndex:0,left:o.custom?0:leftOf(o),right:o.custom?0:rightOf(o),pauses:o.custom?[]:pauseList(o),pauseLeft:0,vision:visionValue(o),rotation:o.rotation,route:[],breadcrumbs:[],wait:0,search:0,homeY:o.y,stuck:0,x:o.x+(o.w||40)/2,home:o.x+(o.w||40)/2,y:o.y,range:o.range??140,homeFace:facing,face:facing,hp:3,ground:false,vy:0,down:0,delay:0,wind:0,hurt:0,step:0}}
function supported(e,x,objects){if(openingAt(objects,x,e.y+40))return openings(objects).lining.concat(cabinSurfaces(objects),objects===items?lifts.filter(l=>l.shaft):[]).some(o=>Math.abs(sliceAt(o,x)?.top-e.y)<14);if(objects===items&&lifts.some(l=>x>=l.x&&x<=l.x+l.w&&Math.abs(e.y-l.y-l.h)<14))return true;
 return surfaces(objects).some(o=>{if((o.rotation||o.planes)&&(solid(o)||oneWay(o)||o.t==='stairs'))return Math.abs(sliceAt(o,x)?.top-e.y)<14;if(x<o.x||x>o.x+o.w)return false;
 let y=o.y+o.h;
 if(o.t==='stairs'){let f=(x-o.x)/o.w;y=o.y+o.h*(o.flip?1-f:f)}
 else if(!solid(o)&&!oneWay(o))return false;
 return Math.abs(y-e.y)<14})
}
function hurt(e,dir,fall,damage=1){
 e.hp=Math.max(0,e.hp-damage);e.hurt=.27;e.wind=0;e.delay=.65;e.down=fall?1.7:0;e.push=dir*(fall?320:130);
 spark(e.x,e.y+42,fall?'#a6e2ff':'#ffaf62',12)
}
function tickGuards(dt){
 let h=hero;h.visibility=visibilityAt(h);h.safe=Math.max(0,h.safe-dt);
 let batch=[...rosters].flatMap(([n,list])=>list.map(e=>[n,e]));
 for(let [n,e] of batch){
 e.walkVx=0;if(e.held)continue;
 if(e.climbing!=null&&!e.down&&e.hp>0){
 e.y+=clamp(e.climbing-e.y,-110*dt,110*dt);e.step+=dt*10;e.moving=true;
 if(Math.abs(e.climbing-e.y)<.01){e.climbing=null;e.ground=true;e.vy=0}
 continue
 }
 e.climbing=null;if(e.flight){if(n===active)thrownTick(e,dt);continue}
 let objects=rooms[n].items,ds=cache.get(n),here=n===active;
 if(e.recoil){
  e.hurt=Math.max(0,e.hurt-dt);e.down=Math.max(0,e.down-dt);
  recoilTick(e,dt,objects,ds);
  if(e.y<Math.min(...objects.map(o=>o.y))-180){e.hp=0;e.recoil=false}
  continue
 }
 if(e.hp<=0){if(here){let old=e.y;gravityStep(e,dt);vertical(e,old,objects)}continue}
 if(!here&&!e.returning&&!e.route.length&&!e.search&&!e.alert)continue;
 e.wait-=dt;
 e.hurt=Math.max(0,e.hurt-dt);e.down=Math.max(0,e.down-dt);e.delay-=dt;
 let dx=h.x-e.x,dist=Math.abs(dx),dy=h.y-e.y;
 let clear=here&&sight(e,h,objects,ds);
 e.alert=dx*e.face>0&&clear&&dist<=detection(e,h)&&Math.abs(dy)<230&&!e.down;
 if(e.alert){e.resumeFace=0;e.pauseLeft=0;e.route=[];e.search=4.5;e.returning=false;let car=here&&lifts.find(l=>l.mode==='rope'&&driveReady(l)&&onboard(l,h)&&l.target!==null);e.last=car?{x:car.path[car.target].x,y:car.path[car.target].y}:{x:h.x,y:h.y};e.scan=0}
 else if(e.search>0&&!e.route.length&&!e.ride){e.search=Math.max(0,e.search-dt);if(!e.search)e.returning=true}
 let spin=h.kind!=='punch'; 
 if(clear&&!e.down&&!e.knocked&&!h.quiet&&!geometry(objects).some(o=>glass(o)&&solid(o)&&sceneOverlap(o,Math.min(h.x,e.x),h.y+5,dist,60,objects))&&h.attack>0&&h.age>(spin?.16:.065)&&h.age<(spin?.36:.24)&&!h.victims.has(e)&&hitsPerson(h,e,h.kind==='tail'?86:spin?64:50)){
 h.victims.add(e);hurt(e,direction(h).x,h.kind==='sweep')
 }
 let old=e.y;gravityStep(e,dt);vertical(e,old,objects);if(e.ground&&!e.spawned){e.homeY=e.y;e.spawned=true}
 if(e.y<Math.min(...objects.map(o=>o.y))-180)e.hp=0;
 if(e.hurt>0){horizontal(e,e.x+e.push*dt,objects,ds);e.push*=Math.exp(-6*dt)}
 e.moving=false;
 if(e.down||e.hurt||!e.ground||e.wait>0)continue;
 if(e.wind>0){
 e.wind-=dt;
 if(e.wind<=0&&clear&&dx*e.face>0&&!geometry(objects).some(o=>glass(o)&&solid(o)&&sceneOverlap(o,Math.min(h.x,e.x),h.y+5,dist,60,objects))&&dist<68&&Math.abs(dy)<58&&!h.safe&&h.slide<=0){
 h.safe=.95;h.hp--;spark(h.x,h.y+50,'#ff685a');if(h.hp<=0){init();tell('Поражение · Повтор');return}
 }continue}
 if(here&&!e.ride&&e.alert&&e.last.y!==h.y&&guardRide(e,e.last,dt))continue;
 if(e.alert&&dist<48&&Math.abs(dy)<55){e.face=Math.sign(dx)||e.face;if(e.delay<=0){e.wind=.36;e.delay=1.25}continue}
 let startX=e.x;pursue(e,n,objects,ds,dt);e.walkVx=dt?(e.x-startX)/dt:0
 }
}
function guard(e){
 ctx.save();ctx.translate(e.x-cam,base-e.y);ctx.scale((e.spriteW||40)/40,(e.spriteH||100)/100);
 ctx.translate(cam-e.x,e.y-base);drawGuard(e);ctx.restore()
}
function drawGuard(e){if(e.held)return;if(e.flight){bodyArt(e.x,e.y,e.face,false);return}if(e.hp<=0){bodyArt(e.x,e.y,e.face,true);return}

 ctx.save();ctx.translate(e.x-cam,base-e.y);ctx.scale(e.face,1);
 ellipseAt(0,0,24,5,'#301d3044');
 if(e.down){let t=clamp(Math.min(1.7-e.down,e.down)*7,0,1);ctx.translate(38*t,-13*t);ctx.rotate(-Math.PI/2*t)}
 let gait=e.moving?Math.sin(e.step)*16:0,arm=e.wind?Math.pow(1-e.wind/.36,3)*33:0;
 function stroke(p,c,w){ctx.beginPath();for(let [x,y] of p)ctx.lineTo(x,y);ctx.lineJoin=ctx.lineCap='round';ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()}
 if(e.climbing!=null){for(let j of [-1,1]){stroke([[0,-37],[j*11,-29],[j*9,-19+j*gait*.6]],'#33435c',12);stroke([[0,-55],[j*16,-68],[j*15,-86-j*gait]],'#44597a',10)}}else for(let j of [-1,1]){stroke([[0,-37],[j*7+j*gait*.5,-22],[j*(10+gait),-6]],j<0?'#202337':'#37445c',13);stroke([[j*(10+gait),-5],[j*(10+gait)+7,-5]],'#1b2031',10)}
 stroke([[0,-59],[0,-36]],e.hurt?'#ffd3ab':'#303954',31);
 stroke([[-12,-38],[12,-38]],'#131e31',6);
 if(e.climbing==null)stroke([[0,-60],[22,-48],[25,-59]],'#20263b',11);
 ellipseAt(1,-77,18,19,'#22283c');ellipseAt(1,-83,18,13,'#445672');
 stroke([[-4,-78],[19,-78]],'#131c2c',11);stroke([[6,-78],[17,-79]],'#ffac51',4);
 stroke([[-12,-63],[11,-59],[16,-64]],'#be443e',7);
 if(e.climbing==null)stroke([[-7,-55],[-10+arm,-38-arm*.44],[6+arm*1.35,-43-arm*.45]],'#48597a',12);
 if(e.climbing==null)ellipseAt(6+arm*1.35,-43-arm*.45,9,10,'#192438');
 if(!e.down){for(let i=0;i<e.hp;i++){ctx.fillStyle='#ff6550';ctx.fillRect(-15+11*i,-104,9,4)}
 if(e.alert||e.search>0){ctx.fillStyle=e.wind?'#ff433a':'#ffe181';ctx.font='bold 22px system-ui';ctx.fillText(e.alert?'!':'?',-3,-110)}}
 ctx.restore()
}
function leaf(o,d){
 let {w,h,t}=o,m=o.material==='metal',bg=t==='portal',u=d?.swing||0,a=u*u*(3-2*u)*(bg?Math.PI:Math.PI/2);
 ctx.fillStyle='#49372b';ctx.fillRect(0,0,5,h);ctx.fillRect(0,0,w,5);
 if(bg){ctx.fillStyle='#172633';ctx.fillRect(4,4,w-4,h-4)}
 if(d?.state!=='broken'){
 let span=bg?w:Math.max(w,h*.64),dx=bg?w*Math.cos(a):w*Math.cos(a)+span*Math.sin(a)*(d?.dir||1),dy=(bg?Math.sin(a):Math.cos(a))*12;
 ctx.save();ctx.translate(2,4);ctx.transform(dx/span,dy/span,0,1,0,0);
 function r(x,y,b,c,col){ctx.fillStyle=col;ctx.fillRect(x,y,b,c)}
 r(0,0,span,h-5,m?'#374555':'#633e26');r(3,3,span-6,h-11,m?'#94aabb':bg?'#328179':'#bf7b40');
 for(let y of [.08,.55])r(8,h*y,span-16,h*.34,m?'#50677b':bg?'#235e58':'#90512f');
 r(span-15,h*.47,10,5,'#ffda78');ctx.restore()
 }
 if(bg){ctx.fillStyle='#ffda78';ctx.font='bold 17px system-ui';ctx.textAlign='center';ctx.fillText('⇄ '+o.id,w/2,h*.32)}
}

let view;
function enterRoom(n){shownLoads.clear();picker=null;
 let previousGuards=guards,oldBarrels=barrels;activate(n);if(!liftMap.has(n))liftMap.set(n,items.filter(o=>o.t==='lift').map(runtimeLift));lifts=liftMap.get(n);debris=[];particles=[];shards=[];
 if(!barrelMap.has(n))barrelMap.set(n,items.filter(o=>o.t==='barrel'||o.t==='hatch').map(o=>({...o,mount:o.t==='hatch'?o:null,material:o.t==='hatch'?'metal':o.material,x:o.x+o.w/2,vx:0,vy:0,angle:angle(o)})));
 barrels=barrelMap.get(n);
 if(hero?.carry&&oldBarrels!==barrels&&oldBarrels.includes(hero.carry)){oldBarrels.splice(oldBarrels.indexOf(hero.carry),1);barrels.push(hero.carry)}
 if(!cache.has(n))cache.set(n,items.filter(o=>o.t==='door'||o.t==='portal').map(o=>({...o,x:o.x+o.w/2,state:'closed',anim:0,dir:1})));
 if(!rosters.has(n))rosters.set(n,items.filter(o=>o.t==='enemy').map(patrol));guards=rosters.get(n);
 if(hero?.body&&previousGuards!==guards&&previousGuards.includes(hero.body)){
 previousGuards.splice(previousGuards.indexOf(hero.body),1);guards.push(hero.body);Object.assign(hero.body,{route:[],breadcrumbs:[],ride:null,returning:false,search:0,relocated:true})
 }
 doors=cache.get(n);targets=items.filter(o=>o.t==='target').map(o=>({...o,x:o.x+o.w/2,hit:0}));
 document.querySelector('h2').textContent='Джимми · '+(index+1)+' · '+levels[index].name+' / '+rooms[n].name
}
function init(){
 tunnelCuts=new WeakMap();switches.clear();damaged.clear();wireWear.clear();wireMotion.clear();
 metalState.clear();forces.clear();
 landingsThisStep.clear();barrelLoads.clear();
 liftMap.clear();hero=null;broken.clear();barrelMap.clear();rosters.clear();cache.clear();enterRoom(testingRoom??start);insideExit=items.some(o=>o.t==='exit'&&touches(items.find(a=>a.t==='spawn').x+10,items.find(a=>a.t==='spawn').y+1,20,98,o));
 let s=items.find(o=>o.t==='spawn');hero={vx:0,hp:5,safe:0,step:0,yaw:.25,x:s.x+s.w/2,y:s.y,vy:0,face:1,ground:true,slide:0,attack:0,kind:'',age:0,run:false,crouch:false};
 keys.clear();edges.clear();keepLow(hero);hero.visibility=visibilityAt(hero);cam=hero.x-340;pan=hero.y;zoom=1;noticeTime=0;
}
function toggle(preview=false){
 shownLoads.clear();hoverPoint=null;viewing=!playing&&preview===true;paused=false;cameraKeys.clear();panDrag=null;
 document.body.classList.toggle('viewing',viewing);
 pointerAim=clickAim=null;picker=null;routing=null;if(!playing)sync();
 playing=!playing;if(!playing){metalState.clear();forces.clear()}document.body.classList.toggle('test',playing);fitWorkspace();
 if(playing){view={cam,pan,zoom,room:active,level:index};testingRoom=game?null:active;init();if(viewing){({cam,pan,zoom}=view);pauseView(true)}}else{waiting=false;$('menu').hidden=true;selectLevel(view.level);activate(view.room);panel();document.querySelector('h2').textContent='◇ Мастерская уровней';({cam,pan,zoom}=view);keys.clear();edges.clear()}
 $('play').textContent=playing?'■ В редактор · Esc':'▶ Тест';
 $('msg').textContent=playing?'Мышь — взгляд, удары и броски на 360° · A / D — движение · Shift — бег · S + A/D — красться · Пробел — прыжок · S + Пробел — перекат · ЛКМ — удар · E — дверь · R — повтор':'';
 $('help').textContent=playing?'E — переключить распредкоробку или источник питания, вызвать лифт или открыть панель. Shift + E — распахнуть двери лифта. W/S — этаж, E — подтвердить. W/S — лестница · F — поднять или положить люк, бочку или противника. ЛКМ — бросить. Ударом можно отбросить предмет или лежащего противника. S + ЛКМ со спины — нокаут. Shift + Пробел у стены — оттолкнуться. У края держи Shift, A/D — двигаться по выступу, W — подтянуться. На жёлтом рейлинге двигайся к краю перед подъёмом. S + Пробел — перекат. На лестнице, рейлинге или платформе — перекат со спрыгиванием. В воздухе перекат удваивает горизонтальную скорость. В падении на 2 секунды усиливается управление. Удар по тросу обрушит кабину. У двери-фона нажми E ещё раз для перехода. Shift + E — выбить дверь. Удар в верхней стойке срывает дверь с петель при попадании. Изменения во время игры не сохраняются.':'';
 if(viewing){
  $('msg').textContent='P — пауза · N — один кадр · Стрелки или ПКМ — камера · Колесо — масштаб · C — к Джимми · Esc — в редактор';
  $('help').textContent='На паузе нажми N или точку для шага на 1/60 с. Наведи курсор на поверхность, чтобы увидеть прочность и нагрузку. После запуска управляй Джимми клавишами A/D, S, Shift, пробелом и мышью. Камера остаётся свободной.'
 }
}
$('play').onclick=()=>game?showMenu(false):toggle();
addEventListener('keydown',e=>{if(['INPUT','SELECT'].includes(e.target.tagName))return;
 if(!playing&&tool==='cable'&&e.code==='Enter'){e.preventDefault();finishLine();return}
 if(!playing&&tool==='cable'&&e.code==='Backspace'){e.preventDefault();bends.pop();panel();return}
 if(!playing&&tool==='cable'&&e.code==='Escape'){choose('select');panel();return}
 if(!playing&&plotting&&['Enter','Escape'].includes(e.code)){plotting=false;panel();return}
 if(!playing&&addPause&&e.code==='Escape'){addPause=false;panel();return}
 if(!playing&&routing&&['Escape','Enter'].includes(e.code)){e.preventDefault();routing=null;panel();return}
 if(e.code==='Escape'&&picker&&!paused){picker=null;return}
 if(e.code==='Escape'){if(game)showMenu(false);else if(playing)toggle();else choose('select');return}
 if(waiting)return;
 if(viewing){
  if(e.code==='Period'||e.code==='KeyN'){e.preventDefault();if(!e.repeat)nextFrame();return}
  if(e.code.startsWith('Arrow')){e.preventDefault();cameraKeys.add(e.code);return}
  if(e.code==='KeyP'||e.code==='KeyC'){
   e.preventDefault();if(!e.repeat){if(e.code==='KeyP')pauseView(!paused);else centerView()}return
  }
  if(paused){if(bind.includes(e.code))e.preventDefault();return}
 }
 if(!playing){if(e.code==='Delete')remove();if(e.ctrlKey&&e.code==='KeyZ'){e.preventDefault();$('undo').click()}return}
 if(bind.includes(e.code)){e.preventDefault();if(!keys.has(e.code))edges.add(e.code);keys.add(e.code)}
});
addEventListener('keyup',e=>{cameraKeys.delete(e.code);keys.delete(e.code)});addEventListener('blur',()=>{panDrag=null;cameraKeys.clear();clickAim=null;keys.clear();edges.clear()});
function interact(){doorAction(keys.has('ShiftLeft')||keys.has('ShiftRight')?'kick':'open')}
function solid(o){return o.t==='lining'||o.t==='cover'||['earth','sealed'].includes(o.t)||o.t==='wall'&&!o.platform&&!broken.has(o.sheet||o)}
function horizontal(h,nx,objects=items,ds=doors,speed=0){
 let struckWall=false,goal=nx,knocked=h.flight||h.recoil;
 let passed=new Set();
 function collide(o,contact){
  if(knocked&&o.t==='wall'&&h.vx){
   let wall=o.sheet||o;
   if(passed.has(wall))return true;
   let before=h.vx;
   if(breachWall(h,o,contact)){
    passed.add(wall);
    // Only the part of this physics step after contact uses the reduced speed.
    nx=goal=contact+(nx-contact)*h.vx/before;
    return true
   }
   struckWall=true;return false
  }
  let vx=h.flight?h.vx:speed;
  if(!vx||Math.abs(vx)<60)return;
  if((h.recoil||h.flight)&&(o.t==='wall'||o.t==='earth'))struckWall=true;
  let force=h.flight?8*(vx/535)**2:actorMass(h)*(vx/260)**2;
  press(o,h.x,h.y+(h.flight?13:h.slide?20:h.crouch?32:52),Math.sign(vx),0,force)
 }
 if(objects===items)for(let l of lifts)if(l.mode==='rope')eachGate(l,(g,x,y,side,car)=>{
 if(!l.shaft&&openingAt(objects,x,h.y+35)||g.broken||g.open>=.94||h.y>=y+111||h.y+75<=y)return;
 let pad=8;
 if(h.x<x&&nx>h.x&&nx>x-pad)nx=Math.max(h.x,x-pad);
 if(h.x>x&&nx<h.x&&nx<x+pad)nx=Math.min(h.x,x+pad)
 });
 let bodyY=h.y+(h.flight?13:h.crouch||h.slide?36:50),mask=openings(objects);
 let inside=openingAt(objects,nx,bodyY);
 let obstacles=inside?mask.lining.concat(covers(objects),shaftAt(objects,nx,bodyY)?cabinSurfaces(objects):[]):[...surfaces(objects).filter(solid),...cabinSurfaces(objects),...doorBlocks(ds,objects)];
 if(knocked&&!inside){
  let side=nx>=h.x?0:1,dir=side?-1:1;
  let edge=o=>o.t==='door'?o.x-dir*o.w/2:span(o)[side];
  obstacles.sort((a,b)=>dir*(edge(a)-edge(b)))
 }
 for(let o of obstacles){
 if(mask&&o.t!=='lining'&&o.t!=='cover'&&o.t!=='cabin'){
  let [left,right]=span(o);
  if(nx<left-10||nx>right+10)continue;
  if(openingAt(objects,clamp(nx,left,right-1e-6),bodyY))continue
 }
 if(o.planes){
  if(nx<o.x-10||nx>o.x+o.w+10)continue;
  let section=slopeSection(o,clamp(nx,o.x,o.x+o.w));if(!section)continue;
  let {bottom,top}=section;
  if(top<=h.y+(h.ground?12:0)+1e-6)continue;
  if(h.ground&&bottom>=h.y+75-1e-6){
   if(h===hero&&bottom<h.y+105)h.crouch=true;
   continue
  }
  if(bottom>=h.y+(h.flight?26:h.crouch||h.slide?75:105)-1e-6)continue;
  let hit=h.x<=o.x-10?o.x-10:h.x>=o.x+o.w+10?o.x+o.w+10:h.x;
  if(!collide(o,hit))nx=hit;
  continue
 }
 if(o.t==='lining'){
  if(nx<o.x-10||nx>o.x+o.w+10)continue;
  if(h.ground&&o.y+o.h<=h.y+12)continue;
  if(h.ground&&o.y>=h.y+75&&o.y<h.y+105&&h===hero){h.crouch=true;continue}
  if(h.ground&&h!==hero&&o.y>=h.y+75)continue
 }
 if(o.rotation&&o.t!=='door'){
 let a=sliceAt(o,nx);if(a&&a.top>h.y+(h.ground?12:0)&&a.bottom<h.y+(h.flight?26:h.crouch||h.slide?72:102)){if(!collide(o,h.x))nx=h.x}continue}
 if(o.t==='cover'&&h.ground&&o.y+o.h-h.y<=20&&o.y+o.h>h.y&&nx>=o.x&&nx<=o.x+o.w&&!overhead(nx,o.y+o.h))h.y=o.y+o.h;
  if((o.t==='wall'&&h.ground&&o.y+o.h-h.y<14)||(o.t==='cover'&&h.ground&&o.y+o.h-h.y<=20&&!overhead(nx,o.y+o.h)))continue; if(h.y>=o.y+o.h||h.y+(h.flight?26:h.crouch||h.slide>0?75:105)<=o.y)continue;
 let x=o.t==='door'?o.x-o.w/2:o.x;
   if((h.x<=x-10&&nx>x-10)||(h.x>=x+o.w+10&&nx<x+o.w+10)){
    if(collide(o,h.x<=x-10?x-10:x+o.w+10))continue
   }
  if(h.x<=x-10&&nx>x-10)nx=x-10;
 if(h.x>=x+o.w+10&&nx<x+o.w+10)nx=x+o.w+10
 }h.x=nx;
 if(struckWall)hitWall(h,Math.abs(h.vx));
 return Math.abs(nx-goal)>.000001
}
function vertical(h,old,objects=items){
 let speed=-h.vy,air=!h.ground;
 let floor=-Infinity;
 let heightNow=h.flight?26:h.crouch||h.slide?75:105;
 let mask=openings(objects),bore=corridor(objects,h.x,old+heightNow*.5);
 for(let o of bore?mask.lining.concat(mask.decks,covers(objects)):surfaces(objects)){
 if(mask&&o.t!=='lining'&&!o.hatchDeck&&o.t!=='cover'){
  if(!solid(o)&&!oneWay(o)&&o.t!=='stairs')continue;
  let sec=sliceAt(o,h.x);
  if(!sec||openingAt(objects,h.x,h.vy>0?sec.bottom:sec.top))continue
 }
 if((o.rotation||o.planes)&&(solid(o)||oneWay(o)||o.t==='stairs')){
 if(h.dropUntil>clock&&!solid(o))continue;
 let a=sliceAt(o,h.x);if(!a)continue;
 let height=h.flight?26:h.crouch||h.slide?75:105;
  if(solid(o)&&h.vy>0&&old+height<=a.bottom+1e-6&&h.y+height>=a.bottom){press(o,h.x,a.bottom,0,1,peakLoad(actorMass(h),h.vy));h.y=a.bottom-height;h.vy=0}
 if(h.vy<=0&&old>=a.top-(h.ground?12:.01)&&(h.y<=a.top||h.ground&&old-a.top<=12))floor=Math.max(floor,a.top);
 continue}
 if(h.x<o.x||h.x>o.x+o.w)continue;
 if(h.dropUntil>clock&&(o.t==='stairs'||oneWay(o)))continue;
 let height=h.flight?26:h.crouch||h.slide?75:105;if(solid(o)&&h.vy>0&&old+height<=o.y&&h.y+height>=o.y){press(o,h.x,o.y,0,1,peakLoad(actorMass(h),h.vy));h.y=o.y-height;h.vy=0}
 if(h.vy>0)continue;
 let top=o.y+o.h;
 if(o.t==='stairs'){let f=(h.x-o.x)/o.w;top=o.y+o.h*(o.flip?1-f:f);
 if(h.ground&&!(h===hero&&h.dropLadder)&&Math.abs(old-top)<18){floor=Math.max(floor,top);continue}}
 else if(!solid(o)&&!oneWay(o))continue;
 if(old>=top-(h.ground?12:0)&&(h.y<=top||o.t==='lining'&&h.ground&&old-top<=12))floor=Math.max(floor,top)
 }
 // Only query the outside of an open end if the actor actually crosses it.
 if(bore){
  let below=h.vy<=0&&!Number.isFinite(floor)&&old>=bore[0]-.01&&h.y<=bore[0];
  let above=h.vy>0&&old+heightNow<=bore[1]+.01&&h.y+heightNow>=bore[1];
  if((below||above)&&surfaces(objects).some(o=>o.t!=='lining'&&solid(o)&&touches(h.x-.01,below?bore[0]-.02:bore[1],.02,.02,o))){
   if(below)floor=bore[0];else{h.y=bore[1]-heightNow;h.vy=0}
  }
 }
 for(let l of (objects===items?lifts:liftMap.get(rooms.findIndex(r=>r.items===objects))||[])){
 if(bore&&!l.shaft)continue;
 if(l.mode==='rope'){
 if(h.x<l.x||h.x>l.x+l.w)continue;
 let height=h.flight?26:h.crouch||h.slide?75:105,shift=l.y+l.h-(l.prevTop??l.y+l.h);
 for(let plate of slabs(l)){
  if(h.x<plate.x||h.x>plate.x+plate.w||plate.hatchDeck&&(h.dropUntil>clock||h.vy>0))continue;
 let sec=sliceAt(plate,h.x);if(!sec)continue;
 let {top,bottom}=sec;
 if(old>=Math.min(top,top-shift)-.01&&h.y<=top+.01){floor=Math.max(floor,top)}
 else if(!plate.hatchDeck&&old+height<=Math.max(bottom,bottom-shift)+.01&&h.y+height>=bottom){h.y=bottom-height;h.vy=Math.min(0,h.vy)}
 }
 continue
 }
 if(h.vy>0||h.dropUntil>clock)continue;
 let top=l.y+l.h;
 if((l.shaft||!openingAt(objects,h.x,top))&&h.x>=l.x&&h.x<=l.x+l.w&&old>=Math.min(l.prevTop??top,top)-.01&&h.y<=top+.01)floor=Math.max(floor,top)
 }
 h.ground=Number.isFinite(floor);if(h.ground){h.y=floor;if(air&&speed>0){
   if(objects===items)landingsThisStep.set(h,{x:h.x,y:floor,ground:true,load:peakLoad(actorMass(h),speed)});
   landing(h,speed)
  }h.vy=0}
}
function span(o){
 let mid=o.x+o.w/2,half=(Math.abs(Math.cos(angle(o)))*o.w+Math.abs(Math.sin(angle(o)))*o.h)/2;
 return [mid-half,mid+half]
}
function paint(o){
 if(o.t==='tunnel'){tunnelArt(o);return}
 if(metalState.has(o)){for(let p of metalState.get(o).parts)paint(p);return}
 if(playing&&broken.has(o))return;
 rotateDraw(o,()=>sprite(o));
 if(o.t!=='wall'||o.platform||o.grip!=='bottom')return;
 let [a,b]=span(o),n=Math.ceil((b-a)/12),rail=[];
 for(let i=0;i<=n;i++){
  let x=a+(b-a)*i/n,y=sliceAt(o,x).bottom;
  if(i%5===0||i===n)strokeWorld([[x,y],[x,y-14]],'#34404a',5);
  rail.push([x,y-14])
 }
 strokeWorld(rail,'#283847',8);strokeWorld(rail,'#ffb644',4);
 strokeWorld(rail.map(([x,y])=>[x,y+1]),'#fff1b1',1)
}
// Cache a seamless tile of interlocking fractured rock faces.
let stoneFill;
function stonePattern(){
 if(stoneFill)return stoneFill;
 let tile=document.createElement('canvas');tile.width=384;tile.height=192;
 let g=tile.getContext('2d');
 g.fillStyle='#343d47';g.fillRect(0,0,384,192);
 function vertex(i,j){
  let n=((i+8)%8)*71+((j+6)%6)*17;
  return [i*48+(j%2?19:0)+seeded(n)*17,j*32+seeded(n+65)*14]
 }
 function facet(color,...pts){
  g.fillStyle=color;g.beginPath();g.moveTo(...pts[0]);for(let p of pts.slice(1))g.lineTo(...p);g.closePath();g.fill()
 }
 let colors=['#697580','#7c8184','#566472','#737e88','#626e79','#777779'];
 for(let j=-1;j<6;j++)for(let i=-2;i<8;i++){
  let n=((i+8)%8)*47+((j+6)%6)*103;
  let corners=[vertex(i,j),vertex(i+1,j),vertex(i+1,j+1),vertex(i,j+1)];
  let center=[0,1].map(k=>corners.reduce((sum,p)=>sum+p[k]/4,0));
  let pts=[];
  corners.forEach((v,k)=>{
   for(let other of [corners[(k+3)%4],corners[(k+1)%4]]){
    let t=.08+seeded(n+k)*.15;
    pts.push(v.map((x,d)=>x+(other[d]-x)*t+(center[d]-x)*.055))
   }
  });
  facet(colors[Math.floor(seeded(n+33)*colors.length)],...pts);
  facet('#c8d6dc55',pts[0],pts[1],pts[2],pts[3],center);
  facet('#28323e66',pts[3],pts[4],pts[5],center);
  facet('#23304155',pts[5],pts[6],pts[7],center);
  facet('#ecf3eb55',pts[1],pts[2],[center[0],pts[1][1]+3]);
  for(let k=0;k<8;k++){
   let x=center[0]+(seeded(n+k+86)-.5)*29,y=center[1]+(seeded(n+k+45)-.5)*15;
   g.fillStyle=k%3?'#1e2d373a':'#eaf6ff50';g.fillRect(x,y,1+seeded(n+k)*3,1.4)
  }
 }
 return stoneFill=ctx.createPattern(tile,'repeat')
}
function sprite(o){if(o.t==='cable')return;if(['lamp','generator','consumer','junction'].includes(o.t)){powerArt(o);return}if(o.t==='lift'){if(!playing&&o===ghost)liftDeck(o);return}
 if(o.t==='exit'){
 if(playing)return;
 let x=o.x-cam,y=base-o.y-o.h;
 ctx.save();ctx.fillStyle='#ffb42855';ctx.fillRect(x,y,o.w,o.h);ctx.strokeStyle='#ffef9f';ctx.lineWidth=2;ctx.setLineDash([6,4]);ctx.strokeRect(x,y,o.w,o.h);
 ctx.fillStyle='#372638';ctx.fillRect(x-4,y-23,60,22);ctx.fillStyle='#ffdf74';ctx.font='bold 14px system-ui';ctx.fillText('➜ '+(o.go==='end'?'Финал':o.go&&o.go!=='next'?levels.findIndex(l=>l.id===o.go)+1:index===levels.length-1?'Финал':index+2),x,y-7);ctx.restore();return
 }
 if(o.t==='enemy'){if(!playing)guard(patrol(o));return}
 let {x,y,w,h,t}=o;ctx.save();ctx.translate(x-cam,base-y-h);
 function r(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
 function l(x,y,a,b,c,k=2){ctx.strokeStyle=c;ctx.lineWidth=k;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke()}
 if(t==='ladder'){
 r(1,0,6,h,'#503a2e');r(w-7,0,6,h,'#503a2e');
 for(let i=5;i<h;i+=20){r(3,i,w-6,6,'#724d32');r(3,i,w-6,3,'#e1ba78')}}
 if((t==='wall'||t==='back')&&o.material==='glass'){
 r(0,0,w,h,'#8de6ff88');r(0,0,w,3,'#d7ffff');r(0,h-3,w,3,'#367987');r(0,0,3,h,'#c4faff');r(w-3,0,3,h,'#438eaa');l(w*.15,h*.66,w*.56,h*.17,'#e7ffff',3);l(w*.38,h*.69,w*.64,h*.38,'#eeffff',2)}
 if((t==='barrel'||t==='hatch')&&!playing){ctx.restore();barrelArt({...o,x:x+w/2,angle:0});return}
 if(t==='sealed'||t==='sealedBack'){
 leaf({...o,t:t==='sealed'?'door':'portal',id:'×'},null);r(0,h*.4,w,24,'#382f32');r(w/2-7,h*.4+9,14,11,'#ffb541');ctx.strokeStyle='#ffb541';ctx.lineWidth=3;ctx.beginPath();ctx.arc(w/2,h*.4+10,5,Math.PI,2*Math.PI);ctx.stroke()}
 if(t==='tree'){
 ctx.scale(w/100,h/140);r(45,50,12,90,'#734832');
 for(let i=0;i<32;i++){let a=seeded(i+x)*6.28,k=seeded(i+8)*35;ellipseAt(50+Math.cos(a)*k,50+Math.sin(a)*k,16,17,['#426e4a','#568750','#81a854','#adc565'][i%4])}}
 if(t==='target'){let hit=playing&&targets.find(a=>a.x===x+w/2&&a.y===y)?.hit;r(w/2-4,20,8,h-20,'#675244');r(0,h-6,w,6,'#534239');for(let i=0;i<4;i++)ellipseAt(w/2,h*.33,w*(.5-i*.13),w*(.5-i*.13),hit?'#ffcd45':i%2?'#ffebc1':'#b64430')}
 if(t==='door'||t==='portal')leaf(o,playing&&doors.find(d=>d.t===t&&d.x===x+w/2&&d.y===y));
 
 if(t==='earth'){
  if(o.material==='stone'){
   r(0,0,w,h,stonePattern());r(0,0,w,2,'#dbe7f477');r(0,h-4,w,4,'#1c293955')
  }else{
   let grass=o.material!=='soil';
   r(0,0,w,h,'#76503f');
   for(let j=grass?12:0;j<h;j+=22)for(let i=0;i<w;i+=32)r(i,j,Math.min(w-i,30),Math.min(20,h-j),seeded(i+j)>.5?'#92644c':'#855940');
   if(grass){r(0,0,w,12,'#517945');r(0,0,w,6,'#a1cf63')}
  }
 }

 if(t==='wall'||t==='back'){
  if(o.sheet&&o.bent){
   r(0,0,w,h,o.bent===2?'#687c8b':'#819daf');
   if(o.sheet.w>=o.sheet.h){r(0,0,w,2,'#d4e6ed');r(0,h-3,w,3,'#334759')}
   else{r(0,0,2,h,'#d4e6ed');r(w-3,0,3,h,'#334759')}
  }else if(o.material!=='glass'){
   let wood=o.material==='wood',metal=o.material==='metal',steel=o.material==='reinforced';
   r(0,0,w,h,materials[o.material].color);
   let step=wood?24:metal?48:64;
   for(let j=0;j<h;j+=step){
    let hh=Math.min(step,h-j);
    r(0,j,w,2,'#ffffff55');r(0,j+hh-2,w,2,'#17263566');
    for(let i=0;i<w;i+=wood?148:94){
     r(i,j,2,hh,'#15222d44');
     if(hh>9&&w-i>10){
      r(i+5,j+5,3,3,'#20273377');
      if(wood)r(i+12,j+hh*.6,Math.max(0,Math.min(w-i-12,96)),2,'#81452355');
      if(metal||steel)r(i+5,j+7,3,1,'#ffffff99')
     }
    }
   }
   if(steel){r(0,4,w,3,'#344552');r(0,h-7,w,3,'#344552')}
   r(0,h-4,w,4,'#10233155')
  }
  if(t==='back')r(0,0,w,h,playing?'#0c182f99':'#17233655');
  if(t==='wall'&&o.platform){
   r(0,0,w,5,'#205b62');r(0,0,w,2,'#88f9da');
   for(let i=6;i<w-6;i+=24)r(i,6,8,2,'#9bffe5')
  }
 }
 if(t==='window'){r(0,0,w,h,'#624230');r(5,5,w-10,h-10,'#88ced6');l(6,h*.6,w*.6,6,'#d7f0da',4);r(w/2-2,0,4,h,'#79513c');r(0,h/2-2,w,4,'#79513c');r(0,h-6,w,6,'#edbb7b')}
 if(t==='stairs'){if(o.flip){ctx.translate(w,0);ctx.scale(-1,1)}let n=Math.ceil(w/20);for(let i=0;i<n;i++){let a=w*i/n,b=h*(1-(i+1)/n);r(a,b,w/n,h-b,'#84583c');r(a,b,w/n,5,'#f1bc79');l(a,b,a,h,'#593e32')}l(0,h,w,0,'#cb8e55',3)}

 if(t==='spawn'&&!playing){ctx.scale(w/40,h/100);r(18,0,4,100,'#193d42');r(20,0,42,27,'#ed5141');r(25,6,4,15,'#fff');r(31,9,4,9,'#fff');r(37,12,4,3,'#fff')}
 ctx.restore()
}
function restsOn(a,o){
 if(!o.shaft&&openingAt(items,a.x,a.y))return false;
 if(o.t==='stairs'&&!o.rotation){
  if(a.x<o.x||a.x>o.x+o.w)return false;
  let t=(a.x-o.x)/o.w;return Math.abs(a.y-o.y-o.h*(o.flip?1-t:t))<1
 }
 if(o.t==='lift'&&o.mode==='rope')return slabs(o).some(p=>a.x>=p.x&&a.x<=p.x+p.w&&Math.abs(a.y-p.y-p.h)<1);
 return Math.abs((sliceAt(o,a.x)?.top??Infinity)-a.y)<1
}
function unbreakableLoad(o){
 let load=0;
 for(let a of [hero,...guards]){
  if(a.held)continue;
  let hit=landingsThisStep.get(a);
  if(a.ledge===o||((hit||a.ground)&&!a.ladder&&!a.ledge&&restsOn(hit||a,o)))load+=hit?hit.load:actorMass(a)
 }
 for(let b of barrels)if(b!==hero.carry&&!b.dead&&restsOn(b,o))load+=barrelMass(b);
 return load
}
function initialLoad(o){
 if(o.t==='cover')return [hero,...guards].filter(a=>!a.held&&onSurface(a,o)).reduce((n,a)=>n+actorMass(a),0);
 if(['earth','stairs','lift'].includes(o.t))return unbreakableLoad(o);
 if(o.t!=='wall')return 0;
 let n=0;
 for(let a of [hero,...guards])if(!a.held&&(a.ledge===o||onSurface(a,o)))n+=actorMass(a);
 for(let b of barrels)if(b!==hero.carry&&!b.dead&&Math.abs((sliceAt(o,b.x)?.top??Infinity)-b.y)<1)n+=barrelMass(b);
 return n
}
function inspectSurface(){
 if(!viewing||!hoverPoint||panDrag)return;
 let {u,v}=hoverPoint,p={x:cam+u/zoom,y:pan+(base-v)/zoom};
 let piece=covers().find(o=>contains(o,p))||lifts.find(l=>l.mode==='rope'?slabs(l).some(a=>contains(a,p)):contains(l,p))||
 geometry(ordered()).slice().reverse().find(a=>['wall','back','earth','stairs'].includes(a.t)&&!broken.has(a.sheet||a)&&contains(a,p));
 if(!piece)return;
 let o=piece.sheet||piece,unlimited=({cover:'Люк · Вес 1',earth:o.pitFloor?'Приямок':('Земля · '+(terrainNames[o.material]||'Поверхность')),stairs:'Лестница',lift:'Лифт'})[o.t],metal=!unlimited&&o.material==='metal',cap=unlimited?Infinity:capacity(o);
 let reading=shownLoads.get(o),current=reading?.current??initialLoad(o);
 let rows=[(o.t==='lift'?(o.broken?'Лифт · Сломан':'Лифт · '+statusOf(o)):unlimited)||materials[o.material].name+' · '+(o.t==='back'?'Фон':o.platform?'Платформа':'Стена'),
  'Нагрузка  '+fmtLoad(current)+' чел.',unlimited?'Прочность без ограничения':(metal?'Пробитие  ':'Прочность  ')+fmtLoad(cap)+' чел.'];
 if(metal)rows.push('Прогиб 20% от '+fmtLoad(rating(o,elasticLimit))+' · 40% от '+fmtLoad(rating(o,plasticLimit)));
 if(reading&&reading.peak>current+.001)rows.push('Пик за кадр  '+fmtLoad(reading.peak)+' чел.');
 let w=metal?318:238,h=rows.length*22+27;
 let x=clamp(u+w+18<W?u+15:u-w-15,4,W-w-4),y=clamp(v+h+16<H?v+14:v-h-14,4,H-h-4);
 ctx.save();ctx.translate(x,y);ctx.fillStyle='#0d202ff5';ctx.beginPath();ctx.roundRect(0,0,w,h,10);ctx.fill();
 ctx.textAlign='left';ctx.textBaseline='middle';
 rows.forEach((row,i)=>{ctx.font=i?'14px system-ui':'bold 15px system-ui';ctx.fillStyle=!i?'#86efd9':i===1?'#ffda88':'#e2eef5';ctx.fillText(row,13,19+i*22,w-26)});
 ctx.fillStyle='#375260';ctx.fillRect(13,h-13,w-26,4);
 ctx.fillStyle=current>=cap?'#ff795a':current>=cap*.8?'#ffd477':'#65e2bd';
 ctx.fillRect(13,h-13,(w-26)*Math.min(1,current/cap),4);ctx.restore()
}
function draw(){
 backdrop();ctx.save();ctx.translate(0,base+pan*zoom);ctx.scale(zoom,zoom);ctx.translate(0,-base);
 if(!playing){ctx.fillStyle='#15364642';ctx.fillRect(0,base-(base/zoom)-pan,W/zoom,H/zoom);
 for(let i=Math.floor(cam/20)*20;i<cam+W/zoom;i+=20){ctx.fillStyle=i%100?'#fff2':'#fff5';ctx.fillRect(i-cam,base-base/zoom-pan,1/zoom,H/zoom)}
 for(let i=Math.floor((pan-(H-base)/zoom)/20)*20;i<=pan+base/zoom;i+=20){ctx.fillStyle=i%100?'#fff2':'#fff5';ctx.fillRect(0,base-i,W/zoom,1/zoom)}}
 let sorted=ordered(),cars=playing?lifts:items.filter(o=>o.t==='lift').map(runtimeLift);
 for(let o of sorted)if(['back','tree','earth','window'].includes(o.t))paint(o);
 for(let l of cars)if(!l.shaft)liftTrack(l.source,l);
 
 for(let o of sorted)if(!['back','tree','earth','window','hatch','generator','consumer','lamp','junction','cable','tunnel'].includes(o.t))paint(o);
 for(let l of cars)if(!l.shaft)drawPit(l);
 for(let o of sorted)if(o.t==='cable')wireArt(o);
 for(let l of cars)if(!l.shaft){drawMotor(l);rotateDraw(l,()=>liftDeck(l));gateArt(l);landings(l);if(!playing)screen(l)}
 for(let o of sorted)if(['generator','consumer','lamp','junction'].includes(o.t))paint(o);
 for(let pass of ['shell','inside'])for(let o of sorted)if(o.t==='tunnel')tunnelArt(o,pass);
 for(let o of sorted)if((o.t==='ladder'||!playing&&['enemy','spawn'].includes(o.t))&&sorted.some(t=>t.t==='tunnel'&&contains(t,{x:o.x+o.w/2,y:o.y+o.h/2})))paint(o)
 if(playing){for(let f of openings(items)?.frames||[])frameArt(f)}
 else for(let o of sorted)if(o.t==='hatch'){frameArt(hatchFrame(o,items));paint(o)}
 for(let l of cars)if(l.shaft){
  liftTrack(l.source,l);drawPit(l);drawMotor(l);rotateDraw(l,()=>liftDeck(l));gateArt(l);landings(l);if(!playing)screen(l)
 }
 markers();
 if(!playing){if(ghost){if(ghost.t==='hatch')frameArt(hatchFrame(ghost,items));ctx.globalAlpha=.65;paint(ghost);if(ghost.t==='lift'){drawPit(runtimeLift(ghost));drawMotor(ghost)}ctx.globalAlpha=1}
 if(sel?.t==='enemy'&&tool==='select')enemyMap(sel);if(sel&&sel.t!=='cable')selection(sel)}
 else{extraArt();for(let e of guards)rotateDraw({x:e.x-(e.spriteW||40)/2,y:e.y,w:e.spriteW||40,h:e.spriteH||100,rotation:e.rotation},()=>guard(e));drawDebris();monkey();for(let l of cars)screen(l);if(hero.body){
 let struggle=hero.body.wake<1.5;
 bodyArt(hero.x+hero.face*24+(struggle?5*Math.sin(clock*31):0),hero.y+(hero.crouch?32:58)+(struggle?4*Math.sin(clock*23):0),hero.face,false);
 if(struggle){let x=hero.x-cam,y=base-hero.y-123;ctx.fillStyle='#212731';ctx.fillRect(x-31,y,62,7);ctx.fillStyle='#ff6249';ctx.fillRect(x-30,y+1,60*hero.body.wake/1.5,5)}
 }if(hero.carry){let lid=hero.carry.t==='hatch';barrelArt({...hero.carry,x:hero.x+hero.face*(lid?24:32),y:hero.y+(hero.crouch?4:24)+(lid?16:0),angle:lid?hero.face*.15:hero.carry.angle})};for(let p of particles){ctx.fillStyle=p.color;ctx.fillRect(p.x-cam,base-p.y,5,5)}}
 lights();
 if(!playing)powerHandles();
 ctx.restore();
 if(playing)showMotion(hero);
 let motor=playing&&nearDrive(hero),roof=playing&&roofNear(hero),near=playing&&stationNear(hero),source=playing&&nearbySource(hero);
 let text=playing?(hero.body?.wake<1.5?'Противник просыпается!   F · Положить    ЛКМ · Бросить':picker?(picker.motor?(picker.l.broken?'Двигатель · Трос    ':'Двигатель · Кабина    '):'')+'W ↑   S ↓     Этаж '+(picker.i+1)+' / '+picker.l.path.length+'     E · Подтвердить    Esc · Отмена':noticeTime>0?notice:roof?(roof.above?'E':(near?.inCar?'E · Этаж    ':'')+'W + E')+' · '+(roof.l.roofOpen?'Закрыть люк    '+(roof.above?'S + Пробел · Вниз':'Пробел · Наверх'):'Открыть люк'):source?(isSwitch(source)?(switchClosed(source)?'E · Разомкнуть цепь':'E · Замкнуть цепь'):damaged.has(source)?'Источник сломан':sourceOn(source)?'E · Отключить питание':'E · Включить питание'):near?(near.l.motorBroken?'Двигатель лифта сломан':!powered(near.l)?'Лифт · Нет питания':near.l.broken?'E · Вызвать трос на этаж '+(near.i+1):near.inCar?'E · Выбрать этаж':'E · Вызвать лифт на этаж '+(near.i+1)):hero.ground&&hatchDrop(hero)?'S + Пробел · Спрыгнуть через люк':hero.ladder?'W/S · Лезть    ЛКМ · Удар хвостом    S + Пробел · Перекат':hero.body||hero.carry?'F · Положить перед собой    ЛКМ · Бросить':stealthTarget()?'ЛКМ · Бесшумно вырубить':nearestBody()?'F · Поднять противника':nearestBarrel()?(nearestBarrel().t==='hatch'?'F · Поднять люк':'F · Поднять бочку'):hero.ledge?.t==='lift'?'Shift · Держаться за трос    W/S · Вверх и вниз    Пробел · Спрыгнуть':hero.ledge?.t==='cable'?'Shift · Держаться    A/D · Вдоль кабеля    W/S · По вертикали    Пробел · Спрыгнуть':hero.ledge?'Shift · Держаться    A/D · Двигаться    W · Подтянуться    S + Пробел · Перекат':noticeTime>0?notice:nearDoor()?(nearDoor().t==='portal'&&nearDoor().state!=='closed'?'E · Перейти в другую комнату':nearDoor().state==='open'?'E · Закрыть':'E · Открыть'):''):'Сетка 20   /   '+Math.round(zoom*100)+'%';
 if(motor&&!picker&&!noticeTime&&!hero.body&&!hero.carry){
  let key=roof||near||source?'Q':'E / Q';
  text=(roof||near||source?text+'    ':'')+key+' · Подключиться к двигателю'
 }
 if(text){ctx.font='bold 15px system-ui';ctx.fillStyle='#102330df';ctx.fillRect(14,14,ctx.measureText(text).width+28,36);ctx.fillStyle='#fff';ctx.fillText(text,28,38)}
 if(!inspectDevice())inspectSurface()
}
function frame(ms){let dt=Math.min(.04,(ms-previous)/1000);previous=ms;if(viewing&&!waiting)flyCamera(dt);if(playing&&!waiting&&!paused)advanceTime(dt);draw();requestAnimationFrame(frame)}
const embedded=$('payload').content,game=!!embedded||location.pathname.endsWith('prototype.html')||location.pathname.endsWith('index.html');
try{if(embedded)restore(new TextDecoder().decode(Uint8Array.from(atob(embedded),c=>c.charCodeAt(0))));else if(location.hash.length>1)restore(decodeURIComponent(location.hash.slice(1)));else if(game)demo();else restore(localStorage.getItem('monkey.level.1'))}catch{demo();if(location.hash||embedded)alert('Ошибка загрузки. Открыта демонстрационная кампания.')}
if(typeof ResizeObserver!=='undefined')new ResizeObserver(fitWorkspace).observe(canvas);
home();panel();if(game){document.title='Джимми';toggle();$('play').textContent='Меню · Esc';showMenu(false)}else{toggle();toggle()}
requestAnimationFrame(frame);
