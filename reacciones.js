/* ========== SOLO TEXTO Y REACCIONES (se carga después de social.js) ========== */
const reacciones = load('reacciones', {}) // { idPublicacion: { usuario: emoji } }
const CDN = 'https://cdn.jsdelivr.net/npm/'

// Publicaciones sin archivo: no dibujar el cuadro de imagen
const mediaOriginal = media
media = (item, wide) =>
  wide && !item.img && !temp[item.id] ? '' : mediaOriginal(item, wide)

// Cambia el botón "Me gusta" por las reacciones
const cardConBorrar = postCard
postCard = (p) => {
  const votos = reacciones[p.id] || {}
  const mia = votos[session]
  const conteo = {}
  Object.values(votos).forEach((e) => (conteo[e] = (conteo[e] || 0) + 1))
  const resumen = Object.entries(conteo)
    .map(([e, n]) => `<span>${esc(e)} ${n}</span>`)
    .join(' ')

  return cardConBorrar(p).replace(
    /<button data-like=.*?<\/button>/,
    () => `
    <button data-react="${p.id}" class="${mia ? 'on' : ''}">${mia ? esc(mia) : '👍'} Me gusta</button>
    <button data-picker="${p.id}" aria-label="Elegir emoji">😀 +</button>
    ${resumen}`,
  )
}

function reaccionar(id, emoji) {
  reacciones[id] ??= {}
  if (emoji) reacciones[id][session] = emoji
  else delete reacciones[id][session]
  save('reacciones', reacciones)
  render()
}

async function abrirEmojis(id) {
  try {
    const { Picker } = await import(CDN + 'emoji-picker-element@1.21.3/+esm')
    const { default: es } = await import(
      CDN + 'emoji-picker-element@1.21.3/i18n/es.js/+esm'
    )
    const picker = new Picker({
      locale: 'es',
      i18n: es,
      dataSource: CDN + 'emoji-picker-element-data@1.6.0/es/cldr/data.json',
    })
    picker.className = 'dark'
    picker.style.width = '100%'
    picker.addEventListener('emoji-click', (e) => {
      closeModal()
      reaccionar(id, e.detail.unicode)
    })
    modal('<h3>Elige tu reacción</h3>')
    $('#modal h3').after(picker)
  } catch (error) {
    alertBox('No se pudo cargar la lista de emojis. Revisa tu internet.')
  }
}

document.addEventListener('click', (e) => {
  const boton = e.target.closest('button')
  if (!boton) return
  const { react, picker } = boton.dataset
  if (react) reaccionar(react, reacciones[react]?.[session] ? null : '👍')
  if (picker) abrirEmojis(picker)
})

// Atajo en PC: clic derecho sobre "Me gusta"
document.addEventListener('contextmenu', (e) => {
  const boton = e.target.closest('[data-react]')
  if (!boton) return
  e.preventDefault()
  abrirEmojis(boton.dataset.react)
})

render()
