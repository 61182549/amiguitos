/* ========== SUBIDA A CLOUDINARY (se carga al final) ========== */
const CLOUD = 'i4k0atqz'
const PRESET = 'amiguitos_preset'
const MAXIMO = 100 * 1024 * 1024 // 100 MB

async function subir(file) {
  if (file.size > MAXIMO)
    throw new Error(
      'El archivo pesa más de 100 MB. Comprímelo y vuelve a intentar.',
    )
  const datos = new FormData()
  datos.append('file', file)
  datos.append('upload_preset', PRESET)
  const respuesta = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD}/auto/upload`,
    { method: 'POST', body: datos },
  )
  const json = await respuesta.json()
  if (!respuesta.ok)
    throw new Error(json.error?.message || 'No se pudo subir el archivo.')
  return json.secure_url
}

const esFoto = (file) => file.type.startsWith('image')
const esVideo = (file) => file.type.startsWith('video')

// Deja listo para reproducir un video guardado
function conectarVideo(item) {
  if (item.video)
    temp[item.id] = { url: item.video, type: 'video/mp4', name: item.t }
}

// Sube el archivo y devuelve su enlace. Muestra el avance en el botón.
async function subirConAviso(file, boton) {
  const texto = boton.textContent
  boton.disabled = true
  boton.textContent = 'Subiendo… no cierres la página'
  try {
    return await subir(file)
  } catch (error) {
    alertBox(error.message)
    return null
  } finally {
    boton.disabled = false
    boton.textContent = texto
  }
}

function guardarEnlace(item, file, url) {
  if (esVideo(file)) item.video = url
  else item.img = url
  conectarVideo(item)
  save('mine', mine)
  render()
}

/* ---------- Al publicar ---------- */
const publicarSinNube = publish
publish = async (datos) => {
  const file = datos.file
  if (!file.size || !(esFoto(file) || esVideo(file)))
    return publicarSinNube(datos)

  const url = await subirConAviso(file, $('#up button'))
  if (!url) return // si falla, no se publica y puedes reintentar

  await publicarSinNube({ ...datos, file: { size: 0 } })
  guardarEnlace(mine[datos.k][0], file, url)
}

/* ---------- Al editar ---------- */
const editarSinNube = editarPublicacion
editarPublicacion = (id) => {
  editarSinNube(id)
  const form = $('#editar')
  if (!form) return
  const guardarCambios = form.onsubmit

  form.onsubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const datos = new FormData(form)
    const file = datos.get('file')
    const media = file.size && (esFoto(file) || esVideo(file))
    let url = null
    if (media) {
      url = await subirConAviso(file, form.querySelector('button'))
      if (!url) return
    }
    const p = mine.posts.find((x) => x.id === id)
    if (file.size || datos.get('quitar')) delete p.video
    await guardarCambios(e)
    if (url) guardarEnlace(p, file, url)
  }
}

/* ---------- Arranque ---------- */
;[...mine.posts, ...mine.films, ...mine.shop].forEach(conectarVideo)
render()
