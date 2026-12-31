ARIES SHOP — PAQUETE PARA GITHUB PAGES

CONFIGURACIÓN INCLUIDA
- Proyecto Supabase configurado con la URL y publishable key que proporcionaste.
- Cliente Supabase JS v2 cargado desde esm.sh.
- index.html y style.css conservan el diseño y recursos gráficos entregados.
- app.js sustituye el antiguo script por conexión Supabase: catálogo, detalle de juego, registro, inicio/cierre de sesión.
- admin.html/admin.js: acceso comprobado contra profiles.role=admin; alta y publicación/ocultación de categorías, juegos y paquetes.
- supabase/aries_shop_schema.sql: copia del esquema inicial que ya ejecutaste. NO es necesario ejecutarlo otra vez.

PUBLICAR
1. Extrae este ZIP.
2. Sube TODO el contenido de esta carpeta a la raíz del repositorio GitHub (index.html debe quedar en la raíz, no dentro de otra carpeta).
3. GitHub > Settings > Pages > Deploy from a branch > main > /(root) > Save.
4. Espera la URL publicada. El panel está en /admin.html.

SUPABASE
- Authentication: configura la URL del sitio y Redirect URLs con la URL de GitHub Pages (incluye /** si la consola lo permite; añade también la URL exacta de admin.html si corresponde).
- La publishable key es pública por diseño. NUNCA pongas service_role ni secret keys en este repositorio.
- Tu perfil debe tener role=admin en public.profiles. Ya confirmaste que lo asignaste.
- Si el proyecto exige confirmación de correo, confirma el email antes de iniciar sesión.

ALCANCE REAL DE ESTA VERSIÓN
Esta entrega es una base funcional de migración y publicación, NO una tienda con ventas reales ya terminada. El catálogo requiere que agregues categorías, juegos y paquetes desde /admin.html. El carrito/checkout, validación de ID, pedidos reales, Wallet, depósitos y notificaciones aún no están implementados en esta versión y permanecen deshabilitados/no procesan pagos. No se debe recibir dinero ni anunciar recargas completadas hasta crear y probar las funciones seguras (RPC/Edge Functions) y conectar el proveedor.

JN
No hay SDK JN, window.JN ni llamadas de red al proveedor JN. Los nombres residuales de clases CSS heredadas se han renombrado a aries-*.
