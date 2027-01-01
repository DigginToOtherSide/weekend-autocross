require('../physics.js'); require('../courses.js');
const fs=require('fs'),{CARS,Sim,makeCourse,COURSES,clamp}=AX,dt=1/240;
for(const c of CARS){ // 0-60, 60-0, skidpad
  const s=new Sim(c),i={thr:1,brk:0,steer:0,hb:0};let t=0;
  for(let k=0;k<240;k++)s.step(dt,{...i,thr:0});
  while(s.vx<26.82&&t<20){s.step(dt,i);t+=dt;if(s.rpm>c.redline-150&&s.shiftT<=0)s.shift(1)}
  const x=s.z;let b=0;while(s.vx>.3&&b<10){s.step(dt,{thr:0,brk:1,steer:0});b+=dt}
  const dist=s.z-x; const s2=new Sim(c);let g=0;s2.setGear(2);
  for(let k=0;k<240*25;k++){const tv=Math.min(14,4+k/240);s2.step(dt,{thr:clamp((tv-s2.vx)*.5+.1,0,.6),brk:0,steer:1});if(k>240*15)g=Math.max(g*.9995,Math.abs(s2.ay)/9.81)}
  console.log(c.id,'0-60',t.toFixed(2),'60-0ft',(dist*3.28).toFixed(0),'g',g.toFixed(2),'v',s2.vx.toFixed(1),'beta',(Math.atan2(s2.vy,s2.vx)*57).toFixed(1),s2.events.length);
}
function prof(line,mu,acc){const n=line.length,v=[];const ds=i=>Math.hypot(line[i+1].x-line[i].x,line[i+1].z-line[i].z);
  for(let i=0;i<n;i++){const a=line[Math.max(0,i-3)],b=line[i],c=line[Math.min(n-1,i+3)];
    const A=Math.hypot(b.x-a.x,b.z-a.z),B=Math.hypot(c.x-b.x,c.z-b.z),C=Math.hypot(c.x-a.x,c.z-a.z),cr=Math.abs((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x));
    const k=i>2&&i<n-3?2*cr/(A*B*C||1):0;v[i]=Math.min(45,Math.sqrt(mu*9.81/Math.max(k,1e-4)))}
  v[n-4]=v[n-3]=v[n-2]=v[n-1]=0;
  for(let i=n-2;i>=0;i--){v[i]=Math.min(v[i],Math.sqrt(v[i+1]**2+2*mu*.8*9.81*ds(i)))}return v}
function run(c,co,m){const s=new Sim(c);s.reset(co.startPose.x,co.startPose.z,co.startPose.h);const v=prof(co.line,c.muF*m),L=co.line;let j=0,g=0,t=0,t0=null,t1=null,miss=0;const hit=new Set();let top=0;
  for(let k=0;k<240*120;k++){const px=s.x,pz=s.z;let bd=1e9;for(let q=j;q<Math.min(j+8,L.length);q++){const d=Math.hypot(L[q].x-s.x,L[q].z-s.z);if(d<bd){bd=d;j=q}}
    const la=Math.round((3+s.vx*.27)/1.42),p=L[Math.min(L.length-1,j+la)],ang=Math.atan2(p.x-s.x,p.z-s.z)-s.h,al=Math.atan2(Math.sin(ang),Math.cos(ang)),dd=Math.hypot(p.x-s.x,p.z-s.z);
    const want=Math.atan(2*c.L*Math.sin(al)/dd)*1.25+s.sin*0;const lim=Math.min(c.lock,.125*1.25+c.L*c.muF*9.81/Math.max(s.vx**2,4));
    const S0=L[j],S1=L[Math.min(L.length-1,j+1)],hh=Math.atan2(S1.x-S0.x,S1.z-S0.z);let cte=(s.x-S0.x)*Math.cos(hh)-(s.z-S0.z)*Math.sin(hh);const tv=v[Math.min(L.length-1,j+Math.round((1+s.vx*.12)/1.42))],e=tv-s.vx;
    s.step(dt,{thr:clamp(e*.6,0,1),brk:clamp(-e*.35,0,1),steer:clamp(want/lim*1.3-cte*.35,-1,1)});t+=dt;top=Math.max(top,s.vx);
    if(!s.nextGear&&s.shiftT<=0){if(s.rpm>c.redline-150&&s.gear<4)s.shift(1);else if(s.gear>2&&s.drivenSpeed()*s.ratio(s.gear-1)*9.55<c.redline*.8)s.shift(-1);}
    const G=co.gates[g];if(G){const f=(x,z)=>(x-G.x)*Math.sin(G.h)+(z-G.z)*Math.cos(G.h);if(f(px,pz)<0&&f(s.x,s.z)>=0){const o=(s.x-G.x)*Math.cos(G.h)-(s.z-G.z)*Math.sin(G.h);if(Math.abs(o)<12){if(o<G.lo||o>G.hi)miss++;if(g==0)t0=t;g++;if(g==co.gates.length){t1=t;}}}}
    co.cones.forEach((q,i)=>{const X=q.x-s.x,Z=q.z-s.z,f=X*Math.sin(s.h)+Z*Math.cos(s.h),l=X*Math.cos(s.h)-Z*Math.sin(s.h);if(Math.abs(f)<2.15&&Math.abs(l)<.98&&!q.after)hit.add(i)});
    if(t1&&s.vx<1)break}
  return {t:t1&&t1-t0,g:g+'/'+co.gates.length,miss,hit:hit.size,top:top*2.237,ev:s.events.filter(e=>e[0]!='shift').length}}
module.exports={run};
const T={};
COURSES.forEach((d,ci)=>{const co=makeCourse(d.id);const b=[...co.mid];console.log(d.id,'len',co.mid.length,'x',Math.min(...b.map(p=>p.x))|0,Math.max(...b.map(p=>p.x))|0,'z',Math.min(...b.map(p=>p.z))|0,Math.max(...b.map(p=>p.z))|0);
  for(const c of CARS){let best=null;for(const m of [.7,.75,.8,.85,.9,.94]){const r=run(c,co,m);if(process.argv[2])console.log('   ',c.id,m,r.t,r.miss,r.hit);if(r.t&&!r.miss){const tt=r.t+2*r.hit;if(!best||tt<best.tt)best={tt,m,...r}}else if(!best&&m==.7)console.log('  fail',c.id,r)}
    (T[d.id]=T[d.id]||{})[c.id]=best&&+best.tt.toFixed(2);console.log(' ',c.id,best&&JSON.stringify(best))}});
console.log(JSON.stringify(T));
