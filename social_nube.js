/* ========== PERFILES, AMIGOS, MENSAJES Y AVISOS COMPARTIDOS (al final) ========== */
let oyentes = []
let amistades = []
let chats = []
let chatCon = null

const miUid = () => auth.currentUser.uid
const parDe = (u) => [miUid(), users[u].uid].sort().join('_')
const usuarioDe = (uid) => Object.keys(users).find((u) => users[u].uid === uid)

// Reparte las amistades en las listas que la web ya usa
function aplicarAmistades() {
  Object.values(users).forEach((u) =>
    Object.assign(u, { amigos: [], solicitudes: [] }),
  )
  amistades.forEach((a) => {
    const de = usuarioDe(a.de)
    const para = usuarioDe(a.miembros.find((m) => m !== a.de))
    if (!de || !para) return
    if (a.estado === 'aceptada') {
      users[de].amigos.push(para)
      users[para].amigos.push(de)
    } else users[para].solicitudes.push(de)
  })
}

function llenarPerfiles(docs) {
  docs.forEach((d) => {
    const x = d.data()
    const u = nombreSeguro(x.usuario)
    users[u] = {
      uid: d.id,
      nombre: String(x.nombre || u).slice(0, 30),
      bio: String(x.bio || '').slice(0, 160),
      foto: enlaceSeguro(x.foto),
    }
  })
  Object.keys(users).forEach(
    (u) => !users[u].uid && u !== session && delete users[u],
  )
  aplicarAmistades()
}

function pintarHilo() {
  const hilo = $('#hilo')
  if (!hilo || !chatCon || !users[chatCon]) return
  const par = parDe(chatCon)
  hilo.innerHTML =
    chats
      .filter((m) => m.par === par)
      .sort((a, b) => a.creado - b.creado)
      .map(
        (m) =>
          `<p style="text-align:${m.de === miUid() ? 'right' : 'left'}">${esc(m.texto)}</p>`,
      )
      .join('') || '<p>Escribe el primer mensaje.</p>'
  hilo.scrollTop = hilo.scrollHeight
}

function oir(consulta, alRecibir) {
  return nube.onSnapshot(
    consulta,
    (foto) => {
      alRecibir(foto.docs)
      refrescar()
    },
    () => alertBox('No se pudo leer de Firestore. Revisa las reglas nuevas.'),
  )
}

const conectarAnterior = conectarNube
conectarNube = async (cuenta) => {
  await conectarAnterior(cuenta)
  if (!db) return
  const yoRef = nube.doc(db, 'perfiles', cuenta.uid)
  if (!(await nube.getDoc(yoRef)).exists()) {
    const { nombre, bio, foto } = yo()
    await nube.setDoc(yoRef, { usuario: session, nombre, bio, foto })
  }
  const col = (nombre) => nube.collection(db, nombre)
  const mios = (nombre) =>
    nube.query(
      col(nombre),
      nube.where('miembros', 'array-contains', cuenta.uid),
    )
  oyentes.forEach((parar) => parar())
  oyentes = [
    oir(col('perfiles'), llenarPerfiles),
    oir(mios('amistades'), (docs) => {
      amistades = docs.map((d) => d.data())
      aplicarAmistades()
    }),
    oir(mios('mensajes'), (docs) => {
      chats = docs.map((d) => d.data())
      pintarHilo()
    }),
    oir(
      nube.query(col('avisos'), nube.where('para', '==', cuenta.uid)),
      (docs) => {
        avisos[session] = docs
          .map((d) => ({ ...d.data(), id: d.id, de: usuarioDe(d.data().de) }))
          .sort((a, b) => b.creado - a.creado)
          .slice(0, 30)
      },
    ),
  ]
}

/* ---------- Avisos ---------- */
avisar = (para, texto) => {
  const uid = users[para]?.uid
  if (!db || !uid || para === session) return
  nube.addDoc(nube.collection(db, 'avisos'), {
    para: uid,
    de: miUid(),
    texto,
    leido: false,
    creado: Date.now(),
  })
}

const abrirAvisosLocal = abrirAvisos
abrirAvisos = () => {
  const nuevos = misAvisos().filter((a) => !a.leido && a.id)
  abrirAvisosLocal()
  nuevos.forEach((a) =>
    nube.updateDoc(nube.doc(db, 'avisos', a.id), { leido: true }),
  )
}

const comentarEnNube = addComment
addComment = (id, datos) => {
  avisar(autorDe(id), `comentó tu publicación "${tituloDe(id)}"`)
  return comentarEnNube(id, datos)
}

const reaccionarEnNube = reaccionar
reaccionar = (id, emoji) => {
  if (emoji) avisar(autorDe(id), `reaccionó con ${emoji} a "${tituloDe(id)}"`)
  return reaccionarEnNube(id, emoji)
}

/* ---------- Amistades (se atiende antes que la versión local) ---------- */
document.addEventListener(
  'click',
  async (e) => {
    const boton = e.target.closest('button')
    const { solicitar, aceptar: si, rechazar } = boton?.dataset || {}
    const u = solicitar || si || rechazar
    if (!u) return
    e.stopPropagation()
    if (!db || !users[u]?.uid) return
    const ref = nube.doc(db, 'amistades', parDe(u))
    try {
      if (solicitar) {
        await nube.setDoc(ref, {
          miembros: [miUid(), users[u].uid].sort(),
          de: miUid(),
          estado: 'pendiente',
        })
        avisar(u, 'te envió una solicitud de amistad')
      } else if (si) {
        await nube.updateDoc(ref, { estado: 'aceptada' })
        avisar(u, 'aceptó tu solicitud de amistad')
      } else await nube.deleteDoc(ref)
    } catch (error) {
      alertBox('No se pudo completar. Revisa las reglas de Firestore.')
    }
  },
  true,
)

/* ---------- Perfil de otros: sin contador, porque las amistades son privadas ---------- */
const verPerfil = vistas.usuario
vistas.usuario = () =>
  verPerfil().replace(/<p><small>Amigos: \d+<\/small><\/p>/, '')

/* ---------- Guardar mi perfil ---------- */
const conectarPerfilLocal = conectarPerfil
conectarPerfil = () => {
  conectarPerfilLocal()
  const form = $('#perfil')
  if (!form) return
  const guardarLocal = form.onsubmit
  form.onsubmit = async (e) => {
    await guardarLocal(e)
    const { nombre, bio, foto } = yo()
    await nube.setDoc(nube.doc(db, 'perfiles', miUid()), {
      usuario: session,
      nombre,
      bio,
      foto,
    })
  }
}

/* ---------- Chat en vivo ---------- */
abrirChat = (u) => {
  if (!users[u]?.uid || !amigosDe(session).includes(u)) return
  chatCon = u
  modal(`
    <h3>Chat con ${esc(users[u].nombre)}</h3>
    <div id="hilo" style="max-height:45vh;overflow-y:auto"></div>
    <form id="chat">
      <input name="texto" placeholder="Tu mensaje" aria-label="Tu mensaje" autocomplete="off" required maxlength="300">
      <button class="main">Enviar</button>
    </form>`)
  pintarHilo()
  $('#chat').onsubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const campo = e.target.texto
    const texto = campo.value.trim()
    if (!texto) return
    campo.value = ''
    const par = parDe(u)
    try {
      await nube.addDoc(nube.collection(db, 'mensajes'), {
        par,
        miembros: par.split('_'),
        de: miUid(),
        texto,
        creado: Date.now(),
      })
      avisar(u, 'te envió un mensaje')
    } catch (error) {
      alertBox('No se pudo enviar el mensaje.')
    }
  }
}
