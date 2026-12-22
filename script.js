/* ========== 1. UTILIDADES ========== */
const $ = (selector) => document.querySelector(selector)

// Evita que el texto del usuario se ejecute como HTML
const esc = (texto) =>
  String(texto).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')

function load(clave, porDefecto) {
  try {
    return JSON.parse(localStorage.getItem('am_' + clave)) ?? porDefecto
  } catch (error) {
    return porDefecto
  }
}

function save(clave, valor) {
  try {
    localStorage.setItem('am_' + clave, JSON.stringify(valor))
  } catch (error) {
    alertBox('No hay espacio: esto se perderá al recargar.')
  }
}

/* ========== 2. DATOS DE EJEMPLO ========== */
const base = {
  posts: [],
  films: [
    {
      id: 'f1',
      e: '🎭',
      t: 'La Última Función',
      k: 'Películas',
      y: 2026,
      g: 'Drama',
      r: 4.8,
      d: 'Un teatro a punto de cerrar prepara su última obra.',
      cast: 'Lucía Vega, Marco Ríos',
    },
    {
      id: 'f2',
      e: '💻',
      t: 'Código Lima',
      k: 'Series',
      y: 2026,
      g: 'Thriller',
      r: 4.9,
      d: 'Un estudiante descubre un mensaje oculto en la red de la ciudad.',
      cast: 'Diego Paz, Ana Soto',
    },
    {
      id: 'f3',
      e: '🤖',
      t: 'Tornillo',
      k: 'Películas',
      y: 2025,
      g: 'Animación',
      r: 4.7,
      d: 'Un robot de madera busca a quien lo construyó.',
      cast: 'Voces de Rita Luna',
    },
    {
      id: 'f4',
      e: '🌊',
      t: 'Puerto Niebla',
      k: 'Próximamente',
      y: 2027,
      g: 'Misterio',
      r: 0,
      d: 'Algo regresa con la marea a un puerto del sur.',
      cast: 'Por anunciar',
    },
  ],
  shop: [
    { id: 's1', e: '🖼️', t: 'Póster oficial', price: 35 },
    { id: 's2', e: '👕', t: 'Camiseta Amiguitos', price: 59 },
    { id: 's3', e: '📜', t: 'Guion impreso', price: 45 },
  ],
}

const proximos = [
  ['🌊', 'Puerto Niebla', '2027'],
  ['🚀', 'Orbita 9', 'En rodaje'],
  ['👻', 'El Piso 13', 'En guion'],
  ['🐱', 'Charlie, el gato', 'En diseño'],
]

const estadisticas = [
  ['🎬', '+15', 'Producciones'],
  ['👥', '+8K', 'Comunidad'],
  ['🎞️', '+120', 'Cortos y escenas'],
  ['⭐', '4.9', 'Calificación'],
]

const paginas = [
  ['inicio', '🏠', 'Inicio'],
  ['catalogo', '🎞️', 'Catálogo'],
  ['tienda', '🛍️', 'Tienda'],
  ['estudio', '🎛️', 'Estudio'],
]

/* ========== 3. ESTADO DE LA APP ========== */
const mine = load('mine', { posts: [], films: [], shop: [] }) // lo que publicas tú
const likes = load('likes', {})
const notes = load('notes', {}) // comentarios y reseñas
let cart = load('cart', [])
let view = 'inicio'
let filter = 'Todos'
const temp = {} // archivos pesados: solo duran esta sesión

const all = (tipo) => [...mine[tipo], ...base[tipo]]
const findFilm = (id) => all('films').find((f) => f.id === id)
const cartItems = () =>
  cart.map((id) => all('shop').find((s) => s.id === id)).filter(Boolean)
const soles = (n) => 'S/ ' + Number(n).toFixed(2)

/* ========== 4. PIEZAS REUTILIZABLES ========== */
function media(item, wide) {
  const file = temp[item.id]
  if (file && file.type.startsWith('video')) {
    return `<video src="${file.url}" controls></video>`
  }

  const src = file && file.type.startsWith('image') ? file.url : item.img
  const imagen = src
    ? `<img src="${src}" alt="${esc(item.t)}">`
    : item.e || '🎬'
  const adjunto =
    file && !src
      ? `<a href="${file.url}" download="${esc(file.name)}" style="color:var(--c)">📎 ${esc(file.name)}</a>`
      : ''

  return `<div class="poster ${wide ? 'wide' : ''}">${imagen}</div>${adjunto}`
}

function comments(id) {
  const lista = (notes[id] || [])
    .map((n) => `<p><b>${esc(n.n)}</b> ${'★'.repeat(n.s || 0)} ${esc(n.c)}</p>`)
    .join('')
  return lista || '<small>Sé el primero en comentar.</small>'
}

function commentForm(id, conEstrellas) {
  const estrellas = conEstrellas
    ? `<select name="s" aria-label="Estrellas">
         ${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${'★'.repeat(n)}</option>`).join('')}
       </select>`
    : ''

  return `
    <form data-note="${id}">
      <input name="n" placeholder="Tu nombre" required maxlength="30">
      ${estrellas}
      <input name="c" placeholder="Escribe un comentario" required maxlength="200">
      <button>Comentar</button>
    </form>`
}

function filmCard(f) {
  const esVideo = temp[f.id]?.type.startsWith('video')
  return `
    <article class="box">
      ${media({ ...f, id: esVideo ? '' : f.id })}
      <h3 style="font-size:14px;margin:10px 0 4px">${esc(f.t)}</h3>
      <small>${f.y} · ${esc(f.g)} · ⭐ ${f.r || '—'}</small>
      <div class="row"><button data-film="${f.id}">Ver detalle</button></div>
    </article>`
}

function postCard(p) {
  return `
    <article class="box">
      <h3>${esc(p.t)}</h3>
      <p>${esc(p.d)}</p>
      ${media(p, true)}
      <div class="row">
        <button data-like="${p.id}" class="${likes[p.id] ? 'on' : ''}">♥ Me gusta ${likes[p.id] ? 1 : 0}</button>
      </div>
      ${comments(p.id)}
      ${commentForm(p.id)}
    </article>`
}

function productCard(s) {
  return `
    <article class="box">
      ${media(s)}
      <h3 style="font-size:14px">${esc(s.t)}</h3>
      <p>${soles(s.price)}</p>
      <button class="main" data-add="${s.id}">Agregar al carrito</button>
    </article>`
}

/* ========== 5. VISTAS ========== */
function vistaInicio() {
  const estreno = findFilm('f2');
  return `
    <section class="box hero">
      <small>Bienvenido a Amiguitos</small>
      <h1>Crea.<br>Imagina.<br><span>Estrena.</span></h1>
      <p>Productora de historias hechas entre amigos, para verse entre amigos.</p>
      <div class="row">
        <button class="main" data-go="catalogo">Ver catálogo</button>
        <button id="join">Unirme a la comunidad</button>
      </div>
    </section>

    <div class="inicio">
      <div class="feed" id="feed">
        <h2>Novedades</h2>
        <button class="main" data-go="estudio">+ Nueva publicación</button>
        ${all('posts').map(postCard).join('') || '<p>Aún no hay publicaciones. ¡Crea la primera!</p>'}
      </div>

      <div class="anuncios">
        <section class="box">
          <small>Estreno destacado</small>
          ${media(estreno)}
          <h3>${estreno.t}</h3>
          <div class="row"><button class="main" data-film="f2">Ver avance</button></div>
        </section>
        <section class="box">
          <h3 style="font-size:14px">Próximos estrenos</h3>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px">
            ${proximos.map(([icono, titulo, estado]) => `
              <div>
                <div class="poster">${icono}</div>
                <b>${titulo}</b><br><small>${estado}</small>
              </div>`).join('')}
          </div>
        </section>
      </div>
    </div>`;
}

function vistaCatalogo() {
  const busqueda = $('#q').value.toLowerCase()
  const lista = all('films').filter(
    (f) =>
      (filter === 'Todos' || f.k === filter) &&
      f.t.toLowerCase().includes(busqueda),
  )
  const botones = ['Todos', 'Películas', 'Series', 'Próximamente']
    .map(
      (x) =>
        `<button data-filter="${x}" class="${x === filter ? 'on' : ''}">${x}</button>`,
    )
    .join('')

  return `
    <h2>Catálogo</h2>
    <div class="row">${botones}</div>
    <div class="grid">
      ${lista.map(filmCard).join('') || '<p>No hay resultados. Prueba con otro nombre o filtro.</p>'}
    </div>`
}

function vistaTienda() {
  return `
    <h2>Tienda oficial</h2>
    <div class="grid">${all('shop').map(productCard).join('')}</div>`
}

function vistaEstudio() {
  return `
    <section class="box" style="max-width:560px">
      <h2>Panel de estudio</h2>
      <form id="up">
        <select name="k" aria-label="Destino">
          <option value="posts">Publicación en Inicio</option>
          <option value="films">Nueva película o serie</option>
          <option value="shop">Producto de tienda</option>
        </select>
        <input name="t" placeholder="Título" required maxlength="60">
        <textarea name="d" placeholder="Descripción" maxlength="400"></textarea>
        <select name="cat" aria-label="Categoría (solo catálogo)">
          <option>Películas</option>
          <option>Series</option>
          <option>Próximamente</option>
        </select>
        <input name="price" type="number" min="0" step="0.1" placeholder="Precio en soles (solo tienda)">
        <input name="file" type="file" aria-label="Archivo">
        <small>Las imágenes se guardan reducidas. Videos y otros archivos duran hasta que recargues.</small>
        <button class="main">Publicar</button>
      </form>
    </section>`
}

const vistas = {
  inicio: vistaInicio,
  catalogo: vistaCatalogo,
  tienda: vistaTienda,
  estudio: vistaEstudio,
}

function render() {
  $('#view').innerHTML = vistas[view]()
  document
    .querySelectorAll('[data-go]')
    .forEach((b) => b.classList.toggle('on', b.dataset.go === view))
  $('#count').textContent = cart.length
}

/* ========== 6. VENTANAS EMERGENTES ========== */
function modal(html) {
  const ventana = $('#modal')
  ventana.innerHTML =
    html + '<div class="row"><button data-close>Cerrar</button></div>'
  if (!ventana.open) ventana.showModal()
}

function closeModal() {
  $('#modal').close()
  $('#modal').innerHTML = ''
}

function alertBox(texto) {
  modal(`<p>${esc(texto)}</p>`)
}

function openFilm(id) {
  const f = findFilm(id)
  const reproductor = temp[id]?.type.startsWith('video')
    ? media(f)
    : `<video controls></video>
       <input id="vfile" type="file" accept="video/*" aria-label="Cargar avance">
       <small>Carga un video de tu PC para probar el reproductor.</small>`

  modal(`
    <h2>${esc(f.t)}</h2>
    ${reproductor}
    <p>${esc(f.d)}</p>
    <p><small>Reparto: ${esc(f.cast)}</small></p>
    <h3>Reseñas</h3>
    ${comments(id)}
    ${commentForm(id, true)}`)

  $('#vfile')?.addEventListener('change', (e) => {
    const file = e.target.files[0]
    if (!file) return
    temp[id] = {
      url: URL.createObjectURL(file),
      type: file.type,
      name: file.name,
    }
    openFilm(id)
  })
}

function openCart() {
  const items = cartItems()
  const lineas = items
    .map((i) => `<p>${esc(i.t)}: ${soles(i.price)}</p>`)
    .join('')
  const total = items.reduce((suma, i) => suma + Number(i.price), 0)

  modal(`
    <h3>Tu carrito</h3>
    ${lineas || '<p>Está vacío.</p>'}
    <p><b>Total: ${soles(total)}</b></p>
    ${items.length ? '<button id="empty">Vaciar carrito</button>' : ''}`)
}

/* ========== 7. PUBLICAR Y COMENTAR ========== */
// Reduce una imagen para que quepa en localStorage
function shrink(file) {
  return new Promise((ok, fallo) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const escala = Math.min(1, 600 / Math.max(img.width, img.height))
      canvas.width = img.width * escala
      canvas.height = img.height * escala
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      ok(canvas.toDataURL('image/jpeg', 0.75))
    }
    img.onerror = fallo
    img.src = URL.createObjectURL(file)
  })
}

function addComment(id, datos) {
  notes[id] ??= []
  notes[id].push({ n: datos.n, c: datos.c, s: Number(datos.s) || 0 })
  save('notes', notes)
  $('#modal').open ? openFilm(id) : render()
}

async function publish(datos) {
  const item = {
    id: 'u' + Date.now(),
    t: datos.t,
    d: datos.d,
    k: datos.cat,
    y: new Date().getFullYear(),
    g: 'Original',
    r: 0,
    cast: 'Por anunciar',
    price: Number(datos.price) || 0,
  }

  const file = datos.file
  if (file.size) {
    temp[item.id] = {
      url: URL.createObjectURL(file),
      type: file.type,
      name: file.name,
    }
    if (file.type.startsWith('image')) {
      try {
        item.img = await shrink(file)
      } catch (error) {
        // Si no se puede reducir, se ve solo en esta sesión
      }
    }
  }

  mine[datos.k].unshift(item)
  save('mine', mine)

  view = { posts: 'inicio', films: 'catalogo', shop: 'tienda' }[datos.k]
  filter = 'Todos'
  $('#q').value = ''
  render()
}

/* ========== 8. EVENTOS ========== */
document.addEventListener('click', (e) => {
  const boton = e.target.closest('button')
  if (!boton) return
  const { go, filter: nuevoFiltro, like, film, add, close } = boton.dataset

  if (go) {
    view = go
    render()
    scrollTo(0, 0)
  }
  if (nuevoFiltro) {
    filter = nuevoFiltro
    render()
  }
  if (like) {
    likes[like] = !likes[like]
    save('likes', likes)
    render()
  }
  if (film) openFilm(film)
  if (add) {
    cart.push(add)
    save('cart', cart)
    render()
  }
  if (close !== undefined) closeModal()
  if (boton.id === 'join') $('#feed').scrollIntoView({ behavior: 'smooth' })
  if (boton.id === 'cartBtn') openCart()
  if (boton.id === 'empty') {
    cart = []
    save('cart', cart)
    closeModal()
    render()
  }
})

document.addEventListener('submit', (e) => {
  e.preventDefault()
  const form = e.target
  const datos = Object.fromEntries(new FormData(form))

  if (form.dataset.note) addComment(form.dataset.note, datos)
  else publish(datos)
})

$('#q').addEventListener('input', () => {
  view = 'catalogo'
  render()
})

/* ========== 9. ARRANQUE ========== */
$('#top').innerHTML = paginas
  .map(([id, , nombre]) => `<button data-go="${id}">${nombre}</button>`)
  .join('')

$('#side').innerHTML =
  paginas
    .map(
      ([id, icono, nombre]) =>
        `<button data-go="${id}"><i>${icono}</i>${nombre}</button>`,
    )
    .join('') +
  '<button title="Red ficticia"><i>📸</i>Insta</button>' +
  '<button title="Red ficticia"><i>▶️</i>Videos</button>'

render()
