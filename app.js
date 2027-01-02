import { supabase } from './supabase-client.js';

const $ = (id) => document.getElementById(id);
const money = (n, c='ARS') => new Intl.NumberFormat('es-AR',{style:'currency',currency:c}).format(Number(n||0));
const toast = (msg, bad=false) => { const t=$('toast'); if(!t){alert(msg);return;} $('toast-message').textContent=msg; t.className='show '+(bad?'toast-error':'toast-success'); setTimeout(()=>t.className='',3200); };
let games=[], activeGame=null, activePackages=[];

function showView(name){
 document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
 const el=$('view-'+name);if(el)el.classList.add('active');
 const nav=document.querySelector('.bottom-nav');
 const navIndex={inicio:0,ordenes:1,wallet:2,perfil:3}[name];
 if(nav&&navIndex!==undefined){
  nav.querySelectorAll('.nav-item').forEach((item,index)=>item.classList.toggle('active',index===navIndex));
  nav.style.setProperty('--nav-i',String(navIndex));
  nav.classList.add('has-active');
 }
 window.scrollTo({top:0,behavior:'smooth'});
}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function renderGames(){ const q=($('search-input')?.value||'').toLowerCase(); const list=games.filter(g=>g.name.toLowerCase().includes(q)); $('game-count').innerHTML=`<b>${list.length}</b>`; $('game-grid').innerHTML=list.length?list.map(g=>`<button class="game-card" type="button" data-game="${g.id}"><span class="game-card-image">${g.image_url?`<img src="${esc(g.image_url)}" alt="${esc(g.name)}">`:'<span class="game-placeholder">🎮</span>'}</span><span class="game-card-name">${esc(g.name)}</span></button>`).join(''):'<p class="info-note">Todavía no hay juegos publicados.</p>'; }
async function loadGames(){ $('game-grid').innerHTML='<p class="info-note">Cargando juegos…</p>'; const {data,error}=await supabase.from('games').select('id,name,description,image_url,is_featured,sort_order').eq('is_active',true).order('sort_order'); if(error){$('game-grid').innerHTML='<p class="info-note">No se pudo cargar el catálogo. Revisa las políticas RLS y la conexión de Supabase.</p>'; console.error(error);return;} games=data||[]; renderGames(); }

function setAuthMode(mode){
 const signup=mode==='signup';
 $('auth-title').textContent=signup?'Crea tu cuenta':'Bienvenido de nuevo';
 $('auth-subtitle').textContent=signup?'Crea tu cuenta y empieza a recargar tus juegos favoritos.':'Entra y recarga tus juegos favoritos';
 $('auth-name-box').hidden=!signup;
 $('auth-submit').textContent=signup?'Crear cuenta':'Iniciar sesión';
 $('auth-switch-note').textContent=signup?'¿Ya tienes cuenta?':'¿No tienes cuenta?';
 $('auth-switch-action').textContent=signup?'Iniciar sesión':'Crear cuenta';
 $('auth-password').autocomplete=signup?'new-password':'current-password';
 $('auth-message').textContent=signup?'Usa una contraseña de al menos 6 caracteres.':'';
 $('auth-message').className='auth-message';
 $('auth-eye').classList.remove('is-visible');$('auth-password').type='password';
 window.__ariesAuthAnim?.reset();
}
function authDialog(){
 if($('aries-auth-dialog'))return;
 const d=document.createElement('dialog');d.id='aries-auth-dialog';d.className='aries-auth-dialog';
 d.innerHTML=`<section class="aries-auth-card" aria-labelledby="auth-title">
 <button type="button" class="auth-close" id="auth-close" aria-label="Cerrar">×</button>
 <div class="auth-brand"><img src="img/0f5824626e16212cfd4c0585e33bd5992217e85e462ee7ee0578b5945bfca726.png" alt="ARIES SHOP"></div>
 <div class="auth-heading"><h2 id="auth-title">Bienvenido de nuevo</h2><p id="auth-subtitle">Entra y recarga tus juegos favoritos</p></div>
 <form id="auth-form" novalidate>
 <label class="auth-field" id="auth-name-box" hidden><span>Nombre</span><input id="auth-name" type="text" autocomplete="name" placeholder="Tu nombre" maxlength="80"></label>
 <label class="auth-field"><span>Correo</span><input id="auth-email" type="email" placeholder="tucorreo@ejemplo.com" autocomplete="email" required></label>
 <label class="auth-field"><span>Contraseña</span><span class="auth-password-wrap" id="auth-field"><input id="auth-password" type="password" placeholder="Tu contraseña" minlength="6" maxlength="64" autocomplete="current-password" required><button type="button" id="auth-eye" aria-label="Mostrar contraseña" title="Mostrar contraseña"><svg class="eye-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg><svg class="eye-off-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10 10 0 0 0 4-.8"/></svg></button></span></label>
 <p id="auth-message" class="auth-message" role="status" aria-live="polite"></p>
 <button type="submit" class="btn-primary auth-submit" id="auth-submit">Iniciar sesión</button>
 </form>
 <div class="auth-divider"><span>o</span></div>
 <button type="button" class="auth-google" id="auth-google"><svg class="google-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.74 7.18l7.72 5.99c4.5-4.16 7.06-10.29 7.06-17.64Z"/><path fill="#FBBC05" d="M10.54 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.98-6.19Z"/><path fill="#34A853" d="M24 48c6.47 0 11.91-2.13 15.88-5.81l-7.72-5.99c-2.14 1.45-4.88 2.3-8.16 2.3-6.26 0-11.57-4.22-13.46-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/></svg> Continuar con Google</button>
 <p class="auth-switch"><span id="auth-switch-note">¿No tienes cuenta?</span> <button type="button" id="auth-switch-action">Crear cuenta</button></p>
 <p class="auth-legal">Tu cuenta y tus datos están protegidos por ARIES SHOP.</p>
 <svg id="auth-fx" class="auth-fx" aria-hidden="true"></svg>
 <div id="auth-welcome" class="auth-welcome" hidden><img src="img/0f5824626e16212cfd4c0585e33bd5992217e85e462ee7ee0578b5945bfca726.png" alt=""><h2>¡Bienvenido!</h2><p>Tu sesión está lista.</p></div>
 </section>`;
 document.body.append(d);
 $('auth-close').onclick=()=>{if(!window.__ariesRequireLogin)d.close();};
 d.addEventListener('cancel',e=>{if(window.__ariesRequireLogin)e.preventDefault();});

 $('auth-switch-action').onclick=()=>setAuthMode($('auth-name-box').hidden?'signup':'signin');
 $('auth-eye').onclick=()=>{const p=$('auth-password'),show=p.type==='password';p.type=show?'text':'password';$('auth-eye').setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');$('auth-eye').classList.toggle('is-visible',show);};
 $('auth-form').addEventListener('submit',async e=>{e.preventDefault();await auth(!$('auth-name-box').hidden);});
 $('auth-google').onclick=authGoogle;
 $('auth-password').addEventListener('input',()=>window.__ariesAuthAnim?.typing($('auth-password').value));
 window.__ariesAuthAnim=initAuthAnimation(d);setAuthMode('signin');
}
function initAuthAnimation(dialog){
 const svg=$('auth-fx'),field=$('auth-field'),pass=$('auth-password'),card=dialog.querySelector('.aries-auth-card'),NS='http://www.w3.org/2000/svg';
 const line=document.createElementNS(NS,'path');line.setAttribute('fill','none');line.setAttribute('stroke-width','2');line.setAttribute('stroke-linecap','round');svg.append(line);
 const dots=document.createElementNS(NS,'g');svg.append(dots);
 const check=document.createElementNS(NS,'g');check.setAttribute('opacity','0');check.innerHTML='<circle r="12" fill="#00c853"/><path d="M-5 0l3.5 3.5L5-4" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';svg.append(check);
 let sag=0,velocity=0,mode='typing',successAt=0,shake=0;
 function frame(now){
  if(!dialog.isConnected)return;
  const cr=card.getBoundingClientRect(),fr=field.getBoundingClientRect(),x=fr.left-cr.left+8,y=fr.bottom-cr.top-2,w=Math.max(20,fr.width-16),n=pass.value.length;
  svg.setAttribute('viewBox','0 0 '+card.clientWidth+' '+card.clientHeight);
  const strong=n>=8,target=mode==='typing'&&n&&!strong?Math.min(14,2+n*1.3):0;
  velocity+=(target-sag)*.14;velocity*=.78;sag+=velocity;
  const wobble=shake?Math.sin(now/20)*shake:0;shake*=.88;
  if(mode==='typing'||mode==='sending'){
   line.setAttribute('d','M'+x+' '+y+' Q'+(x+w/2+wobble)+' '+(y+sag*1.8)+' '+(x+w)+' '+y);
   line.setAttribute('stroke',mode==='sending'?'#1687ff':!n?'rgba(91,166,255,.38)':strong?'#00c853':'#ff7043');
   /* Los puntos de la contraseña los dibuja el propio input type=password.
      No duplicarlos en el SVG: la animación conserva únicamente la cuerda. */
   while(dots.firstChild)dots.removeChild(dots.firstChild);
   check.setAttribute('opacity','0');
  }else if(mode==='success'){
   const k=Math.min(1,(now-successAt)/650),ease=k*k*(3-2*k),cx=x+w/2,cy=y-8;
   line.setAttribute('d','M'+x+' '+y+' Q'+(x+w/2)+' '+(y+sag*1.8)+' '+(x+w)+' '+y);line.setAttribute('stroke','#00c853');
   while(dots.firstChild)dots.removeChild(dots.firstChild);
   const pop=Math.min(1,Math.max(0,(now-successAt-400)/260));check.setAttribute('opacity',pop);check.setAttribute('transform','translate('+cx+' '+cy+') scale('+(0.5+pop*.5)+')');
  }else if(mode==='error'){
   line.setAttribute('d','M'+x+' '+y+' Q'+(x+w/2+wobble*1.6)+' '+(y+Math.max(8,sag*2+8))+' '+(x+w)+' '+y);line.setAttribute('stroke','#ff3d00');check.setAttribute('opacity','0');
  }
  requestAnimationFrame(frame);
 }
 requestAnimationFrame(frame);
 return {typing(){mode='typing';check.setAttribute('opacity','0')},sending(){mode='sending'},success(){mode='success';successAt=performance.now()},error(){mode='error';shake=12;setTimeout(()=>mode='typing',950)},reset(){mode='typing';sag=0;velocity=0;shake=0;check.setAttribute('opacity','0')}};
}
async function auth(signup){
 const email=$('auth-email').value.trim(),password=$('auth-password').value,m=$('auth-message'),submit=$('auth-submit'),name=$('auth-name')?.value.trim()||'';
 if(!/^\S+@\S+\.\S+$/.test(email)){m.textContent='Escribe un correo válido.';m.className='auth-message error';return}
 if(password.length<6){m.textContent='La contraseña debe tener al menos 6 caracteres.';m.className='auth-message error';return}
 if(signup&&!name){m.textContent='Escribe tu nombre.';m.className='auth-message error';return}
 submit.disabled=true;$('auth-google').disabled=true;submit.innerHTML='<span class="auth-spinner"></span>'+(signup?'Creando cuenta…':'Entrando…');m.textContent='Comprobando tus datos con Supabase…';m.className='auth-message';window.__ariesAuthAnim?.sending();
 try{
  const result=signup?await supabase.auth.signUp({email,password,options:{data:{full_name:name}}}):await supabase.auth.signInWithPassword({email,password});
  if(result.error)throw result.error;
  if(signup&&!result.data.session){m.textContent='Cuenta creada. Revisa tu correo para confirmar la dirección antes de iniciar sesión.';m.className='auth-message';window.__ariesAuthAnim?.error();return}
  m.textContent='';window.__ariesAuthAnim?.success();$('auth-welcome').hidden=false;$('auth-welcome').classList.add('show');await updateSession();
  setTimeout(()=>{$('aries-auth-dialog')?.close();$('auth-welcome').hidden=true;$('auth-welcome').classList.remove('show');toast(signup?'Cuenta creada correctamente.':'Sesión iniciada.')},1500);
 }catch(error){m.textContent=error.message||'No se pudo completar el acceso.';m.className='auth-message error';window.__ariesAuthAnim?.error()}
 finally{submit.disabled=false;$('auth-google').disabled=false;submit.textContent=$('auth-name-box').hidden?'Iniciar sesión':'Crear cuenta'}
}
async function authGoogle(){
 const b=$('auth-google'),m=$('auth-message');b.disabled=true;m.textContent='Abriendo acceso seguro de Google…';m.className='auth-message';
 try{const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+window.location.pathname}});if(error)throw error}
 catch(error){m.textContent=error.message||'No se pudo conectar con Google.';m.className='auth-message error';b.disabled=false}
}
async function updateSession(){
 let user=null;
 try{const result=await supabase.auth.getUser();if(!result.error)user=result.data?.user||null;}
 catch(error){console.error('Error comprobando sesión:',error);}
 const loginButton=$('login-button'),logoutButton=$('logout-button');
 window.__ariesIsAdmin=false;
 if(user){
  try{
   const {data:profile,error:profileError}=await supabase.from('profiles').select('role,email,display_name').eq('id',user.id).maybeSingle();
   if(!profileError&&profile?.role==='admin')window.__ariesIsAdmin=true;
   if(profileError)console.warn('No se pudo consultar el rol del perfil en Supabase:',profileError.message);
  }catch(error){console.warn('No se pudo consultar el perfil:',error);}
  if(loginButton)loginButton.hidden=true;
  if(logoutButton)logoutButton.hidden=false;
  if($('profile-role')){$('profile-role').textContent=window.__ariesIsAdmin?'Administrador':'Cliente';$('profile-role').classList.toggle('ax-tag-admin',window.__ariesIsAdmin);}
  if($('profile-status'))$('profile-status').textContent='Sesión activa';
 }else{
  if(loginButton){loginButton.hidden=false;loginButton.textContent='Iniciar sesión o registrarse';}
  if(logoutButton)logoutButton.hidden=true;
  if($('profile-role')){$('profile-role').textContent='Cliente';$('profile-role').classList.remove('ax-tag-admin');}
  if($('profile-status'))$('profile-status').textContent='Sin sesión';
 }
 if($('profile-username'))$('profile-username').textContent=user?(user.user_metadata?.full_name||user.email||'Mi cuenta'):'Inicia sesión';
 if($('profile-email')){$('profile-email').textContent=user?.email||'';$('profile-email').hidden=!user;}
 return user;
}
async function openGame(id){const g=games.find(x=>x.id===id); if(!g)return; activeGame=g; $('game-title-display').textContent=g.name; const img=$('game-hero-image'); img.hidden=!g.image_url; if(g.image_url)img.src=g.image_url; $('package-grid').innerHTML='<p class="info-note">Cargando paquetes…</p>'; $('package-options').hidden=false; showView('juego-detalle'); const {data,error}=await supabase.from('packages').select('id,name,description,price,currency').eq('game_id',id).eq('is_active',true).order('sort_order'); if(error){$('package-grid').textContent='No se pudieron cargar los paquetes.';return;} activePackages=data||[]; $('package-grid').innerHTML=activePackages.length?activePackages.map(p=>`<article class="card gx-panel"><h3>${esc(p.name)}</h3><p>${esc(p.description||'')}</p><strong>${money(p.price,p.currency)}</strong><p class="info-note">La compra estará disponible cuando terminemos de configurar el pago seguro.</p></article>`).join(''):'<p class="info-note">Este juego todavía no tiene paquetes activos.</p>'; }

document.addEventListener('click',async e=>{
 const game=e.target.closest('[data-game]');if(game){openGame(game.dataset.game);return;}
 const act=e.target.closest('[data-action]')?.dataset.action;if(!act)return;
 if(act==='home')showView('inicio');
 if(act==='profile')showView('perfil');
 if(act==='orders')showView('ordenes');
 if(act==='wallet')showView('wallet');
 if(act==='cart')toast('El carrito y el checkout se habilitarán al implementar las funciones seguras.',true);
 if(act==='login'){authDialog();$('aries-auth-dialog').showModal();}
 if(act==='logout'){
  const button=$('logout-button');if(button)button.disabled=true;
  try{
   const {error}=await supabase.auth.signOut();if(error)throw error;
   await updateSession();
   window.__ariesRequireLogin=true;
   authDialog();$('auth-close').hidden=true;
   const dlg=$('aries-auth-dialog');if(dlg&&!dlg.open)dlg.showModal();
   toast('Sesión cerrada correctamente.');
  }catch(error){toast(error.message||'No se pudo cerrar la sesión.',true);}
  finally{if(button)button.disabled=false;}
 }
});
$('search-input')?.addEventListener('input',renderGames);
$('login-button')?.addEventListener('click',()=>{authDialog();$('aries-auth-dialog').showModal();});

$('game-grid')?.addEventListener('click',()=>{});
supabase.auth.onAuthStateChange((event,session)=>{
 if(event==='SIGNED_OUT'){
  window.__ariesRequireLogin=true;
  setTimeout(()=>{updateSession();authDialog();$('auth-close').hidden=true;const dlg=$('aries-auth-dialog');if(dlg&&!dlg.open)dlg.showModal();},0);
 }else if(session?.user){
  window.__ariesRequireLogin=false;
  setTimeout(()=>{updateSession();const dlg=$('aries-auth-dialog');if(dlg?.open)dlg.close();},0);
 }
});
/* Inicializar la autenticación antes de decidir si se muestra el login.
   Así se evita que el formulario aparezca brevemente cuando ya existe una sesión
   guardada o cuando Google está devolviendo al usuario a la tienda. */
window.__ariesRequireLogin=false;
authDialog();
$('auth-close').hidden=true;
const productsLoading=loadGames().catch(error=>{console.error('Error cargando catálogo:',error);});
let initialUser=null;
try{
 const {data,error}=await supabase.auth.getSession();
 if(error)throw error;
 if(data?.session?.user)initialUser=await updateSession();
}catch(error){
 console.error('Error inicializando autenticación:',error);
}
if(initialUser){
 window.__ariesRequireLogin=false;
 $('aries-auth-dialog')?.close();
}else{
 window.__ariesRequireLogin=true;
 const dlg=$('aries-auth-dialog');
 if(dlg&&!dlg.open)dlg.showModal();
}
await productsLoading;
