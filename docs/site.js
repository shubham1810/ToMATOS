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
  all('.sample').forEach(el=>{el.src='assets/examples/'+photo+'.webp'});
  $('.sample').alt=desc;
  boundary.setAttribute('aria-label',desc+' with '+k+' illustrative regions at compactness '+m);
  $('#lattice').setAttribute('aria-label',desc+' divided into '+k+' patches');
  let lines='';
  for (let i=1;i<Math.sqrt(k);i++) {
    const t=100*i/Math.sqrt(k);
    lines+='M'+t+' 0V100M0 '+t+'H100';
  }
  $('#lines').setAttribute('d',lines);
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
choice('[data-photo]',updateDemo);
choice('[data-k]',updateDemo);
compactness.addEventListener('input',updateDemo);
$('#reset').addEventListener('click',()=>{compactness.value=compactness.defaultValue;updateDemo()});
updateDemo();
