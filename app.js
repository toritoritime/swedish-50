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
 $("saved").textContent="Progress saved to "+where+" · "+new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});$("bk").value=btoa(unescape(encodeURIComponent(JSON.stringify(S))))},400)}
(async()=>{try{if(!window.claude||!claude.use)return;const db=await claude.use("db"),user=await claude.use("user");if(!db||!user)return;const id=await user.id();
 cref=db.collection("data/users/"+id).doc("s100");const snap=await cref.get();const d=snap&&(snap.data?snap.data():snap);
 if(d&&d.json&&d.t>(S.t||0)){const x=JSON.parse(d.json);if(x.v===1){S=Object.assign(S,x);try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}renderAll()}}
 else save();$("saved").textContent="Progress syncs to your Claude account."}catch(e){}})();

/* ---------- spaced repetition (SM-2 style) ---------- */
const st=i=>S.words[W[i].w];
function status(i){const s=st(i);if(!s)return"new";if(s.i>=21)return"mst";if(s.i>=3)return"lnt";return"lrn"}
function isDue(i){const s=st(i);return s&&s.d<=now()}
function next(s,q){ // q: 0 again, 1 hard, 2 good, 3 easy
 s=s?{...s}:{r:0,i:0,e:2.5,d:0,l:0,f:now()};
 if(q===0){s.l++;s.r=0;s.i=0;s.e=Math.max(1.3,s.e-.2);s.d=now()+MIN}
 else if(s.r===0||s.i<1){ if(q===1){s.i=Math.max(s.i,0);s.d=now()+10*MIN;s.e=Math.max(1.3,s.e-.15)} else {s.r++;s.i=q===3?4:1;if(q===3)s.e+=.15;s.d=now()+s.i*DAY} }
 else { s.r++;if(q===1){s.i=Math.max(1,s.i*1.2);s.e=Math.max(1.3,s.e-.15)} else if(q===2){s.i=s.i*s.e} else {s.i=s.i*s.e*1.3;s.e+=.15} s.i=Math.round(s.i*10)/10;s.d=now()+s.i*DAY }
 s.g=q;s.at=now();return s}
const ivl=s=>{const ms=s.d-now();if(ms<=0)return"now";if(ms<36e5)return Math.max(1,Math.round(ms/MIN))+" min";if(ms<DAY)return Math.round(ms/36e5)+" h";const d=Math.round(ms/DAY);return d+(d===1?" day":" days")};
function grade(i,q){S.words[W[i].w]=next(st(i),q);if(!wasSeen[i]){wasSeen[i]=1}save();drawStats();drawList();pickCard()}
const wasSeen={};

function drawStats(){
 const c={new:0,lrn:0,lnt:0,mst:0};W.forEach((_,i)=>c[status(i)]++);const due=W.filter((_,i)=>isDue(i)).length;const studied=100-c.new;
 if(S.daily.d!==today())S.daily={d:today(),n:0};const td=Math.min(100,Math.round(S.daily.n/S.perDay*100));
 const row=(lab,p,txt)=>`<div class="bar"><div class="b" role="img" aria-label="${lab} ${txt}"><i style="width:${p}%"></i></div><span>${lab}: ${txt}</span></div>`;
 $("bars").innerHTML=row("Studied",studied,studied+"%")+row("Learnt",c.lnt+c.mst,(c.lnt+c.mst)+"%")+row("Mastered",c.mst,c.mst+"%")+row("Today",td,`${Math.min(S.daily.n,S.perDay)}/${S.perDay} new`)+`<div class="hint" style="font:400 13px var(--sans);margin-top:2px">${c.lrn} learning · ${due} due now</div>`;
 $("strip").innerHTML="";$("stats").innerHTML="";
}

/* ---------- learn (cards) ---------- */
let cur=-1,flipped=false;
function newLeft(){if(S.daily.d!==today())S.daily={d:today(),n:0};return Math.max(0,S.perDay-S.daily.n)}
function pickCard(){
 const due=W.map((_,i)=>i).filter(isDue).sort((a,b)=>st(a).d-st(b).d);
 const fresh=W.map((_,i)=>i).filter(i=>!st(i));
 const nl=newLeft();
 $("qcount").textContent=`${due.length} due · ${Math.min(nl,fresh.length)} new left today`;
 let i=due[0];if(i===undefined&&nl>0)i=fresh[0];
 if(i===undefined){cur=-1;const soon=W.map((_,k)=>k).filter(k=>st(k)).sort((a,b)=>st(a).d-st(b).d)[0];
  $("learnbox").innerHTML=`<div class="empty"><b>Bra jobbat! All done for now.</b><p class="sub" style="margin:6px auto 0">${fresh.length?"You’ve met today’s new words. ":"You’ve met all 100 words. "}${soon!==undefined?"Next review in "+ivl(st(soon))+" ("+esc(W[soon].w)+").":""}</p><div class="row" style="justify-content:center"><button class="btn sm pri" id="more">Learn 5 more new words</button><button class="btn sm" id="todlg">Practise a dialogue</button></div></div>`;
  $("more").onclick=()=>{S.daily.n-=5;save();pickCard()};$("todlg").onclick=()=>tab("dlg");if(!fresh.length)$("more").remove();return}
 showCard(i);
}
function showCard(i){
 cur=i;flipped=false;const w=W[i],p=POS[w.pos]||["Word","#555"],s=st(i),stt=status(i);
 $("learnbox").innerHTML=`<div class="stage"><button class="card" id="card" aria-label="Flashcard, tap to flip">
 <div class="face front"><div class="top"><span>No. ${w.n} · unit ${w.unit+1}${s?"":" · <b style=\"color:var(--blue)\">new word</b>"}</span><span class="pill" style="background:${p[1]}">${p[0]}</span></div>
 <div class="big">${esc(w.w)}</div><div class="snd">sounds like ${esc(w.snd)}</div><div class="hint">Tap the card to see the meaning</div></div>
 <div class="face back"><div class="top"><span>${esc(w.w)}</span><span><span class="dot" style="background:${ST[stt][1]};display:inline-block"></span> ${ST[stt][0]}</span></div>
 <div class="en">${esc(w.en)}</div><p class="note">${esc(w.note)}</p><div class="ex"><b>${esc(w.ex)}</b><i>${esc(w.exEn)}</i></div></div></button></div>
 <div class="g" id="grades">${["Again","Hard","Good","Easy"].map((l,q)=>`<button class="q${q}" data-q="${q}" disabled>${l}<small>${ivl(next(s,q))}</small></button>`).join("")}</div>
 <div class="row"><button class="say" id="hear">▶ Hear it</button><button class="say" id="hearc">▶ ${esc(w.ch)}</button>${w.clip?`<a class="say" data-clip="${i}" href="${ytl(w.clip.v,w.clip.s)}" target="_blank" rel="noopener">▶ Hear it spoken</a>`:""}<button class="btn sm" id="flipb">Flip</button></div>
 <p class="hint">Keys: space flips, 1–4 grade.</p>`;
 $("card").onclick=flip;$("flipb").onclick=flip;$("hear").onclick=()=>play(w.aw,w.w);$("hearc").onclick=()=>play(w.ac,w.ch);
 document.querySelectorAll("#grades button").forEach(b=>b.onclick=()=>{if(!st(i)){if(S.daily.d!==today())S.daily={d:today(),n:0};S.daily.n++}grade(i,+b.dataset.q)});
}
function flip(){flipped=!flipped;$("card").classList.toggle("flip",flipped);if(flipped)document.querySelectorAll("#grades button").forEach(b=>b.disabled=false)}
$("perday").value=String(S.perDay);$("perday").onchange=e=>{S.perDay=+e.target.value;save();pickCard()};
document.addEventListener("keydown",e=>{if(!$("v-hear").hidden&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){if(e.key==="ArrowRight")hMove(1);if(e.key==="ArrowLeft")hMove(-1);if(e.key===" "){e.preventDefault();$("pPlay").click()}return}if($("v-learn").hidden||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||cur<0)return;
 if(e.key===" "){e.preventDefault();flip()}if(flipped&&/^[1-4]$/.test(e.key)){const b=document.querySelector(`#grades [data-q="${+e.key-1}"]`);b&&b.click()}});

/* ---------- audio ---------- */
let curA=null;
function stopAudio(){if(curA){curA.pause();curA=null}try{speechSynthesis.cancel()}catch(e){}}
function tts(text,rate){return new Promise(res=>{try{const u=new SpeechSynthesisUtterance(text);u.lang="sv-SE";u.rate=rate||.9;const v=speechSynthesis.getVoices().find(v=>/^sv/i.test(v.lang));if(v)u.voice=v;u.onend=u.onerror=res;speechSynthesis.speak(u)}catch(e){res()}})}
function play(src,text,rate){stopAudio();if(!src)return tts(text,rate);return new Promise(res=>{const a=new Audio(src);curA=a;a.preservesPitch=true;a.playbackRate=rate||1;a.onended=()=>res();a.onerror=()=>tts(text,rate).then(res);a.play().catch(()=>res())})}

/* ---------- YouTube (embedded player, plays only the line) ---------- */
const ytl=(v,s)=>"https://www.youtube.com/watch?v="+VID[v][0]+"&t="+Math.max(0,Math.floor(s)-1)+"s";
let yt=null,ytReady=false,ytOk=false,lastClip=-1,clipDone=null;
let ytFail=false;setTimeout(()=>{if(!ytOk){ytFail=true;if(!$("v-hear").hidden)hShow()}},5000);
window.onYouTubeIframeAPIReady=()=>{ytOk=true;if(!$("v-hear").hidden)hShow()};
try{const sc=document.createElement("script");sc.src="https://www.youtube.com/iframe_api";document.head.appendChild(sc)}catch(e){}
function playClip(i,rate){
 const c=W[i].clip;if(!c)return Promise.resolve(false);lastClip=i;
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
$("dagain").onclick=()=>{if(lastClip>=0)playClip(lastClip,1)};$("dslow").onclick=()=>{if(lastClip>=0)playClip(lastClip,.75)};

/* ---------- hear them spoken ---------- */
const HS={i:0,rate:1,loop:false,shadow:false,sub:true,tr:true,spk:"all",unit:-1,run:0};
let hp=null,hpReady=false,hpPoll=0;
const hList=()=>W.map((_,i)=>i).filter(i=>W[i].clip&&(HS.unit<0||W[i].unit===HS.unit)&&(HS.spk==="all"||HS.spk==="Athina"));
const bold=(t,w)=>esc(t).replace(wre(w),"$1<b>$2</b>");
const mmss2=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
function hShow(){const L=hList();if(!L.length)return;if(!L.includes(HS.i))HS.i=L[0];const i=HS.i,w=W[i],c=w.clip;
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
function sayIdx(){const q=$("q").value.trim().toLowerCase(),u=+$("sayUnit").value;return W.map((_,i)=>i).filter(i=>(!$("onlyL").checked||st(i))&&(u<0||W[i].unit===u)&&(!q||W[i].w.includes(q)||W[i].en.toLowerCase().includes(q)))}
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
 <p class="hint">Azure Speech scores each recording against the exact words of its line: accuracy, fluency and completeness, word by word. Paste a key from your Azure Speech resource (Azure portal → your Speech resource → Keys and Endpoint). The key is kept in this browser only; it isn’t uploaded anywhere or put in the page’s code.</p>
 <div class="row"><input class="srch" style="margin:0;flex:2 1 260px" id="azKey" type="password" autocomplete="off" placeholder="${az?"Key saved · paste a new one to replace it":"Azure Speech key"}" aria-label="Azure Speech key">
 <input class="srch" style="margin:0;flex:1 1 140px" id="azReg" list="azRegs" value="${esc(az?az.region:"westeurope")}" aria-label="Azure region"><datalist id="azRegs"><option value="westeurope"><option value="northeurope"><option value="uksouth"><option value="swedencentral"><option value="eastus"><option value="westus2"><option value="southeastasia"></datalist></div>
 <div class="row"><button class="btn sm pri" id="azSave">Save key</button><button class="btn sm" id="azTest" ${az?"":"disabled"}>Test the marking</button><select id="azDlg" aria-label="Dialogue to test">${DL.map(d=>`<option value="${d.id}">${esc(d.title)}</option>`).join("")}</select>${az?`<button class="btn sm" id="azDel">Remove key</button>`:""}</div>
 <div id="azOut" aria-live="polite"></div></details>
 `+`<p class="sub" style="margin-top:0">A short story for every 25 words. Each one mostly uses its own 25 words plus words from earlier units; in each story, that unit’s new words are underlined. Listen first, then speak every line yourself.</p>
 <div class="dlist" style="margin-top:16px">${DL.map(d=>{const u=d.unit,ws=W.filter(w=>w.unit===u),k=ws.filter(w=>st(W.indexOf(w))).length,r=S.dlg[d.id];
  return `<button class="dcard" data-d="${d.id}"><i>Story ${DL.indexOf(d)+1} · words ${u*25+1}–${u*25+25}</i><b>${esc(d.title)}</b><i>${esc(d.en)} · ${d.lines.length} lines</i><div class="meter"><i style="width:${k*4}%"></i></div><i>${k}/25 words started${r?` · best score ${r.best}%`:""}</i></button>`}).join("")}</div>
 ${takes.length?`<h3 style="margin-top:26px">Your saved recordings</h3><div id="takes">${takes.sort((a,b)=>b.ts-a.ts).map(t=>{const d=DL.find(x=>x.id===t.dlg);return `<div class="sw" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b style="flex:1 1 200px">${esc(d?d.title:t.dlg)}${t.role&&t.role!=="all"?` (${esc(t.role)}’s part)`:""} · ${t.score}${t.score==="–"?"":"%"}<small class="hint" style="display:block;font-weight:400">${new Date(t.ts).toLocaleString()}</small></b><button class="say" data-play="${t.id}">▶ Play</button><button class="say" data-dl="${t.id}">Download</button><button class="say" data-del="${t.id}">Delete</button></div>`}).join("")}</div>`:""}`;
 $("dlgbox").querySelectorAll("[data-d]").forEach(b=>b.onclick=()=>openDlg(b.dataset.d));
 $("azSave").onclick=()=>{const k=$("azKey").value.trim(),r=$("azReg").value.trim().toLowerCase().replace(/\s+/g,"");const cur=azGet();if(!k&&!cur){$("azOut").textContent="Paste your key first.";return}
  try{localStorage.setItem(AZK,JSON.stringify({key:k||cur.key,region:r||"westeurope"}))}catch(e){$("azOut").textContent="This browser won’t store the key.";return}drawDlgList().then(()=>{$("azOut").textContent="Saved. Press Test the marking to check it.";document.querySelector(".azbox").open=true})};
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
function openDlg(id){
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
function drawList(){const f=$("lf").value;let html="";
 W.forEach((w,i)=>{const s=st(i),k=status(i);if(f==="due"?!isDue(i):(f!=="all"&&k!==f))return;
  if(i%25===0&&f==="all")html+=`<tr><td class="ut" colspan="5">Unit ${w.unit+1} · ${esc(DL[w.unit].title)}</td></tr>`;
  html+=`<tr><td class="n">${w.n}</td><td class="w">${esc(w.w)}</td><td>${esc(w.en)}<small>${(POS[w.pos]||["",""])[0]}</small></td><td><span class="dot" style="background:${ST[k][1]};display:inline-block"></span> ${ST[k][0]}</td><td>${s?(isDue(i)?"now":ivl(s)):"–"}</td></tr>`});
 $("tbody").innerHTML=html||`<tr><td colspan="5" class="hint">No words here yet.</td></tr>`}
$("lf").onchange=drawList;
$("bkcopy").onclick=async()=>{try{await navigator.clipboard.writeText($("bk").value);$("bkcopy").textContent="Copied"}catch(e){$("bk").select()}};
$("bkload").onclick=()=>{$("bk").readOnly=false;if(!$("bkload").dataset.c){$("bk").value="";$("bk").focus();$("bkload").dataset.c=1;$("bkload").textContent="Load this code";return}
 try{const x=JSON.parse(decodeURIComponent(escape(atob($("bk").value.trim()))));if(x.v!==1)throw 0;S=x;save();renderAll();$("bkload").textContent="Loaded ✓"}catch(e){$("bkload").textContent="That code didn’t work"}delete $("bkload").dataset.c;$("bk").readOnly=true};
$("reset").onclick=e=>{const b=e.currentTarget;if(b.dataset.c){S={v:1,words:{},daily:{d:"",n:0},dlg:{},perDay:S.perDay,t:0};save();renderAll();b.textContent="Reset all progress";delete b.dataset.c}else{b.dataset.c=1;b.textContent="Tap again to erase everything"}};

/* ---------- tabs ---------- */
function tab(name){document.querySelectorAll(".tabs button").forEach(b=>b.setAttribute("aria-selected",b.dataset.v===name));
 ["learn","quiz","say","hear","dlg","list"].forEach(n=>$("v-"+n).hidden=n!==name);if(name!=="say")dStop();if(name!=="hear")hStop();if(name!=="dlg")stopAll();
 if(name==="quiz")drawQuizHome();else stopQuiz();if(name==="say")drawSay();if(name==="dlg")drawDlgList();if(name==="learn")pickCard();if(name==="list")drawList();if(name==="hear")hShow();
 try{history.replaceState(null,"","#"+name)}catch(e){}}
document.querySelectorAll(".tabs button").forEach(b=>b.onclick=()=>tab(b.dataset.v));
function renderAll(){drawStats();drawList();if(!$("v-learn").hidden)pickCard()}
drawStats();drawList();$("bk").value=btoa(unescape(encodeURIComponent(JSON.stringify(S))));
const h=location.hash.slice(1);tab(["learn","quiz","say","hear","dlg","list"].includes(h)?h:"learn");
setInterval(()=>{drawStats();if(!$("v-learn").hidden&&cur<0)pickCard()},60000);
}
