import { supabase } from './supabase-client.js';

const $ = (id) => document.getElementById(id);
const money = (n, c='ARS') => new Intl.NumberFormat('es-AR',{style:'currency',currency:c}).format(Number(n||0));
const toast = (msg, bad=false) => { const t=$('toast'); if(!t){alert(msg);return;} $('toast-message').textContent=msg; t.className='show '+(bad?'toast-error':'toast-success'); setTimeout(()=>t.className='',3200); };
let games=[], activeGame=null, activePackages=[], activeFields=[], cartItems=[], cartCheckoutIdempotencyKey=null, cartCheckoutInProgress=false, walletBalance=0, currentUser=null;
let customerOrders=[];
let customerNotifications=[];
let notificationReadIds=new Set();
let expandedNotificationIds=new Set();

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
function renderGames(){ const q=($('search-input')?.value||'').toLowerCase(); const list=games.filter(g=>g.name.toLowerCase().includes(q)); $('game-count').innerHTML=`<svg class="game-count-pad-svg" viewBox="0 0 24 18" aria-hidden="true"><path d="M6.2 2h11.6c2.1 0 3.6 1.4 4.1 3.5l1.1 6.2c.5 2.8-2.7 4.4-4.5 2.2l-2.1-2.5H7.6l-2.1 2.5C3.7 16.1 1 14.5 1.5 11.7l1.1-6.2C3.1 3.4 4.1 2 6.2 2Zm1.1 2.7v2H5.2v1.8h2.1v2h1.8v-2h2.1V6.7H9.1v-2H7.3Zm9.1 1.4a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Zm2.5 2.3a1.1 1.1 0 1 0 0 2.2 1.1 1.1 0 0 0 0-2.2Z"/></svg><b>${list.length}</b>`; $('game-grid').innerHTML=list.length?list.map(g=>`<button class="game-card" type="button" data-game="${g.id}"><span class="game-card-image">${g.image_url?`<img src="${esc(g.image_url)}" alt="${esc(g.name)}">`:'<span class="game-placeholder">🎮</span>'}</span><span class="game-card-name">${esc(g.name)}</span></button>`).join(''):'<p class="info-note">Todavía no hay juegos publicados.</p>'; }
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
 <div class="auth-brand"><img src="/img/0f5824626e16212cfd4c0585e33bd5992217e85e462ee7ee0578b5945bfca726.png" alt="ARIES SHOP"></div>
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
 <div id="auth-welcome" class="auth-welcome" hidden><img src="/img/0f5824626e16212cfd4c0585e33bd5992217e85e462ee7ee0578b5945bfca726.png" alt=""><h2>¡Bienvenido!</h2><p>Tu sesión está lista.</p></div>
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
 currentUser=user;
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
 if(user){await loadWallet();}else{walletBalance=NaN;walletStatus='signed-out';renderWalletBalance();}
 await refreshNotificationBadge();
 return user;
}
async function openGame(id){
 const g=games.find(x=>x.id===id);if(!g)return;activeGame=g;
 $('game-title-display').textContent=g.name;const img=$('game-hero-image');img.hidden=!g.image_url;if(g.image_url)img.src=g.image_url;
 $('package-grid').innerHTML='<p class="info-note">Cargando paquetes…</p>';$('package-options').hidden=false;showView('juego-detalle');
 const [packages,fields]=await Promise.all([
  supabase.from('packages').select('id,name,description,price,currency,package_group').eq('game_id',id).eq('is_active',true).order('sort_order'),
  supabase.from('game_fields').select('id,code,label,field_type,placeholder,is_required,options,sort_order').eq('game_id',id).eq('is_active',true).order('sort_order')
 ]);
 if(packages.error){$('package-grid').textContent='No se pudieron cargar los paquetes.';return;}
 if(fields.error){console.error('Campos del juego:',fields.error);activeFields=[];}else activeFields=fields.data||[];
 $('package-options').innerHTML=activeFields.length?'<h3 class="mb-2">Datos de tu cuenta</h3>'+activeFields.map(field=>{
  const required=field.is_required?'required':'';
  if(field.field_type==='select'){
   const opts=Array.isArray(field.options)?field.options:[];
   const isRegion=/region|regi[oó]n/i.test(String(field.code||'')+' '+String(field.label||''));
   if(isRegion){
    const optionHtml=opts.map(o=>{const value=typeof o==='object'?(o.value??o.label):o;const label=typeof o==='object'?(o.label??o.value):o;return '<option value="'+esc(value)+'">'+esc(label)+'</option>';}).join('');
    return '<div class="input-group aries-dynamic-region" data-region-field-wrap="'+esc(field.code)+'"><span>'+esc(field.label)+'</span><input type="hidden" data-player-field="'+esc(field.code)+'" '+required+'><button type="button" class="region-select-trigger" data-region-open="'+esc(field.code)+'"><span class="aries-region-trigger-flag" aria-hidden="true">🌐</span><span class="aries-region-trigger-label" data-region-label="'+esc(field.code)+'">Selecciona una región</span><span class="aries-region-trigger-chevron" aria-hidden="true">⌄</span></button><select hidden aria-hidden="true" tabindex="-1" data-region-options="'+esc(field.code)+'"><option value="">Selecciona…</option>'+optionHtml+'</select></div>';
   }
   return '<label class="input-group"><span>'+esc(field.label)+'</span><select class="input-field" data-player-field="'+esc(field.code)+'" '+required+'><option value="">Selecciona…</option>'+opts.map(o=>{const value=typeof o==='object'?(o.value??o.label):o;const label=typeof o==='object'?(o.label??o.value):o;return '<option value="'+esc(value)+'">'+esc(label)+'</option>';}).join('')+'</select></label>';
  }
  return '<label class="input-group"><span>'+esc(field.label)+'</span><input class="input-field" data-player-field="'+esc(field.code)+'" type="'+(field.field_type==='email'?'email':field.field_type==='number'?'text':'text')+'" placeholder="'+esc(field.placeholder||'')+'" '+required+' autocomplete="off"></label>';
 }).join(''):'<p class="info-note">Este juego no requiere datos adicionales.</p>';
 $('package-options').hidden=!activeFields.length;
 activePackages=packages.data||[];
 $('package-grid').innerHTML=activePackages.length?activePackages.map(p=>'<button type="button" class="card gx-panel" data-package="'+p.id+'"><h3>'+esc(p.name)+'</h3><p>'+esc(p.description||'')+'</p><strong>'+money(p.price,p.currency)+'</strong><span class="info-note">Añadir al carrito</span></button>').join(''):'<p class="info-note">Este juego todavía no tiene paquetes activos.</p>';
}


let walletStatus='loading';
let ownerWhatsAppNumber='';
async function loadOwnerWhatsAppNumber(){
 const buttons=document.querySelectorAll('[data-aries-credit-topup]');
 buttons.forEach(button=>{button.disabled=false;button.setAttribute('aria-busy','true');});
 try{
  const {data,error}=await supabase.from('store_settings').select('value').eq('key','owner_whatsapp').eq('is_public',true).maybeSingle();
  if(error)throw error;
  const raw=data?.value?.phone||'';
  const digits=String(raw).replace(/\D/g,'');
  ownerWhatsAppNumber=digits.length>=8&&digits.length<=15?digits:'';
 }catch(error){
  console.warn('No se pudo cargar el WhatsApp de ARIES SHOP:',error);
  ownerWhatsAppNumber='';
 }finally{
  buttons.forEach(button=>{button.disabled=false;button.removeAttribute('aria-busy');});
 }
 return Boolean(ownerWhatsAppNumber);
}

function renderWalletBalance(){
 const header=$('header-wallet-balance');
 const amount=Number.isFinite(walletBalance)?new Intl.NumberFormat('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2}).format(walletBalance):'—';
 const available=walletStatus==='ready';
 const label=walletStatus==='signed-out'?'Inicia sesión':walletStatus==='error'?'No disponible':walletStatus==='missing'?'Sin billetera':walletStatus==='loading'?'Cargando…':amount;
 if($('wallet-balance-display'))$('wallet-balance-display').textContent=available?amount:label;
 if($('wallet-currency'))$('wallet-currency').textContent=available?'ARS':'';
 if(header){
  header.classList.toggle('is-loading',walletStatus==='loading');
  header.setAttribute('aria-busy',walletStatus==='loading'?'true':'false');
  const num=header.querySelector('.wb-num');if(num)num.textContent=available?amount:label;
  const cur=header.querySelector('.wb-cur');if(cur)cur.textContent=available?'ARS':'';
  const skel=header.querySelector('.wb-skel');if(skel)skel.hidden=walletStatus!=='loading';
  header.setAttribute('aria-label',available?'Saldo disponible: '+amount+' ARS':'Wallet: '+label);
 }
 if($('cart-wallet-balance'))$('cart-wallet-balance').textContent=available?money(walletBalance,'ARS'):label;
 if($('profile-credits'))$('profile-credits').textContent=available?amount:label;
}
async function loadWallet(){
 if(!currentUser){
  walletBalance=NaN;walletStatus='signed-out';renderWalletBalance();return null;
 }
 walletStatus='loading';renderWalletBalance();
 try{
  const request=supabase.from('wallet_accounts').select('balance,currency').eq('user_id',currentUser.id).maybeSingle();
  const timeout=new Promise((_,reject)=>setTimeout(()=>reject(new Error('La consulta de Wallet tardó demasiado.')),10000));
  const {data,error}=await Promise.race([request,timeout]);
  if(error)throw error;
  if(!data){
   walletBalance=NaN;walletStatus='missing';renderWalletBalance();
   console.warn('El usuario no tiene una billetera registrada.');
   return null;
  }
  walletBalance=Number(data.balance);
  if(!Number.isFinite(walletBalance))throw new Error('El saldo recibido no es válido.');
  walletStatus='ready';renderWalletBalance();
  return data;
 }catch(error){
  walletBalance=NaN;walletStatus='error';renderWalletBalance();
  console.error('No se pudo cargar la billetera:',error);
  return null;
 }
}
async function loadWalletHistory(){
 if(!currentUser){$('wallet-history-list').innerHTML='<p class="info-note">Inicia sesión para ver tus movimientos.</p>';return;}
 const {data,error}=await supabase.from('wallet_transactions').select('id,type,amount,balance_after,description,created_at').eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(50);
 if(error){$('wallet-history-list').innerHTML='<p class="info-note">No se pudo cargar el historial.</p>';console.error(error);return;}
 $('wallet-history-list').innerHTML=data?.length?data.map(x=>'<div class="payment-data-row"><div class="payment-data-text"><b>'+esc(x.description||x.type)+'</b><small>'+new Date(x.created_at).toLocaleString('es-AR')+'</small></div><strong>'+money(x.amount,'ARS')+'</strong></div>').join(''):'<p class="info-note">Todavía no tienes movimientos.</p>';
}
function openCustomerOrderDetail(orderId){
 const order=customerOrders.find(o=>o.id===orderId);if(!order)return;
 const items=Array.isArray(order.order_items)?order.order_items:[];
 const itemHtml=items.map(item=>{
  const data=item.player_data&&typeof item.player_data==='object'?Object.entries(item.player_data).map(([k,v])=>'<div class="payment-data-row"><span>'+esc(k)+'</span><b>'+esc(typeof v==='string'?v:JSON.stringify(v))+'</b></div>').join(''):'';
  return '<section class="card gx-panel"><b>'+esc(item.game_name)+' · '+esc(item.package_name)+'</b><p>Cantidad: '+esc(item.quantity)+' · Total: '+money(item.line_total,order.currency)+'</p>'+data+'</section>';
 }).join('');
 const dialog=$('aries-order-dialog');
 $('aries-order-detail').innerHTML='<p class="info-note">Pedido #'+esc(order.order_number)+'</p><div class="payment-data-row"><span>Fecha</span><b>'+new Date(order.created_at).toLocaleString('es-AR')+'</b></div><div class="payment-data-row"><span>Estado</span><b>'+esc(order.status==='pending'?'Pendiente':order.status==='processing'?'En proceso':order.status==='completed'?'Completado':order.status==='rejected'?'Rechazado':'Cancelado')+'</b></div><div class="payment-data-row"><span>Pago</span><b>'+esc(order.payment_status==='paid'?'Pagado':order.payment_status==='pending'?'Pendiente':order.payment_status)+'</b></div><div class="payment-data-row"><span>Total</span><b>'+money(order.total,order.currency)+'</b></div><h4>Detalle de la compra</h4>'+itemHtml+(order.customer_note?'<p class="info-note">Nota: '+esc(order.customer_note)+'</p>':'')+(order.completed_at?'<p class="info-note">Completado: '+new Date(order.completed_at).toLocaleString('es-AR')+'</p>':'');
 if(dialog&&!dialog.open)dialog.showModal();
}
async function loadOrders(){
 if(!currentUser){$('orders-list').innerHTML='<p class="info-note">Inicia sesión para ver tus pedidos.</p>';return;}
 const {data,error}=await supabase.from('orders').select('id,order_number,status,payment_status,total,currency,player_data,customer_note,completed_at,created_at,order_items(game_name,package_name,quantity,unit_price,line_total,player_data)').eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(50);
 if(error){$('orders-list').innerHTML='<p class="info-note">No se pudieron cargar tus pedidos.</p>';console.error(error);return;}
 const rows=data||[];customerOrders=rows;
 $('orders-done').textContent=rows.filter(x=>x.status==='completed').length;
 $('orders-pending').textContent=rows.filter(x=>['pending','processing'].includes(x.status)).length;
 const now=new Date();$('orders-month').textContent=rows.filter(x=>{const d=new Date(x.created_at);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();}).length;
 $('orders-list').innerHTML=rows.length?rows.map(o=>'<article class="card gx-panel"><b>Pedido #'+o.order_number+'</b><p>'+esc((o.order_items||[]).map(i=>i.game_name+' · '+i.package_name+' × '+i.quantity).join(', '))+'</p><p>'+new Date(o.created_at).toLocaleString('es-AR')+'</p><strong>'+money(o.total,o.currency)+'</strong><span class="info-note">Estado: '+esc(o.status==='pending'?'Pendiente':o.status==='processing'?'En proceso':o.status==='completed'?'Completado':o.status==='rejected'?'Rechazado':'Cancelado')+' · Pago: '+esc(o.payment_status==='paid'?'Pagado':o.payment_status==='pending'?'Pendiente':o.payment_status)+'</span><button type="button" class="secondary-action" data-order-detail="'+esc(o.id)+'">Ver detalle</button></article>').join(''):'<p class="info-note">Todavía no tienes pedidos.</p>';
}
function closeRegionSheet(){const layer=$('aries-dynamic-region-sheet');if(layer)layer.remove();document.body.classList.remove('aries-region-sheet-open');}
function openRegionSheet(code){
 const select=document.querySelector('[data-region-options="'+CSS.escape(code)+'"]');if(!select)return;closeRegionSheet();
 const options=[...select.options].filter(o=>o.value),layer=document.createElement('div');layer.id='aries-dynamic-region-sheet';layer.className='aries-region-sheet-layer';
 layer.innerHTML='<button type="button" class="aries-region-sheet-backdrop" data-region-close aria-label="Cerrar selector"></button><section class="aries-region-sheet" role="dialog" aria-modal="true" aria-label="Seleccionar región"><div class="aries-region-sheet-handle"></div><div class="aries-region-sheet-head"><div class="aries-region-sheet-emblem" aria-hidden="true">🌐</div><div class="aries-region-sheet-heading"><strong>Selecciona tu región</strong><span>Elige la región correspondiente a tu cuenta.</span></div></div><div class="aries-region-sheet-list">'+options.map(o=>'<button type="button" class="aries-region-option'+(o.value===select.value?' selected':'')+'" data-region-choice="'+esc(o.value)+'" data-region-code="'+esc(code)+'"><span class="aries-region-option-flag" aria-hidden="true">🌐</span><span class="aries-region-option-copy"><strong>'+esc(o.textContent)+'</strong></span><span class="aries-region-option-check" aria-hidden="true">'+(o.value===select.value?'✓':'')+'</span></button>').join('')+'</div></section>';
 document.body.appendChild(layer);document.body.classList.add('aries-region-sheet-open');
}
function readPlayerData(){
 const data={};for(const field of activeFields){const input=document.querySelector('[data-player-field="'+CSS.escape(field.code)+'"]');const value=input?.value?.trim()||'';if(field.is_required&&!value){if(/region|regi[oó]n/i.test(String(field.code||'')+' '+String(field.label||'')))document.querySelector('[data-region-open="'+CSS.escape(field.code)+'"]')?.focus();else input?.focus();throw new Error('Completa el campo: '+field.label);}if(value)data[field.code]=value;}
 return data;
}
function addPackage(id){
 const p=activePackages.find(x=>x.id===id);if(!p)return;
 if(cartCheckoutInProgress){toast('Espera a que termine la compra.',true);return;}
 if(!currentUser){authDialog();$('aries-auth-dialog').showModal();toast('Inicia sesión para continuar.',true);return;}
 let playerData;try{playerData=readPlayerData();}catch(err){toast(err.message,true);return;}
 const existing=cartItems.find(item=>item.package.id===p.id&&JSON.stringify(item.playerData)===JSON.stringify(playerData));
 if(existing){
  if(existing.quantity>=10){toast('Puedes añadir hasta 10 unidades de este paquete por cuenta.',true);return;}
  existing.quantity+=1;
 }else{
  if(cartItems.length>=20){toast('El carrito admite hasta 20 productos diferentes.',true);return;}
  cartItems.push({package:p,game:activeGame,playerData,fieldLabels:Object.fromEntries(activeFields.map(field=>[field.code,field.label])),quantity:1});
 }
 cartCheckoutIdempotencyKey=null;
 renderCart();showView('cart');toast('Paquete añadido al carrito.');
}
function renderCart(){
 const el=$('cart-items');
 if(!cartItems.length){
  el.innerHTML='<p class="info-note">Tu carrito está vacío.</p>';
  $('cart-total-display').textContent=money(0,'ARS');
  $('pay-button').disabled=true;
  $('cart-wallet-row').hidden=true;
  return;
 }
 const total=cartItems.reduce((sum,item)=>sum+Number(item.package.price)*item.quantity,0);
 el.innerHTML=cartItems.map((item,index)=>{
  const fields=Object.entries(item.playerData||{}).map(([key,value])=>'<small class="info-note">'+esc(item.fieldLabels?.[key]||key)+': '+esc(value)+'</small>').join('');
  return '<article class="card gx-panel cart-line-item"><h3>'+esc(item.game.name)+'</h3><p>'+esc(item.package.name)+'</p><strong>'+money(item.package.price,'ARS')+' c/u</strong>'+fields+'<div class="cart-quantity-row"><button type="button" class="secondary-action" data-cart-qty="'+index+'" data-delta="-1" '+(cartCheckoutInProgress||item.quantity<=1?'disabled':'')+' aria-label="Disminuir cantidad">−</button><span>Cantidad: '+item.quantity+'</span><button type="button" class="secondary-action" data-cart-qty="'+index+'" data-delta="1" '+(cartCheckoutInProgress||item.quantity>=10?'disabled':'')+' aria-label="Aumentar cantidad">+</button><button type="button" class="secondary-action" data-cart-remove="'+index+'" '+(cartCheckoutInProgress?'disabled':'')+'>Eliminar</button></div><small class="info-note">Subtotal: '+money(Number(item.package.price)*item.quantity,'ARS')+'</small></article>';
 }).join('');
 $('cart-total-display').textContent=money(total,'ARS');
 $('cart-wallet-row').hidden=false;
 $('cart-wallet-balance').textContent=walletStatus==='ready'?money(walletBalance,'ARS'):'Saldo no disponible';
 $('pay-button').disabled=cartCheckoutInProgress;
}
async function payCart(){
 if(!cartItems.length||cartCheckoutInProgress)return;
 if(!currentUser){authDialog();$('aries-auth-dialog').showModal();return;}
 const button=$('pay-button'),msg=$('pay-message');
 cartCheckoutInProgress=true;
 button.disabled=true;button.textContent='Procesando…';msg.hidden=true;
 renderCart();
 cartCheckoutIdempotencyKey=cartCheckoutIdempotencyKey||crypto.randomUUID();
 try{
  const {data,error}=await supabase.rpc('create_wallet_purchase_multi',{
   p_items:cartItems.map(item=>({
    package_id:item.package.id,
    quantity:item.quantity,
    player_data:item.playerData
   })),
   p_idempotency_key:cartCheckoutIdempotencyKey
  });
  if(error)throw error;
  if(!data?.success)throw new Error('No se pudo confirmar el pedido.');
  cartItems=[];cartCheckoutIdempotencyKey=null;
  await loadWallet();await loadOrders();await loadWalletHistory();
  toast('Pedido #'+data.order_number+' creado correctamente con '+(data.items_count||0)+' productos.');
  showView('ordenes');
 }catch(error){
  msg.textContent=error.message||'No se pudo completar la compra.';
  msg.hidden=false;toast(error.message||'No se pudo completar la compra.',true);await loadWallet();
 }finally{
  cartCheckoutInProgress=false;
  renderCart();
  button.disabled=!cartItems.length;
  button.textContent='Pagar con ARS';
 }
}


function updateNotificationBadge(count){
 const dot=$('notif-dot');if(dot)dot.classList.toggle('show',Number(count)>0);
}
async function refreshNotificationBadge(){
 if(!currentUser){updateNotificationBadge(0);return;}
 try{
  const {data:items,error}=await supabase.from('notifications').select('id').is('user_id',null).order('created_at',{ascending:false}).limit(100);
  if(error)throw error;
  const ids=(items||[]).map(x=>x.id);
  if(!ids.length){updateNotificationBadge(0);return;}
  const {data:reads,error:readError}=await supabase.from('notification_reads').select('notification_id').eq('user_id',currentUser.id).in('notification_id',ids);
  if(readError)throw readError;
  const readSet=new Set((reads||[]).map(x=>x.notification_id));
  updateNotificationBadge(ids.filter(id=>!readSet.has(id)).length);
 }catch(error){console.warn('No se pudo actualizar el indicador de notificaciones:',error);updateNotificationBadge(0);}
}
function renderNotifications(){
 const list=$('notif-list');if(!list)return;
 const unread=customerNotifications.filter(n=>!notificationReadIds.has(n.id)).length;
 const count=$('notif-count');
 if(count){count.textContent=unread?unread+' nuevas':(customerNotifications.length?customerNotifications.length+' avisos':'');count.classList.toggle('is-new',unread>0);}
 if(!customerNotifications.length){
  list.innerHTML='<div class="notif-empty"><div class="notif-empty-ico" aria-hidden="true">♧</div><h3>Todo al día</h3><p>Cuando ARIES SHOP publique novedades o avisos, aparecerán aquí.</p></div>';return;
 }
 const typeLabels={info:'Información',success:'Éxito',warning:'Aviso',error:'Importante'};
 const typeClasses={info:'',success:'t-recarga',warning:'t-aviso',error:'t-aviso'};
 list.innerHTML=customerNotifications.map(n=>{
  const isRead=notificationReadIds.has(n.id),isOpen=expandedNotificationIds.has(n.id);
  const kind=typeClasses[n.type]||'',label=typeLabels[n.type]||'Información';
  const when=n.created_at?new Date(n.created_at).toLocaleString('es-AR'):'';
  return '<article class="notif-item notif-accordion '+kind+(isRead?'':' unread')+(isOpen?' expanded':'')+'" data-notification-open="'+esc(n.id)+'" role="button" tabindex="0" aria-expanded="'+(isOpen?'true':'false')+'" aria-label="'+(isOpen?'Ocultar':'Ver')+' notificación: '+esc(n.title)+'"><div class="notif-summary"><span class="notif-summary-title">'+esc(n.title)+'</span><span class="notif-chevron" aria-hidden="true">'+(isOpen?'−':'+')+'</span></div>'+(isOpen?'<div class="notif-details"><div class="notif-meta"><span class="notif-tag">'+esc(label)+'</span><time class="notif-time">'+esc(when)+'</time></div><div class="notif-msg">'+esc(n.message)+'</div>'+(isRead?'<small class="info-note">Leída</small>':'<small class="info-note">Nueva · Se marcará como leída al abrirla</small>')+'</div>':'')+'</article>';
 }).join('');
}
async function loadNotifications(){
 const list=$('notif-list');
 if(!currentUser){if(list)list.innerHTML='<p class="info-note">Inicia sesión para consultar las notificaciones.</p>';updateNotificationBadge(0);return;}
 if(list)list.innerHTML='<p class="info-note">Cargando notificaciones…</p>';
 try{
  const {data,error}=await supabase.from('notifications').select('id,title,message,type,created_at').is('user_id',null).order('created_at',{ascending:false}).limit(100);
  if(error)throw error;
  customerNotifications=data||[];expandedNotificationIds=new Set();
  const ids=customerNotifications.map(n=>n.id);
  if(ids.length){
   const {data:reads,error:readError}=await supabase.from('notification_reads').select('notification_id').eq('user_id',currentUser.id).in('notification_id',ids);
   if(readError)throw readError;
   notificationReadIds=new Set((reads||[]).map(r=>r.notification_id));
  }else notificationReadIds=new Set();
  renderNotifications();updateNotificationBadge(customerNotifications.filter(n=>!notificationReadIds.has(n.id)).length);
 }catch(error){console.error('No se pudieron cargar las notificaciones:',error);if(list)list.innerHTML='<p class="info-note">No se pudieron cargar las notificaciones. Inténtalo de nuevo.</p>';}
}
async function markNotificationRead(id,button){
 if(!currentUser||notificationReadIds.has(id))return;
 if(button){button.disabled=true;button.textContent='Guardando…';}
 try{
  const {error}=await supabase.from('notification_reads').insert({notification_id:id,user_id:currentUser.id});
  if(error&&error.code!=='23505')throw error;
  notificationReadIds.add(id);renderNotifications();
  updateNotificationBadge(customerNotifications.filter(n=>!notificationReadIds.has(n.id)).length);
 }catch(error){console.error('No se pudo marcar la notificación como leída:',error);if(button){button.disabled=false;button.textContent='Marcar como leída';}toast('No se pudo actualizar la notificación. Inténtalo de nuevo.',true);}
}

const orderDialog=$('aries-order-dialog');if(orderDialog){orderDialog.querySelector('.aries-dialog-head button')?.addEventListener('click',()=>orderDialog.close());orderDialog.addEventListener('click',e=>{if(e.target===orderDialog)orderDialog.close();});}
async function toggleNotification(id){
 if(!id)return;
 if(expandedNotificationIds.has(id))expandedNotificationIds.delete(id);else{
  expandedNotificationIds.add(id);
  // Las notificaciones ya leídas también se pueden abrir y consultar normalmente.
  if(!notificationReadIds.has(id))await markNotificationRead(id,null);
 }
 renderNotifications();
}
document.addEventListener('keydown',async e=>{
 if(e.key==='Escape'&&$('aries-dynamic-region-sheet')){closeRegionSheet();return;}
 const notificationCard=e.target.closest('[data-notification-open]');
 if(notificationCard&&(e.key==='Enter'||e.key===' ')){
  e.preventDefault();
  await toggleNotification(notificationCard.dataset.notificationOpen);
 }
});
document.addEventListener('click',async e=>{
 const regionOpen=e.target.closest('[data-region-open]');if(regionOpen){openRegionSheet(regionOpen.dataset.regionOpen);return;}
 if(e.target.closest('[data-region-close]')){closeRegionSheet();return;}
 const regionChoice=e.target.closest('[data-region-choice]');
 if(regionChoice){const code=regionChoice.dataset.regionCode,select=document.querySelector('[data-region-options="'+CSS.escape(code)+'"]'),input=document.querySelector('[data-player-field="'+CSS.escape(code)+'"]');if(select&&input){select.value=regionChoice.dataset.regionChoice;input.value=select.value;const label=document.querySelector('[data-region-label="'+CSS.escape(code)+'"]');if(label)label.textContent=select.options[select.selectedIndex]?.textContent||'Selecciona una región';select.dispatchEvent(new Event('change',{bubbles:true}));}closeRegionSheet();return;}
 const notificationCard=e.target.closest('[data-notification-open]');
 if(notificationCard){
  await toggleNotification(notificationCard.dataset.notificationOpen);
  return;
 }
 const readNotification=e.target.closest('[data-notification-read]');
 if(readNotification){await markNotificationRead(readNotification.dataset.notificationRead,readNotification);return;}
 const bell=e.target.closest('.notification-btn');
 if(bell){
  if(!currentUser){authDialog();$('aries-auth-dialog').showModal();toast('Inicia sesión para consultar las notificaciones.',true);return;}
  showView('notificaciones');await loadNotifications();return;
 }
 const orderDetail=e.target.closest('[data-order-detail]');if(orderDetail){openCustomerOrderDetail(orderDetail.dataset.orderDetail);return;}
 const topup=e.target.closest('[data-aries-credit-topup]');
 if(topup){
  e.preventDefault();
  if(!currentUser){authDialog();$('aries-auth-dialog').showModal();toast('Inicia sesión para solicitar créditos ARS.',true);return;}
  if(!ownerWhatsAppNumber)await loadOwnerWhatsAppNumber();
  if(!ownerWhatsAppNumber){toast('No se pudo leer el WhatsApp del administrador. Comprueba la conexión e inténtalo de nuevo.',true);return;}
  const message='Hola, quiero comprar créditos ARS para mi Wallet de ARIES SHOP. Mi cuenta es: '+(currentUser.email||'');
  const url='https://wa.me/'+ownerWhatsAppNumber+'?text='+encodeURIComponent(message);
  window.location.assign(url);
  return;
 }
 const game=e.target.closest('[data-game]');if(game){openGame(game.dataset.game);return;}
 const pkg=e.target.closest('[data-package]');if(pkg){addPackage(pkg.dataset.package);return;}
 const act=e.target.closest('[data-action]')?.dataset.action;if(!act)return;
 if(act==='home')showView('inicio');
 if(act==='profile')showView('perfil');
 if(act==='orders'){showView('ordenes');await loadOrders();}
 if(act==='wallet'){showView('wallet');await loadWalletHistory();}
 if(act==='cart'){renderCart();showView('cart');}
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
$('pay-button')?.addEventListener('click',payCart);
$('cart-items')?.addEventListener('click',e=>{
 const remove=e.target.closest('[data-cart-remove]');
 if(remove&&!cartCheckoutInProgress){
  cartItems.splice(Number(remove.dataset.cartRemove),1);
  cartCheckoutIdempotencyKey=null;renderCart();return;
 }
 const quantity=e.target.closest('[data-cart-qty]');
 if(quantity&&!cartCheckoutInProgress){
  const item=cartItems[Number(quantity.dataset.cartQty)];
  if(!item)return;
  const next=item.quantity+Number(quantity.dataset.delta);
  if(next<1||next>10)return;
  item.quantity=next;cartCheckoutIdempotencyKey=null;renderCart();
 }
});
$('tab-compras')?.addEventListener('click',()=>loadOrders());
$('tab-depositos')?.addEventListener('click',async()=>{if(!currentUser){$('orders-list').innerHTML='<p class="info-note">Inicia sesión para ver tus depósitos.</p>';return;}const {data,error}=await supabase.from('deposit_requests').select('id,amount,status,created_at').eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(50);$('orders-list').innerHTML=error?'<p class="info-note">No se pudieron cargar los depósitos.</p>':(data?.length?data.map(x=>'<article class="card gx-panel"><b>Depósito</b><strong>'+money(x.amount,'ARS')+'</strong><p>Estado: '+esc(x.status)+'</p><small>'+new Date(x.created_at).toLocaleString('es-AR')+'</small></article>').join(''):'<p class="info-note">Todavía no tienes depósitos.</p>');});
$('login-button')?.addEventListener('click',()=>{authDialog();$('aries-auth-dialog').showModal();});

$('game-grid')?.addEventListener('click',()=>{});
supabase.auth.onAuthStateChange((event,session)=>{
 if(event==='SIGNED_OUT'){
  currentUser=null;walletBalance=NaN;walletStatus='signed-out';renderWalletBalance();customerNotifications=[];notificationReadIds=new Set();updateNotificationBadge(0);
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
const ownerContactLoading=loadOwnerWhatsAppNumber();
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
await Promise.all([productsLoading,ownerContactLoading]);
