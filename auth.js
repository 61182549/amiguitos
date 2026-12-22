/* ========== LOGIN Y PERFIL (se carga después de script.js) ========== */
const users = load('users', {}) // { usuario: { clave, nombre, bio, foto } }
let session = load('session', null)
let registrando = false
const yo = () => users[session]

document.head.insertAdjacentHTML(
  'beforeend',
  `<style>
#login{position:fixed;inset:0;z-index:50;background:var(--bg);display:grid;grid-template-columns:minmax(340px,42%) 1fr;overflow:auto}
#login[hidden]{display:none}
.panel{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:22px;padding:40px 24px;background:var(--p)}
.panel form{width:min(380px,100%);gap:20px;margin:0}
.panel input,.panel button{border-radius:30px;padding:15px 22px}
.panel input{border:2px solid var(--v)}
.icono{width:110px;height:110px;border-radius:50%;display:grid;place-items:center;font-size:50px;background:linear-gradient(135deg,#9333ea,#2563eb)}
.saludo{display:grid;place-items:center;text-align:center;padding:40px;min-height:260px;background:radial-gradient(ellipse 90% 35% at 20% 25%,#a78bfa99,transparent 70%),radial-gradient(ellipse 100% 30% at 80% 70%,#38bdf877,transparent 70%),radial-gradient(ellipse 70% 60% at 60% 40%,#7c3aed,transparent 75%),#1e1248}
.saludo h1{font-size:clamp(28px,4vw,56px);animation:flotar 4s ease-in-out infinite}
@keyframes flotar{0%,100%{transform:translateY(0);text-shadow:0 0 10px var(--v)}50%{transform:translateY(-18px);text-shadow:0 0 18px var(--c),0 0 45px var(--v)}}
@media(max-width:800px){#login{grid-template-columns:1fr;align-content:start}.saludo{order:-1}}
@media(prefers-reduced-motion:reduce){.saludo h1{animation:none;text-shadow:0 0 18px var(--c)}}
.avatar{width:96px;height:96px;border-radius:50%;object-fit:cover;border:2px solid var(--c);display:grid;place-items:center;font-size:40px}
</style>`,
)
document.body.insertAdjacentHTML('beforeend', '<div id="login"></div>')

// No guardamos la clave tal cual, sino su "huella" (hash)
async function huella(texto) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(texto),
  )
  return [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

/* ---------- Pantalla de ingreso ---------- */
function pintarLogin(error = '') {
  const caja = $('#login')
  caja.hidden = Boolean(yo())
  document.querySelector('header').inert = document.querySelector(
    '.wrap',
  ).inert = !yo()
  if (yo()) return

  caja.innerHTML = `
    <section class="panel">
      <div class="logo" style="margin:0"><b>✕</b> Amiguitos</div>
      <div class="icono">👤</div>
      <h2>${registrando ? 'Crear cuenta' : 'Ingresar'}</h2>
      <form>
        <input name="usuario" placeholder="Usuario" aria-label="Usuario" required minlength="3" maxlength="20">
        <input name="clave" type="password" placeholder="Clave (mínimo 4)" aria-label="Clave" required minlength="4">
        <button class="main">${registrando ? 'Crear cuenta' : 'Entrar'}</button>
      </form>
      <div style="color:#f87171" role="alert">${error}</div>
      <button id="cambiar">${registrando ? 'Ya tengo cuenta' : 'Crear una cuenta'}</button>
    </section>
    <section class="saludo">
      <h1>Bienvenidos,<br>entra para ser<br>un amiguito más</h1>
    </section>`

  $('#cambiar').onclick = () => {
    registrando = !registrando
    pintarLogin()
  }

  caja.querySelector('form').onsubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation() // para que script.js no lo tome como publicación
    const datos = new FormData(e.target)
    const usuario = datos.get('usuario').trim().toLowerCase()
    const clave = await huella(datos.get('clave'))
    const existe = Object.hasOwn(users, usuario)

    if (registrando) {
      if (usuario.length < 3)
        return pintarLogin('El usuario necesita 3 letras o más.')
      if (existe) return pintarLogin('Ese usuario ya existe.')
      users[usuario] = { clave, nombre: usuario, bio: '', foto: '' }
      save('users', users)
    } else if (!existe || users[usuario].clave !== clave) {
      return pintarLogin('Usuario o clave incorrectos.')
    }

    session = usuario
    save('session', session)
    view = 'inicio'
    render()
    pintarLogin()
  }
}

/* ---------- Mi perfil ---------- */
const avatar = (u) =>
  u.foto
    ? `<img class="avatar" src="${u.foto}" alt="Foto de perfil">`
    : '<div class="avatar">🙂</div>'

vistas.perfil = () => {
  const u = yo()
  // El formulario se conecta después de dibujarse
  setTimeout(conectarPerfil)
  return `
    <section class="box" style="max-width:480px">
      <h2>Mi perfil</h2>
      <div class="row">${avatar(u)}<div><b>${esc(u.nombre)}</b><br><small>@${esc(session)}</small></div></div>
      <form id="perfil">
        <input name="nombre" value="${esc(u.nombre)}" placeholder="Nombre" required maxlength="30">
        <textarea name="bio" placeholder="Sobre mí" maxlength="160">${esc(u.bio)}</textarea>
        <label>Foto de perfil <input name="foto" type="file" accept="image/*"></label>
        <button class="main">Guardar cambios</button>
      </form>
      <div class="row"><button id="salir">Cerrar sesión</button></div>
    </section>`
}

function conectarPerfil() {
  $('#perfil').onsubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const datos = new FormData(e.target)
    const u = yo()
    u.nombre = datos.get('nombre').trim() || u.nombre
    u.bio = datos.get('bio')
    const foto = datos.get('foto')
    if (foto.size) {
      try {
        u.foto = await shrink(foto)
      } catch (error) {
        alertBox('No pude leer esa imagen. Prueba con un JPG o PNG.')
      }
    }
    save('users', users)
    render()
  }

  $('#salir').onclick = () => {
    session = null
    registrando = false
    save('session', session)
    pintarLogin()
  }
}

/* ---------- Autor en las publicaciones ---------- */
const publicarOriginal = publish
publish = async (datos) => {
  await publicarOriginal(datos)
  mine[datos.k][0].autor = session
  save('mine', mine)
  render()
}

const tarjetaOriginal = postCard
postCard = (p) => {
  const u = users[p.autor]
  const html = tarjetaOriginal(p)
  return u
    ? html.replace(
        '<h3>',
        () => `<small>Publicado por ${esc(u.nombre)}</small><h3>`,
      )
    : html
}

/* ---------- Botones del menú y arranque ---------- */
$('#top').insertAdjacentHTML(
  'beforeend',
  '<button data-go="perfil">Mi perfil</button>',
)
$('#side').insertAdjacentHTML(
  'beforeend',
  '<button data-go="perfil"><i>👤</i>Perfil</button>',
)
render()
pintarLogin()
