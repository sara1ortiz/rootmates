(function(){
"use strict";
/* =====================================================================
   UTILIDADES · atajos y formato
   ===================================================================== */
const $=id=>document.getElementById(id);
const RM=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const fmt=(n,d=0)=>n.toLocaleString("es-ES",{minimumFractionDigits:d,maximumFractionDigits:d});

/* =====================================================================
   DATOS · precio medio del alquiler por municipio (€/m²)
   ===================================================================== */
/* Fuente: Idealista, informe de precios de alquiler de la Comunidad de Madrid, noviembre de 2026. */
const DATA_SOURCE="Idealista, noviembre de 2026";
const TOWNS={
"Madrid":23.5,"Alcalá de Henares":14.1,"Alcobendas":18.1,"Alcorcón":15.6,"Aranjuez":13.3,"Arganda":13.8,
"Boadilla del Monte":15.1,"Brunete":16.4,"Collado Villalba":14.3,"Colmenar Viejo":12.6,"Colmenarejo":13.0,
"Coslada":16.3,"Fuenlabrada":14.8,"Galapagar":14.5,"Getafe":16.0,"La Moraleja":21.3,"Las Rozas de Madrid":16.6,
"Leganés":15.8,"Majadahonda":17.5,"Móstoles":14.6,"Navalcarnero":12.7,"Parla":13.7,"Pinto":14.0,
"Pozuelo de Alarcón":18.0,"Rivas-Vaciamadrid":13.3,"San Lorenzo de El Escorial":13.8,
"San Sebastián de los Reyes":20.6,"Torrejón de Ardoz":15.8,"Tres Cantos":14.5,"Valdemoro":13.8,
"Villanueva de la Cañada":18.6,"Villanueva del Pardillo":16.0,"Villaviciosa de Odón":19.3};
const SAFE=0.30;   // límite de esfuerzo recomendable (30 % del sueldo)
const norm=s=>s.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9 ]/g," ").replace(/\s+/g," ").trim();
const TOWN_KEYS=Object.keys(TOWNS).map(n=>({n,k:norm(n)}));
const DISTRICTS=["centro","arganzuela","retiro","salamanca","chamartin","tetuan","chamberi","fuencarral","moncloa","latina","carabanchel","usera","puente de vallecas","vallecas","moratalaz","ciudad lineal","hortaleza","villaverde","villa de vallecas","vicalvaro","san blas","barajas","lavapies","sol"];
function findTown(q){
  const k=norm(q);if(!k)return{state:"empty"};
  const ex=TOWN_KEYS.find(t=>t.k===k);if(ex)return{state:"ok",name:ex.n};
  const part=TOWN_KEYS.filter(t=>t.k.startsWith(k)||t.k.includes(k));
  if(part.length===1&&k.length>=3)return{state:"ok",name:part[0].n,guess:true};
  if(part.length>1)return{state:"many",opts:part.map(t=>t.n).slice(0,5)};
  if(DISTRICTS.some(d=>d===k||k.startsWith(d)))return{state:"district"};
  return{state:"none"};
}

/* =====================================================================
   MOTOR DE CÍRCULOS · interpolación de los ejes y dibujo (hero, inspector, simulador y exportación)
   ===================================================================== */

const SZ=window.SZ, G=SZ.glyphs, ORDER=SZ.order;
function weights(T,P,Gr){ // trilinear sobre las 8 esquinas (t,p,g) → índice t*4+p*2+g
  const wt=clamp(T/3000,0,1), wp=clamp((P-10)/16,0,1), wg=clamp(Gr/10,0,1), w=new Array(8);
  for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++)
    w[a*4+b*2+c]=(a?wt:1-wt)*(b?wp:1-wp)*(c?wg:1-wg);
  return w;
}
function ringAt(row,w,out){
  let x=0,y=0,ro=0,ri=0;
  for(let k=0;k<8;k++){const q=w[k];if(!q)continue;const o=k*4;x+=row[o]*q;y+=row[o+1]*q;ro+=row[o+2]*q;ri+=row[o+3]*q}
  out[0]=x;out[1]=y;out[2]=ro;out[3]=ri;return out;
}
function advAt(ch,w){const a=ch===" "?SZ.space:G[ch].adv;let s=0;for(let k=0;k<8;k++)s+=a[k]*w[k];return s}
function ringPath(ctx,x,y,ro,ri,sc,mt){
  ri=Math.max(0,Math.min(ri,ro-(mt||0)));
  ctx.beginPath();ctx.arc(x,y,ro*sc,0,6.2832);
  if(ri>0.05){ctx.moveTo(x+ri*sc,y);ctx.arc(x,y,ri*sc,0,6.2832)}
}
// list = [x,y,ro,ri,...]; el borde se pinta antes y asoma por fuera, sin tapar el relleno
function drawRings(ctx,list,style,sc){
  const n=list.length,mt=style.minT||0;
  if(style.bw>0){
    ctx.lineWidth=style.bw*2*sc;ctx.strokeStyle=style.stroke;ctx.lineJoin="round";
    for(let i=0;i<n;i+=4){if(list[i+2]>0.05){ringPath(ctx,list[i],list[i+1],list[i+2],list[i+3],sc,mt);ctx.stroke()}}
  }
  ctx.fillStyle=style.fill;
  for(let i=0;i<n;i+=4){if(list[i+2]>0.05){ringPath(ctx,list[i],list[i+1],list[i+2],list[i+3],sc,mt);ctx.fill("evenodd")}}
}
const tmp=[0,0,0,0], tmp2=[0,0,0,0];
function textRings(text,x,y,sc,w,L){ // añade a L los círculos del texto; devuelve el avance total
  let cur=x;
  for(const ch of text){
    if(ch===" "){cur+=advAt(" ",w)*sc;continue}
    if(!G[ch]){cur+=500*sc;continue}
    for(const r of G[ch].rings){ringAt(r,w,tmp);L.push(cur+tmp[0]*sc,y-tmp[1]*sc,tmp[2]*sc,tmp[3]*sc)}
    cur+=advAt(ch,w)*sc;
  }
  return cur-x;
}
function textWidth(text,w){let s=0;for(const ch of text)s+=G[ch]||ch===" "?advAt(ch,w):500;return s}

/* =====================================================================
   HERO · «Sans Zulo» recorre los estados de los tres ejes
   ===================================================================== */
const hcv=$("heroCv"),hx=hcv.getContext("2d");
const HW=5600,HH=1300,HBASE=980,HTXT="Sans Zulo";
const KF=[[3000,10,0],[3000,10,10],[3000,26,10],[3000,26,0],[1500,18,5],[0,26,0],[0,26,10],[0,10,10],[0,10,0],[1500,10,4]];
const SEG=1.2,HOLD=0.1;
let heroFill="#f1f0ea";
const sm=u=>u*u*u*(u*(u*6-15)+10);
function heroState(s){
  const n=KF.length,tot=n*SEG,t=s%tot,i=Math.floor(t/SEG),tau=t-i*SEG;
  const a=KF[i],b=KF[(i+1)%n];
  const u=tau<HOLD?0:sm((tau-HOLD)/(SEG-HOLD));
  return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u];
}
function sizeHero(){
  const dpr=Math.min(window.devicePixelRatio||1,2),cw=hcv.clientWidth||HW/4;
  hcv.width=Math.round(cw*dpr);hcv.height=Math.round(cw*dpr*HH/HW);
}
function drawHero(T,P,Gr){
  const k=hcv.width/HW;
  hx.setTransform(1,0,0,1,0,0);hx.clearRect(0,0,hcv.width,hcv.height);
  hx.setTransform(k,0,0,k,0,0);
  const w=weights(T,P,Gr),L=[];
  const tw=textWidth(HTXT,w);
  textRings(HTXT,(HW-tw)/2,HBASE,1,w,L);
  drawRings(hx,L,{fill:heroFill,bw:0,minT:1.6/k},1);
}
hcv.style.aspectRatio=HW+"/"+HH;
sizeHero();window.addEventListener("resize",()=>{sizeHero()});
if(RM){drawHero(3000,10,0)}
else{
  const t0=performance.now();
  const fx=/[?&]t=([\d.]+)/.exec(location.search);
  (function hl(){try{const [T,P,Gr]=heroState(fx?parseFloat(fx[1]):(performance.now()-t0)/1000);drawHero(T,P,Gr)}catch(e){}requestAnimationFrame(hl)})();
}

// --- Hero · fondo y tinta cambian con el scroll: negro -> blanco ---
const heroEl=$("hero");
let hp=0,hpTarget=0,hpRaf=0;
function heroApply(){
  const p=hp,bg=Math.round(11+(255-11)*p), fg=Math.round(241*(1-p)+11*p);
  heroEl.style.background=`rgb(${bg},${bg},${bg})`;
  heroEl.style.setProperty("--hp",p.toFixed(3));
  heroEl.style.color=`rgb(${fg},${fg},${fg})`;
  heroFill=`rgb(${fg},${fg},${Math.round(234*(1-p)+12*p)})`;
  if(RM)drawHero(3000,10,0);
}
function heroStep(){
  const d=hpTarget-hp;
  if(Math.abs(d)<0.02){hp=hpTarget;heroApply();hpRaf=0;return}
  hp+=d*0.35;heroApply();hpRaf=requestAnimationFrame(heroStep);
}
function heroScroll(){
  hpTarget=window.scrollY>6?1:0;
  if(!hpRaf)hpRaf=requestAnimationFrame(heroStep);
}
window.addEventListener("scroll",heroScroll,{passive:true});heroScroll();
// --- Hero · línea naranja (solo escritorio) justo en el punto medio entre la frase del hero y «Cada vez caben menos…»
function placeLine(){
  const a=document.querySelector(".hero-sub").getBoundingClientRect(),b=document.querySelector(".hook").getBoundingClientRect();
  $("oline").style.top=(((a.bottom+b.top)/2)+window.scrollY)+"px";
}
window.addEventListener("resize",placeLine);window.addEventListener("load",placeLine);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(placeLine);
placeLine();


/* =====================================================================
   SLIDERS finos: relleno hasta el valor
   ===================================================================== */
function paintRange(el){el.style.setProperty("--p",((el.value-el.min)/(el.max-el.min)*100)+"%")}
document.querySelectorAll("input[type=range]").forEach(el=>{paintRange(el);el.addEventListener("input",()=>paintRange(el))});

/* =====================================================================
   VENTANA «¿Cómo se calcula el agobio?»
   ===================================================================== */
const modal=$("modal"),infoBtn=$("infoBtn");
function openModal(){modal.classList.add("open");infoBtn.setAttribute("aria-expanded","true");$("modalX").focus()}
function closeModal(){modal.classList.remove("open");infoBtn.setAttribute("aria-expanded","false");infoBtn.focus()}
infoBtn.addEventListener("click",()=>modal.classList.contains("open")?closeModal():openModal());
$("modalX").addEventListener("click",closeModal);
modal.addEventListener("mousedown",e=>{if(e.target===modal)closeModal()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&modal.classList.contains("open"))closeModal()});

/* =====================================================================
   SIMULADOR
   ===================================================================== */
const simText=$("simText");
const st={name:"",sal:null,mates:null,town:null,valid:false,price:null,asf:null,m2:null,rent:null,axes:null};
const simCv=$("simCv"),sx=simCv.getContext("2d");

let simAxes={T:3000,P:10,G:0},simOn=false,simCaret=false;
// --- Simulador · vista previa del municipio ---
// en móvil el recuadro del municipio es más alto y estrecho para que la tipografía se lea más grande
function sizeSim(){
  const m=window.innerWidth<=760,w=m?1600:3200,hh=800;
  if(simCv.width!==w){simCv.width=w;simCv.height=hh;simCv.style.aspectRatio=simText.style.aspectRatio=w+"/"+hh;if(typeof paintSim==="function")paintSim()}
}
window.addEventListener("resize",sizeSim);sizeSim();
simText.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();simText.blur()}});
// texto que se ajusta al recuadro: elige la mayor escala con la que cabe (compartido con el editor libre)
function drawFit(ctx,W,H,pad,raw,T,P,Gr,style,caret){
  const mw=W-2*pad,mh=H-2*pad;
  const txt=[...raw].filter(c=>c===" "||G[c]).join("").replace(/\s+/g," ").trim();
  if(!txt){if(caret){ctx.fillStyle="#ff5400";ctx.fillRect(W/2,H/2-H*0.2,10,H*0.4)}return}
  const w=weights(T,P,Gr);
  let sc=0.9,lines=[];
  const s1=Math.min(0.9,mw/textWidth(txt,w),mh/1050);
  if(s1>=0.3){sc=s1;lines=[txt]}else
  for(;sc>0.04;sc*=0.94){
    lines=pgLines(txt,w,sc,mw);
    if(lines.every(l=>textWidth(l,w)*sc<=mw)&&lines.length*1050*sc<=mh)break;
  }
  const lh=1050*sc,top=(H-lines.length*lh)/2,L=[];
  lines.forEach((l,i)=>{const tw=textWidth(l,w)*sc;textRings(l,(W-tw)/2,top+i*lh+850*sc+25*sc,sc,w,L)});
  drawRings(ctx,L,style,1);
  if(caret){
    const i=lines.length-1,tw=textWidth(lines[i],w)*sc,x=(W+tw)/2+20*sc,b=top+i*lh+850*sc+25*sc;
    ctx.fillStyle="#ff5400";ctx.fillRect(x,b-760*sc,Math.max(5,14*sc),780*sc);
  }
}
function paintSim(){
  const W=simCv.width,H=simCv.height;
  sx.setTransform(1,0,0,1,0,0);sx.clearRect(0,0,W,H);
  drawFit(sx,W,H,40,simText.value,simAxes.T,simAxes.P,simAxes.G,{fill:"#0b0b0c",bw:0},simOn&&simCaret);
}
setInterval(()=>{if(simOn){simCaret=!simCaret;paintSim()}},530);
let simTimer=null;
simText.addEventListener("input",()=>{
  const txt=simText.value.trim();paintSim();
  $("fTown").value=txt;clearTimeout(simTimer);
  const r=findTown(txt);compute(false);
  if(r.state==="ok")simTimer=setTimeout(()=>compute(true),r.guess?900:0);
});
simText.addEventListener("blur",()=>{clearTimeout(simTimer);const r=findTown(simText.value.trim());if(r.state==="ok"){$("fTown").value=r.name;compute(true)}});

// --- Simulador · desplegable de municipios ---
// desplegable de municipios registrados dentro del propio campo
const townList=$("townList"),fTown=$("fTown");
const NAMES=Object.keys(TOWNS).sort((a,b)=>a.localeCompare(b,"es"));
let ddIdx=-1;
function ddRender(filter){
  const q=norm(filter||"");
  const items=NAMES.filter(n=>!q||norm(n).includes(q));
  townList.innerHTML="";ddIdx=-1;
  items.forEach(n=>{const li=document.createElement("li");li.textContent=n;li.setAttribute("role","option");
    li.addEventListener("mousedown",e=>{e.preventDefault();ddPick(n)});townList.appendChild(li)});
  return items.length;
}
function ddOpen(filter){if(ddRender(filter)){townList.hidden=false;fTown.setAttribute("aria-expanded","true");$("townChev").textContent="↑"}else ddClose()}
function ddClose(){townList.hidden=true;fTown.setAttribute("aria-expanded","false");$("townChev").textContent="↓"}
function ddPick(n){fTown.value=n;simText.value=n;ddClose();compute(true)}
const chev=$("townChev");
fTown.addEventListener("focus",()=>ddOpen(""));
chev.addEventListener("mousedown",e=>{e.preventDefault();if(townList.hidden){fTown.focus();ddOpen("")}else ddClose()});
fTown.addEventListener("click",()=>{if(townList.hidden)ddOpen("")});
fTown.addEventListener("input",()=>ddOpen(fTown.value));
fTown.addEventListener("blur",()=>setTimeout(ddClose,120));
fTown.addEventListener("keydown",e=>{
  const li=[...townList.children];
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){
    if(townList.hidden)ddOpen(fTown.value);
    if(!li.length)return;e.preventDefault();
    ddIdx=(ddIdx+(e.key==="ArrowDown"?1:-1)+li.length)%li.length;
    li.forEach((x,i)=>x.classList.toggle("act",i===ddIdx));li[ddIdx].scrollIntoView({block:"nearest"});
  }else if(e.key==="Enter"&&ddIdx>=0&&!townList.hidden){e.preventDefault();e.stopImmediatePropagation();ddPick(li[ddIdx].textContent)}
  else if(e.key==="Escape")ddClose();
},true);

// --- Simulador · cálculo del agobio y resultado ---
function compute(forceTown){
  const sal=parseFloat($("fSal").value), m2in=parseFloat($("fM2").value);
  const matesRaw=$("fMates").value;
  const mates=matesRaw===""?0:parseInt(matesRaw,10);
  const tq=findTown($("fTown").value);
  const hint=$("townHint");hint.className="hint";
  let town=null;
  if(tq.state==="ok"&&(!tq.guess||forceTown)){
    town=tq.name;hint.textContent=(tq.guess?"¿Quisiste decir "+town+"? · ":town+" · ")+fmt(TOWNS[town],1)+" €/m² ("+DATA_SOURCE+")";
  }else if(tq.state==="ok"){hint.textContent="¿Quisiste decir "+tq.name+"?"}
  else if(tq.state==="many"){hint.textContent="Varias coincidencias: "+tq.opts.join(", ")}
  else if(tq.state==="district"){hint.className="hint err";hint.textContent="Eso es un distrito de Madrid capital. Escribe Madrid (23,5 €/m²) o mira los municipios registrados."}
  else if(tq.state==="none"){hint.className="hint err";hint.textContent="Ese municipio no está registrado. Mira los municipios registrados."}
  else hint.textContent="";
  const okSal=isFinite(sal)&&sal>=0, okMates=isFinite(mates)&&mates>=0, okM2=isFinite(m2in)&&m2in>0;
  st.name=$("fName").value.trim();
  st.valid=!!(town&&okSal&&okMates&&okM2);
  if(!st.valid){
    let msg="Faltan campos por rellenar";
    if(!town&&tq.state==="district")msg="Eso es un distrito de Madrid capital: escribe Madrid";
    else if(!town&&tq.state==="none")msg="Ese municipio no está registrado";
    else if(!town&&tq.state==="many")msg="Varias coincidencias: "+tq.opts.join(", ");
    else if(okSal&&okM2&&!town)msg="Falta introducir el municipio";
    renderIdle(msg);return}
  const m=clamp(mates,0,10), s=clamp(sal,0,20000);
  const price=TOWNS[town];
  const rent=price*clamp(m2in,1,500);            // alquiler = precio €/m² × m² buscados
  const ratio=s>0?rent/s:1;                      // esfuerzo = alquiler / sueldo
  const asf=clamp(ratio,0,1)*100;                // nivel de asfixia (%)
  const m2=s>0?SAFE*s/price:0;                   // m² con el 30 % del sueldo
  Object.assign(st,{town,sal:s,mates:m,price,rent,asf,m2});
  // ejes: tamaño = holgura sobre el 30 %, proximidad = €/m², grosor = nº de compañeros
  const T=3000*(1-clamp((ratio-SAFE)/(1-SAFE),0,1));
  const P=clamp(price,10,26), Gr=clamp(m,0,10);
  simAxes={T,P,G:Gr};st.axes={T,P,G:Gr};
  $("rl1").textContent=`Nivel de asfixia en ${town}: ${fmt(asf)}%`;
  $("gaugeWrap").hidden=false;
  const pos=asf+"%";
  $("gFill").style.width=pos;$("gKnob").style.left=pos;$("gPct").style.left=pos;$("gPct").textContent=fmt(asf)+"%";
  $("gBubble").textContent=fmt(rent)+"€";$("gBubble").style.left="calc("+pos+" + 22px)";
  $("rl2").innerHTML=`Destinarías <b>${fmt(rent)} €/mes</b> al alquiler, el <b>${fmt(asf)} %</b> de tu sueldo.`;
  if(document.activeElement!==simText)simText.value=town;
  paintSim();
  $("docBtn").disabled=false;
}
function renderIdle(msg){
  simAxes={T:3000,P:10,G:0};paintSim();
  $("rl1").textContent=msg||"Faltan campos por rellenar";
  $("gaugeWrap").hidden=true;$("rl2").textContent="";$("docBtn").disabled=true;
}
["fName","fSal","fMates","fM2"].forEach(i=>$(i).addEventListener("input",()=>compute(false)));
// --- Simulador · conexión campo municipio <-> vista previa ---
// el municipio se conecta con los datos al terminar de escribirlo
let townTimer=null;
$("fTown").addEventListener("input",()=>{
  clearTimeout(townTimer);
  const r=findTown($("fTown").value);
  compute(false);
  if(r.state==="ok"&&r.guess)townTimer=setTimeout(()=>compute(true),900);
});
$("fTown").addEventListener("blur",()=>{clearTimeout(townTimer);const r=findTown($("fTown").value);if(r.state==="ok"){$("fTown").value=r.name}compute(true)});
$("fTown").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("fTown").blur()}});
renderIdle();
simText.addEventListener("focus",()=>{simOn=true;simCaret=true;if(simText.value==="Tu municipio")simText.select();paintSim()});
simText.addEventListener("blur",()=>{simOn=false;if(!simText.value.trim()&&!st.valid)simText.value="Tu municipio";paintSim()});

/* =====================================================================
   INSPECTOR
   ===================================================================== */
const cv=$("cv"),cx=cv.getContext("2d");
const S={idx:0,T:3000,P:10,G:0,anim:false,trans:null,style:{fill:"#0b0b0c",stroke:"#ff5400",bw:0},bg:"#ffffff"};
function fit(adv){return{ox:(cv.width-adv)/2,oy:cv.height-285,sc:1}}
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
function frameGlyph(ch,w){
  const adv=advAt(ch,w), f=fit(adv), rows=G[ch].rings, L=[];
  for(const r of rows){ringAt(r,w,tmp);L.push(f.ox+tmp[0],f.oy-tmp[1],tmp[2],tmp[3])}
  drawRings(cx,L,S.style,1);
}
function frameTrans(tr,now,w){
  const u=clamp((now-tr.t0)/tr.dur,0,1), e=ease(u);
  const F=G[tr.from].rings,T=G[tr.to].rings;
  const advF=advAt(tr.from,w),advT=advAt(tr.to,w);
  const f=fit(advF+(advT-advF)*e), L=[];
  for(let n=0;n<tr.parts.length;n++){
    const [a,b,p]=tr.parts[n];
    let x0,y0,ro0,ri0,x1,y1,ro1,ri1;
    if(a>=0){ringAt(F[a],w,tmp);x0=tmp[0];y0=tmp[1];ro0=tmp[2];ri0=tmp[3]}
    else{ringAt(F[p],w,tmp);x0=tmp[0];y0=tmp[1];ro0=0;ri0=0}
    if(b>=0){ringAt(T[b],w,tmp2);x1=tmp2[0];y1=tmp2[1];ro1=tmp2[2];ri1=tmp2[3]}
    else{ringAt(T[p],w,tmp2);x1=tmp2[0];y1=tmp2[1];ro1=0;ri1=0}
    // los círculos se deshacen en puntos, viajan y se reconstruyen: el desorden intermedio no se ve
    const k=Math.abs(2*e-1), src=e<.5, rO=src?ro0:ro1, rI=src?ri0:ri1;
    const ro=rO>0?3+(rO-3)*k:0, ri=rO>0?rI*k:0;
    L.push(f.ox+x0+(x1-x0)*e,f.oy-(y0+(y1-y0)*e),ro,ri);
  }
  drawRings(cx,L,S.style,1);
  return u>=1;
}
let dirty=true;
function paint(now){
  cx.clearRect(0,0,cv.width,cv.height);
  cx.fillStyle=S.bg;cx.fillRect(0,0,cv.width,cv.height);
  const w=weights(S.T,S.P,S.G);
  if(S.trans){
    if(frameTrans(S.trans,now,w)){S.idx=S.trans.toIdx;S.trans=null;updateLabel();dirty=true}
  }else frameGlyph(ORDER[S.idx],w);
}
function updateLabel(){$("chLab").textContent=ORDER[S.idx];$("chIdx").textContent=(S.idx+1)+" / "+ORDER.length}
function go(dir){
  const n=ORDER.length;
  if(S.trans){S.idx=S.trans.toIdx;S.trans=null}
  const to=(S.idx+dir+n)%n, from=ORDER[S.idx], toCh=ORDER[to];
  if(RM){S.idx=to;updateLabel();dirty=true;return}
  const parts=dir>0?SZ.trans[from+toCh]:SZ.trans[toCh+from].map(([a,b,p])=>[b,a,p]);
  S.trans={from,to:toCh,toIdx:to,parts,t0:performance.now(),dur:900};
  $("chLab").textContent=toCh;$("chIdx").textContent=(to+1)+" / "+n;
}
$("nextBtn").addEventListener("click",()=>go(1));
$("prevBtn").addEventListener("click",()=>go(-1));
document.addEventListener("keydown",e=>{
  const ae=document.activeElement,tag=(ae&&ae.tagName)||"";
  if(modal.classList.contains("open")||(tag==="INPUT"&&ae.type!=="range")||(ae&&ae.isContentEditable))return;
  if(e.key==="ArrowRight"){go(1);e.preventDefault()}
  if(e.key==="ArrowLeft"){go(-1);e.preventDefault()}
});
const sT=$("sT"),sP=$("sP"),sG=$("sG");
function syncSliders(){
  sT.value=S.T;sP.value=S.P;sG.value=S.G;[sT,sP,sG].forEach(paintRange);
  $("vT").textContent=fmt(S.T);$("vP").textContent=fmt(S.P,1);$("vG").textContent=Math.round(S.G);
}
[["T",sT],["P",sP],["G",sG]].forEach(([k,el])=>el.addEventListener("input",()=>{S[k]=k==="G"?Math.round(el.value):parseFloat(el.value);syncSliders();dirty=true}));
$("resetBtn").addEventListener("click",()=>{S.anim=false;$("animBtn").textContent="Animar";S.T=3000;S.P=10;S.G=0;syncSliders();dirty=true});
$("animBtn").addEventListener("click",()=>{S.anim=!S.anim;$("animBtn").textContent=S.anim?"Parar":"Animar";S.animT0=performance.now()});
function loop(now){
  if(S.anim&&!RM){
    const s=(now-S.animT0)/1000;
    S.T=1500+1500*Math.cos(s*2*Math.PI/8);
    S.P=18+8*Math.sin(s*2*Math.PI/11+1);
    S.G=Math.round(5+5*Math.sin(s*2*Math.PI/14+2.2));
    syncSliders();dirty=true;
  }
  if(S.trans)dirty=true;
  if(dirty){paint(now);dirty=false}
  requestAnimationFrame(loop);
}
syncSliders();updateLabel();requestAnimationFrame(loop);

/* =====================================================================
   EDITOR LIBRE · texto propio + exportar imagen
   ===================================================================== */
const pg=$("pgCv"),px=pg.getContext("2d");
const PG={T:3000,P:10,G:0,fill:"#0b0b0c",stroke:"#ff5400",bg:"#ffffff",bw:0};
function pgLines(txt,w,sc,mw){
  const words=txt.split(/\s+/).filter(Boolean),lines=[];let cur="";
  for(const wd of words){
    const cand=cur?cur+" "+wd:wd;
    if(!cur||textWidth(cand,w)*sc<=mw)cur=cand;else{lines.push(cur);cur=wd}
  }
  if(cur)lines.push(cur);
  return lines;
}
let pgCaret=false,pgOn=false;
function paintPlay(){
  const W=pg.width,H=pg.height;
  px.setTransform(1,0,0,1,0,0);px.clearRect(0,0,W,H);
  px.fillStyle=PG.bg;px.fillRect(0,0,W,H);
  drawFit(px,W,H,170,$("pgText").value,PG.T,PG.P,PG.G,{fill:PG.fill,stroke:PG.stroke,bw:PG.bw*2},pgOn&&pgCaret);
}
const pT=$("pT"),pP=$("pP"),pG=$("pG"),pB=$("pB");
function syncPlay(){
  [pT,pP,pG,pB].forEach(paintRange);
  $("pvT").textContent=fmt(PG.T);$("pvP").textContent=fmt(PG.P,1);$("pvG").textContent=Math.round(PG.G);$("pvB").textContent=fmt(PG.bw,1);
}
[["T",pT],["P",pP],["G",pG],["bw",pB]].forEach(([k,el])=>el.addEventListener("input",()=>{PG[k]=k==="G"?Math.round(el.value):parseFloat(el.value);syncPlay();paintPlay()}));
[["fill","pFill"],["stroke","pStroke"],["bg","pBg"]].forEach(([k,id])=>$(id).addEventListener("input",e=>{PG[k]=e.target.value;paintPlay()}));
$("pgText").addEventListener("input",paintPlay);
$("pgText").addEventListener("focus",()=>{pgOn=true;pgCaret=true;paintPlay()});
$("pgText").addEventListener("blur",()=>{pgOn=false;paintPlay()});
setInterval(()=>{if(pgOn){pgCaret=!pgCaret;paintPlay()}},530);
$("pgExport").addEventListener("click",()=>{
  const was=pgOn;pgOn=false;paintPlay();
  pg.toBlob(b=>{const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="sans-zulo-texto.png";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);pgOn=was;paintPlay()},"image/png");
});
syncPlay();paintPlay();

/* =====================================================================
   EXPORTACIÓN · «Documentar mi zulo»
   ===================================================================== */
function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
// párrafo con tramos en regular y en negrita
function rich(ctx,parts,x,y,maxW,size,lh){
  const words=[];
  parts.forEach(p=>p.t.split(/(\s+)/).filter(s=>s!=="").forEach(s=>words.push({s,b:!!p.b})));
  let cx0=x;
  for(const wd of words){
    ctx.font=`${wd.b?700:400} ${size}px "TeX Gyre Heros"`;
    const wdw=ctx.measureText(wd.s).width;
    if(/^\s+$/.test(wd.s)){cx0+=wdw;continue}
    if(cx0+wdw>x+maxW&&cx0>x){cx0=x;y+=lh}
    ctx.fillText(wd.s,cx0,y);cx0+=wdw;
  }
  return y+lh;
}
async function documentar(){
  if(!st.valid)return;
  try{await Promise.all([document.fonts.load('700 40px "TeX Gyre Heros"'),document.fonts.load('400 30px "TeX Gyre Heros"')])}catch(e){}
  const W=1080,H=1350,c=document.createElement("canvas");c.width=W;c.height=H;const ctx=c.getContext("2d");
  const color="#0b0b0c", ink="#0b0b0c", grey="#6f6f6f";
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,W,H);ctx.textBaseline="alphabetic";
  const fecha=new Date().toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"});
  const nombre=st.name||"Alguien";
  const x0=84,mw=W-168;
  ctx.fillStyle=ink;ctx.font='700 34px "TeX Gyre Heros"';ctx.fillText("Sans Zulo",x0,100);
  // texto compuesto con la tipografía en el estado de la persona
  const w=weights(st.axes.T,st.axes.P,st.axes.G);
  let txt=(simText.value||"").trim().slice(0,40);if(!txt||txt==="Tu municipio")txt=st.town;
  let lines=[txt],sc=Math.min(0.26,mw/textWidth(txt,w)),L=[];
  if(txt.includes(" ")&&textWidth(txt,w)*0.26>mw){
    // municipio largo: dos líneas centradas, lo más equilibradas posible
    const ws=txt.split(" ");let best=null;
    for(let i=1;i<ws.length;i++){const a=ws.slice(0,i).join(" "),b=ws.slice(i).join(" "),m=Math.max(textWidth(a,w),textWidth(b,w));if(!best||m<best.m)best={a,b,m}}
    lines=[best.a,best.b];sc=Math.min(0.24,mw/best.m);
  }
  const ys=lines.length===1?[520]:[400,400+1000*sc*1.05];
  lines.forEach((l,i)=>{const tw=textWidth(l,w)*sc;textRings(l,x0+(mw-tw)/2,ys[i],sc,w,L)});
  drawRings(ctx,L,{fill:color,bw:0},1);
  // registro
  ctx.fillStyle=ink;
  let y=lines.length>1?750:700;
  y=rich(ctx,[{t:`Así respira ${nombre} a día ${fecha}`,b:true}],x0,y,mw,54,66)+30;
  y=rich(ctx,[{t:`Nivel de asfixia en ${st.town}: `},{t:`${fmt(st.asf)}%`,b:true}],x0,y,mw,36,50)+10;
  const mp=st.mates===1?"compañero":"compañeros";
  y=rich(ctx,[{t:"Sobreviviendo con "},{t:`${fmt(st.sal)}€`,b:true},{t:` y ${st.mates} ${mp} de piso.`}],x0,y,mw,36,50);
  // barra redondeada
  const by=1190;
  ctx.fillStyle="#e6e6e6";rr(ctx,x0,by,mw,16,8);ctx.fill();
  const fw=Math.max(16,mw*st.asf/100);
  if(st.asf>0){ctx.fillStyle="#ff5400";rr(ctx,x0,by,fw,16,8);ctx.fill()}
  const kx=x0+clamp(mw*st.asf/100,8,mw-8);
  ctx.fillStyle="#ff5400";ctx.beginPath();ctx.arc(kx,by+8,15,0,Math.PI*2);ctx.fill();
  ctx.font='700 40px "TeX Gyre Heros"';ctx.textAlign="center";ctx.fillText(`${fmt(st.asf)}%`,clamp(kx,x0+50,x0+mw-50),by-34);
  // bocadillo con el dinero que destinas al alquiler (con pico, como en la web)
  const bt=`${fmt(st.rent)}€`;ctx.font='400 32px "TeX Gyre Heros"';
  const bw=ctx.measureText(bt).width+44,bh=56,bx=clamp(kx+30,x0,x0+mw-bw),byy=by-135;
  ctx.fillStyle="#fff";ctx.strokeStyle="#c9c9c9";ctx.lineWidth=2.5;
  rr(ctx,bx,byy,bw,bh,28);ctx.fill();ctx.stroke();
  const tx=bx+34;
  ctx.beginPath();ctx.moveTo(tx-12,byy+bh-1);ctx.lineTo(tx,byy+bh+16);ctx.lineTo(tx+12,byy+bh-1);ctx.closePath();
  ctx.fillStyle="#fff";ctx.fill();
  ctx.beginPath();ctx.moveTo(tx-12,byy+bh);ctx.lineTo(tx,byy+bh+16);ctx.lineTo(tx+12,byy+bh);ctx.strokeStyle="#c9c9c9";ctx.stroke();
  ctx.fillStyle="#8d8d8d";ctx.fillText(bt,bx+bw/2,byy+39);ctx.textAlign="left";
  c.toBlob(b=>{
    const a=document.createElement("a");a.href=URL.createObjectURL(b);
    const slug=(nombre||"zulo").normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^\w]+/g,"-").toLowerCase();
    a.download=`mi-zulo-${slug}.png`;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  },"image/png");
}
$("docBtn").addEventListener("click",documentar);
/* =====================================================================
   API DE PRUEBAS · acceso desde la consola del navegador (window.__SZ)
   ===================================================================== */
window.__SZ={st,go,S,documentar,compute,heroState,drawHero};
})();
