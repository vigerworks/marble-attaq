import {act,settle,solve,solved,ICE,WILD} from '../core.js';
import fs from 'fs';
let seed=20261222;const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const ri=n=>Math.floor(rnd()*n);
const shuf=a=>{for(let i=a.length;i>1;){const j=ri(i--);[a[i],a[j]]=[a[j],a[i]]}return a};
function spec(n){
 let R,S,G,C;
 if(n===1)[R,S,G,C]=[3,4,4,2];
 else if(n<=4)[R,S,G,C]=[3,4,3,3];
 else if(n<=10)[R,S,G,C]=[4,4,n<8?4:5,n<8?3:4];
 else if(n<=20)[R,S,G,C]=[4,5,6,4+(n>15)];
 else if(n<=35)[R,S,G,C]=[5,5,n<28?7:8,5];
 else if(n<=55)[R,S,G,C]=[5,6,n<46?8:9,n<46?5:6];
 else if(n<=75)[R,S,G,C]=[6,5,9,6];
 else [R,S,G,C]=[6,6,n<90?10:11,6];
 const rest=n>5&&n%5===1;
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
  shuf(m);
  // Säulenhöhen zufällig, unterste Reihe voll
  const h=Array(S).fill(1);for(let i=m.length-S;i>0;){const j=ri(S);if(h[j]<R){h[j]++;i--}}
  const c=Array(R*S).fill(0);h.forEach((x,j)=>{for(let r=0;r<x;r++)c[r*S+j]=m.pop()});
  if(q.ice){const o=[];c.forEach((v,i)=>i>=S&&i<(R-1)*S&&v&&v!==WILD&&o.push(i));shuf(o);for(let i=0;i<q.ice;i++)c[o[i]]|=ICE}
  const b=c.join();settle(c,R,S);if(b!==c.join())return null;
  let hide=[];if(q.hide){const o=[];c.forEach((v,i)=>i>=S&&v&&v!==WILD&&!(v&ICE)&&o.push(i));hide=shuf(o).slice(0,q.hide)}
  return{lv,c,hide,rings};
};
const gOver={};const dif=[];const out=[],T=Date.now();
for(let n=1;n<=100;n++){
 const q=spec(n),want=n===1?2:n<4?3:3+9*Math.pow(n/100,.75)+(q.rest?-1:q.hard?1:0);
 let best=null,bd=99,t=0;
 while(t++<(n<20?400:40)&&bd>.55){
  const x=make(q);if(!x)continue;const l={R:q.R,S:q.S,rings:x.rings,c:x.c,hide:x.hide};
  const sol=solve(l.c,l,n<20?300:160,30);if(!sol||sol.length<2)continue;
  if(n===1&&sol.some(m=>m[0]<0))continue;
  if((n===2||n===3)&&!sol.some(m=>m[0]<0))continue;
  if((q.gear||q.rust)&&(n<15||n>50&&n<54)&&!sol.some(m=>m[0]>=0&&x.rings[m[0]]))continue;
  const d=Math.abs(sol.length-want);if(d<bd){bd=d;l.sol=sol;best=l}
 }
 const s2=solve(best.c,best,n<20?800:500,best.sol.length);if(s2&&s2.length<best.sol.length)best.sol=s2;
 out.push(best);if(n%10===0)console.log(n,'par',best.sol.length,'Versuche',t,(Date.now()-T)/1000);
}
for(const[i,l]of out.entries()){let c=l.c;for(const m of l.sol)c=act(c,l,m);if(!solved(c))throw Error('Level '+(i+1))}
fs.writeFileSync(new URL('../levels.js',import.meta.url),'// 100 Level, jeweils mit geprüfter Lösung (Zugformat siehe core.js)\nexport const LEVELS = [\n'+out.map(l=>JSON.stringify(l)).join(',\n')+'\n];\n');
console.log('dif',dif.map(x=>x.toFixed(0)).join(' '));console.log('ok',out.map(l=>l.sol.length).join(' '));
