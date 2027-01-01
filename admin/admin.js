import { supabase } from '../supabase-client.js';

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = (value, currency='ARS') => new Intl.NumberFormat('es-AR',{style:'currency',currency,maximumFractionDigits:2}).format(Number(value||0));
const date = value => value ? new Date(value).toLocaleString('es-AR',{dateStyle:'short',timeStyle:'short'}) : '—';
const stateLabel = s => ({pending:'Pendiente',processing:'En proceso',completed:'Completado',rejected:'Rechazado',cancelled:'Cancelado',approved:'Aprobado'}[s] || s || '—');
const pill = s => '<span class="pill '+(['completed','approved'].includes(s)?'green':['pending','processing'].includes(s)?'amber':['rejected','cancelled'].includes(s)?'red':'')+'">'+esc(stateLabel(s))+'</span>';
const table = (headers, rows) => rows.length ? '<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>' : '<div class="empty">No hay registros para mostrar.</div>';
const errText = e => e?.message || String(e || 'Error desconocido');
const ADMIN_GATE='aries-admin-entry';
let adminUser=null, cache={categories:[],games:[],packages:[],orders:[],deposits:[],profiles:[],wallets:[],methods:[],notifications:[],settings:[],audit:[],payments:[]};
let busy=false;
function status(message, error=false){$('global-status').textContent=message||'';$('global-status').style.color=error?'#ff9baa':'#91a2ba';}
function loginStatus(message){$('login-status').textContent=message;}
function showApp(show){$('login-screen').hidden=show;$('admin-app').hidden=!show;}
async function audit(action, tableName, id, details={}){try{await supabase.from('admin_audit_logs').insert({admin_id:adminUser.id,action,target_table:tableName,target_id:id?String(id):null,details});}catch(_){}}
async function guard(){
 try{
  const {data:{user},error}=await supabase.auth.getUser();
  if(error) throw error;
  if(!user){sessionStorage.removeItem(ADMIN_GATE);showApp(false);return;}
  if(sessionStorage.getItem(ADMIN_GATE)!=='yes'){showApp(false);loginStatus('Inicia sesión desde esta página para acceder a la administración.');return;}
  const {data:profile,error:profileError}=await supabase.from('profiles').select('id,email,display_name,role').eq('id',user.id).maybeSingle();
  if(profileError) throw profileError;
  if(profile?.role!=='admin'){sessionStorage.removeItem(ADMIN_GATE);await supabase.auth.signOut();showApp(false);loginStatus('Acceso denegado: esta cuenta no tiene permisos de administrador.');return;}
  adminUser={...user,...profile};showApp(true);
  $('admin-user').textContent='Conectado como '+(profile.display_name||profile.email||user.email||'Administrador');$('security-info').textContent='Administrador: '+(profile.email||user.email||'Cuenta validada')+' · Rol: admin · Autenticación: Supabase';
  await refreshAll();
 }catch(e){showApp(false);loginStatus('No se pudo validar el acceso: '+errText(e));}
}
async function safeQuery(name, query){const {data,error}=await query;if(error){status('No se pudo leer '+name+': '+errText(error),true);return [];}return data||[];}
async function refreshAll(){
 if(!adminUser||busy)return;busy=true;status('Leyendo información de Supabase…');
 try{
  const results=await Promise.all([
   safeQuery('categorías',supabase.from('categories').select('*').order('sort_order').order('created_at',{ascending:false})),
   safeQuery('juegos',supabase.from('games').select('*').order('sort_order').order('created_at',{ascending:false})),
   safeQuery('paquetes',supabase.from('packages').select('*').order('sort_order').order('created_at',{ascending:false})),
   safeQuery('pedidos',supabase.from('orders').select('*').order('created_at',{ascending:false}).limit(150)),
   safeQuery('depósitos',supabase.from('deposit_requests').select('*').order('created_at',{ascending:false}).limit(150)),
   safeQuery('pagos',supabase.from('payments').select('*').order('created_at',{ascending:false}).limit(200)),
   safeQuery('clientes',supabase.from('profiles').select('id,display_name,email,role,created_at').order('created_at',{ascending:false}).limit(500)),
   safeQuery('billeteras',supabase.from('wallet_accounts').select('*').order('updated_at',{ascending:false}).limit(500)),
   safeQuery('métodos de pago',supabase.from('payment_methods').select('*').order('sort_order').order('created_at',{ascending:false})),
   safeQuery('notificaciones',supabase.from('notifications').select('*').order('created_at',{ascending:false}).limit(100)),
   safeQuery('configuración',supabase.from('store_settings').select('key,value,is_public,updated_at').order('key')),
   safeQuery('actividad',supabase.from('admin_audit_logs').select('*').order('created_at',{ascending:false}).limit(100))
  ]);
  [cache.categories,cache.games,cache.packages,cache.orders,cache.deposits,cache.payments,cache.profiles,cache.wallets,cache.methods,cache.notifications,cache.settings,cache.audit]=results;
  renderAll();status('Datos actualizados · '+new Date().toLocaleTimeString('es-AR'));
 }finally{busy=false;}
}
function renderAll(){
 const completed=cache.orders.filter(o=>o.status==='completed');
 const sales=completed.reduce((sum,o)=>sum+Number(o.total||0),0);
 $('m-sales').textContent=money(sales,'ARS');$('m-pending').textContent=cache.orders.filter(o=>['pending','processing'].includes(o.status)).length;
 $('m-deposits').textContent=cache.deposits.filter(d=>d.status==='pending').length;$('m-customers').textContent=cache.profiles.filter(p=>p.role!=='admin').length;
 renderChart(completed);$('stats-sales').textContent=money(sales,'ARS');$('stats-orders').textContent=cache.orders.length;$('stats-customers').textContent=cache.profiles.filter(p=>p.role!=='admin').length;$('stats-deposits').textContent=cache.deposits.filter(d=>d.status==='pending').length;$('stats-chart').innerHTML=$('sales-chart').innerHTML;renderRecent();renderDashboardOrders();renderCatalog();renderOrders();renderDeposits();renderPayments();renderCustomers();renderWallets();renderMethods();renderNotifications();renderSettings();renderAudit();
}
function renderChart(rows){
 const months=[];for(let i=5;i>=0;i--){const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);months.push({key:d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'),label:d.toLocaleDateString('es-AR',{month:'short'}),total:0});}
 rows.forEach(o=>{const d=new Date(o.completed_at||o.updated_at||o.created_at),key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'),m=months.find(x=>x.key===key);if(m)m.total+=Number(o.total||0);});
 const max=Math.max(1,...months.map(m=>m.total));
 $('sales-chart').innerHTML=months.map(m=>'<div class="barcol"><div class="bar" title="'+esc(money(m.total))+'" style="height:'+Math.max(3,Math.round(m.total/max*92))+'px"></div><small>'+esc(m.label)+'</small></div>').join('');
}
function renderRecent(){
 const items=[...cache.orders.slice(0,4).map(x=>({label:'Pedido #'+(x.order_number||String(x.id).slice(0,8)),state:x.status,when:x.created_at})),...cache.deposits.slice(0,4).map(x=>({label:'Depósito '+String(x.id).slice(0,8),state:x.status,when:x.created_at}))].sort((a,b)=>new Date(b.when)-new Date(a.when)).slice(0,6);
 $('recent-activity').innerHTML=items.map(x=>'<div class="admin-row" style="display:flex;justify-content:space-between;gap:8px;padding:9px 0;border-bottom:1px solid #1e3045"><div><b style="font-size:12px">'+esc(x.label)+'</b><div class="muted">'+date(x.when)+'</div></div>'+pill(x.state)+'</div>').join('')||'<div class="empty">Sin actividad reciente.</div>';
}
function renderDashboardOrders(){
 const rows=cache.orders.slice(0,6).map(o=>'<tr><td>#'+esc(o.order_number||String(o.id).slice(0,8))+'</td><td>'+date(o.created_at)+'</td><td>'+money(o.total,o.currency||'ARS')+'</td><td>'+pill(o.status)+'</td></tr>');
 $('dashboard-orders').innerHTML=table(['Pedido','Fecha','Total','Estado'],rows);
}
function renderCatalog(){
 $('game-category').innerHTML='<option value="">Sin categoría</option>'+cache.categories.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+'</option>').join('');
 $('package-game').innerHTML=cache.games.map(g=>'<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>').join('');
 $('categories-table').innerHTML=table(['Categoría','Slug','Estado','Acciones'],cache.categories.map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+esc(c.slug)+'</td><td>'+pill(c.is_active?'completed':'cancelled')+'</td><td><div class="actions"><button class="btn ghost" data-edit-category="'+esc(c.id)+'">Editar</button><button class="btn ghost" data-toggle-category="'+esc(c.id)+'" data-active="'+c.is_active+'">'+(c.is_active?'Ocultar':'Publicar')+'</button></div></td></tr>'));
 const gs=cache.games.filter(g=>(g.name+' '+g.slug).toLowerCase().includes(($('games-search').value||'').toLowerCase()));
 $('games-table').innerHTML=table(['Juego','Slug','Categoría','Estado','Acciones'],gs.map(g=>'<tr><td><b>'+esc(g.name)+'</b></td><td>'+esc(g.slug)+'</td><td>'+esc(cache.categories.find(c=>c.id===g.category_id)?.name||'—')+'</td><td>'+pill(g.is_active?'completed':'cancelled')+'</td><td><div class="actions"><button class="btn ghost" data-edit-game="'+esc(g.id)+'">Editar</button><button class="btn ghost" data-toggle-game="'+esc(g.id)+'" data-active="'+g.is_active+'">'+(g.is_active?'Ocultar':'Publicar')+'</button></div></td></tr>'));
 const ps=cache.packages.filter(p=>(p.name+' '+(cache.games.find(g=>g.id===p.game_id)?.name||'')).toLowerCase().includes(($('packages-search').value||'').toLowerCase()));
 $('packages-table').innerHTML=table(['Paquete','Juego','Precio','Estado','Acciones'],ps.map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+esc(cache.games.find(g=>g.id===p.game_id)?.name||'—')+'</td><td>'+money(p.price,p.currency)+'</td><td>'+pill(p.is_active?'completed':'cancelled')+'</td><td><div class="actions"><button class="btn ghost" data-edit-package="'+esc(p.id)+'">Editar</button><button class="btn ghost" data-toggle-package="'+esc(p.id)+'" data-active="'+p.is_active+'">'+(p.is_active?'Ocultar':'Publicar')+'</button></div></td></tr>'));
}
function profileName(id){const p=cache.profiles.find(x=>x.id===id);return p?.display_name||p?.email||String(id||'').slice(0,8)||'—';}
function renderOrders(){
 const q=($('orders-search').value||'').toLowerCase(),f=$('orders-filter').value;
 const rows=cache.orders.filter(o=>(!f||o.status===f)&&('#'+o.order_number+' '+o.id+' '+profileName(o.user_id)).toLowerCase().includes(q));
 $('orders-table').innerHTML=table(['Pedido','Cliente','Fecha','Total','Pago','Estado','Cambiar estado'],rows.map(o=>'<tr><td>#'+esc(o.order_number||String(o.id).slice(0,8))+'</td><td>'+esc(profileName(o.user_id))+'</td><td>'+date(o.created_at)+'</td><td>'+money(o.total,o.currency)+'</td><td>'+pill(o.payment_status)+'</td><td>'+pill(o.status)+'</td><td><select data-order-status="'+esc(o.id)+'"><option value="pending" '+(o.status==='pending'?'selected':'')+'>Pendiente</option><option value="processing" '+(o.status==='processing'?'selected':'')+'>En proceso</option><option value="completed" '+(o.status==='completed'?'selected':'')+'>Completado</option><option value="rejected" '+(o.status==='rejected'?'selected':'')+'>Rechazado</option><option value="cancelled" '+(o.status==='cancelled'?'selected':'')+'>Cancelado</option></select></td></tr>'));
}
function renderDeposits(){
 const q=($('deposits-search').value||'').toLowerCase(),f=$('deposits-filter').value;
 const rows=cache.deposits.filter(d=>(!f||d.status===f)&&(String(d.id)+' '+profileName(d.user_id)).toLowerCase().includes(q));
 $('deposits-table').innerHTML=table(['Solicitud','Cliente','Fecha','Monto','Método','Comprobante','Estado'],rows.map(d=>'<tr><td>'+esc(String(d.id).slice(0,8))+'</td><td>'+esc(profileName(d.user_id))+'</td><td>'+date(d.created_at)+'</td><td>'+money(d.amount,d.currency)+'</td><td>'+esc(cache.methods.find(m=>m.id===d.payment_method_id)?.name||'—')+'</td><td>'+(d.proof_url?'<a href="'+esc(d.proof_url)+'" target="_blank" rel="noopener">Ver archivo</a>':'—')+'</td><td>'+pill(d.status)+'</td></tr>'));
}
function renderPayments(){
 const q=($('payments-search').value||'').toLowerCase(),f=$('payments-filter').value;
 const rows=cache.payments.filter(p=>(!f||p.status===f)&&(String(p.id)+' '+profileName(p.user_id)+' '+String(p.external_reference||'')).toLowerCase().includes(q));
 $('payments-table').innerHTML=table(['Pago','Cliente','Fecha','Importe','Referencia','Estado'],rows.map(p=>'<tr><td>'+esc(String(p.id).slice(0,8))+'</td><td>'+esc(profileName(p.user_id))+'</td><td>'+date(p.created_at)+'</td><td>'+money(p.amount,p.currency)+'</td><td>'+esc(p.external_reference||'—')+'</td><td>'+pill(p.status)+'</td></tr>'));
}
function renderCustomers(){
 const q=($('customers-search').value||'').toLowerCase();const rows=cache.profiles.filter(p=>p.role!=='admin'&&(p.display_name+' '+p.email+' '+p.id).toLowerCase().includes(q));
 $('customers-table').innerHTML=table(['Cliente','Correo','Registro','Pedidos','Saldo','Rol'],rows.map(p=>'<tr><td>'+esc(p.display_name||'Sin nombre')+'</td><td>'+esc(p.email||'—')+'</td><td>'+date(p.created_at)+'</td><td>'+cache.orders.filter(o=>o.user_id===p.id).length+'</td><td>'+money(cache.wallets.find(w=>w.user_id===p.id)?.balance||0,'ARS')+'</td><td>'+pill(p.role)+'</td></tr>'));
}
function renderWallets(){
 const q=($('wallets-search').value||'').toLowerCase();const rows=cache.wallets.filter(w=>(profileName(w.user_id)+' '+w.user_id).toLowerCase().includes(q));
 $('wallets-table').innerHTML=table(['Cliente','Identificador','Saldo','Moneda','Actualizado'],rows.map(w=>'<tr><td>'+esc(profileName(w.user_id))+'</td><td>'+esc(w.user_id)+'</td><td>'+money(w.balance,w.currency)+'</td><td>'+esc(w.currency)+'</td><td>'+date(w.updated_at)+'</td></tr>'));
}
function renderMethods(){
 $('methods-table').innerHTML=table(['Método','Código','Instrucciones','Estado','Acciones'],cache.methods.map(m=>'<tr><td>'+esc(m.name)+'</td><td>'+esc(m.code)+'</td><td>'+esc(m.instructions||'—')+'</td><td>'+pill(m.is_active?'completed':'cancelled')+'</td><td><div class="actions"><button class="btn ghost" data-edit-method="'+esc(m.id)+'">Editar</button><button class="btn ghost" data-toggle-method="'+esc(m.id)+'" data-active="'+m.is_active+'">'+(m.is_active?'Desactivar':'Activar')+'</button></div></td></tr>'));
}
function renderNotifications(){
 $('notifications-table').innerHTML=table(['Título','Mensaje','Tipo','Fecha'],cache.notifications.slice(0,40).map(n=>'<tr><td>'+esc(n.title)+'</td><td>'+esc(n.message)+'</td><td>'+pill(n.type)+'</td><td>'+date(n.created_at)+'</td></tr>'));
}
function renderSettings(){
 $('settings-table').innerHTML=table(['Clave','Valor','Visibilidad','Actualización'],cache.settings.map(s=>'<tr><td>'+esc(s.key)+'</td><td><code>'+esc(JSON.stringify(s.value))+'</code></td><td>'+pill(s.is_public?'completed':'pending')+'</td><td>'+date(s.updated_at)+'</td></tr>'));
}
function renderAudit(){
 $('audit-table').innerHTML=table(['Acción','Tabla','Registro','Fecha','Detalles'],cache.audit.map(a=>'<tr><td>'+esc(a.action)+'</td><td>'+esc(a.target_table||'—')+'</td><td>'+esc(a.target_id||'—')+'</td><td>'+date(a.created_at)+'</td><td>'+esc(JSON.stringify(a.details||{}))+'</td></tr>'));
}
function navigate(name){
 document.querySelectorAll('.section').forEach(x=>x.classList.toggle('active',x.id==='section-'+name));
 const chosenTitle=window.__ariesNavTitle||labels[name];document.querySelectorAll('#nav button').forEach(x=>x.classList.toggle('active',x.dataset.section===name&&(x.dataset.titleOverride||labels[name])===chosenTitle));
 const labels={dashboard:'Dashboard',catalog:'Juegos y productos',orders:'Pedidos',recharges:'Recargas',deposits:'Depósitos',customers:'Clientes',wallets:'Billeteras',payments:'Pagos',methods:'Métodos de pago',notifications:'Notificaciones',statistics:'Estadísticas',settings:'Configuración',audit:'Actividad',security:'Seguridad'};
 $('page-title').textContent=window.__ariesNavTitle||labels[name]||'Administración';window.__ariesNavTitle=null;closeMenu();
}
async function save(tableName,payload,id,action){
 const q=id?supabase.from(tableName).update(payload).eq('id',id):supabase.from(tableName).insert(payload);
 const {error}=await q;if(error){status('No se pudo guardar: '+errText(error),true);return false;}
 await audit(action,tableName,id||payload.slug||payload.code,payload);await refreshAll();return true;
}
$('login-form').addEventListener('submit',async e=>{
 e.preventDefault();const b=$('login-submit');b.disabled=true;b.textContent='Verificando…';loginStatus('Comprobando credenciales y permisos…');
 try{const {error}=await supabase.auth.signInWithPassword({email:$('login-email').value.trim(),password:$('login-password').value});if(error)throw error;sessionStorage.setItem(ADMIN_GATE,'yes');await guard();}
 catch(e){loginStatus(errText(e));}finally{b.disabled=false;b.textContent='Iniciar sesión';$('login-password').value='';}
});
$('logout').onclick=async()=>{sessionStorage.removeItem(ADMIN_GATE);await supabase.auth.signOut();adminUser=null;showApp(false);loginStatus('Sesión cerrada.');};
$('refresh-all').onclick=refreshAll;
function openMenu(){const side=document.querySelector('.side');side.classList.add('open');$('nav-backdrop').classList.add('show');$('menu-toggle').setAttribute('aria-expanded','true');}
function closeMenu(){const side=document.querySelector('.side');if(!side)return;side.classList.remove('open');$('nav-backdrop').classList.remove('show');$('menu-toggle')?.setAttribute('aria-expanded','false');}
$('menu-toggle').addEventListener('click',()=>document.querySelector('.side').classList.contains('open')?closeMenu():openMenu());
$('nav-backdrop').addEventListener('click',closeMenu);
$('nav').addEventListener('click',e=>{const b=e.target.closest('[data-section]');if(b){window.__ariesNavTitle=b.dataset.titleOverride||null;navigate(b.dataset.section);}});
$('security-logout').addEventListener('click',()=>$('logout').click());
document.addEventListener('click',async e=>{
 const go=e.target.closest('[data-go]');if(go){navigate(go.dataset.go);return;}
 const c=e.target.closest('[data-edit-category]');if(c){const x=cache.categories.find(v=>v.id===c.dataset.editCategory);$('category-id').value=x.id;$('category-name').value=x.name;$('category-slug').value=x.slug;$('category-description').value=x.description||'';$('category-form-title').textContent='Editar categoría';navigate('catalog');return;}
 const g=e.target.closest('[data-edit-game]');if(g){const x=cache.games.find(v=>v.id===g.dataset.editGame);$('game-id').value=x.id;$('game-name').value=x.name;$('game-slug').value=x.slug;$('game-category').value=x.category_id||'';$('game-image').value=x.image_url||'';$('game-description').value=x.description||'';$('game-form-title').textContent='Editar juego';navigate('catalog');return;}
 const p=e.target.closest('[data-edit-package]');if(p){const x=cache.packages.find(v=>v.id===p.dataset.editPackage);$('package-id').value=x.id;$('package-game').value=x.game_id;$('package-name').value=x.name;$('package-price').value=x.price;$('package-currency').value=x.currency;$('package-description').value=x.description||'';$('package-form-title').textContent='Editar paquete';navigate('catalog');return;}
 const m=e.target.closest('[data-edit-method]');if(m){const x=cache.methods.find(v=>v.id===m.dataset.editMethod);$('method-id').value=x.id;$('method-name').value=x.name;$('method-code').value=x.code;$('method-instructions').value=x.instructions||'';navigate('payments');return;}
 const t=e.target.closest('[data-toggle-category],[data-toggle-game],[data-toggle-package],[data-toggle-method]');if(t){
  const mapping=[['data-toggle-category','categories','toggleCategory'],['data-toggle-game','games','toggleGame'],['data-toggle-package','packages','togglePackage'],['data-toggle-method','payment_methods','toggleMethod']];
  const match=mapping.find(([attr])=>t.hasAttribute(attr));const [key,tableName,dataKey]=match;const rowId=t.dataset[dataKey];const wasActive=t.getAttribute(key)==='true';
  const {error}=await supabase.from(tableName).update({is_active:!wasActive}).eq('id',rowId);
  if(error){status('No se pudo cambiar el estado: '+errText(error),true);return;}await audit('toggle_status',tableName,rowId,{is_active:!wasActive});await refreshAll();
 }
});
$('category-form').onsubmit=async e=>{e.preventDefault();await save('categories',{name:$('category-name').value.trim(),slug:$('category-slug').value.trim(),description:$('category-description').value.trim()||null},$('category-id').value||null,'save_category');e.target.reset();$('category-id').value='';$('category-form-title').textContent='Nueva categoría';};
$('game-form').onsubmit=async e=>{e.preventDefault();await save('games',{name:$('game-name').value.trim(),slug:$('game-slug').value.trim(),category_id:$('game-category').value||null,image_url:$('game-image').value.trim()||null,description:$('game-description').value.trim()||null},$('game-id').value||null,'save_game');e.target.reset();$('game-id').value='';$('game-form-title').textContent='Nuevo juego';};
$('package-form').onsubmit=async e=>{e.preventDefault();await save('packages',{game_id:$('package-game').value,name:$('package-name').value.trim(),price:Number($('package-price').value),currency:$('package-currency').value.trim().toUpperCase()||'ARS',description:$('package-description').value.trim()||null},$('package-id').value||null,'save_package');e.target.reset();$('package-id').value='';$('package-currency').value='ARS';$('package-form-title').textContent='Nuevo paquete';};
$('method-form').onsubmit=async e=>{e.preventDefault();await save('payment_methods',{name:$('method-name').value.trim(),code:$('method-code').value.trim().toLowerCase(),instructions:$('method-instructions').value.trim()||null},$('method-id').value||null,'save_payment_method');e.target.reset();$('method-id').value='';};
$('notification-form').onsubmit=async e=>{e.preventDefault();const payload={user_id:null,title:$('notification-title').value.trim(),message:$('notification-message').value.trim(),type:$('notification-type').value};const {error}=await supabase.from('notifications').insert(payload);if(error){status('No se pudo publicar: '+errText(error),true);return;}await audit('publish_global_notification','notifications',null,{title:payload.title,type:payload.type});e.target.reset();await refreshAll();};
$('orders-table').addEventListener('change',async e=>{const s=e.target.closest('[data-order-status]');if(!s)return;const id=s.dataset.orderStatus,statusValue=s.value,patch={status:statusValue,updated_at:new Date().toISOString()};if(statusValue==='completed')patch.completed_at=new Date().toISOString();const {error}=await supabase.from('orders').update(patch).eq('id',id);if(error){status('No se pudo actualizar el pedido: '+errText(error),true);return;}await audit('update_order_status','orders',id,{status:statusValue});await refreshAll();});
$('category-cancel').onclick=()=>{$('category-form').reset();$('category-id').value='';$('category-form-title').textContent='Nueva categoría';};
$('game-cancel').onclick=()=>{$('game-form').reset();$('game-id').value='';$('game-form-title').textContent='Nuevo juego';};
$('package-cancel').onclick=()=>{$('package-form').reset();$('package-id').value='';$('package-currency').value='ARS';$('package-form-title').textContent='Nuevo paquete';};
$('method-cancel').onclick=()=>{$('method-form').reset();$('method-id').value='';};
for(const id of ['orders-search','orders-filter','deposits-search','deposits-filter','payments-search','payments-filter','customers-search','wallets-search','games-search','packages-search'])$(id).addEventListener('input',()=>{if(id.startsWith('orders'))renderOrders();else if(id.startsWith('deposits'))renderDeposits();else if(id.startsWith('payments'))renderPayments();else if(id.startsWith('customers'))renderCustomers();else if(id.startsWith('wallets'))renderWallets();else renderCatalog();});
$('orders-filter').addEventListener('change',renderOrders);$('deposits-filter').addEventListener('change',renderDeposits);$('payments-filter').addEventListener('change',renderPayments);
supabase.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){sessionStorage.removeItem(ADMIN_GATE);adminUser=null;showApp(false);closeMenu();}});
await guard();
