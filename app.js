{
const D=window.DATA,W=D.words,DL=D.dialogues,VID=D.vid;
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const MIN=60e3,DAY=864e5,now=()=>Date.now(),today=()=>new Date().toISOString().slice(0,10);
const POS={conj:["Conjunction","#9a5b4a"],prep:["Preposition","#7d6a8a"],pron:["Pronoun","#5f7a6a"],art:["Article","#6e4b3a"],verb:["Verb","#a0703c"],adv:["Adverb","#7d7a74"],inf:["Infinitive marker","#8f7a4e"],adj:["Adjective","#9a6b7a"],noun:["Noun","#6b7a4e"],num:["Number","#5b7480"]};
const ST={new:["New","var(--new)"],lrn:["Learning","var(--lrn)"],lnt:["Learnt","var(--lnt)"],mst:["Mastered","var(--mst)"]};

/* ---------- storage: this browser always; the artifact's own database when the page runs on Claude ---------- */
const KEY="s100-v1";
let S={v:1,words:{},daily:{d:"",n:0},dlg:{},perDay:10,t:0};
try{const x=JSON.parse(localStorage.getItem(KEY));if(x&&x.v===1)S=Object.assign(S,x)}catch(e){}
let cdb=null,cref=null,saveT=0;
function save(){S.t=now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}
 clearTimeout(saveT);saveT=setTimeout(async()=>{let where="this browser";if(cref){try{await cref.set({json:JSON.stringify(S),t:S.t});where="your Claude account"}catch(e){}}
 if(sess){cloudLater();return}
 $("saved").textContent="Progress saved to "+where+" · "+new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});$("bk").value=btoa(unescape(encodeURIComponent(JSON.stringify(S))))},400)}

/* ---------- cross-device sync: the same accounts and database as the German Dashboard ---------- */
const DBC={url:"https://thnjpnbwpllslzmfqmti.supabase.co",key:"sb_publishable_33cw7yYCakGHRHNBk09AYA_hMpjworU"};
const SK="sv-s100",JP=(x,d)=>{try{const v=JSON.parse(x);return v==null?d:v}catch(e){return d}};
const onSite=!!window.PRACTICE_URL&&location.href.indexOf(window.PRACTICE_URL)===0;
let sess=onSite?JP(localStorage.getItem("gd-session"),null):null,cBusy=false,cAgain=false,cTimer=0,cState="",localEdits=0;
async function rpc(fn,body){const r=await fetch(DBC.url+"/rest/v1/rpc/"+fn,{method:"POST",headers:{apikey:DBC.key,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(body)});
 const t=await r.text(),j=JP(t,null);if(!r.ok){const e=new Error((j&&(j.message||j.hint||j.error))||("The server answered "+r.status));e.status=r.status;throw e}return j}
function mergeS(a,b){if(!b||b.v!==1)return a;if(!a||!a.t&&!Object.keys(a.words||{}).length)return b;
 const o={...(a.t>=b.t?a:b)},words={};const when=x=>x?(x.at||x.f||0):-1;
 new Set([...Object.keys(a.words||{}),...Object.keys(b.words||{})]).forEach(k=>{const x=(a.words||{})[k],y=(b.words||{})[k];words[k]=when(x)>=when(y)?x:y});o.words=words;
 const da=a.daily||{d:"",n:0},db=b.daily||{d:"",n:0};o.daily=da.d===db.d?{d:da.d,n:Math.max(da.n||0,db.n||0)}:(da.d>db.d?da:db);
 const best=(x,y)=>{const r={...(x||{})};Object.entries(y||{}).forEach(([k,v])=>{const u=r[k];r[k]=!u?v:{...((u.t||0)>=(v.t||0)?u:v),best:Math.max(u.best||0,v.best||0),n:Math.max(u.n||0,v.n||0)}});return r};
 const ph={};new Set([...Object.keys(a.phr||{}),...Object.keys(b.phr||{})]).forEach(k=>{const x=(a.phr||{})[k],y=(b.phr||{})[k];ph[k]=when(x)>=when(y)?x:y});o.phr=ph;
 const pa=a.phrDay||{d:"",n:0},pb=b.phrDay||{d:"",n:0};o.phrDay=pa.d===pb.d?{d:pa.d,n:Math.max(pa.n||0,pb.n||0)}:(pa.d>pb.d?pa:pb);
 o.dlg=best(a.dlg,b.dlg);o.mod=best(a.mod,b.mod);
 const seen=new Set();o.quizHist=[...(a.quizHist||[]),...(b.quizHist||[])].filter(h=>{const k=h.t+":"+h.l;if(seen.has(k))return false;seen.add(k);return true}).sort((x,y)=>y.t-x.t).slice(0,30);
 o.quizBest={...(b.quizBest||{})};Object.entries(a.quizBest||{}).forEach(([k,v])=>o.quizBest[k]=Math.max(v,o.quizBest[k]??0));
 o.quizMiss={...((a.t>=b.t?b:a).quizMiss||{}),...((a.t>=b.t?a:b).quizMiss||{})};
 const early=(x,y)=>x&&y?Math.min(x,y):(x||y||undefined);o.unlock2=early(a.unlock2,b.unlock2);o.unlockM=early(a.unlockM,b.unlockM);
 o.t=Math.max(a.t||0,b.t||0);o.v=1;return o}
function cSet(t){cState=t;const el=$("saved");if(!el||!sess)return;el.innerHTML=`Signed in as <b>${esc(sess.user)}</b> · ${esc(t)} · <button class="link" id="sOut">Sign out</button>`;
 $("sOut").onclick=e=>{const b=e.currentTarget;if(!b.dataset.c){b.dataset.c=1;b.textContent="Sign out? Tap again";setTimeout(()=>{b.dataset.c="";b.textContent="Sign out"},4000);return}try{localStorage.removeItem("gd-session")}catch(x){}location.reload()}}
function cloudLater(){localEdits++;clearTimeout(cTimer);cTimer=setTimeout(()=>cloudSync("push"),1500);cSet("Saving…")}
async function cloudSync(why){if(!sess)return;if(cBusy){cAgain=true;return}cBusy=true;
 try{const j=await rpc("gd_load",{p_token:sess.token});const data=j.data&&j.data.v?j.data:{v:{},t:{}};data.t=data.t||{};
  const remote=JP(data.v[SK],null),merged=mergeS(S,remote),mj=JSON.stringify(merged);
  const localChanged=mj!==JSON.stringify(S);if(localChanged){S=merged;try{localStorage.setItem(KEY,mj)}catch(e){}}
  if(mj!==data.v[SK]){data.v[SK]=mj;data.t[SK]=now();await rpc("gd_save",{p_token:sess.token,p_data:data})}
  const sh=j.shared&&j.shared.v?j.shared.v:{};if(!azGet()&&sh["gd-azkey"]){const k=JP(sh["gd-azkey"],""),r=JP(sh["gd-azregion"],"");if(k&&r){try{localStorage.setItem(AZK,JSON.stringify({key:k,region:r}))}catch(e){}}}
  cSet("Synced ✓");$("bk").value=btoa(unescape(encodeURIComponent(JSON.stringify(S))));
  if(localChanged&&why!=="push"){renderAll();unitOpts();if(!$("v-quiz").hidden&&!QZ)drawQuizHome();if(!$("v-home").hidden)drawStats()}
 }catch(e){if(/signed out|invalid.*token|expired/i.test(e.message||"")){try{localStorage.removeItem("gd-session")}catch(x){}sess=null;showGate();}else cSet(navigator.onLine===false?"Offline · will sync later":"Not synced yet · will retry")}
 cBusy=false;if(cAgain){cAgain=false;cloudSync("push")}}
async function azShare(key,region){if(!sess)return;try{const j=await rpc("gd_load",{p_token:sess.token});const sh=j.shared&&j.shared.v?j.shared:{v:{},t:{}};sh.t=sh.t||{};
 sh.v["gd-azkey"]=JSON.stringify(key);sh.v["gd-azregion"]=JSON.stringify(region);sh.t["gd-azkey"]=sh.t["gd-azregion"]=now();await rpc("gd_share",{p_token:sess.token,p_data:sh})}catch(e){}}
function showGate(){if(!onSite||document.getElementById("whogate"))return;
 const d=document.createElement("div");d.id="whogate";
 d.innerHTML=`<div class="whobox"><h1>Sign in</h1><p>Use the same username and password as your German Dashboard, on your phone, your Mac or any computer, and your progress follows you.</p>
 <form id="whoform" autocomplete="on"><input id="whouser" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Username" maxlength="30" required>
  <input id="whopass" name="password" type="password" autocomplete="current-password" placeholder="Password" required>
  <input id="whocode" autocapitalize="none" spellcheck="false" placeholder="Family code (from Rae)" hidden>
  <button class="btn pri" id="whogo">Sign in</button><p class="whoerr" id="whoerr" role="alert"></p></form>
 <p class="whoalt"><button class="link" id="whomode">New here? Create an account</button></p>
 <p class="whoalt"><button class="link" id="whoskip">Use without an account (this device only)</button></p></div>`;
 document.body.appendChild(d);let mode="in";const q=x=>d.querySelector(x);
 q("#whomode").onclick=()=>{mode=mode==="in"?"new":"in";q("#whocode").hidden=mode==="in";q("#whocode").required=mode==="new";q("#whopass").autocomplete=mode==="new"?"new-password":"current-password";
  q("#whopass").placeholder=mode==="new"?"Password (8 or more characters)":"Password";q("#whogo").textContent=mode==="new"?"Create account":"Sign in";q("h1").textContent=mode==="new"?"Create an account":"Sign in";
  q("#whomode").textContent=mode==="new"?"Already have an account? Sign in":"New here? Create an account";q("#whoerr").textContent=""};
 q("#whoskip").onclick=()=>{try{sessionStorage.setItem("sv-skip","1")}catch(e){}d.remove()};
 q("#whoform").onsubmit=async e=>{e.preventDefault();const b=q("#whogo");b.disabled=true;q("#whoerr").textContent=mode==="new"?"Creating your account…":"Signing in…";
  try{const j=mode==="new"?await rpc("gd_signup",{p_user:q("#whouser").value,p_pass:q("#whopass").value,p_code:q("#whocode").value}):await rpc("gd_login",{p_user:q("#whouser").value,p_pass:q("#whopass").value});
   sess={user:j.user,token:j.token};try{localStorage.setItem("gd-session",JSON.stringify(sess))}catch(x){}d.remove();await cloudSync("first");cSet(cState||"Synced ✓")}
  catch(err){b.disabled=false;q("#whoerr").textContent=/fetch|network|load failed/i.test(err.message||"")?"Could not reach the server. Check your internet connection and try again.":(err.message||String(err))}};
 setTimeout(()=>q("#whouser").focus(),50)}
(async()=>{try{if(!window.claude||!claude.use)return;const db=await claude.use("db"),user=await claude.use("user");if(!db||!user)return;const id=await user.id();
 cref=db.collection("data/users/"+id).doc("s100");const snap=await cref.get();const d=snap&&(snap.data?snap.data():snap);
 if(d&&d.json&&d.t>(S.t||0)){const x=JSON.parse(d.json);if(x.v===1){S=Object.assign(S,x);try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}renderAll()}}
 else save();$("saved").textContent="Progress syncs to your Claude account."}catch(e){}})();

/* ---------- spaced repetition (SM-2 style) ---------- */
const st=i=>S.words[W[i].w];
const allLearnt100=()=>W.slice(0,100).every((w,i)=>/lnt|mst/.test(status(i)));
const allMastered100=()=>W.slice(0,100).every((w,i)=>status(i)==="mst");
const open2=()=>{if(!S.unlock2&&allLearnt100()){S.unlock2=now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}return!!S.unlock2};
const openMod=()=>{if(!S.unlockM&&allMastered100()){S.unlockM=now();try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}return!!S.unlockM};
const avail=i=>i<100||open2();const NW=()=>open2()?W.length:100;
function status(i){const s=st(i);if(!s)return"new";if(s.i>=21)return"mst";if(s.i>=3)return"lnt";return"lrn"}
function isDue(i){const s=st(i);return s&&s.d<=now()}
/* Scheduler modelled on Anki (SM-2 as Anki runs it): learning steps 1 min → 10 min, graduate at 1 day (Easy: 4 days);
   review cards grow by their own ease and the days they were overdue; a lapse costs 20% ease and sends the card to relearning,
   after which it comes back at a fraction of its old interval, so the history is never thrown away. */
const STEPS=[1,10],RSTEPS=[10],GRAD=1,EASYGRAD=4,LAPSE=.2,AHEAD=20*MIN;
function next(s,q){ // q: 0 again, 1 hard, 2 good, 3 easy
 const n=now();s=s?{...s}:{r:0,i:0,e:2.5,d:0,l:0,f:n,q:"lrn",st:0};
 if(!s.q){s.q=s.i>=1?"rev":"lrn";s.st=0} // cards saved by the old scheduler
 const inMin=x=>n+x*MIN;s.n=(s.n||0)+1;
 if(s.q==="lrn"||s.q==="rel"){const rel=s.q==="rel",steps=rel?RSTEPS:STEPS,st=Math.min(s.st||0,steps.length-1);
  const gi=rel?Math.max(1,Math.round((s.pi||1)*LAPSE)):GRAD,grad=d=>{s.q="rev";s.st=0;s.i=d;s.d=n+d*DAY};
  if(q===0){s.st=0;s.d=inMin(steps[0])}
  else if(q===1){s.d=inMin(st===0&&steps.length>1?(steps[0]+steps[1])/2:steps[st]*(steps.length===1?1.5:1))}
  else if(q===2){if(st+1<steps.length){s.st=st+1;s.d=inMin(steps[st+1])}else grad(gi)}
  else grad(rel?gi+1:Math.max(EASYGRAD,gi+1))}
 else{const I=Math.max(1,s.i),late=Math.max(0,(n-s.d)/DAY);
  if(q===0){s.l=(s.l||0)+1;s.e=Math.max(1.3,s.e-.2);s.pi=I;s.q="rel";s.st=0;s.i=0;s.d=inMin(RSTEPS[0])}
  else{const hard=Math.max(Math.round(I*1.2),I+1),good=Math.max(Math.round((I+late/2)*s.e),hard+1),easy=Math.max(Math.round((I+late)*s.e*1.3),good+1);
   if(q===1){s.i=hard;s.e=Math.max(1.3,s.e-.15)}else if(q===2)s.i=good;else{s.i=easy;s.e+=.15}
   s.r++;s.d=n+s.i*DAY}}
 s.g=q;s.at=n;return s}
const histTxt=s=>{if(!s)return"New card: 1 min · 6 min · 10 min · 4 days, as in Anki.";const p=[`reviewed ${s.n||s.r||0}×`];if(s.l)p.push(`forgotten ${s.l}×`);p.push(`ease ${Math.round((s.e||2.5)*100)}%`);
 p.push(s.q==="rel"?`relearning (was ${s.pi} day${s.pi===1?"":"s"})`:s.q==="lrn"||!(s.i>=1)?"in learning steps":`interval ${s.i} day${s.i===1?"":"s"}`);return p.join(" · ")};
const ivl=s=>{const ms=s.d-now();if(ms<=0)return"now";if(ms<36e5)return Math.max(1,Math.round(ms/MIN))+" min";if(ms<DAY)return Math.round(ms/36e5)+" h";const d=Math.round(ms/DAY);return d+(d===1?" day":" days")};
function grade(i,q){S.words[W[i].w]=next(st(i),q);if(!wasSeen[i]){wasSeen[i]=1}save();drawStats();drawList();pickCard()}
const wasSeen={};

function drawStats(){try{showPerDay()}catch(e){}
 const N=NW(),c={new:0,lrn:0,lnt:0,mst:0};for(let i=0;i<N;i++)c[status(i)]++;const due=W.filter((_,i)=>i<N&&isDue(i)).length;const studied=N-c.new,pc=x=>Math.round(x/N*100);
 if(S.daily.d!==today())S.daily={d:today(),n:0};const td=Math.min(100,Math.round(S.daily.n/S.perDay*100));
 const row=(lab,p,txt)=>`<div class="bar"><div class="b" role="img" aria-label="${lab} ${txt}"><i style="width:${p}%"></i></div><span>${lab}: ${txt}</span></div>`;
 $("bars").innerHTML=row("Studied",pc(studied),pc(studied)+"%")+row("Learnt",pc(c.lnt+c.mst),pc(c.lnt+c.mst)+"%")+row("Mastered",pc(c.mst),pc(c.mst)+"%")+row("Today",td,`${Math.min(S.daily.n,S.perDay)}/${S.perDay} new`)+`<div class="hint" style="font-size:13px;margin-top:2px">${N} words · ${c.lrn} learning · ${due} due now</div>`;
 $("stats").innerHTML=[["new","Not started",c.new],["lrn","Learning",c.lrn],["lnt","Learnt",c.lnt],["mst","Mastered",c.mst]].map(([k,l,n])=>`<div class="gstat"><b>${n}</b><span><i class="dot" style="background:${ST[k][1]}"></i>${l}</span></div>`).join("")+`<div class="gstat"><b>${due}</b><span>Due now</span></div>`;
 $("strip").innerHTML=["mst","lnt","lrn","new"].map(k=>`<i style="width:${c[k]/N*100}%;background:${ST[k][1]}"></i>`).join("");
 const l100=W.slice(0,100).filter((_,i)=>/lnt|mst/.test(status(i))).length,m100=W.slice(0,100).filter((_,i)=>status(i)==="mst").length;
 $("unlock").innerHTML=open2()?(openMod()?`<b>Everything is open.</b> Words 101–200 and the clip questions are unlocked.`:`<b>Words 101–200 are open.</b> Clip questions open when all of the first 100 are mastered (${m100}/100).`):`<b>Words 101–200</b> open when all of the first 100 are learnt: ${l100}/100 so far.`;
 const hc=(v,t,d,lock)=>`<button class="hcard${lock?" locked":""}" data-go="${v}"><b>${t}</b><span>${d}</span></button>`;
 $("homego").innerHTML=hc("learn","Learn",`${due} due now · ${Math.max(0,S.perDay-S.daily.n)} new words left today`)+hc("hear","Hear them spoken","Athina says each word in real sentences")+hc("dlg","Stories",(()=>{const o=DL.filter(d=>!storyLock(d)).length;return o?`${o} of ${DL.length} stories open to listen to and speak`:"Story 1 opens once you’ve started its 25 words"})())+hc("phr","Phrases",(()=>{try{phInit();const d=PH.filter(k=>pDue(k.id)).length,n=PH.filter(k=>!pst(k.id)).length;return `${PH.length} ready-made chunks · ${d} due · ${n} not started`}catch(e){return "Ready-made chunks"}})())+hc("say","Say it","Shadow each word and phrase")+hc("quiz","Quiz",`Level ${myLevelSafe()} · multiple choice, typed and spoken`)+hc("mod","Clip questions",openMod()?"Watch Athina, answer in Swedish":`Opens when the first 100 are mastered (${m100}/100)`,!openMod());
 document.querySelectorAll("#homego [data-go]").forEach(b=>b.onclick=()=>{tab(b.dataset.go);window.scrollTo({top:0,behavior:"smooth"})});
 try{unitOpts()}catch(e){}
}
const myLevelSafe=()=>{try{return myLevel()+1}catch(e){return 1}};

/* ---------- learn (cards) ---------- */
let cur=-1,flipped=false;
function newLeft(){if(S.daily.d!==today())S.daily={d:today(),n:0};return Math.max(0,S.perDay-S.daily.n)}
function pickCard(){
 const due=W.map((_,i)=>i).filter(isDue).sort((a,b)=>st(a).d-st(b).d);
 const fresh=W.map((_,i)=>i).filter(i=>avail(i)&&!st(i));
 const nl=newLeft();
 $("qcount").textContent=`${due.length} due · ${Math.min(nl,fresh.length)} new left today`;
 let i=due[0];if(i===undefined&&nl>0)i=fresh[0];if(i===undefined){const soon=W.map((_,k)=>k).filter(k=>{const x=st(k);return x&&x.q!=="rev"&&x.d-now()<=AHEAD}).sort((a,b)=>st(a).d-st(b).d)[0];if(soon!==undefined)i=soon}
 if(i===undefined){cur=-1;const soon=W.map((_,k)=>k).filter(k=>st(k)).sort((a,b)=>st(a).d-st(b).d)[0];
  $("learnbox").innerHTML=`<div class="empty"><b>Bra jobbat! All done for now.</b><p class="sub" style="margin:6px auto 0">${fresh.length?"You’ve met today’s new words. ":open2()?"You’ve met all 200 words. ":"You’ve met all 100 words. Words 101–200 open once all of them are learnt. "}${soon!==undefined?"Next review in "+ivl(st(soon))+" ("+esc(W[soon].w)+").":""}</p><div class="row" style="justify-content:center"><button class="btn sm pri" id="more">Learn 5 more new words</button><button class="btn sm" id="todlg">Practise a dialogue</button></div></div>`;
  $("more").onclick=()=>{S.daily.n-=5;save();pickCard()};$("todlg").onclick=()=>tab("dlg");if(!fresh.length)$("more").remove();return}
 showCard(i);
}
function showCard(i,preview){
 cur=preview?-2:i;flipped=false;const w=W[i],p=POS[w.pos]||["Word","#555"],s=st(i),stt=status(i);
 $("learnbox").innerHTML=`<div class="stage"><button class="card" id="card" aria-label="Flashcard, tap to flip">
 <div class="face front"><div class="top"><span>No. ${w.n} · unit ${w.unit+1}${s?"":" · <b style=\"color:var(--blue)\">new word</b>"}</span><span class="pill" style="background:${p[1]}">${p[0]}</span></div>
 <div class="big">${esc(w.w)}</div><div class="snd">sounds like ${esc(w.snd)}</div><div class="hint">Tap the card to see the meaning</div></div>
 <div class="face back"><div class="top"><span>${esc(w.w)}</span><span><span class="dot" style="background:${ST[stt][1]};display:inline-block"></span> ${ST[stt][0]}</span></div>
 <div class="en">${esc(w.en)}</div><p class="note">${esc(w.note)}</p><div class="ex"><b>${esc(w.ex)}</b><i>${esc(w.exEn)}</i></div></div></button></div>
 ${preview?`<div class="row"><button class="btn pri" id="backq">← Back to today’s cards</button><span class="hint">Looking only: this doesn’t change the word’s schedule.</span></div>`:`<div class="g" id="grades">${["Again","Hard","Good","Easy"].map((l,q)=>`<button class="q${q}" data-q="${q}" disabled>${l}<small>${ivl(next(s,q))}</small></button>`).join("")}</div>`}
 <div class="row"><button class="say" id="hear">▶ Hear it</button><button class="say" id="hearc">▶ ${esc(w.ch)}</button>${w.clip?`<a class="say" data-clip="${i}" href="${ytl(w.clip.v,w.clip.s)}" target="_blank" rel="noopener">▶ Hear it spoken</a>`:""}<button class="btn sm" id="flipb">Flip</button></div>
 <p class="hint">Keys: space flips, 1–4 grade.</p>`;
 $("card").onclick=flip;$("flipb").onclick=flip;$("hear").onclick=()=>play(w.aw,w.w);$("hearc").onclick=()=>play(w.ac,w.ch);
 if(preview)$("backq").onclick=()=>{document.querySelectorAll("#list li.cur").forEach(x=>x.classList.remove("cur"));pickCard()};
 document.querySelectorAll("#grades button").forEach(b=>b.onclick=()=>{if(!st(i)){if(S.daily.d!==today())S.daily={d:today(),n:0};S.daily.n++}grade(i,+b.dataset.q)});
}
function flip(){flipped=!flipped;$("card").classList.toggle("flip",flipped);if(flipped)document.querySelectorAll("#grades button").forEach(b=>b.disabled=false)}
function showPerDay(){const std=[5,10,15,25].includes(S.perDay);const sel=$("perday"),inp=$("perdayIn");if(!sel)return;sel.value=std?String(S.perDay):"c";if(document.activeElement!==inp)inp.value=S.perDay}
function setPerDay(n){n=Math.round(+n);if(!(n>=1))return false;S.perDay=Math.min(200,n);save();showPerDay();pickCard();try{drawStats()}catch(e){}return true}
showPerDay();
$("perday").onchange=e=>{if(e.target.value==="c"){$("perdayIn").focus();$("perdayIn").select();return}setPerDay(e.target.value)};
$("perdayIn").onchange=e=>{if(!setPerDay(e.target.value))showPerDay()};
$("perdayIn").onkeydown=e=>{e.stopPropagation();if(e.key==="Enter"){e.preventDefault();e.target.blur()}};
document.addEventListener("keydown",e=>{if(cur===-2&&!$("v-learn").hidden&&e.key===" "&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();flip();return}if(!$("v-hear").hidden&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){if(e.key==="ArrowRight")hMove(1);if(e.key==="ArrowLeft")hMove(-1);if(e.key===" "){e.preventDefault();$("pPlay").click()}return}if($("v-learn").hidden||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||cur<0)return;
 if(e.key===" "){e.preventDefault();flip()}if(flipped&&/^[1-4]$/.test(e.key)){const b=document.querySelector(`#grades [data-q="${+e.key-1}"]`);b&&b.click()}});

/* ---------- audio ---------- */
let curA=null;
function stopAudio(){playSeq++;if(curA){curA.onended=curA.onerror=null;curA.pause();curA=null}try{speechSynthesis.cancel()}catch(e){}}
function tts(text,rate){return new Promise(res=>{try{const u=new SpeechSynthesisUtterance(text);u.lang="sv-SE";u.rate=rate||.9;const v=speechSynthesis.getVoices().find(v=>/^sv/i.test(v.lang));if(v)u.voice=v;u.onend=u.onerror=res;speechSynthesis.speak(u)}catch(e){res()}})}
/* audio cache: a story's lines (or a phrase's sentences) are fetched together up front, so playback never waits on the network */
const ACACHE=new Map();
function preload(srcs){srcs.filter(x=>x&&!/^(blob|data):/.test(x)&&!ACACHE.has(x)).forEach(src=>{
 ACACHE.set(src,fetch(src).then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>{const u=URL.createObjectURL(b);ACACHE.set(src,u);return u}).catch(()=>{ACACHE.delete(src);return src}))})}
function play(src,text,rate){stopAudio();if(!src)return tts(text,rate);const c=ACACHE.get(src);
 if(c&&typeof c!=="string"){const me=++playSeq;return c.then(u=>me===playSeq?play2(u,text,rate):undefined)}return play2(typeof c==="string"?c:src,text,rate)}
let playSeq=0;
/* one shared <audio> element: Safari and the Claude app only let sound start from a tap, but an element that a tap has
   already started may keep playing new sources afterwards. Without this, a story played its first line and skipped the rest. */
const AEL=new Audio();AEL.preload="auto";let aelUnlocked=false;
const SILENT=(()=>{const n=800,b=new ArrayBuffer(44+n*2),v=new DataView(b),w=(o,t)=>[...t].forEach((c,i)=>v.setUint8(o+i,c.charCodeAt(0)));
 w(0,"RIFF");v.setUint32(4,36+n*2,true);w(8,"WAVE");w(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,"data");v.setUint32(40,n*2,true);
 return URL.createObjectURL(new Blob([b],{type:"audio/wav"}))})();
function unlockAudio(){if(aelUnlocked)return;aelUnlocked=true;try{AEL.src=SILENT;const p=AEL.play();if(p)p.then(()=>{if(!curA)AEL.pause()}).catch(e=>{if(e&&e.name==="NotAllowedError")aelUnlocked=false})}catch(e){aelUnlocked=false}}
["pointerdown","keydown","touchend"].forEach(ev=>document.addEventListener(ev,unlockAudio,{capture:true}));
function play2(src,text,rate){stopAudio();return new Promise(res=>{const a=AEL;curA=a;let done=false;const fin=()=>{if(done)return;done=true;a.onended=a.onerror=null;res()};
 a.onended=fin;a.onerror=()=>{if(done)return;done=true;a.onended=a.onerror=null;tts(text,rate).then(res)};
 a.src=src;a.preservesPitch=true;a.playbackRate=rate||1;a.defaultPlaybackRate=rate||1;
 a.play().catch(e=>{if(e&&e.name==="NotAllowedError"){ // still blocked: wait for the next tap rather than silently skipping the line
   const go=()=>{a.play().catch(fin)};document.addEventListener("pointerdown",go,{once:true,capture:true});tapHint()}else fin()})})}
function tapHint(){let t=$("taphint");if(!t){t=document.createElement("div");t.id="taphint";t.className="taphint";t.textContent="Tap anywhere to keep the audio playing";document.body.appendChild(t)}
 t.hidden=false;document.addEventListener("pointerdown",()=>{t.hidden=true},{once:true,capture:true})}

/* ---------- YouTube (embedded player, plays only the line) ---------- */
const ytl=(v,s)=>"https://www.youtube.com/watch?v="+VID[v][0]+"&t="+Math.max(0,Math.floor(s)-1)+"s";
let yt=null,ytReady=false,ytOk=false,lastClip=-1,clipDone=null;
let ytFail=false;setTimeout(()=>{if(!ytOk){ytFail=true;if(!$("v-hear").hidden)hShow()}},5000);
window.onYouTubeIframeAPIReady=()=>{ytOk=true;if(!$("v-hear").hidden)hShow()};
try{const sc=document.createElement("script");sc.src="https://www.youtube.com/iframe_api";document.head.appendChild(sc)}catch(e){}
function playClip(i,rate){const c=W[i].clip;if(!c)return Promise.resolve(false);lastClip=i;return playSeg(c,rate)}
let lastSeg=null;
function playSeg(c,rate){lastSeg=c;
 if(!ytOk||!window.YT||!YT.Player)return Promise.resolve(false);
 stopAudio();$("dock").hidden=false;$("dtitle").textContent="Athina: “"+c.t+"”";$("dyt").href=ytl(c.v,c.s);
 return new Promise(res=>{clipDone=res;let poll=0;const end=c.e+.2;
  const done=()=>{clearInterval(poll);try{yt.pauseVideo()}catch(e){}if(clipDone===res){clipDone=null;res(true)}};
  const watch=()=>{clearInterval(poll);poll=setInterval(()=>{try{if(yt.getCurrentTime()>=end)done()}catch(e){}},40)};
  const go=()=>{try{yt.setPlaybackRate(rate||1)}catch(e){}yt.loadVideoById({videoId:VID[c.v][0],startSeconds:Math.max(0,c.s-.15)});watch()};
  if(yt&&ytReady)go();else if(!yt){yt=new YT.Player("ytp",{playerVars:{playsinline:1,rel:0,cc_load_policy:1,cc_lang_pref:"sv",hl:"sv"},events:{onReady:()=>{ytReady=true;go()}}})}
  setTimeout(()=>{if(clipDone===res)done()},(c.e-c.s)*1000/(rate||1)+8000)});
}
document.addEventListener("click",e=>{const a=e.target.closest("[data-clip]");if(!a)return;if(!(ytOk&&window.YT&&YT.Player))return;e.preventDefault();dStop();stopAudio();openHear(+a.dataset.clip)});
$("dclose").onclick=()=>{try{yt.stopVideo()}catch(e){}$("dock").hidden=true};
$("dagain").onclick=()=>{if(lastSeg)playSeg(lastSeg,1)};$("dslow").onclick=()=>{if(lastSeg)playSeg(lastSeg,.75)};

/* ---------- hear them spoken ---------- */
const HS={i:0,rate:1,loop:false,shadow:false,sub:true,tr:true,spk:"all",unit:-1,run:0};
let hp=null,hpReady=false,hpPoll=0;
const hList=()=>W.map((_,i)=>i).filter(i=>avail(i)&&W[i].clip&&(HS.unit<0||W[i].unit===HS.unit)&&(HS.spk==="all"||HS.spk==="Athina"));
const bold=(t,w)=>esc(t).replace(wre(w),"$1<b>$2</b>");
const mmss2=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
function hWords(L){const box=$("hwords");box.innerHTML=L.map(k=>`<button class="hchip" data-h="${k}" aria-pressed="${k===HS.i}"><span>${esc(W[k].w)}</span><small>${W[k].n}</small></button>`).join("");
 box.querySelectorAll("[data-h]").forEach(b=>b.onclick=()=>{hStop();HS.i=+b.dataset.h;hShow();hPlay()});const on=box.querySelector("[aria-pressed=true]");if(on)on.scrollIntoView({block:"nearest",inline:"nearest"})}
function hShow(){const L=hList();if(!L.length)return;if(!L.includes(HS.i))HS.i=L[0];const i=HS.i,w=W[i],c=w.clip;hWords(L);
 $("hWord").textContent=w.w;$("hEn").textContent=w.en;$("hCount").textContent=(L.indexOf(i)+1)+" of "+L.length;
 $("capT").innerHTML=bold(c.t,w.w);$("cap").hidden=!HS.sub;
 $("who").textContent="Athina · "+mmss2(c.s)+"–"+mmss2(c.e)+" in the original";
 $("hsv").innerHTML=bold(c.t,w.w);$("htr").textContent=c.en;$("htr").hidden=!HS.tr;$("shadowMsg").textContent="";
 const yt0=ytOk&&window.YT&&YT.Player;$("miss").hidden=!!yt0;
 if(!yt0&&!ytFail)$("miss").innerHTML="<div>Loading the player…</div>";else if(!yt0)$("miss").innerHTML=`<div>Claude pages can’t play videos inside them.<br><a href="${ytl(c.v,c.s)}" target="_blank" rel="noopener">Watch this line on YouTube ↗</a>${window.PRACTICE_URL&&location.href.indexOf(window.PRACTICE_URL)!==0?`<br>or open the <a href="${window.PRACTICE_URL}#hear" target="_blank" rel="noopener">practice site</a>, where clips play here.`:""}</div>`;
 if(yt0){if(!hp)hEnsure(c);else if(hpReady&&!/Stop/.test($("pPlay").textContent)){try{hp.cueVideoById({videoId:VID[c.v][0],startSeconds:Math.max(0,c.s-.15)})}catch(e){}}}
 try{history.replaceState(null,"","#hear")}catch(e){}}
function noCC(){const f=()=>{try{hp.setOption("captions","track",{});hp.unloadModule("captions");hp.unloadModule("cc")}catch(x){}};f();setTimeout(f,250);setTimeout(f,900)}
function hStop(){HS.run++;clearInterval(hpPoll);try{hp&&hp.pauseVideo()}catch(e){}$("pPlay").textContent="▶ Play"}
let hpPending=null;
function hEnsure(c){if(hp||!(ytOk&&window.YT&&YT.Player))return;
 hp=new YT.Player("hyt",{videoId:VID[c.v][0],playerVars:{playsinline:1,rel:0,controls:0,disablekb:1,cc_load_policy:0,iv_load_policy:3,modestbranding:1,fs:0,start:Math.floor(c.s)},
  events:{onReady:()=>{hpReady=true;if(hpPending){const f=hpPending;hpPending=null;f()}},onStateChange:e=>{if(e.data===1||e.data===3){noCC();$("shadowMsg").textContent===TAP&&($("shadowMsg").textContent="")}}}})}
const TAP="If the video doesn’t start, tap it once to allow playback.";
function hSeg(c){return new Promise(res=>{const me=HS.run,end=c.e+.2;
 const go=()=>{try{hp.setPlaybackRate(HS.rate)}catch(e){}hp.loadVideoById({videoId:VID[c.v][0],startSeconds:Math.max(0,c.s-.15)});clearInterval(hpPoll);
  setTimeout(()=>{try{const st=hp.getPlayerState();if(me===HS.run&&st!==1&&st!==3)$("shadowMsg").textContent=TAP}catch(e){}},1800);
  const t0=performance.now();let started=false;hpPoll=setInterval(()=>{let t=0,st=-1;try{t=hp.getCurrentTime();st=hp.getPlayerState()}catch(e){}if(me!==HS.run){clearInterval(hpPoll);return res(false)}
   if(st===1)started=true;if(t>=end||(!started&&performance.now()-t0>30000)||(started&&performance.now()-t0>(c.e-c.s)/HS.rate*1000+15000)){clearInterval(hpPoll);try{hp.pauseVideo()}catch(e){}res(true)}},40)};
 hEnsure(c);if(hp&&hpReady)go();else hpPending=go})}
async function hPlay(){if(!(ytOk&&window.YT&&YT.Player)){const a=$("miss").querySelector("a");if(a)a.click();return}
 stopAudio();dStop();const me=++HS.run;$("pPlay").textContent="■ Stop";const c=W[HS.i].clip;
 do{const ok=await hSeg(c);if(!ok||me!==HS.run)return;
  if(HS.shadow){$("shadowMsg").textContent="Din tur! Say it now…";await wait(((c.e-c.s)/HS.rate)*1000+900);if(me!==HS.run)return;$("shadowMsg").textContent="";const ok2=await hSeg(c);if(!ok2||me!==HS.run)return}
 }while(HS.loop&&me===HS.run);
 if(me===HS.run)$("pPlay").textContent="↺ Replay"}
function hMove(d){const L=hList();if(!L.length)return;hStop();HS.i=L[(L.indexOf(HS.i)+d+L.length)%L.length];hShow();hPlay()}
$("pPlay").onclick=()=>{$("pPlay").textContent==="■ Stop"?hStop():hPlay()};$("pPrev").onclick=()=>hMove(-1);$("pNext").onclick=()=>hMove(1);
document.querySelectorAll("[data-r]").forEach(b=>b.onclick=()=>{HS.rate=+b.dataset.r;document.querySelectorAll("[data-r]").forEach(x=>x.setAttribute("aria-pressed",x===b));try{hp&&hp.setPlaybackRate(HS.rate)}catch(e){}});
const tog=(id,k,f)=>$(id).onclick=()=>{HS[k]=!HS[k];$(id).setAttribute("aria-pressed",HS[k]);f&&f()};
tog("pLoop","loop");tog("pShadow","shadow");tog("pSub","sub",()=>$("cap").hidden=!HS.sub);tog("pTr","tr",()=>$("htr").hidden=!HS.tr);
document.querySelectorAll("#spk [data-s]").forEach(b=>b.onclick=()=>{HS.spk=b.dataset.s;document.querySelectorAll("#spk [data-s]").forEach(x=>x.setAttribute("aria-pressed",x===b));hStop();hShow()});
$("hUnit").onchange=e=>{HS.unit=+e.target.value;hStop();hShow()};
function openHear(i){HS.i=i;tab("hear");hPlay()}

/* ---------- quiz: five levels, harder as you learn more ---------- */
const QT={mcMean:"Pick the meaning",mcSv:"Pick the Swedish",listenMean:"Listen and pick the meaning",typeSv:"Type the Swedish",saySv:"Say it in Swedish",fillGap:"Fill the gap",listenType:"Listen and type",typeGap:"Type the missing word",sayLine:"Say the whole line"};
const QL=[
 {n:"Starter",need:0,d:"Mostly multiple choice, both directions, plus two typed answers. Spelling is forgiving: missing å, ä, ö and small typos are fine.",mix:{mcMean:4,mcSv:4,typeSv:2}},
 {n:"Getting going",need:15,d:"Adds listening (hear the Swedish, pick the meaning) and your first spoken answers. The wrong options now look more alike.",mix:{mcMean:2,mcSv:2,listenMean:2,typeSv:2,saySv:2}},
 {n:"Building",need:35,d:"Fill gaps in Athina’s real lines, write down a word you hear, and more speaking. Typos now count as wrong (å, ä and ö are still forgiven).",mix:{mcSv:1,listenMean:2,fillGap:2,typeSv:2,saySv:2,listenType:1}},
 {n:"Confident",need:60,d:"Type the missing word into Athina’s lines, and say whole sentences out loud with the gap filled in. å, ä and ö now count.",mix:{fillGap:1,typeGap:2,typeSv:2,listenType:2,saySv:1,sayLine:2}},
 {n:"Fluent",need:85,d:"No multiple choice at all: everything is typed or spoken, mostly in full sentences.",mix:{typeGap:3,typeSv:1,listenType:2,sayLine:3,saySv:1}}];
const learntN=()=>W.filter((_,i)=>/lnt|mst/.test(status(i))).length,studiedN=()=>W.filter((_,i)=>st(i)).length;
const myLevel=()=>{const n=learntN();let l=0;QL.forEach((x,k)=>{if(n>=x.need)l=k});return l};
let QZ=null,qSel=null;
function qInit(){S.quizHist=S.quizHist||[];S.quizBest=S.quizBest||{};S.quizMiss=S.quizMiss||{}}
function drawQuizHome(){qInit();stopQuiz();const L=myLevel(),n=learntN(),sn=studiedN();if(qSel==null||qSel>L)qSel=L;const nx=QL[L+1];
 $("v-quiz").innerHTML=`<div class="qwrap"><h2 style="font-size:26px;margin-top:0">Quiz</h2>
 <p style="font-size:17px;max-width:68ch">Ten quick questions on the words you’ve studied: some multiple choice, some typed, some spoken. The more words you’ve <i>learnt</i>, the harder it gets. Words you get wrong come up more often.</p>
 <p style="font-size:17px;margin-bottom:4px"><b>Your level: ${L+1} · ${QL[L].n}</b> <span class="hint">· ${n} words learnt, ${sn} studied</span></p>
 <div class="pbar"><i style="width:${nx?Math.round((n-QL[L].need)/(nx.need-QL[L].need)*100):100}%"></i></div><p class="hint" style="margin-top:4px">${nx?`Level ${L+2} opens at ${nx.need} words learnt (${nx.need-n} to go). A word counts as learnt once you’ve remembered it after a gap of 3 days or more in Learn.`:"You’ve reached the top level."}</p>
 <div class="ladder">${QL.map((x,k)=>{const open=k<=L,b=S.quizBest[k];return `<button class="rung" data-l="${k}" aria-pressed="${k===qSel}" ${open?"":"disabled"}><span class="n">${k+1}</span>
  <span class="t"><b>${x.n}</b><span class="hint" style="margin:0">${k===0?"always open":open?`from ${x.need} words learnt`:`opens at ${x.need} words learnt`}${open&&b!=null?` · best ${b}/10`:""}</span></span>
  <span><span class="d">${x.d}</span><span class="chips">${Object.keys(x.mix).map(t=>`<span class="chip">${QT[t]}</span>`).join("")}</span></span></button>`}).join("")}</div>
 <div class="ctrls" style="margin-top:14px"><button class="btn pri" id="qgo">Start a level ${qSel+1} quiz →</button></div>
 ${sn<4?`<p class="hint">You haven’t studied many words yet, so this round uses unit 1’s words.</p>`:""}
 ${S.quizHist.length?`<h3 style="margin-top:26px;font-size:19px">Recent rounds</h3><table><tbody><tr><th>When</th><th>Level</th><th>Score</th></tr>${S.quizHist.slice(0,8).map(h=>`<tr><td>${new Date(h.t).toLocaleString([], {day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"})}</td><td>${h.l+1} · ${QL[h.l].n}</td><td>${h.s} / ${h.n}</td></tr>`).join("")}</tbody></table>`:""}
 <p class="hint" style="margin-top:18px">Spoken answers use your microphone and the same marking as the Stories${azGet()?" (Azure)":""}. The quiz doesn’t change your Learn schedule.</p></div>`;
 document.querySelectorAll(".rung").forEach(r=>r.onclick=()=>{qSel=+r.dataset.l;drawQuizHome()});$("qgo").onclick=()=>startQuiz(qSel)}
const strip=s=>s.normalize("NFD").replace(/[̀-ͯ]/g,"");
const ALT={de:["dom"],dem:["dom"],mig:["mej"],dig:["dej"],sig:["sej"],något:["nåt"],någon:["nån"],och:["å"]};
function checkTyped(ans,w,lvl){const a=ans.trim().toLowerCase().replace(/[.!?,;:"“”]/g,"").replace(/\s+/g," ");const ok=[w.w,...(ALT[w.w]||[])];
 if(!a)return{ok:false};for(const t of ok){if(a===t)return{ok:true,exact:true}}
 if(lvl<=2){for(const t of ok){if(strip(a)===strip(t))return{ok:true,note:`Mind the letters: it’s spelled “${w.w}”.`}}}
 if(lvl<=1){for(const t of ok){if(t.length>=4&&lev(strip(a),strip(t))<=1)return{ok:true,note:`Small typo: it’s spelled “${w.w}”.`}}}
 return{ok:false}}
function pickWords(lvl,n){const studied=W.map((_,i)=>i).filter(i=>st(i));const pool=studied.length>=4?studied:W.map((_,i)=>i).slice(0,25);
 const wt=i=>1+3*(S.quizMiss[W[i].w]||0)+(st(i)?st(i).l||0:0)+(lvl>=2&&/lrn/.test(status(i))?1:0);
 const out=[];const p=pool.slice();while(out.length<n&&p.length){const tot=p.reduce((a,i)=>a+wt(i),0);let r=Math.random()*tot,k=0;for(;k<p.length;k++){r-=wt(p[k]);if(r<=0)break}out.push(p.splice(Math.min(k,p.length-1),1)[0])}
 while(out.length<n)out.push(pool[Math.floor(Math.random()*pool.length)]);return out}
function distract(i,lvl,key){const w=W[i];let c=W.map((_,k)=>k).filter(k=>k!==i&&W[k][key]!==w[key]&&W[k].en!==w.en);
 if(lvl>=1){const sim=c.filter(k=>W[k].pos===w.pos||(key==="w"&&(W[k].w[0]===w.w[0]||Math.abs(W[k].w.length-w.w.length)<=1)));if(sim.length>=3)c=sim}
 return shuffle(c).slice(0,3)}
function startQuiz(lvl){qInit();const mix=QL[lvl].mix;let types=[];for(const [t,c] of Object.entries(mix))for(let k=0;k<c;k++)types.push(t);types=shuffle(types).slice(0,10);
 const words=pickWords(lvl,10);const needClip=t=>/fillGap|typeGap|sayLine/.test(t);
 const qs=types.map((t,k)=>{let i=words[k];if(needClip(t)&&!W[i].clip){const alt=words.concat(W.map((_,x)=>x)).find(x=>W[x].clip&&st(x))??W.findIndex(x=>x.clip);i=alt}return{t,i}});
 QZ={lvl,qs,k:0,score:0,res:[]};drawQ()}
function stopQuiz(){if(QZ&&QZ.stop)try{QZ.stop()}catch(e){}stopAudio()}
const gapLine=(i,fill)=>{const w=W[i],c=w.clip;return esc(c.t).replace(wre(w.w),(m,p1,p2)=>p1+(fill?`<b class="gapw">${p2}</b>`:`<span class="gap">_____</span>`))};
function drawQ(){const v=$("v-quiz"),Z=QZ;if(Z.k>=Z.qs.length)return quizDone();
 const q=Z.qs[Z.k],w=W[q.i],t=q.t;let body="";
 const mc=(opts,key)=>`<div class="opts">${opts.map(o=>`<button class="opt" data-o="${o}">${esc(W[o][key])}</button>`).join("")}</div>`;
 if(t==="mcMean")body=`<p class="qword">${esc(w.w)} <button class="say" id="qhear" aria-label="Hear it">▶</button></p><p class="hint">What does it mean?</p>`+mc(shuffle([q.i,...distract(q.i,Z.lvl,"en")]),"en");
 if(t==="mcSv")body=`<p class="qword">${esc(w.en)}</p><p class="hint">How do you say this in Swedish?</p>`+mc(shuffle([q.i,...distract(q.i,Z.lvl,"w")]),"w");
 if(t==="listenMean")body=`<p class="qword"><button class="btn pri sm" id="qhear">▶ Play the word</button></p><p class="hint">Listen. What does it mean?</p>`+mc(shuffle([q.i,...distract(q.i,Z.lvl,"en")]),"en");
 if(t==="fillGap")body=`<p class="qline">${gapLine(q.i)}</p><p class="hint">${esc(w.clip.en)}</p><p class="hint">Which word fills the gap?</p>`+mc(shuffle([q.i,...distract(q.i,Math.max(1,Z.lvl),"w")]),"w");
 const typeBox=`<form id="qform" class="row" autocomplete="off"><input class="srch" style="margin:0;flex:1 1 220px" id="qin" lang="sv" autocapitalize="off" spellcheck="false" placeholder="Type it in Swedish"><button class="btn pri sm" type="submit">Check</button></form><div class="row" style="margin-top:6px">${"åäö".split("").map(c=>`<button class="say" type="button" data-ch="${c}">${c}</button>`).join("")}</div>`;
 if(t==="typeSv")body=`<p class="qword">${esc(w.en)}</p><p class="hint">Type the Swedish word.</p>`+typeBox;
 if(t==="listenType")body=`<p class="qword"><button class="btn pri sm" id="qhear">▶ Play the word</button></p><p class="hint">Listen and type what you hear.</p>`+typeBox;
 if(t==="typeGap")body=`<p class="qline">${gapLine(q.i)}</p><p class="hint">${esc(w.clip.en)}</p><p class="hint">Type the missing word.</p>`+typeBox;
 const micBox=`<div class="row"><button class="btn rec" id="qrec">● Record your answer</button></div><div class="lvl" aria-hidden="true"><i id="qlvl"></i></div>`;
 if(t==="saySv")body=`<p class="qword">${esc(w.en)}</p><p class="hint">Say the Swedish word out loud.</p>`+micBox;
 if(t==="sayLine")body=`<p class="qline">${gapLine(q.i)}</p><p class="hint">${esc(w.clip.en)}</p><p class="hint">Say the whole line out loud, with the missing word filled in.</p>`+micBox;
 v.innerHTML=`<div class="qwrap"><div class="qinfo"><span>Level ${Z.lvl+1} · ${QL[Z.lvl].n} · question ${Z.k+1} of ${Z.qs.length}</span><span>Score ${Z.score}</span></div><div class="qbar"><i style="width:${Z.k/Z.qs.length*100}%"></i></div>
 <span class="chip">${QT[t]}</span><div id="qbody">${body}</div><div class="fb" id="fb" aria-live="polite"></div>
 <div class="row"><button class="link" id="qquit">← Leave this round</button></div></div>`;
 $("qquit").onclick=()=>{stopQuiz();QZ=null;drawQuizHome()};
 const hear=$("qhear");if(hear){hear.onclick=()=>play(w.aw,w.w);if(t!=="mcMean")setTimeout(()=>play(w.aw,w.w),300)}
 v.querySelectorAll(".opt").forEach(b=>b.onclick=()=>{const ok=+b.dataset.o===q.i;v.querySelectorAll(".opt").forEach(x=>{x.disabled=true;if(+x.dataset.o===q.i)x.classList.add("ok")});if(!ok)b.classList.add("no");answer(ok,ok?"":`It’s “${w.w}”.`)});
 const f=$("qform");if(f){const inp=$("qin");inp.focus();v.querySelectorAll("[data-ch]").forEach(b=>b.onclick=()=>{const p=inp.selectionStart??inp.value.length;inp.value=inp.value.slice(0,p)+b.dataset.ch+inp.value.slice(p);inp.focus();inp.setSelectionRange(p+1,p+1)});
  f.onsubmit=e=>{e.preventDefault();if(inp.disabled)return;const r=checkTyped(inp.value,w,Z.lvl);inp.disabled=true;f.querySelector("button[type=submit]").disabled=true;inp.style.borderColor=r.ok?"var(--good)":"var(--bad)";answer(r.ok,r.ok?(r.note||""):`It’s “${w.w}”${inp.value.trim()?`, not “${esc(inp.value.trim())}”`:""}.`)}}
 const rb=$("qrec");if(rb)rb.onclick=async()=>{if(rb.dataset.on){Z.stop&&Z.stop();return}const ref=t==="sayLine"?w.clip.t:w.w;rb.dataset.on=1;rb.textContent="■ Stop";$("fb").innerHTML=`<span class="hint">Listening…</span>`;
  let r;try{r=await captureSpeech(ref,"qlvl",fn=>Z.stop=fn)}catch(e){r={err:String(e.message||e)}}delete rb.dataset.on;rb.disabled=true;rb.textContent="● Recorded";
  if(r.err&&r.s==null){$("fb").innerHTML=`<span style="color:var(--bad)">${esc(r.err)}</span>`;rb.disabled=false;rb.textContent="● Try again";return}
  const pass=r.s!=null&&r.s>=(t==="sayLine"?65:60);Z.lastBlob=r.blob;
  answer(pass,`${r.s!=null?`Score ${r.s}%`:"Not marked"} · heard “${esc(r.heard||"nothing")}”. ${t==="sayLine"?`The line: “${esc(w.clip.t)}”.`:`It’s “${esc(w.w)}”.`}`,true)};
}
function answer(ok,msg,spoken){const Z=QZ,q=Z.qs[Z.k],w=W[q.i];if(Z.answered)return;Z.answered=true;
 if(ok)Z.score++;S.quizMiss[w.w]=Math.max(0,(S.quizMiss[w.w]||0)+(ok?-1:1));Z.res.push({t:q.t,i:q.i,ok});
 if(/fillGap|typeGap|sayLine/.test(q.t)){const ql=document.querySelector(".qline");if(ql)ql.innerHTML=gapLine(q.i,true)}
 $("fb").innerHTML=`${ok?`<b style="color:var(--good)">Rätt!</b>`:`<b style="color:var(--bad)">Inte riktigt.</b>`} ${msg} <span class="hint">${esc(w.w)} = ${esc(w.en)}</span>
 <div class="row"><button class="say" id="qw">▶ ${esc(w.w)}</button>${/fillGap|typeGap|sayLine/.test(q.t)&&w.clip?`<a class="say" data-clip="${q.i}" href="${ytl(w.clip.v,w.clip.s)}" target="_blank" rel="noopener">▶ Athina’s line</a>`:""}${spoken&&Z.lastBlob?`<button class="say" id="qme">▶ My answer</button>`:""}<span style="flex:1"></span><button class="btn sm pri" id="qnext">${Z.k===Z.qs.length-1?"See my score":"Next →"}</button></div>`;
 $("qw").onclick=()=>play(w.aw,w.w);if($("qme"))$("qme").onclick=()=>play(URL.createObjectURL(Z.lastBlob),"");
 $("qnext").onclick=()=>{stopAudio();Z.k++;Z.answered=false;Z.lastBlob=null;drawQ()};$("qnext").focus();save()}
function quizDone(){const Z=QZ;S.quizHist.unshift({t:now(),l:Z.lvl,s:Z.score,n:Z.qs.length});S.quizHist=S.quizHist.slice(0,30);S.quizBest[Z.lvl]=Math.max(S.quizBest[Z.lvl]??0,Z.score);save();
 $("v-quiz").innerHTML=`<div class="qwrap"><p class="hint">Level ${Z.lvl+1} · ${QL[Z.lvl].n}</p><p class="score">${Z.score}/${Z.qs.length}</p><p class="sub">${Z.score>=9?"Jättebra!":Z.score>=6?"Bra jobbat! The words you missed will come up more often.":"Keep going. The words you missed will come up more often."}</p>
 <table style="margin-top:14px"><tbody><tr><th></th><th>Word</th><th>Question</th></tr>${Z.res.map(r=>`<tr><td style="color:${r.ok?"var(--good)":"var(--bad)"};font-weight:800">${r.ok?"✓":"✗"}</td><td><b>${esc(W[r.i].w)}</b> <span class="hint">${esc(W[r.i].en)}</span></td><td class="hint">${QT[r.t]}</td></tr>`).join("")}</tbody></table>
 <div class="ctrls" style="margin-top:14px"><button class="btn pri" id="qa">Another level ${Z.lvl+1} round</button><button class="btn" id="qh">Back to levels</button></div></div>`;
 $("qa").onclick=()=>startQuiz(Z.lvl);$("qh").onclick=()=>{QZ=null;drawQuizHome()}}
/* one spoken answer: records until you pause, then marks it (Azure if a key is saved, otherwise the browser) */
async function captureSpeech(ref,lvlId,setStop){
 const stream=await getMic();const useAz=!!azGet(),useSR=!useAz&&!!SR;const chunks=[],alts=[];
 const mr=new MediaRecorder(stream);mr.ondataavailable=e=>e.data.size&&chunks.push(e.data);let rg=null,raf=0;
 const stop=()=>{if(mr.state!=="inactive")mr.stop();try{rg&&rg.stop()}catch(e){}cancelAnimationFrame(raf)};setStop(stop);
 const recDone=new Promise(r=>mr.onstop=r);let srDone=Promise.resolve();let srFail=!useSR;
 if(useSR){rg=new SR();rg.lang="sv-SE";rg.maxAlternatives=5;rg.interimResults=false;srDone=new Promise(r=>{rg.onresult=e=>{for(const x of e.results)for(let k=0;k<x.length;k++)alts.push(x[k].transcript)};rg.onend=()=>{if(mr.state!=="inactive")mr.stop();r()};rg.onerror=e=>{if(/network|not-allowed|service-not-allowed|language-not-supported/.test(e.error))srFail=true}});try{rg.start()}catch(e){srFail=true}}
 mr.start();
 try{const ac=new (window.AudioContext||window.webkitAudioContext)(),an=ac.createAnalyser();ac.createMediaStreamSource(stream).connect(an);an.fftSize=512;const buf=new Uint8Array(512);let spoke=false,quiet=0,t0=performance.now();
  const tick=()=>{an.getByteTimeDomainData(buf);let m=0;for(const v of buf)m=Math.max(m,Math.abs(v-128));const lv=Math.min(1,m/60);const el=$(lvlId);if(el)el.style.width=lv*100+"%";if(lv>.15){spoke=true;quiet=0}else if(spoke)quiet+=16;
   if((spoke&&quiet>1300)||performance.now()-t0>12000){stop();ac.close();return}raf=requestAnimationFrame(tick)};tick()}catch(e){setTimeout(stop,6000)}
 await recDone;await Promise.race([srDone,wait(2500)]);const blob=new Blob(chunks,{type:mr.mimeType||"audio/webm"});
 if(useAz){try{const a=await azureAssess(blob,ref);return{blob,s:a.s,heard:a.heard}}catch(e){return{blob,s:null,heard:"",err:"Azure couldn’t mark it: "+(e.message||e)}}}
 if(srFail)return{blob,s:null,heard:"",err:"This browser can’t mark spoken answers. Add an Azure key under Stories, or use Chrome, Edge or Safari online."};
 const sc=scoreLine(ref,alts.length?alts:[""]);return{blob,s:sc.s,heard:sc.heard||""}}

/* ---------- say it ---------- */
const wre=w=>new RegExp("(^|[^\\p{L}])("+w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+")(?=[^\\p{L}]|$)","iu");
const hi=(t,w)=>esc(t).replace(wre(w),'$1<span class="on">$2</span>');
const yg=t=>"https://youglish.com/pronounce/"+encodeURIComponent(t+":f")+"/swedish";
function sayIdx(){const q=$("q").value.trim().toLowerCase(),u=+$("sayUnit").value;return W.map((_,i)=>i).filter(i=>avail(i)&&(!$("onlyL").checked||st(i))&&(u<0||W[i].unit===u)&&(!q||W[i].w.includes(q)||W[i].en.toLowerCase().includes(q)))}
function drawSay(){const ids=sayIdx();
 $("saylist").innerHTML=ids.length?ids.map(i=>{const w=W[i],c=w.clip;return `<div class="sw"><h3>${w.n}. ${esc(w.w)} <small>${esc(w.en)} · sounds like ${esc(w.snd)} · ${ST[status(i)][0]}</small></h3>
 <div class="ln"><button class="say" data-a="${i}:w" aria-label="Play word">▶</button><span>${esc(w.w)}</span></div>
 <div class="ln"><button class="say" data-a="${i}:c" aria-label="Play phrase">▶</button><div><span>${hi(w.ch,w.w)}</span><i>${esc(w.chEn)}</i></div></div>
 ${c?`<a class="ec" data-clip="${i}" href="${ytl(c.v,c.s)}" target="_blank" rel="noopener"><span class="t">▶ Hear it spoken</span><span><b>${hi(c.t,w.w)}</b><i>${esc(c.en)}</i></span></a>`:`<p class="hint">This word doesn’t come up in Athina’s two vlogs. Hear other women say it on YouGlish:</p>`}
 <div class="yg"><a href="${yg(w.w)}" target="_blank" rel="noopener">More women saying “${esc(w.w)}” ↗</a></div></div>`}).join(""):`<p class="hint">No words match.</p>`;
 if(ids.length&&!ids.includes(di))di=ids[0];drawDrill("")}
$("saylist").addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(!b)return;dStop();const [i,k]=b.dataset.a.split(":");const w=W[+i];k==="w"?play(w.aw,w.w):play(w.ac,w.ch)});
let di=0,dRun=0;const wait=ms=>new Promise(r=>setTimeout(r,ms));
function drawDrill(step){const w=W[di];$("d-word").textContent=w.n+". "+w.w+"  ·  "+w.snd;$("d-chunk").textContent=w.ch+" — "+w.chEn;$("d-sent").innerHTML=w.clip?hi(w.clip.t,w.w):"";$("d-step").textContent=step||""}
function dStop(){dRun++;stopAudio();$("d-play").textContent="Start drill"}
async function drill(){const me=++dRun;$("d-play").textContent="Stop";const w=W[di];
 for(const [lab,src,t] of [["Word",w.aw,w.w],["Phrase",w.ac,w.ch]]){if(me!==dRun)return;drawDrill(lab);$("d-stat").textContent="Listen…";await play(src,t);if(me!==dRun)return;$("d-stat").textContent="Din tur! Say it out loud.";await wait(1200+t.length*90)}
 if(me===dRun){$("d-stat").textContent="Bra! Press Next word, or hear it in real speech under Hear them spoken.";$("d-play").textContent="Start drill";drawDrill("")}}
$("d-play").onclick=()=>{$("d-play").textContent==="Stop"?dStop():drill()};
$("d-next").onclick=()=>{dStop();const ids=sayIdx();if(!ids.length)return;di=ids[(ids.indexOf(di)+1)%ids.length];drawDrill("");drill()};
$("onlyL").onchange=drawSay;$("q").oninput=drawSay;$("sayUnit").onchange=drawSay;

/* ---------- dialogues ---------- */
const unitWords=u=>new Set(W.filter(w=>w.unit===u).map(w=>w.w));
const tokRe=/([\p{L}]+)/gu;
function markNew(text,u){const set=unitWords(u);return esc(text).replace(tokRe,m=>set.has(m.toLowerCase())?`<mark class="nw">${m}</mark>`:m)}
const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu," ").split(/\s+/).filter(Boolean);
function lev(a,b){const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=1;j<=b.length;j++)d[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]}
function scoreLine(target,heardAlts){ // best of the recogniser's alternatives; word-level alignment with near-matches
 let best={s:0,marks:[]};const T=norm(target);
 for(const h of heardAlts){const H=norm(h);const n=T.length,m=H.length;const dp=Array.from({length:n+1},()=>Array(m+1).fill(0));
  const sim=(a,b)=>{if(a===b)return 1;const r=1-lev(a,b)/Math.max(a.length,b.length);return r>=.67?.6:0};
  for(let i=1;i<=n;i++)for(let j=1;j<=m;j++)dp[i][j]=Math.max(dp[i-1][j],dp[i][j-1],dp[i-1][j-1]+sim(T[i-1],H[j-1]));
  const marks=Array(n).fill("miss");let i=n,j=m;while(i>0&&j>0){const s=sim(T[i-1],H[j-1]);if(s>0&&dp[i][j]===dp[i-1][j-1]+s){marks[i-1]=s===1?"ok":"near";i--;j--}else if(dp[i-1][j]>=dp[i][j-1])i--;else j--}
  const got=dp[n][m],extra=Math.max(0,m-n)*.25;const s=Math.max(0,Math.round(100*(got-extra)/n));if(s>=best.s)best={s,marks,heard:h}}
 return best}
function markScored(text,marks,ws){let k=0;return esc(text).replace(tokRe,m=>{const i=k++,c=marks[i]||"miss";return `<span class="wd ${c}"${ws&&ws[i]!=null?` title="${ws[i]}/100"`:""}>${m}</span>`})}
const grd=s=>s>=90?["Utmärkt!","var(--good)"]:s>=75?["Bra!","var(--good)"]:s>=50?["Okej","var(--warn)"]:["Försök igen","var(--bad)"];

/* recordings kept in this browser (IndexedDB) */
const idb=new Promise(res=>{try{const r=indexedDB.open("s100-takes",1);r.onupgradeneeded=()=>r.result.createObjectStore("takes",{keyPath:"id"});r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)}catch(e){res(null)}});
async function putTake(t){const db=await idb;if(!db)return false;return new Promise(r=>{const x=db.transaction("takes","readwrite");x.objectStore("takes").put(t);x.oncomplete=()=>r(true);x.onerror=()=>r(false)})}
async function getTakes(){const db=await idb;if(!db)return[];return new Promise(r=>{const q=db.transaction("takes").objectStore("takes").getAll();q.onsuccess=()=>r(q.result||[]);q.onerror=()=>r([])})}
async function delTake(id){const db=await idb;if(!db)return;return new Promise(r=>{const x=db.transaction("takes","readwrite");x.objectStore("takes").delete(id);x.oncomplete=r})}

const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let micStream=null,mode=null,P=null; // P = practice session
async function getMic(){if(micStream&&micStream.active)return micStream;micStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});return micStream}

async function drawDlgList(){
 const takes=await getTakes();const az=azGet();
 $("dlgbox").innerHTML=`<details class="azbox"${az?"":" open"}><summary><b>Pronunciation marking:</b> ${az?`Azure, region ${esc(az.region)}`:"your browser’s speech recognition (add Azure for proper marking)"}</summary>
 <p class="hint">Azure Speech scores each recording against the exact words of its line: accuracy, fluency and completeness, word by word. Paste a key from your Azure Speech resource (Azure portal → your Speech resource → Keys and Endpoint). When you’re signed in, the key is saved with your account (shared with your German Dashboard) so your other devices get it too; it is never put in the page’s code.</p>
 <div class="row"><input class="srch" style="margin:0;flex:2 1 260px" id="azKey" type="password" autocomplete="off" placeholder="${az?"Key saved · paste a new one to replace it":"Azure Speech key"}" aria-label="Azure Speech key">
 <input class="srch" style="margin:0;flex:1 1 140px" id="azReg" list="azRegs" value="${esc(az?az.region:"westeurope")}" aria-label="Azure region"><datalist id="azRegs"><option value="westeurope"><option value="northeurope"><option value="uksouth"><option value="swedencentral"><option value="eastus"><option value="westus2"><option value="southeastasia"></datalist></div>
 <div class="row"><button class="btn sm pri" id="azSave">Save key</button><button class="btn sm" id="azTest" ${az?"":"disabled"}>Test the marking</button><select id="azDlg" aria-label="Dialogue to test">${DL.map(d=>`<option value="${d.id}">${esc(d.title)}</option>`).join("")}</select>${az?`<button class="btn sm" id="azDel">Remove key</button>`:""}</div>
 <div id="azOut" aria-live="polite"></div></details>
 `+`<p class="sub" style="margin-top:0">A short story for every 25 words. Each one mostly uses its own 25 words plus words from earlier units; in each story, that unit’s new words are underlined. Listen first, then speak every line yourself.</p>
 <div class="dlist" style="margin-top:16px">${DL.map(d=>{const u=d.unit,ws=W.filter(w=>w.unit===u),k=ws.filter(w=>st(W.indexOf(w))).length,r=S.dlg[d.id],lk=storyLock(d);
  return `<button class="dcard${lk?" locked":""}" data-d="${d.id}" ${lk?`aria-disabled="true" title="${esc(lk)}"`:""}>${lk?`<span class="lockt">🔒 Locked</span>`:""}<i>Story ${DL.indexOf(d)+1} · words ${u*25+1}–${u*25+25}</i><b>${esc(d.title)}</b><i>${esc(d.en)} · ${d.lines.length} lines</i><div class="meter"><i style="width:${k*4}%"></i></div><i>${k}/25 words started${r?` · best score ${r.best}%`:""}</i>${lk?`<i class="lockwhy">${esc(lk)}</i>`:""}</button>`}).join("")}</div>
 ${takes.length?`<h3 style="margin-top:26px">Your saved recordings</h3><div id="takes">${takes.sort((a,b)=>b.ts-a.ts).map(t=>{const d=DL.find(x=>x.id===t.dlg);return `<div class="sw" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b style="flex:1 1 200px">${esc(d?d.title:t.dlg)}${t.role&&t.role!=="all"?` (${esc(t.role)}’s part)`:""} · ${t.score}${t.score==="–"?"":"%"}<small class="hint" style="display:block;font-weight:400">${new Date(t.ts).toLocaleString()}</small></b><button class="say" data-play="${t.id}">▶ Play</button><button class="say" data-dl="${t.id}">Download</button><button class="say" data-del="${t.id}">Delete</button></div>`}).join("")}</div>`:""}`;
 $("dlgbox").querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>{const d=DL.find(x=>x.id===b.dataset.d);if(storyLock(d)){b.classList.remove("shake");void b.offsetWidth;b.classList.add("shake");return}openDlg(b.dataset.d)});
 $("azSave").onclick=()=>{const k=$("azKey").value.trim(),r=$("azReg").value.trim().toLowerCase().replace(/\s+/g,"");const cur=azGet();if(!k&&!cur){$("azOut").textContent="Paste your key first.";return}
  try{localStorage.setItem(AZK,JSON.stringify({key:k||cur.key,region:r||"westeurope"}))}catch(e){$("azOut").textContent="This browser won’t store the key.";return}azShare(k||cur.key,r||"westeurope");drawDlgList().then(()=>{$("azOut").textContent="Saved. Press Test the marking to check it.";document.querySelector(".azbox").open=true})};
 if($("azDel"))$("azDel").onclick=()=>{try{localStorage.removeItem(AZK)}catch(e){}drawDlgList()};
 $("azTest").onclick=()=>azSelfTest(DL.find(d=>d.id===$("azDlg").value));
 $("dlgbox").querySelectorAll("[data-play]").forEach(b=>b.onclick=async()=>{const t=(await getTakes()).find(x=>x.id===b.dataset.play);if(t)showResult(DL.find(x=>x.id===t.dlg),t.lines.map(l=>l&&l.blob&&l.blob.size?l:null),true,undefined,t.role||"all")});
 $("dlgbox").querySelectorAll("[data-dl]").forEach(b=>b.onclick=async()=>{const t=(await getTakes()).find(x=>x.id===b.dataset.dl);if(t){const d=DL.find(x=>x.id===t.dlg);downloadTake(await seqBlobs(d,t.lines.map(l=>l&&l.blob&&l.blob.size?l:null),t.role||"all"),t.dlg)}});
 $("dlgbox").querySelectorAll("[data-del]").forEach(b=>b.onclick=async e=>{if(b.dataset.c){await delTake(b.dataset.del);drawDlgList()}else{b.dataset.c=1;b.textContent="Tap again to delete"}});
}
async function azSelfTest(d){const out=$("azOut");$("azTest").disabled=true;
 out.innerHTML=`<p class="hint">Marking each line’s own recording against its own words, then against a different line’s words. The first score should be high and the second low; that proves recordings are marked against the right line.</p><table><thead><tr><th>Line</th><th>Own line</th><th>Wrong line</th><th></th></tr></thead><tbody id="azRows"></tbody></table><p id="azSum" class="hint"></p>`;
 let pass=0,n=0;
 for(let j=0;j<d.lines.length;j++){const l=d.lines[j],o=d.lines[(j+3)%d.lines.length];const tr=document.createElement("tr");tr.innerHTML=`<td>${esc(l.sv)}</td><td>…</td><td>…</td><td></td>`;$("azRows").appendChild(tr);
  try{const blob=await (await fetch(l.a)).blob();const a=await azureAssess(blob,l.sv);tr.cells[1].innerHTML=`<b>${a.s}</b> <small>heard “${esc(a.heard)}”</small>`;
   const b=await azureAssess(blob,o.sv);tr.cells[2].textContent=b.s;const ok=a.s>=70&&a.s-b.s>=25;n++;if(ok)pass++;tr.cells[3].innerHTML=ok?`<span style="color:var(--good)">✓</span>`:`<span style="color:var(--bad)">check</span>`}
  catch(e){tr.cells[1].colSpan=3;tr.cells[1].textContent="Error: "+(e.message||e);tr.cells[2].remove();tr.cells[2].remove();$("azSum").textContent=/1006|401|403|auth|subscription|key/i.test(String(e))?"Azure refused the key or region. Check both in the Azure portal.":/language|locale|sv-SE/i.test(String(e))?"Azure says Swedish isn’t available for pronunciation assessment in this region.":"";$("azTest").disabled=false;return}}
 $("azSum").innerHTML=pass===n?`<b style="color:var(--good)">All ${n} lines passed.</b> Each recording scores high against its own line and low against another, so marking is lined up correctly.`:`<b>${pass} of ${n} lines passed.</b> Lines marked “check” scored lower than expected against their own words.`;$("azTest").disabled=false}
let lrun=0;
const WBY={};W.forEach(w=>WBY[w.w]=w);const GL=D.gloss||{};const DS={rate:1,en:true};
function tipFor(t){const k=t.toLowerCase(),w=WBY[k];if(w)return `${t}: ${w.en} · word no. ${w.n}`;const g=GL[k];return g?`${t}: ${g}`:t}
function wordsHtml(text,u){const set=unitWords(u);return esc(text).replace(tokRe,m=>`<span class="wd${set.has(m.toLowerCase())?" nw":""}" tabindex="0" data-tip="${esc(tipFor(m))}">${m}</span>`)}
function storyHead(d,mode){const n=DL.indexOf(d)+1,u=d.unit;
 return `<button class="link" id="back">← All stories</button>
 <h2 style="margin-top:12px;font-size:28px">Story ${n}: ${esc(d.title)} <span class="hint" style="font-size:18px;font-weight:500"><i>${esc(d.en)}</i></span></h2>
 <div class="hint" style="font-size:15px">${esc(d.scene)} Underlined: your new words ${u*25+1}–${u*25+25}. Hover over or tap any word for its meaning.</div>
 <div class="pills"><button class="spill" data-t="listen" aria-pressed="${mode==="listen"}">1 · Listen</button><button class="spill" data-t="speak" aria-pressed="${mode==="speak"}">2 · Speak</button></div>`}
function bindStoryHead(d){$("back").onclick=()=>{stopAll();drawDlgList()};
 document.querySelectorAll(".pills .spill").forEach(p=>p.onclick=()=>{stopAll();p.dataset.t==="listen"?openDlg(d.id):startPractice(d)})}
/* a story opens once every word it uses has been started: its own 25 and all earlier units' */
function storyLock(d){if(!d)return"";const need=W.map((w,i)=>[w,i]).filter(([w])=>w.unit<=d.unit),miss=need.filter(([,i])=>!st(i)),own=need.filter(([w])=>w.unit===d.unit),ownMiss=own.filter(([,i])=>!st(i)).length;
 if(!miss.length)return"";const earlier=miss.length-ownMiss;
 return `Opens when you’ve started all its words: ${ownMiss} of this story’s 25 still to start${earlier?`, plus ${earlier} from earlier stories`:""}.`}
function openDlg(id){if(storyLock(DL.find(x=>x.id===id)))return drawDlgList();try{const dd=DL.find(x=>x.id===id);if(dd)preload(dd.lines.map(l=>l.a))}catch(e){}
 const d=DL.find(x=>x.id===id);stopAll();const first=d.lines[0].sp;
 $("dlgbox").innerHTML=storyHead(d,"listen")+`<div class="ctrls"><button class="btn pri" id="all">▶ Play the story</button><span class="seg" id="srate"><button data-v="slow" aria-pressed="${DS.rate<1}">Slow</button><button data-v="normal" aria-pressed="${DS.rate===1}">Normal</button></span><button class="btn" id="enb">${DS.en?"Hide English":"Show English"}</button></div>
 <div class="chat" id="script">${d.lines.map((l,j)=>{const side=l.sp===first?"a":"b";return `<div class="msg ${side}" data-n="${j}" id="l${j}" role="button" tabindex="0" aria-label="Play line ${j+1}"><span class="av ${l.sp==="Maja"?"a":"b"}">${esc(l.sp[0])}</span><div class="bub"><div class="sp">${esc(l.sp)}</div><div class="dl2">${wordsHtml(l.sv,d.unit)}</div><div class="en"${DS.en?"":" hidden"}>${esc(l.en)}</div></div></div>`}).join("")}</div>
 <div class="gloss" id="gloss">Hover over or tap a word to see what it means.</div>`;
 bindStoryHead(d);
 const chat=$("script"),gl=$("gloss");
 const showTip=el=>{gl.textContent=el.dataset.tip;document.querySelectorAll(".wd.on").forEach(x=>x.classList.remove("on"));el.classList.add("on")};
 chat.addEventListener("mouseover",e=>{const w=e.target.closest(".wd");if(w)showTip(w)});
 chat.addEventListener("focusin",e=>{const w=e.target.closest(".wd");if(w)showTip(w)});
 const playLine=async j=>{lrun++;const me=lrun;cueLine(j);await play(d.lines[j].a,d.lines[j].sv,DS.rate);if(me===lrun)cueLine(-1)};
 chat.addEventListener("click",e=>{const w=e.target.closest(".wd");if(w){showTip(w);return}const m=e.target.closest(".msg");if(m)playLine(+m.dataset.n)});
 chat.addEventListener("keydown",e=>{if(e.key!=="Enter")return;const w=e.target.closest(".wd");if(w){showTip(w);return}const m=e.target.closest(".msg");if(m)playLine(+m.dataset.n)});
 document.querySelectorAll("#srate button").forEach(b=>b.onclick=()=>{DS.rate=b.dataset.v==="slow"?.75:1;document.querySelectorAll("#srate button").forEach(x=>x.setAttribute("aria-pressed",x===b))});
 $("enb").onclick=()=>{DS.en=!DS.en;document.querySelectorAll("#script .en").forEach(x=>x.hidden=!DS.en);$("enb").textContent=DS.en?"Hide English":"Show English"};
 $("all").onclick=async()=>{if($("all").dataset.on){lrun++;stopAudio();$("all").textContent="▶ Play the story";delete $("all").dataset.on;cueLine(-1);return}
  const me=++lrun;$("all").dataset.on=1;$("all").textContent="■ Stop";
  for(let j=0;j<d.lines.length;j++){if(me!==lrun)return;cueLine(j);await play(d.lines[j].a,d.lines[j].sv,DS.rate);await wait(350)}
  if(me===lrun){cueLine(-1);$("all").textContent="▶ Play the story again";delete $("all").dataset.on}};
}
function cueLine(j){document.querySelectorAll("#script .msg, #script .dl").forEach((x,k)=>x.classList.toggle("cur",k===j));if(j>=0)$("l"+j)?.scrollIntoView({block:"nearest",behavior:"smooth"})}
function stopAll(){lrun++;stopAudio();stopRec()}

function startPractice(d){
 stopAll();const sp=[...new Set(d.lines.map(l=>l.sp))];
 $("dlgbox").innerHTML=storyHead(d,"speak")+`<div class="card2"><h3>How do you want to practise?</h3>
  <p class="hint" style="font-size:15px">Speak every line, or take one part while the other character’s lines are read to you.</p>
  <div class="ctrls"><button class="btn pri" data-r="all">Every line</button>${sp.map(n=>`<button class="btn" data-r="${esc(n)}">${esc(n)}’s part</button>`).join("")}</div></div>`;
 bindStoryHead(d);
 document.querySelectorAll(".card2 [data-r]").forEach(b=>b.onclick=()=>startRole(d,b.dataset.r));
}
async function startRole(d,role){
 if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder){practiceBlocked(d,"This browser can’t record audio.");return}
 try{await getMic()}catch(e){practiceBlocked(d,/claude/.test(location.hostname)?"Claude pages can’t use the microphone.":"Microphone access was blocked. Allow it in your browser’s address bar, then try again.");return}
 P={d,role,j:0,takes:d.lines.map(()=>null),heard:d.lines.map(()=>false),rate:1};drawPractice();
}
const mine=(l,role)=>role==="all"||l.sp===role;
function practiceBlocked(d,why){$("dlgbox").innerHTML=storyHead(d,"speak");bindStoryHead(d);$("dlgbox").insertAdjacentHTML("beforeend",`<div class="notice"><b>${esc(why)}</b> ${window.PRACTICE_URL&&location.href.indexOf(window.PRACTICE_URL)!==0?`Open the practice site to record and get scored: <a href="${window.PRACTICE_URL}#dlg" target="_blank" rel="noopener">${window.PRACTICE_URL.replace("https://","")}</a>`:""}</div>`)}
function scoreHtml(t){if(!t)return"";
 if(t.s==null)return `<p class="heard"><b>Recorded, but not marked.</b> ${t.err?esc(t.err):"This browser can’t mark it: add an Azure key under Stories, or use Chrome, Edge or Safari online."}</p>`;
 return `<div class="row" style="margin-top:4px;align-items:baseline"><span class="big-score" style="color:${grd(t.s)[1]}">${t.s}%</span><b style="color:${grd(t.s)[1]}">${grd(t.s)[0]}</b>${t.az?`<span class="hint">accuracy ${t.az.acc} · fluency ${t.az.flu} · completeness ${t.az.comp}</span>`:""}</div>
 <p class="heard">${t.by==="azure"?"Marked by Azure pronunciation assessment against this line":"Marked by your browser’s speech recognition"} · heard: “${esc(t.heard)||"nothing"}”${t.az?" · hover a word for its score":""}</p>
 <p class="legend2"><span class="wd ok">said</span><span class="wd near">nearly</span><span class="wd miss">missed</span></p>`}
function drawPractice(){
 const d=P.d,j=P.j,l=d.lines[j],t=P.takes[j],my=mine(l,P.role),last=j===d.lines.length-1,first=d.lines[0].sp;
 const side=l.sp===first?"a":"b",ready=my?!!t:P.heard[j];
 $("dlgbox").innerHTML=storyHead(d,"speak")+`<div class="dstage">
  <div class="dprog">${d.lines.map((x,k)=>`<i class="${k<j||(k===j&&ready)?"pc":""}${k===j?" now":""}${mine(x,P.role)?"":" them"}"></i>`).join("")}</div>
  <div class="hint" style="margin:0">Line ${j+1} of ${d.lines.length} · ${my?`<b style="color:var(--good)">Your turn: say this line</b>`:`<b style="color:var(--blue)">Listen: ${esc(l.sp)}’s line</b>`}</div>
  <div class="msg ${side}" style="cursor:default;max-width:100%"><span class="av ${l.sp==="Maja"?"a":"b"}">${esc(l.sp[0])}</span><div class="bub"><div class="sp">${esc(l.sp)}</div><div class="bigline" id="psv">${t?markScored(l.sv,t.marks,t.ws):wordsHtml(l.sv,d.unit)}</div><div class="en">${esc(l.en)}</div></div></div>
  <div class="ctrls"><button class="btn" id="model">▶ Listen</button><span class="seg" id="prate"><button data-v="slow" aria-pressed="${P.rate<1}">Slow</button><button data-v="normal" aria-pressed="${P.rate===1}">Normal</button></span>${my?`<button class="btn rec" id="rec">● ${t?"Record again":"Record"}</button><button class="btn" id="mine" ${t?"":"disabled"}>▶ My recording</button>`:""}</div>
  ${my?`<div class="lvl" aria-hidden="true"><i id="lvl"></i></div>`:""}
  <div id="sc">${my?(t?scoreHtml(t)+`<p class="hint" id="pstat" aria-live="polite">Happy with it? Go on, or record again.</p>`:`<p class="hint" id="pstat" aria-live="polite">Listen, then press <b>Record</b> and say the line. Recording stops by itself when you pause.</p>`):`<p class="hint" id="pstat" aria-live="polite">${P.heard[j]?"Your turn is next.":"Playing "+esc(l.sp)+"’s line…"}</p>`}</div>
  <div class="gloss" id="gloss">Hover over or tap a word to see what it means.</div>
  <div class="ctrls" style="justify-content:space-between"><button class="btn" id="prev" ${j?"":"disabled"}>← Back</button><button class="btn pri" id="nextl" ${ready?"":"disabled"}>${last?"Finish ✓":"Next line →"}</button></div>
 </div>`;
 bindStoryHead(d);
 const gl=$("gloss"),line=$("psv");const tip=e=>{const w=e.target.closest(".wd");if(w&&w.dataset.tip)gl.textContent=w.dataset.tip;else if(w&&w.title)gl.textContent=w.textContent+": "+w.title};
 line.addEventListener("mouseover",tip);line.addEventListener("click",tip);
 document.querySelectorAll("#prate button").forEach(b=>b.onclick=()=>{P.rate=b.dataset.v==="slow"?.75:1;document.querySelectorAll("#prate button").forEach(x=>x.setAttribute("aria-pressed",x===b))});
 $("model").onclick=()=>play(l.a,l.sv,P.rate);
 if($("mine"))$("mine").onclick=()=>{if(t)play(URL.createObjectURL(t.blob),"")};
 $("prev").onclick=()=>{stopAll();P.j--;drawPractice()};
 const go=()=>{stopAll();if(last)finishPractice();else{P.j++;drawPractice();const nl=d.lines[P.j];if(mine(nl,P.role))setTimeout(()=>$("model")?.click(),250)}};
 $("nextl").onclick=go;
 if($("rec"))$("rec").onclick=()=>recording?stopRec():record();
 if(!my&&!P.heard[j]){const me=++lrun,jj=j;play(l.a,l.sv,P.rate).then(()=>{if(me!==lrun||!P||P.j!==jj)return;P.heard[jj]=true;setTimeout(()=>{if(me===lrun&&P&&P.j===jj)go()},500)})}
}
let recording=false,rec=null,recog=null,meterRAF=0,silenceT=0;
function stopRec(){if(rec&&rec.state!=="inactive")rec.stop();try{recog&&recog.stop()}catch(e){}cancelAnimationFrame(meterRAF);clearTimeout(silenceT)}
/* ---------- Azure pronunciation assessment (key stays in this browser only) ---------- */
const AZK="s100-azure";
const azGet=()=>{try{const x=JSON.parse(localStorage.getItem(AZK));return x&&x.key&&x.region?x:null}catch(e){return null}};
let sdkP=null;
function loadSDK(){if(window.SpeechSDK)return Promise.resolve();if(sdkP)return sdkP;
 const vs=["1.44.0","1.41.0","1.38.0"];sdkP=(async()=>{for(const v of vs){try{await new Promise((res,rej)=>{const sc=document.createElement("script");sc.src=`https://cdn.jsdelivr.net/npm/microsoft-cognitiveservices-speech-sdk@${v}/distrib/browser/microsoft.cognitiveservices.speech.sdk.bundle-min.js`;sc.onload=res;sc.onerror=rej;document.head.appendChild(sc)});if(window.SpeechSDK)return}catch(e){}}throw new Error("Couldn’t load Azure’s speech library.")})();sdkP.catch(()=>{sdkP=null});return sdkP}
async function toPCM16(blob){const ac=new (window.AudioContext||window.webkitAudioContext)();const buf=await ac.decodeAudioData(await blob.arrayBuffer());try{ac.close()}catch(e){}
 const len=Math.ceil((buf.duration+.6)*16000),oc=new OfflineAudioContext(1,len,16000),src=oc.createBufferSource();src.buffer=buf;src.connect(oc.destination);src.start(.1);const r=await oc.startRendering();
 const f=r.getChannelData(0),o=new Int16Array(f.length);for(let i=0;i<f.length;i++)o[i]=Math.max(-1,Math.min(1,f[i]))*32767;return o.buffer}
async function azureAssess(blob,ref){const az=azGet();if(!az)throw new Error("No Azure key saved.");await loadSDK();const sdk=window.SpeechSDK;
 const pcm=await toPCM16(blob);const cfg=sdk.SpeechConfig.fromSubscription(az.key,az.region);cfg.speechRecognitionLanguage="sv-SE";
 const ps=sdk.AudioInputStream.createPushStream(sdk.AudioStreamFormat.getWaveFormatPCM(16000,16,1));ps.write(pcm);ps.close();
 const rec=new sdk.SpeechRecognizer(cfg,sdk.AudioConfig.fromStreamInput(ps));
 const pa=new sdk.PronunciationAssessmentConfig(ref,sdk.PronunciationAssessmentGradingSystem.HundredMark,sdk.PronunciationAssessmentGranularity.Phoneme,true);pa.applyTo(rec);
 const result=await new Promise((res,rej)=>rec.recognizeOnceAsync(res,rej));try{rec.close()}catch(e){}
 if(result.reason===sdk.ResultReason.Canceled){const c=sdk.CancellationDetails.fromResult(result);throw new Error(c.errorDetails||"Azure cancelled the request.")}
 const T=(ref.match(/\p{L}+/gu)||[]).map(x=>x.toLowerCase());
 if(result.reason!==sdk.ResultReason.RecognizedSpeech)return{s:0,marks:T.map(()=>"miss"),ws:T.map(()=>0),heard:"",az:{acc:0,flu:0,comp:0}};
 const j=JSON.parse(result.properties.getProperty(sdk.PropertyId.SpeechServiceResponse_JsonResult));const nb=(j.NBest||[])[0]||{};const P=nb.PronunciationAssessment||{};
 const words=(nb.Words||[]).filter(w=>(w.PronunciationAssessment||{}).ErrorType!=="Insertion");
 const marks=[],ws=[];let k=0;
 for(const t of T){let hit=-1;for(let q=k;q<Math.min(words.length,k+3);q++){const a=String(words[q].Word||"").toLowerCase();if(a===t||(a.length>2&&1-lev(a,t)/Math.max(a.length,t.length)>=.6)){hit=q;break}}
  if(hit<0){marks.push("miss");ws.push(0);continue}k=hit+1;const pw=words[hit].PronunciationAssessment||{},acc=Math.round(pw.AccuracyScore??0);
  ws.push(pw.ErrorType==="Omission"?0:acc);marks.push(pw.ErrorType==="Omission"?"miss":acc>=80&&pw.ErrorType!=="Mispronunciation"?"ok":acc>=60?"near":"miss")}
 const score=Math.round(P.PronScore??((P.AccuracyScore||0)*.6+(P.FluencyScore||0)*.2+(P.CompletenessScore||0)*.2));
 return{s:score,marks,ws,heard:result.text||nb.Display||"",az:{acc:Math.round(P.AccuracyScore||0),flu:Math.round(P.FluencyScore||0),comp:Math.round(P.CompletenessScore||0)}}}

async function record(){
 stopAudio();let stream;try{stream=await getMic()}catch(e){$("pstat").textContent="Microphone blocked.";return}
 const dd=P.d,jj=P.j,target=dd.lines[jj].sv,useAz=!!azGet(),useSR=!useAz&&!!SR; // the line is fixed when you press Record
 const chunks=[],alts=[];let recDone=false,recogDone=!useSR,srFail=!useSR;
 rec=new MediaRecorder(stream);rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
 const finish=async()=>{if(!recDone||!recogDone)return;recDone=false;const blob=new Blob(chunks,{type:rec.mimeType||"audio/webm"});recording=false;
  let take;
  if(useAz){if(P&&P.d===dd&&P.j===jj){$("pstat").textContent="Marking with Azure…";$("rec").disabled=true}
   try{take={blob,...await azureAssess(blob,target),by:"azure"}}catch(e){take={blob,s:null,marks:(target.match(/\p{L}+/gu)||[]).map(()=>""),heard:null,by:"azure",err:String(e.message||e)}}}
  else{const sc=!srFail?scoreLine(target,alts.length?alts:[""]):{s:null,marks:norm(target).map(()=>""),heard:null};take={blob,s:sc.s,marks:sc.marks,heard:!srFail?(sc.heard??""):null,by:"browser"}}
  take.line=jj;take.ref=target;
  if(P&&P.d===dd){P.takes[jj]=take;if(P.j===jj){drawPractice();setTimeout(()=>play(URL.createObjectURL(blob),""),150)}}};
 rec.onstop=()=>{recDone=true;finish()};
 if(useSR){recog=new SR();recog.lang="sv-SE";recog.interimResults=false;recog.maxAlternatives=5;recog.continuous=false;
  recog.onresult=e=>{for(const r of e.results){for(let k=0;k<r.length;k++)alts.push(r[k].transcript)}};
  recog.onend=()=>{recogDone=true;if(rec.state!=="inactive")rec.stop();finish()};recog.onerror=e=>{if(/network|not-allowed|service-not-allowed|language-not-supported/.test(e.error))srFail=true};try{recog.start()}catch(e){recogDone=true}}
 rec.start();recording=true;$("rec").textContent="■ Stop";$("pstat").textContent="Recording… say the line.";
 try{const ac=new (window.AudioContext||window.webkitAudioContext)(),src=ac.createMediaStreamSource(stream),an=ac.createAnalyser();an.fftSize=512;src.connect(an);const buf=new Uint8Array(an.fftSize);let spoke=false,quiet=0,t0=performance.now();
  const tick=()=>{an.getByteTimeDomainData(buf);let m=0;for(const v of buf)m=Math.max(m,Math.abs(v-128));const lv=Math.min(1,m/60);const el=$("lvl");if(el)el.style.width=(lv*100)+"%";
   if(lv>.15){spoke=true;quiet=0}else if(spoke)quiet+=16;if((spoke&&quiet>1400)||performance.now()-t0>15000){stopRec();ac.close();return}meterRAF=requestAnimationFrame(tick)};tick()}catch(e){silenceT=setTimeout(stopRec,8000)}
}
const avg=(lines,d,role)=>{const idx=d.lines.map((l,k)=>k).filter(k=>mine(d.lines[k],role||"all"));const sc=idx.map(k=>lines[k]).filter(t=>t&&t.s!=null);return sc.length?Math.round(sc.reduce((a,t)=>a+t.s,0)/idx.length):null};
function finishPractice(){const d=P.d,lines=P.takes,role=P.role;const total=avg(lines,d,role);
 if(total!=null){const r=S.dlg[d.id]||{best:0,n:0};r.best=Math.max(r.best,total);r.last=total;r.n++;S.dlg[d.id]=r;save()}
 showResult(d,lines,false,total,role)}
async function seqBlobs(d,lines,role){const out=[];for(let k=0;k<d.lines.length;k++){if(lines[k]&&lines[k].blob&&lines[k].blob.size)out.push(lines[k].blob);else if(!mine(d.lines[k],role||"all")){try{out.push(await (await fetch(d.lines[k].a)).blob())}catch(e){}}}return out}
async function showResult(d,lines,saved,total,role){role=role||"all";
 total=total===undefined?avg(lines,d,role):total;const T=total==null?"–":total+"%",G=total==null?["Not scored","var(--mute)"]:grd(total);
 const first=d.lines[0].sp;
 $("dlgbox").innerHTML=storyHead(d,"speak")+`<div class="dstage">
 <h3 style="margin:0">Your version${role==="all"?"":` · ${esc(role)}’s part`}</h3>
 <div class="row" style="align-items:baseline;margin-top:4px"><span class="big-score" style="color:${G[1]}">${T}</span><b style="color:${G[1]}">${G[0]}</b><span class="hint">total score${S.dlg[d.id]?` · best ${S.dlg[d.id].best}%`:""}</span></div>
 <div class="ctrls"><button class="btn pri" id="playall">▶ Play the whole dialogue</button>${saved?"":`<button class="btn" id="savet">Save this recording</button>`}<button class="btn" id="dlt">Download (.wav)</button><button class="btn" id="again">Try again</button></div>
 <p class="hint" id="rstat" aria-live="polite">${role==="all"?"Plays every line in your voice.":"Plays your lines in your voice and the other part as recorded."}</p>
 <div class="chat" id="script">${d.lines.map((l,j)=>{const t=lines[j],side=l.sp===first?"a":"b",my=mine(l,role);return `<div class="msg ${side}" id="l${j}" style="cursor:default"><span class="av ${l.sp==="Maja"?"a":"b"}">${esc(l.sp[0])}</span><div class="bub"><div class="sp">${esc(l.sp)}${my?` · <b style="color:${t&&t.s!=null?grd(t.s)[1]:"var(--mute)"}">${t&&t.s!=null?t.s+"%":"not marked"}</b>`:" · (read to you)"}</div><div class="dl2">${t?markScored(l.sv,t.marks||[],t.ws):esc(l.sv)}</div><div class="en">${esc(l.en)}</div></div></div>`}).join("")}</div></div>`;
 bindStoryHead(d);$("again").onclick=()=>startPractice(d);
 $("playall").onclick=async()=>{const me=++lrun;for(let j=0;j<d.lines.length;j++){if(me!==lrun)return;const t=lines[j];const src=t&&t.blob&&t.blob.size?URL.createObjectURL(t.blob):(!mine(d.lines[j],role)?d.lines[j].a:null);if(!src)continue;cueLine(j);await play(src,"");await wait(250)}if(me===lrun)cueLine(-1)};
 $("dlt").onclick=async()=>downloadTake(await seqBlobs(d,lines,role),d.id);
 const sv=$("savet");if(sv)sv.onclick=async()=>{const ok=await putTake({id:d.id+"-"+now(),dlg:d.id,role,ts:now(),score:total??"–",lines:lines.map(t=>t?{blob:t.blob,s:t.s,marks:t.marks,ws:t.ws,az:t.az,by:t.by,heard:t.heard}:null)});$("rstat").textContent=ok?"Saved in this browser. Find it under Stories → Your saved recordings.":"Couldn’t save in this browser; use Download instead.";if(ok)sv.disabled=true};
}
async function downloadTake(blobs,name){
 try{const ac=new (window.AudioContext||window.webkitAudioContext)();const bufs=[];for(const b of blobs){if(!b.size)continue;bufs.push(await ac.decodeAudioData(await b.arrayBuffer()))}
  const sr=bufs[0]?.sampleRate||44100,gap=Math.round(sr*.4),len=bufs.reduce((a,b)=>a+b.length+gap,0);const out=new Float32Array(len);let o=0;for(const b of bufs){out.set(b.getChannelData(0),o);o+=b.length+gap}
  const dv=new DataView(new ArrayBuffer(44+len*2));const ws=(p,s)=>{for(let i=0;i<s.length;i++)dv.setUint8(p+i,s.charCodeAt(i))};ws(0,"RIFF");dv.setUint32(4,36+len*2,true);ws(8,"WAVE");ws(12,"fmt ");dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);dv.setUint32(24,sr,true);dv.setUint32(28,sr*2,true);dv.setUint16(32,2,true);dv.setUint16(34,16,true);ws(36,"data");dv.setUint32(40,len*2,true);
  for(let i=0;i<len;i++)dv.setInt16(44+i*2,Math.max(-1,Math.min(1,out[i]))*32767,true);
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([dv],{type:"audio/wav"}));a.download="my-dialogue-"+name+".wav";document.body.appendChild(a);a.click();a.remove()}catch(e){const s=$("rstat");if(s)s.textContent="Download isn’t available here."}}

/* ---------- list + backup ---------- */
let LF="all";
function drawList(){let html="";
 W.forEach((w,i)=>{const s=st(i),k=status(i),lock=!avail(i);if(LF==="due"?!isDue(i):(LF!=="all"&&k!==LF))return;
  if(i===100)html+=`<li class="sep">Words 101–200 ${lock?"· open when all of the first 100 are learnt":""}</li>`;
  html+=`<li class="${lock?"lock":""}${i===cur||(cur===-2&&i===prevI)?" cur":""}"><button data-i="${i}" ${lock?"disabled":""} title="${esc(w.en)}${s?` · next review ${isDue(i)?"now":"in "+ivl(s)}`:""}"><small>${w.n}</small><span>${esc(w.w)}</span><i class="dot" style="background:${ST[k][1]}"></i></button></li>`});
 $("list").innerHTML=html||`<li class="hint">No words here yet.</li>`;
 $("list").querySelectorAll("button[data-i]").forEach(b=>b.onclick=()=>{prevI=+b.dataset.i;showCard(prevI,true);drawList();$("learnbox").scrollIntoView({block:"nearest",behavior:"smooth"})})}
let prevI=-1;
document.querySelectorAll("#lf button").forEach(b=>b.onclick=()=>{LF=b.dataset.f;document.querySelectorAll("#lf button").forEach(x=>x.setAttribute("aria-pressed",x===b));drawList()});
$("bkcopy").onclick=async()=>{try{await navigator.clipboard.writeText($("bk").value);$("bkcopy").textContent="Copied"}catch(e){$("bk").select()}};
$("bkload").onclick=()=>{$("bk").readOnly=false;if(!$("bkload").dataset.c){$("bk").value="";$("bk").focus();$("bkload").dataset.c=1;$("bkload").textContent="Load this code";return}
 try{const x=JSON.parse(decodeURIComponent(escape(atob($("bk").value.trim()))));if(x.v!==1)throw 0;S=x;save();renderAll();$("bkload").textContent="Loaded ✓"}catch(e){$("bkload").textContent="That code didn’t work"}delete $("bkload").dataset.c;$("bk").readOnly=true};
$("reset").onclick=e=>{const b=e.currentTarget;if(b.dataset.c){S={v:1,words:{},daily:{d:"",n:0},dlg:{},perDay:S.perDay,t:0};save();renderAll();b.textContent="Reset all progress";delete b.dataset.c}else{b.dataset.c=1;b.textContent="Tap again to erase everything"}};

/* ---------- clip questions: watch Athina, answer in Swedish ---------- */
const MD=D.module||[];let MS=null,mp=null,mpReady=false,mpPoll=0,mpPend=null;
function mStop(){if(MS)MS.run++;clearInterval(mpPoll);try{mp&&mp.pauseVideo()}catch(e){}}
function mEnsure(sc){if(mp||!(ytOk&&window.YT&&YT.Player))return;mp=new YT.Player("myt",{videoId:VID[sc.v][0],playerVars:{playsinline:1,rel:0,controls:0,disablekb:1,cc_load_policy:0,iv_load_policy:3,fs:0,start:Math.floor(sc.s)},events:{onReady:()=>{mpReady=true;if(mpPend){const f=mpPend;mpPend=null;f()}},onStateChange:e=>{if(e.data===1){try{mp.unloadModule("captions");mp.unloadModule("cc")}catch(x){}}}}})}
function mPlay(sc,from,to){if(!(ytOk&&window.YT&&YT.Player)){const a=document.querySelector("#mmiss a");if(a)a.click();return}
 const me=++MS.run;$("mplay").textContent="■ Stop";const go=()=>{mp.setPlaybackRate(MS.rate);mp.loadVideoById({videoId:VID[sc.v][0],startSeconds:Math.max(0,(from??sc.s)-.15)});clearInterval(mpPoll);
  mpPoll=setInterval(()=>{if(me!==MS.run){clearInterval(mpPoll);return}let t=0;try{t=mp.getCurrentTime()}catch(e){}
   document.querySelectorAll("#mscript p").forEach(p=>p.classList.toggle("on",t>=+p.dataset.s-.05&&t<+p.dataset.e));
   if(t>=(to??sc.e)+.2){clearInterval(mpPoll);try{mp.pauseVideo()}catch(e){}$("mplay").textContent="▶ Play the scene"}},60)};
 mEnsure(sc);if(mp&&mpReady)go();else mpPend=go}
function drawMod(){mStop();const box=$("modbox");const m100=W.slice(0,100).filter((_,i)=>status(i)==="mst").length;
 if(!openMod()&&!(MS&&MS.preview)){box.innerHTML=`<h2 style="font-size:30px;margin:0 0 6px">Clip questions</h2>
  <p style="max-width:68ch;font-size:17px">Watch longer scenes from Athina’s vlogs, with the words you know in context, and answer questions about them in Swedish. Every wrong answer explains why it’s wrong and how to remember the right one.</p>
  <p><b>Opens when all of the first 100 words are mastered.</b> <span class="hint">A word is mastered once Learn schedules it 21 days or more ahead.</span></p>
  <div class="pbar" style="max-width:520px"><i style="width:${m100}%"></i></div><p class="hint">${m100} of 100 mastered.</p>
  <div class="row"><button class="btn" id="mprev">Preview the first scene</button></div>`;
  $("mprev").onclick=()=>{MS={preview:true,run:0,rate:1};openScene(0)};return}
 const R=S.mod||{};box.innerHTML=`<h2 style="font-size:30px;margin:0 0 6px">Clip questions</h2>
  <p style="max-width:68ch;font-size:17px">${MD.length} scenes from Athina’s vlogs. Watch a scene, then answer in Swedish. Wrong answers come with the reason and a tip.</p>
  <div class="mlist">${MD.map((sc,k)=>`<button class="dcard" data-m="${k}"><i>Scene ${k+1} · ${Math.round(sc.e-sc.s)} s</i><b>${esc(sc.title)}</b><i>${esc(sc.en)} · ${sc.qs.length} questions</i>${R[sc.id]?`<i>best ${R[sc.id].best}/${sc.qs.length}</i>`:""}</button>`).join("")}</div>`;
 box.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{MS={run:0,rate:1};openScene(+b.dataset.m)})}
function openScene(k){const sc=MD[k];MS.k=k;MS.q=0;MS.score=0;MS.ans=[];MS.text=false;mp=null;mpReady=false;
 const yt0=ytOk&&window.YT&&YT.Player;
 $("modbox").innerHTML=`<button class="link" id="mback">← All scenes</button>${MS.preview?`<p class="notice" style="margin-top:10px">Preview: this module opens fully once all of the first 100 words are mastered.</p>`:""}
 <h2 style="margin-top:12px;font-size:28px">Scene ${k+1}: ${esc(sc.title)} <span class="hint" style="font-size:18px;font-weight:400"><i>${esc(sc.en)}</i></span></h2>
 <div class="mstage"><div class="mvid"><div class="screen"><div id="myt"></div><div class="missing" id="mmiss" ${yt0?"hidden":""}>${yt0?"":`<div>Claude pages can’t play videos inside them.<br><a href="${ytl(sc.v,sc.s)}" target="_blank" rel="noopener">Watch this scene on YouTube ↗</a></div>`}</div></div>
  <div class="ctl" style="display:flex;gap:8px;flex-wrap:wrap;padding:12px 16px"><button class="btn pri" id="mplay">▶ Play the scene</button><span class="seg" id="mrate"><button data-r="0.8" aria-pressed="false">0.8×</button><button data-r="1" aria-pressed="true">1×</button></span><button class="btn" id="mtext">Show the Swedish text</button></div>
  <div class="mscript blur" id="mscript">${sc.lines.map(l=>`<p data-s="${l[0]}" data-e="${l[1]}">${esc(l[2])}</p>`).join("")}</div></div>
  <div id="mq"></div></div>`;
 $("mback").onclick=()=>{mStop();MS=MS.preview?null:MS;drawMod()};
 $("mplay").onclick=()=>{$("mplay").textContent==="■ Stop"?(mStop(),$("mplay").textContent="▶ Play the scene"):mPlay(sc)};
 document.querySelectorAll("#mrate button").forEach(b=>b.onclick=()=>{MS.rate=+b.dataset.r;document.querySelectorAll("#mrate button").forEach(x=>x.setAttribute("aria-pressed",x===b))});
 $("mtext").onclick=()=>{MS.text=!MS.text;$("mscript").classList.toggle("blur",!MS.text);$("mtext").textContent=MS.text?"Hide the Swedish text":"Show the Swedish text"};
 $("mscript").onclick=e=>{const p=e.target.closest("p");if(p&&MS.text)mPlay(sc,+p.dataset.s,+p.dataset.e)};
 if(yt0)mEnsure(sc);drawMQ()}
function drawMQ(){const sc=MD[MS.k],k=MS.q;if(k>=sc.qs.length)return mDone();const q=sc.qs[k];MS.answered=false;
 $("mq").innerHTML=`<div class="qcard"><div class="qinfo"><span>Fråga ${k+1} av ${sc.qs.length}</span><span>${MS.score} rätt</span></div>
  <h3>${esc(q.q)}</h3><p class="qen"><button class="link" id="men">Show in English</button></p>
  ${q.type?`<form id="mform" class="row" autocomplete="off"><input class="srch" style="margin:0;flex:1 1 200px" id="min" lang="sv" spellcheck="false" placeholder="Skriv på svenska"><button class="btn pri sm" type="submit">Svara</button></form><div class="row" style="margin-top:6px">${"åäö".split("").map(c=>`<button class="say" type="button" data-ch="${c}">${c}</button>`).join("")}</div>`
   :`<div class="opts" style="grid-template-columns:minmax(0,1fr)">${shuffle(q.opts.map((o,i)=>i)).map(i=>`<button class="opt" data-o="${i}">${esc(q.opts[i][0])}</button>`).join("")}</div>`}
  <div id="mfb" aria-live="polite"></div></div>`;
 $("men").onclick=()=>{$("men").outerHTML=`<span>${esc(q.en)}</span>`};
 document.querySelectorAll("#mq .opt").forEach(b=>b.onclick=()=>{if(MS.answered)return;MS.answered=true;const i=+b.dataset.o,ok=q.opts[i][1],ci=q.opts.findIndex(o=>o[1]);
  document.querySelectorAll("#mq .opt").forEach(x=>{x.disabled=true;if(+x.dataset.o===ci)x.classList.add("ok")});if(!ok)b.classList.add("no");
  mAnswer(ok,ok?`<div class="why ok"><b>Rätt!</b>${esc(q.opts[i][2])}</div>`:`<div class="why bad"><b>Inte riktigt: why “${esc(q.opts[i][0])}” is wrong</b>${esc(q.opts[i][2])}</div><div class="why ok"><b>The right answer: ${esc(q.opts[ci][0])}</b>${esc(q.opts[ci][2])}</div><div class="tipbox"><b>Tip:</b> ${esc(q.tip)}</div>`)});
 const f=$("mform");if(f){const inp=$("min");document.querySelectorAll("#mq [data-ch]").forEach(b=>b.onclick=()=>{const p=inp.selectionStart??inp.value.length;inp.value=inp.value.slice(0,p)+b.dataset.ch+inp.value.slice(p);inp.focus();inp.setSelectionRange(p+1,p+1)});
  f.onsubmit=e=>{e.preventDefault();if(MS.answered)return;const a=inp.value.trim().toLowerCase().replace(/[.!?,]/g,"");if(!a)return;MS.answered=true;inp.disabled=true;
   const exact=q.accept.some(x=>a===x),near=!exact&&q.accept.some(x=>strip(a)===strip(x)||(x.length>3&&lev(strip(a),strip(x))<=1));const ok=exact||near;
   inp.style.borderColor=ok?"var(--good)":"var(--bad)";
   mAnswer(ok,ok?`<div class="why ok"><b>Rätt!${near?` Spelled “${esc(q.accept[0])}”.`:""}</b>${esc(q.why)}</div>${near?`<div class="tipbox"><b>Spelling tip:</b> ${esc(q.tip)}</div>`:""}`:`<div class="why bad"><b>Inte riktigt: “${esc(inp.value.trim())}” isn’t what she says</b>${esc(q.why)}</div><div class="why ok"><b>The answer: ${esc(q.accept[0])}</b></div><div class="tipbox"><b>Tip:</b> ${esc(q.tip)}</div>`)};inp.focus()}}
function mAnswer(ok,html){const sc=MD[MS.k];if(ok)MS.score++;MS.ans.push(ok);
 $("mfb").innerHTML=html+`<div class="row"><button class="btn" id="mre">↺ Watch the scene again</button>${MS.text?"":`<button class="btn" id="mshow">Show the Swedish text</button>`}<span style="flex:1"></span><button class="btn pri" id="mnext">${MS.q===sc.qs.length-1?"See my score":"Nästa fråga →"}</button></div>`;
 $("mre").onclick=()=>mPlay(sc);if($("mshow"))$("mshow").onclick=()=>{$("mtext").click();$("mshow").remove()};
 $("mnext").onclick=()=>{MS.q++;drawMQ()};$("mnext").focus()}
function mDone(){const sc=MD[MS.k],n=sc.qs.length;if(!MS.preview){S.mod=S.mod||{};const r=S.mod[sc.id]||{best:0};r.best=Math.max(r.best,MS.score);r.last=MS.score;r.t=now();S.mod[sc.id]=r;save()}
 $("mq").innerHTML=`<div class="qcard"><p class="hint">Scene ${MS.k+1}: ${esc(sc.title)}</p><p class="score">${MS.score}/${n}</p><p>${MS.score===n?"Perfekt! Du förstod allt.":MS.score>=n-1?"Bra jobbat!":"Watch it again with the Swedish text on, then try once more."}</p>
 <div class="row"><button class="btn" id="magain">Try this scene again</button>${MS.k<MD.length-1&&!MS.preview?`<button class="btn pri" id="mnextsc">Next scene →</button>`:""}</div></div>`;
 $("magain").onclick=()=>openScene(MS.k);if($("mnextsc"))$("mnextsc").onclick=()=>openScene(MS.k+1)}

/* ---------- theme ---------- */
function setTheme(t){const r=document.documentElement;if(t)r.dataset.theme=t;else delete r.dataset.theme;try{t?localStorage.setItem("s100-theme",t):localStorage.removeItem("s100-theme")}catch(e){}
 const dark=t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches;$("themeBtn").textContent=dark?"Light mode":"Dark mode";$("themeBtn").setAttribute("aria-label",dark?"Switch to light mode":"Switch to dark mode")}
$("themeBtn").onclick=()=>{const r=document.documentElement,dark=r.dataset.theme?r.dataset.theme==="dark":matchMedia("(prefers-color-scheme: dark)").matches;setTheme(dark?"light":"dark")};
setTheme(document.documentElement.dataset.theme||null);

/* ---------- own-words checker: spelling (Swedish word list) + does it fit the chunk's slot ---------- */
const CK={dict:null,loading:null};
function ckLoad(){if(CK.dict)return Promise.resolve(CK.dict);if(CK.loading)return CK.loading;
 CK.loading=fetch("sv-words.txt").then(r=>{if(!r.ok)throw new Error(r.status);return r.text()}).then(t=>{const m=new Map();t.split("\n").forEach((w,i)=>{if(w&&!m.has(w))m.set(w,i+1)});
  const own=(x)=>(x.match(/[a-zåäöéü]+/gi)||[]).forEach(w=>{w=w.toLowerCase();if(!m.has(w))m.set(w,60000)});
  (typeof PH!=="undefined"?PH:[]).forEach(k=>{own(k.chunk);k.ex.forEach(e=>own(e[0]));k.build.forEach(b=>b.blocks.forEach(own));own(k.slot.frame);k.slot.ideas.forEach(own)});
  CK.dict=m;return m}).catch(e=>{CK.loading=null;throw e});return CK.loading}
const ckR=w=>CK.dict&&CK.dict.get(w)||Infinity;
const ckHas=w=>CK.dict&&CK.dict.has(w);
const VOW="aeiouyåäöé";
function ckCompound(w){if(w.length<7)return false;for(let i=3;i<=w.length-3;i++){const a=w.slice(0,i),b=w.slice(i);
  if(ckR(b)<80000&&(ckR(a)<80000||(a.endsWith("s")&&ckR(a.slice(0,-1))<80000)))return true}return false}
const ckKnown=w=>ckHas(w)||/^\d+$/.test(w)||ckCompound(w);
const AL="abcdefghijklmnopqrstuvwxyzåäö";
function ckEdits(w){const out=new Set();for(let i=0;i<=w.length;i++){const a=w.slice(0,i),b=w.slice(i);
  if(b)out.add(a+b.slice(1));if(b.length>1)out.add(a+b[1]+b[0]+b.slice(2));for(const c of AL){if(b)out.add(a+c+b.slice(1));out.add(a+c+b)}}return out}
function ckSuggest(w){const seen=new Map();const add=(x,pen)=>{if(x!==w&&ckHas(x)){const s=ckR(x)*pen;if(!seen.has(x)||seen.get(x)>s)seen.set(x,s)}};
 // diacritics first: a→ä/å, o→ö, and missing double letters are the classic learner slips
 const dia=w.replace(/a/g,"[aäå]").replace(/o/g,"[oö]");if(dia!==w){const re=new RegExp("^"+dia+"$");for(const v of ckVariants(w))if(re.test(v))add(v,.2)}
 const e1=ckEdits(w);e1.forEach(x=>add(x,x.length===w.length+1&&[...x].some((c,i)=>x[i+1]===c&&x.slice(0,i)+x.slice(i+1)===w)?.25:1));
 if(seen.size<3&&w.length<=11){for(const x of e1)for(const y of ckEdits(x))add(y,40)}
 const L=[...seen.entries()].sort((a,b)=>a[1]-b[1]);return L.filter(x=>x[1]<=L[0][1]*15).slice(0,3).map(x=>x[0])}
function ckVariants(w){let out=[""];for(const ch of w){const opts=ch==="a"?["a","ä","å"]:ch==="o"?["o","ö"]:[ch];const n=[];for(const o of out)for(const c of opts)n.push(o+c);out=n;if(out.length>200)break}return out}

/* tiny morphology: enough to spot the usual slot mistakes */
const IRR_INF={är:"vara",var:"vara",varit:"vara",har:"ha",hade:"ha",haft:"ha",gör:"göra",gjorde:"göra",gjort:"göra",vet:"veta",visste:"veta",vetat:"veta",kan:"kunna",kunde:"kunna",kunnat:"kunna",vill:"vilja",ville:"vilja",velat:"vilja",
 går:"gå",gick:"gå",gått:"gå",tar:"ta",tog:"ta",tagit:"ta",får:"få",fick:"få",fått:"få",ser:"se",såg:"se",sett:"se",säger:"säga",sa:"säga",sade:"säga",sagt:"säga",kommer:"komma",kom:"komma",kommit:"komma",blir:"bli",blev:"bli",blivit:"bli",
 äter:"äta",åt:"äta",ätit:"äta",dricker:"dricka",drack:"dricka",druckit:"dricka",sover:"sova",sov:"sova",sovit:"sova",skriver:"skriva",skrev:"skriva",skrivit:"skriva",ligger:"ligga",låg:"ligga",legat:"ligga",sitter:"sitta",satt:"sitta",suttit:"sitta",
 står:"stå",stod:"stå",stått:"stå",ger:"ge",gav:"ge",gett:"ge",springer:"springa",sprang:"springa",sprungit:"springa",hjälper:"hjälpa",hjälpte:"hjälpa",hjälpt:"hjälpa",läser:"läsa",läste:"läsa",läst:"läsa",
 köper:"köpa",köpte:"köpa",köpt:"köpa",träffar:"träffa",ringer:"ringa",ringde:"ringa",ringt:"ringa",finns:"finnas",fanns:"finnas",funnits:"finnas",hinner:"hinna",hann:"hinna",hunnit:"hinna",orkar:"orka",bor:"bo",bodde:"bo",bott:"bo",tror:"tro",trodde:"tro",trott:"tro",
 flyttar:"flytta",gillar:"gilla",älskar:"älska",vaknar:"vakna",duschar:"duscha",lagar:"laga",städar:"städa",pluggar:"plugga",tränar:"träna",jobbar:"jobba",vilar:"vila",börjar:"börja",slutar:"sluta",väntar:"vänta",stänger:"stänga",stängde:"stänga",öppnar:"öppna",lånar:"låna",beställer:"beställa",beställde:"beställa"};
const IRR_SUP={vara:"varit",ha:"haft",göra:"gjort",veta:"vetat",kunna:"kunnat",vilja:"velat",gå:"gått",ta:"tagit",få:"fått",se:"sett",säga:"sagt",komma:"kommit",bli:"blivit",äta:"ätit",dricka:"druckit",sova:"sovit",skriva:"skrivit",ligga:"legat",sitta:"suttit",stå:"stått",ge:"gett",springa:"sprungit",hinna:"hunnit",finnas:"funnits",bo:"bott",tro:"trott",dö:"dött",förstå:"förstått",
 köpa:"köpt",hjälpa:"hjälpt",läsa:"läst",ringa:"ringt",stänga:"stängt",beställa:"beställt",höra:"hört",känna:"känt",tänka:"tänkt",resa:"rest",skicka:"skickat",byta:"bytt",hälla:"hällt",glömma:"glömt",träffa:"träffat"};
const IRR_PRES={vara:"är",ha:"har",göra:"gör",veta:"vet",kunna:"kan",vilja:"vill",gå:"går",ta:"tar",få:"får",se:"ser",säga:"säger",komma:"kommer",bli:"blir",ska:"ska",böra:"bör",måste:"måste",stå:"står",bo:"bor",tro:"tror",ge:"ger",dö:"dör",förstå:"förstår"};
function ckInf(w){ // the infinitive behind a finite/past/supine form, or null if w already looks like one / is unknown
 if(IRR_INF[w])return IRR_INF[w];if(w.endsWith("a")&&ckHas(w))return null;
 const t=[[/ar$/,"a",x=>x.slice(0,-1)],[/er$/,"",x=>x.slice(0,-2)+"a"],[/ade$/,"",x=>x.slice(0,-2)],[/(te|de)$/,"",x=>x.slice(0,-2)+"a"],[/at$/,"",x=>x.slice(0,-1)],[/it$/,"",x=>x.slice(0,-2)+"a"],[/t$/,"",x=>x.slice(0,-1)+"a"]];
 for(const [re,,f] of t)if(re.test(w)){const c=f(w);if(c.endsWith("a")&&ckR(c)<40000&&(ckHas(c.slice(0,-1)+"ar")||ckHas(c.slice(0,-1)+"er")||ckHas(c+"r")||ckHas(c.slice(0,-1)+"t")))return c}
 if(/^[^aeiouyåäö]*[aeiouyåäö]r$/.test(w)&&ckR(w.slice(0,-1))<20000&&VOW.includes(w.slice(-2,-1)))return w.slice(0,-1);
 return null}
const ckIsInf=w=>w.endsWith("a")&&ckHas(w)&&(ckHas(w+"r")||ckHas(w.slice(0,-1)+"er")||IRR_PRES[w]||IRR_SUP[w])||!!IRR_PRES[w]&&!/r$/.test(w)&&w.length<4;
function ckSup(inf){if(IRR_SUP[inf])return IRR_SUP[inf];if(!inf.endsWith("a"))return ckHas(inf+"tt")?inf+"tt":null;const s=inf.slice(0,-1);
 for(const c of [s+"at",s+"t",s+"it"]) if(ckHas(c)&&(c!==s+"at"||ckHas(s+"ar")))return c;return ckHas(s+"ar")?s+"at":null}
function ckPres(inf){if(IRR_PRES[inf])return IRR_PRES[inf];if(ckHas(inf+"r")&&ckHas(inf.slice(0,-1)+"at"))return inf+"r";const e=inf.slice(0,-1)+"er";if(ckHas(e))return e;return ckHas(inf+"r")?inf+"r":null}
const SUBJ=new Set(["jag","du","han","hon","vi","ni","de","dom","det","den","man","hen"]);
const OBJ2SUBJ={mig:"jag",mej:"jag",dig:"du",dej:"du",honom:"han",henne:"hon",oss:"vi",er:"ni",dem:"de"};
const SUBJ2OBJ={jag:"mig",du:"dig",han:"honom",hon:"henne",vi:"oss",ni:"er",de:"dem",dom:"dem"};
const SOFT=new Set(["bara","också","inte","verkligen","riktigt","alltid","nog","gärna","snart","faktiskt","nu","sen","lite","först","aldrig","ofta","kanske","äntligen","typ"]);
const DAYS=["måndag","tisdag","onsdag","torsdag","fredag","lördag","söndag"],MONTHS=["januari","februari","mars","april","maj","juni","juli","augusti","september","oktober","november","december"],LANGS=["svenska","engelska","tyska","franska","spanska","danska","norska","finska","italienska","arabiska"];
const CKIND={k01:"obj",k02:"time",k19:"time",k03:"np",k04:"adj",k05:"inf",k06:"inf",k07:"inf",k09:"inf",k15:"inf",k16:"inf",k18:"inf",k25:"inf",k31:"inf",k32:"inf",k23:"sup",
 k10:"sub",k14:"sub",k20:"sub",k22:"sub",k24:"sub",k27:"sub",k28:"sub",k29:"sub",k33:"sub",k11:"npatt",k13:"npatt",k17:"npatt",k26:"npatt",k21:"npatt",k12:"def",k08:"npatt",k30:"main"};

function ckDef(n){const v=VOW.includes(n.slice(-1));return (v?[n+"n",n+"t"]:[n+"en",n+"et"]).filter(x=>ckR(x)<50000&&!ckInf(x)).sort((a,b)=>ckR(a)-ckR(b))[0]}
function ckGender(n){ // "en" / "ett" from how often the definite forms appear; compounds take the gender of their last part
 for(let i=0;i<=n.length-3;i++){const h=n.slice(i);if(!ckHas(h))continue;const v=VOW.includes(h.slice(-1)),en=ckR(v?h+"n":h+"en"),ett=ckR(v?h+"t":h+"et");
  if(en===Infinity&&ett===Infinity)continue;if(ett*2.5<en&&ett<40000)return"ett";if(en*6<ett&&en<40000)return"en";return null}return null}
/* returns {ready, spell:[{w,sug}], gram:[{msg,fix}]} for the words typed into the slot */
function ckCheck(k,raw){const out={ready:!!CK.dict,spell:[],gram:[],caps:[]};const txt=raw.trim().replace(/\s+/g," ");if(!txt||!CK.dict)return out;
 const toks=txt.match(/[\p{L}]+/gu)||[];
 toks.forEach((t,i)=>{const lw=t.toLowerCase();
  if(t!==lw&&(DAYS.includes(lw)||MONTHS.includes(lw)||LANGS.includes(lw)))out.caps.push({w:t,fix:lw});
  else if(t!==lw&&i>0&&!ckHas(lw))return; // a name: can't judge spelling
  else if(!ckKnown(lw))out.spell.push({w:t,sug:ckSuggest(lw)})});
 const W=txt.toLowerCase().replace(/[.,!?]/g,"").split(" ").filter(Boolean),kind=CKIND[k.id],G=(msg,fix)=>out.gram.push({msg,fix}),re=(arr)=>arr.join(" ");
 if(/att \{…\}/.test(k.slot.frame)&&W[0]==="att"){G("The chunk already ends in att, so leave it out of your words.",re(W.slice(1)));return out}
 let i=0;while(i<W.length-1&&SOFT.has(W[i]))i++;const w=W[i]||"";
 if(kind==="inf"||kind==="sup"){
  if(W[0]==="att"){G("No att here: go straight into the verb.",re(W.slice(1)));return out}
  if(SUBJ.has(w)){G(`Start with a verb, not ${w}: the chunk already says who does it.`,null);return out}
  const inf=ckInf(w);
  if(kind==="inf"&&inf){const f=W.slice();f[i]=inf;G(`After “${k.chunk.split(/[(/…]/)[0].trim()}” the verb stays in its basic form: ${inf}, not ${w}.`,re(f))}
  if(kind==="sup"){const lem=inf||(ckIsInf(w)?w:null),sup=lem&&ckSup(lem);if(sup&&sup!==w){const f=W.slice();f[i]=sup;G(`After har the verb takes its -t form (the supine): ${sup}, not ${w}.`,re(f))}}}
 if(kind==="sub"&&W.length){
  if(OBJ2SUBJ[W[0]]){const f=W.slice();f[0]=OBJ2SUBJ[W[0]];G(`The one doing it is ${f[0]}, not ${W[0]}.`,re(f))}
  else if(W.length>1&&SUBJ.has(W[1])&&!SUBJ.has(W[0])&&!SOFT.has(W[0])&&(ckInf(W[0])||IRR_INF[W[0]]||/r$/.test(W[0]))){const f=W.slice();[f[0],f[1]]=[f[1],f[0]];G(`After om/att the subject comes first: ${f[0]} ${f[1]}, not ${W[0]} ${W[1]}.`,re(f))}
  else if(SUBJ.has(W[0])&&W[2]==="inte"&&W[1]&&!SOFT.has(W[1])){const f=W.slice();[f[1],f[2]]=[f[2],f[1]];G(`In an om/att clause, inte goes before the verb: ${f[0]} inte ${W[1]}.`,re(f))}
  else if(SUBJ.has(W[0])&&W[1]&&ckIsInf(W[1])&&!["ska","kan","vill","måste"].includes(W[1])){const p=ckPres(W[1]);if(p&&p!==W[1]){const f=W.slice();f[1]=p;G(`The verb needs its present form here: ${W[0]} ${p}.`,re(f))}}
  else if(W.length===1&&SUBJ.has(W[0]))G(`Add what ${W[0]} does: ${W[0]} kommer, ${W[0]} har tid …`,null)}
 if(kind==="obj"&&SUBJ2OBJ[W[0]]&&W.length===1){G(`After med use the object form: ${SUBJ2OBJ[W[0]]}, not ${W[0]}.`,SUBJ2OBJ[W[0]])}
 if(kind==="time"&&W.length){
  if(DAYS.includes(W[0])){G(`Days need på: på ${W[0]}.`,re(["på",...W]))}
  else if(W[0]==="på"&&(W[1]==="morgon"||W[1]==="kväll")){const f=W.slice();f[0]="i";G(`It's i ${W[1]} (tomorrow/tonight), not på ${W[1]}.`,re(f))}
  else if(W[0]==="nästa"&&W[1]==="veckan"){G("Nästa takes the plain form: nästa vecka.",re(["nästa","vecka",...W.slice(2)]))}}
 if(kind==="adj"&&w&&w!=="som"){const NO=["bra","kul","fel","illa","okej","ok","sådär","konstigt","synd","lagom","jätte"];
  let j=i;while(j<W.length-1&&["väldigt","ganska","riktigt","så","för","helt","mycket","lite","jätte","superbra"].includes(W[j]))j++;const a=W[j];
  if(a&&!a.endsWith("t")&&!NO.includes(a)&&!ckIsInf(a)){const c=a.endsWith("d")?a.slice(0,-1)+"tt":VOW.includes(a.slice(-1))?a+"tt":a+"t";
   if(ckR(c)<60000&&ckR(a)<60000){const f=W.slice();f[j]=c;G(`With det känns the describing word takes -t: ${c}, not ${a}.`,re(f))}}}
 if((kind==="npatt")&&w){
  if(W[0]==="att"&&W[1]){const inf=ckInf(W[1]);if(inf){const f=W.slice();f[1]=inf;G(`After att use the basic form: att ${inf}.`,re(f))}}
  else if(ckIsInf(W[0])&&W[0].length>2&&!["kaffe","pizza","glass","fika","sushi","resa","mat"].includes(W[0])){G(`To use a verb here, put att in front: att ${W[0]}.`,re(["att",...W]))}
  else if(k.id==="k21"&&W.length===1&&!/(en|et|n|t)$/.test(W[0])){const d=ckDef(W[0]);if(d)G(`Thanks are usually for something specific, so the definite form: tack för ${d}.`,d)}}
 if(kind==="def"&&W.length===1&&!/(en|et|n|t|na|a)$/.test(W[0])){const d=ckDef(W[0]);if(d)G(`Hur går det med …? asks about something specific, so use the definite form: ${d}.`,d)}
 if(kind==="np"){const a=W.findIndex(x=>x==="en"||x==="ett");const n=a>=0&&W[a+1];
  if(n&&!["kaffe","te","öl","vatten","glass"].includes(n)){const g=ckGender(n);if(g&&g!==W[a]){const f=W.slice();f[a]=g;G(`${n} is an ${g}-word: ${g} ${n}.`,re(f))}}}
 return out}

/* ---------- phrases: ready-made chunks (learn · build · in context) ---------- */
const PH=(window.PHRASES&&window.PHRASES.list)||[],PHA=(window.PHRASES&&window.PHRASES.audio)||{};
const PX={mode:"learn",cur:null,shown:false,preview:false,filter:"all",bi:0,placed:[],tray:[],checked:null,mine:"",take:null,stop:null};
function phInit(){S.phr=S.phr||{};S.phrDay=S.phrDay||{d:"",n:0};S.phrPer=S.phrPer||3}
const pst=id=>(S.phr||{})[id];
function pStatus(id){const s=pst(id);if(!s)return"new";if(s.i>=21)return"mst";if(s.i>=3)return"lnt";return"lrn"}
function pDue(id){const s=pst(id);return s&&s.d<=now()}
function pNext(){phInit();if(S.phrDay.d!==today())S.phrDay={d:today(),n:0};
 const due=PH.filter(k=>pDue(k.id)).sort((a,b)=>pst(a.id).d-pst(b.id).d);if(due.length)return due[0];
 if(S.phrDay.n<S.phrPer){const n=PH.find(k=>!pst(k.id));if(n)return n}
 const soon=PH.filter(k=>{const x=pst(k.id);return x&&x.q!=="rev"&&x.d-now()<=AHEAD}).sort((a,b)=>pst(a.id).d-pst(b.id).d)[0];return soon||null}
const pPlain=t=>t.replace(/^\*/,"");
const pSent=bl=>bl.map(pPlain).join(" ").replace(/\s+([?!.,])/g,"$1");
const pNorm=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const pShuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const pSay=t=>play(PHA[t]||null,t);
const pBtn=t=>`<button class="say sm" data-psay="${esc(t)}" aria-label="Hear it">▶</button>`;
const pBlk=(t,cls="",attr="")=>{const ch=t.startsWith("*");return `<span class="blk ${ch?"ch":""} ${cls}" ${attr}>${esc(ch?t.slice(1):t)}</span>`};
function pMark(t,m){const h=esc(t),e=esc(m);const i=h.toLowerCase().indexOf(e.toLowerCase());return i<0?h:h.slice(0,i)+"<mark class=\"chm\">"+h.slice(i,i+e.length)+"</mark>"+h.slice(i+e.length)}
const pClip=x=>({v:x.v,s:x.s,e:x.e,t:x.t});
const PLAB={new:"Not started",lrn:"Learning",lnt:"Learnt",mst:"Mastered"};

function pHead(){phInit();const c={new:0,lrn:0,lnt:0,mst:0};PH.forEach(k=>c[pStatus(k.id)]++);const due=PH.filter(k=>pDue(k.id)).length;
 if(S.phrDay.d!==today())S.phrDay={d:today(),n:0};const fresh=Math.max(0,Math.min(S.phrPer-S.phrDay.n,c.new));
 return `<h2 class="phh">Phrases</h2>
 <p class="phintro">Fluent speakers don’t build every sentence word by word: they snap together ready-made chunks, like Lego blocks, and the brain reads a familiar block faster than the same words in a new order. Learn each chunk, build sentences with it, click your own words into its slot, then hear Athina use it.</p>
 <div class="gstats">${["new","lrn","lnt","mst"].map(k=>`<div class="gstat"><b>${c[k]}</b><span><i class="dot" style="background:${ST[k][1]}"></i>${PLAB[k]}</span></div>`).join("")}<div class="gstat"><b>${due+fresh}</b><span>To study now</span></div></div>
 <div class="gbar" aria-hidden="true">${["mst","lnt","lrn","new"].map(k=>`<i style="width:${c[k]/PH.length*100}%;background:${ST[k][1]}"></i>`).join("")}</div>
 <div class="seg phmodes" role="group" aria-label="Phrases mode">${[["learn","Learn"],["build","Build"],["context","In context"]].map(([k,t])=>`<button data-pmode="${k}" aria-pressed="${PX.mode===k}">${t}</button>`).join("")}</div>`}
function pReg(){const items=PH.map((k,i)=>[k,i]).filter(([k])=>PX.filter==="all"||(PX.filter==="due"?pDue(k.id):pStatus(k.id)===PX.filter));
 return `<div class="reg phreg"><h2>The register</h2>
 <div class="hint">${PX.mode==="learn"?"Tap a phrase to look at its card without changing its schedule.":PX.mode==="build"?"Tap a phrase to build sentences with it.":"Tap a phrase to hear it in Athina’s vlogs."} ● marks the ones she actually says.</div>
 <div class="filters"><span class="seg">${[["all","All"],["new","Not started"],["lrn","Learning"],["lnt","Learnt"],["mst","Mastered"],["due","Due"]].map(([f,t])=>`<button data-pf="${f}" aria-pressed="${PX.filter===f}">${t}</button>`).join("")}</span></div>
 <ol>${items.map(([k,i])=>{const s=pStatus(k.id),said=k.ctx.some(x=>x.kind==="exact");return `<li class="${PX.cur&&PX.cur.id===k.id?"cur":""}"><button data-pk="${k.id}" title="${esc(k.means)}"><small>${i+1}</small><span>${esc(k.chunk)}${said?' <em class="said" title="Athina says it">●</em>':""}</span><i class="dot" style="background:${ST[s][1]}" aria-label="${PLAB[s]}"></i></button></li>`}).join("")||`<li class="hint">No phrases here yet.</li>`}</ol>
 <p class="hint">Phrases 1–28 come from your list (a few examples and literal glosses corrected); 29–33 are chunks Athina uses constantly. Clips use her own Swedish caption timings.</p></div>`}
const pLayout=card=>pHead()+`<div class="learn2 phl"><div>${card}</div>${pReg()}</div>`;

function pExample(k){const x=k.ctx.find(c=>c.kind==="exact");
 if(x)return `<div class="ex"><b>${pMark(x.t,x.m)}</b><i>${esc(x.en)}</i><span class="hint">Said by Athina · <button class="link" data-pclip="${k.id}:${k.ctx.indexOf(x)}">▶ play her clip</button></span></div>`;
 const [sv,en]=k.ex[0];return `<div class="ex"><b>${pBtn(sv)} ${esc(sv)}</b><i>${esc(en)}</i><span class="hint">${k.ctx.length?"Everyday example · a close relative is under In context":"Everyday example · Athina doesn’t say this one in her vlogs"}</span></div>`}
function pLearn(){phInit();const k=PX.preview?PX.cur:pNext();
 if(!k){const nx=PH.map(x=>pst(x.id)).filter(Boolean).sort((a,b)=>a.d-b.d)[0],left=PH.filter(x=>!pst(x.id)).length;
  $("phrbox").innerHTML=pLayout(`<div class="pcard"><h3>Bra jobbat!</h3><p class="hint">No phrases are due right now.${nx?` Next review in ${ivl(nx)}.`:""}</p><div class="row">${left?`<button class="btn pri" id="pmore">Learn 2 more new phrases</button>`:""}<button class="btn" data-pmode="build">Practise with Build</button></div></div>`+pPer());
  pBind();const m=$("pmore");if(m)m.onclick=()=>{S.phrDay.n=Math.max(0,S.phrDay.n-2);save();pLearn()};return}
 PX.cur=k;const s=pst(k.id),stt=pStatus(k.id),due=PH.filter(x=>pDue(x.id)).length,nl=Math.max(0,Math.min(S.phrPer-S.phrDay.n,PH.filter(x=>!pst(x.id)).length));
 $("phrbox").innerHTML=pLayout(`<div class="pcard">
 <div class="top"><span>No. ${PH.indexOf(k)+1} of ${PH.length}${s?"":" · <b style=\"color:var(--blue)\">new phrase</b>"}</span><span><i class="dot" style="background:${ST[stt][1]};display:inline-block"></i> ${PLAB[stt]}${PX.preview?" · looking only":` · ${due} due · ${nl} new left today`}</span></div>
 <div class="pbig" lang="sv">${pBlk("*"+k.chunk)}</div>
 ${PX.shown?`<div class="pmeans">${esc(k.means)}</div><p class="note">Literally “${esc(k.lit)}”. ${esc(k.note)}</p>${pExample(k)}`:`<p class="hint">What does it mean, and how would you use it? Say it aloud, then show the answer.</p>`}
 ${PX.shown&&!PX.preview?`<div class="g" id="pgrades">${["Again","Hard","Good","Easy"].map((l,q)=>`<button class="q${q}" data-pq="${q}">${l}<small>${ivl(next(s,q))}</small></button>`).join("")}</div>`
  :`<div class="row">${PX.shown?"":`<button class="btn pri" id="pshow">Show answer</button>`}${PX.preview?`<button class="btn" id="pback">← Back to today’s phrases</button>`:""}</div>`}
 <div class="row"><button class="say" id="phear">▶ Hear it</button><button class="btn sm" data-pmode="build">Build with it →</button><button class="btn sm" data-pmode="context">Hear it in context →</button></div>
 <p class="hint">Keys: space shows the answer, then 1 Again · 2 Hard · 3 Good · 4 Easy. Learnt at 3+ days, mastered at 21+.</p></div>`+pPer());
 pBind();$("phear").onclick=()=>pSay(k.ex[0][0]);
 const sh=$("pshow");if(sh)sh.onclick=()=>{PX.shown=true;pLearn()};const pb=$("pback");if(pb)pb.onclick=()=>{PX.preview=false;PX.shown=false;pLearn()};
 document.querySelectorAll("#pgrades [data-pq]").forEach(b=>b.onclick=()=>pGrade(+b.dataset.pq))}
const pPer=()=>`<div class="qinfo" style="margin-top:12px"><span class="hint">New phrases a day</span><select id="pper">${[2,3,5,8].map(n=>`<option ${S.phrPer===n?"selected":""}>${n}</option>`).join("")}</select></div>`;
function pGrade(q){const k=PX.cur;if(!k||!PX.shown||PX.preview)return;if(!pst(k.id))S.phrDay.n++;const s=next(pst(k.id),q);s.at=now();S.phr[k.id]=s;save();PX.shown=false;pLearn();try{drawStats()}catch(e){}}
document.addEventListener("keydown",e=>{if($("v-phr").hidden||PX.mode!=="learn"||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
 if(e.key===" "){e.preventDefault();if(!PX.shown){PX.shown=true;pLearn()}}else if(PX.shown&&!PX.preview&&/^[1-4]$/.test(e.key))pGrade(+e.key-1)});

function pBuild(){const k=PX.cur||PH[0];PX.cur=k;if(PX.bi>2)return pYours();const it=k.build[PX.bi];
 if(!PX.tray.length)PX.tray=pShuf(it.blocks.concat(it.extra)).map((t,i)=>({t,i}));const C=PX.checked;
 $("phrbox").innerHTML=pLayout(`<div class="pcard">
 <div class="top"><span>${esc(k.chunk)}</span><span>Step ${PX.bi+1} of 4</span></div>
 <div class="ptask">Build: <b>${esc(it.en)}</b></div>
 <div class="pline" id="pline">${PX.placed.map((p,j)=>pBlk(p.t,C?(C.ok||!C.bad.includes(j)?"good":"bad"):"",`data-pback="${j}" role="button" tabindex="0"`)).join("")}</div>
 <div class="ptray">${PX.tray.map(p=>pBlk(p.t,PX.placed.includes(p)?"used":"",`data-ppick="${p.i}" role="button" tabindex="0"`)).join("")}</div>
 ${C?(C.ok?`<div class="pfb ok"><b>Rätt!</b><div lang="sv">${pBtn(C.ans)} ${esc(C.ans)}</div></div>`
  :`<div class="pfb no"><b>Not quite.</b><div>The right order: <span lang="sv">${pBtn(C.ans)} <b>${esc(C.ans)}</b></span></div><div>${esc(k.note)}</div></div>`):""}
 <div class="row">${C?(C.ok?`<button class="btn pri" id="pnx">Next →</button>`:`<button class="btn" id="pag">Try again</button><button class="btn pri" id="pnx">Next →</button>`)
  :`<button class="btn pri" id="pck" ${PX.placed.length?"":"disabled"}>Check</button><button class="btn" id="pcl">Clear</button>`}</div>
 <p class="hint">Tap blocks to put them in order; tap a placed block to take it back. The brown blocks are chunks, and some of them are traps.</p></div>`);
 pBind()}
function pCheck(){const k=PX.cur,it=k.build[PX.bi],ans=pSent(it.blocks),got=pSent(PX.placed.map(p=>p.t));const ok=pNorm(got)===pNorm(ans);
 const bad=[];PX.placed.forEach((p,j)=>{if(pPlain(p.t)!==pPlain(it.blocks[j]||""))bad.push(j)});PX.checked={ok,ans,bad};if(ok)pSay(ans);pBuild()}

function pYours(){const k=PX.cur,[a,b]=k.slot.frame.split("{…}");
 $("phrbox").innerHTML=pLayout(`<div class="pcard">
 <div class="top"><span>${esc(k.chunk)}</span><span>Step 4 of 4 · your own words</span></div>
 <div class="ptask">Click your own words into the slot</div>
 <p class="note">${esc(k.slot.hint)}</p>
 <div class="pslot" lang="sv">${a.trim()?pBlk("*"+a.trim()):""}<input class="slot" id="pmine" value="${esc(PX.mine)}" placeholder="your words" autocomplete="off" autocapitalize="none" spellcheck="false" lang="sv" aria-label="Your words" aria-describedby="pchk">${/[\p{L}]/u.test(b)?pBlk("*"+b.trim()):`<span class="pend">${esc(b.trim())}</span>`}</div>
 <div class="hint">Ideas: ${k.slot.ideas.map(x=>`<button class="link" data-pidea="${esc(x)}">${esc(x)}</button>`).join(" · ")}</div>
 <div class="pchk" id="pchk" aria-live="polite"></div>
 <div id="psent"></div>
 <p class="note">Reminder: ${esc(k.note)}</p>
 <div class="row"><button class="btn sm" id="predo">↺ Build again</button><button class="btn sm" data-pmode="context">Hear it in context →</button><button class="btn sm" id="pnk">Next phrase →</button></div></div>`);
 pBind();const m=$("pmine");let t=0;
 m.oninput=()=>{PX.mine=m.value;PX.take=null;clearTimeout(t);$("pchk").innerHTML=m.value.trim()?`<span class="hint">Checking when you pause…</span>`:"";t=setTimeout(pUpd,650)};
 m.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();clearTimeout(t);pUpd()}};
 pUpd()}
function pSetMine(v){PX.mine=v;PX.take=null;const m=$("pmine");if(m){m.value=v;m.focus()}pUpd()}
async function pUpd(){const k=PX.cur;if(!k||!$("pchk"))return;const [a,b]=k.slot.frame.split("{…}"),mine=PX.mine.trim(),sent=mine?(a+mine+b).replace(/\s+([?!.,])/g,"$1"):"";
 const box=$("pchk"),ps=$("psent");
 if(!mine){box.innerHTML="";ps.innerHTML="";return}
 let failed=false;if(!CK.dict){box.innerHTML=`<span class="hint">Loading the Swedish word list…</span>`;try{await ckLoad()}catch(e){failed=true}}
 if(PX.mine.trim()!==mine)return; // typed on meanwhile
 const r=ckCheck(k,mine),wrong=new Set(r.spell.map(x=>x.w.toLowerCase())),items=[];
 const swapTok=(w,to)=>mine.replace(new RegExp("(^|[^\\p{L}])"+w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"(?=[^\\p{L}]|$)","u"),"$1"+to);
 r.spell.forEach(x=>items.push(`<li class="bad"><b>“${esc(x.w)}”</b> isn’t a Swedish word I know. ${x.sug.length?`Did you mean ${x.sug.map(s=>`<button class="fix" data-pfix="${esc(swapTok(x.w,s))}">${esc(s)}</button>`).join(" or ")}?`:"Check the spelling: I can’t find anything close."}</li>`));
 r.caps.forEach(x=>items.push(`<li class="bad">Days, months and languages are written in lower case in Swedish: <button class="fix" data-pfix="${esc(swapTok(x.w,x.fix))}">${esc(x.fix)}</button></li>`));
 const best=t=>{let o=t;r.spell.forEach(x=>{if(x.sug[0])o=o.replace(new RegExp("(^|[^\\p{L}])"+x.w.toLowerCase()+"(?=[^\\p{L}]|$)","u"),"$1"+x.sug[0])});return o};
 r.gram.forEach(g=>{if(g.fix!=null)g.fix=best(g.fix);const full=g.fix!=null?(a+g.fix+b).replace(/\s+([?!.,])/g,"$1"):"";items.push(`<li class="warn">${full?`Did you mean to say <b lang="sv">“${esc(full)}”</b>? <button class="fix" data-pfix="${esc(g.fix)}">Use this</button><br>`:""}<span class="hint" style="color:inherit">${esc(g.msg)}</span></li>`)});
 box.innerHTML=failed?`<span class="hint">I couldn’t load the word list, so spelling isn’t being checked right now.</span>`
  :items.length?`<ul>${items.join("")}</ul>`:`<p class="good">✓ Every word is spelled correctly and it fits the chunk.</p>`;
 box.querySelectorAll("[data-pfix]").forEach(x=>x.onclick=()=>pSetMine(x.dataset.pfix));
 const marked=esc(sent).replace(/[\p{L}]+/gu,w=>wrong.has(w.toLowerCase())?`<span class="wd miss">${w}</span>`:w);
 ps.innerHTML=`<div class="pbig" lang="sv">${marked}</div>
  <div class="row"><button class="say" id="pme">▶ Hear it</button><button class="btn rec" id="prec">● Say it</button><div class="lvl"><i id="plvl"></i></div></div><div id="pscore">${PX.take||""}</div>`;
 $("pme").onclick=()=>pSay(sent);
 const rb=$("prec");rb.onclick=async()=>{if(rb.dataset.on){PX.stop&&PX.stop();return}stopAudio();rb.dataset.on=1;rb.textContent="■ Stop";$("pscore").innerHTML=`<p class="hint">Listening… say your sentence.</p>`;
  let rr;try{rr=await captureSpeech(sent,"plvl",fn=>PX.stop=fn)}catch(e){rr={err:"The microphone isn’t available ("+(e.message||e.name||e)+")."}}
  if(rr.err&&rr.s==null)PX.take=`<p style="color:var(--bad)">${esc(rr.err)}</p>`;
  else{const sc=scoreLine(sent,[rr.heard||""]),g=grd(rr.s),url=rr.blob?URL.createObjectURL(rr.blob):"";
   PX.take=`<div class="pbig" lang="sv">${markScored(sent,sc.marks)}</div><p><b style="color:${g[1]}">${g[0]}</b> · ${rr.s}% · heard “${esc(rr.heard||"nothing")}”</p>${url?`<audio controls src="${url}"></audio>`:""}`}
  pUpd()}}

function pContext(){const k=PX.cur||PH[0];PX.cur=k;const yt=ytOk&&window.YT&&YT.Player;
 $("phrbox").innerHTML=pLayout(`<div class="pcard">
 <div class="pbig" lang="sv">${pBlk("*"+k.chunk)}</div><div class="pmeans">${esc(k.means)}</div>
 ${k.ctx.length?k.ctx.map((x,j)=>`<div class="pctx">
  <div class="hint">${x.kind==="exact"?`<b style="color:var(--ink)">Athina says it</b>`:"A close relative in her vlog"} · ${esc(VID[x.v][1])} · ${mmss2(x.s)}</div>
  <div class="psub" lang="sv"><div>${pMark(x.t,x.m)}</div><div class="en">${esc(x.en)}</div></div>
  ${x.note?`<p class="note">${esc(x.note)}</p>`:""}
  <div class="row" style="margin-top:6px">${yt?`<button class="btn sm pri" data-pclip="${k.id}:${j}">▶ Play the clip</button><button class="btn sm" data-pclip="${k.id}:${j}:slow">Slower</button>`:""}<a class="btn sm" href="${ytl(x.v,x.s)}" target="_blank" rel="noopener">Open on YouTube</a></div></div>`).join("")
 :`<p>Athina doesn’t use this chunk in her two Swedish vlogs, so here it is in everyday sentences:</p>`}
 <div class="pexs">${k.ex.map(([sv,en])=>`<div class="pex">${pBtn(sv)}<span lang="sv"><b>${esc(sv)}</b></span><span class="hint">${esc(en)}</span></div>`).join("")}</div>
 <div class="row"><button class="btn pri" data-pmode="build">Build with it →</button></div></div>`);pBind()}

function pRender(){try{const k=PX.cur||PH[0];preload([...k.ex.map(e=>PHA[e[0]]),...k.build.map(b=>PHA[pSent(b.blocks)])])}catch(e){}if(PX.mode==="learn")pLearn();else if(PX.mode==="build")pBuild();else pContext()}
function pReset(){PX.bi=0;PX.placed=[];PX.tray=[];PX.checked=null;PX.mine="";PX.take=null;if(PX.stop){try{PX.stop()}catch(e){}PX.stop=null}}
function pBind(){const A=s=>document.querySelectorAll("#phrbox "+s);
 A("[data-pmode]").forEach(b=>b.onclick=()=>{PX.mode=b.dataset.pmode;PX.shown=false;PX.preview=false;pReset();pRender()});
 A("[data-pk]").forEach(b=>b.onclick=()=>{PX.cur=PH.find(k=>k.id===b.dataset.pk);PX.shown=false;pReset();PX.preview=PX.mode==="learn";pRender();if(innerWidth<900)$("phrbox").scrollIntoView({block:"start",behavior:"smooth"})});
 A("[data-pf]").forEach(b=>b.onclick=()=>{PX.filter=b.dataset.pf;pRender()});
 A("[data-psay]").forEach(b=>b.onclick=()=>pSay(b.dataset.psay));
 A("[data-pclip]").forEach(b=>b.onclick=()=>{const [id,j,sl]=b.dataset.pclip.split(":");const x=PH.find(k=>k.id===id).ctx[+j];
  if(!(ytOk&&window.YT&&YT.Player)){window.open(ytl(x.v,x.s),"_blank","noopener");return}playSeg(pClip(x),sl?.75:1)});
 const pp=$("pper");if(pp)pp.onchange=()=>{S.phrPer=+pp.value;save();pLearn()};
 A("[data-ppick]").forEach(b=>b.onclick=()=>{if(PX.checked)return;const p=PX.tray.find(x=>x.i==b.dataset.ppick);if(p&&!PX.placed.includes(p)){PX.placed.push(p);pBuild()}});
 A("[data-pback]").forEach(b=>b.onclick=()=>{if(PX.checked)return;PX.placed.splice(+b.dataset.pback,1);pBuild()});
 A("[role=button].blk").forEach(b=>b.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();b.click()}});
 const ck=$("pck");if(ck)ck.onclick=pCheck;const cl=$("pcl");if(cl)cl.onclick=()=>{PX.placed=[];pBuild()};
 const ag=$("pag");if(ag)ag.onclick=()=>{PX.placed=[];PX.checked=null;pBuild()};
 const nx=$("pnx");if(nx)nx.onclick=()=>{PX.bi++;PX.placed=[];PX.tray=[];PX.checked=null;pBuild()};
 A("[data-pidea]").forEach(b=>b.onclick=()=>pSetMine(b.dataset.pidea));
 const rd=$("predo");if(rd)rd.onclick=()=>{pReset();pBuild()};
 const nk=$("pnk");if(nk)nk.onclick=()=>{PX.cur=PH[(PH.indexOf(PX.cur)+1)%PH.length];pReset();pBuild()}}
function drawPhr(){phInit();pRender()}
function pLeave(){if(PX.stop){try{PX.stop()}catch(e){}PX.stop=null}}

/* ---------- tabs ---------- */
const VIEWS=["home","learn","hear","dlg","phr","say","quiz","mod"];
function tab(name){document.querySelectorAll(".tabs button[role=tab]").forEach(b=>b.setAttribute("aria-selected",b.dataset.v===name));
 VIEWS.forEach(n=>$("v-"+n).hidden=n!==name);if(name!=="say")dStop();if(name!=="hear")hStop();if(name!=="dlg")stopAll();if(name!=="mod")mStop();if(name!=="phr")pLeave();if(name==="phr")drawPhr();
 if(name==="quiz")drawQuizHome();else stopQuiz();if(name==="say")drawSay();if(name==="dlg")drawDlgList();if(name==="learn"){pickCard();drawList()}if(name==="hear")hShow();if(name==="home")drawStats();if(name==="mod")drawMod();
 try{history.replaceState(null,"","#"+name)}catch(e){}}
document.querySelectorAll(".tabs button[role=tab]").forEach(b=>b.onclick=()=>tab(b.dataset.v));
function renderAll(){drawStats();drawList();if(!$("v-learn").hidden)pickCard()}
function unitOpts(){const n=open2()?8:4;const o=`<option value="-1">All units</option>`+Array.from({length:n},(_,u)=>`<option value="${u}">Unit ${u+1} · words ${u*25+1}–${u*25+25}</option>`).join("");["sayUnit","hUnit"].forEach(id=>{const el=$(id);if(el){const v=el.value;el.innerHTML=o;el.value=[...el.options].some(x=>x.value===v)?v:"-1"}})}
unitOpts();drawStats();drawList();$("bk").value=btoa(unescape(encodeURIComponent(JSON.stringify(S))));
const h=location.hash.slice(1);tab(VIEWS.includes(h)?h:"home");
setInterval(()=>{drawStats();if(!$("v-learn").hidden&&cur<0)pickCard()},60000);
if(onSite){if(sess){cSet("Syncing…");cloudSync("load")}else{let skip=false;try{skip=sessionStorage.getItem("sv-skip")==="1"}catch(e){}if(!skip)showGate()}
 document.addEventListener("visibilitychange",()=>{if(!sess)return;if(document.visibilityState==="visible")cloudSync("focus");else if(cTimer){clearTimeout(cTimer);cloudSync("push")}});
 addEventListener("online",()=>cloudSync("online"));setInterval(()=>{if(sess&&document.visibilityState==="visible")cloudSync("tick")},60000)}
}
