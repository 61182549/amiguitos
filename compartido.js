/* ========== COMENTARIOS Y REACCIONES COMPARTIDOS (se carga al final) ========== */
let escuchas = []

const nombreSeguro = (texto) => {
  const n = String(texto || 'usuario').slice(0, 30)
  return /[<>"']/.test(n) || n in Object.prototype ? 'usuario' : n
}

// Vacía un objeto sin reemplazarlo, porque otros archivos ya lo están usando
const vaciar = (objeto) => Object.keys(objeto).forEach((k) => delete objeto[k])

// Redibuja sin borrar lo que alguien está escribiendo
function refrescar() {
  if (!document.activeElement?.matches('#view input, #view textarea')) render()
}

function escuchar(nombre, alRecibir) {
  return nube.onSnapshot(
    nube.collection(db, nombre),
    (foto) => {
      alRecibir(
        foto.docs.map((d) => d.data()).filter((x) => /^[\w-]+$/.test(x.post)),
      )
      refrescar()
    },
    () =>
      alertBox(
        'No se pudo leer "' + nombre + '". Revisa las reglas de Firestore.',
      ),
  )
}

function llenarComentarios(lista) {
  vaciar(notes)
  lista
    .sort((a, b) => a.creado - b.creado)
    .forEach((x) => {
      const u = nombreSeguro(x.autorNombre)
      users[u] ??= { nombre: u, bio: '', foto: '' }
      ;(notes[x.post] ??= []).push({
        u,
        n: u,
        c: String(x.texto).slice(0, 200),
        s: Math.min(5, Math.max(0, Number(x.estrellas) || 0)),
      })
    })
}

function llenarReacciones(lista) {
  vaciar(reacciones)
  lista.forEach((x) => {
    ;(reacciones[x.post] ??= {})[nombreSeguro(x.autorNombre)] = String(
      x.emoji,
    ).slice(0, 16)
  })
}

const conectarPublicaciones = conectarNube
conectarNube = async (cuenta) => {
  await conectarPublicaciones(cuenta)
  if (!db) return
  escuchas.forEach((parar) => parar())
  escuchas = [
    escuchar('comentarios', llenarComentarios),
    escuchar('reacciones', llenarReacciones),
  ]
}

addComment = async (id, datos) => {
  if (!db)
    return alertBox('Todavía estamos conectando. Intenta en unos segundos.')
  document.activeElement?.blur()
  const enVentana = $('#modal').open
  try {
    const envio = nube.addDoc(nube.collection(db, 'comentarios'), {
      post: id,
      autor: auth.currentUser.uid,
      autorNombre: session,
      texto: datos.c,
      estrellas: Number(datos.s) || 0,
      creado: Date.now(),
    })
    if (enVentana) setTimeout(() => openFilm(id))
    await envio
  } catch (error) {
    alertBox('No se pudo enviar el comentario.')
  }
}

reaccionar = async (id, emoji) => {
  if (!db) return
  const ref = nube.doc(db, 'reacciones', `${id}_${auth.currentUser.uid}`)
  try {
    if (emoji)
      await nube.setDoc(ref, {
        post: id,
        autor: auth.currentUser.uid,
        autorNombre: session,
        emoji,
      })
    else await nube.deleteDoc(ref)
  } catch (error) {
    alertBox('No se pudo guardar tu reacción.')
  }
}
