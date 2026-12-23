/* ========== PUBLICACIONES COMPARTIDAS CON FIRESTORE (se carga al final) ========== */
let nube = null // funciones de Firestore
let db = null
let dejarDeEscuchar = null

// Solo aceptamos enlaces de tu Cloudinary o fotos ya reducidas
const enlaceSeguro = (url) =>
  /^(https:\/\/res\.cloudinary\.com\/i4k0atqz\/[^"'<>\s]+|data:image\/jpeg;base64,[A-Za-z0-9+/=]+)$/.test(
    url || '',
  )
    ? url
    : ''

const limpiar = (p, uid) => ({
  t: String(p.t || '').slice(0, 60),
  d: String(p.d || '').slice(0, 400),
  img: enlaceSeguro(p.img),
  video: enlaceSeguro(p.video),
  autor: uid,
})

// Convierte un documento de Firestore en la publicación que ya entiende la web
function aPublicacion(documento) {
  const x = documento.data()
  let autor = String(x.autorNombre || 'usuario').slice(0, 30)
  if (/[<>"']/.test(autor) || autor in Object.prototype) autor = 'usuario'
  users[autor] ??= { nombre: autor, bio: '', foto: '' }
  const p = { ...limpiar(x), id: documento.id, autor }
  delete temp[p.id]
  conectarVideo(p)
  return p
}

// Sube una sola vez las publicaciones que el admin tenía en su navegador
async function migrar(uid) {
  if (session !== ADMIN || load('migrado', false)) return
  for (const p of mine.posts) {
    await nube.setDoc(nube.doc(db, 'publicaciones', p.id), {
      ...limpiar(p, uid),
      autorNombre: p.autor || session,
      creado: Number(p.id.slice(1)) || Date.now(),
    })
  }
  save('migrado', true)
}

async function conectarNube(cuenta) {
  try {
    nube = await import(SDK + 'firebase-firestore.js')
    db = nube.getFirestore(auth.app)
    await migrar(cuenta.uid)
    dejarDeEscuchar?.()
    const consulta = nube.query(
      nube.collection(db, 'publicaciones'),
      nube.orderBy('creado', 'desc'),
    )
    dejarDeEscuchar = nube.onSnapshot(
      consulta,
      (foto) => {
        mine.posts = foto.docs
          .filter((d) => /^[\w-]+$/.test(d.id))
          .map(aPublicacion)
        save('mine', mine)
        if (view === 'inicio' || view === 'guardados') render()
      },
      () =>
        alertBox(
          'No se pudieron leer las publicaciones. Revisa las reglas de Firestore.',
        ),
    )
  } catch (error) {
    alertBox('No se pudo conectar con Firestore: ' + error.message)
  }
}

const entrarSinNube = entrar
entrar = (cuenta) => {
  entrarSinNube(cuenta)
  if (cuenta && session) conectarNube(cuenta)
  else dejarDeEscuchar?.()
}

/* ---------- Publicar ---------- */
const publicarLocal = publish
publish = async (datos) => {
  if (datos.k !== 'posts') return publicarLocal(datos)
  if (!db)
    return alertBox('Todavía estamos conectando. Intenta en unos segundos.')
  const file = datos.file
  const boton = $('#up button')
  if (file.size && !esFoto(file) && !esVideo(file))
    return alertBox('Solo se pueden publicar imágenes o videos.')

  let url = ''
  if (file.size) {
    url = await subirConAviso(file, boton)
    if (!url) return
  }
  boton.disabled = true
  try {
    await nube.addDoc(nube.collection(db, 'publicaciones'), {
      ...limpiar(
        {
          t: datos.t,
          d: datos.d,
          [file.size && esVideo(file) ? 'video' : 'img']: url,
        },
        auth.currentUser.uid,
      ),
      autorNombre: session,
      creado: Date.now(),
    })
    view = 'inicio'
    render()
  } catch (error) {
    boton.disabled = false
    alertBox('No se pudo publicar. Intenta de nuevo.')
  }
}

/* ---------- Editar y borrar (las reglas solo se lo permiten al admin) ---------- */
editarPublicacion = (id) => {
  const p = mine.posts.find((x) => x.id === id)
  if (!p) return
  modal(`
    <h3>Editar publicación</h3>
    <form id="editar">
      <input name="t" value="${esc(p.t)}" aria-label="Título" required maxlength="60">
      <textarea name="d" aria-label="Descripción" maxlength="400" rows="5">${esc(p.d)}</textarea>
      <label>Cambiar imagen o video <input name="file" type="file" accept="image/*,video/*"></label>
      <label><input name="quitar" type="checkbox" style="width:auto"> Quitar el archivo actual</label>
      <button class="main">Guardar cambios</button>
    </form>`)

  $('#editar').onsubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const form = e.target
    const datos = new FormData(form)
    const file = datos.get('file')
    const cambios = { t: datos.get('t'), d: datos.get('d') }
    if (datos.get('quitar')) Object.assign(cambios, { img: '', video: '' })
    if (file.size) {
      const url = await subirConAviso(file, form.querySelector('button'))
      if (!url) return
      Object.assign(cambios, {
        img: esVideo(file) ? '' : url,
        video: esVideo(file) ? url : '',
      })
    }
    try {
      await nube.updateDoc(nube.doc(db, 'publicaciones', id), cambios)
      closeModal()
    } catch (error) {
      alertBox('No se pudo guardar. ¿Entraste con tu cuenta de admin?')
    }
  }
}

borrarPublicacion = (id) => {
  modal(`<p>¿Borrar esta publicación? No se puede deshacer.</p>
    <div class="row"><button class="main" id="confirmar">Sí, borrar</button></div>`)
  $('#confirmar').onclick = async () => {
    try {
      await nube.deleteDoc(nube.doc(db, 'publicaciones', id))
      closeModal()
    } catch (error) {
      alertBox('No se pudo borrar. ¿Entraste con tu cuenta de admin?')
    }
  }
}
