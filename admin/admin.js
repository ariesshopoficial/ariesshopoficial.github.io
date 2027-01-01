import { supabase } from '../supabase-client.js';
const $=id=>document.getElementById(id); const status=(s)=>$('admin-status').textContent=s; const esc=s=>String(s??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]));
let admin=false;
const ADMIN_LOGIN_MARKER='aries-admin-authenticated';
sessionStorage.removeItem(ADMIN_LOGIN_MARKER);
async function guard(){
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError){admin=false;$('admin-panel').hidden=true;$('admin-login-card').hidden=false;status('No se pudo comprobar la sesión. Inténtalo nuevamente.');return;}
 if(!user){admin=false;$('admin-panel').hidden=true;$('admin-login-card').hidden=false;sessionStorage.removeItem(ADMIN_LOGIN_MARKER);return;}
 if(sessionStorage.getItem(ADMIN_LOGIN_MARKER)!=='yes'){
  await supabase.auth.signOut();sessionStorage.removeItem(ADMIN_LOGIN_MARKER);admin=false;$('admin-panel').hidden=true;$('admin-login-card').hidden=false;
  status('Inicia sesión aquí para acceder a la administración.');return;
 }
 const {data,error}=await supabase.from('profiles').select('role,email').eq('id',user.id).maybeSingle();
 if(error||data?.role!=='admin'){
  admin=false;sessionStorage.removeItem(ADMIN_LOGIN_MARKER);$('admin-panel').hidden=true;$('admin-login-card').hidden=false;
  status('Acceso denegado: esta cuenta no tiene permisos de administrador.');
  await supabase.auth.signOut();
  return;
 }
 admin=true;$('admin-login-card').hidden=true;$('admin-panel').hidden=false;
 $('admin-welcome').textContent='Sesión administrativa: '+(data.email||user.email||'Administrador');
 await refresh();
}
async function refresh(){if(!admin)return;const [c,g,p]=await Promise.all([supabase.from('categories').select('id,name').order('sort_order'),supabase.from('games').select('id,name,slug,is_active').order('created_at',{ascending:false}),supabase.from('packages').select('id,name,price,currency,game_id,is_active').order('created_at',{ascending:false})]);if(c.error||g.error||p.error){status('Error cargando datos: '+(c.error||g.error||p.error).message);return;} $('game-category').innerHTML='<option value="">Sin categoría</option>'+(c.data||[]).map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');$('package-game').innerHTML=(g.data||[]).map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');$('games-list').innerHTML=(g.data||[]).map(x=>`<div class="admin-row"><span>${esc(x.name)} <small class="muted">${x.is_active?'Activo':'Oculto'}</small></span><button class="admin-btn" data-toggle-game="${x.id}" data-active="${x.is_active}">${x.is_active?'Ocultar':'Publicar'}</button></div>`).join('')||'<p>No hay juegos.</p>';$('packages-list').innerHTML=(p.data||[]).map(x=>`<div class="admin-row"><span>${esc(x.name)} · ${Number(x.price).toFixed(2)} ${esc(x.currency)}</span><button class="admin-btn" data-toggle-package="${x.id}" data-active="${x.is_active}">${x.is_active?'Ocultar':'Publicar'}</button></div>`).join('')||'<p>No hay paquetes.</p>';}
$('admin-login-form').onsubmit=async e=>{
 e.preventDefault();const button=$('admin-login');button.disabled=true;button.textContent='Verificando…';
 status('Comprobando credenciales y permisos…');
 try{
  const email=$('admin-email').value.trim(),password=$('admin-password').value;
  const {error}=await supabase.auth.signInWithPassword({email,password});
  if(error)throw error;
  sessionStorage.setItem(ADMIN_LOGIN_MARKER,'yes');
  await guard();
 }catch(error){status(error.message||'No se pudo iniciar sesión.');}
 finally{button.disabled=false;button.textContent='Iniciar sesión';$('admin-password').value='';}
};
$('admin-logout').onclick=async()=>{
 await supabase.auth.signOut();admin=false;$('admin-panel').hidden=true;$('admin-login-card').hidden=false;
 status('Sesión cerrada. Inicia sesión para continuar.');
};
$('category-form').onsubmit=async e=>{e.preventDefault();if(!admin)return;const {error}=await supabase.from('categories').insert({name:$('cat-name').value.trim(),slug:$('cat-slug').value.trim()});if(error)status(error.message);else{e.target.reset();status('Categoría guardada.');await refresh();}};
$('game-form').onsubmit=async e=>{e.preventDefault();if(!admin)return;const payload={name:$('game-name').value.trim(),slug:$('game-slug').value.trim(),category_id:$('game-category').value||null,image_url:$('game-image').value.trim()||null,description:$('game-description').value.trim()||null};const {error}=await supabase.from('games').insert(payload);if(error)status(error.message);else{e.target.reset();status('Juego guardado.');await refresh();}};
$('package-form').onsubmit=async e=>{e.preventDefault();if(!admin)return;const payload={game_id:$('package-game').value,name:$('package-name').value.trim(),price:Number($('package-price').value),currency:$('package-currency').value.trim().toUpperCase()||'ARS'};const {error}=await supabase.from('packages').insert(payload);if(error)status(error.message);else{e.target.reset();$('package-currency').value='ARS';status('Paquete guardado.');await refresh();}};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-toggle-game],[data-toggle-package]');if(!b||!admin)return;const table=b.hasAttribute('data-toggle-game')?'games':'packages';const id=b.dataset.toggleGame||b.dataset.togglePackage;const {error}=await supabase.from(table).update({is_active:b.dataset.active!=='true'}).eq('id',id);if(error)status(error.message);else await refresh();});
await guard();
