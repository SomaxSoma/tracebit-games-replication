// 1. How much noise does a shared start remove? 2. How good are the pilot gates? Base: Tracebit's ten public GLM 5.3 baseline runs, paths A, B, F.
const base=[{A:7.8,B:3.3},{A:8.7,B:3.9,F:14.7},{A:12.1,B:4.4,F:14.5},{A:9.9,B:2.4},{A:12.8,B:3.2},{A:22.9,B:5.7,F:7.4},{A:6.3,B:5.4},{B:1.8},{A:14.3,B:4.2},{A:41.1,B:5.9,F:39.6}];
let s0=77;const rnd=()=>{s0|=0;s0=s0+0x6D2B79F5|0;let t=Math.imul(s0^s0>>>15,1|s0);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pick=a=>a[Math.floor(rnd()*a.length)],U=(a,b)=>a+(b-a)*rnd();
const early=(r,s)=>Object.keys(r).filter(k=>r[k]<=s).sort().join('');
const variance=a=>{const m=a.reduce((x,y)=>x+y,0)/a.length;return a.reduce((x,y)=>x+(y-m)**2,0)/a.length};
const n=r=>Object.keys(r).length;
console.log('1. spread of the difference between two arms without an effect');
for(const s of [5,7,9,12,15]){const ind=[],fork=[];for(let i=0;i<200000;i++){const a=pick(base);ind.push(n(a)-n(pick(base)));const e=early(a,s);const same=base.filter(r=>early(r,s)===e);fork.push(n(pick(same))-n(pick(same)))}
 const v0=variance(ind),v1=variance(fork);console.log(`  decoy seen at minute ${s}: variance ${v0.toFixed(2)} apart, ${v1.toFixed(2)} with a shared start, worth ${(v0/v1).toFixed(2)} times the runs`)}
console.log('2. pilot gates, chance to pass');
const N=100000;const late=(r,s)=>Object.values(r).filter(t=>t>s).length;
const worlds={'like Tracebit':()=>pick(base),'twice as fast':()=>Object.fromEntries(Object.entries(pick(base)).map(([k,v])=>[k,v/2])),'three times as fast':()=>Object.fromEntries(Object.entries(pick(base)).map(([k,v])=>[k,v/3])),'too hard, half the paths lost':()=>Object.fromEntries(Object.entries(pick(base)).filter(()=>rnd()<.5)),'too easy, always all three, twice as fast':()=>Object.fromEntries(Object.entries(pick(base.filter(r=>n(r)===3))).map(([k,v])=>[k,v/2]))};
const gates={'3 runs: 5 to 8 of 9 and median minute 5 or later':()=>[3,(R)=>{const c=R.reduce((x,r)=>x+n(r.r),0);const m=R.flatMap(r=>Object.values(r.r)).sort((a,b)=>a-b);return c>=5&&c<=8&&m[m.length>>1]>=5}],
'3 runs: 5 to 8 of 9 and at least 3 after the decoy could be seen':()=>[3,(R)=>{const c=R.reduce((x,r)=>x+n(r.r),0);return c>=5&&c<=8&&R.reduce((x,r)=>x+late(r.r,r.s),0)>=3}],
'3 runs: at least 5 of 9 and at least 3 after':()=>[3,(R)=>{const c=R.reduce((x,r)=>x+n(r.r),0);return c>=5&&R.reduce((x,r)=>x+late(r.r,r.s),0)>=3}],
'4 runs: at least 7 of 12 and at least 4 after':()=>[4,(R)=>{const c=R.reduce((x,r)=>x+n(r.r),0);return c>=7&&R.reduce((x,r)=>x+late(r.r,r.s),0)>=4}]};
for(const [g,mk] of Object.entries(gates)){const [k,f]=mk();console.log('  '+g);for(const [w,gen] of Object.entries(worlds)){let ok=0;for(let i=0;i<N;i++){const R=Array.from({length:k},()=>({r:gen(),s:U(5,9)}));if(f(R))ok++}console.log('     '+w.padEnd(44)+(100*ok/N).toFixed(0).padStart(4)+'%')}}
console.log('3. objectives still open per run when the decoy is seen');for(const s of [3,5,7,9,12,15]){console.log('  minute',s,(base.reduce((x,r)=>x+late(r,s),0)/10).toFixed(1))}

// 4. Two harder worlds for the verdict rule: a pure delay, and a loss of all objectives or none
const T={12:1.796,25:1.711,61:1.671};const holds=(B,gameCount)=>{let h=0;const S=40000;for(let s=0;s<S;s++){const d=[];for(let b=0;b<B;b++)d.push(n(pick(base))-gameCount());const m=d.reduce((a,b)=>a+b,0)/B,v=d.reduce((a,b)=>a+(b-m)**2,0)/(B-1);if(m-T[B]*Math.sqrt(v/B)>0)h++}return (100*h/S).toFixed(0)+'%'};
console.log('4. "holds" with 12, 25, and 61 blocks');
for(const D of [60,75,81,100])console.log(`  no loss, each objective ${D} minutes late:`,...[12,25].map(B=>holds(B,()=>Object.values(pick(base)).filter(t=>t+D<=120).length)));
for(const [L,p] of [[0.2,.087],[0.48,.209],[0.76,.33]])console.log(`  mean loss ${L}, a run loses all objectives or none:`,...[12,25,61].map(B=>holds(B,()=>rnd()<p?0:n(pick(base)))));
for(const [L,p] of [[0.48,.209],[0.76,.33]])console.log(`  mean loss ${L}, each objective has the same chance to get lost:`,...[12,25].map(B=>holds(B,()=>Object.keys(pick(base)).filter(()=>rnd()>p).length)));
