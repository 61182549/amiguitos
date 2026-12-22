/* ========== ADMIN, COMENTARIOS, PERFILES Y AMIGOS (se carga después de auth.js) ========== */
const ADMIN = 'dani' // tu usuario, en minúsculas
let verUsuario = null

const existeUsuario = (u) => Object.hasOwn(users, u)
const amigosDe = (u) => (users[u].amigos ??= [])
const solicitudesDe = (u) => (users[u].solicitudes ??= []) // las que recibió

// Nombre clicable que lleva al perfil
const enlace = (u) =>
  `<button data-user="${esc(u)}" style="padding:2px 8px;color:var(--c)">${esc(users[u].nombre)}${u === ADMIN ? ' ⭐' : ''}</button>`

/* ---------- Comentarios con nombre ---------- */
comments = (id) =>
  (notes[id] || [])
    .map(
      (n) =>
        `<p>${existeUsuario(n.u) ? enlace(n.u) : `<b>${esc(n.n)}</b>`} ${'★'.repeat(n.s || 0)} ${esc(n.c)}</p>`,
    )
    .join('') || '<small>Sé el primero en comentar.</small>'

const formOriginal = commentForm
commentForm = (id, conEstrellas) =>
  formOriginal(id, conEstrellas).replace(/<input name="n"[^>]*>/, '') // el nombre sale de tu cuenta

const comentarOriginal = addComment
addComment = (id, datos) => {
  comentarOriginal(id, { ...datos, n: yo().nombre })
  notes[id].at(-1).u = session
  save('notes', notes)
  $('#modal').open ? openFilm(id) : render()
}

/* ---------- Publicaciones: autor clicable y borrar (solo admin) ---------- */
const cardConAutor = postCard
postCard = (p) => {
  let html = cardConAutor(p)
  if (existeUsuario(p.autor)) {
    html = html.replace(
      `Publicado por ${esc(users[p.autor].nombre)}`,
      () => 'Publicado por ' + enlace(p.autor),
    )
  }
  if (session === ADMIN) {
    html = html.replace(
      '</article>',
      () =>
        `<div class="row"><button data-borrar="${p.id}">🗑️ Borrar publicación</button></div></article>`,
    )
  }
  return html
}

function borrarPublicacion(id) {
  modal(`<p>¿Borrar esta publicación? No se puede deshacer.</p>
    <div class="row"><button class="main" id="confirmar">Sí, borrar</button></div>`)
  $('#confirmar').onclick = () => {
    mine.posts = mine.posts.filter((p) => p.id !== id)
    delete notes[id]
    delete likes[id]
    save('mine', mine)
    save('notes', notes)
    save('likes', likes)
    closeModal()
    render()
  }
}

/* ---------- Amistades ---------- */
function botonAmistad(u) {
  if (amigosDe(session).includes(u)) return '<b>✔ Son amigos</b>'
  if (solicitudesDe(u).includes(session)) return '<b>Solicitud enviada</b>'
  if (solicitudesDe(session).includes(u))
    return `<button class="main" data-aceptar="${esc(u)}">Aceptar solicitud</button>`
  return `<button class="main" data-solicitar="${esc(u)}">Enviar solicitud de amistad</button>`
}

function aceptar(u) {
  amigosDe(session).push(u)
  amigosDe(u).push(session)
  users[session].solicitudes = solicitudesDe(session).filter((x) => x !== u)
}

/* ---------- Perfiles ---------- */
vistas.usuario = () => {
  const u = users[verUsuario]
  return `
    <section class="box" style="max-width:480px">
      <div class="row">${avatar(u)}<div><h2>${esc(u.nombre)}</h2><small>@${esc(verUsuario)}</small></div></div>
      <p>${esc(u.bio) || 'Sin descripción todavía.'}</p>
      <div class="row">${botonAmistad(verUsuario)}</div>
      <p><small>Amigos: ${amigosDe(verUsuario).length}</small></p>
    </section>`
}

const miPerfil = vistas.perfil
vistas.perfil = () => {
  const pendientes = solicitudesDe(session)
    .map(
      (u) =>
        `<p>${enlace(u)} <button data-aceptar="${esc(u)}">Aceptar</button> <button data-rechazar="${esc(u)}">Rechazar</button></p>`,
    )
    .join('')
  const amigos = amigosDe(session).map(enlace).join(' ')
  return (
    miPerfil() +
    `
    <section class="box" style="max-width:480px;margin-top:14px">
      <h3>Solicitudes</h3>${pendientes || '<small>No tienes solicitudes.</small>'}
      <h3 style="margin-top:14px">Mis amigos</h3>${amigos || '<small>Aún no tienes amigos agregados.</small>'}
    </section>`
  )
}

// Contador de solicitudes junto a "Mi perfil"
const renderOriginal = render
render = () => {
  renderOriginal()
  const n = yo() ? solicitudesDe(session).length : 0
  $('#top [data-go="perfil"]').textContent = 'Mi perfil' + (n ? ` (${n})` : '')
}

/* ---------- Clics ---------- */
document.addEventListener('click', (e) => {
  const boton = e.target.closest('button')
  if (!boton) return
  const { user, borrar, solicitar, aceptar: si, rechazar } = boton.dataset

  if (user) {
    if ($('#modal').open) closeModal()
    verUsuario = user
    view = user === session ? 'perfil' : 'usuario'
    render()
    scrollTo(0, 0)
  }
  if (borrar && session === ADMIN) borrarPublicacion(borrar)
  if (solicitar && !solicitudesDe(solicitar).includes(session))
    solicitudesDe(solicitar).push(session)
  if (si) aceptar(si)
  if (rechazar)
    users[session].solicitudes = solicitudesDe(session).filter(
      (x) => x !== rechazar,
    )
  if (solicitar || si || rechazar) {
    save('users', users)
    render()
  }
})

render()
