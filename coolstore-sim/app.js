"use strict";
/* ---------------- Simulated plant ---------------- */
const REFRIGERANTS=["R744 (CO2)","R290","R449A","R448A","R404A","R134a","R1234ze"];
const mkCase=(id,name,type,sp,rack)=>({
  id,name,type,rack,on:true,manual:false,
  t: sp+1, air:sp+1, out:false, defrost:false, defStart:0, drip:0, fan:true,
  alarmSince:{hi:null,lo:null},
  p:{
    r00:sp, r01:2.0, r02:sp+8, r03:sp-8, r13:type==="Freezer"?0:-1.0, r12:1,
    d01:1, d02:type==="Freezer"?10:6, d03:type==="Freezer"?12:8, d04:type==="Freezer"?40:30, d06:2, d07:2, d08:-5, d10:1,
    A13:sp+(type==="Freezer"?6:5), A14:sp-(type==="Freezer"?6:4), A03:30, A12:90, Aprio:type==="Freezer"?"Critical":"Severe",
    F01:"Continuous", F04:50, o85:1, o41:100, o42:60, o30:2, o03:0, nb:type==="Freezer"?"None":"Night blinds"
  },
  lastDef:0, hist:[], forced:false, wasForced:false, over:0, spoiled:0
});
// food-safety rule (simplified): chilled product above 8 °C for 120 min in total, frozen above −12 °C for 60 min in total
const FOOD={chilled:{lim:8,min:120},frozen:{lim:-12,min:60}};
const food=c=>c.type==="Freezer"?FOOD.frozen:FOOD.chilled;
const S={
  t: Date.UTC(2026,10,28,6,0,0), // simulated clock (ms)
  speed:10,
  cases:[
    mkCase(1,"Dairy 1","Multideck",3,"Rack A (MT)"),
    mkCase(2,"Dairy 2","Multideck",3,"Rack A (MT)"),
    mkCase(3,"Meat service","Serve-over",1,"Rack A (MT)"),
    mkCase(4,"Produce","Multideck",5,"Rack A (MT)"),
    mkCase(5,"Deli","Serve-over",2,"Rack A (MT)"),
    mkCase(6,"Beverage cooler","Glass door",4,"Rack A (MT)"),
    mkCase(7,"Freezer island 1","Freezer",-22,"Rack B (LT)"),
    mkCase(8,"Freezer island 2","Freezer",-22,"Rack B (LT)"),
    mkCase(9,"Ice cream","Freezer",-25,"Rack B (LT)"),
    mkCase(10,"Cold room MT","Cold room",2,"Rack A (MT)"),
    mkCase(11,"Cold room LT","Freezer",-20,"Rack B (LT)"),
  ],
  racks:[
    {id:"A",name:"Rack A (MT)",to:-8,pc:-8,comp:3,ncomp:4,cond:35,on:true},
    {id:"B",name:"Rack B (LT)",to:-32,pc:-32,comp:2,ncomp:3,cond:35,on:true},
  ],
  alarms:[], cleared:[], audit:[],
  storeHours:[["Mon","07:00","22:00"],["Tue","07:00","22:00"],["Wed","07:00","22:00"],["Thu","07:00","22:00"],["Fri","07:00","22:00"],["Sat","08:00","20:00"],["Sun","00:00","00:00"]],
  defrostSched:{groupA:["02:00","10:00","18:00"],groupB:["03:00","15:00"]},
  lightOffset:{before:30,after:15},
  routing:[
    {level:"Critical",relay:"Relay 1",email:true,remote:true,delay:0,sched:"Always"},
    {level:"Severe",relay:"Relay 1",email:true,remote:true,delay:5,sched:"Always"},
    {level:"Normal",relay:"None",email:true,remote:false,delay:15,sched:"Day"},
    {level:"Log only",relay:"None",email:false,remote:false,delay:0,sched:"Always"},
  ],
  emails:["maintenance@example.com","store-manager@example.com"],
  users:[
    {name:"admin",level:"Administrator",lang:"English",expires:"2027-06-30",last:"today"},
    {name:"viewer",level:"View only",lang:"English",expires:"2027-06-30",last:"yesterday"},
    {name:"service-tech",level:"Service",lang:"English",expires:"2027-01-31",last:"3 days ago"},
    {name:"night-staff",level:"Read & acknowledge",lang:"French",expires:"2027-03-31",last:"yesterday"},
  ],
  net:{dhcp:false,ip:"192.168.1.50",mask:"255.255.255.0",gw:"192.168.1.1",dns:"192.168.1.1",https:443,http:"Redirect to HTTPS",internet:false,ntp:"pool.ntp.example",modbus:"38400, 8N1",lon:"Enabled"},
  sys:{autolog:20,home:"Dashboard",units:"°C",lang:"English",sampling:15,session:"Strict"},
  sw:{version:"5.2.0 (simulated)",last:"2026-09-14"},
};
const MAXH=24*12; // history points (5 min sample)
let lastSample=0;
/* ---------------- Simulated sign-in (client-side demo only, not security) ---------------- */
const ACCOUNTS={admin:{pass:"coolstore-admin",role:"admin",label:"Administrator"},viewer:{pass:"coolstore-view",role:"viewer",label:"View only"}};
let session=null; // {user, role, label}
const canEdit=()=>session&&session.role==="admin";
function log(msg,user){S.audit.unshift({t:S.t,user:user||(session?session.user:"system"),msg});if(S.audit.length>200)S.audit.pop()}
function hhmm(ms){const d=new Date(ms);return String(d.getUTCHours()).padStart(2,"0")+":"+String(d.getUTCMinutes()).padStart(2,"0")}
function dt(ms){const d=new Date(ms);return d.toISOString().slice(0,10)+" "+hhmm(ms)}
function minOfDay(ms){const d=new Date(ms);return d.getUTCHours()*60+d.getUTCMinutes()}
function toMin(s){const[a,b]=s.split(":").map(Number);return a*60+b}
function isNight(){const dow=(new Date(S.t).getUTCDay()+6)%7;const [,o,c]=S.storeHours[dow];const m=minOfDay(S.t);if(o==="00:00"&&c==="00:00")return true;return m<toMin(o)||m>=toMin(c)}
function effSp(c){return c.p.r00+(isNight()&&c.p.r12?c.p.r13:0)}

function startDefrost(c,why){if(c.defrost||!c.on)return;c.defrost=true;c.defStart=S.t;c.out=false;c.fan=c.p.F01==="Continuous"&&c.p.d01!==2;log(`${c.name}: defrost started (${why})`,why==="manual"?undefined:"controller")}
function stopDefrost(c,why){if(!c.defrost)return;c.defrost=false;c.wasForced=c.forced;c.forced=false;c.drip=S.t+c.p.d06*60000;c.lastDef=S.t;log(`${c.name}: defrost ended (${why})`,why==="manual"?undefined:"controller")}

function raise(c,kind,text){
  if(S.alarms.find(a=>a.cid===c.id&&a.kind===kind))return;
  S.alarms.unshift({id:Math.random().toString(36).slice(2,8),cid:c.id,kind,text,src:c.name,prio:c.p.Aprio,t:S.t,ack:false,active:true});
}
function raiseP(c,kind,text,prio){if(S.alarms.find(a=>a.cid===c.id&&a.kind===kind))return;S.alarms.unshift({id:Math.random().toString(36).slice(2,8),cid:c.id,kind,text,src:c.name,prio,t:S.t,ack:false,active:true})}
function clearA(c,kind){
  const i=S.alarms.findIndex(a=>a.cid===c.id&&a.kind===kind&&a.active);
  if(i<0)return;const a=S.alarms[i];a.active=false;a.cleared=S.t;
  if(a.ack){S.alarms.splice(i,1);S.cleared.unshift(a)}
}

function step(dtMin){
  const prevT=S.t;S.t+=dtMin*60000;
  const m0=minOfDay(prevT),m1=minOfDay(S.t);
  const crossed=hm=>{const x=toMin(hm);return m0<=m1?(x>m0&&x<=m1):(x>m0||x<=m1)};
  // scheduled defrosts
  for(const c of S.cases){
    const sched=c.rack.includes("A")?S.defrostSched.groupA:S.defrostSched.groupB;
    if(sched.some(crossed))startDefrost(c,"schedule");
  }
  for(const r of S.racks){
    const load=S.cases.filter(c=>c.rack===r.name&&c.out).length;
    const total=S.cases.filter(c=>c.rack===r.name).length;
    r.comp=r.on?Math.max(0,Math.min(r.ncomp,Math.round(r.ncomp*load/total+0.4))):0;
    r.to+= (r.pc+(r.comp?0:6)-r.to)*0.3+(Math.random()-.5)*0.3;
    r.cond=30+r.comp*2+(Math.random()-.5);
  }
  for(const c of S.cases){
    const rack=S.racks.find(r=>r.name===c.rack);
    const amb=c.type==="Freezer"?20:21;
    const sp=effSp(c);
    if(!c.on){c.out=false;c.fan=false;c.defrost=false}
    else if(c.defrost){
      if(c.forced){/* bulk defrost: stop temperature and max duration are overridden */}
      else if(c.p.d10===1&&c.t>=c.p.d02)stopDefrost(c,"stop temperature");
      else if((S.t-c.defStart)/60000>=c.p.d04)stopDefrost(c,"max time");
    } else if(!c.manual){
      if(c.t>sp+c.p.r01)c.out=true; else if(c.t<=sp)c.out=false;
      if(c.p.d03>0&&c.lastDef&&(S.t-c.lastDef)/3.6e6>=c.p.d03)startDefrost(c,"interval");
      c.fan=S.t>=c.drip+c.p.d07*60000||c.t<c.p.d08;
    }
    // thermal model
    let target=amb, k=0.012;
    if(c.defrost&&c.forced)target=50, k=0.015; // heaters stay on: product heads toward ~50 °C over several hours
    else if(c.defrost)target=c.p.d01===2?amb+15:amb, k=c.p.d01===2?0.06:0.03;
    else if(c.out&&rack.on&&rack.comp>0){target=rack.to+2;k=0.05}
    const nightGain=c.manual?3:isNight()&&c.p.nb!=="None"?0.6:1;
    for(let i=0;i<Math.max(1,Math.round(dtMin));i++){
      c.t+= (target-c.t)*k*(c.out||c.defrost?1:nightGain)*Math.min(1,dtMin)+(Math.random()-.5)*0.05;
    }
    c.air=c.t+(c.defrost?1.5:0.5);
    // alarms
    const suppressed=c.defrost||(c.lastDef&&(S.t-c.lastDef)/60000<c.p.A12)||!c.on;
    const hi=c.t>c.p.A13&&!suppressed, lo=c.t<c.p.A14&&c.on;
    if(hi){c.alarmSince.hi??=S.t;if((S.t-c.alarmSince.hi)/60000>=c.p.A03)raise(c,"hi",`High temperature (${c.t.toFixed(1)} °C > ${c.p.A13} °C)`)}else{c.alarmSince.hi=null;clearA(c,"hi")}
    if(lo){c.alarmSince.lo??=S.t;if((S.t-c.alarmSince.lo)/60000>=c.p.A03)raise(c,"lo",`Low temperature (${c.t.toFixed(1)} °C < ${c.p.A14} °C)`)}else{c.alarmSince.lo=null;clearA(c,"lo")}
    if(c.defrost&&(S.t-c.defStart)/60000>=c.p.d04)raise(c,"def","Defrost running longer than max. duration (d04)");
    // safeguard: product far above its limit even though a defrost is running
    // food safety: time above limit, ignoring normal short defrost peaks
    const fr=food(c),recent=c.lastDef&&(S.t-c.lastDef)/60000<c.p.A12;
    if(c.t>fr.lim&&!((c.defrost&&!c.forced)||(!c.defrost&&!c.wasForced&&recent)))c.over+=dtMin;
    if(!c.spoiled&&c.over>=fr.min){c.spoiled=S.t;raiseP(c,"food",`Food safety: product above ${fr.lim} °C for over ${fr.min} min, stock must be discarded`,"Critical");log(`${c.name}: food-safety limit exceeded, stock spoiled`,"controller")}
    if(c.on&&c.defrost&&c.t>Math.max(c.p.A13+10,c.p.d02+5))raise(c,"defhi",`Product temperature high during defrost (${c.t.toFixed(1)} °C)`);else if(!c.defrost)clearA(c,"defhi");
  }
  if(S.t-lastSample>=5*60000){
    lastSample=S.t;
    for(const c of S.cases){c.hist.push([S.t,+c.t.toFixed(2),c.defrost?1:0,+effSp(c).toFixed(1)]);if(c.hist.length>MAXH)c.hist.shift()}
  }
}
// warm up: simulate 18h so history is populated
(function warm(){S.t-=18*3.6e6;for(const c of S.cases){c.lastDef=S.t-Math.random()*6*3.6e6;c.t=c.p.r00+Math.random()*2}for(let i=0;i<18*60;i++)step(1);
  // seed one realistic event: door-left-open style warm-up in Deli
  S.cases[4].t+=6;S.alarms.length=0;S.cleared.push({id:"x1",src:"Freezer island 2",text:"High temperature (−15.8 °C > −16 °C)",prio:"Critical",t:S.t-5*3.6e6,cleared:S.t-4.6*3.6e6,ack:true,ackBy:"night-staff"});
  S.audit.length=0;S.cases.forEach(c=>{c.over=0;c.spoiled=0});log("Session started (simulation)");})();

/* ---------------- UI ---------------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
function toast(m){const t=$("#toast");t.textContent=m;t.classList.add("show");clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove("show"),2200)}
const NAV=[
  ["sec","Monitor"],["dashboard","▦","Dashboard"],["equipment","❄","Equipment"],["alarms","⚠","Alarms"],["history","📈","History"],
  ["sec","Control"],["schedules","🗓","Schedules"],["master","⚙","Master control"],
  ["sec","Configuration"],["alarmcfg","🔔","Alarm routing"],["users","👥","Users"],["network","🌐","Network"],["system","🛠","System"],["utilities","⬆","Utilities"],["audit","📜","Audit trail"],
  ["sec","Help"],["help","❓","User manual"],
];
let route={page:"dashboard",cid:null,tab:"thermo"};
function go(page,extra={}){route={page,cid:null,tab:"thermo",...extra};$("#nav").classList.remove("open");render(true)}
function renderNav(){
  $("#nav").innerHTML=NAV.map(n=>n[0]==="sec"?`<div class="sec">${n[1]}</div>`:`<a data-go="${n[0]}" class="${(route.page===n[0]||(route.page==="case"&&n[0]==="equipment"))?"active":""}"><span>${n[1]}</span>${n[2]}</a>`).join("");
}
function status(c){
  if(c.spoiled)return["crit","Spoiled"];
  if(!c.on)return["off","Off"];
  if(S.alarms.some(a=>a.cid===c.id&&a.active))return["crit","Alarm"];
  if(c.defrost)return["def","Defrost"];
  if(c.t>c.p.A13-1||c.t<c.p.A14+1)return["warn","Near limit"];
  return["","Normal"];
}
const fmt=v=>(v>=0?"":"−")+Math.abs(v).toFixed(1);
function caseRow(c){const[s,l]=status(c);return `<tr class="click" data-case="${c.id}"><td>${esc(c.name)}</td><td class="muted">${c.type}</td><td><b>${fmt(c.t)}</b> °C</td><td>${fmt(effSp(c))} °C</td><td>${c.defrost?"Defrost":c.out?"Cooling":"Idle"}</td><td><span class="st"><span class="dot ${s}"></span>${l}</span></td></tr>`}

const pages={
dashboard(){
  const act=S.alarms.filter(a=>a.active).length, unack=S.alarms.filter(a=>!a.ack).length;
  const def=S.cases.filter(c=>c.defrost).length, ok=S.cases.filter(c=>status(c)[0]==="").length;
  return `<h1>Dashboard <span class="pill">${isNight()?"🌙 Night mode":"☀ Day mode (store open)"}</span></h1>
  <div class="grid kpis">
    <div class="card kpi"><div class="v" style="color:${act?"var(--crit)":"var(--ok)"}">${act}</div><div class="l">Active alarms (${unack} unacknowledged)</div></div>
    <div class="card kpi"><div class="v">${ok}/${S.cases.length}</div><div class="l">Cases within limits</div></div>
    <div class="card kpi"><div class="v" style="color:var(--defrost)">${def}</div><div class="l">Cases in defrost</div></div>
    <div class="card kpi"><div class="v" style="color:${S.cases.some(c=>c.spoiled)?"var(--crit)":"var(--ok)"}">${S.cases.filter(c=>c.spoiled).length}</div><div class="l">Cases with spoiled stock</div></div>
    <div class="card kpi"><div class="v">${S.racks.reduce((a,r)=>a+r.comp,0)}/${S.racks.reduce((a,r)=>a+r.ncomp,0)}</div><div class="l">Compressors running</div></div>
  </div>
  <div class="card" style="margin-top:14px"><h2>Cases</h2><div class="tbl-wrap"><table><thead><tr><th>Name</th><th>Type</th><th>Temp</th><th>Setpoint</th><th>State</th><th>Status</th></tr></thead><tbody>${S.cases.map(caseRow).join("")}</tbody></table></div></div>
  <div class="grid two" style="margin-top:14px">
      <div class="card"><h2>Active alarms</h2>${alarmTable(S.alarms.slice(0,6),true)}</div>
      <div class="card"><h2>Racks</h2><div class="tbl-wrap"><table><thead><tr><th>Rack</th><th>Suction (to)</th><th>Target</th><th>Comp.</th><th>Cond.</th></tr></thead><tbody>
      ${S.racks.map(r=>`<tr><td>${r.name}</td><td>${fmt(r.to)} °C</td><td>${fmt(r.pc)} °C</td><td>${r.comp}/${r.ncomp}</td><td>${r.cond.toFixed(1)} °C</td></tr>`).join("")}</tbody></table></div></div>
  </div>`;
},
equipment(){
  return `<h1>Equipment</h1>
  <div class="tabs"><button class="active">Cases</button></div>
  <div class="card"><div class="tbl-wrap"><table><thead><tr><th>Name</th><th>Type</th><th>Temp</th><th>Setpoint</th><th>State</th><th>Status</th></tr></thead><tbody>${S.cases.map(caseRow).join("")}</tbody></table></div>
  <p class="note">Select a case to view live values and edit its parameters. Rack and generic-device configuration is not simulated.</p></div>`;
},
case(){
  const c=S.cases.find(x=>x.id===route.cid);const[s,l]=status(c);
  const tabs=[["thermo","Thermostat"],["defrost","Defrost"],["alarm","Alarms"],["fans","Fans & heaters"],["general","General"],["trend","Trend"]];
  return `<h1><a class="btn" data-go="equipment">←</a> ${esc(c.name)} <span class="st"><span class="dot ${s}"></span>${l}</span></h1>
  <div class="grid kpis">
    <div class="card kpi"><div class="big">${fmt(c.t)}<small style="font-size:18px"> °C</small></div><div class="l">Product sensor (S4)</div></div>
    <div class="card kpi"><div class="v">${fmt(c.air)} °C</div><div class="l">Air (S3) · Setpoint ${fmt(effSp(c))} °C ${isNight()&&c.p.r12?"(night)":""}</div></div>
    <div class="card kpi"><div class="v">${c.defrost?"Defrost":c.out?"Cooling":"Idle"}</div><div class="l">Valve ${c.out?"open":"closed"} · Fan ${c.fan?"on":"off"}</div></div>
    <div class="card kpi"><div style="display:flex;gap:6px;flex-wrap:wrap">
      <button class="btn" data-act="toggle">${c.on?"Main switch: ON":"Main switch: OFF"}</button>
      <button class="btn" data-act="defrost">${c.defrost?"Stop defrost":"Start defrost"}</button></div>
      <div class="l" style="margin-top:6px">Last defrost ${c.lastDef?hhmm(c.lastDef):"—"}${c.forced?' · <b style="color:var(--crit)">bulk defrost, no stop</b>':""}</div>
      ${c.spoiled?`<div class="l" style="margin-top:6px;color:var(--crit)">Stock spoiled at ${hhmm(c.spoiled)} <button class="btn" data-act="restock" style="margin-left:6px">Stock replaced</button></div>`:""}</div>
  </div>
  <div class="card" style="margin-top:14px">
    <div class="tabs">${tabs.map(([k,n])=>`<button data-tab="${k}" class="${route.tab===k?"active":""}">${n}</button>`).join("")}</div>
    <div id="tabBody">${caseTab(c)}</div>
  </div>`;
},
alarms(){
  const t=route.tab==="cleared"?"cleared":"active";
  return `<h1>Alarms</h1>
  <div class="tabs"><button data-tab="active" class="${t==="active"?"active":""}">Active (${S.alarms.length})</button><button data-tab="cleared" class="${t==="cleared"?"active":""}">Cleared (${S.cleared.length})</button></div>
  <div class="toolbar">${t==="active"?`<button class="btn primary" data-act="ackall" ${S.alarms.some(a=>!a.ack)?"":"disabled"}>Acknowledge all</button><button class="btn" data-act="testalarm">Send test alarm</button>`:`<button class="btn" data-act="csv">Export CSV</button>`}</div>
  <div class="card">${t==="active"?alarmTable(S.alarms,false):clearedTable()}</div>`;
},
history(){
  const sel=route.cid||1;const c=S.cases.find(x=>x.id===sel);
  return `<h1>History</h1>
  <div class="toolbar"><label>Point <select id="histSel" style="width:auto">${S.cases.map(x=>`<option value="${x.id}" ${x.id===sel?"selected":""}>${esc(x.name)} · S4 temperature</option>`).join("")}</select></label>
  <span class="muted">Sample rate ${S.sys.sampling} min (simulated at 5 min) · last ${Math.round(c.hist.length*5/60)} h</span>
  <button class="btn" data-act="histcsv">Export CSV</button></div>
  <div class="card chart">${chart(c)}</div>`;
},
schedules(){
  const sh=S.storeHours.map((d,i)=>`<tr><td>${d[0]}</td><td><input type="time" data-sh="${i}:1" value="${d[1]}"></td><td><input type="time" data-sh="${i}:2" value="${d[2]}"></td></tr>`).join("");
  const ds=(g,lbl)=>`<tr><td>${lbl}</td><td>${S.defrostSched[g].map((t,i)=>`<input type="time" data-ds="${g}:${i}" value="${t}" style="width:100px;margin-right:6px">`).join("")}<button class="btn" data-addds="${g}">+</button></td></tr>`;
  return `<h1>Schedules</h1><div class="grid two">
   <div class="card"><h2>Store hours</h2><table class="sched"><thead><tr><th>Day</th><th>Open</th><th>Close</th></tr></thead><tbody>${sh}</tbody></table>
   <p class="note">00:00–00:00 = closed all day. Night setback and night blinds follow store hours.</p></div>
   <div class="grid" style="align-content:start">
   <div class="card"><h2>Central defrost schedule</h2><table><tbody>${ds("groupA","Group 1 · Rack A (MT)")}${ds("groupB","Group 2 · Rack B (LT)")}</tbody></table>
   <p class="note">Each case also has its own interval (d03) as a fallback.</p></div>
   <div class="card"><h2>Case lighting (relative to store hours)</h2>
   <div class="row"><span class="code">L1</span><span>On before opening (min)</span><input type="number" data-lo="before" value="${S.lightOffset.before}"></div>
   <div class="row"><span class="code">L2</span><span>Off after closing (min)</span><input type="number" data-lo="after" value="${S.lightOffset.after}"></div></div>
   </div></div>`;
},
master(){
  return `<h1>Master control</h1><div class="grid two">
  ${S.racks.map((r,i)=>`<div class="card"><h2>${r.name}</h2>
    <div class="row"><span class="code">—</span><span>Rack enabled</span><select data-rack="${i}:on"><option value="1" ${r.on?"selected":""}>On</option><option value="0" ${r.on?"":"selected"}>Off</option></select></div>
    <div class="row"><span class="code">to</span><span>Suction pressure target (°C sat.)</span><input type="number" step="0.5" data-rack="${i}:pc" value="${r.pc}"></div>
    <div class="row"><span class="code">—</span><span>Compressors installed</span><input type="number" min="1" max="6" data-rack="${i}:ncomp" value="${r.ncomp}"></div>
    <p class="note">Simplified: compressor count follows the number of cases calling for cooling.</p></div>`).join("")}
  <div class="card"><h2>Defrost: all cases</h2>
    <p class="muted" style="margin-top:0">${S.cases.filter(c=>c.defrost).length} of ${S.cases.length} cases in defrost.</p>
    <div class="toolbar"><button class="btn" data-act="defall">Start defrost on all cases</button><button class="btn" data-act="stopdefall">Stop all defrosts</button></div>
    <p class="note">Bulk defrost overrides each case's stop temperature (d10/d02) and max duration (d04): heaters stay on until you click <i>Stop all defrosts</i>. Product temperatures keep rising, and stock spoils once it exceeds the food-safety limit. Use the case screen for a normal, self-terminating defrost.</p></div>
  <div class="card"><h2>Coordinated functions</h2>
    <div class="row"><span class="code">—</span><span>Suction pressure optimization</span><select><option>Enabled</option><option>Disabled</option></select></div>
    <div class="row"><span class="code">—</span><span>Coordinated adaptive defrost</span><select><option>Disabled</option><option>Enabled</option></select></div>
    <div class="row"><span class="code">—</span><span>Rail heat (dew point based)</span><select><option>Enabled</option><option>Disabled</option></select></div>
    <div class="row"><span class="code">—</span><span>Manager's override</span><select><option>Off</option><option>Store open</option><option>Store closed</option></select></div>
    <p class="note">Display only in this simulation.</p></div></div>`;
},
alarmcfg(){
  const lv=["Critical","Severe","Normal","Log only"];
  return `<h1>Alarm routing</h1><div class="card"><h2>Actions by alarm level</h2><div class="tbl-wrap"><table><thead><tr><th>Level</th><th>Relay output</th><th>E-mail</th><th>Remote service</th><th>Delay (min)</th><th>Active</th></tr></thead><tbody>
  ${S.routing.map((r,i)=>`<tr><td>${r.level}</td><td><select data-rt="${i}:relay" style="width:110px">${["None","Relay 1","Relay 2","Buzzer"].map(o=>`<option ${o===r.relay?"selected":""}>${o}</option>`).join("")}</select></td>
  <td><input type="checkbox" data-rt="${i}:email" ${r.email?"checked":""} style="width:auto"></td><td><input type="checkbox" data-rt="${i}:remote" ${r.remote?"checked":""} style="width:auto"></td>
  <td><input type="number" data-rt="${i}:delay" value="${r.delay}" style="width:70px"></td>
  <td><select data-rt="${i}:sched" style="width:100px">${["Always","Day","Night"].map(o=>`<option ${o===r.sched?"selected":""}>${o}</option>`).join("")}</select></td></tr>`).join("")}
  </tbody></table></div></div>
  <div class="grid two" style="margin-top:14px"><div class="card"><h2>E-mail recipients</h2>
  ${S.emails.map((e,i)=>`<div class="row" style="grid-template-columns:1fr auto"><input type="email" data-em="${i}" value="${esc(e)}"><button class="btn danger" data-delem="${i}">Remove</button></div>`).join("")}
  <div class="toolbar" style="margin-top:10px"><button class="btn" data-act="addemail">Add recipient</button></div>
  <p class="note">Outgoing mail would use TLS. Nothing is sent from this simulation.</p></div>
  <div class="card"><h2>Why this matters</h2><p class="muted" style="margin:0">In the 2026 incidents, stores where alarms reached staff could intervene. Check that at least one Critical route reaches a person at night.</p>
  <p>${S.routing.some(r=>r.level==="Critical"&&(r.email||r.remote||r.relay!=="None")&&r.sched!=="Day")?'<span class="st"><span class="dot"></span>Critical alarms reach someone at night</span>':'<span class="st"><span class="dot crit"></span>No night route for Critical alarms</span>'}</p></div></div>`;
},
users(){
  return `<h1>Users</h1><div class="card"><div class="toolbar"><button class="btn primary" data-act="adduser">Add user</button></div><div class="tbl-wrap"><table><thead><tr><th>User</th><th>Authorization level</th><th>Language</th><th>Account expires</th><th>Last login</th><th></th></tr></thead><tbody>
  ${S.users.map((u,i)=>`<tr><td>${esc(u.name)}</td><td><select data-us="${i}:level" style="width:170px">${["View only","Read & acknowledge","Operator","Supervisor","Service","Administrator"].map(o=>`<option ${o===u.level?"selected":""}>${o}</option>`).join("")}</select></td><td>${u.lang}</td><td><input type="date" data-us="${i}:expires" value="${u.expires}" style="width:150px"></td><td class="muted">${u.last}</td><td><button class="btn danger" data-deluser="${i}">Delete</button></td></tr>`).join("")}
  </tbody></table></div></div>
  <div class="card" style="margin-top:14px"><h2>Password policy</h2>
  <div class="row"><span class="code">—</span><span>Minimum length</span><input type="number" value="12"></div>
  <div class="row"><span class="code">—</span><span>Require upper, lower, digit, symbol</span><select><option>Yes</option><option>No</option></select></div>
  <div class="row"><span class="code">—</span><span>Password expiry (days)</span><input type="number" value="180"></div>
  <div class="row"><span class="code">—</span><span>Lock account after failed attempts</span><input type="number" value="5"></div>
  <div class="row"><span class="code">—</span><span>Multi-factor sign-in for remote access</span><select><option>Off</option><option>Required</option></select></div>
  <div class="row"><span class="code">—</span><span>Alert on sign-in from a new address</span><select><option>Off</option><option>E-mail administrators</option></select></div>
  <p class="note">The two demo accounts in this simulation have fixed passwords that are printed on the sign-in page, and the check runs in your browser. That is fine for a demo and unacceptable for a real controller, which should never ship with a shared or predictable default password.</p></div>`;
},
network(){
  const n=S.net;const f=(k,l,t="text")=>`<div class="row"><span class="code">—</span><span>${l}</span><input type="${t}" data-net="${k}" value="${esc(n[k])}" ${n.dhcp&&["ip","mask","gw","dns"].includes(k)?"disabled":""}></div>`;
  return `<h1>Network</h1><div class="grid two"><div class="card"><h2>Ethernet</h2>
  <div class="row"><span class="code">—</span><span>Use DHCP</span><select data-net="dhcp"><option value="0" ${n.dhcp?"":"selected"}>No (static)</option><option value="1" ${n.dhcp?"selected":""}>Yes</option></select></div>
  ${f("ip","IP address")}${f("mask","Subnet mask")}${f("gw","Gateway")}${f("dns","DNS server")}${f("ntp","NTP server")}</div>
  <div class="card"><h2>Web server & remote access</h2>
  ${f("https","HTTPS port","number")}
  <div class="row"><span class="code">—</span><span>HTTP port 80</span><select data-net="http"><option ${n.http==="Redirect to HTTPS"?"selected":""}>Redirect to HTTPS</option><option ${n.http==="Disabled"?"selected":""}>Disabled</option></select></div>
  <div class="row"><span class="code">—</span><span>Internet-facing access</span><select data-net="internet"><option value="0" ${n.internet?"":"selected"}>Off (LAN / VPN only)</option><option value="1" ${n.internet?"selected":""}>On</option></select></div>
  ${n.internet?'<p class="note" style="color:var(--crit)">⚠ Exposing a controller web server directly to the internet was the main entry point in the 2026 attacks. Prefer a VPN.</p>':""}
  <h2 style="margin-top:14px">Field buses</h2>${f("modbus","Modbus RS485")}${f("lon","LON RS485")}</div></div>`;
},
system(){
  const s=S.sys;
  return `<h1>System</h1><div class="grid two"><div class="card"><h2>General</h2>
  <div class="row"><span class="code">—</span><span>Store name</span><input value="Demo Market #042"></div>
  <div class="row"><span class="code">—</span><span>Home screen</span><select data-sys="home">${["Dashboard","Equipment","Alarms"].map(o=>`<option ${o===s.home?"selected":""}>${o}</option>`).join("")}</select></div>
  <div class="row"><span class="code">—</span><span>Auto log-off (min)</span><input type="number" data-sys="autolog" value="${s.autolog}"></div>
  <div class="row"><span class="code">—</span><span>Session control</span><select data-sys="session"><option>Strict</option><option>Relaxed</option></select></div>
  <div class="row"><span class="code">—</span><span>Temperature units</span><select data-sys="units"><option>°C</option><option>°F</option></select></div></div>
  <div class="card"><h2>Time & history</h2>
  <div class="row"><span class="code">—</span><span>Controller time (simulated)</span><input value="${dt(S.t)}" disabled></div>
  <div class="row"><span class="code">—</span><span>Time zone</span><select><option>Europe/Paris</option><option>Europe/Berlin</option><option>Europe/London</option></select></div>
  <div class="row"><span class="code">—</span><span>History sample rate (min)</span><select data-sys="sampling">${[1,2,5,10,15,30,60].map(o=>`<option ${o==s.sampling?"selected":""}>${o}</option>`).join("")}</select></div></div></div>`;
},
utilities(){
  return `<h1>Utilities</h1><div class="grid two"><div class="card"><h2>Software</h2>
  <p>Installed version <b>${S.sw.version}</b><br><span class="muted">Last updated ${S.sw.last}</span></p>
  <div class="toolbar"><button class="btn primary" data-act="checkupd">Check for updates</button><button class="btn">Update from file…</button><button class="btn">Roll back</button></div>
  <p class="note">Keeping controller software current closes known flaws. End-of-life units with no updates should be replaced.</p></div>
  <div class="card"><h2>Database</h2><div class="toolbar"><button class="btn" data-act="export">Export configuration</button><button class="btn">Import configuration…</button></div>
</div></div>`;
},
help(){
  return `<h1>User manual</h1><div class="card manual">
  <h2>What this is</h2>
  <p>CoolStore System Manager is a fictional supermarket refrigeration controller. Everything you see is simulated in this browser tab: the cases, racks, temperatures and alarms. Nothing connects to real equipment, and reloading the page starts a fresh simulation.</p>
  <h2>Signing in and roles</h2>
  <ul><li><b>admin</b> (<code>coolstore-admin</code>): Administrator. Can change setpoints, schedules, alarm routing, users and network settings, acknowledge alarms and run the failure scenarios.</li>
  <li><b>viewer</b> (<code>coolstore-view</code>): View only. Can open every screen, read live values, view trends and export CSV files. All controls that change something are disabled.</li></ul>
  <p>Use <b>Log out</b> in the header to switch users. You are also logged out after the <i>Auto log-off</i> time (System screen) with no mouse or keyboard activity. Each change is recorded in the Audit trail under the user who made it.</p>
  <h2>Header</h2>
  <p>The clock shows simulated controller time. <b>Sim speed</b> sets how many simulated seconds pass per real second (1× to 300×). The red pill counts active and unacknowledged alarms; click it to open the alarm list. ◐ switches light and dark theme.</p>
  <h2>Monitor</h2>
  <ul><li><b>Dashboard</b>: key figures, all cases, the latest alarms and rack status. Click a case to open it.</li>
  <li><b>Equipment</b> and case screens: live product and air temperature, valve and fan state, the main switch and manual defrost. Tabs hold parameters grouped as Thermostat, Defrost, Alarms, Fans & heaters and General, plus a 24-hour trend.</li>
  <li><b>Alarms</b>: active and cleared alarms. Acknowledge one or all (admin only), send a test alarm, or export cleared alarms as CSV.</li>
  <li><b>History</b>: temperature trend for any case, with setpoint, alarm limits and defrost periods. Export as CSV.</li></ul>
  <h2>Control</h2>
  <ul><li><b>Schedules</b>: store opening hours (night setback and night blinds follow these), central defrost start times per rack group, and case lighting offsets.</li>
  <li><b>Master control</b>: switch racks on or off, set the suction target, and start or stop a defrost on all cases at once. The bulk defrost has no stop condition: it keeps heating until stopped and spoils the stock, as in the 2026 incidents.</li></ul>
  <h2>Configuration</h2>
  <ul><li><b>Alarm routing</b>: what each alarm level triggers (relay, e-mail, remote service) and when. The panel on the right warns if no Critical alarm reaches anyone at night.</li>
  <li><b>Users</b>: the simulated user list and password policy. Editing this list does not create new sign-in accounts.</li>
  <li><b>Network</b>, <b>System</b>, <b>Utilities</b>: IP and web-server settings, general preferences, software version and configuration export.</li>
  <li><b>Audit trail</b>: every change and acknowledgment with time and user.</li></ul>
  <h2>Training: the 2026 incident by hand</h2>
  <p>Chapter 7 of <code>docs/MANUAL.md</code> walks through the 2026 incidents on this simulator: exposing the web server, silencing the alarms and starting a defrost on all cases, then watching temperatures, alarms and spoiled stock, and the defences that would have stopped it.</p>
  <p class="note">The full manual is in <code>docs/MANUAL.md</code> in the repository.</p></div>`;
},
audit(){
  return `<h1>Audit trail</h1><div class="card"><div class="tbl-wrap"><table><thead><tr><th>Time</th><th>User</th><th>Event</th></tr></thead><tbody>
  ${S.audit.map(a=>`<tr><td>${dt(a.t)}</td><td>${esc(a.user)}</td><td style="white-space:normal">${esc(a.msg)}</td></tr>`).join("")||'<tr><td colspan="3" class="muted">No entries</td></tr>'}</tbody></table></div></div>`;
},
};

function alarmTable(list,compact){
  if(!list.length)return `<p class="muted" style="margin:0"><span class="st"><span class="dot"></span>No active alarms</span></p>`;
  const pc=p=>p==="Critical"?"crit":p==="Severe"?"warn":"";
  return `<div class="tbl-wrap"><table><thead><tr><th>Time</th><th>Source</th><th>Alarm</th><th>Level</th>${compact?"":"<th>State</th><th></th>"}</tr></thead><tbody>${list.map(a=>`<tr><td>${hhmm(a.t)}</td><td>${esc(a.src)}</td><td>${esc(a.text)}</td><td><span class="st"><span class="dot ${pc(a.prio)}"></span>${a.prio}</span></td>${compact?"":`<td>${a.active?"Active":"Cleared"}${a.ack?" · ack'd":""}</td><td>${a.ack?"":`<button class="btn" data-ack="${a.id}">Acknowledge</button>`}</td>`}</tr>`).join("")}</tbody></table></div>`;
}
function clearedTable(){
  if(!S.cleared.length)return `<p class="muted">No cleared alarms.</p>`;
  return `<div class="tbl-wrap"><table><thead><tr><th>Raised</th><th>Cleared</th><th>Source</th><th>Alarm</th><th>Level</th></tr></thead><tbody>${S.cleared.map(a=>`<tr><td>${dt(a.t)}</td><td>${dt(a.cleared)}</td><td>${esc(a.src)}</td><td>${esc(a.text)}</td><td>${a.prio}</td></tr>`).join("")}</tbody></table></div>`;
}
const P=(code,label,key,opts)=>({code,label,key,...opts});
const PARAMS={
  thermo:[P("r00","Cutout temperature (setpoint)","r00",{u:"°C",step:.5,min:-50,max:20}),P("r01","Differential","r01",{u:"K",step:.1,min:.1,max:20}),
    P("r02","Max. setpoint limit","r02",{u:"°C",step:.5,min:-50,max:50}),P("r03","Min. setpoint limit","r03",{u:"°C",step:.5,min:-60,max:50}),
    P("r12","Night setback enabled","r12",{sel:[[0,"No"],[1,"Yes"]]}),P("r13","Night setback offset","r13",{u:"K",step:.5,min:-10,max:10}),
    P("o30","Refrigerant","o30",{sel:REFRIGERANTS.map((r,i)=>[i,r])})],
  defrost:[P("d01","Defrost method","d01",{sel:[[0,"None"],[1,"Electric"],[2,"Hot gas"],[3,"Brine"],[4,"Off-cycle (air)"]]}),
    P("d10","Stop defrost on","d10",{sel:[[0,"Time only"],[1,"Temperature (S5)"]]}),P("d02","Defrost stop temperature","d02",{u:"°C",step:.5,min:0,max:25}),
    P("d03","Defrost interval (0 = schedule only)","d03",{u:"h",step:1,min:0,max:48}),P("d04","Max. defrost duration","d04",{u:"min",step:1,min:1,max:180}),
    P("d06","Drip-off time","d06",{u:"min",step:1,min:0,max:60}),P("d07","Fan start delay after defrost","d07",{u:"min",step:1,min:0,max:60}),
    P("d08","Fan start temperature","d08",{u:"°C",step:.5,min:-30,max:0})],
  alarm:[P("A13","High temperature alarm limit","A13",{u:"°C",step:.5,min:-50,max:50}),P("A14","Low temperature alarm limit","A14",{u:"°C",step:.5,min:-60,max:50}),
    P("A03","Alarm delay","A03",{u:"min",step:1,min:0,max:240}),P("A12","Alarm delay after defrost / pull-down","A12",{u:"min",step:1,min:0,max:240}),
    P("—","Alarm level","Aprio",{sel:["Critical","Severe","Normal","Log only"].map(x=>[x,x])})],
  fans:[P("F01","Fan mode","F01",{sel:["Continuous","Stop with valve","Pulse"].map(x=>[x,x])}),P("F04","Fan stop temperature (S5)","F04",{u:"°C",step:1,min:-30,max:50}),
    P("o85","Rail heat control","o85",{sel:[[0,"Always on"],[1,"Day/night pulse"],[2,"Dew point"]]}),P("o41","Rail heat duty, day","o41",{u:"%",step:5,min:0,max:100}),
    P("o42","Rail heat duty, night","o42",{u:"%",step:5,min:0,max:100}),P("—","Night cover","nb",{sel:["None","Night blinds"].map(x=>[x,x])})],
  general:[P("o03","Network address","o03",{step:1,min:0,max:240})],
};
function caseTab(c){
  if(route.tab==="trend")return `<div class="chart">${chart(c)}</div>`;
  const list=PARAMS[route.tab];
  const half=Math.ceil(list.length/2);
  const col=arr=>`<div>${arr.map(p=>{
    const v=c.p[p.key];
    const ctl=p.sel?`<select data-p="${p.key}">${p.sel.map(([k,l])=>`<option value="${k}" ${String(k)===String(v)?"selected":""}>${l}</option>`).join("")}</select>`
      :`<input type="number" data-p="${p.key}" value="${v}" step="${p.step}" min="${p.min}" max="${p.max}">`;
    return `<div class="row"><span class="code">${p.code}</span><span>${p.label}${p.u?` <span class="rng">(${p.min}…${p.max} ${p.u})</span>`:""}</span>${ctl}</div>`}).join("")}</div>`;
  let extra="";
  if(route.tab==="general")extra=`<p class="note">Type: ${c.type} · Connected to ${c.rack} · Case controller firmware 2.1 (simulated)</p>`;
  if(route.tab==="defrost")extra=`<p class="note">Scheduled defrost times are set under Schedules → Central defrost.</p>`;
  return `<div class="form">${col(list.slice(0,half))}${col(list.slice(half))}</div>${extra}<p class="note">Changes apply immediately and are logged in the audit trail.</p>`;
}
function chart(c){
  const h=c.hist;if(h.length<2)return "<p class='muted'>Collecting data…</p>";
  const W=900,H=300,L=44,R=12,T=12,B=28;
  const vals=h.map(x=>x[1]).concat([c.p.A13,c.p.A14]);
  let lo=Math.min(...vals)-1,hi=Math.max(...vals)+1;
  const x=i=>L+(W-L-R)*i/(h.length-1),y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
  let def="";let s=-1;
  h.forEach((p,i)=>{if(p[2]&&s<0)s=i;if((!p[2]||i===h.length-1)&&s>=0){def+=`<rect x="${x(s)}" y="${T}" width="${Math.max(2,x(i)-x(s))}" height="${H-T-B}" fill="var(--defrost)" opacity=".15"/>`;s=-1}});
  const line=h.map((p,i)=>`${i?"L":"M"}${x(i).toFixed(1)},${y(p[1]).toFixed(1)}`).join("");
  const spl=h.map((p,i)=>`${i?"L":"M"}${x(i).toFixed(1)},${y(p[3]).toFixed(1)}`).join("");
  let grid="";const stepv=(hi-lo)>20?5:(hi-lo)>8?2:1;
  for(let v=Math.ceil(lo/stepv)*stepv;v<=hi;v+=stepv)grid+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L-6}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="var(--muted)">${v}</text>`;
  let xt="";for(let i=0;i<h.length;i+=Math.ceil(h.length/8))xt+=`<text x="${x(i)}" y="${H-8}" text-anchor="middle" font-size="11" fill="var(--muted)">${hhmm(h[i][0])}</text>`;
  const lim=v=>`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--crit)" stroke-dasharray="5 4"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Temperature trend for ${esc(c.name)}">${grid}${def}${lim(c.p.A13)}${lim(c.p.A14)}
  <path d="${spl}" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="2 3"/><path d="${line}" fill="none" stroke="var(--accent)" stroke-width="2"/>${xt}</svg>
  <div class="legend"><span><i style="background:var(--accent)"></i>Product temp (°C)</span><span><i style="background:var(--muted)"></i>Effective setpoint</span><span><i style="background:var(--crit)"></i>Alarm limits</span><span><i style="background:var(--defrost);opacity:.4;height:10px"></i>Defrost</span></div>`;
}
function download(name,text){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:"text/csv"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}

/* ---------- rendering & events ---------- */
let lastHTML="";
function render(force){
  renderNav();
  const n=S.alarms.filter(a=>!a.ack).length, act=S.alarms.filter(a=>a.active).length;
  const pill=$("#alarmPill");pill.textContent=`${act} active · ${n} unack'd`;pill.classList.toggle("zero",!n);
  $("#clock").textContent="🕒 "+dt(S.t);
  // don't clobber a form the user is editing
  const ae=document.activeElement;if(!force&&ae&&$("#main").contains(ae)&&/INPUT|SELECT/.test(ae.tagName))return;
  if(!session)return;
  let html=pages[route.page]();
  if(!canEdit()&&route.page!=="help")html=`<div class="ro-note">👁 Signed in as <b>${esc(session.user)}</b> (view only). Settings are shown but cannot be changed.</div>`+html;
  if(html!==lastHTML||force){$("#main").innerHTML=html;lastHTML=html;if(!canEdit())lockMain()}
}
// view-only: disable every control in the page that changes something; navigation, tabs, trend selection and exports stay usable
const RO_OK=new Set(["csv","histcsv"]);
function lockMain(){
  $("#main").querySelectorAll("input,select,button").forEach(el=>{
    if(el.id==="histSel"||el.dataset.tab!==undefined||el.dataset.go!==undefined||RO_OK.has(el.dataset.act))return;
    el.disabled=true;el.title="View-only account";
  });
}
function signIn(u){session={user:u,role:ACCOUNTS[u].role,label:ACCOUNTS[u].label};try{sessionStorage.setItem("cs-user",u)}catch(_){}
  document.body.classList.remove("out");$("#userPill").textContent=`👤 ${u} · ${session.label}`;log(`User ${u} logged in`);lastActive=Date.now();go("dashboard")}
function signOut(why){if(!session)return;log(`User ${session.user} logged out${why?" ("+why+")":""}`);session=null;try{sessionStorage.removeItem("cs-user")}catch(_){}
  document.body.classList.add("out");$("#main").innerHTML="";lastHTML="";$("#lgPass").value="";$("#lgErr").textContent=why?"You were logged out after inactivity.":"";$("#lgUser").focus()}
let lastActive=Date.now();
["mousedown","keydown","touchstart"].forEach(ev=>document.addEventListener(ev,()=>{lastActive=Date.now()},true));
$("#loginForm").addEventListener("submit",e=>{e.preventDefault();const u=$("#lgUser").value.trim().toLowerCase(),pw=$("#lgPass").value;
  if(ACCOUNTS[u]&&ACCOUNTS[u].pass===pw)signIn(u);else{$("#lgErr").textContent="Unknown user name or wrong password.";$("#lgPass").value=""}});
$("#logoutBtn").onclick=()=>signOut();
document.addEventListener("click",e=>{
  const dm=e.target.closest("[data-demo]");if(dm){const u=dm.dataset.demo;$("#lgUser").value=u;$("#lgPass").value=ACCOUNTS[u].pass;$("#lgPass").focus();return}
  if(!session)return;
  if(!canEdit()&&e.target.closest("#main [data-ack],#main [data-addds],#main [data-delem],#main [data-deluser]")){toast("View-only account");return}
  const g=e.target.closest("[data-go]");if(g){go(g.dataset.go);return}
  const cr=e.target.closest("[data-case]");if(cr){go("case",{cid:+cr.dataset.case});return}
  const tb=e.target.closest("[data-tab]");if(tb){route.tab=tb.dataset.tab;render(true);return}
  const ak=e.target.closest("[data-ack]");if(ak){const a=S.alarms.find(x=>x.id===ak.dataset.ack);ackOne(a);render(true);return}
  const ad=e.target.closest("[data-addds]");if(ad){S.defrostSched[ad.dataset.addds].push("12:00");log("Defrost schedule: start time added");render(true);return}
  const de=e.target.closest("[data-delem]");if(de){S.emails.splice(+de.dataset.delem,1);log("Alarm e-mail recipient removed");render(true);return}
  const du=e.target.closest("[data-deluser]");if(du){const u=S.users.splice(+du.dataset.deluser,1)[0];log(`User ${u.name} deleted`);render(true);return}
  if(e.target===$("#alarmPill")){go("alarms");return}
  const act=e.target.closest("[data-act]");if(!act)return;
  if(!canEdit()&&!RO_OK.has(act.dataset.act)){toast("View-only account");return}
  const c=route.cid&&S.cases.find(x=>x.id===route.cid);
  switch(act.dataset.act){
    case"toggle":c.on=!c.on;log(`${c.name}: main switch ${c.on?"ON":"OFF"}`);break;
    case"defrost":c.defrost?stopDefrost(c,"manual"):startDefrost(c,"manual");break;
    case"ackall":S.alarms.slice().forEach(ackOne);log("All alarms acknowledged (bulk)");break;
    case"testalarm":S.alarms.unshift({id:"t"+Date.now(),cid:0,kind:"test",text:"Test alarm",src:"System",prio:"Normal",t:S.t,ack:false,active:false,cleared:S.t});log("Test alarm sent");toast("Test alarm raised (no real notification sent)");break;
    case"csv":download("cleared-alarms.csv","raised,cleared,source,alarm,level\n"+S.cleared.map(a=>[dt(a.t),dt(a.cleared),a.src,a.text,a.prio].map(v=>`"${v}"`).join(",")).join("\n"));break;
    case"histcsv":{const h=S.cases.find(x=>x.id===(route.cid||1));download("history.csv","time,temp_c,defrost,setpoint_c\n"+h.hist.map(p=>[dt(p[0]),p[1],p[2],p[3]].join(",")).join("\n"));break}
    case"addemail":S.emails.push("new-recipient@example.com");break;
    case"adduser":S.users.push({name:"new-user-"+(S.users.length+1),level:"Operator",lang:"English",expires:"2027-12-31",last:"never"});log("User added");break;
    case"restock":c.spoiled=0;c.over=0;clearA(c,"food");log(`${c.name}: spoiled stock discarded and replaced`);break;
    case"checkupd":toast("Simulation: software is up to date");break;
    case"export":download("config-export.json",JSON.stringify({cases:S.cases.map(c=>({name:c.name,p:c.p})),storeHours:S.storeHours,defrost:S.defrostSched,routing:S.routing,net:S.net},null,2));break;
    case"defall":S.cases.forEach(c=>{if(c.defrost)stopDefrost(c,"restart");startDefrost(c,"manual");c.forced=c.defrost});log("Defrost started on all cases (stop conditions overridden)");toast("Defrost started on all cases");break;
    case"stopdefall":S.cases.forEach(c=>stopDefrost(c,"manual"));log("All defrosts stopped");break;
  }
  render(true);
});
function ackOne(a){if(a.ack)return;a.ack=true;a.ackBy=session?session.user:"system";log(`Alarm acknowledged: ${a.src} · ${a.text}`);if(!a.active){S.alarms.splice(S.alarms.indexOf(a),1);S.cleared.unshift(a)}}
document.addEventListener("change",e=>{
  const t=e.target,d=t.dataset;
  const num=v=>v===""||isNaN(+v)?v:+v;
  if(!session)return;
  if(!canEdit()&&$("#main").contains(t)&&t.id!=="histSel"){toast("View-only account");render(true);return}
  if(d.p){const c=S.cases.find(x=>x.id===route.cid);let v=num(t.value);
    if(t.type==="number"){const mn=+t.min,mx=+t.max;if(v<mn||v>mx){toast(`Value must be between ${mn} and ${mx}`);t.value=c.p[d.p];return}}
    if(d.p==="r00"&&(v>c.p.r02||v<c.p.r03)){toast(`Setpoint must be within r03 (${c.p.r03}) … r02 (${c.p.r02})`);t.value=c.p.r00;return}
    log(`${c.name}: ${d.p} ${c.p[d.p]} → ${v}`);c.p[d.p]=v;toast("Saved");}
  else if(d.sh){const[i,j]=d.sh.split(":").map(Number);S.storeHours[i][j]=t.value;log(`Store hours ${S.storeHours[i][0]} updated`);toast("Saved")}
  else if(d.ds){const[g,i]=d.ds.split(":");if(t.value)S.defrostSched[g][+i]=t.value;else S.defrostSched[g].splice(+i,1);log("Defrost schedule updated");toast("Saved")}
  else if(d.lo){S.lightOffset[d.lo]=+t.value;toast("Saved")}
  else if(d.rack){const[i,k]=d.rack.split(":");S.racks[+i][k]=k==="on"?t.value==="1":+t.value;log(`${S.racks[+i].name}: ${k} → ${t.value}`);toast("Saved")}
  else if(d.rt){const[i,k]=d.rt.split(":");S.routing[+i][k]=t.type==="checkbox"?t.checked:num(t.value);log(`Alarm routing (${S.routing[+i].level}) ${k} changed`);toast("Saved")}
  else if(d.em!==undefined){S.emails[+d.em]=t.value;log("Alarm e-mail recipient changed")}
  else if(d.us){const[i,k]=d.us.split(":");S.users[+i][k]=t.value;log(`User ${S.users[+i].name}: ${k} → ${t.value}`);toast("Saved")}
  else if(d.net){S.net[d.net]=["dhcp","internet"].includes(d.net)?t.value==="1":num(t.value);log(`Network: ${d.net} changed`);toast("Saved (not applied: simulation)")}
  else if(d.sys){S.sys[d.sys]=num(t.value);toast("Saved")}
  else if(t.id==="histSel"){route.cid=+t.value}
  else if(t.id==="speed"){S.speed=+t.value;return}
  else return;
  render(true);
});
$("#menuBtn").onclick=()=>$("#nav").classList.toggle("open");
$("#themeBtn").onclick=()=>{const r=document.documentElement;const dark=r.dataset.theme?r.dataset.theme==="dark":matchMedia("(prefers-color-scheme: dark)").matches;r.dataset.theme=dark?"light":"dark";try{localStorage.setItem("cs-theme",r.dataset.theme)}catch(_){}};
try{const th=localStorage.getItem("cs-theme");if(th)document.documentElement.dataset.theme=th}catch(_){}
// main loop: one real second = S.speed simulated seconds
setInterval(()=>{const m=S.speed/60;let rem=m;while(rem>0){const d=Math.min(1,rem);step(d);rem-=d}
  if(session&&S.sys.autolog>0&&Date.now()-lastActive>S.sys.autolog*60000)signOut("auto log-off");
  render(false)},1000);
document.body.classList.add("out");
try{const u=sessionStorage.getItem("cs-user");if(u&&ACCOUNTS[u])signIn(u)}catch(_){}
if(!session){render(true);$("#lgUser").focus()}
