'use strict';
const $ = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
function choice(selector,handle) {
  const options = all(selector);
  options.forEach(b => b.addEventListener('click', () => {
    options.forEach(o => o.setAttribute('aria-pressed',String(o===b)));
    handle(b);
  }));
}
choice('[data-panel]',b=>all('article').forEach(a=>{a.hidden=a.id!==b.dataset.panel}));
let copyTimer;
$('#copy').addEventListener('click', async()=>{
  const label=$('#copy span'), bib=$('#bib');
  try {
    await navigator.clipboard.writeText(bib.textContent);
    label.textContent='Copied';
  } catch {
    const range=document.createRange(),selection=window.getSelection();
    range.selectNodeContents(bib);selection.removeAllRanges();selection.addRange(range);
    const ok=document.execCommand('copy');
    label.textContent=ok?'Copied':'Selected for copying';
    if(ok) selection.removeAllRanges();
  }
  clearTimeout(copyTimer);
  copyTimer=setTimeout(()=>{label.textContent='Copy BibTeX'},2200);
});

// Let visitors pause the animation at any time. Resume only automatic pauses.
const film=$('.walkthrough video');
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let resume=true;
  const observer=new IntersectionObserver(([entry])=>{
    if (entry.intersectionRatio>=.5 && resume && !film.ended) {
      resume=false;
      film.play().catch(()=>{});
    } else if (!entry.isIntersecting && !film.paused) {
      resume=true;
      film.pause();
    }
  },{threshold:[0,.5]});
  observer.observe(film);
}

const compactness=$('#compactness'), boundary=$('#boundary'), amount=$('#amount');
const n=280, decoded=new Map();
function features(photo) {
  if (!decoded.has(photo)) {
    const bytes=atob(demoRGB[photo]);
    decoded.set(photo,Uint8Array.from(bytes,c=>c.charCodeAt(0)));
  }
  return decoded.get(photo);
}

// Each example names two specific pixels on the 280 × 280 feature grid.
// Keep the labeled pixels anchored to the image until they leave the center of the crop.
const examples={
  macaw:   [227,242,100,'Beak','Background'],
  arch:    [175,193,128,'Arch','Sky'],
  stag:    [201,220,204,'Stag','Grass'],
  horse:   [60,79,156,'Wall','Horse'],
  balloon: [228,248,122,'Gold panel','Blue panel'],
  dog:     [88,107,46,'Ear','Background']
};
const demo=$('#demo'), source=$('#sourceImage'), detail=$('#detail'), overview=$('#overview'), home=$('#homeView');
const crop={x:0,y:0,size:92};
const points=[{color:'#ffd351'},{color:'#4cf0ff'}];
const spots=[$('#gridSpot'),$('#regionSpot')];
const squares=all('.trio .square');
const pins=spots.map(canvas=>['first','second'].map(name=>{
  const label=document.createElement('span');
  label.className='pin '+name;label.setAttribute('aria-hidden','true');
  canvas.parentElement.append(label);return label;
}));
let focused=true,last,origin,drag,frame,edge;
const limit=x=>Math.max(0,Math.min(n-crop.size,Math.round(x)));
function setCrop(x,y){
  crop.x=limit(x);crop.y=limit(y);
  if(!frame) frame=requestAnimationFrame(()=>{frame=0;paintView()});
}
function recenter(){
  if(!origin)return;
  focused=true;setCrop(origin.x,origin.y);
}
detail.addEventListener('click',()=>{focused=true;paintView()});
overview.addEventListener('click',()=>{focused=false;paintView()});
home.addEventListener('click',recenter);
function renderDetail(map,state){
  if(!last||last.state.photo!==state.photo){
    const [left,right,y]=examples[state.photo];
    origin={x:limit((left+right-crop.size)/2),y:limit(y-crop.size/2)};
    edge=null;
    Object.assign(crop,origin);
  }
  last={map,state};paintView();
}
function paintView(){
  if(!last)return;
  const {map,state}=last;
  const saved=crop.x===origin.x && crop.y===origin.y;
  // Do not lose both labels to small shifts or an unsteady finger.
  const annotated=Math.abs(crop.x-origin.x)<=12 && Math.abs(crop.y-origin.y)<=10;
  demo.classList.toggle('closeup',focused);
  detail.setAttribute('aria-pressed',String(focused));
  overview.setAttribute('aria-pressed',String(!focused));
  home.disabled=focused&&saved;
  $('#imageTitle').textContent=focused?'Same budget · '+state.k+' tokens':'Input image';
  $('#panHint').textContent=focused?'Drag the box or tap to center':'Tap to zoom in';
  if(!focused){
    $('#regionReadout').textContent=$('#gridReadout').textContent='';
    $('#summary').textContent=state.desc+' at full size, '+state.k+' tokens per image.';
    return;
  }
  for(const key of ['x','y']) demo.style.setProperty('--c'+key,100*crop[key]/n+'%');
  demo.style.setProperty('--cw',100*crop.size/n+'%');
  demo.style.setProperty('--matrix','scale('+n/crop.size+') translate('+(-100*crop.x/n)+'%,'+(-100*crop.y/n)+'%)');
  const ex=examples[state.photo];
  edge=annotated?null:findEdge(features(state.photo),crop,edge);
  const pixels=annotated?[ex[2]*n+ex[0],ex[2]*n+ex[1]]:edge?.pixels;
  const show=checkPair(map,pixels,annotated);
  demo.classList.toggle('hasPair',show);
  demo.classList.toggle('autoPair',show&&!annotated);
  if(show)points.forEach((p,i)=>{
    p.x=pixels[i]%n;
    p.y=Math.floor(pixels[i]/n);
    p.name=annotated?ex[i+3]:i?'B':'A';
    for(const pair of pins) if(pair[i].textContent!==p.name)pair[i].textContent=p.name;
  });
  const side=Math.sqrt(state.k);
  const a=drawDetail(spots[0],(x,y)=>Math.floor(x*side/n)+side*Math.floor(y*side/n),show,annotated);
  const b=drawDetail(spots[1],(x,y)=>map[y*n+x],show,annotated);
  if(!show){
    const shared=pixels && map[pixels[0]]===map[pixels[1]];
    $('#gridReadout').textContent='Fixed grid';
    $('#regionReadout').textContent=shared?'One region spans this edge':'Adaptive boundaries';
    $('#panHint').textContent='Pan to another edge';
    const info=state.desc+'. '+(shared?'Both sides share one region. ':'')+'Pan to another edge.';
    if($('#summary').textContent!==info)$('#summary').textContent=info;
    return;
  }
  if(!annotated)$('#panHint').textContent='Drag to explore other edges';
  const result=same=>same?'One shared token':'Two separate tokens';
  $('#gridReadout').textContent=result(a);$('#regionReadout').textContent=result(b);
  const info=state.desc+'. '+points.map(p=>p.name).join(' and ')+'. ViT patches. '+result(a)+'. ToMATOS illustration. '+result(b)+'.';
  if($('#summary').textContent!==info)$('#summary').textContent=info;
}

// Drag the source window directly, or move either enlarged image under the probes.
for(const panel of squares){
  panel.addEventListener('pointerdown',e=>{
    if(!last||drag||e.button!==0||!e.isPrimary)return;
    const rect=panel.getBoundingClientRect();
    const x=(e.clientX-rect.left)*n/rect.width,y=(e.clientY-rect.top)*n/rect.height;
    const isSource=panel===source, wasFull=!focused;
    const inside=x>=crop.x&&y>=crop.y&&x<=crop.x+crop.size&&y<=crop.y+crop.size;
    drag={panel,id:e.pointerId,x:e.clientX,y:e.clientY,cx:crop.x,cy:crop.y,
      scale:(isSource?n:-crop.size)/rect.width,wasFull,targetX:x,targetY:y,inside,moved:false};
    if(!wasFull&&isSource&&!inside){
      setCrop(x-crop.size/2,y-crop.size/2);drag.cx=crop.x;drag.cy=crop.y;
    }
    panel.setPointerCapture(e.pointerId);panel.classList.add('dragging');
  });
  panel.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id||drag.wasFull)return;
    if(!drag.moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3)return;
    drag.moved=true;
    setCrop(drag.cx+(e.clientX-drag.x)*drag.scale,drag.cy+(e.clientY-drag.y)*drag.scale);
  });
  function release(e){
    if(!drag||e.pointerId!==drag.id)return;
    const tapInside=panel===source&&drag.inside&&!drag.moved;
    if((drag.wasFull||tapInside)&&e.type==='pointerup'){
      focused=true;setCrop(drag.targetX-crop.size/2,drag.targetY-crop.size/2);
    }
    panel.classList.remove('dragging');drag=null;
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])panel.addEventListener(event,release);
}
source.addEventListener('keydown',e=>{
  if(!last)return;
  const d=e.shiftKey?12:2;
  const delta={ArrowLeft:[-d,0],ArrowRight:[d,0],ArrowUp:[0,-d],ArrowDown:[0,d]}[e.key];
  if(delta){e.preventDefault();focused=true;setCrop(crop.x+delta[0],crop.y+delta[1])}
  else if(e.key==='Home'){e.preventDefault();recenter()}
  else if(e.key==='Enter'||e.key===' '){e.preventDefault();focused=!focused;paintView()}
});

const maskCanvas=document.createElement('canvas');
maskCanvas.width=maskCanvas.height=crop.size;
const maskContext=maskCanvas.getContext('2d');
const mask=maskContext.createImageData(crop.size,crop.size);
function drawDetail(canvas,at,show,annotated){
  const c=canvas.getContext('2d'), w=canvas.width, size=crop.size, scale=w/size;
  const [a,b]=show?points.map(p=>at(p.x,p.y)):[],same=a===b;
  const ids=!show?[]:same?[a]:[a,b],colors=same?['#fff']:points.map(p=>p.color);
  const lines=[new Path2D(),new Path2D(),new Path2D()];
  c.clearRect(0,0,w,w);
  mask.data.fill(0);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i+crop.x,y=j+crop.y, l=at(x,y),sel=ids.indexOf(l);
    if(show && sel<0) mask.data[(j*size+i)*4+3]=85;
    for(const dx of [0,1]){
      if((dx && !i)||(!dx && !j))continue;
      const other=at(x-dx,y-1+dx);
      if(other===l)continue;
      const oi=ids.indexOf(other);
      const group=sel<0?oi:oi<0?sel:0;
      const p=lines[group+1];
      p.moveTo(i*scale,j*scale);p.lineTo((i+1-dx)*scale,(j+dx)*scale);
    }
  }
  maskContext.putImageData(mask,0,0);
  c.imageSmoothingEnabled=false;c.drawImage(maskCanvas,0,0,w,w);
  c.lineCap=c.lineJoin='round';
  if(!show){c.strokeStyle='#15191e55';c.lineWidth=5.8;c.stroke(lines[0])}
  c.strokeStyle='#ffffff91';c.lineWidth=3.3;c.stroke(lines[0]);
  for(let i=0;i<ids.length;i++){
    c.strokeStyle='#15191eaa';c.lineWidth=11;c.stroke(lines[i+1]);
    c.strokeStyle=colors[i];c.lineWidth=7.6;c.stroke(lines[i+1]);
  }
  if(!show)return null;
  points.forEach(({x,y,color},i)=>{
    const u=(x+.5-crop.x)*scale,v=(y+.5-crop.y)*scale;
    c.beginPath();c.moveTo(u,v);
    if(i===0){c.lineTo(w*.155,v-w*.06);c.lineTo(w*.155,w*(annotated ? .30:.20))}
    else {c.lineTo(w*.845,v+w*.06);c.lineTo(w*.845,w*(annotated ? .72:.80))}
    c.strokeStyle='#171b20';c.lineWidth=9;c.stroke();
    c.strokeStyle=color;c.lineWidth=5;c.stroke();
    c.beginPath();c.arc(u,v,16,0,2*Math.PI);c.fillStyle=color;c.fill();
    c.strokeStyle='#171b20';c.lineWidth=6;c.stroke();
  });
  return same;
}

function draw(map, state) {
  const {photo,k,m,desc}=state;
  const ctx=boundary.getContext('2d'), r=boundary.width/n;
  ctx.clearRect(0,0,boundary.width,boundary.height);
  ctx.beginPath();
  for(let i=0;i<map.length;i++) {
    const x=i%n, y=(i/n)|0;
    if(x && map[i-1]!==map[i]) {ctx.moveTo(x*r,y*r);ctx.lineTo(x*r,(y+1)*r)}
    if(y && map[i-n]!==map[i]) {ctx.moveTo(x*r,y*r);ctx.lineTo((x+1)*r,y*r)}
  }
  ctx.lineCap='round';ctx.lineWidth=k>196?2.45:3.1;ctx.strokeStyle='#fff';ctx.stroke();
  if(!last||last.state.photo!==photo){
    const url=$('[data-photo="'+photo+'"] img').src;
    all('.sample').forEach(el=>{el.src=url});
  }
  $('.sample').alt=desc;
  boundary.setAttribute('aria-label',desc+' with '+k+' illustrative regions at compactness '+m);
  $('#lattice').setAttribute('aria-label',desc+' divided into '+k+' patches');
  let lines='';
  for (let i=1;i<Math.sqrt(k);i++) {
    const t=100*i/Math.sqrt(k);
    lines+='M'+t+' 0V100M0 '+t+'H100';
  }
  $('#lines').setAttribute('d',lines);
  renderDetail(map,state);
}

// At most one running job and one pending choice, even during long slider drags.
let worker=null, current=null, pending=null;
function finish(map) {
  if(!pending || pending.photo===current.photo && pending.k===current.k) draw(map,current);
  current=null;
  if (pending) run();
}
function run() {
  if (current || !pending) return;
  current=pending; pending=null;
  const {photo,k,m}=current;
  const rgb=features(photo);
  if(worker) worker.postMessage({rgb,k,m});
  else requestAnimationFrame(()=>finish(growRegions(rgb,k,m)));
}
function useMainThread() {
  if(worker) worker.terminate();
  worker=null; pending=pending||current; current=null; run();
}
try {
  const source=growRegions.toString()+'\nonmessage=({data:{rgb,k,m}})=>{const a=growRegions(rgb,k,m); postMessage(a,[a.buffer])}';
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  worker=new Worker(url);
  URL.revokeObjectURL(url);
  worker.onmessage=e=>finish(e.data);
  worker.onerror=useMainThread;
} catch { useMainThread(); }
function updateDemo() {
  const pick=$('[data-photo][aria-pressed=true]');
  const m=Number(compactness.value);
  amount.value=m.toFixed(2);
  pending={photo:pick.dataset.photo,k:Number($('[data-k][aria-pressed=true]').dataset.k),m,desc:pick.firstElementChild.alt};
  run();
}
choice('[data-photo]',b=>{
  if(last && b.dataset.photo===last.state.photo)recenter();
  updateDemo();
});
choice('[data-k]',updateDemo);
compactness.addEventListener('input',updateDemo);
$('#reset').addEventListener('click',()=>{compactness.value=compactness.defaultValue;updateDemo()});
updateDemo();
