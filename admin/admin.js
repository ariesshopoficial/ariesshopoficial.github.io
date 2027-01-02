import { supabase } from '../supabase-client.js';

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = (value, currency='ARS') => new Intl.NumberFormat('es-AR',{style:'currency',currency,maximumFractionDigits:2}).format(Number(value||0));
const date = value => value ? new Date(value).toLocaleString('es-AR',{dateStyle:'short',timeStyle:'short'}) : '—';
const stateLabel = s => ({pending:'Pendiente',processing:'En proceso',completed:'Completado',rejected:'Rechazado',cancelled:'Cancelado',approved:'Aprobado'}[s] || s || '—');
const pill = s => '<span class="pill '+(['completed','approved'].includes(s)?'green':['pending','processing'].includes(s)?'amber':['rejected','cancelled'].includes(s)?'red':'')+'">'+esc(stateLabel(s))+'</span>';
const table = (headers, rows) => rows.length ? '<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>' : '<div class="empty">No hay registros para mostrar.</div>';
const errText = e => e?.message || String(e || 'Error desconocido');
const LOCAL_IMAGE_ASSETS=["0409e5c2c2131c94e9571821d831483e62a8d07eed6740800244117834dbf1ec.jpg","062888461403fe56550b10347b56a7bc2607c143035d4001bb0a660fc0902048.jpg","0f5824626e16212cfd4c0585e33bd5992217e85e462ee7ee0578b5945bfca726.png","127833f1b611587272edc311d37371cd4eebb7a252a0bf478d4e3252d997c003.jpg","1746b908a919b3febe597cc273faf884f95dbfe7e186e45ec984934a94f43902.jpg","1c1a0e5a0b83cc9679a7034dd21dc0b636fca25065de33fd98780a0c570f4df2.jpg","1d32c693813743de709c5d86477f64ca347cb33c8ee5b825de9848b1813eec39.jpg","1dd646b0eed2134fc5a6b40a6be6ff568913e018ec0fb2125d84c178ccb741d1.png","227cd60e18e5ffdb735df5c2bf2a593721763bc68f267949ebce6d08222d9413.jpg","2367d8a7b3c93cf3c552e975ec1c26375462c5c726f6346bad8035939325f46f.png","29e6d3d7037da9ef7c1e8253ddc5b31d904c1b91155afc40af92c66d1e51ed35.png","2cb8ab817592f92bed30e74a048e18fb0cf2013f8c5ea22d732c2cec2feefb72.png","45716565adbfb0ffecf4ab44aef853a43b7422090684f539f2b82a0ea2da5a1b.png","57af397b43542bf78093debc7eb8c38384ea85870bbd3418ec3c56285bba7cfc.png","5efdb4629913c194752d660c8107270663300133f5e16bc05655968b1a51c3a9.png","68bb05bb05a1eaf95d8a192a9f664ce55f9e0354c6404c9dd2f8af786ce767fc.jpg","7b23e2f776e44298d6a6ac17da86fcae9f0a338b01c8f8798519b4ff9ca52fec.jpg","85ad72a98a34406f642c1ce3785f1cf45d9281c470e83597630a0fbe2ef04259.jpg","86d65e20cd238887f40419bd793a69c367ecbd7e6ad86ff2e1c2f13cdebbcbf1.jpg","97be7ab48e6da29d73d039c2536f92d497d2df36261916f925be6cbdddd330f0.jpg","9ff6c3f73d90df7ab1ea7be41f68968b527aaeeb42a36f7ae0750bd18884a436.png","b1a51438ebd8ae77b609e0e4eb8cfdd749e9c56c587da6b7ca72b2ecc8d994d0.jpg","b205e991bf336084c579e9bde7442e0894bb4f6b3fb388c03f99f3da14e8f934.jpg","b69605dc75b77a9aee023f10696aa9785739616084c9bea6b66849b51da236f2.png","bb90e01fd6de6c4d9b55ee0eea9492b0012647d35b8a2c7bf01bad9ae3faea92.jpg","ca77a76af1f9bc388b664c48fc8d41e0d9a7e42a3cd46240f564c9d2c999e8eb.jpg","cdebc63ec4e0c3eea4e421f78f23139a8e32b534e75f332779ce4e24f5bb253e.png","cf3d37638aec0719147eca3871506ea2fec7b56d65b2c0f8b5bda6641e363422.jpg","cfca4c74609974842f6bbaa5ced9501aa1eb409478d4baa2d3285f2c6d1aa7bf.jpg","de8b34d841929481623e0e6ff9eb97701cde3fbd84c44a023b7106fbb91356be.png","e2fb4545913dc010616b4c1b488f4f332e34a2b0befb9ea6416840e314e9f610.jpg","e4efcc672c16709b43d4cf447b72aff9630e1843c6d5b25a8808602a99cb9a5b.png","f8ab831c0cdd1608e2aba38eb5b7642eeed649edb85121f1cf292ddc6df5bd6d.png","fc9a5d9c6f1fb8fee213d24ea8cab0304fd68f15bd76dd68612cbc6918af2e9a.png"];
const ADMIN_GATE='aries-admin-entry';
let adminUser=null, cache={categories:[],games:[],packages:[],orders:[],deposits:[],profiles:[],wallets:[],walletTransactions:[],methods:[],notifications:[],settings:[],audit:[],payments:[]};
let busy=false;
function status(message, error=false){$('global-status').textContent=message||'';$('global-status').style.color=error?'#ff9baa':'#91a2ba';}
function loginStatus(message){$('login-status').textContent=message;}
function showApp(show){$('login-screen').hidden=show;$('admin-app').hidden=!show;}
async function audit(action, tableName, id, details={}){try{await supabase.from('admin_audit_logs').insert({admin_id:adminUser.id,action,target_table:tableName,target_id:id?String(id):null,details});}catch(_){}}
async function guard(){
 try{
  const {data:{user},error}=await supabase.auth.getUser();
  if(error) throw error;
  if(!user){showApp(false);return;}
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
   safeQuery('pedidos',supabase.from('orders').select('*,order_items(*)').order('created_at',{ascending:false}).limit(150)),
   safeQuery('depósitos',supabase.from('deposit_requests').select('*').order('created_at',{ascending:false}).limit(150)),
   safeQuery('pagos',supabase.from('payments').select('*').order('created_at',{ascending:false}).limit(200)),
   safeQuery('clientes',supabase.from('profiles').select('id,display_name,email,role,created_at').order('created_at',{ascending:false}).limit(500)),
   safeQuery('billeteras',supabase.from('wallet_accounts').select('*').order('updated_at',{ascending:false}).limit(500)),
   safeQuery('movimientos de wallet',supabase.from('wallet_transactions').select('*').order('created_at',{ascending:false}).limit(200)),
   safeQuery('métodos de pago',supabase.from('payment_methods').select('*').order('sort_order').order('created_at',{ascending:false})),
   safeQuery('notificaciones',supabase.from('notifications').select('*').order('created_at',{ascending:false}).limit(100)),
   safeQuery('configuración',supabase.from('store_settings').select('key,value,is_public,updated_at').order('key')),
   safeQuery('actividad',supabase.from('admin_audit_logs').select('*').order('created_at',{ascending:false}).limit(100))
  ]);
  [cache.categories,cache.games,cache.packages,cache.orders,cache.deposits,cache.payments,cache.profiles,cache.wallets,cache.walletTransactions,cache.methods,cache.notifications,cache.settings,cache.audit]=results;
  renderAll();status('Datos actualizados · '+new Date().toLocaleTimeString('es-AR'));
 }finally{busy=false;}
}
function renderAll(){
 const completed=cache.orders.filter(o=>o.status==='completed');
 const sales=completed.reduce((sum,o)=>sum+Number(o.total||0),0);
 $('m-sales').textContent=money(sales,'ARS');$('m-pending').textContent=cache.orders.filter(o=>['pending','processing'].includes(o.status)).length;
 $('m-deposits').textContent=cache.deposits.filter(d=>d.status==='pending').length;$('m-customers').textContent=cache.profiles.filter(p=>p.role!=='admin').length;
 renderChart(completed);$('stats-sales').textContent=money(sales,'ARS');$('stats-orders').textContent=cache.orders.length;$('stats-customers').textContent=cache.profiles.filter(p=>p.role!=='admin').length;$('stats-deposits').textContent=cache.deposits.filter(d=>d.status==='pending').length;$('stats-chart').innerHTML=$('sales-chart').innerHTML;renderRecent();renderDashboardOrders();renderCatalog();renderOrders();renderDeposits();renderPayments();renderCustomers();renderWallets();renderNotifications();renderSettings();renderAudit();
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
 const q=($('games-search').value||'').trim().toLowerCase();
 const games=cache.games.filter(g=>(String(g.name||'')+' '+String(g.slug||'')+' '+String(g.description||'')).toLowerCase().includes(q));
 $('games-count').textContent=games.length+' de '+cache.games.length+' juegos';
 $('games-grid').innerHTML=games.length?games.map(g=>{
  const cat=cache.categories.find(c=>c.id===g.category_id);
  const image=g.image_url?'<img class="game-card-image" src="'+esc(g.image_url)+'" alt="'+esc(g.name)+'" loading="lazy">':'<div class="game-card-image game-card-placeholder">Sin imagen</div>';
  return '<article class="game-card">'+image+'<div class="game-card-info"><h3>'+esc(g.name)+'</h3><p>'+(esc(g.description||'Sin descripción'))+'</p><div class="game-meta">'+(cat?'<span class="pill">'+esc(cat.name)+'</span>':'<span class="pill">Sin categoría</span>')+'<span class="pill '+(g.is_active?'green':'red')+'">'+(g.is_active?'Publicado':'Oculto')+'</span><span class="pill">'+cache.packages.filter(p=>p.game_id===g.id).length+' paquetes</span></div></div><details class="game-menu"><summary aria-label="Opciones del juego">⋮</summary><div class="game-menu-pop"><button type="button" data-edit-game="'+esc(g.id)+'">Editar juego</button><button type="button" data-toggle-game="'+esc(g.id)+'" data-active="'+String(!!g.is_active)+'">'+(g.is_active?'Ocultar':'Publicar')+'</button></div></details></article>';
 }).join(''):'<div class="games-empty">No se encontraron juegos. Pulsa + para añadir el primero.</div>';
}
function slugify(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,90);}
function renderImageLibrary(selected=''){
 const box=$('game-image-library');if(!box)return;
 box.innerHTML=LOCAL_IMAGE_ASSETS.map(file=>{
  const url='/img/'+file,active=selected===url;
  return '<button type="button" class="library-image-option '+(active?'selected':'')+'" data-library-image="'+esc(file)+'" aria-pressed="'+String(active)+'"><img src="'+url+'" alt="Imagen del catálogo" loading="lazy"><span>'+file.slice(0,8)+'</span></button>';
 }).join('');
}
function openGameModal(gameId){
 const game=gameId?cache.games.find(g=>g.id===gameId):null;
 $('game-form').reset();$('game-id').value=game?.id||'';$('game-current-image').value=game?.image_url||'';$('game-image-file').value='';
 $('game-name').value=game?.name||'';$('game-slug').value=game?.slug||'';$('game-category').value=game?.category_id||'';$('game-description').value=game?.description||'';
 $('game-modal-title').textContent=game?'Editar juego':'Añadir juego';$('game-modal-subtitle').textContent=game?'Actualiza la información y administra sus paquetes.':'Añade el nombre, la imagen y la descripción del juego.';
 $('game-save-status').textContent='';$('save-game-btn').textContent=game?'Guardar cambios':'Guardar juego';
 $('game-image-preview').innerHTML=game?.image_url?'<img src="'+esc(game.image_url)+'" alt="Vista previa">':'<span>Imagen del juego</span>';renderImageLibrary(game?.image_url||'');
 $('game-packages-area').hidden=!game;
 $('modal-package-form').reset();$('modal-package-id').value='';$('modal-package-currency').value='ARS';$('modal-package-title').textContent='Añadir paquete';
 if(game)renderGamePackages(game.id);else $('game-packages-list').innerHTML='';
 $('game-modal').hidden=false;document.body.style.overflow='hidden';
}
function closeGameModal(){$('game-modal').hidden=true;document.body.style.overflow='';}
function renderGamePackages(gameId){
 const rows=cache.packages.filter(p=>p.game_id===gameId);
 $('game-packages-list').innerHTML=rows.length?rows.map(p=>'<div class="game-package-row"><div><b>'+esc(p.name)+'</b><small>'+esc(money(p.price,p.currency))+' · '+(p.is_active?'Activo':'Oculto')+'</small></div><div class="actions"><button type="button" class="btn ghost" data-edit-modal-package="'+esc(p.id)+'">Editar</button><button type="button" class="btn ghost" data-toggle-package="'+esc(p.id)+'" data-active="'+String(!!p.is_active)+'">'+(p.is_active?'Ocultar':'Activar')+'</button></div></div>').join(''):'<div class="empty">Este juego todavía no tiene paquetes.</div>';
}
async function uploadGameImage(file,gameId){
 if(!file)return $('game-current-image').value||null;
 if(!['image/png','image/jpeg','image/webp','image/avif'].includes(file.type))throw new Error('Selecciona una imagen PNG, JPG, WEBP o AVIF.');
 if(file.size>5*1024*1024)throw new Error('La imagen no puede superar los 5 MB.');
 const ext=({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif'})[file.type];
 const path=(gameId||crypto.randomUUID())+'/'+Date.now()+'.'+ext;
 const {error}=await supabase.storage.from('game-images').upload(path,file,{upsert:true,contentType:file.type});
 if(error)throw new Error('No se pudo subir la imagen a Supabase Storage: '+errText(error));
 const {data}=supabase.storage.from('game-images').getPublicUrl(path);
 return data.publicUrl;
}
function profileName(id){const p=cache.profiles.find(x=>x.id===id);return p?.display_name||p?.email||String(id||'').slice(0,8)||'—';}
function renderOrders(){
 const q=($('orders-search').value||'').toLowerCase(),f=$('orders-filter').value;
 const rows=cache.orders.filter(o=>(!f||o.status===f)&&('#'+o.order_number+' '+o.id+' '+profileName(o.user_id)).toLowerCase().includes(q));
 $('orders-table').innerHTML=table(['Pedido','Cliente','Fecha','Total','Pago','Estado','Detalle / estado'],rows.map(o=>'<tr><td>#'+esc(o.order_number||String(o.id).slice(0,8))+'</td><td>'+esc(profileName(o.user_id))+'</td><td>'+date(o.created_at)+'</td><td>'+money(o.total,o.currency)+'</td><td>'+pill(o.payment_status)+'</td><td>'+pill(o.status)+'</td><td><button type="button" class="btn ghost" data-order-details="'+esc(o.id)+'">Ver detalle</button> <select data-order-status="'+esc(o.id)+'"><option value="pending" '+(o.status==='pending'?'selected':'')+'>Pendiente</option><option value="processing" '+(o.status==='processing'?'selected':'')+'>En proceso</option><option value="completed" '+(o.status==='completed'?'selected':'')+'>Completado</option><option value="rejected" '+(o.status==='rejected'?'selected':'')+'>Rechazado</option><option value="cancelled" '+(o.status==='cancelled'?'selected':'')+'>Cancelado</option></select></td></tr>'));
}
function openOrderDetails(orderId){
 const order=cache.orders.find(o=>o.id===orderId);if(!order)return;
 $('order-modal-title').textContent='Pedido #'+(order.order_number||String(order.id).slice(0,8));
 $('order-modal-subtitle').textContent='Creado '+date(order.created_at)+' · '+profileName(order.user_id);
 const items=Array.isArray(order.order_items)?order.order_items:[];
 const itemHtml=items.length?items.map(item=>{
  const player=item.player_data&&typeof item.player_data==='object'?Object.entries(item.player_data).map(([k,v])=>'<div class="admin-row"><b>'+esc(k)+'</b><span>'+esc(typeof v==='string'?v:JSON.stringify(v))+'</span></div>').join(''):'<span class="muted">Sin datos adicionales</span>';
  return '<div class="panel"><h3>'+esc(item.game_name)+' · '+esc(item.package_name)+'</h3><p class="muted">Cantidad: '+esc(item.quantity)+' · Precio unitario: '+money(item.unit_price,order.currency)+' · Total: '+money(item.line_total,order.currency)+'</p><h4>Datos del jugador</h4>'+player+'</div>';
 }).join(''):'<p class="empty">Este pedido no contiene artículos.</p>';
 const playerOrder=order.player_data&&typeof order.player_data==='object'?Object.entries(order.player_data).map(([k,v])=>'<div class="admin-row"><b>'+esc(k)+'</b><span>'+esc(typeof v==='string'?v:JSON.stringify(v))+'</span></div>').join(''):'';
 $('order-modal-content').innerHTML='<div class="panel"><div class="admin-row"><b>Cliente</b><span>'+esc(profileName(order.user_id))+'</span></div><div class="admin-row"><b>Importe</b><span>'+money(order.total,order.currency)+'</span></div><div class="admin-row"><b>Pago</b><span>'+esc(stateLabel(order.payment_status))+'</span></div><div class="admin-row"><b>Estado</b><span>'+esc(stateLabel(order.status))+'</span></div><div class="admin-row"><b>Completado</b><span>'+date(order.completed_at)+'</span></div></div><h3>Artículos del pedido</h3>'+itemHtml+(playerOrder?'<h3>Datos adicionales del pedido</h3>'+playerOrder:'')+(order.customer_note?'<div class="panel"><h3>Nota del cliente</h3><p>'+esc(order.customer_note)+'</p></div>':'');
 $('order-admin-note').value=order.admin_note||'';$('order-note-status').textContent='';$('order-note-form').dataset.orderId=order.id;
 $('order-modal').hidden=false;document.body.style.overflow='hidden';
}
function closeOrderDetails(){$('order-modal').hidden=true;document.body.style.overflow='';}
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
 const select=$('credit-user');
 if(select){const selected=select.value;select.innerHTML='<option value="">Seleccionar cliente</option>'+cache.profiles.filter(p=>p.role!=='admin').map(p=>'<option value="'+esc(p.id)+'">'+esc((p.display_name||p.email||'Cliente')+' · '+(p.email||String(p.id).slice(0,8)))+'</option>').join('');if(cache.profiles.some(p=>p.id===selected))select.value=selected;}
 const q=($('wallets-search').value||'').toLowerCase();const rows=cache.wallets.filter(w=>(profileName(w.user_id)+' '+w.user_id).toLowerCase().includes(q));
 $('wallets-table').innerHTML=table(['Cliente','Identificador','Saldo','Moneda','Actualizado'],rows.map(w=>'<tr><td>'+esc(profileName(w.user_id))+'</td><td>'+esc(w.user_id)+'</td><td>'+money(w.balance,w.currency)+'</td><td>'+esc(w.currency)+'</td><td>'+date(w.updated_at)+'</td></tr>'));
 const transactionsBox=$('wallet-transactions-table');
 if(transactionsBox)transactionsBox.innerHTML=table(['Fecha','Cliente','Movimiento','Importe','Saldo resultante','Descripción'],cache.walletTransactions.map(t=>'<tr><td>'+date(t.created_at)+'</td><td>'+esc(profileName(t.user_id))+'</td><td>'+esc(t.type)+'</td><td>'+money(t.amount,'ARS')+'</td><td>'+money(t.balance_after,'ARS')+'</td><td>'+esc(t.description||'—')+'</td></tr>'));
}
function renderNotifications(){
 $('notifications-table').innerHTML=table(['Título','Mensaje','Tipo','Fecha'],cache.notifications.slice(0,40).map(n=>'<tr><td>'+esc(n.title)+'</td><td>'+esc(n.message)+'</td><td>'+pill(n.type)+'</td><td>'+date(n.created_at)+'</td></tr>'));
}
function renderSettings(){
 const contact=cache.settings.find(s=>s.key==='owner_whatsapp');
 const phone=contact?.value?.phone||'';
 if($('owner-whatsapp')&&document.activeElement!==$('owner-whatsapp'))$('owner-whatsapp').value=phone;
 $('settings-table').innerHTML=table(['Clave','Valor','Visibilidad','Actualización'],cache.settings.map(s=>'<tr><td>'+esc(s.key)+'</td><td><code>'+esc(JSON.stringify(s.value))+'</code></td><td>'+pill(s.is_public?'completed':'pending')+'</td><td>'+date(s.updated_at)+'</td></tr>'));
}
function renderAudit(){
 $('audit-table').innerHTML=table(['Acción','Tabla','Registro','Fecha','Detalles'],cache.audit.map(a=>'<tr><td>'+esc(a.action)+'</td><td>'+esc(a.target_table||'—')+'</td><td>'+esc(a.target_id||'—')+'</td><td>'+date(a.created_at)+'</td><td>'+esc(JSON.stringify(a.details||{}))+'</td></tr>'));
}
const sectionLabels={dashboard:'Dashboard',catalog:'Juegos y productos',orders:'Pedidos',recharges:'Recargas',deposits:'Depósitos',customers:'Clientes',wallets:'Billeteras',payments:'Pagos',methods:'Crédito ARS',notifications:'Notificaciones',statistics:'Estadísticas',settings:'Configuración',audit:'Actividad',security:'Seguridad'};
function navigate(name){
 document.querySelectorAll('.section').forEach(x=>x.classList.toggle('active',x.id==='section-'+name));
 const chosenTitle=window.__ariesNavTitle||sectionLabels[name];
 document.querySelectorAll('#nav button').forEach(x=>x.classList.toggle('active',x.dataset.section===name&&(x.dataset.titleOverride||sectionLabels[name])===chosenTitle));
 $('page-title').textContent=chosenTitle||'Administración';window.__ariesNavTitle=null;closeMenu();
}

async function save(tableName,payload,id,action){
 const q=id?supabase.from(tableName).update(payload).eq('id',id):supabase.from(tableName).insert(payload);
 const {error}=await q;if(error){status('No se pudo guardar: '+errText(error),true);return false;}
 await audit(action,tableName,id||payload.slug||payload.code,payload);await refreshAll();return true;
}
$('login-form').addEventListener('submit',async e=>{
 e.preventDefault();const b=$('login-submit');b.disabled=true;b.textContent='Verificando…';loginStatus('Comprobando credenciales y permisos…');
 try{const {error}=await supabase.auth.signInWithPassword({email:$('login-email').value.trim(),password:$('login-password').value});if(error)throw error;await guard();}
 catch(e){loginStatus(errText(e));}finally{b.disabled=false;b.textContent='Iniciar sesión';$('login-password').value='';}
});
 $('google-login').addEventListener('click',async()=>{
  const button=$('google-login');button.disabled=true;button.textContent='Conectando con Google…';
  loginStatus('Abriendo Google para verificar tu cuenta administrativa…');
  try{
   const redirectTo=window.location.href.split(/[?#]/)[0];
   const {data,error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo,skipBrowserRedirect:true}});
   if(error)throw error;
   if(!data?.url)throw new Error('Google no devolvió la dirección de acceso.');
   window.location.assign(data.url);
  }catch(error){
   sessionStorage.removeItem(ADMIN_GATE);
   loginStatus('No se pudo iniciar con Google: '+errText(error));
   button.disabled=false;button.textContent='Continuar con Google';
  }
 });
$('logout').onclick=async()=>{sessionStorage.removeItem(ADMIN_GATE);await supabase.auth.signOut();adminUser=null;showApp(false);loginStatus('Sesión cerrada.');};
$('refresh-all').onclick=refreshAll;
function openMenu(){const side=document.querySelector('.side');side.classList.add('open');$('nav-backdrop').classList.add('show');$('menu-toggle').setAttribute('aria-expanded','true');}
function closeMenu(){const side=document.querySelector('.side');if(!side)return;side.classList.remove('open');$('nav-backdrop').classList.remove('show');$('menu-toggle')?.setAttribute('aria-expanded','false');}
$('menu-toggle').addEventListener('click',()=>document.querySelector('.side').classList.contains('open')?closeMenu():openMenu());
$('nav-backdrop').addEventListener('click',closeMenu);
$('nav').addEventListener('click',e=>{const b=e.target.closest('[data-section]');if(b){window.__ariesNavTitle=b.dataset.titleOverride||null;navigate(b.dataset.section);}});
$('security-logout').addEventListener('click',()=>$('logout').click());
import { supabase } from '../supabase-client.js';

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = (value, currency='ARS') => new Intl.NumberFormat('es-AR',{style:'currency',currency,maximumFractionDigits:2}).format(Number(value||0));
const date = value => value ? new Date(value).toLocaleString('es-AR',{dateStyle:'short',timeStyle:'short'}) : '—';
const stateLabel = s => ({pending:'Pendiente',processing:'En proceso',completed:'Completado',rejected:'Rechazado',cancelled:'Cancelado',approved:'Aprobado'}[s] || s || '—');
const pill = s => '<span class="pill '+(['completed','approved'].includes(s)?'green':['pending','processing'].includes(s)?'amber':['rejected','cancelled'].includes(s)?'red':'')+'">'+esc(stateLabel(s))+'</span>';
const table = (headers, rows) => rows.length ? '<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div>' : '<div class="empty">No hay registros para mostrar.</div>';
const errText = e => e?.message || String(e || 'Error desconocido');
const LOCAL_IMAGE_ASSETS=["0409e5c2c2131c94e9571821d831483e62a8d07eed6740800244117834dbf1ec.jpg","062888461403fe56550b10347b56a7bc2607c143035d4001bb0a660fc0902048.jpg","0f5824626e16212cfd4c0585e33bd5992217e85e462ee7ee0578b5945bfca726.png","127833f1b611587272edc311d37371cd4eebb7a252a0bf478d4e3252d997c003.jpg","1746b908a919b3febe597cc273faf884f95dbfe7e186e45ec984934a94f43902.jpg","1c1a0e5a0b83cc9679a7034dd21dc0b636fca25065de33fd98780a0c570f4df2.jpg","1d32c693813743de709c5d86477f64ca347cb33c8ee5b825de9848b1813eec39.jpg","1dd646b0eed2134fc5a6b40a6be6ff568913e018ec0fb2125d84c178ccb741d1.png","227cd60e18e5ffdb735df5c2bf2a593721763bc68f267949ebce6d08222d9413.jpg","2367d8a7b3c93cf3c552e975ec1c26375462c5c726f6346bad8035939325f46f.png","29e6d3d7037da9ef7c1e8253ddc5b31d904c1b91155afc40af92c66d1e51ed35.png","2cb8ab817592f92bed30e74a048e18fb0cf2013f8c5ea22d732c2cec2feefb72.png","45716565adbfb0ffecf4ab44aef853a43b7422090684f539f2b82a0ea2da5a1b.png","57af397b43542bf78093debc7eb8c38384ea85870bbd3418ec3c56285bba7cfc.png","5efdb4629913c194752d660c8107270663300133f5e16bc05655968b1a51c3a9.png","68bb05bb05a1eaf95d8a192a9f664ce55f9e0354c6404c9dd2f8af786ce767fc.jpg","7b23e2f776e44298d6a6ac17da86fcae9f0a338b01c8f8798519b4ff9ca52fec.jpg","85ad72a98a34406f642c1ce3785f1cf45d9281c470e83597630a0fbe2ef04259.jpg","86d65e20cd238887f40419bd793a69c367ecbd7e6ad86ff2e1c2f13cdebbcbf1.jpg","97be7ab48e6da29d73d039c2536f92d497d2df36261916f925be6cbdddd330f0.jpg","9ff6c3f73d90df7ab1ea7be41f68968b527aaeeb42a36f7ae0750bd18884a436.png","b1a51438ebd8ae77b609e0e4eb8cfdd749e9c56c587da6b7ca72b2ecc8d994d0.jpg","b205e991bf336084c579e9bde7442e0894bb4f6b3fb388c03f99f3da14e8f934.jpg","b69605dc75b77a9aee023f10696aa9785739616084c9bea6b66849b51da236f2.png","bb90e01fd6de6c4d9b55ee0eea9492b0012647d35b8a2c7bf01bad9ae3faea92.jpg","ca77a76af1f9bc388b664c48fc8d41e0d9a7e42a3cd46240f564c9d2c999e8eb.jpg","cdebc63ec4e0c3eea4e421f78f23139a8e32b534e75f332779ce4e24f5bb253e.png","cf3d37638aec0719147eca3871506ea2fec7b56d65b2c0f8b5bda6641e363422.jpg","cfca4c74609974842f6bbaa5ced9501aa1eb409478d4baa2d3285f2c6d1aa7bf.jpg","de8b34d841929481623e0e6ff9eb97701cde3fbd84c44a023b7106fbb91356be.png","e2fb4545913dc010616b4c1b488f4f332e34a2b0befb9ea6416840e314e9f610.jpg","e4efcc672c16709b43d4cf447b72aff9630e1843c6d5b25a8808602a99cb9a5b.png","f8ab831c0cdd1608e2aba38eb5b7642eeed649edb85121f1cf292ddc6df5bd6d.png","fc9a5d9c6f1fb8fee213d24ea8cab0304fd68f15bd76dd68612cbc6918af2e9a.png"];
const ADMIN_GATE='aries-admin-entry';
let adminUser=null, cache={categories:[],games:[],packages:[],orders:[],deposits:[],profiles:[],wallets:[],walletTransactions:[],methods:[],notifications:[],settings:[],audit:[],payments:[]};
let busy=false;
function status(message, error=false){$('global-status').textContent=message||'';$('global-status').style.color=error?'#ff9baa':'#91a2ba';}
function loginStatus(message){$('login-status').textContent=message;}
function showApp(show){$('login-screen').hidden=show;$('admin-app').hidden=!show;}
async function audit(action, tableName, id, details={}){try{await supabase.from('admin_audit_logs').insert({admin_id:adminUser.id,action,target_table:tableName,target_id:id?String(id):null,details});}catch(_){}}
async function guard(){
 try{
  const {data:{user},error}=await supabase.auth.getUser();
  if(error) throw error;
  if(!user){showApp(false);return;}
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
   safeQuery('pedidos',supabase.from('orders').select('*,order_items(*)').order('created_at',{ascending:false}).limit(150)),
   safeQuery('depósitos',supabase.from('deposit_requests').select('*').order('created_at',{ascending:false}).limit(150)),
   safeQuery('pagos',supabase.from('payments').select('*').order('created_at',{ascending:false}).limit(200)),
   safeQuery('clientes',supabase.from('profiles').select('id,display_name,email,role,created_at').order('created_at',{ascending:false}).limit(500)),
   safeQuery('billeteras',supabase.from('wallet_accounts').select('*').order('updated_at',{ascending:false}).limit(500)),
   safeQuery('movimientos de wallet',supabase.from('wallet_transactions').select('*').order('created_at',{ascending:false}).limit(200)),
   safeQuery('métodos de pago',supabase.from('payment_methods').select('*').order('sort_order').order('created_at',{ascending:false})),
   safeQuery('notificaciones',supabase.from('notifications').select('*').order('created_at',{ascending:false}).limit(100)),
   safeQuery('configuración',supabase.from('store_settings').select('key,value,is_public,updated_at').order('key')),
   safeQuery('actividad',supabase.from('admin_audit_logs').select('*').order('created_at',{ascending:false}).limit(100))
  ]);
  [cache.categories,cache.games,cache.packages,cache.orders,cache.deposits,cache.payments,cache.profiles,cache.wallets,cache.walletTransactions,cache.methods,cache.notifications,cache.settings,cache.audit]=results;
  renderAll();status('Datos actualizados · '+new Date().toLocaleTimeString('es-AR'));
 }finally{busy=false;}
}
function renderAll(){
 const completed=cache.orders.filter(o=>o.status==='completed');
 const sales=completed.reduce((sum,o)=>sum+Number(o.total||0),0);
 $('m-sales').textContent=money(sales,'ARS');$('m-pending').textContent=cache.orders.filter(o=>['pending','processing'].includes(o.status)).length;
 $('m-deposits').textContent=cache.deposits.filter(d=>d.status==='pending').length;$('m-customers').textContent=cache.profiles.filter(p=>p.role!=='admin').length;
 renderChart(completed);$('stats-sales').textContent=money(sales,'ARS');$('stats-orders').textContent=cache.orders.length;$('stats-customers').textContent=cache.profiles.filter(p=>p.role!=='admin').length;$('stats-deposits').textContent=cache.deposits.filter(d=>d.status==='pending').length;$('stats-chart').innerHTML=$('sales-chart').innerHTML;renderRecent();renderDashboardOrders();renderCatalog();renderOrders();renderDeposits();renderPayments();renderCustomers();renderWallets();renderNotifications();renderSettings();renderAudit();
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
 const q=($('games-search').value||'').trim().toLowerCase();
 const games=cache.games.filter(g=>(String(g.name||'')+' '+String(g.slug||'')+' '+String(g.description||'')).toLowerCase().includes(q));
 $('games-count').textContent=games.length+' de '+cache.games.length+' juegos';
 $('games-grid').innerHTML=games.length?games.map(g=>{
  const cat=cache.categories.find(c=>c.id===g.category_id);
  const image=g.image_url?'<img class="game-card-image" src="'+esc(g.image_url)+'" alt="'+esc(g.name)+'" loading="lazy">':'<div class="game-card-image game-card-placeholder">Sin imagen</div>';
  return '<article class="game-card">'+image+'<div class="game-card-info"><h3>'+esc(g.name)+'</h3><p>'+(esc(g.description||'Sin descripción'))+'</p><div class="game-meta">'+(cat?'<span class="pill">'+esc(cat.name)+'</span>':'<span class="pill">Sin categoría</span>')+'<span class="pill '+(g.is_active?'green':'red')+'">'+(g.is_active?'Publicado':'Oculto')+'</span><span class="pill">'+cache.packages.filter(p=>p.game_id===g.id).length+' paquetes</span></div></div><details class="game-menu"><summary aria-label="Opciones del juego">⋮</summary><div class="game-menu-pop"><button type="button" data-edit-game="'+esc(g.id)+'">Editar juego</button><button type="button" data-toggle-game="'+esc(g.id)+'" data-active="'+String(!!g.is_active)+'">'+(g.is_active?'Ocultar':'Publicar')+'</button></div></details></article>';
 }).join(''):'<div class="games-empty">No se encontraron juegos. Pulsa + para añadir el primero.</div>';
}
function slugify(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,90);}
function renderImageLibrary(selected=''){
 const box=$('game-image-library');if(!box)return;
 box.innerHTML=LOCAL_IMAGE_ASSETS.map(file=>{
  const url='/img/'+file,active=selected===url;
  return '<button type="button" class="library-image-option '+(active?'selected':'')+'" data-library-image="'+esc(file)+'" aria-pressed="'+String(active)+'"><img src="'+url+'" alt="Imagen del catálogo" loading="lazy"><span>'+file.slice(0,8)+'</span></button>';
 }).join('');
}
function openGameModal(gameId){
 const game=gameId?cache.games.find(g=>g.id===gameId):null;
 $('game-form').reset();$('game-id').value=game?.id||'';$('game-current-image').value=game?.image_url||'';$('game-image-file').value='';
 $('game-name').value=game?.name||'';$('game-slug').value=game?.slug||'';$('game-category').value=game?.category_id||'';$('game-description').value=game?.description||'';
 $('game-modal-title').textContent=game?'Editar juego':'Añadir juego';$('game-modal-subtitle').textContent=game?'Actualiza la información y administra sus paquetes.':'Añade el nombre, la imagen y la descripción del juego.';
 $('game-save-status').textContent='';$('save-game-btn').textContent=game?'Guardar cambios':'Guardar juego';
 $('game-image-preview').innerHTML=game?.image_url?'<img src="'+esc(game.image_url)+'" alt="Vista previa">':'<span>Imagen del juego</span>';renderImageLibrary(game?.image_url||'');
 $('game-packages-area').hidden=!game;
 $('modal-package-form').reset();$('modal-package-id').value='';$('modal-package-currency').value='ARS';$('modal-package-title').textContent='Añadir paquete';
 if(game)renderGamePackages(game.id);else $('game-packages-list').innerHTML='';
 $('game-modal').hidden=false;document.body.style.overflow='hidden';
}
function closeGameModal(){$('game-modal').hidden=true;document.body.style.overflow='';}
function renderGamePackages(gameId){
 const rows=cache.packages.filter(p=>p.game_id===gameId);
 $('game-packages-list').innerHTML=rows.length?rows.map(p=>'<div class="game-package-row"><div><b>'+esc(p.name)+'</b><small>'+esc(money(p.price,p.currency))+' · '+(p.is_active?'Activo':'Oculto')+'</small></div><div class="actions"><button type="button" class="btn ghost" data-edit-modal-package="'+esc(p.id)+'">Editar</button><button type="button" class="btn ghost" data-toggle-package="'+esc(p.id)+'" data-active="'+String(!!p.is_active)+'">'+(p.is_active?'Ocultar':'Activar')+'</button></div></div>').join(''):'<div class="empty">Este juego todavía no tiene paquetes.</div>';
}
async function uploadGameImage(file,gameId){
 if(!file)return $('game-current-image').value||null;
 if(!['image/png','image/jpeg','image/webp','image/avif'].includes(file.type))throw new Error('Selecciona una imagen PNG, JPG, WEBP o AVIF.');
 if(file.size>5*1024*1024)throw new Error('La imagen no puede superar los 5 MB.');
 const ext=({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif'})[file.type];
 const path=(gameId||crypto.randomUUID())+'/'+Date.now()+'.'+ext;
 const {error}=await supabase.storage.from('game-images').upload(path,file,{upsert:true,contentType:file.type});
 if(error)throw new Error('No se pudo subir la imagen a Supabase Storage: '+errText(error));
 const {data}=supabase.storage.from('game-images').getPublicUrl(path);
 return data.publicUrl;
}
function profileName(id){const p=cache.profiles.find(x=>x.id===id);return p?.display_name||p?.email||String(id||'').slice(0,8)||'—';}
function renderOrders(){
 const q=($('orders-search').value||'').toLowerCase(),f=$('orders-filter').value;
 const rows=cache.orders.filter(o=>(!f||o.status===f)&&('#'+o.order_number+' '+o.id+' '+profileName(o.user_id)).toLowerCase().includes(q));
 $('orders-table').innerHTML=table(['Pedido','Cliente','Fecha','Total','Pago','Estado','Detalle / estado'],rows.map(o=>'<tr><td>#'+esc(o.order_number||String(o.id).slice(0,8))+'</td><td>'+esc(profileName(o.user_id))+'</td><td>'+date(o.created_at)+'</td><td>'+money(o.total,o.currency)+'</td><td>'+pill(o.payment_status)+'</td><td>'+pill(o.status)+'</td><td><button type="button" class="btn ghost" data-order-details="'+esc(o.id)+'">Ver detalle</button> <select data-order-status="'+esc(o.id)+'"><option value="pending" '+(o.status==='pending'?'selected':'')+'>Pendiente</option><option value="processing" '+(o.status==='processing'?'selected':'')+'>En proceso</option><option value="completed" '+(o.status==='completed'?'selected':'')+'>Completado</option><option value="rejected" '+(o.status==='rejected'?'selected':'')+'>Rechazado</option><option value="cancelled" '+(o.status==='cancelled'?'selected':'')+'>Cancelado</option></select></td></tr>'));
}
function openOrderDetails(orderId){
 const order=cache.orders.find(o=>o.id===orderId);if(!order)return;
 $('order-modal-title').textContent='Pedido #'+(order.order_number||String(order.id).slice(0,8));
 $('order-modal-subtitle').textContent='Creado '+date(order.created_at)+' · '+profileName(order.user_id);
 const items=Array.isArray(order.order_items)?order.order_items:[];
 const itemHtml=items.length?items.map(item=>{
  const player=item.player_data&&typeof item.player_data==='object'?Object.entries(item.player_data).map(([k,v])=>'<div class="admin-row"><b>'+esc(k)+'</b><span>'+esc(typeof v==='string'?v:JSON.stringify(v))+'</span></div>').join(''):'<span class="muted">Sin datos adicionales</span>';
  return '<div class="panel"><h3>'+esc(item.game_name)+' · '+esc(item.package_name)+'</h3><p class="muted">Cantidad: '+esc(item.quantity)+' · Precio unitario: '+money(item.unit_price,order.currency)+' · Total: '+money(item.line_total,order.currency)+'</p><h4>Datos del jugador</h4>'+player+'</div>';
 }).join(''):'<p class="empty">Este pedido no contiene artículos.</p>';
 const playerOrder=order.player_data&&typeof order.player_data==='object'?Object.entries(order.player_data).map(([k,v])=>'<div class="admin-row"><b>'+esc(k)+'</b><span>'+esc(typeof v==='string'?v:JSON.stringify(v))+'</span></div>').join(''):'';
 $('order-modal-content').innerHTML='<div class="panel"><div class="admin-row"><b>Cliente</b><span>'+esc(profileName(order.user_id))+'</span></div><div class="admin-row"><b>Importe</b><span>'+money(order.total,order.currency)+'</span></div><div class="admin-row"><b>Pago</b><span>'+esc(stateLabel(order.payment_status))+'</span></div><div class="admin-row"><b>Estado</b><span>'+esc(stateLabel(order.status))+'</span></div><div class="admin-row"><b>Completado</b><span>'+date(order.completed_at)+'</span></div></div><h3>Artículos del pedido</h3>'+itemHtml+(playerOrder?'<h3>Datos adicionales del pedido</h3>'+playerOrder:'')+(order.customer_note?'<div class="panel"><h3>Nota del cliente</h3><p>'+esc(order.customer_note)+'</p></div>':'');
 $('order-admin-note').value=order.admin_note||'';$('order-note-status').textContent='';$('order-note-form').dataset.orderId=order.id;
 $('order-modal').hidden=false;document.body.style.overflow='hidden';
}
function closeOrderDetails(){$('order-modal').hidden=true;document.body.style.overflow='';}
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
 const select=$('credit-user');
 if(select){const selected=select.value;select.innerHTML='<option value="">Seleccionar cliente</option>'+cache.profiles.filter(p=>p.role!=='admin').map(p=>'<option value="'+esc(p.id)+'">'+esc((p.display_name||p.email||'Cliente')+' · '+(p.email||String(p.id).slice(0,8)))+'</option>').join('');if(cache.profiles.some(p=>p.id===selected))select.value=selected;}
 const q=($('wallets-search').value||'').toLowerCase();const rows=cache.wallets.filter(w=>(profileName(w.user_id)+' '+w.user_id).toLowerCase().includes(q));
 $('wallets-table').innerHTML=table(['Cliente','Identificador','Saldo','Moneda','Actualizado'],rows.map(w=>'<tr><td>'+esc(profileName(w.user_id))+'</td><td>'+esc(w.user_id)+'</td><td>'+money(w.balance,w.currency)+'</td><td>'+esc(w.currency)+'</td><td>'+date(w.updated_at)+'</td></tr>'));
 const transactionsBox=$('wallet-transactions-table');
 if(transactionsBox)transactionsBox.innerHTML=table(['Fecha','Cliente','Movimiento','Importe','Saldo resultante','Descripción'],cache.walletTransactions.map(t=>'<tr><td>'+date(t.created_at)+'</td><td>'+esc(profileName(t.user_id))+'</td><td>'+esc(t.type)+'</td><td>'+money(t.amount,'ARS')+'</td><td>'+money(t.balance_after,'ARS')+'</td><td>'+esc(t.description||'—')+'</td></tr>'));
}
function renderNotifications(){
 $('notifications-table').innerHTML=table(['Título','Mensaje','Tipo','Fecha'],cache.notifications.slice(0,40).map(n=>'<tr><td>'+esc(n.title)+'</td><td>'+esc(n.message)+'</td><td>'+pill(n.type)+'</td><td>'+date(n.created_at)+'</td></tr>'));
}
function renderSettings(){
 const contact=cache.settings.find(s=>s.key==='owner_whatsapp');
 const phone=contact?.value?.phone||'';
 if($('owner-whatsapp')&&document.activeElement!==$('owner-whatsapp'))$('owner-whatsapp').value=phone;
 $('settings-table').innerHTML=table(['Clave','Valor','Visibilidad','Actualización'],cache.settings.map(s=>'<tr><td>'+esc(s.key)+'</td><td><code>'+esc(JSON.stringify(s.value))+'</code></td><td>'+pill(s.is_public?'completed':'pending')+'</td><td>'+date(s.updated_at)+'</td></tr>'));
}
function renderAudit(){
 $('audit-table').innerHTML=table(['Acción','Tabla','Registro','Fecha','Detalles'],cache.audit.map(a=>'<tr><td>'+esc(a.action)+'</td><td>'+esc(a.target_table||'—')+'</td><td>'+esc(a.target_id||'—')+'</td><td>'+date(a.created_at)+'</td><td>'+esc(JSON.stringify(a.details||{}))+'</td></tr>'));
}
const sectionLabels={dashboard:'Dashboard',catalog:'Juegos y productos',orders:'Pedidos',recharges:'Recargas',deposits:'Depósitos',customers:'Clientes',wallets:'Billeteras',payments:'Pagos',methods:'Crédito ARS',notifications:'Notificaciones',statistics:'Estadísticas',settings:'Configuración',audit:'Actividad',security:'Seguridad'};
function navigate(name){
 document.querySelectorAll('.section').forEach(x=>x.classList.toggle('active',x.id==='section-'+name));
 const chosenTitle=window.__ariesNavTitle||sectionLabels[name];
 document.querySelectorAll('#nav button').forEach(x=>x.classList.toggle('active',x.dataset.section===name&&(x.dataset.titleOverride||sectionLabels[name])===chosenTitle));
 $('page-title').textContent=chosenTitle||'Administración';window.__ariesNavTitle=null;closeMenu();
}

async function save(tableName,payload,id,action){
 const q=id?supabase.from(tableName).update(payload).eq('id',id):supabase.from(tableName).insert(payload);
 const {error}=await q;if(error){status('No se pudo guardar: '+errText(error),true);return false;}
 await audit(action,tableName,id||payload.slug||payload.code,payload);await refreshAll();return true;
}
$('login-form').addEventListener('submit',async e=>{
 e.preventDefault();const b=$('login-submit');b.disabled=true;b.textContent='Verificando…';loginStatus('Comprobando credenciales y permisos…');
 try{const {error}=await supabase.auth.signInWithPassword({email:$('login-email').value.trim(),password:$('login-password').value});if(error)throw error;await guard();}
 catch(e){loginStatus(errText(e));}finally{b.disabled=false;b.textContent='Iniciar sesión';$('login-password').value='';}
});
 $('google-login').addEventListener('click',async()=>{
  const button=$('google-login');button.disabled=true;button.textContent='Conectando con Google…';
  loginStatus('Abriendo Google para verificar tu cuenta administrativa…');
  try{
   const redirectTo=window.location.href.split(/[?#]/)[0];
   const {data,error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo,skipBrowserRedirect:true}});
   if(error)throw error;
   if(!data?.url)throw new Error('Google no devolvió la dirección de acceso.');
   window.location.assign(data.url);
  }catch(error){
   sessionStorage.removeItem(ADMIN_GATE);
   loginStatus('No se pudo iniciar con Google: '+errText(error));
   button.disabled=false;button.textContent='Continuar con Google';
  }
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
 const orderDetail=e.target.closest('[data-order-details]');if(orderDetail){openOrderDetails(orderDetail.dataset.orderDetails);return;}
 const go=e.target.closest('[data-go]');if(go){navigate(go.dataset.go);return;}
 const g=e.target.closest('[data-edit-game]');if(g){e.preventDefault();document.querySelectorAll('.game-menu[open]').forEach(x=>x.removeAttribute('open'));openGameModal(g.dataset.editGame);return;}
 const p=e.target.closest('[data-edit-modal-package]');if(p){const x=cache.packages.find(v=>v.id===p.dataset.editModalPackage);$('modal-package-id').value=x.id;$('modal-package-name').value=x.name;$('modal-package-price').value=x.price;$('modal-package-currency').value=x.currency||'ARS';$('modal-package-description').value=x.description||'';$('modal-package-title').textContent='Editar paquete';$('modal-package-form').scrollIntoView({behavior:'smooth',block:'center'});return;}
 const t=e.target.closest('[data-toggle-category],[data-toggle-game],[data-toggle-package]');if(t){
  const mapping=[['data-toggle-category','categories','toggleCategory'],['data-toggle-game','games','toggleGame'],['data-toggle-package','packages','togglePackage']];
  const match=mapping.find(([attr])=>t.hasAttribute(attr));const [key,tableName,dataKey]=match;const rowId=t.dataset[dataKey];const wasActive=t.dataset.active==='true';
  const {error}=await supabase.from(tableName).update({is_active:!wasActive}).eq('id',rowId);
  if(error){status('No se pudo cambiar el estado: '+errText(error),true);return;}await audit('toggle_status',tableName,rowId,{is_active:!wasActive});await refreshAll();if($('game-id').value)renderGamePackages($('game-id').value);
 }
});
$('add-game').addEventListener('click',()=>openGameModal());
$('close-game-modal').addEventListener('click',closeGameModal);$('cancel-game').addEventListener('click',closeGameModal);
$('game-modal').addEventListener('click',e=>{if(e.target===$('game-modal'))closeGameModal();});
$('game-name').addEventListener('input',()=>{if(!$('game-id').value)$('game-slug').value=slugify($('game-name').value);});
$('game-image-file').addEventListener('change',()=>{const f=$('game-image-file').files?.[0];if(!f)return;const reader=new FileReader();reader.onload=()=>{$('game-image-preview').innerHTML='<img src="'+reader.result+'" alt="Vista previa">';};reader.readAsDataURL(f);});
$('game-image-library').addEventListener('click',e=>{
 const choice=e.target.closest('[data-library-image]');if(!choice)return;
 const file=choice.dataset.libraryImage,url='/img/'+file;
 $('game-image-file').value='';$('game-current-image').value=url;
 $('game-image-preview').innerHTML='<img src="'+url+'" alt="Vista previa">';
 renderImageLibrary(url);
 $('game-save-status').textContent='Imagen del repositorio seleccionada. Pulsa Guardar juego para vincularla.';
});
$('add-category-inline').addEventListener('click',async()=>{const name=$('new-category-name').value.trim();if(!name){status('Escribe el nombre de la categoría.',true);return;}const slug=slugify(name);const {data,error}=await supabase.from('categories').insert({name,slug}).select('*').single();if(error){status('No se pudo crear la categoría: '+errText(error),true);return;}cache.categories.push(data);$('game-category').insertAdjacentHTML('beforeend','<option value="'+esc(data.id)+'">'+esc(data.name)+'</option>');$('game-category').value=data.id;$('new-category-name').value='';status('Categoría creada.');});
$('game-form').onsubmit=async e=>{e.preventDefault();const btn=$('save-game-btn');btn.disabled=true;btn.textContent='Guardando…';$('game-save-status').textContent='Guardando en Supabase…';try{
 const id=$('game-id').value||null,name=$('game-name').value.trim(),slug=$('game-slug').value.trim()||slugify(name);
 if(!name||!slug)throw new Error('El nombre del juego es obligatorio.');
 const image=await uploadGameImage($('game-image-file').files?.[0],id);
 const payload={name,slug,category_id:$('game-category').value||null,description:$('game-description').value.trim()||null,image_url:image};
 const {data,error}=id?await supabase.from('games').update({...payload,updated_at:new Date().toISOString()}).eq('id',id).select('*').single():await supabase.from('games').insert(payload).select('*').single();
 if(error)throw error;await audit(id?'update_game':'create_game','games',data.id,{name,slug,image_url:image});await refreshAll();
 $('game-id').value=data.id;$('game-current-image').value=data.image_url||'';$('game-image-file').value='';$('game-packages-area').hidden=false;$('game-modal-title').textContent='Editar juego';$('game-modal-subtitle').textContent='Actualiza la información y administra sus paquetes.';$('game-save-status').textContent='Guardado correctamente.';$('save-game-btn').textContent='Guardar cambios';renderGamePackages(data.id);
 }catch(err){$('game-save-status').textContent=errText(err);status('No se pudo guardar el juego: '+errText(err),true);}finally{btn.disabled=false;btn.textContent=$('game-id').value?'Guardar cambios':'Guardar juego';}};
$('modal-package-form').onsubmit=async e=>{e.preventDefault();const gameId=$('game-id').value;if(!gameId){status('Primero guarda el juego para añadir paquetes.',true);return;}const id=$('modal-package-id').value||null,payload={game_id:gameId,name:$('modal-package-name').value.trim(),price:Number($('modal-package-price').value),currency:$('modal-package-currency').value.trim().toUpperCase()||'ARS',description:$('modal-package-description').value.trim()||null};const {error}=id?await supabase.from('packages').update({...payload,updated_at:new Date().toISOString()}).eq('id',id):await supabase.from('packages').insert(payload);if(error){status('No se pudo guardar el paquete: '+errText(error),true);return;}await audit(id?'update_package':'create_package','packages',id,payload);$('modal-package-form').reset();$('modal-package-id').value='';$('modal-package-currency').value='ARS';$('modal-package-title').textContent='Añadir paquete';await refreshAll();renderGamePackages(gameId);};
$('cancel-modal-package').onclick=()=>{$('modal-package-form').reset();$('modal-package-id').value='';$('modal-package-currency').value='ARS';$('modal-package-title').textContent='Añadir paquete';};
$('owner-whatsapp-form').onsubmit=async e=>{
 e.preventDefault();
 const input=$('owner-whatsapp'),digits=input.value.replace(/\\D/g,'');
 if(digits.length<8||digits.length>15){$('owner-whatsapp-status').textContent='Introduce el número con código de país, entre 8 y 15 dígitos. No uses +, espacios ni guiones.';return;}
 const button=$('owner-whatsapp-save');button.disabled=true;button.textContent='Guardando…';
 try{
  const {error}=await supabase.from('store_settings').upsert({key:'owner_whatsapp',value:{phone:digits},is_public:true,updated_by:adminUser.id,updated_at:new Date().toISOString()},{onConflict:'key'});
  if(error)throw error;
  await audit('update_owner_whatsapp','store_settings','owner_whatsapp',{phone_last_four:digits.slice(-4)});
  $('owner-whatsapp-status').textContent='WhatsApp del dueño guardado correctamente.';
  await refreshAll();
 }catch(error){$('owner-whatsapp-status').textContent='No se pudo guardar: '+errText(error);status('Error guardando WhatsApp: '+errText(error),true);}
 finally{button.disabled=false;button.textContent='Guardar WhatsApp';}
};
$('notification-form').onsubmit=async e=>{e.preventDefault();const payload={user_id:null,title:$('notification-title').value.trim(),message:$('notification-message').value.trim(),type:$('notification-type').value};const {error}=await supabase.from('notifications').insert(payload);if(error){status('No se pudo publicar: '+errText(error),true);return;}await audit('publish_global_notification','notifications',null,{title:payload.title,type:payload.type});e.target.reset();await refreshAll();};
$('close-order-modal').addEventListener('click',closeOrderDetails);$('cancel-order-modal').addEventListener('click',closeOrderDetails);$('order-modal').addEventListener('click',e=>{if(e.target===$('order-modal'))closeOrderDetails();});
$('order-note-form').addEventListener('submit',async e=>{
 e.preventDefault();const id=e.currentTarget.dataset.orderId;if(!id)return;
 const button=$('save-order-note');button.disabled=true;button.textContent='Guardando…';
 try{const note=$('order-admin-note').value.trim();const {error}=await supabase.from('orders').update({admin_note:note||null,updated_at:new Date().toISOString()}).eq('id',id);if(error)throw error;
  await audit('update_order_admin_note','orders',id,{has_note:Boolean(note)});$('order-note-status').textContent='Nota interna guardada.';await refreshAll();openOrderDetails(id);
 }catch(error){$('order-note-status').textContent='No se pudo guardar: '+errText(error);status('Error al guardar nota interna: '+errText(error),true);}
 finally{button.disabled=false;button.textContent='Guardar nota interna';}
});
$('orders-table').addEventListener('change',async e=>{const s=e.target.closest('[data-order-status]');if(!s)return;const id=s.dataset.orderStatus,statusValue=s.value,patch={status:statusValue,updated_at:new Date().toISOString()};if(statusValue==='completed')patch.completed_at=new Date().toISOString();const {error}=await supabase.from('orders').update(patch).eq('id',id);if(error){status('No se pudo actualizar el pedido: '+errText(error),true);return;}await audit('update_order_status','orders',id,{status:statusValue});await refreshAll();});
$('wallet-credit-form').addEventListener('submit',async e=>{
 e.preventDefault();
 const btn=$('wallet-credit-submit'),userId=$('credit-user').value,amount=Number($('credit-amount').value),description=$('credit-description').value.trim();
 if(!userId||!Number.isFinite(amount)||amount<=0){$('wallet-credit-status').textContent='Selecciona un cliente e introduce un importe válido.';return;}
 btn.disabled=true;btn.textContent='Acreditando…';$('wallet-credit-status').textContent='Registrando crédito ARS y movimiento…';
 try{
  const {data,error}=await supabase.rpc('admin_credit_wallet',{p_user_id:userId,p_amount:amount,p_description:description||null,p_idempotency_key:crypto.randomUUID()});
  if(error)throw error;
  if(!data?.success)throw new Error('Supabase no confirmó la acreditación.');
  await audit('manual_wallet_credit','wallet_transactions',data.transaction_id,{user_id:userId,amount:data.amount,balance:data.balance,currency:'ARS'});
  e.target.reset();await refreshAll();
  $('wallet-credit-status').textContent=(data.duplicate?'La operación ya estaba registrada. ':'Crédito acreditado correctamente. ')+'Nuevo saldo: '+money(data.balance,'ARS');
 }catch(err){$('wallet-credit-status').textContent='No se pudo acreditar: '+errText(err);status('Error al acreditar crédito ARS: '+errText(err),true);}
 finally{btn.disabled=false;btn.textContent='Acreditar ARS';}
});
for(const id of ['orders-search','orders-filter','deposits-search','deposits-filter','payments-search','payments-filter','customers-search','wallets-search','games-search'])$(id).addEventListener('input',()=>{if(id.startsWith('orders'))renderOrders();else if(id.startsWith('deposits'))renderDeposits();else if(id.startsWith('payments'))renderPayments();else if(id.startsWith('customers'))renderCustomers();else if(id.startsWith('wallets'))renderWallets();else renderCatalog();});
$('orders-filter').addEventListener('change',renderOrders);$('deposits-filter').addEventListener('change',renderDeposits);$('payments-filter').addEventListener('change',renderPayments);
supabase.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){adminUser=null;showApp(false);closeMenu();}});
await guard();
