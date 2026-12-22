import {turn,settle,solve,moves,solved,dead,ICE,WILD} from '../core.js';
import fs from 'fs';
let seed=20261222;const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const ri=n=>Math.floor(rnd()*n);
const shuf=a=>{for(let i=a.length;i>1;){const j=ri(i--);[a[i],a[j]]=[a[j],a[i]]}return a};
function spec(n){
 let R,S,G,C;
 if(n<=3)[R,S,G,C]=[3,4,4,2+(n>1)];
 else if(n<=10)[R,S,G,C]=[4,4,5,3];
 else if(n<=20)[R,S,G,C]=[5,4,6,n<14?3:4];
 else if(n<=36)[R,S,G,C]=[5,5,8,n<28?4:5];
 else if(n<=55)[R,S,G,C]=[6,5,9,n<46?4:5];
 else if(n<=75)[R,S,G,C]=[6,6,11,5];
 else [R,S,G,C]=[6,6,11,6];
 const rest=n>5&&n%5===1; if(rest&&C>3)C--;            // Verschnaufer
 const f={rust:0,ice:0,wild:0,hide:0,gear:0};
 if(n>=11&&(n<=13||n%4===0))f.rust=1;
 if(n>=21&&(n<=23||n%5===2))f.ice=n>60?2:1;
 if(n>=31&&(n<=33||n%6===3))f.wild=n>70?2:1;
 if(n>=41&&(n<=43||n%7===5))f.hide=n>80?6:4;
 if(n>=51&&(n<=53||n%4===1))f.gear=1;
 return{R,S,G,C,rest,hard:n%5===0,...f};
}
const make=q=>{
  const{R,S,G,C}=q,rings=Array(R).fill(0);
  if(q.gear){const a=ri(R-1);rings[a]={g:a+1,d:-1};rings[a+1]={g:a,d:-1}}
  if(q.rust){const o=rings.map((x,i)=>x?-1:i).filter(i=>i>=0);rings[o[ri(o.length)]]=1}
  const lv={R,S,rings};
  let m=[];for(let g=0;g<G;g++){const f=1+g%C;m.push(f,f,f)}
  for(let i=0;i<q.wild;i++)m[i*3]=WILD;
  shuf(m);while(m.length<R*S)m.push(0);
  const top=m.splice((R-1)*S);
  let c=[...m,...shuf(top)]; // Lücken nur ganz oben
  if(c.slice(0,(R-1)*S).includes(0)){ // mehr Lücken als ein Ring
    c=c.slice(0,(R-1)*S);const z=c.slice((R-2)*S);c.splice((R-2)*S,S,...shuf(z));c=[...c,...top];}
  if(q.ice){const o=[];c.forEach((v,i)=>i>=S&&v&&v!==WILD&&o.push(i));shuf(o);for(let i=0;i<q.ice;i++)c[o[i]]|=ICE}
  const b=c.join();settle(c,R,S);if(b!==c.join()||dead(c,S))return null;
  let hide=[];if(q.hide){const o=[];c.forEach((v,i)=>i>=S&&v&&v!==WILD&&!(v&ICE)&&o.push(i));hide=shuf(o).slice(0,q.hide)}
  return{lv,c,hide,rings};
};
const greedy=l=>{let c=l.c;for(let i=0;i<60;i++){if(solved(c))return 1;if(dead(c,l.S))return 0;let b=[],bs=1e9;for(const m of moves(l)){const d=turn(c,l,...m);let s=d.filter(v=>v).length+Math.random()*.5;for(let j=l.S;j<d.length;j++)if(d[j]&&(d[j]&15)===(d[j-l.S]&15))s-=1;if(s<bs){bs=s;b=d}}c=b}return 0};
const gOver={};const dif=[];const out=[],T=Date.now();
for(let n=1;n<=100;n++){
 const q=spec(n);if(gOver[n])q.G=gOver[n];const K=n<4?60:14,cand=[];let t=0;
 while(cand.length<K&&t++<900){
  const x=make(q);if(!x)continue;
  const sol=solve(x.c,x.lv,n<20?200:60,30);if(!sol||sol.length<(n===1?2:3))continue;
  if((q.gear||q.rust)&&n<60&&!sol.some(m=>x.rings[m[0]]))continue;
  const l={R:q.R,S:q.S,rings:x.rings,c:x.c,hide:x.hide,sol};let w=0;for(let i=0;i<24;i++)w+=greedy(l);cand.push([sol.length+6*(1-w/24),l]);
 }
 if(!cand.length&&q.G>9){q.G--;n--;gOver[n+1]=q.G;continue}if(!cand.length){console.log('FAIL',n,JSON.stringify(q));process.exit(1)}
 const want=3+15*Math.pow(n/100,.8)+(q.rest?-2:q.hard?1.5:0);
 cand.sort((a,b)=>Math.abs(a[0]-want)-Math.abs(b[0]-want));
 const best=cand[0][1];dif.push(cand[0][0]);
 const s2=solve(best.c,best,n<20?1000:400,best.sol.length);if(s2&&s2.length<best.sol.length)best.sol=s2;
 out.push(best); if(n%5===0)console.log(n,'par',best.sol.length,'tries',t,(Date.now()-T)/1000);
}
for(const[i,l]of out.entries()){let c=l.c;for(const m of l.sol)c=turn(c,l,...m);if(!solved(c))throw Error('Level '+(i+1))}
fs.writeFileSync(new URL('../levels.js',import.meta.url),'// 100 Level, jeweils mit geprüfter Lösung (sol: [ring, felder])\nexport const LEVELS = [\n'+out.map(l=>JSON.stringify(l)).join(',\n')+'\n];\n');
console.log('dif',dif.map(x=>x.toFixed(0)).join(' '));console.log('ok',out.map(l=>l.sol.length).join(' '));
// Wie oft gewinnt zufälliges Spiel / gieriges Spiel?

console.log('gierig %',out.map(l=>{let w=0;for(let i=0;i<40;i++)w+=greedy(l);return Math.round(w*2.5)}).join(' '));
