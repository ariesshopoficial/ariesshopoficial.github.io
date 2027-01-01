import { supabase } from './supabase-client.js';

const $ = (id) => document.getElementById(id);
const money = (n, c='ARS') => new Intl.NumberFormat('es-AR',{style:'currency',currency:c}).format(Number(n||0));
const toast = (msg, bad=false) => { const t=$('toast'); if(!t){alert(msg);return;} $('toast-message').textContent=msg; t.className='show '+(bad?'toast-error':'toast-success'); setTimeout(()=>t.className='',3200); };
let games=[], activeGame=null, activePackages=[];

function showView(name){ document.querySelectorAll('.view').forEach(v=>v.classList.remove('active')); const el=$('view-'+name); if(el)el.classList.add('active'); window.scrollTo({top:0,behavior:'smooth'}); }
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function renderGames(){ const q=($('search-input')?.value||'').toLowerCase(); const list=games.filter(g=>g.name.toLowerCase().includes(q)); $('game-count').innerHTML=`<b>${list.length}</b>`; $('game-grid').innerHTML=list.length?list.map(g=>`<button class="game-card" type="button" data-game="${g.id}"><span class="game-card-image">${g.image_url?`<img src="${esc(g.image_url)}" alt="${esc(g.name)}">`:'<span class="game-placeholder">🎮</span>'}</span><span class="game-card-name">${esc(g.name)}</span></button>`).join(''):'<p class="info-note">Todavía no hay juegos publicados.</p>'; }
async function loadGames(){ $('game-grid').innerHTML='<p class="info-note">Cargando juegos…</p>'; const {data,error}=await supabase.from('games').select('id,name,description,image_url,is_featured,sort_order').eq('is_active',true).order('sort_order'); if(error){$('game-grid').innerHTML='<p class="info-note">No se pudo cargar el catálogo. Revisa las políticas RLS y la conexión de Supabase.</p>'; console.error(error);return;} games=data||[]; renderGames(); }

function setAuthMode(mode){
 const signup=mode==='signup';
 $('auth-title').textContent=signup?'Crea tu cuenta':'Bienvenido de nuevo';
 $('auth-subtitle').textContent=signup?'Regístrate para empezar a recargar tus juegos.':'Inicia sesión para continuar en ARIES SHOP.';
 $('auth-signin').classList.toggle('active',!signup);
 $('auth-signup').classList.toggle('active',signup);
 $('auth-submit').textContent=signup?'Crear cuenta':'Iniciar sesión';
 $('auth-switch-note').textContent=signup?'¿Ya tienes una cuenta?':'¿Todavía no tienes cuenta?';
 $('auth-switch-action').textContent=signup?'Inicia sesión':'Regístrate';
 $('auth-password').autocomplete=signup?'new-password':'current-password';
 $('auth-message').textContent='';
 $('auth-email').setAttribute('autocomplete','email');
}
function authDialog(){
 if($('aries-auth-dialog'))return;
 const d=document.createElement('dialog');
 d.id='aries-auth-dialog'; d.className='aries-auth-dialog';
 d.innerHTML=`<section class="aries-auth-card" aria-labelledby="auth-title">
 <button type="button" class="auth-close" id="auth-close" aria-label="Cerrar">×</button>
 <div class="auth-brand"><img src="img/0f5824626e16212cfd4c0585e33bd5992217e85e462ee7ee0578b5945bfca726.png" alt=""><span>ARIES <b>SHOP</b></span></div>
 <div class="auth-heading"><h2 id="auth-title">Bienvenido de nuevo</h2><p id="auth-subtitle">Inicia sesión para continuar en ARIES SHOP.</p></div>
 <div class="auth-tabs" role="tablist" aria-label="Tipo de acceso"><button type="button" id="auth-signin" class="active" role="tab">Iniciar sesión</button><button type="button" id="auth-signup" role="tab">Crear cuenta</button></div>
 <form id="auth-form" novalidate>
 <label class="auth-field"><span>Correo electrónico</span><input id="auth-email" type="email" placeholder="tu@correo.com" autocomplete="email" required></label>
 <label class="auth-field"><span>Contraseña</span><span class="auth-password-wrap"><input id="auth-password" type="password" placeholder="Mínimo 6 caracteres" minlength="6" autocomplete="current-password" required><button type="button" id="auth-eye" aria-label="Mostrar contraseña" title="Mostrar contraseña">◉</button></span></label>
 <p id="auth-message" class="auth-message" role="status" aria-live="polite"></p>
 <button type="submit" class="btn-primary auth-submit" id="auth-submit">Iniciar sesión</button>
 </form>
 <div class="auth-divider"><span>o continúa con</span></div>
 <button type="button" class="auth-google" id="auth-google"><span class="google-g">G</span> Continuar con Google</button>
 <p class="auth-switch"><span id="auth-switch-note">¿Todavía no tienes cuenta?</span> <button type="button" id="auth-switch-action">Regístrate</button></p>
 <p class="auth-legal">Tu cuenta y tus datos están protegidos por ARIES SHOP.</p>
 </section>`;
 document.body.append(d);
 $('auth-close').onclick=()=>d.close();
 $('auth-signin').onclick=()=>setAuthMode('signin');
 $('auth-signup').onclick=()=>setAuthMode('signup');
 $('auth-switch-action').onclick=()=>setAuthMode($('auth-signup').classList.contains('active')?'signin':'signup');
 $('auth-eye').onclick=()=>{const p=$('auth-password'),show=p.type==='password';p.type=show?'text':'password';$('auth-eye').setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');$('auth-eye').textContent=show?'◎':'◉';};
 $('auth-form').addEventListener('submit',async e=>{e.preventDefault();await auth($('auth-signup').classList.contains('active'));});
 $('auth-google').onclick=authGoogle;
 setAuthMode('signin');
}
async function auth(signup){
 const email=$('auth-email').value.trim(),password=$('auth-password').value,m=$('auth-message'),submit=$('auth-submit');
 if(!email||!password){m.textContent='Introduce tu correo y contraseña.';m.className='auth-message error';return;}
 if(password.length<6){m.textContent='La contraseña debe tener al menos 6 caracteres.';m.className='auth-message error';return;}
 submit.disabled=true;submit.textContent=signup?'Creando cuenta…':'Entrando…';m.textContent='Conectando con Supabase…';m.className='auth-message';
 try{
  const result=signup?await supabase.auth.signUp({email,password}):await supabase.auth.signInWithPassword({email,password});
  if(result.error)throw result.error;
  if(signup&&!result.data.session){m.textContent='La cuenta se creó, pero Supabase no devolvió una sesión. Revisa que la confirmación de correo siga desactivada.';m.className='auth-message error';return;}
  $('aries-auth-dialog').close();toast(signup?'Cuenta creada correctamente.':'Sesión iniciada.');await updateSession();
 }catch(error){m.textContent=error.message||'No se pudo completar el acceso.';m.className='auth-message error';}
 finally{submit.disabled=false;submit.textContent=$('auth-signup').classList.contains('active')?'Crear cuenta':'Iniciar sesión';}
}
async function authGoogle(){
 const b=$('auth-google'),m=$('auth-message');b.disabled=true;m.textContent='Conectando con Google…';m.className='auth-message';
 const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin+window.location.pathname}});
 if(error){m.textContent=error.message;m.className='auth-message error';b.disabled=false;}
}
async function updateSession(){const {data}=await supabase.auth.getUser(); const user=data.user; const b=$('login-button'),lo=$('logout-button'); if(b){b.textContent=user?'Mi cuenta':'Iniciar sesión o registrarse';} if(lo)lo.hidden=!user; if($('profile-username'))$('profile-username').textContent=user?.user_metadata?.full_name||user?.email||'Invitado'; if($('profile-email')){$('profile-email').textContent=user?.email||'';$('profile-email').hidden=!user;} }
async function openGame(id){const g=games.find(x=>x.id===id); if(!g)return; activeGame=g; $('game-title-display').textContent=g.name; const img=$('game-hero-image'); img.hidden=!g.image_url; if(g.image_url)img.src=g.image_url; $('package-grid').innerHTML='<p class="info-note">Cargando paquetes…</p>'; $('package-options').hidden=false; showView('juego-detalle'); const {data,error}=await supabase.from('packages').select('id,name,description,price,currency').eq('game_id',id).eq('is_active',true).order('sort_order'); if(error){$('package-grid').textContent='No se pudieron cargar los paquetes.';return;} activePackages=data||[]; $('package-grid').innerHTML=activePackages.length?activePackages.map(p=>`<article class="card gx-panel"><h3>${esc(p.name)}</h3><p>${esc(p.description||'')}</p><strong>${money(p.price,p.currency)}</strong><p class="info-note">La compra estará disponible cuando terminemos de configurar el pago seguro.</p></article>`).join(''):'<p class="info-note">Este juego todavía no tiene paquetes activos.</p>'; }

document.addEventListener('click',async e=>{const game=e.target.closest('[data-game]');if(game){openGame(game.dataset.game);return;} const act=e.target.closest('[data-action]')?.dataset.action; if(!act)return; if(act==='home')showView('inicio'); if(act==='profile')showView('perfil'); if(act==='orders')showView('ordenes'); if(act==='wallet')showView('wallet'); if(act==='cart'){toast('El carrito y el checkout se habilitarán al implementar las funciones seguras.',true);} if(act==='login'){authDialog();$('aries-auth-dialog').showModal();} if(act==='logout'){await supabase.auth.signOut();updateSession();toast('Sesión cerrada.');} });
$('search-input')?.addEventListener('input',renderGames);
$('login-button')?.addEventListener('click',()=>{authDialog();$('aries-auth-dialog').showModal();});
$('logout-button')?.addEventListener('click',async()=>{await supabase.auth.signOut();updateSession();});
$('game-grid')?.addEventListener('click',()=>{});
supabase.auth.onAuthStateChange(()=>updateSession());
await Promise.all([loadGames(),updateSession()]);
