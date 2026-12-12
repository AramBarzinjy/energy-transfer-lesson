/* Comparing lattice enthalpies: interactive models.
   .lat3d   3D rock-salt lattice: tap ions, pull it apart (dissociation) and build it (formation)
   .cram    CRAM answer builder: compare two ionic compounds, guess, then build the answer C → R → A → M
   .polar   covalent character model: pick a cation and anion, watch the anion distort */
(function(){
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const calm=()=>document.documentElement.dataset.motion==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ionic radii (pm, 6-coordinate) */
const ION={
  'Li+':{f:'Li⁺',z:1,r:76,c:'#b58ad8'}, 'Na+':{f:'Na⁺',z:1,r:102,c:'#8f7cd6'}, 'K+':{f:'K⁺',z:1,r:138,c:'#6c63c9'},
  'Ag+':{f:'Ag⁺',z:1,r:115,c:'#b9c2cb'}, 'Mg2+':{f:'Mg²⁺',z:2,r:72,c:'#e3a23a'}, 'Ca2+':{f:'Ca²⁺',z:2,r:100,c:'#d48a2c'},
  'Al3+':{f:'Al³⁺',z:3,r:54,c:'#e5704a'},
  'F-':{f:'F⁻',z:1,r:133,c:'#9ad85a'}, 'Cl-':{f:'Cl⁻',z:1,r:181,c:'#2fae4f'}, 'Br-':{f:'Br⁻',z:1,r:196,c:'#b5582e'},
  'I-':{f:'I⁻',z:1,r:220,c:'#7b4aa6'}, 'O2-':{f:'O²⁻',z:2,r:140,c:'#e0473b'}
};
/* Born–Haber lattice enthalpies of dissociation, kJ/mol (notes values where the notes give them) */
const CMP={
  LiF:['Li+','F-','LiF',1037], LiCl:['Li+','Cl-','LiCl',853],
  NaF:['Na+','F-','NaF',923], NaCl:['Na+','Cl-','NaCl',787], NaBr:['Na+','Br-','NaBr',751], NaI:['Na+','I-','NaI',705], Na2O:['Na+','O2-','Na₂O',2478],
  KF:['K+','F-','KF',821], KCl:['K+','Cl-','KCl',701], KBr:['K+','Br-','KBr',689], KI:['K+','I-','KI',649], K2O:['K+','O2-','K₂O',2232],
  AgF:['Ag+','F-','AgF',967], AgCl:['Ag+','Cl-','AgCl',905],
  MgF2:['Mg2+','F-','MgF₂',2957], MgCl2:['Mg2+','Cl-','MgCl₂',2526], MgO:['Mg2+','O2-','MgO',3791],
  CaF2:['Ca2+','F-','CaF₂',2630], CaCl2:['Ca2+','Cl-','CaCl₂',2237], CaO:['Ca2+','O2-','CaO',3401],
  AlCl3:['Al3+','Cl-','AlCl₃',5492], Al2O3:['Al3+','O2-','Al₂O₃',15916]
};
const strength=(a,b)=>ION[a].z*ION[b].z/(ION[a].r+ION[b].r);
const hasGL=()=>{ try{ const c=document.createElement('canvas'); return !!(window.WebGLRenderingContext&&(c.getContext('webgl')||c.getContext('experimental-webgl'))); }catch(e){ return false; } };

/* ================================================================= 1 · 3D lattice */
const LAT={
  NaCl:{cat:'Na+',an:'Cl-',name:'sodium chloride',dh:787,eq:'NaCl(s) → Na⁺(g) + Cl⁻(g)',eqf:'Na⁺(g) + Cl⁻(g) → NaCl(s)'},
  AgF:{cat:'Ag+',an:'F-',name:'silver fluoride',dh:967,eq:'AgF(s) → Ag⁺(g) + F⁻(g)',eqf:'Ag⁺(g) + F⁻(g) → AgF(s)'},
  MgO:{cat:'Mg2+',an:'O2-',name:'magnesium oxide',dh:3791,eq:'MgO(s) → Mg²⁺(g) + O²⁻(g)',eqf:'Mg²⁺(g) + O²⁻(g) → MgO(s)'}
};
function makeLattice(el){
  el.innerHTML=`<div class="chips" role="group" aria-label="Compound">${Object.keys(LAT).map(k=>`<button data-cmp="${k}" aria-pressed="false">${k}</button>`).join('')}</div>
   <div class="mol-stage lat-stage" tabindex="0" role="img" aria-label="3D model of an ionic lattice. Drag to rotate, tap an ion."><div class="mol-hint">Drag to turn it · tap an ion</div></div>
   <div class="mol-legend lat-legend" aria-hidden="true"></div>
   <div class="row"><button class="btn solid" data-apart>Pull it apart (dissociation)</button><button class="btn solid" data-build>Build the lattice (formation)</button></div>
   <div class="row"><button class="btn quiet" data-charges aria-pressed="false">Show charges</button><button class="btn quiet" data-reset>Reset view</button></div>
   <div class="lat-energy" aria-hidden="true"><div class="le-bar"><i></i></div><span class="le-txt"></span></div>
   <div class="fb explain lat-out" aria-live="polite"></div>`;
  const stage=$('.lat-stage',el), out=$('.lat-out',el), leg=$('.lat-legend',el), eBar=$('.le-bar i',el), eTxt=$('.le-txt',el);
  let key=el.dataset.cmp||'NaCl', apart=false, charges=false, sel=null;
  const gl=hasGL()&&window.THREE;
  const defaultTxt=()=>`A <b>giant ionic lattice</b> of ${LAT[key].name}. Each ion is surrounded by ions of the <b>opposite charge</b>, held by <b>strong electrostatic attraction in all directions</b>. Tap any ion, or pull the lattice apart.`;
  function paintLegend(){ const L=LAT[key], a=ION[L.cat], b=ION[L.an];
    leg.innerHTML=`<span><i style="background:${a.c}"></i>${a.f} (radius ${a.r} pm)</span><span><i style="background:${b.c}"></i>${b.f} (radius ${b.r} pm)</span>`;
    $$('[data-cmp]',el).forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.cmp===key))); }
  function energy(){ const L=LAT[key];
    if(apart){ eBar.style.width='100%'; eBar.className='up'; eTxt.innerHTML=`${L.eq} &nbsp; ΔH = <b>+${L.dh}</b> kJ mol⁻¹`; }
    else { eBar.style.width='0%'; eBar.className=''; eTxt.innerHTML=`${L.eqf} &nbsp; ΔH = <b>−${L.dh}</b> kJ mol⁻¹`; } }
  if(!gl){ stage.innerHTML='<p class="small" style="padding:1rem;color:#fff">3D isn’t available in this browser. The buttons below still explain each idea.</p>'; }
  let T,renderer,scene,camera,root,ions=[],lines,raf=0,visible=false,spin=!calm(),anim=null;
  if(gl){
    T=window.THREE;
    renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true}); renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2)); stage.appendChild(renderer.domElement);
    scene=new T.Scene(); camera=new T.PerspectiveCamera(38,1,.1,100); camera.position.set(0,0,13);
    scene.add(new T.HemisphereLight(0xffffff,0x445566,.95)); const dl=new T.DirectionalLight(0xffffff,.75); dl.position.set(4,6,8); scene.add(dl);
    root=new T.Group(); scene.add(root); root.rotation.set(.5,-.6,0);
  }
  function sprite(txt,col){ const c=document.createElement('canvas'); c.width=c.height=128; const g=c.getContext('2d');
    g.fillStyle='rgba(0,0,0,.55)'; g.beginPath(); g.arc(64,64,40,0,7); g.fill(); g.fillStyle=col; g.font='bold 76px Lexend, Arial'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(txt,64,68);
    const s=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),depthTest:false,transparent:true})); s.scale.set(.62,.62,1); s.renderOrder=5; return s; }
  function build(){ if(!gl) return;
    while(root.children.length) root.remove(root.children[0]); ions=[];
    const L=LAT[key], a=ION[L.cat], b=ION[L.an], sp=1.75, k=0.0044;
    for(let x=-1;x<=1;x++) for(let y=-1;y<=1;y++) for(let z=-1;z<=1;z++){
      const cat=((x+y+z)&1)===0, I=cat?a:b;
      const m=new T.Mesh(new T.SphereGeometry(I.r*k,32,24),new T.MeshStandardMaterial({color:I.c,roughness:.4,metalness:.08,transparent:true,opacity:1}));
      const home=new T.Vector3(x*sp,y*sp,z*sp); m.position.copy(home);
      const dir=home.clone().add(new T.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).multiplyScalar(1.4)); if(dir.length()<.5) dir.set(Math.random()-.5,Math.random()-.5,1.2);
      m.userData={cat,grid:[x,y,z],home,away:home.clone().multiplyScalar(1.6).add(dir.normalize().multiplyScalar(1.5))};
      const s=sprite(cat?'+':'−',cat?'#ffe27a':'#bfe6ff'); s.visible=charges; m.add(s); m.userData.lab=s;
      root.add(m); ions.push(m);
    }
    lines=new T.Group(); root.add(lines); place(apart?1:0); render(); }
  function place(t){ ions.forEach(m=>m.position.lerpVectors(m.userData.home,m.userData.away,t)); lines.visible=t<.05; }
  function highlight(m){ sel=m; while(lines&&lines.children.length) lines.remove(lines.children[0]);
    ions.forEach(o=>{ o.material.opacity=m?.35:1; o.material.emissive&&o.material.emissive.setHex(0); });
    if(!m){ render(); return; }
    m.material.opacity=1; m.material.emissive.setHex(0x333300);
    const [x,y,z]=m.userData.grid; let n=0;
    ions.forEach(o=>{ const [a,b,c]=o.userData.grid; if(Math.abs(a-x)+Math.abs(b-y)+Math.abs(c-z)===1){ n++; o.material.opacity=1;
      const g=new T.BufferGeometry().setFromPoints([m.userData.home,o.userData.home]); lines.add(new T.Line(g,new T.LineBasicMaterial({color:0xffcf33}))); } });
    const L=LAT[key], me=ION[m.userData.cat?L.cat:L.an], other=ION[m.userData.cat?L.an:L.cat];
    out.innerHTML=`<b>${me.f} ion.</b> ${m.userData.cat?'A positive ion (cation)':'A negative ion (anion)'} with charge ${m.userData.cat?'+':'−'}${me.z}. ${n===6?'It is surrounded by <b>6</b>':'Inside the crystal each one is surrounded by <b>6</b>'} oppositely charged <b>${other.f}</b> ions (gold lines). The <b>electrostatic attraction</b> acts in every direction, all through the giant lattice: that is why ionic compounds have <b>high melting points</b>.`;
    render(); }
  function go(toApart){ if(apart===toApart&&!anim){ explain(); return; } apart=toApart; highlight(null); explain();
    if(!gl) return; const from=apart?0:1, to=apart?1:0;
    if(calm()){ place(to); render(); return; }
    const t0=performance.now(); anim=true;
    (function stepA(now){ const p=Math.min(1,(now-t0)/1300), e=p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2; place(from+(to-from)*e); render(); if(p<1) requestAnimationFrame(stepA); else anim=null; })(t0); }
  function explain(){ const L=LAT[key]; energy();
    out.innerHTML=apart
      ? `<b>Lattice enthalpy of dissociation</b>: 1 mole of the solid lattice is separated into its <b>gaseous ions</b>. You have to <b>put energy in</b> to overcome the attraction, so it is <b>endothermic: ΔH is positive</b> (+${L.dh} kJ mol⁻¹).`
      : `<b>Lattice enthalpy of formation</b>: 1 mole of solid lattice forms from its <b>gaseous ions</b>. Attraction pulls the ions together and <b>energy is given out</b>, so it is <b>exothermic: ΔH is negative</b> (−${L.dh} kJ mol⁻¹). Same size, opposite sign.`; }
  function render(){ if(gl&&stage.clientWidth) renderer.render(scene,camera); }
  function size(){ if(!gl) return; const w=stage.clientWidth,h=stage.clientHeight; if(!w||!h) return; renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); render(); }
  function loop(){ raf=0; if(!visible||document.hidden) return; if(spin&&!anim){ root.rotation.y+=.004; render(); } raf=requestAnimationFrame(loop); }
  if(gl){
    new IntersectionObserver(es=>{ visible=es[0].isIntersecting; if(visible){ size(); if(!raf) raf=requestAnimationFrame(loop); } }).observe(stage);
    new ResizeObserver(size).observe(stage);
    const cv=renderer.domElement; let down=null,last=null,moved=0;
    cv.addEventListener('pointerdown',e=>{ down={x:e.clientX,y:e.clientY}; last={...down}; moved=0; cv.setPointerCapture(e.pointerId); spin=false; });
    cv.addEventListener('pointermove',e=>{ if(!down) return; const dx=e.clientX-last.x, dy=e.clientY-last.y; last={x:e.clientX,y:e.clientY}; moved+=Math.abs(dx)+Math.abs(dy); root.rotation.y+=dx*.01; root.rotation.x+=dy*.01; render(); });
    cv.addEventListener('pointerup',e=>{ if(down&&moved<8) pick(e); down=null; });
    stage.addEventListener('keydown',e=>{ const k={ArrowLeft:[0,-.15],ArrowRight:[0,.15],ArrowUp:[-.15,0],ArrowDown:[.15,0]}[e.key]; if(!k) return; e.preventDefault(); root.rotation.x+=k[0]; root.rotation.y+=k[1]; render(); });
    const ray=new T.Raycaster();
    function pick(e){ const r=cv.getBoundingClientRect(); ray.setFromCamera({x:((e.clientX-r.left)/r.width)*2-1,y:-((e.clientY-r.top)/r.height)*2+1},camera);
      const hit=ray.intersectObjects(ions)[0]; if(hit&&!apart) highlight(hit.object); else if(!hit){ highlight(null); out.innerHTML=apart?out.innerHTML:defaultTxt(); } }
  }
  el.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.cmp){ key=b.dataset.cmp; paintLegend(); build(); highlight(null); energy(); out.innerHTML=apart?'':defaultTxt(); if(apart) explain(); }
    if(b.hasAttribute('data-apart')) go(true);
    if(b.hasAttribute('data-build')) go(false);
    if(b.hasAttribute('data-charges')){ charges=!charges; b.setAttribute('aria-pressed',String(charges)); b.textContent=charges?'Hide charges':'Show charges'; ions.forEach(m=>m.userData.lab.visible=charges); render();
      if(charges&&!apart) out.innerHTML=`Every <b>+</b> is surrounded by <b>−</b> and every <b>−</b> by <b>+</b>: the charges <b>alternate</b>. Draw it like this in an exam, with a charge on <b>every</b> ion.`; }
    if(b.hasAttribute('data-reset')&&gl){ root.rotation.set(.5,-.6,0); camera.position.z=13; render(); } });
  el._lat={go,get apart(){return apart;}};
  paintLegend(); build(); energy(); out.innerHTML=defaultTxt();
}

/* ================================================================= 2 · CRAM builder */
function ionPairSVG(c,yy,label){ const [ca,an]=[ION[CMP[c][0]],ION[CMP[c][1]]], k=.16, rc=ca.r*k, ra=an.r*k, x0=20+rc;
  const x1=x0+rc+ra;
  return `<g transform="translate(0 ${yy})"><text x="0" y="-${Math.max(rc,ra)+8}" font-size="13" font-weight="700" style="fill:var(--ink)">${label}</text>
   <circle cx="${x0}" cy="0" r="${rc}" fill="${ca.c}" stroke="rgba(0,0,0,.35)"/><text x="${x0}" y="4" font-size="11" text-anchor="middle" font-weight="700" fill="#fff">${ca.f}</text>
   <circle cx="${x1}" cy="0" r="${ra}" fill="${an.c}" stroke="rgba(0,0,0,.35)"/><text x="${x1}" y="4" font-size="11" text-anchor="middle" font-weight="700" fill="#fff">${an.f}</text>
   <line x1="${x0}" x2="${x1}" y1="${Math.max(rc,ra)+9}" y2="${Math.max(rc,ra)+9}" stroke="var(--muted)" marker-start="url(#ah)" marker-end="url(#ah)"/>
   <text x="${x1+ra+12}" y="-3" font-size="12" style="fill:var(--muted)">centres ${ca.r+an.r} pm apart</text><text x="${x1+ra+12}" y="13" font-size="12" style="fill:var(--muted)">charges ${ca.z}+ and ${an.z}−</text></g>`; }
function makeCram(el){
  const opts=Object.keys(CMP).map(k=>`<option value="${k}">${CMP[k][2]}</option>`).join('');
  el.innerHTML=`<div class="cram-pick"><label>Compound 1 <select data-c="1">${opts}</select></label><label>Compound 2 <select data-c="2">${opts}</select></label></div>
   <div class="chips" role="group" aria-label="Which lattice enthalpy"><button data-mode="f" aria-pressed="true">Formation (exo)</button><button data-mode="d" aria-pressed="false">Dissociation (endo)</button></div>
   <div class="fig cram-fig"></div>
   <div class="cram-guess"></div>
   <ol class="cram-steps clean"></ol>
   <div class="row"><button class="btn" data-cnext>Next CRAM step</button><button class="btn quiet" data-call>Show the whole answer</button></div>
   <div class="fb explain cram-out" aria-live="polite"></div>`;
  const s1=$('[data-c="1"]',el), s2=$('[data-c="2"]',el), fig=$('.cram-fig',el), guess=$('.cram-guess',el), steps=$('.cram-steps',el), out=$('.cram-out',el);
  s1.value=el.dataset.a||'NaCl'; s2.value=el.dataset.b||'NaI';
  let mode='f', lines=[], shown=0, guessed=null;
  const word=()=>mode==='f'?'more exothermic lattice enthalpy of formation':'more endothermic lattice enthalpy of dissociation';
  function plan(){
    const A=CMP[s1.value], B=CMP[s2.value];
    if(s1.value===s2.value) return {err:'Pick two <b>different</b> compounds.'};
    let diff, common, X, Y;
    if(A[0]===B[0]){ diff='anion'; common=ION[A[0]]; X=A[1]; Y=B[1]; }
    else if(A[1]===B[1]){ diff='cation'; common=ION[A[1]]; X=A[0]; Y=B[0]; }
    else return {err:'Pick two compounds that <b>share an ion</b> (same cation or same anion). That is how exam questions set it up, so only one ion changes.'};
    const x=ION[X], y=ION[Y], sA=strength(A[0],A[1]), sB=strength(B[0],B[1]);
    const win=sA>sB?A:B, lose=sA>sB?B:A, wIon=ION[sA>sB?X:Y], lIon=ION[sA>sB?Y:X];
    const L=[];
    if(x.z===y.z) L.push(['C',`<b>Charge:</b> ${x.f} and ${y.f} have the <b>same charge</b>.`]);
    else { const hi=x.z>y.z?x:y, lo=x.z>y.z?y:x; L.push(['C',`<b>Charge:</b> ${hi.f} has a <b>higher charge</b> than ${lo.f}.`]); }
    if(x.r!==y.r){ const sm=x.r<y.r?x:y, bg=x.r<y.r?y:x;
      if(x.z!==y.z&&sm!==(x.z>y.z?x:y)) L.push(['R',`<b>Radius:</b> ${sm.f} is smaller than ${bg.f}, but the <b>higher charge</b> of ${(x.z>y.z?x:y).f} has the bigger effect.`]);
      else L.push(['R',`<b>Radius:</b> ${sm.f} ${x.z!==y.z?'is also':'is'} <b>smaller</b> than ${bg.f}, so the ions are <b>closer together</b> in ${(sm===x?A:B)[2]}.`]); }
    const pr=i=>diff==='anion'?`${common.f} and ${i.f}`:`${i.f} and ${common.f}`;
    L.push(['A',`<b>Attraction:</b> so there is a <b>stronger electrostatic attraction</b> between ${pr(wIon)} than between ${pr(lIon)}.`]);
    L.push(['M',`<b>More:</b> so <b>${win[2]}</b> has the ${word()}.`]);
    const real=A[3]>B[3]?A:B, twist=real!==win, sign=mode==='f'?'−':'+';
    return {L,win,lose,real,twist,data:`Data: ${A[2]} ${sign}${A[3]}, ${B[2]} ${sign}${B[3]} kJ mol⁻¹.`};
  }
  function draw(){ const p=plan(); shown=0; guessed=null; steps.innerHTML=''; out.innerHTML='';
    $$('[data-mode]',el).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    if(p.err){ fig.innerHTML=''; guess.innerHTML=''; out.innerHTML=p.err; lines=[]; return; }
    lines=p.L; el._plan=p;
    fig.innerHTML=`<svg viewBox="0 0 330 190" role="img" aria-label="${CMP[s1.value][2]} and ${CMP[s2.value][2]} drawn as ion pairs to scale">${ionPairSVG(s1.value,55,CMP[s1.value][2])}${ionPairSVG(s2.value,145,CMP[s2.value][2])}</svg>`;
    guess.innerHTML=`<p class="small"><b>Guess first:</b> which has the ${word()}?</p><div class="chips"><button data-g="${s1.value}">${CMP[s1.value][2]}</button><button data-g="${s2.value}">${CMP[s2.value][2]}</button></div>`; }
  function next(){ if(!lines.length||shown>=lines.length) return; const [k,t]=lines[shown++];
    steps.insertAdjacentHTML('beforeend',`<li class="cram-li"><span class="cram-k">${k}</span><span>${t}</span></li>`);
    if(shown===lines.length){ const p=el._plan;
      out.innerHTML=p.twist
        ? `${p.data} <b>Twist!</b> The real data say <b>${p.real[2]}</b>. Silver ions polarise anions, so silver compounds have <b>covalent character</b>, which makes their lattice stronger than CRAM predicts. That is Section D.`
        : `${p.data} ✓ The data agree with the CRAM prediction.`; } }
  el.addEventListener('change',e=>{ if(e.target.matches('select')) draw(); });
  el.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return;
    if(b.dataset.mode){ mode=b.dataset.mode; draw(); }
    if(b.dataset.g&&el._plan){ guessed=b.dataset.g; const ok=CMP[guessed]===el._plan.win;
      $$('[data-g]',el).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      out.innerHTML=ok?'Good call. Now build the answer step by step to <b>prove</b> it.':'Not quite. Build the answer step by step to see why.'; }
    if(b.hasAttribute('data-cnext')) next();
    if(b.hasAttribute('data-call')) while(shown<lines.length) next(); });
  draw();
}

/* ================================================================= 3 · polarisation model */
const PC=['K+','Na+','Li+','Mg2+','Al3+'], PA=['F-','Cl-','I-','O2-'];
function makePolar(el){
  const ch=(arr,attr)=>arr.map(k=>`<button data-${attr}="${k}" aria-pressed="false">${ION[k].f}</button>`).join('');
  el.innerHTML=`<div class="stack" style="gap:.4rem"><p class="small muted" style="margin:0">Positive ion (cation)</p><div class="chips" role="group" aria-label="Cation">${ch(PC,'pc')}</div>
   <p class="small muted" style="margin:0">Negative ion (anion)</p><div class="chips" role="group" aria-label="Anion">${ch(PA,'pa')}</div></div>
   <div class="fig polar-fig"></div><p class="small muted" style="margin:0">Dashed circle = the perfect sphere the perfect ionic model assumes.</p>
   <div class="polar-meter" aria-hidden="true"><span>Perfect ionic</span><div class="pm-bar"><i></i></div><span>Lots of covalent character</span></div>
   <div class="fb explain polar-out" aria-live="polite"></div>`;
  const fig=$('.polar-fig',el), out=$('.polar-out',el), bar=$('.pm-bar i',el);
  let c=el.dataset.cat||'Na+', a=el.dataset.an||'Cl-';
  function calc(){ const C=ION[c], A=ION[a], P=C.z/Math.pow(C.r/100,2), Q=A.z*Math.pow(A.r/100,3);
    const t=Math.max(0,Math.min(1,(Math.log(P*Q)-Math.log(4))/(Math.log(120)-Math.log(4)))); return {C,A,P,Q,t}; }
  function draw(){ const {C,A,P,Q,t}=calc();
    $$('[data-pc]',el).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pc===c))); $$('[data-pa]',el).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pa===a)));
    const k=.27, rc=C.r*k, R=A.r*k, cy=95, xc=40+rc, cx=xc+rc+R+6, d=t*R*.75, left=cx-R-d, K=.5523*R, narrow=1-.45*t;
    const egg=`M${left} ${cy} C${left} ${cy-K*narrow} ${cx-K} ${cy-R} ${cx} ${cy-R} C${cx+K} ${cy-R} ${cx+R} ${cy-K} ${cx+R} ${cy} C${cx+R} ${cy+K} ${cx+K} ${cy+R} ${cx} ${cy+R} C${cx-K} ${cy+R} ${left} ${cy+K*narrow} ${left} ${cy} Z`;
    const ring=`M${cx-R} ${cy} a${R} ${R} 0 1 0 ${2*R} 0 a${R} ${R} 0 1 0 ${-2*R} 0`;
    fig.innerHTML=`<svg viewBox="0 0 280 190" role="img" aria-label="${C.f} next to ${A.f}. The anion's electron cloud is ${t<.15?'hardly':'visibly'} pulled towards the cation.">
      <path d="${ring}" fill="none" stroke="var(--muted)" stroke-dasharray="5 4" opacity=".7"/>
      <path d="${egg}" fill="${A.c}" opacity=".9" stroke="rgba(0,0,0,.35)"/>
      ${t>.15?`<ellipse cx="${xc+rc+2}" cy="${cy}" rx="${6+12*t}" ry="${4+10*t}" fill="#ffcf33" opacity="${.25+.6*t}"/>`:''}
      <circle cx="${xc}" cy="${cy}" r="${rc}" fill="${C.c}" stroke="rgba(0,0,0,.4)"/>
      <text x="${xc}" y="${cy+4}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">${C.f}</text>
      <text x="${cx+R*.15}" y="${cy+5}" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">${A.f}</text>
      ${t>.15?`<text x="${xc+rc+2}" y="${cy-R-8}" text-anchor="middle" font-size="11" font-weight="700" style="fill:var(--sun)">shared electron density</text>`:''}
    </svg>`;
    bar.style.width=Math.round(4+96*t)+'%';
    const cat=P<.7?`${C.f} is <b>big with a low charge</b>: weakly polarising.`:P<1.2?`${C.f} is <b>medium-sized with a low charge</b>: only weakly polarising.`:P<2.5?`${C.f} is <b>small</b>: fairly polarising.`:`${C.f} is <b>small with a high charge</b>: strongly polarising.`;
    const an=a==='O2-'?`${A.f} has a <b>high (2−) charge</b>, so its electron cloud is easier to distort.`:Q<3?`${A.f} is <b>small</b>: its electrons are held tightly and are hard to distort.`:Q<7?`${A.f} is <b>medium-sized</b>: fairly easy to distort.`:`${A.f} is <b>large</b>: its outer electrons are far from the nucleus and easily distorted.`;
    const verdict=t<.15?'<b>Almost no covalent character.</b> The perfect ionic model and the Born–Haber cycle give <b>almost the same</b> value.'
      :t<.4?'<b>A little covalent character.</b> The Born–Haber value is a bit bigger than the perfect ionic model.'
      :t<.7?'<b>Some covalent character.</b> The Born–Haber value is noticeably bigger than the perfect ionic model predicts.'
      :'<b>Lots of covalent character.</b> The Born–Haber value is much bigger than the perfect ionic model: the bonding is far from purely ionic.';
    out.innerHTML=`${cat} ${an}<br>${verdict}`; el._t=t; }
  el.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; if(b.dataset.pc){ c=b.dataset.pc; draw(); } if(b.dataset.pa){ a=b.dataset.pa; draw(); } });
  draw();
}

$$('.cram').forEach(makeCram);
$$('.polar').forEach(makePolar);
if(window.THREE) $$('.lat3d').forEach(makeLattice); else $$('.lat3d').forEach(el=>el.innerHTML='<p class="small">The 3D model couldn’t load. Check your connection and refresh.</p>');
})();
