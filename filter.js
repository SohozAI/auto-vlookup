/* ---------- filters: chosen from the column headings, shared by every list ---------- */
const flt=new Map();   // key -> {tab,id,n,vals:Map(normalised value -> label)}
const BLANK="(ফাঁকা)";
const fkey=(c,k)=>c.id&&!c.side?c.id:k+":"+c.n;
const val=(c,r)=>String(c.get(...r)).trim();
function tests(k,skip){ // the filters that apply to list k, as [column, values]
  const out=[];
  flt.forEach((f,key)=>{ if(key===skip) return;
    if(f.tab){ if(f.tab===k){ const c=R.t[k].cols.find(c=>fkey(c,k)===key); if(c) out.push([c,f.vals]); } return; }
    if(f.id==="which"&&!["uncommon","removed","added"].includes(k)&&!R.t[k].cols.some(c=>c.id==="which")) return;
    const c=R.choose.find(c=>c.id===f.id); if(c) out.push([c,f.vals]); });
  return out;
}
function rowsOf(k,q,skip){
  const t=R.t[k], T=tests(k,skip); if(!q&&!T.length) return t.rows;
  if(q&&!t.text) t.text=t.rows.map(r=>cells(t.cols,r).map(norm).join("\n"));   // search looks in every column, shown or not
  return t.rows.filter((r,i)=>(!q||t.text[i].includes(q))&&T.every(([c,v])=>v.has(norm(val(c,r)))));
}
const people=(k,rows)=>k==="changed"?new Set(rows.map(r=>r[1])).size:rows.length;
let popKey=null;
function closePop(){ $("pop").hidden=true; popKey=null; }
function openPop(c,btn){
  const k=cur, key=fkey(c,k); if(popKey===key) return closePop(); popKey=key;
  const P=$("pop"), all=new Map(); P.textContent="";
  for(const r of rowsOf(k,norm($("q").value),key)){ const v=val(c,r), n=norm(v), o=all.get(n); o?o.c++:all.set(n,{v:v||BLANK,c:1}); }
  const f=flt.get(key); if(f) f.vals.forEach((l,n)=>{if(!all.has(n)) all.set(n,{v:l,c:0});});   // keep earlier ticks visible
  const sorter=new Intl.Collator("bn",{numeric:true}), list=[...all].sort((a,b)=>(a[0]==="")-(b[0]==="")||sorter.compare(a[1].v,b[1].v));
  const h=el("div"); h.className="ph"; const x=el("button","বন্ধ করুন"); x.onclick=()=>{closePop();focusHead(key);}; h.append(el("h3",c.n),x);
  const s=el("input"); s.type="search"; s.autocomplete="off"; s.placeholder="তালিকায় খুঁজুন"; s.setAttribute("aria-label","তালিকায় খুঁজুন"); s.hidden=list.length<9;
  const b=el("div"), on=el("button","সব নির্বাচন করুন"), no=el("button","সব বাদ দিন"); b.className="pb"; b.append(on,no);
  const L=el("div"), note=el("p"); L.className="pl"; P.append(h,s,b,L,note);
  const hits=()=>{const q=norm(s.value); return q?list.filter(([n])=>n.includes(q)):list;};
  const set=()=>(flt.get(key)||{vals:new Map()}).vals;
  const put=(items,add)=>{ const m=new Map(set()); items.forEach(([n,o])=>add?m.set(n,o.v):m.delete(n));
    m.size?flt.set(key,{tab:c.id&&!c.side?null:k,id:c.id,n:c.n,vals:m}):flt.delete(key); render(); };
  const fill=()=>{ const H=hits(), m=set(); L.textContent=""; H.slice(0,300).forEach(e=>{ const l=el("label"), i=el("input"); i.type="checkbox"; i.checked=m.has(e[0]); i.onchange=()=>put([e],i.checked); l.append(i,el("span",e[1].v),el("small",bn(e[1].c))); L.append(l); });
    note.textContent=!H.length?"খুঁজে পাওয়া যায়নি।":H.length>300?`আরও ${bn(H.length-300)}টি আছে, নাম বা নম্বর লিখে খুঁজুন।`:""; };
  s.oninput=fill; on.onclick=()=>{put(hits(),true);fill();}; no.onclick=()=>{put(hits(),false);fill();}; fill();
  P.hidden=false; const q=btn.getBoundingClientRect(); P.style.left=Math.max(8,Math.min(q.left,innerWidth-P.offsetWidth-8))+"px"; P.style.top=q.bottom+2+"px"; P.style.maxHeight=Math.max(220,innerHeight-q.bottom-14)+"px";
  (s.hidden?L.querySelector("input")||x:s).focus();
}
const focusHead=key=>{const b=[...document.querySelectorAll("#tw th button")].find(b=>b.dataset.k===key); if(b) b.focus();};
function filterBar(){
  const B=$("fbar"); B.textContent=""; B.hidden=!flt.size; if(!flt.size) return; B.append(el("span","ফিল্টার:"));
  flt.forEach((f,key)=>{ const v=[...f.vals.values()], b=el("button",`${f.n}: ${v.slice(0,2).join(", ")}${v.length>2?` ও আরও ${bn(v.length-2)}টি`:""}`), x=el("span","×"); x.setAttribute("aria-hidden","true"); b.append(x);
    b.title="এই ফিল্টার বাদ দিন"; b.setAttribute("aria-label",`${f.n} ফিল্টার বাদ দিন`); b.onclick=()=>{flt.delete(key);closePop();render();}; B.append(b); });
  const c=el("button","সব ফিল্টার বাদ দিন"); c.className="plain"; c.onclick=()=>{flt.clear();closePop();render();}; B.append(c);
}

