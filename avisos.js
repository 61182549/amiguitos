/* ========== CAMPANITA Y EDICIÓN DE ADMIN (se carga después de reacciones.js) ========== */
const avisos = load('avisos', {}) // { usuario: [ { de, texto, clave, leido } ] }
const misAvisos = () => (session && avisos[session]) || []
const autorDe = (id) => mine.posts.find((p) => p.id === id)?.autor
const tituloDe = (id) => mine.posts.find((p) => p.id === id)?.t || ''

function avisar(para, texto, clave) {
  if (!para || para === session || !existeUsuario(para)) return
  // Si ya había un aviso igual, se reemplaza para no llenar la lista
  avisos[para] = (avisos[para] || []).filter(
    (a) => !(a.de === session && a.clave === clave),
  )
  avisos[para].unshift({ de: session, texto, clave, leido: false })
  avisos[para] = avisos[para].slice(0, 30)
  save('avisos', avisos)
}

/* ---------- Cuándo se avisa ---------- */
const reaccionarOriginal = reaccionar
reaccionar = (id, emoji) => {
  if (emoji)
    avisar(autorDe(id), `reaccionó con ${emoji} a "${tituloDe(id)}"`, 'r' + id)
  reaccionarOriginal(id, emoji)
}

const comentarConNombre = addComment
addComment = (id, datos) => {
  avisar(autorDe(id), `comentó tu publicación "${tituloDe(id)}"`, 'c' + id)
  comentarConNombre(id, datos)
}

const aceptarOriginal = aceptar
aceptar = (u) => {
  aceptarOriginal(u)
  avisar(u, 'aceptó tu solicitud de amistad', 'amigos')
}

/* ---------- Campanita ---------- */
$('#top').insertAdjacentHTML(
  'beforeend',
  '<button id="campana" aria-label="Notificaciones">🔔</button>',
)

const renderConPerfil = render
render = () => {
  renderConPerfil()
  const n = misAvisos().filter((a) => !a.leido).length
  $('#campana').textContent = '🔔' + (n ? ` ${n}` : '')
}

function abrirAvisos() {
  const lista = misAvisos()
    .filter((a) => existeUsuario(a.de))
    .map((a) => `<p>${a.leido ? '' : '🔵 '}${enlace(a.de)} ${esc(a.texto)}</p>`)
    .join('')
  modal(
    `<h3>Notificaciones</h3>${lista || '<p>Aún no tienes notificaciones.</p>'}`,
  )
  misAvisos().forEach((a) => (a.leido = true))
  save('avisos', avisos)
  render()
}

/* ---------- Editar publicaciones (solo admin) ---------- */
const cardConReacciones = postCard
postCard = (p) => {
  const html = cardConReacciones(p)
  if (session !== ADMIN) return html
  return html.replace(
    '</article>',
    () =>
      `<div class="row"><button data-editar="${p.id}">✏️ Editar publicación</button></div></article>`,
  )
}

function editarPublicacion(id) {
  const p = mine.posts.find((x) => x.id === id)
  if (!p) return
  modal(`
    <h3>Editar publicación</h3>
    <form id="editar">
      <input name="t" value="${esc(p.t)}" aria-label="Título" required maxlength="60">
      <textarea name="d" aria-label="Descripción" maxlength="400" rows="5">${esc(p.d)}</textarea>
      <label>Cambiar imagen o video <input name="file" type="file"></label>
      <label><input name="quitar" type="checkbox" style="width:auto"> Quitar el archivo actual</label>
      <button class="main">Guardar cambios</button>
    </form>`)

  $('#editar').onsubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const datos = new FormData(e.target)
    const file = datos.get('file')
    p.t = datos.get('t')
    p.d = datos.get('d')

    if (file.size || datos.get('quitar')) {
      delete p.img
      delete temp[id]
    }
    if (file.size) {
      temp[id] = {
        url: URL.createObjectURL(file),
        type: file.type,
        name: file.name,
      }
      if (file.type.startsWith('image')) {
        try {
          p.img = await shrink(file)
        } catch (error) {
          // Se verá solo en esta sesión
        }
      }
    }
    save('mine', mine)
    closeModal()
    render()
  }
}

/* ---------- Clics ---------- */
document.addEventListener('click', (e) => {
  const boton = e.target.closest('button')
  if (!boton) return
  const { solicitar, editar } = boton.dataset

  if (boton.id === 'campana') abrirAvisos()
  if (editar && session === ADMIN) editarPublicacion(editar)
  if (solicitar) {
    avisar(solicitar, 'te envió una solicitud de amistad', 'solicitud')
    render()
  }
})

render()
