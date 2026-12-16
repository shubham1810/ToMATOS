'use strict';
// Choose a pair in image coordinates, independently of both tokenizations.
// Look for a strong step in colour that persists along the edge. A gradual
// gradient or a textured patch by itself shouldn't produce two callouts.
function findEdge(rgb, crop, previous, n=280) {
  const cx=crop.x+crop.size/2, cy=crop.y+crop.size/2;
  const distance=(x,y)=>(x-cx)**2+(y-cy)**2;
  // Stay attached to the same pixels through small movements and slider changes.
  if(previous && distance(previous.x,previous.y)<=15**2) return previous;
  function difference(i,j) {
    i*=3; j*=3;
    return Math.sqrt((rgb[i]-rgb[j])**2+(rgb[i+1]-rgb[j+1])**2+(rgb[i+2]-rgb[j+2])**2);
  }
  let best=null, score=-Infinity;
  for(let y=cy-14;y<=cy+14;y+=2) for(let x=cx-14;x<=cx+14;x+=2) {
    const d=distance(x,y);
    if(d>14**2)continue;
    const center=y*n+x;
    for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]) {
      const along=dx+dy*n, across=dx*n-dy;
      const diagonal=dx && dy, near=diagonal?2:3, far=diagonal?6:8;
      const step=difference(center-near*along,center+near*along);
      if(step<65)continue;
      const a=center-far*along, b=center+far*along;
      const contrast=difference(a,b);
      if(contrast<95 || step<contrast*.55)continue;
      const offset=across*(diagonal?3:4);
      const drift=Math.max(difference(a,a-offset),difference(a,a+offset),
        difference(b,b-offset),difference(b,b+offset),
        difference(a,center-near*along),difference(b,center+near*along));
      if(drift>Math.min(60,contrast*.35))continue;
      const quality=Math.min(step,contrast)-drift-0.8*d;
      if(quality>score) {
        best={x,y,pixels:[a,b]};
        score=quality;
      }
    }
  }
  return best;
}

// Automatic probes must sit inside two distinct regions with just one
// crossing between them. Never move a probe to force a particular result.
function checkPair(map, pixels, named, n=280) {
  if(!pixels)return false;
  const [a,b]=pixels;
  if(map[a]===map[b])return false;
  if(named)return true;
  for(const p of pixels) {
    for(const delta of [-n-1,-n,-n+1,-1,1,n-1,n,n+1])
      if(map[p+delta]!==map[p])return false;
  }
  const x=a%n, y=Math.floor(a/n), dx=b%n-x, dy=Math.floor(b/n)-y;
  const length=Math.max(Math.abs(dx),Math.abs(dy));
  let crossings=0, last=map[a];
  for(let i=1;i<=length;i++){
    const current=map[Math.round(y+dy*i/length)*n+Math.round(x+dx*i/length)];
    if(current!==last)crossings++;
    last=current;
  }
  return crossings===1;
}
if(typeof module!=='undefined')module.exports={findEdge,checkPair};
