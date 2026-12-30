{
const $=i=>document.getElementById(i),R=Math.PI/180,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const pts=TOUR.points,by=Object.fromEntries(pts.map(p=>[p.id,p]));
const T={ar:{all:'كل الأماكن',t1:'فيلا الوكرة',t2:'جولة 360 في اللاندسكيب حوالين الفيلا كلها',go:'ابدأ الجولة',lang:'English',of:(a,b)=>`${a} من ${b}`,err:'المتصفح ده مش بيدعم عرض 360. جرّب آخر نسخة من Chrome أو Safari.',load:'الصورة ما اتحملتش. راجع النت وجرّب تاني.'},
en:{all:'All places',t1:'Al Wakra villa',t2:'A 360 tour of the landscape all around the villa',go:'Start the tour',lang:'عربي',of:(a,b)=>`${a} of ${b}`,err:'This browser cannot show 360 views. Try the latest Chrome or Safari.',load:'The view did not load. Check the connection and try again.'}};
let lang='ar',cur=null,yaw=0,pitch=0,fov=80,vy=0,vp=0,spin=true,touring=false,mix=1,busy=false,dirty=true,push=0,token=0,frame=0;
const cv=$('gl'),gl=cv.getContext('webgl2',{antialias:false,alpha:false});
function fail(m){$('err').textContent=m;$('err').hidden=false}
if(!gl)fail(T.ar.err);else start();
function start(){
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);return o},pr=gl.createProgram();
gl.attachShader(pr,sh(gl.VERTEX_SHADER,`#version 300 es
in vec2 p;out vec2 q;void main(){q=p;gl_Position=vec4(p,0,1);}`));
gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D A,B;uniform float mx,yaw,pit,asp,za,zb,ta;
vec3 look(sampler2D s,float t){vec3 d=normalize(vec3(q.x*t*asp,1.,q.y*t));
d=vec3(d.x,d.y*cos(pit)-d.z*sin(pit),d.y*sin(pit)+d.z*cos(pit));
d=vec3(d.x*cos(yaw)+d.y*sin(yaw),d.y*cos(yaw)-d.x*sin(yaw),d.z);
vec2 u=vec2(.5+atan(d.x,d.y)/6.28318531,.5-asin(clamp(d.z,-1.,1.))/3.14159265);
vec2 dx=dFdx(u),dy=dFdy(u);dx.x-=round(dx.x);dy.x-=round(dy.x);return textureGrad(s,u,dx*.7,dy*.7).rgb;}
void main(){vec3 c=look(B,ta*zb);if(mx<1.)c=mix(look(A,ta*za),c,mx);o=vec4(c,1);}`));
gl.linkProgram(pr);gl.useProgram(pr);
gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(pr,0,'p');gl.vertexAttribPointer(gl.getAttribLocation(pr,'p'),2,gl.FLOAT,false,0,0);
const U=n=>gl.getUniformLocation(pr,n),u={};for(const n of['A','B','mx','yaw','pit','asp','za','zb','ta'])u[n]=U(n);
gl.uniform1i(u.A,0);gl.uniform1i(u.B,1);
const max=gl.getParameter(gl.MAX_TEXTURE_SIZE),an=gl.getExtension('EXT_texture_filter_anisotropic');
function tex(im){
  let s=im;if(im.width>max){s=document.createElement('canvas');s.width=max;s.height=max/2;s.getContext('2d').drawImage(im,0,0,s.width,s.height)}
  const t=gl.createTexture();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,gl.RGB,gl.UNSIGNED_BYTE,s);gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);if(an)gl.texParameteri(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,4);
  return t}
let tA=null,tB=null;
const imgs={};
function load(src){return imgs[src]??=new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=()=>{delete imgs[src];no()};i.src=src}).catch(()=>null)}
async function full(p){ // big picture with real download progress
  const bar=$('wait').firstChild;
  try{const r=await fetch(`pano/${p.id}.jpg`);if(!r.ok)throw 0;const rd=r.body.getReader(),ch=[];let n=0;const tot=p.kb*1024;
    for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;if(cur===p)bar.style.width=Math.min(96,n/tot*100)+'%'}
    const url=URL.createObjectURL(new Blob(ch,{type:'image/jpeg'})),i=new Image;i.src=url;await i.decode();URL.revokeObjectURL(url);return i}
  catch{return null}finally{if(cur===p)bar.style.width='0'}}
const wrap=a=>((a+540)%360+360)%360-180,tr=p=>lang==='ar'?p.ar:p.en;
async function go(id,face){
  const p=by[id];if(!p||p===cur||busy)return;busy=true;const from=cur,my=++token;
  const small=await load(`pano/${id}_s.jpg`);if(!small){busy=false;$('err').hidden=false;fail(T[lang].load);setTimeout(()=>$('err').hidden=true,4000);return}
  if(tA)gl.deleteTexture(tA);tA=tB;tB=tex(small);cur=p;vy=vp=0;
  const walk=from&&from.links.includes(id)&&from.z<5&&p.z<5;
  if(!from||!walk||face){yaw=p.yaw;pitch=p.pitch||0}
  label();if(touring)try{history.replaceState(null,'','#'+id)}catch{}
  dirty=true;
  if(tA&&!calm){mix=0;const t0=performance.now(),D=walk?650:450;await new Promise(done=>{const f=t=>{const k=Math.min(1,(t-t0)/D),e=k*k*(3-2*k);mix=e;push=walk?e:0;dirty=true;k<1?requestAnimationFrame(f):done()};requestAnimationFrame(f)})}
  mix=1;push=0;busy=false;dirty=true;
  const big=await full(p);
  if(big&&token===my&&cur===p){const o=tB;tB=tex(big);gl.deleteTexture(o);dirty=true}
  for(const l of p.links)load(`pano/${l}_s.jpg`);
}
// projection of a direction (east,north,up) to the screen
function proj(x,y,z,W,H,t){
  const a=yaw*R,b=pitch*R,X=x*Math.cos(a)-y*Math.sin(a),Y=x*Math.sin(a)+y*Math.cos(a),f=Y*Math.cos(b)+z*Math.sin(b),v=z*Math.cos(b)-Y*Math.sin(b);
  return f<.05?null:[W/2+X/f/t*H/2,H/2-v/f/t*H/2]}
const NS='http://www.w3.org/2000/svg',el=(n,a,p)=>{const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);p?.append(e);return e};
let hs=[];
function hots(){
  $('hot').replaceChildren();$('eL').replaceChildren();$('eR').replaceChildren();hs=cur.links.map(id=>{const q=by[id],dx=q.x-cur.x,dy=q.y-cur.y,D=Math.hypot(dx,dy),flat=Math.abs(q.z-cur.z)<1.5&&cur.z<14;
    const g=el('g',{tabindex:0,role:'button','aria-label':tr(q)},$('hot')),h=el(flat?'polygon':'circle',{class:'h',r:30},g),r=flat?null:el('circle',{class:'r',r:17},g),f=el('polygon',{class:'f'},g),t=el('text',{},g);t.textContent=tr(q);
    g.onclick=()=>go(id);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();go(id)}};
    const b=document.createElement('button'),sp=document.createElement('span');b.className='plate';b.innerHTML='<svg class="i" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';sp.textContent=tr(q);sp.dir='auto';b.append(sp);b.onclick=()=>go(id);
    return{b,q,D,flat,ux:dx/D,uy:dy/D,dz:q.z-cur.z,g,h,r,f,t}})}
const CH=[[0,.8],[.62,0],[.62,-.55],[0,.2],[-.62,-.55],[-.62,0]],HB=[[-.8,-.75],[.8,-.75],[.8,.85],[-.8,.85]];
function drawHots(W,H,t){
  const vis=mix===1&&touring,boxes=[];$('hot').style.opacity=vis?1:0;$('hot').style.visibility=$('eL').style.visibility=$('eR').style.visibility=vis?'visible':'hidden';if(!vis)return;
  const seen=new Set;
  for(const s of hs){let c;
    if(s.flat){const e=cur.eye,d=Math.max(3.1,Math.min(5,s.D*.6)),pp=L=>L.map(([a,b])=>proj(s.ux*(d+b)+s.uy*a,s.uy*(d+b)-s.ux*a,-e+.02,W,H,t));
      const P=pp(CH),Q=pp(HB);if(P.includes(null)||Q.includes(null)){s.g.style.display='none';continue}
      s.f.setAttribute('points',P.map(v=>v.map(n=>n.toFixed(1))).join(' '));s.h.setAttribute('points',Q.map(v=>v.map(n=>n.toFixed(1))).join(' '));
      c=[(Q[2][0]+Q[3][0])/2,Math.min(Q[2][1],Q[3][1])-10]}
    else{const tz=s.dz-(cur.z>14&&s.q.z<14?1.2:0),o=proj(s.ux*s.D,s.uy*s.D,tz,W,H,t)||null;if(!o){s.g.style.display='none';continue}
      s.h.setAttribute('cx',o[0]);s.h.setAttribute('cy',o[1]);s.r.setAttribute('cx',o[0]);s.r.setAttribute('cy',o[1]);const k=s.dz>1?-1:s.dz<-1?1:-1;
      s.f.setAttribute('points',[[-8,-3*k],[0,5*k],[8,-3*k],[8,2*k-3*k+0],[0,9*k],[-8,2*k]].slice(0,3).map(([a,b])=>`${o[0]+a},${o[1]+b}`).join(' '));c=[o[0],o[1]-25]}
    const off=c[0]<30||c[0]>W-30||c[1]<-40||c[1]>H+80;s.g.style.display=off?'none':'';if(off)continue;seen.add(s);
    const w=s.t.textContent.length*4.2+6;let y=c[1];for(let n=0;n<6;n++){const b=boxes.find(b=>Math.abs(b[0]-c[0])<b[2]+w&&Math.abs(b[1]-y)<20);if(!b)break;y=b[1]-21}boxes.push([c[0],y,w]);s.t.setAttribute('x',c[0]);s.t.setAttribute('y',y)}
  // places outside the view wait as buttons on the side to turn to
  for(const s of hs){const a=wrap(Math.atan2(s.ux,s.uy)/R-yaw),to=seen.has(s)?null:$(a<0?'eL':'eR');if(s.b.parentNode!==to){s.b.remove();to?.append(s.b)}}
}
// plan
const MX=p=>p.x-TOUR.map[0],MY=p=>TOUR.map[1]-p.y,cl=(v,a,b)=>Math.min(b,Math.max(a,v));
const cone=el('path',{fill:'rgba(255,196,107,.65)',stroke:'none','pointer-events':'none'},$('ms'));
for(const p of pts){p.c=el('circle',{class:'d',cx:cl(MX(p),1.5,96.7),cy:cl(MY(p),1.5,72),r:1.25},$('ms'));el('title',{},p.c).textContent=p.ar;const t=el('circle',{class:'t',cx:cl(MX(p),1.5,96.7),cy:cl(MY(p),1.5,72),r:2.3},$('ms'));t.onclick=e=>{if(!$('map').classList.contains('big')&&innerWidth<=760)return;e.stopPropagation();big(false);go(p.id,true)}}
const big=b=>$('map').classList.toggle('big',b);
$('grow').onclick=e=>{e.stopPropagation();big()};$('map').onclick=()=>{if(!$('map').classList.contains('big'))big(true)};
function label(){
  $('nm').textContent=tr(cur);$('ct').textContent=T[lang].of(pts.indexOf(cur)+1,pts.length);hots();
  for(const p of pts){p.c.classList.toggle('on',p===cur);p.c.setAttribute('r',p===cur?1.9:1.25);p.c.firstChild.textContent=tr(p)}
  document.querySelectorAll('.cards button').forEach(b=>b.classList.toggle('on',b.dataset.id===cur.id))}
function words(){
  const w=T[lang];document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';$('lt').textContent=w.all;$('t1').textContent=w.t1;$('t2').textContent=w.t2;$('go').textContent=w.go;$('bLang').textContent=w.lang;
  document.title=lang==='ar'?'جولة فيلا الوكرة':'Al Wakra villa tour';
  $('prev').firstChild.style.transform=$('next').firstChild.style.transform=lang==='ar'?'':'scaleX(-1)';
  $('groups').replaceChildren(...TOUR.groups.flatMap(g=>{const h=document.createElement('h3');h.textContent=g[lang];const d=document.createElement('div');d.className='cards';for(const id of g.ids){const p=by[id],b=document.createElement('button'),i=document.createElement('img');i.src=THUMBS[id];i.alt='';i.loading='lazy';b.dataset.id=id;b.append(i,tr(p));b.onclick=()=>{list(false);begin();go(id,true)};d.append(b)}return[h,d]}));
  if(cur)label()}
const list=b=>{$('list').hidden=!b;if(b)$('close').focus()};
$('bList').onclick=$('here').onclick=()=>list(true);$('close').onclick=()=>list(false);
$('bLang').onclick=()=>{lang=lang==='ar'?'en':'ar';words();dirty=true};
const setSpin=b=>{spin=b;$('bSpin').setAttribute('aria-pressed',b)};$('bSpin').onclick=()=>setSpin(!spin);
$('bFull').onclick=()=>{const d=document;(d.fullscreenElement?d.exitFullscreen():d.documentElement.requestFullscreen?.())?.catch?.(()=>{})};
if(!document.documentElement.requestFullscreen)$('bFull').hidden=true;
const step=n=>go(pts[(pts.indexOf(cur)+n+pts.length)%pts.length].id,true);$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
function begin(){if(touring)return;touring=true;$('intro').hidden=true;setSpin(false);dirty=true}
$('go').onclick=()=>{begin();go('st_gate',true);cv.focus()};
// looking around
const P=new Map;let pd=0;
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);P.set(e.pointerId,[e.clientX,e.clientY]);vy=vp=0;if(touring)setSpin(false);big(false)};
cv.onpointermove=e=>{const o=P.get(e.pointerId);if(!o)return;const k=fov/innerHeight;
  if(P.size===1){const dx=(e.clientX-o[0])*k,dy=(e.clientY-o[1])*k;yaw-=dx;pitch+=dy;vy=-dx*.55+vy*.45;vp=dy*.55+vp*.45}
  P.set(e.pointerId,[e.clientX,e.clientY]);if(P.size===2){const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pd)zoom(pd/d);pd=d}dirty=true};
cv.onpointerup=cv.onpointercancel=e=>{P.delete(e.pointerId);pd=0};
const zoom=k=>{fov=cl(fov*k,35,95);dirty=true};cv.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.0009))},{passive:false});
const keys={};
addEventListener('keydown',e=>{if(e.key==='Escape'){list(false);big(false)}if(!touring||!$('list').hidden)return;
  if(/^Arrow(Left|Right)/.test(e.key)){keys[e.key]=1;e.preventDefault()}
  if(e.key==='ArrowUp'){e.preventDefault();const f=hs.map(s=>[Math.abs(wrap(Math.atan2(s.ux,s.uy)/R-yaw)),s]).sort((a,b)=>a[0]-b[0])[0];if(f&&f[0]<60)go(f[1].q.id)}
  if(e.key==='PageDown')step(1);if(e.key==='PageUp')step(-1);if(e.key==='+'||e.key==='=')zoom(.9);if(e.key==='-')zoom(1.1)});
addEventListener('keyup',e=>delete keys[e.key]);
addEventListener('resize',()=>dirty=true);addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(by[h]&&touring)go(h,true)});
let last=0;
function tick(t){
  const dt=Math.min(.05,(t-last)/1000);last=t;
  if(!P.size){if(Math.abs(vy)+Math.abs(vp)>.01){yaw+=vy;pitch+=vp;vy*=.93;vp*=.93;dirty=true}
    if(spin&&!calm){yaw+=dt*(touring?6:3);dirty=true}
    const d=(keys.ArrowRight||0)-(keys.ArrowLeft||0);if(d){yaw+=d*dt*60;dirty=true}}
  if(dirty&&tB){dirty=false;yaw=wrap(yaw);pitch=cl(pitch,-80,80);
    const r=Math.min(devicePixelRatio||1,2),W=innerWidth,H=innerHeight,w=Math.round(W*r),h=Math.round(H*r);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
    const asp=W/H,f=asp<1?Math.min(100,fov*1.08):fov,tn=Math.tan(f*R/2);
    gl.viewport(0,0,w,h);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tA||tB);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tB);
    gl.uniform1f(u.mx,mix);gl.uniform1f(u.yaw,yaw*R);gl.uniform1f(u.pit,pitch*R);gl.uniform1f(u.asp,asp);gl.uniform1f(u.ta,tn);gl.uniform1f(u.za,1-.42*push);gl.uniform1f(u.zb,mix<1&&push?1.22-.22*push:1);gl.drawArrays(gl.TRIANGLES,0,3);
    drawHots(W,H,tn);
    if(cur){const x=cl(MX(cur),1.5,96.7),y=cl(MY(cur),1.5,72),a=(yaw-32)*R,b=(yaw+32)*R,L=9;cone.setAttribute('d',`M${x} ${y}L${x+L*Math.sin(a)} ${y-L*Math.cos(a)}A${L} ${L} 0 0 1 ${x+L*Math.sin(b)} ${y-L*Math.cos(b)}Z`)}}
  requestAnimationFrame(tick)}
window.TOUR_VIEW=(y,p,f)=>{if(y!=null)yaw=y;if(p!=null)pitch=p;if(f)fov=f;dirty=true};
words();const h=location.hash.slice(1);if(by[h]){begin();go(h,true)}else go('aer1',true);
requestAnimationFrame(tick);
}
}
