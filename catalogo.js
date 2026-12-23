/* ========== CATÁLOGO COMPARTIDO Y ESTUDIO (se carga al final) ========== */
const UID_ADMIN = 'mTaW9oIcvNVUtrgqj2OvZ5mIgbI3'
const UID_HERMANA = 'PEGA_AQUI_EL_UID_DE_TU_HERMANA'
const CATEGORIAS = ['Películas', 'Series', 'Próximamente']
let pararCatalogo = null

const esEditor = () =>
  [UID_ADMIN, uDHwBjKC0xME5fW9OcoN41eJqtv1].includes(auth?.currentUser?.uid)
const corto = (v, n) => String(v || '').slice(0, n)

const ficha = (x) => ({
  t: corto(x.t, 60),
  d: corto(x.d, 400),
  k: CATEGORIAS.includes(x.k) ? x.k : 'Películas',
  g: corto(x.g || 'Original', 30),
  y: Number(x.y) || new Date().getFullYear(),
  cast: corto(x.cast || 'Por anunciar', 120),
  e: corto(x.e || '🎬', 4).replace(/[<>"'&]/g, ''),
  img: enlaceSeguro(x.img),
  video: enlaceSeguro(x.video),
})

/* ---------- Leer el catálogo ---------- */
const conectarSinCatalogo = conectarNube
conectarNube = async (cuenta) => {
  await conectarSinCatalogo(cuenta)
  if (!db) return
  const coleccion = nube.collection(db, 'catalogo')
  // La primera vez, el admin sube las películas que ya se veían
  if (cuenta.uid === UID_ADMIN && (await nube.getDocs(coleccion)).empty) {
    for (const f of all('films')) {
      await nube.setDoc(nube.doc(db, 'catalogo', f.id), {
        ...ficha(f),
        creado: Date.now(),
      })
    }
  }
  pararCatalogo?.()
  pararCatalogo = nube.onSnapshot(
    coleccion,
    (foto) => {
      base.films = []
      mine.films = foto.docs
        .filter((d) => /^[\w-]+$/.test(d.id))
        .sort((a, b) => b.data().creado - a.data().creado)
        .map((d) => {
          const f = { ...ficha(d.data()), id: d.id, r: 0 }
          delete temp[f.id]
          conectarVideo(f)
          return f
        })
      save('mine', mine)
      refrescar()
    },
    () =>
      alertBox('No se pudo leer el catálogo. Revisa las reglas de Firestore.'),
  )
}

// No redibujar mientras se llena el formulario del Estudio
refrescar = () => {
  if (
    view !== 'estudio' &&
    !document.activeElement?.matches('#view input, #view textarea')
  )
    render()
}

/* ---------- Inicio: anuncios sacados del catálogo ---------- */
vistas.inicio = () => {
  const peliculas = all('films')
  const estreno = peliculas.find((f) => f.k !== 'Próximamente')
  const proximos = peliculas.filter((f) => f.k === 'Próximamente')
  return `
    <section class="box hero">
      <small>Bienvenido a Amiguitos</small>
      <h1>Crea.<br>Imagina.<br><span>Estrena.</span></h1>
      <p>Productora de historias hechas entre amigos, para verse entre amigos.</p>
      <div class="row"><button class="main" data-go="catalogo">Ver catálogo</button><button id="join">Unirme a la comunidad</button></div>
    </section>
    <div class="inicio">
      <div class="feed" id="feed">
        <h2>Novedades</h2>
        <button class="main" data-go="estudio">+ Nueva publicación</button>
        ${all('posts').map(postCard).join('') || '<p>Aún no hay publicaciones.</p>'}
      </div>
      <div class="anuncios">
        ${estreno ? `<section class="box"><small>Estreno destacado</small>${media({ ...estreno, id: '' })}<h3>${esc(estreno.t)}</h3><div class="row"><button class="main" data-film="${estreno.id}">Ver avance</button></div></section>` : ''}
        <section class="box">
          <h3 style="font-size:14px">Próximos estrenos</h3>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px">
            ${proximos.map((f) => `<div>${media({ ...f, id: '' })}<b>${esc(f.t)}</b><br><button data-film="${f.id}">Ver</button></div>`).join('') || '<small>Nada anunciado todavía.</small>'}
          </div>
        </section>
      </div>
    </div>`
}

/* ---------- Catálogo: agregar, editar y borrar ---------- */
const catalogoAnterior = vistas.catalogo
vistas.catalogo = () =>
  catalogoAnterior().replace(
    '<div class="grid">',
    () =>
      (esEditor()
        ? '<div class="row"><button class="main" data-nueva="1">+ Agregar película o serie</button></div>'
        : '') + '<div class="grid">',
  )

const tarjetaFilm = filmCard
filmCard = (f) => {
  const botones =
    (esEditor() ? `<button data-editarfilm="${f.id}">✏️ Editar</button>` : '') +
    (auth?.currentUser?.uid === UID_ADMIN
      ? `<button data-borrarfilm="${f.id}">🗑️</button>`
      : '')
  return tarjetaFilm(f).replace(
    '</article>',
    () => `<div class="row">${botones}</div></article>`,
  )
}

const abrirFilmAnterior = openFilm
openFilm = (id) => {
  abrirFilmAnterior(id)
  if (!temp[id])
    document
      .querySelectorAll('#modal video, #vfile, #vfile + small')
      .forEach((x) => x.remove())
}

function formularioCatalogo(id) {
  const f = all('films').find((x) => x.id === id) || {
    k: CATEGORIAS.includes(filter) ? filter : 'Películas',
  }
  const campo = (nombre, texto, valor, max) =>
    `<input name="${nombre}" value="${esc(valor || '')}" placeholder="${texto}" aria-label="${texto}" maxlength="${max}" ${nombre === 't' ? 'required' : ''}>`
  modal(`
    <h3>${id ? 'Editar' : 'Agregar al catálogo'}</h3>
    <form id="ficha">
      ${campo('t', 'Nombre', f.t, 60)}
      <select name="k" aria-label="Categoría">${CATEGORIAS.map((c) => `<option ${c === f.k ? 'selected' : ''}>${c}</option>`).join('')}</select>
      <textarea name="d" aria-label="Descripción" placeholder="Descripción" maxlength="400" rows="4">${esc(f.d || '')}</textarea>
      ${campo('g', 'Género', f.g, 30)}
      ${campo('y', 'Año', f.y, 4)}
      ${campo('cast', 'Reparto', f.cast, 120)}
      <label>Portada <input name="portada" type="file" accept="image/*"></label>
      <label>Video o avance <input name="clip" type="file" accept="video/*"></label>
      <button class="main">Guardar</button>
    </form>`)

  $('#ficha').onsubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const form = e.target
    const { portada, clip, ...texto } = Object.fromEntries(new FormData(form))
    const datos = { ...f, ...texto }
    const boton = form.querySelector('button')
    if (portada.size && !(datos.img = await subirConAviso(portada, boton)))
      return
    if (clip.size && !(datos.video = await subirConAviso(clip, boton))) return
    await guardarFicha(id, datos)
  }
}

async function guardarFicha(id, datos) {
  try {
    if (id) await nube.updateDoc(nube.doc(db, 'catalogo', id), ficha(datos))
    else
      await nube.addDoc(nube.collection(db, 'catalogo'), {
        ...ficha(datos),
        creado: Date.now(),
      })
    closeModal()
    return true
  } catch (error) {
    alertBox(
      'No se pudo guardar. Revisa que tu cuenta tenga permiso en las reglas.',
    )
    return false
  }
}

/* ---------- Estudio ---------- */
vistas.estudio = () => `
  <section class="box" style="max-width:560px">
    <h2>Panel de estudio</h2>
    <form id="up">
      <select name="k" aria-label="¿Qué vas a publicar?">
        <option value="posts">Publicación</option>
        ${esEditor() ? '<option value="Películas">Película</option><option value="Series">Serie</option><option value="Próximamente">Próximamente</option><option value="shop">Producto de tienda</option>' : ''}
      </select>
      <input name="t" placeholder="Título" required maxlength="60">
      <textarea name="d" placeholder="Descripción" maxlength="400"></textarea>
      <input name="price" type="number" min="0" step="0.1" placeholder="Precio en soles (solo producto)">
      <input name="file" type="file" accept="image/*,video/*" aria-label="Imagen o video">
      <button class="main">Publicar</button>
    </form>
  </section>`

const publicarSinCatalogo = publish
publish = async (datos) => {
  if (!CATEGORIAS.includes(datos.k)) return publicarSinCatalogo(datos)
  if (!db)
    return alertBox('Todavía estamos conectando. Intenta en unos segundos.')
  const nueva = { t: datos.t, d: datos.d, k: datos.k }
  if (datos.file.size) {
    const url = await subirConAviso(datos.file, $('#up button'))
    if (!url) return
    nueva[esVideo(datos.file) ? 'video' : 'img'] = url
  }
  if (await guardarFicha(null, nueva)) {
    view = 'catalogo'
    filter = datos.k
    render()
  }
}

/* ---------- Clics ---------- */
document.addEventListener('click', (e) => {
  const boton = e.target.closest('button')
  if (!boton) return
  const { nueva, editarfilm, borrarfilm } = boton.dataset
  if (nueva) formularioCatalogo()
  if (editarfilm) formularioCatalogo(editarfilm)
  if (borrarfilm) {
    modal(
      '<p>¿Borrar del catálogo? No se puede deshacer.</p><div class="row"><button class="main" id="siborrar">Sí, borrar</button></div>',
    )
    $('#siborrar').onclick = async () => {
      await nube.deleteDoc(nube.doc(db, 'catalogo', borrarfilm))
      closeModal()
    }
  }
})
