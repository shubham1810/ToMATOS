'use strict';
// Local label propagation from Sec. 3.2, with smoothed RGB as the feature vector.
// Keep the two sweeps separate. Every pixel sees only the previous sweep's labels.
function growRegions(rgb, k, m, n=280) {
  const N=n*n, side=Math.sqrt(k), spacing=n/side;
  const scale=m*m/(Math.floor(spacing)**2);
  const xSeed=new Int16Array(k), ySeed=new Int16Array(k), feature=new Int32Array(k);
  const labels=new Int16Array(N).fill(-1), best=new Float64Array(N).fill(Infinity);
  const queued=new Uint8Array(N), updates=new Int16Array(N);
  const active=new Int32Array(N), changed=new Int32Array(N);
  let length=0;
  function enqueue(i) {
    if (!queued[i]) { queued[i]=1; active[length++]=i; }
  }
  function neighbours(i) {
    const x=i%n;
    if (x>0) enqueue(i-1);
    if (x+1<n) enqueue(i+1);
    if (i>=n) enqueue(i-n);
    if (i<N-n) enqueue(i+n);
  }
  for (let l=0;l<k;l++) {
    xSeed[l]=Math.floor((l%side+.5)*spacing);
    ySeed[l]=Math.floor((Math.floor(l/side)+.5)*spacing);
    const i=ySeed[l]*n+xSeed[l];
    feature[l]=3*i;
    labels[i]=l; best[i]=0; neighbours(i);
  }
  // With fixed seeds a candidate changes only next to a changed label.
  for (let t=0;length && t<Math.ceil(3*spacing);t++) {
    let count=0;
    for (let a=0;a<length;a++) {
      const i=active[a], x=i%n, y=(i/n)|0, p=3*i;
      queued[i]=0;
      let l=labels[i], d=best[i];
      for (let h=0;h<4;h++) {
        const j=h===0?(x?i-1:i):h===1?(x<n-1?i+1:i):h===2?i-n:i+n;
        if (j<0 || j>=N) continue;
        const b=labels[j];
        if (b<0 || b===l) continue;
        const q=feature[b];
        const cost=scale*((x-xSeed[b])**2+(y-ySeed[b])**2)
          + ((rgb[p]-rgb[q])**2+(rgb[p+1]-rgb[q+1])**2+(rgb[p+2]-rgb[q+2])**2)/65025;
        if (cost<d) { d=cost; l=b; }
      }
      if (l!==labels[i]) { updates[i]=l; best[i]=d; changed[count++]=i; }
    }
    length=0;
    for (let a=0;a<count;a++) {
      const i=changed[a]; labels[i]=updates[i]; neighbours(i);
    }
  }
  return labels;
}
if (typeof module!=='undefined') module.exports=growRegions;
