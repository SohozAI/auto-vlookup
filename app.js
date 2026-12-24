"use strict";
const $=id=>document.getElementById(id), bn=n=>n.toLocaleString("bn-BD");
const MAX=8;                         // how many files can be compared at once
const F=[null,null]; let R=null, cur="common", goal=null;   // goal: "common" | "uncommon"
const NAMES=["প্রথম ফাইল","দ্বিতীয় ফাইল"];
const nm=i=>i===0?"প্রথম ফাইল":i===1?"দ্বিতীয় ফাইল":"ফাইল "+bn(i+1);
const off=new Set();   // ids of output columns the user has switched off
const loadSeq=[];      // per-slot load token, so an older read never overwrites a newer one

/* ---------- normalising: what counts as "the same value" ---------- */
function norm(v){
  if(v==null) return "";
  let s=String(v).normalize("NFC").replace(/[\u200B-\u200F\u2060\uFEFF]/g,"")
    .replace(/[০-৯]/g,d=>d.charCodeAt(0)-0x9E6)
    .replace(/\u09A1\u09BC/g,"\u09DC").replace(/\u09A2\u09BC/g,"\u09DD").replace(/\u09AF\u09BC/g,"\u09DF")
    .replace(/[\s\u00A0]+/g," ").trim().replace(/^['’‘`]+/,"").trim().toLowerCase();
  if(/^\+?[\d\s-]+$/.test(s) && !/^\d{1,4}-\d{1,2}-\d{1,4}$/.test(s)) s=s.replace(/[\s+-]/g,"");
  const bd=s.match(/^(?:\+?88)?0?(1[3-9]\d{8})$/); if(bd) return bd[1];   // any Bangladeshi mobile -> its 11-digit local form without the leading 0
  if(/^\d+\.0+$/.test(s)) s=s.replace(/\.0+$/,"");
  if(/^\d+$/.test(s) && s.length>=10) s=s.replace(/^0+(?=\d)/,"");   // long numbers: Excel drops the leading zero, so ignore it; short codes keep theirs
  return s;
}
// a key value: Excel keeps only ~15 digits of a long number, so match a long id on its first 15 digits
function keynorm(v){ let s=norm(v); if(/^\d+$/.test(s)&&s.length>15) s=s.slice(0,15); return s; }
// true when two values that should be equal are not (allows for Excel's 15-digit limit on long numbers)
function differs(p,q){
  const a=norm(p), b=norm(q); if(a===b) return false;
  const lossy=[p,q].some(v=>typeof v==="number"&&v>=1e15)||/^\d{16,}$/.test(a)||/^\d{16,}$/.test(b);
  return !(lossy&&a.slice(0,15)===b.slice(0,15));
}
const clean=v=>typeof v==="string"?v.replace(/^\s*['’‘`]+(?=[\d০-৯\s]|$)/,"").trim():(v==null?"":v);

/* ---------- reading ---------- */
function grid(ws){
  const out=[]; (ws["!data"]||[]).forEach((row,i)=>{ if(!row) return;
    const a=[]; let any=false;
    for(let c=0;c<row.length;c++){ const x=row[c]; let v="";
      if(x&&x.t!=="z"&&x.v!=null) v=(x.t==="n"&&x.z&&XLSX.SSF.is_date(x.z))||x.t==="e"?(x.w||String(x.v)):x.t==="b"?String(x.v):x.v;
      if(clean(v)!=="") any=true; a.push(v); }
    if(any) out.push({r:i+1,a}); });
  return out;
}
function guessHeader(g){
  const top=g.slice(0,20), fill=x=>x.a.filter(v=>clean(v)!=="").length, mx=Math.max(0,...top.map(fill));
  const i=top.findIndex(x=>fill(x)>=mx*.7&&x.a.filter(v=>typeof v==="string"&&/[^\d০-৯\s.'-]/.test(v)).length>=fill(x)*.7);
  return Math.max(0,i);
}
function setHeader(f,h){
  f.h=h; const w=f.g.reduce((m,x)=>Math.max(m,x.a.length),0), seen={}, head=(f.g[h]||{a:[]}).a;
  f.rows=f.g.slice(h+1); f.cols=[];
  for(let c=0;c<w;c++){
    let n=String(clean(head[c])).replace(/\s+/g," ").trim();
    if(!n){ if(!f.rows.some(x=>clean(x.a[c])!=="")) continue; n="কলাম "+XLSX.utils.encode_col(c); }
    const key=norm(n)||n; if(seen[key]) n+=" ("+XLSX.utils.encode_col(c)+")"; seen[key]=1; f.cols.push({c,n});
  }
}
async function load(i,file){
  const my=(loadSeq[i]=(loadSeq[i]||0)+1);
  $("msg").textContent=""; if($("i"+i)) $("i"+i).textContent="ফাইল পড়া হচ্ছে…"; await new Promise(r=>setTimeout(r,30));
  try{
    const buf=await file.arrayBuffer(); if(my!==loadSeq[i]) return;   // a newer pick for this slot has started
    let wb;
    if(/\.(csv|txt)$/i.test(file.name)){
      const b=new Uint8Array(buf), enc=b[0]===255&&b[1]===254?"utf-16le":b[0]===254&&b[1]===255?"utf-16be":"utf-8";
      wb=XLSX.read(new TextDecoder(enc).decode(buf),{type:"string",raw:true,dense:true});
    } else wb=XLSX.read(buf,{dense:true,cellNF:true});
    const f={name:file.name,wb,sheet:null};
    f.sheet=wb.SheetNames.find(n=>grid(wb.Sheets[n]).length>1)||wb.SheetNames[0];
    f.g=grid(wb.Sheets[f.sheet]); setHeader(f,guessHeader(f.g));
    if(my!==loadSeq[i]) return; F[i]=f;
  }catch(e){ console.error(e); if(my!==loadSeq[i]) return; F[i]=null;
    $("msg").textContent=/password|encrypt/i.test(e.message)?"ফাইলটিতে পাসওয়ার্ড দেওয়া আছে। পাসওয়ার্ড তুলে আবার নির্বাচন করুন।":"ফাইলটি পড়া যায়নি। এক্সেল বা সিএসভি ফাইল নির্বাচন করুন।"; }
  refresh();
}
function opt(sel,v,t){const o=document.createElement("option");o.value=v;o.textContent=t;sel.append(o);}
function el(t,txt){const e=document.createElement(t);if(txt!=null)e.textContent=txt;return e;}

/* ---------- file slots ---------- */
function slots(){
  const host=$("files"), ready=document.body.classList.contains("ready"); host.textContent="";
  F.forEach((f,i)=>{
    if(ready&&!f) return;                    // in the title bar, show only the files that are loaded
    const d=el("div"); d.className="drop"; d.id="d"+i; if(f) d.classList.add("ok");
    const h=el("h3",nm(i)), inf=el("div"); inf.className="info"; inf.id="i"+i;
    const b=el("button"); b.id="b"+i; b.textContent=f?"বদলান":"ফাইল নির্বাচন করুন";
    const inp=el("input"); inp.type="file"; inp.id="f"+i; inp.accept=".xlsx,.xls,.xlsm,.xlsb,.csv,.ods"; inp.hidden=true;
    d.append(h,inf,b,inp);
    if(!ready&&F.length>2){ const rm=el("button","বাদ"); rm.className="rmf"; rm.title=nm(i)+" বাদ দিন";
      rm.onclick=e=>{e.stopPropagation();F.splice(i,1);loadSeq.splice(i,1);job++;refresh();}; d.append(rm); }
    host.append(d); wireSlot(i);
  });
  if(ready){ if(F.length<MAX){ const a=el("button","+ ফাইল"); a.id="addf2"; a.onclick=()=>{F.push(null);refresh();}; host.append(a); } return; }
  if(F.length<MAX){ const a=el("button","+ আরও ফাইল যোগ করুন"); a.id="addf"; a.onclick=()=>{F.push(null);refresh();}; host.append(a); }
  if(F.filter(Boolean).length>=2 && !F.every(Boolean)){   // enough files chosen, but an added slot is still empty
    const g=el("button","ফলাফল দেখুন"); g.id="go"; g.className="main";
    g.onclick=()=>{F.splice(0,F.length,...F.filter(Boolean));refresh();}; host.append(g); }
}
function wireSlot(i){
  const d=$("d"+i), f=$("f"+i); if(!d||!f) return;
  d.onclick=e=>{ if(e.target!==f&&!e.target.classList.contains("rmf")) f.click(); };
  f.onchange=()=>{ take(f.files,i); f.value=""; };
  d.ondragover=e=>{e.preventDefault();d.classList.add("over");}; d.ondragleave=()=>d.classList.remove("over");
  d.ondrop=e=>{e.preventDefault();e.stopPropagation();d.classList.remove("over");take(e.dataTransfer.files,i);};
}
function info(i){   // filename line in the slot + this file's sheet / header-row options in the side panel
  const f=F[i], inf=$("i"+i); if(inf){ inf.textContent="";
    if(f){ const b=el("b",f.name); b.title=f.name; inf.append(b,el("span",`${bn(f.rows.length)}টি তথ্য`+(f.wb.SheetNames.length>1?`, শিট: ${f.sheet}`:""))); } }
  if(!f) return;
  const o=el("div"); o.className="fopt"; o.append(el("b",nm(i)));
  if(f.wb.SheetNames.length>1){ const l=el("label","শিট "), s=el("select"); f.wb.SheetNames.forEach(n=>opt(s,n,n)); s.value=f.sheet;
    s.onchange=()=>{f.sheet=s.value;f.g=grid(f.wb.Sheets[f.sheet]);setHeader(f,guessHeader(f.g));refresh();}; l.append(s); o.append(l); }
  const l=el("label","কলামের নাম কত নম্বর সারিতে আছে "), s=el("select");
  f.g.slice(0,20).forEach((x,k)=>opt(s,k,bn(x.r))); s.value=f.h; s.onchange=()=>{setHeader(f,+s.value);refresh();}; l.append(s); o.append(l);
  $("fopts").append(o);
}
function refresh(){
  flt.clear(); closePop(); off.clear(); off.add("row");
  const filled=F.filter(Boolean), ready=filled.length>=2&&F.every(Boolean);   // every slot filled, so an added-but-empty slot keeps the chooser open
  document.body.classList.toggle("ready",ready);
  slots(); $("fopts").textContent=""; F.forEach((f,i)=>info(i));
  R=null; $("s3").hidden=true; $("goal").hidden=true;
  $("work").hidden=!ready; $("open").hidden=ready; $("reset").hidden=!ready;
  if(ready) $("head").insertBefore($("files"),$("reset")); else $("tip").before($("files"));   // chosen files move up into the title bar
  if(!ready){ const e=F.findIndex(x=>!x); if(e>=0&&$("b"+e)) $("b"+e).classList.add("main"); panel(false); }
  $("pairs").textContent="";
  if(filled.some(f=>!f.rows.length)){ $("msg").textContent=ready?"কোনো ফাইলে তথ্য পাওয়া যায়নি। অন্য ফাইল দিন, অথবা ডান পাশ থেকে অন্য শিট নির্বাচন করুন।":"ফাইলে কোনো তথ্য পাওয়া যায়নি। অন্য ফাইল দিন।"; if(ready){ panel(true); $("set").open=true; } }
  const okcols=ready&&filled.every(f=>f.rows.length&&f.cols.length);
  if(okcols){ const m=recall();
    if(m){ off.clear(); m.off.forEach(x=>off.add(x)); m.parts.forEach(p=>addPart(p)); setMode(m.mode); goal=["common","uncommon"].includes(m.goal)?m.goal:null; }
    else { goal=null; addPart(guessKeys()); }
    run(); }
}
const setMode=v=>{const r=document.querySelector(`[name=m][value="${v==="any"?"any":"all"}"]`); if(r) r.checked=true;};

/* ---------- key suggestion ---------- */
function profile(f){ return f.cols.map(({c,n})=>{
  const v=[]; f.rows.forEach(x=>{const k=norm(x.a[c]); if(k) v.push(k);}); const set=new Set(v);
  const serial=/^(ক্রমিক|ক্রম|ক্রঃ|ক্র\.|sl\b|s\/n|serial|#)/i.test(n)||(v.length>1&&+v[0]<10&&v.slice(0,50).every((x,i)=>+x===+v[0]+i));
  return {c,n,set,serial,u:v.length?(set.size/v.length)*(v.length/f.rows.length):0}; }); }
function suggest(A,B){   // the column the two files most likely share as a key
  const prof=[profile(A),profile(B)];
  let best=[-1,A.cols[0].c,B.cols[0].c];
  for(const a of prof[0]) for(const b of prof[1]){
    if(a.serial||b.serial) continue;
    const [s,l]=a.set.size<b.set.size?[a.set,b.set]:[b.set,a.set]; let hit=0,n=0;
    for(const x of s){ if(n++>=1000) break; if(l.has(x)) hit++; }
    const same=norm(a.n)===norm(b.n);
    const id=rx("এম ?আই ?এস|জাতীয় পরিচয়|এনআইডি|জন্ম নিবন্ধন|আইডি|mis|nid|national id|\\bid\\b");
    const sc=(n?hit/n:0)*a.u*b.u+(same?.15*a.u*b.u:0)+(id.test(norm(a.n))&&id.test(norm(b.n))&&(same||hit)?.3*a.u*b.u:0);
    if(sc>best[0]+1e-9) best=[sc,a.c,b.c];
  }
  return [best[1],best[2]];
}
function guessKey(f){   // one file's own best key column
  let best=[-1,f.cols[0].c];
  for(const p of profile(f)){ if(p.serial) continue;
    const id=rx("এম ?আই ?এস|জাতীয় পরিচয়|এনআইডি|আইডি|mis|nid|\\bid\\b").test(norm(p.n));
    const sc=p.u+(id?.3:0); if(sc>best[0]) best=[sc,p.c]; }
  return best[1];
}
function guessKeys(){   // a key column for every file (strings, to seed the selects)
  const filled=F.filter(Boolean);
  if(filled.length===2){ const g=suggest(filled[0],filled[1]); return [String(g[0]),String(g[1])]; }
  const g0=guessKey(filled[0]), n0=norm(filled[0].cols.find(c=>c.c===g0).n);
  return filled.map((f,i)=>{ if(i===0) return String(g0); const m=f.cols.find(c=>norm(c.n)===n0); return String(m?m.c:guessKey(f)); });
}
function addPart(vals){
  const filled=F.filter(Boolean), d=el("div"); d.className="pair";
  const sels=filled.map((f,i)=>{ const wrap=el("div"); wrap.className="kf";
    const q=el("select"); q.setAttribute("aria-label",nm(i)+"ের কলাম");
    if(vals==null) opt(q,"","নির্বাচন করুন"); f.cols.forEach(k=>opt(q,k.c,k.n));
    if(vals&&vals[i]!=null&&vals[i]!=="") q.value=String(vals[i]);
    wrap.append(el("span",nm(i)),q); d.append(wrap); return q; });
  const pick=i=>()=>{ // picking file i fills the same-named, still-empty column on the other files
    const col=filled[i].cols.find(k=>String(k.c)===sels[i].value);
    if(col) sels.forEach((s,j)=>{ if(j!==i&&(i===0||s.value==="")){ const m=filled[j].cols.find(z=>norm(z.n)===norm(col.n)); if(m) s.value=String(m.c); } });
    run(); remember(); };
  sels.forEach((s,i)=>s.onchange=pick(i));
  const rm=el("button","বাদ দিন"); rm.className="rmp"; rm.onclick=()=>{d.remove();partUI();run();remember();};
  d.append(rm); $("pairs").append(d); partUI();
}
function partUI(){ const n=$("pairs").children.length, two=F.filter(Boolean).length===2;
  $("modes").hidden=!two||n<2; [...$("pairs").children].forEach(d=>{const r=d.querySelector(".rmp"); if(r) r.hidden=n<2;});
  $("swap").hidden=!two; }

/*CHECKS*/
/* ---------- comparison: two files ---------- */
function compare2(A,B,pairs,mode){
  const keys=(f,s)=>f.rows.map(x=>{const v=pairs.map(p=>keynorm(x.a[p[s]]));
    return mode==="any"?v.map((k,i)=>k&&i+"|"+k).filter(Boolean):v.every(Boolean)?[JSON.stringify(v)]:[];});
  const K=[keys(A,0),keys(B,1)];
  const idx=K.map(ks=>{const m=new Map();ks.forEach((l,i)=>l.forEach(k=>{const a=m.get(k);a?a.push(i):m.set(k,[i]);}));return m;});
  const find=(l,m)=>{for(const k of l){const h=m.get(k);if(h)return h;}return null;};
  const res={added:[],removed:[],both:[],changed:[],blank:[],dup:[]};
  const pm=new Map(pairs.map(p=>[p[1],p[0]])), byName=new Map(A.cols.map(k=>[norm(k.n),k.c]));
  const common=B.cols.map(k=>({n:k.n,b:k.c,a:pm.has(k.c)?pm.get(k.c):byName.get(norm(k.n))})).filter(k=>k.a!=null);
  const best=(cands,x)=>cands.length<2?cands[0]:cands.reduce((p,j)=>{const d=common.reduce((s,k)=>s+(differs(A.rows[j].a[k.a],x.a[k.b])?1:0),0);return d<p.d?{j,d}:p;},{j:cands[0],d:1e9}).j;
  B.rows.forEach((x,i)=>{
    if(!K[1][i].length) return res.blank.push([1,x]);
    const h=find(K[1][i],idx[0]); if(!h) return res.added.push(x);
    const y=A.rows[best(h,x)]; res.both.push([x,y]);
    for(const k of common) if(differs(y.a[k.a],x.a[k.b])) res.changed.push([x,k.n,y.a[k.a],x.a[k.b]]);
  });
  A.rows.forEach((x,i)=>{ if(!K[0][i].length) res.blank.push([0,x]); else if(!find(K[0][i],idx[1])) res.removed.push(x); });
  [A,B].forEach((f,s)=>{const seen=new Set(); idx[s].forEach(l=>{ if(l.length>1) l.forEach(i=>{if(!seen.has(i)){seen.add(i);res.dup.push([s,f.rows[i]]);}}); });});
  const kc=pairs.map(p=>p[1]), extra=A.cols.filter(k=>!common.some(q=>q.a===k.c));
  const nameCol=B.cols.find(k=>/^(নাম|name|উপকারভোগীর নাম)/i.test(k.n)&&!kc.includes(k.c));
  const rowCol={id:"row",n:"ফাইলের সারি নম্বর",get:(s,x)=>x.r};
  const bc=B.cols.map(k=>{const q=common.find(q=>q.b===k.c); return {id:"b"+k.c,n:k.n,c:k.c,get:(s,x)=>s?clean(x.a[k.c]):q?clean(x.a[q.a]):""};});
  const ac=extra.map(k=>({id:"a"+k.c,n:k.n,get:(s,x,y)=>s?(y?clean(y.a[k.c]):""):clean(x.a[k.c])}));
  const which={id:"which",n:"কোন ফাইলে আছে",get:s=>nm(s)}, fx=(n,i,cls)=>({n,cls,get:(s,x,y,e)=>clean(e[i])});
  const only1=res.removed.map(x=>[0,x]), only2=res.added.map(x=>[1,x]);
  const main=bc.filter(k=>kc.includes(k.c)||(nameCol&&k.c===nameCol.c)), rest=bc.filter(k=>!main.includes(k));
  const inA=new Set(common.map(q=>"b"+q.b));
  const rp=rolePairs(A,B), pool=s=>res.blank.filter(q=>q[0]===s).map(q=>q[1]);
  const near=nearPairs([...res.removed,...pool(0)],[...res.added,...pool(1)],rp,!!rp.name&&pairs.some(p=>p[1]===rp.name[1]));
  const side=[], put=(ca,cb)=>{ if(side.some(z=>z.id==="b"+cb)) return; const n=B.cols.find(k=>k.c===cb).n, cls=(s,x,y)=>differs(x.a[cb],y.a[ca])?1:0;
    side.push({side:1,id:"b"+cb,n:n+" (পুরনো তালিকায়)",get:(s,x,y)=>clean(y.a[ca]),cls:(...q)=>cls(...q)?"old":""},{side:1,id:"b"+cb,n:n+" (নতুন তালিকায়)",get:(s,x)=>clean(x.a[cb]),cls:(...q)=>cls(...q)?"new":""}); };
  for(const r of ["name","father","mother","spouse","nid","mobile","account","dob"]) if(rp[r]) put(...rp[r]); pairs.forEach(p=>put(...p));
  return {n:[A.rows.length,B.rows.length],changedRows:new Set(res.changed.map(c=>c[0])).size,
    main:["both","added","removed"], choose:[...bc,...ac,which,rowCol], t:{
    both:{title:"দুই তালিকায় আছে",cols:[rowCol,...bc,...ac],rows:res.both.map(([x,y])=>[1,x,y])},
    added:{title:"নতুন যুক্ত হয়েছে",cols:[rowCol,...bc],rows:only2},
    removed:{title:"বাদ পড়েছে",cols:[rowCol,...bc.filter(k=>inA.has(k.id)),...ac],rows:only1},
    changed:{title:"তথ্য পরিবর্তিত",cols:[rowCol,...main,fx("যে তথ্য আলাদা",0),fx("পুরনো তালিকায়",1,"old"),fx("নতুন তালিকায়",2,"new"),...rest],rows:res.changed.map(([x,...e])=>[1,x,null,e])},
    near:{title:"সম্ভবত একই",cols:[fx("কী কী মিলেছে",0),...side,...bc.filter(k=>!side.some(z=>z.id===k.id)),...ac],rows:near},
    dup:{title:"একই তালিকায় বারবার",cols:[which,rowCol,...bc,...ac],rows:res.dup},
    blank:{title:"মেলানো যায়নি",cols:[which,rowCol,...bc,...ac],rows:res.blank}}};
}
/* ---------- comparison: three or more files (common / uncommon across all of them) ---------- */
function compareN(fs,parts){
  const N=fs.length;
  const K=fs.map((f,fi)=>f.rows.map(x=>{const v=parts.map(p=>keynorm(x.a[p[fi]])); return v.every(k=>k!=="")?JSON.stringify(v):"";}));
  const pres=new Map();   // key -> {files:Set, rep:[fi,ri], byFile:Map(fi->[ri])}
  fs.forEach((f,fi)=>K[fi].forEach((k,ri)=>{ if(!k) return;
    let e=pres.get(k); if(!e){e={files:new Set(),rep:[fi,ri],byFile:new Map()};pres.set(k,e);}
    e.files.add(fi); let l=e.byFile.get(fi); if(!l){l=[];e.byFile.set(fi,l);} l.push(ri); }));
  const cmaps=fs.map(f=>new Map(f.cols.map(c=>[norm(c.n),c.c])));
  const uni=[], ukey=new Set(); fs.forEach(f=>f.cols.forEach(c=>{const nk=norm(c.n); if(!ukey.has(nk)){ukey.add(nk);uni.push({nk,n:c.n});}}));
  const rec=(fi,ri,files)=>({fi,ri,row:fs[fi].rows[ri],files});
  const common=[], uncommon=[], only=fs.map(()=>[]), dup=[], blank=[];
  pres.forEach(e=>{ const files=[...e.files].sort((a,b)=>a-b), o=[rec(e.rep[0],e.rep[1],files)];
    if(e.files.size===N) common.push(o); else { uncommon.push(o); if(e.files.size===1) only[files[0]].push(o); }
    e.byFile.forEach((l,fi)=>{ if(l.length>1) l.forEach(ri=>dup.push([rec(fi,ri,files)])); }); });
  fs.forEach((f,fi)=>K[fi].forEach((k,ri)=>{ if(!k) blank.push([rec(fi,ri,[fi])]); }));
  const rowCol={id:"row",n:"ফাইলের সারি নম্বর",get:o=>o.row.r};
  const srcCol={id:"src",n:"কোন ফাইল থেকে",get:o=>nm(o.fi)};
  const whichCol={id:"which",n:"কোন কোন ফাইলে আছে",get:o=>o.files.map(i=>nm(i)).join(", ")};
  const valCols=uni.map((u,idx)=>({id:"c"+idx,n:u.n,get:o=>{const c=cmaps[o.fi].get(u.nk); return c==null?"":clean(o.row.a[c]);}}));
  const t={
    common:{title:"সব ফাইলে আছে",desc:"এই তথ্যগুলো প্রতিটি ফাইলেই আছে।",cols:[rowCol,...valCols],rows:common},
    uncommon:{title:"কোনো একটিতে নেই",desc:"এই তথ্যগুলো অন্তত একটি ফাইলে নেই। ‘কোন কোন ফাইলে আছে’ কলামে দেখুন কোথায় আছে।",cols:[whichCol,rowCol,srcCol,...valCols],rows:uncommon}};
  fs.forEach((f,fi)=>{ t["only"+fi]={title:"শুধু "+nm(fi)+"-এ",desc:"এই তথ্যগুলো শুধু "+nm(fi)+"-এ আছে, অন্য কোনো ফাইলে নেই।",cols:[rowCol,...valCols],rows:only[fi]}; });
  t.dup={title:"একই ফাইলে একের বেশি বার",desc:"একই ফাইলে একই তথ্য একের বেশি বার আছে।",cols:[whichCol,rowCol,srcCol,...valCols],rows:dup};
  t.blank={title:"মেলানোর ঘর ফাঁকা",desc:"যে কলাম ধরে মেলানো হয়েছে, এই সারিগুলোর সেই ঘর ফাঁকা।",cols:[rowCol,srcCol,...valCols],rows:blank};
  return {n:fs.map(f=>f.rows.length),main:["common","uncommon"],choose:[rowCol,srcCol,whichCol,...valCols],t};
}
const shown=t=>t.cols.filter(c=>!c.id||!off.has(c.id)), cells=(cs,r)=>cs.map(c=>c.get(...r));
function columns(){
  const L=$("clist"); L.textContent="";
  R.choose.forEach(c=>{ const l=el("label"), i=el("input"); i.type="checkbox"; i.checked=!off.has(c.id);
    i.onchange=()=>{i.checked?off.delete(c.id):off.add(c.id);counted();remember();}; l.append(i,c.n); L.append(l); });
  counted(false);
}
function counted(draw=true){
  const n=R.choose.filter(c=>!off.has(c.id)).length; $("bc").textContent=`কলাম নির্বাচন (${bn(n)})`;
  if(draw) render();
}

/* ---------- the "what do you want to do" step ---------- */
const targetTab=g=>g==="common"?(R&&R.t.common?"common":"both"):(R&&R.t.uncommon?"uncommon":"added");
function buildGoal(){
  const G=$("goal"); G.textContent=""; const two=!R.t.common;
  G.append(el("h2","কী করতে চান?"), el("p","এরপর আপনি চাইলে অন্য তালিকাও দেখতে পারবেন।"));
  const wrap=el("div"); wrap.className="goals";
  const cm=k=>people(k,rowsOf(k));
  const btn=(g,title,sub,cnt)=>{ const b=el("button"); b.className="goalbtn";
    b.append(el("b",title),el("span",sub),el("i",bn(cnt)+"টি"));
    b.onclick=()=>{goal=g;remember();gate();}; return b; };
  if(two) wrap.append(
    btn("common","দুই তালিকায় আছে","দুই তালিকায় যে তথ্যগুলো একসঙ্গে আছে, সেগুলো দেখুন",cm("both")),
    btn("uncommon","নতুন ও বাদ পড়েছে","নতুন যুক্ত হওয়া ও বাদ পড়া তথ্যগুলো দেখুন",cm("added")+cm("removed")));
  else wrap.append(
    btn("common","সব ফাইলে আছে","সব ফাইলে যে তথ্যগুলো একসঙ্গে আছে, সেগুলো দেখুন",cm("common")),
    btn("uncommon","কোনো একটিতে নেই","কোনো না কোনো ফাইলে যে তথ্যগুলো নেই, সেগুলো দেখুন",cm("uncommon")));
  G.append(wrap);
}
function gate(){
  if(!R){ $("goal").hidden=true; $("s3").hidden=true; return; }
  if(goal){ $("goal").hidden=true; $("s3").hidden=false; cur=targetTab(goal); closePop(); render(); }
  else { $("s3").hidden=true; buildGoal(); $("goal").hidden=false; }
}

let job=0;
async function run(){
  const me=++job, filled=F.filter(Boolean);
  const parts=[...$("pairs").children].map(d=>[...d.querySelectorAll("select")].map(s=>s.value)).filter(p=>p.every(v=>v!==""));
  $("msg").textContent=""; if(filled.length<2||!parts.length){ R=null; gate(); return; }
  const mode=filled.length===2?((document.querySelector("[name=m]:checked")||{}).value||"all"):"all";
  $("busy").hidden=false; await new Promise(r=>setTimeout(r,30)); if(me!==job) return;
  try{
    const P=parts.map(p=>p.map(v=>+v));
    R=filled.length===2?compare2(filled[0],filled[1],P,mode):compareN(filled,P);
    const ov=R.t.common||R.t.both;
    if(ov&&!ov.rows.length){ $("msg").textContent="ফাইলগুলোর একটি তথ্যও একসঙ্গে মিলল না। কোন কলাম ধরে মিলবে, সেটি ঠিক আছে কি না ডান পাশ থেকে দেখুন।"; panel(true); $("set").open=true; }
    cur=goal?targetTab(goal):R.main[0]; closePop(); columns(); $("q").value=""; gate();
  }catch(e){ console.error(e); R=null; gate(); $("msg").textContent="ফাইলগুলো মেলানো যায়নি। ফাইলগুলো আবার দিন।"; }
  finally{ $("busy").hidden=true; }
}
const DESC={uncommon:"এগুলো অন্তত একটি ফাইলে নেই।",removed:"এগুলো পুরনো তালিকায় ছিল, নতুন তালিকায় নেই।",added:"এগুলো নতুন তালিকায় যুক্ত হয়েছে, পুরনো তালিকায় ছিল না।",both:"এগুলো দুই তালিকায়ই আছে।",
  changed:"এগুলো দুই তালিকায়ই আছে, তবে কিছু তথ্য এক নয়।",near:"দুই তালিকায় পুরো মেলেনি, তবে একই ব্যক্তি হতে পারে। দেখে নিশ্চিত হোন।",dup:"একই তালিকায় একের বেশি বার আছে।",blank:"যে কলাম ধরে মেলানো হয়েছে, এগুলোর সেই ঘর ফাঁকা।"};
function render(){
  const T=$("tabs"), z=R.t, main=R.main; T.textContent="";
  const count=k=>bn(people(k,rowsOf(k))), more=$("other");
  for(const k of main){ const b=el("button"); b.append(el("span",z[k].title),el("b",count(k)));
    b.setAttribute("aria-pressed",k===cur); b.onclick=()=>{cur=k;closePop();render();T.children[main.indexOf(k)].focus();}; T.append(b); }
  const rest=Object.keys(z).filter(k=>!main.includes(k)&&z[k].rows.length); more.textContent=""; more.hidden=!rest.length;
  opt(more,"","আরও দেখুন"); more.options[0].hidden=true; rest.forEach(k=>opt(more,k,`${z[k].title} (${count(k)})`));
  more.value=main.includes(cur)?"":cur; more.classList.toggle("on",!!more.value);
  const dd=z[cur].desc!=null?z[cur].desc:(DESC[cur]||"");
  $("desc").textContent=dd; $("desc").hidden=z[cur].desc!=null?!dd:main.includes(cur);
  $("dlall").disabled=R.choose.every(c=>off.has(c.id)); filterBar(); table();
}
/* ---------- grid: draws only the rows on screen, so lists of any length scroll smoothly ---------- */
const ROW=30, pen=document.createElement("canvas").getContext("2d"); let G=null;
function table(){
  const t=R.t[cur], w=$("tw"), q=norm($("q").value), cs=shown(t), left=w.scrollLeft, D=$("dl1"); G=null; w.textContent=""; $("more").textContent=""; w.scrollTop=0;
  D.textContent="এক্সেলে ডাউনলোড করুন"; D.disabled=true;
  if(R.choose.every(c=>off.has(c.id))) return w.append(el("p","অন্তত একটি কলাম নির্বাচন করুন।"));
  if(!cs.some(c=>c.id)) return w.append(el("p","নির্বাচিত কলামগুলো এই তালিকায় নেই।"));
  const rows=rowsOf(cur,q);
  if(rows.length!==t.rows.length) D.textContent=`এক্সেলে ডাউনলোড করুন (${bn(rows.length)})`;
  if(q) $("more").textContent=`খুঁজে পাওয়া গেছে ${bn(rows.length)}টি`;
  if(!rows.length) return w.append(el("p",t.rows.length?"এই তালিকায় খুঁজে পাওয়া যায়নি।":"এই তালিকায় কোনো তথ্য নেই।"));
  D.disabled=false;
  const tb=el("table"), cg=el("colgroup"), h=el("tr"), th=el("thead"), bd=el("tbody"), sample=rows.slice(0,150).map(r=>cells(cs,r)); let sum=0;
  cs.forEach((c,i)=>{ pen.font='700 16px KalpurushE,"Times New Roman"'; let m=pen.measureText(c.n).width; pen.font='16px KalpurushE,"Times New Roman"';
    for(const r of sample) m=Math.max(m,pen.measureText(String(r[i])).width);
    const x=el("col"), px=Math.ceil(Math.min(340,Math.max(70,m+30))); x.style.width=px+"px"; sum+=px; cg.append(x); const e=el("th"), u=el("button"), key=fkey(c,cur); e.scope="col"; u.title=c.n; u.dataset.k=key; u.append(el("span",c.n)); u.onclick=ev=>{ev.stopPropagation();openPop(c,u);}; e.classList.toggle("on",flt.has(key)); e.append(u); h.append(e); });
  tb.style.width=sum+"px"; th.append(h); tb.append(cg,th,bd); w.append(tb); G={rows,cs,bd,from:-1,to:-1}; w.scrollLeft=left; draw();
}
function draw(){
  if(!G) return; const w=$("tw"), n=G.rows.length, a=Math.max(0,Math.floor(w.scrollTop/ROW)-15), b=Math.min(n,a+Math.ceil((w.clientHeight||900)/ROW)+30);
  if(a===G.from&&b===G.to) return; G.from=a; G.to=b;
  const f=document.createDocumentFragment(), gap=k=>{const tr=el("tr"), d=el("td"); tr.className="gap"; d.colSpan=G.cs.length; d.style.height=k*ROW+"px"; tr.append(d); f.append(tr);};
  if(a) gap(a);
  for(let i=a;i<b;i++){ const tr=el("tr"); cells(G.cs,G.rows[i]).forEach((v,k)=>{const d=el("td",v); const u=G.cs[k].cls; if(u) d.className=typeof u==="function"?u(...G.rows[i]):u; if(String(v).length>30) d.title=v; tr.append(d);}); f.append(tr); }
  if(b<n) gap(n-b); G.bd.replaceChildren(f);
}
$("tw").addEventListener("scroll",()=>requestAnimationFrame(draw),{passive:true}); addEventListener("resize",draw);
function save(ks,name){
  try{
    const wb=XLSX.utils.book_new(), q=norm($("q").value); let trimmed=false;
    for(const k of ks){ const t=R.t[k], cs=shown(t); if(!cs.some(c=>c.id)) continue;
      const head=cs.map(c=>c.n); let rows=rowsOf(k,q).map(r=>cells(cs,r).map(v=>{ if(typeof v==="string"&&v.length>32767){trimmed=true; return v.slice(0,32767);} return v==null?"":v; }));
      if(rows.length>1048575){ trimmed=true; rows=rows.slice(0,1048575); }
      const ws=XLSX.utils.aoa_to_sheet([head,...rows]);
      ws["!cols"]=head.map((h,c)=>({wch:Math.min(45,Math.max(10,String(h).length+2,...rows.slice(0,300).map(r=>String(r[c]??"").length+2)))}));
      for(const a in ws) if(a[0]!=="!"&&ws[a].t==="n"&&ws[a].v>=1e10) ws[a].z="0";
      ws["!autofilter"]={ref:ws["!ref"]}; XLSX.utils.book_append_sheet(wb,ws,t.title); }
    if(!wb.SheetNames.length){ $("msg").textContent="ডাউনলোড করার মতো কোনো কলাম নির্বাচন করা নেই।"; return; }
    const d=new Date(), p=n=>String(n).padStart(2,"0");
    XLSX.writeFile(wb,`${name}_${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}.xlsx`,{compression:true});
    if(trimmed) $("msg").textContent="তথ্য এক্সেলের সর্বোচ্চ সীমা ছাড়িয়ে যাওয়ায় কিছু অংশ বাদ দিয়ে সেভ করা হয়েছে। প্রয়োজনে ফিল্টার দিয়ে ছোট করে আবার ডাউনলোড করুন।";
  }catch(e){ console.error(e); $("msg").textContent="ফাইলটি সেভ করা যায়নি। তালিকা অনেক বড় হলে ফিল্টার দিয়ে ছোট করে আবার চেষ্টা করুন।"; }
}
async function take(files,i){
  files=[...files].filter(Boolean); if(!files.length) return;
  if(files.length>1){ files.sort((p,q)=>p.lastModified-q.lastModified);   // older file becomes the earlier list
    for(let k=0;k<files.length;k++){ const idx=i+k; while(idx>=F.length&&F.length<MAX) F.push(null);
      if(idx<F.length) await load(idx,files[k]); } }
  else await load(i,files[0]);
}
document.addEventListener("dragover",e=>e.preventDefault());
document.addEventListener("drop",e=>{e.preventDefault(); const i=F.findIndex(x=>!x); take(e.dataTransfer.files,i<0?F.length:i);});
$("swap").onclick=()=>{F.reverse();$("msg").textContent="";refresh();}; $("add").onclick=()=>addPart();
$("back").onclick=()=>{goal=null;remember();gate();};
$("reset").onclick=()=>{job++;F.length=0;F.push(null,null);loadSeq.length=0;goal=null;$("msg").textContent="";$("busy").hidden=true;$("set").open=false;panel(false);setMode("all");refresh();};
document.querySelectorAll("[name=m]").forEach(r=>r.onchange=()=>{run();remember();});
let qt; $("q").oninput=()=>{clearTimeout(qt);qt=setTimeout(table,200);};
$("dl1").onclick=()=>save([cur],R.t[cur].title.replace(/ /g,"_")); $("dlall").onclick=()=>save(Object.keys(R.t),"অটো_ভি-লুকআপ_ফলাফল");
$("call").onclick=()=>{off.clear();columns();render();remember();}; $("cnone").onclick=()=>{R.choose.forEach(c=>off.add(c.id));columns();render();remember();};
function panel(on){ $("side").hidden=!on; $("bc").setAttribute("aria-expanded",on); draw(); }
$("bc").onclick=()=>panel($("side").hidden); $("shut").onclick=()=>{panel(false);$("bc").focus();};
$("other").onchange=e=>{cur=e.target.value;closePop();render();};
addEventListener("keydown",e=>{if(e.key==="Escape"&&popKey!==null){ const k=popKey; closePop(); focusHead(k); return; }
  if(e.key==="Escape"&&!$("side").hidden&&e.target.id!=="q") panel(false);});
document.addEventListener("mousedown",e=>{if(popKey!==null&&!$("pop").contains(e.target)&&!e.target.closest("th button")) closePop();});
$("tw").addEventListener("scroll",()=>{if(popKey!==null&&$("tw").scrollTop>0) closePop();},{passive:true});

/* ---------- remembers choices (column names only, never any data from the files) ---------- */
function remember(){
  const filled=F.filter(Boolean); if(filled.length<2) return; const k=sign(), m=memory().filter(x=>x.k!==k);
  const parts=[...$("pairs").children].map(d=>[...d.querySelectorAll("select")].map(s=>s.value)).filter(p=>p.every(v=>v!==""));
  if(!parts.length) return;
  m.unshift({k,off:[...off],parts,mode:(document.querySelector("[name=m]:checked")||{}).value||"all",goal});
  try{localStorage.setItem("choices",JSON.stringify(m.slice(0,30)));}catch(e){}
}
function recall(){
  const m=memory().find(x=>x.k===sign());
  if(!m||!Array.isArray(m.off)||!Array.isArray(m.parts)||!m.parts.length) return null;
  if(!m.parts.every(p=>Array.isArray(p)&&p.length&&p.every(v=>typeof v==="string"))) return null;
  if(m.mode&&!["all","any"].includes(m.mode)) return null;
  return m;
}
refresh();
