import {act,settle,solve,solved,moves,ICE,WILD} from '../core.js';
import fs from 'fs';
// Aufruf: node tools/gen.mjs            alle Level neu
//         node tools/gen.mjs 10 20 30   nur diese Level, der Rest bleibt
const nur=process.argv.slice(2).map(Number),alt=nur.length?(await import('../levels.js')).LEVELS:[];
let seed=0;const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const ri=n=>Math.floor(rnd()*n);
const shuf=a=>{for(let i=a.length;i>1;){const j=ri(i--);[a[i],a[j]]=[a[j],a[i]]}return a};
function spec(n){
 let R,S,G,C;
 if(n===1)[R,S,G,C]=[3,4,3,2];
 else if(n<=4)[R,S,G,C]=[3,4,4,3];
 else if(n<=9)[R,S,G,C]=[4,5,5,4];
 else if(n<=10)[R,S,G,C]=[5,6,6,4];
 else if(n<=14)[R,S,G,C]=[6,4,5,4];
 else if(n<=22)[R,S,G,C]=[6,4,6,5];
 else if(n<=32)[R,S,G,C]=[6,5,7,5+(n>27)];
 else if(n<=45)[R,S,G,C]=[6,5,8,6];
 else if(n<=60)[R,S,G,C]=[6,6,9,6];
 else if(n<=80)[R,S,G,C]=[6,6,10,7];
 else [R,S,G,C]=[6,6,11,7];
 const rest=n>5&&n%5===1;
 const f={rust:0,ice:0,wild:0,hide:0,gear:0};
 if(n>=11&&(n<=13||n%4===0))f.rust=1;
 if(n>=21&&(n<=23||n%5===2))f.ice=n>60?2:1;
 if(n>=31&&(n<=33||n%6===3))f.wild=n>70?2:1;
 if(n>=41&&(n<=43||n%7===5))f.hide=n>80?6:4;
 if(n>=51&&(n<=53||n%4===1))f.gear=1;
 const boss=n%10===0;if(boss){f.rust=f.gear=0;if(n<50)f.ice=0}
 const goal=n===16||n===17||n===19||n>20&&n%5===4||n>50&&n%10===8||n===80||n===100?{last:n===16||n%2===0&&n!==24||n%4===3}:null;
 if(goal)f.wild=0;
 return{R,S,G,C,rest,boss,goal,n,hard:n%5===0,...f};
}
// Rückwärts bauen: Dreier in eine Linie schieben, dann Ringe verdrehen.
// So ist jedes Level allein durch Drehen lösbar.
function build(R,S,G,C,goal){
 const order=[...Array(G).keys()].map(g=>1+g%C); // zuerst eingebaut = zuletzt abgeräumt
 if(goal)order.sort((a,b)=>((a===goal.f)-(b===goal.f))*(goal.last?-1:1));
 for(let t=0;t<80;t++){
  const c=Array(R*S).fill(0);let g=0,fail=0;
  const twist=p=>{for(let r=0;r<R;r++)if(rnd()<p){const k=ri(S),z=c.slice(r*S,r*S+S);for(let j=0;j<S;j++)c[r*S+(j+k)%S]=z[j]}};
  while(g<G&&fail<60){
   const s=ri(S);let h=0,ok=true;for(let r=0;r<R;r++)if(c[r*S+s]){if(h<r)ok=false;h=r+1}
   if(!ok||h>R-3){fail++;twist(1);continue}
   const p=ri(h+1);for(let r=h-1;r>=p;r--)c[(r+3)*S+s]=c[r*S+s];for(let r=p;r<p+3;r++)c[r*S+s]=order[g];
   g++;twist(.75);
  }
  if(g===G){twist(1);return c}
 }
 return null;
}
// Anteil der Partien, die ein unbedarfter Spieler nur mit Drehen schafft
function naive(l){let w=0;const ms=moves(l),cnt=c=>c.filter(v=>v).length;
 for(let g=0;g<10;g++){let c=l.c;for(let i=0;i<30&&!solved(c);i++){const n=cnt(c);let b,bs=1e9;for(const m of ms){const x=act(c,l,m);let p=0;for(let j=l.S;j<x.length;j++)if(x[j]&&x[j]===x[j-l.S])p++;const v=(cnt(x)<n?-10:0)-p*.7-rnd()*2;if(v<bs){bs=v;b=x}}c=b}w+=solved(c)}
 return w/10}
const make=q=>{
  const{R,S,G,C}=q,rings=Array(R).fill(0);
  if(q.gear){const a=ri(R-1);rings[a]={g:a+1,d:-1};rings[a+1]={g:a,d:-1}}
  if(q.rust){const o=rings.map((x,i)=>x?-1:i).filter(i=>i>=0);rings[o[ri(o.length)]]=1}
  const lv={R,S,rings};
  if(q.goal)lv.goal={f:1+ri(C),last:q.goal.last};
  if(q.boss){lv.boss=true;const z=[1,-1,1,-1,2,-1,1,-2,1,1][q.n/10-1],r=1+ri(R-2);rings[r]={auto:z};if(q.n>=90){let e;do e=ri(R);while(Math.abs(e-r)<2);rings[e]={auto:-z}}}
  const c=build(R,S,G,C,lv.goal);if(!c)return null;
  if(q.wild){const f=shuf([1,2,3,4,5,6,7].slice(0,C)).slice(0,q.wild);for(const x of f){const o=[];c.forEach((v,i)=>v===x&&o.push(i));c[o[ri(o.length)]]=WILD}}
  if(q.ice){const o=[];c.forEach((v,i)=>i>=S&&i<(R-1)*S&&v&&v!==WILD&&o.push(i));shuf(o);for(let i=0;i<q.ice;i++)c[o[i]]|=ICE}
  const b=c.join();settle(c,R,S);if(b!==c.join())return null;
  let hide=[];if(q.hide){const o=[];c.forEach((v,i)=>i>=S&&v&&v!==WILD&&!(v&ICE)&&o.push(i));hide=shuf(o).slice(0,q.hide)}
  return{lv,c,hide,rings};
};
const leicht=[];const out=[],T=Date.now();
for(let n=1;n<=100;n++){
 if(nur.length&&!nur.includes(n)){out.push(alt[n-1]);continue}
 seed=n*7919+20261223;
 const q=spec(n),want=n===1?2:2.6+13*Math.pow(n/100,.8)+(q.rest?-1.2:q.hard?1.2:0),ziel=n<=10?want:6.5+12*Math.pow((n-10)/90,.65)+(q.rest?-2:q.hard?1:0);
 let best=null,bd=99,t=0;
 while(t++<(n<20?150:best?(n>60?260:80):1500)&&bd>.4){
  const x=make(q);if(!x)continue;const l={...x.lv,c:x.c,hide:x.hide};
  const sol=solve(l.c,l,n<20?200:120,24,false);if(!sol||sol.length<2)continue;
  if((q.gear||q.rust)&&(n<15||n>50&&n<54)&&!sol.some(m=>x.rings[m[0]]))continue;
  const e=naive(l),d=Math.abs(sol.length+5*(1-e)-ziel);if(d<bd){bd=d;l.sol=sol;best=l;best.e=e}
 }
 if(!best){console.log('nichts',n);process.exit(1)}
 const s2=solve(best.c,best,500,best.sol.length,false);if(s2&&s2.length<best.sol.length)best.sol=s2;
 leicht.push(Math.round(best.e*100));delete best.e;
 out.push(best);if(n%10===0)console.log(n,'par',best.sol.length,'Versuche',t,(Date.now()-T)/1000);
}
console.log('leicht %',leicht.join(' '));
for(const[i,l]of out.entries()){let c=l.c;for(const m of l.sol)c=act(c,l,m);if(!solved(c))throw Error('Level '+(i+1))}
fs.writeFileSync(new URL('../levels.js',import.meta.url),'// 100 Level, jeweils mit geprüfter Lösung (Zugformat siehe core.js)\nexport const LEVELS = [\n'+out.map(l=>JSON.stringify(l)).join(',\n')+'\n];\n');
console.log('ok',out.map(l=>l.sol.length).join(' '));
