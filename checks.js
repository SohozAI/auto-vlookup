/* ---------- which column holds what ---------- */
const rx=s=>new RegExp(s.normalize("NFC").replace(/\u09A1\u09BC/g,"\u09DC").replace(/\u09A2\u09BC/g,"\u09DD").replace(/\u09AF\u09BC/g,"\u09DF"),"i");
const REL="পিতা|পিতার|বাবা|মাতা|মায়ের|স্বামী|স্ত্রী|father|mother|husband|spouse|wife";
const ROLES={
  nid:{t:"জাতীয় পরিচয়পত্র",is:rx("জাতীয় পরিচয়|এনআইডি|(^|[^a-z])nid([^a-z]|$)|national id"),not:rx(REL+"|status|স্ট্যাটাস")},
  mobile:{t:"মোবাইল",is:rx("মোবাইল|ফোন|mobile|phone|msisdn"),not:rx("ব্যাংক|bank|operator|অপারেটর")},
  account:{t:"হিসাব নম্বর",is:rx("একাউন্ট|অ্যাকাউন্ট|এ্যাকাউন্ট|হিসাব ?(নং|নম্বর|নাম্বার)|account|a/c"),not:rx("নাম(?!্বার)|name|type|ধরন")},
  dob:{t:"জন্ম তারিখ",is:rx("জন্ম ?তারিখ|date of birth|birth ?date|(^|[^a-z])dob([^a-z]|$)"),not:rx(REL)},
  father:{t:"পিতার নাম",is:rx("পিতা|বাবা|father"),not:rx("এনআইডি|পরিচয়|nid|mobile|মোবাইল|পেশা")},
  mother:{t:"মাতার নাম",is:rx("মাতা|মায়ের|mother"),not:rx("এনআইডি|পরিচয়|nid|mobile|মোবাইল|পেশা")},
  spouse:{t:"স্বামী/স্ত্রীর নাম",is:rx("স্বামী|স্ত্রী|husband|spouse"),not:rx("এনআইডি|পরিচয়|nid|mobile|মোবাইল|পেশা")},
  name:{t:"নাম",is:rx("নাম(?!্বার)|name"),not:rx(REL+"|ব্যাংক|bank|ইউনিয়ন|union|জেলা|district|upazila|গ্রাম|village|ওয়ার্ড|ward|শাখা|branch|অফিস|office|কার্যক্রম|program|user|ইউজার|প্রতিষ্ঠান|নমিনি|nominee|বিভাগ|division|হিসাব|account|mobile|মোবাইল")}
};
const roleCols=(f,r)=>f.cols.filter(k=>{const n=norm(k.n);return ROLES[r].is.test(n)&&!ROLES[r].not.test(n);});
function script(f,c){ let b=0,l=0; for(const x of f.rows.slice(0,60)){const v=String(x.a[c]??""); if(/[\u0985-\u09B9]/.test(v)) b++; else if(/[a-z]/i.test(v)) l++;} return b>=l?"bn":"en"; }
function rolePairs(A,B){ // the same kind of column in both files, even when headed differently
  const out={};
  for(const r in ROLES){ const a=roleCols(A,r), b=roleCols(B,r); let hit=null;
    for(const y of b){ const x=a.find(x=>norm(x.n)===norm(y.n)); if(x){hit=[x.c,y.c];break;} }
    if(!hit) for(const y of b){ const x=a.find(x=>script(A,x.c)===script(B,y.c)); if(x){hit=[x.c,y.c];break;} }
    if(hit) out[r]=hit; }
  return out;
}

/* ---------- names that differ only in spelling ---------- */
const TITLES=new Set("মো মোঃ মোহাম্মদ মোহাম্মাদ মুহাম্মদ মুহাম্মাদ মোহা মোহাঃ মোছা মোছাঃ মোছাম্মৎ মোসা মোসাঃ মোসাম্মৎ মোসাম্মত মিসেস মিস জনাব শ্রী শ্রীমতি শ্রীমতী মৃত md mohammad mohammed muhammad mst mosammat mrs mr miss late".split(" ").map(norm));
const seenNames=new Map();
function simple(v){ const k=String(v??""); let r=seenNames.get(k); if(!r){ if(seenNames.size>4e5) seenNames.clear(); seenNames.set(k,r=simpler(k)); } return r; }
function simpler(v){
  const w=norm(v).replace(/[.:;,()'"’‘\-–/|]/g," ").split(/\s+/).filter(Boolean), k=w.filter(x=>!TITLES.has(x));
  return (k.length?k:w).map(x=>x.replace(/[ঃঁ\u200c\u200d]/g,"").replace(/ী/g,"ি").replace(/ূ/g,"ু").replace(/ণ/g,"ন").replace(/[শষ]/g,"স").replace(/য(?!়)/g,"জ").replace(/ঙ/g,"ং").replace(/ৎ/g,"ত").replace(/ৈ/g,"ই").replace(/(.)্\1/g,"$1")).filter(Boolean);
}
const bones=w=>/[\u0980-\u09FF]/.test(w)?w.replace(/[\u09BE-\u09CC\u09CD\u09D7অ-ঔ]/g,"")||w:w.replace(/(?!^)[aeiouyh]/g,"").replace(/(.)\1/g,"$1");
const line=new Uint16Array(64);
function alike(a,b){ // 1 = same, 0 = nothing in common
  if(a===b) return a?1:0; const n=a.length,m=b.length,L=Math.max(n,m); if(!n||!m||Math.abs(n-m)>L*.45) return 0;
  if(m>=60||n>=60) return 0; const p=line; for(let j=0;j<=m;j++) p[j]=j;
  for(let i=1;i<=n;i++){ let d=p[0]; p[0]=i; const ch=a.charCodeAt(i-1); for(let j=1;j<=m;j++){ const u=p[j], x=d+(ch===b.charCodeAt(j-1)?0:1); p[j]=Math.min(x,u+1,p[j-1]+1); d=u; } }
  return 1-p[m]/L;
}
function nearPairs(poolA,poolB,rp,nameIsKey){
  if(!rp.name||!poolA.length||!poolB.length) return [];
  const ids=["nid","mobile","account"].filter(r=>rp[r]), kin=["father","mother","spouse"].filter(r=>rp[r]), dob=rp.dob;
  if(!ids.length&&!kin.length&&!dob&&!nameIsKey) return [];   // a shared name alone proves nothing
  const prep=(x,s)=>{ const o={x,t:simple(x.a[rp.name[s]]),k:{},id:{}}; o.n=o.t.join("");
    kin.forEach(r=>{const t=simple(x.a[rp[r][s]]); o.k[r]=t.join(""); o.k[r+"t"]=t.map(bones);});
    ids.forEach(r=>{const v=norm(x.a[rp[r][s]]); o.id[r]=v.length>5?v:"";}); o.d=dob?norm(x.a[dob[s]]):"";
    const nb=o.t.map(bones), K=new Set(); ids.forEach(r=>o.id[r]&&K.add(r+o.id[r])); if(o.d) nb.forEach(w=>K.add("d"+o.d+w));
    kin.forEach(r=>{ nb.forEach(w=>o.k[r+"t"].forEach(z=>K.add(r+w+"|"+z))); }); if(o.k.father&&o.k.mother) K.add("p"+o.k.fathert.join("")+"|"+o.k.mothert.join(""));
    if(nameIsKey) nb.forEach(w=>K.add("n"+w)); o.keys=[...K]; return o; };
  const a=poolA.map(x=>prep(x,0)), idx=new Map();
  a.forEach((o,i)=>o.keys.forEach(k=>{const l=idx.get(k); l?l.push(i):idx.set(k,[i]);}));
  const found=[];
  poolB.forEach((x,j)=>{ const o=prep(x,1), seen=new Set(); if(!o.n) return;
    for(const k of o.keys){ const l=idx.get(k); if(!l||l.length>300) continue; for(const i of l) seen.add(i); }
    for(const i of seen){ const q=a[i]; if(!q.n) continue; const why=[]; let sup=0, same=0, sameNid=false;
      ids.forEach(r=>{ if(o.id[r]&&o.id[r]===q.id[r]){ same++; if(r==="nid") sameNid=true; why.push(ROLES[r].t+" এক"); } });
      const s=alike(q.n,o.n); if(!sameNid&&s<(same?.6:.78)) continue;   // cheap test first: most candidates stop here
      kin.forEach(r=>{ const z=o.k[r]&&q.k[r]?alike(o.k[r],q.k[r]):0; if(z>=.8){ sup+=z; why.push(ROLES[r].t+(norm(q.x.a[rp[r][0]])===norm(o.x.a[rp[r][1]])?" এক":" কাছাকাছি")); } });
      if(o.d&&o.d===q.d){ sup+=1; why.push(ROLES.dob.t+" এক"); }
      const clash=o.id.nid&&q.id.nid&&o.id.nid.length===q.id.nid.length&&alike(o.id.nid,q.id.nid)<.8;   // clearly different NIDs, e.g. sisters
      const ok=sameNid||(same&&s>=.6)||(sup&&s>=(clash?.95:.78))||(nameIsKey&&!ids.length&&!kin.length&&!dob&&s>=.85);
      if(ok) found.push([s+sup+same*2,i,j,(norm(q.x.a[rp.name[0]])===norm(o.x.a[rp.name[1]])?"নাম এক":s>=.6?"নাম কাছাকাছি":"নাম আলাদা")+(why.length?", "+why.join(", "):"")]);
    } });
  found.sort((p,q)=>q[0]-p[0]); const ua=new Set(), ub=new Set(), out=[];
  for(const [,i,j,why] of found) if(!ua.has(i)&&!ub.has(j)){ ua.add(i); ub.add(j); out.push([1,poolB[j],poolA[i],[why]]); }
  return out;
}

/* ---------- choice memory key (column names only, never any data from the files) ---------- */
const sign=()=>JSON.stringify(F.filter(Boolean).map(f=>f.cols.map(k=>[k.c,norm(k.n)])));
const memory=()=>{try{return JSON.parse(localStorage.getItem("choices"))||[];}catch(e){return [];}};
/* remember() and recall() live in app.js */

