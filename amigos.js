/* ========== AMIGOS, MENSAJES Y GUARDADOS (se carga después de avisos.js) ========== */
const guardados = load('guardados', {}) // { usuario: [ids] }
const mensajes = load('mensajes', {}) // { "ana|dani": [ { de, texto } ] }
const misGuardados = () => (session && guardados[session]) || []

/* ---------- Botón Guardar en publicaciones, películas y productos ---------- */
const conGuardar = (dibujar) => (item) =>
  dibujar(item).replace('</article>', () => {
    const si = misGuardados().includes(item.id)
    return `<div class="row"><button data-guardar="${item.id}" class="${si ? 'on' : ''}">🔖 ${si ? 'Guardado' : 'Guardar'}</button></div></article>`
  })

postCard = conGuardar(postCard)
filmCard = conGuardar(filmCard)
productCard = conGuardar(productCard)

vistas.guardados = () => {
  const mios = (tipo) => all(tipo).filter((x) => misGuardados().includes(x.id))
  const bloque = (titulo, tipo, dibujar, clase) => {
    const lista = mios(tipo)
    return lista.length
      ? `<h3 style="margin-top:18px">${titulo}</h3><div class="${clase}">${lista.map(dibujar).join('')}</div>`
      : ''
  }
  const contenido =
    bloque('Publicaciones', 'posts', postCard, 'feed') +
    bloque('Películas y series', 'films', filmCard, 'grid') +
    bloque('Productos', 'shop', productCard, 'grid')
  return `<h2>Guardados</h2>${contenido || '<p>Aún no guardas nada. Usa el botón 🔖 Guardar.</p>'}`
}

/* ---------- Apartado Amigos ---------- */
const botonMensaje = (u) =>
  `<button data-mensaje="${esc(u)}">💬 Mensaje</button>`

const amistadOriginal = botonAmistad
botonAmistad = (u) =>
  amistadOriginal(u) +
  (amigosDe(session).includes(u) ? ' ' + botonMensaje(u) : '')

vistas.amigos = () => {
  const fila = (u, extra) => `<div class="row">${enlace(u)} ${extra}</div>`
  const amigos = amigosDe(session)
  const pendientes = solicitudesDe(session)
  const otros = Object.keys(users).filter(
    (u) => u !== session && !amigos.includes(u) && !pendientes.includes(u),
  )

  return `
    <h2>Amigos</h2>
    <section class="box" style="margin-top:14px">
      <h3>Mis amigos</h3>
      ${amigos.map((u) => fila(u, botonMensaje(u))).join('') || '<p>Aún no tienes amigos agregados.</p>'}
    </section>
    <section class="box" style="margin-top:14px">
      <h3>Solicitudes</h3>
      ${pendientes.map((u) => fila(u, `<button class="main" data-aceptar="${esc(u)}">Aceptar</button><button data-rechazar="${esc(u)}">Rechazar</button>`)).join('') || '<p>No tienes solicitudes.</p>'}
    </section>
    <section class="box" style="margin-top:14px">
      <h3>Personas</h3>
      ${otros.map((u) => fila(u, botonAmistad(u))).join('') || '<p>No hay más cuentas por agregar.</p>'}
    </section>`
}

/* ---------- Mensajes privados ---------- */
function abrirChat(u) {
  if (!existeUsuario(u) || !amigosDe(session).includes(u)) return
  const clave = [session, u].sort().join('|')
  const lineas = (mensajes[clave] || [])
    .map(
      (m) =>
        `<p style="text-align:${m.de === session ? 'right' : 'left'}"><small>${esc(users[m.de].nombre)}</small><br>${esc(m.texto)}</p>`,
    )
    .join('')

  modal(`
    <h3>Chat con ${esc(users[u].nombre)}</h3>
    <div id="hilo" style="max-height:45vh;overflow-y:auto">${lineas || '<p>Escribe el primer mensaje.</p>'}</div>
    <form id="chat">
      <input name="texto" placeholder="Tu mensaje" aria-label="Tu mensaje" autocomplete="off" required maxlength="300">
      <button class="main">Enviar</button>
    </form>`)
  $('#hilo').scrollTop = $('#hilo').scrollHeight

  $('#chat').onsubmit = (e) => {
    e.preventDefault()
    e.stopPropagation()
    const texto = new FormData(e.target).get('texto').trim()
    if (!texto) return
    ;(mensajes[clave] ??= []).push({ de: session, texto })
    save('mensajes', mensajes)
    avisar(u, 'te envió un mensaje', 'mensaje')
    abrirChat(u)
  }
}

/* ---------- Panel izquierdo y clics ---------- */
document
  .querySelectorAll('#side [title="Red ficticia"]')
  .forEach((b) => b.remove())
$('#side').insertAdjacentHTML(
  'beforeend',
  '<button data-go="guardados"><i>🔖</i>Guardados</button><button data-go="amigos"><i>👥</i>Amigos</button>',
)

document.addEventListener('click', (e) => {
  const boton = e.target.closest('button')
  if (!boton) return
  const { guardar, mensaje } = boton.dataset

  if (guardar) {
    const lista = misGuardados()
    guardados[session] = lista.includes(guardar)
      ? lista.filter((x) => x !== guardar)
      : [...lista, guardar]
    save('guardados', guardados)
    render()
  }
  if (mensaje) abrirChat(mensaje)
})

render()
