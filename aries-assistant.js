/* ARIES SHOP — interacción del asistente flotante */
const root = document.getElementById('bot');
const fab = document.getElementById('bot-fab');
const menu = document.getElementById('bot-menu');
const chat = document.getElementById('bot-chat');
const log = document.getElementById('bot-log');
const input = document.getElementById('bot-input');
const send = document.querySelector('.bot-send');
if (root && fab && menu && chat && log && input && send) {
  let greeted = false;
  let dragged = false;
  let dragState = null;
  function placeMenu() {
    if (menu.hidden) return;
    const anchor = fab.getBoundingClientRect();
    const box = menu.getBoundingClientRect();
    const pad = 12;
    const left = Math.max(pad, Math.min(window.innerWidth - box.width - pad, anchor.left + anchor.width - box.width));
    const above = anchor.top - box.height - 14;
    const top = above >= pad ? above : Math.min(window.innerHeight - box.height - pad, anchor.bottom + 14);
    menu.style.left = left + 'px';
    menu.style.top = Math.max(pad, top) + 'px';
  }
  function clampRobot(left, top) {
    const w = root.offsetWidth || 64, h = root.offsetHeight || 64, pad = 8;
    return { left: Math.max(pad, Math.min(window.innerWidth - w - pad, left)),
      top: Math.max(pad, Math.min(window.innerHeight - h - pad, top)) };
  }
  fab.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0) return;
    const rect = root.getBoundingClientRect();
    dragState = { id:e.pointerId, x:e.clientX, y:e.clientY, left:rect.left, top:rect.top, moved:false };
    try { fab.setPointerCapture(e.pointerId); } catch (_) {}
  });
  fab.addEventListener('pointermove', e => {
    if (!dragState || dragState.id !== e.pointerId) return;
    const dx=e.clientX-dragState.x, dy=e.clientY-dragState.y;
    if (!dragState.moved && Math.hypot(dx,dy) < 7) return;
    dragState.moved=true; dragged=true;
    const p=clampRobot(dragState.left+dx,dragState.top+dy);
    root.style.left=p.left+'px'; root.style.top=p.top+'px';
    root.style.right='auto'; root.style.bottom='auto';
    if (!menu.hidden) { menu.hidden=true; fab.setAttribute('aria-expanded','false'); }
    e.preventDefault();
  });
  function endDrag(e) {
    if (dragState && dragState.id === e.pointerId) {
      if (dragState.moved) setTimeout(()=>{dragged=false;},80);
      dragState=null;
    }
  }
  fab.addEventListener('pointerup',endDrag);
  fab.addEventListener('pointercancel',endDrag);
  window.addEventListener('resize',()=>{ if(root.style.left) { const r=clampRobot(parseFloat(root.style.left)||8,parseFloat(root.style.top)||8); root.style.left=r.left+'px'; root.style.top=r.top+'px'; } if(!menu.hidden) placeMenu(); });
  const robot = '<span class="bot-robot" aria-hidden="true"><span class="bot-head"><span class="bot-ear l"></span><span class="bot-ear r"></span><span class="bot-screen"><span class="bot-eyes"><i class="bot-eye"></i><i class="bot-eye"></i></span><i class="bot-mouth"></i></span></span></span>';
  function openChat() {
    menu.hidden = true; chat.hidden = false; document.body.classList.add('bot-open');
    fab.setAttribute('aria-expanded','true');
    if (!greeted) {
      greeted = true;
      addMessage('ai','¡Hola! Soy ARIES, el asistente de la tienda. Puedo orientarte con recargas, pedidos, saldo y problemas al comprar. ¿Qué necesitas?');
      addChips(['Cómo hacer una recarga','Consultar mi pedido','Problemas con el pago']);
    }
    setTimeout(() => input.focus(), 80);
  }
  function closeChat() {
    chat.hidden = true; document.body.classList.remove('bot-open');
    fab.setAttribute('aria-expanded','false');
  }
  function addMessage(who, message) {
    const row = document.createElement('div'); row.className = 'bot-row ' + (who === 'me' ? 'me' : 'ai');
    if (who === 'ai') row.insertAdjacentHTML('beforeend', robot);
    const bubble = document.createElement('div'); bubble.className = 'bot-bubble'; bubble.textContent = message;
    row.appendChild(bubble); log.appendChild(row); log.scrollTop = log.scrollHeight;
    if (who === 'ai') {
      const avatar = row.querySelector('.bot-robot'); avatar.classList.add('talking');
      setTimeout(() => avatar.classList.remove('talking'), 900);
    }
  }
  function addChips(items) {
    const wrap = document.createElement('div'); wrap.className = 'bot-chips';
    items.forEach(label => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'bot-chip'; b.textContent = label;
      b.addEventListener('click', () => { wrap.remove(); submit(label); }); wrap.appendChild(b);
    });
    log.appendChild(wrap); log.scrollTop = log.scrollHeight;
  }
  function answer(message) {
    const q = message.toLowerCase();
    if (/recarg|comprar|paquete|diamante|hacer una/.test(q)) return 'Para hacer una recarga: 1) Entra al juego. 2) Elige el paquete. 3) Escribe tu ID de jugador y verifica la cuenta si aparece esa opción. 4) Añade al carrito y sigue los pasos de pago. Revisa los datos antes de confirmar.';
    if (/pedido|orden|compra|estado|entrega/.test(q)) return 'Para revisar tu pedido, entra en “Mis pedidos” desde la navegación de la tienda. Allí puedes consultar el estado y los detalles de tus compras. Si no aparece, comprueba que hayas iniciado sesión con la cuenta usada al comprar.';
    if (/pago|pagar|tarjeta|checkout|cobro/.test(q)) return 'Si el pago no se completa, revisa que los datos estén correctos y que el método de pago esté disponible. No compartas aquí números de tarjeta, contraseñas ni códigos de seguridad.';
    if (/saldo|wallet|billetera|cartera/.test(q)) return 'Puedes consultar tu saldo en la sección “Wallet”. Si el saldo no se actualiza, vuelve a cargar la página y verifica que estés en la cuenta correcta.';
    if (/id|jugador|player|verific/.test(q)) return 'Escribe el ID exactamente como aparece en tu juego y espera el resultado de la verificación antes de añadir el paquete al carrito. No envíes contraseñas ni códigos de acceso.';
    if (/cuenta|login|iniciar|google|sesion/.test(q)) return 'Para entrar, usa el mismo método con el que registraste tu cuenta. Si elegiste Google, selecciona esa misma cuenta. Si vuelve a mostrar el login, recarga la página e inténtalo de nuevo.';
    if (/hola|buenas|hey/.test(q)) return '¡Hola! ¿En qué puedo ayudarte con ARIES SHOP?';
    if (/humano|soporte|contact|persona/.test(q)) return 'Puedo orientarte con las funciones de la tienda, pero no tengo acceso a un agente humano ni puedo consultar directamente tus pedidos privados desde este chat.';
    return 'Puedo ayudarte con recargas, verificación del ID, pedidos, pagos, saldo e inicio de sesión. Cuéntame cuál de esos temas necesitas revisar.';
  }
  function submit(value) {
    const message = (value || '').trim(); if (!message) return;
    addMessage('me', message); input.value = '';
    const reply = answer(message);
    const typing = document.createElement('div'); typing.className = 'bot-row ai';
    typing.innerHTML = robot + '<div class="bot-bubble bot-typing"><i></i><i></i><i></i></div>';
    log.appendChild(typing); log.scrollTop = log.scrollHeight;
    setTimeout(() => { typing.remove(); addMessage('ai', reply); }, 450);
  }
  fab.addEventListener('click', () => {
    if (dragged) return;
    if (!chat.hidden) { closeChat(); return; }
    menu.hidden = !menu.hidden;
    fab.setAttribute('aria-expanded', String(!menu.hidden));
    if (!menu.hidden) requestAnimationFrame(placeMenu);
  });
  menu.addEventListener('click', e => {
    const button = e.target.closest('button'); if (!button) return;
    const label = button.textContent.toLowerCase();
    if (label.includes('ocultar')) { menu.hidden = true; root.hidden = true; }
    else if (label.includes('hablar')) openChat();
    else if (label.includes('recarga')) { openChat(); setTimeout(() => submit('Cómo hacer una recarga'), 100); }
    else { openChat(); setTimeout(() => submit('Enséñame cómo usar esta pantalla'), 100); }
  });
  chat.querySelector('.bot-x')?.addEventListener('click', closeChat);
  chat.querySelector('.bot-back')?.addEventListener('click', closeChat);
  send.addEventListener('click', () => submit(input.value));
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(input.value); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !chat.hidden) closeChat(); });
  root.hidden = false;
}