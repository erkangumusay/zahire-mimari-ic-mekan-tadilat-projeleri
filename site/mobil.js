"use strict"
const sekmeler = sec("[role=tab]")
const filmOynat = () => { if (!azHareket.matches) film.play().catch(() => {}) }
const filmAcik = () => kimlik("sekme-film").ariaSelected === "true"

function sekmeSec(s) {
  sekmeler.forEach(b => {
    b.ariaSelected = String(b === s)
    b.tabIndex = b === s ? 0 : -1
    kimlik(b.getAttribute("aria-controls")).inert = b !== s
  })
  if (filmAcik()) filmOynat()
  else film.pause()
}
sekmeler.forEach((s, i) => {
  s.addEventListener("click", () => sekmeSec(s))
  s.addEventListener("keydown", e => {
    const y = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (!y) return
    const yeni = sekmeler[(i + y + sekmeler.length) % sekmeler.length]
    yeni.focus({ preventScroll: true })
    sekmeSec(yeni)
  })
})
sec("[data-sec]").forEach(b => b.addEventListener("click", () => { if (filmAcik()) filmOynat() }))

/* Plan: sürükleyerek gezilir, iki parmakla ya da çift dokunarak yakınlaşılır. */
const planlar = kimlik("planlar"), planKat = planlar.firstElementChild
const parmaklar = new Map()
let olcek = 1, kayX = 0, kayY = 0, sonDokunus = 0, basla = null

function planYaz() {
  kayX = Math.min(0, Math.max(planlar.clientWidth * (1 - olcek), kayX))
  kayY = Math.min(0, Math.max(planlar.clientHeight * (1 - olcek), kayY))
  planKat.style.transform = `translate(${kayX}px, ${kayY}px) scale(${olcek})`
}
function planYakin(yeni, x, y) {
  yeni = Math.min(6, Math.max(1, yeni))
  kayX = x - (x - kayX) * yeni / olcek
  kayY = y - (y - kayY) * yeni / olcek
  olcek = yeni
  planYaz()
}
function durum() {
  const p = [...parmaklar.values()], k = planlar.getBoundingClientRect(), o = p.length
  return { x: p.reduce((t, a) => t + a[0], 0) / o - k.left, y: p.reduce((t, a) => t + a[1], 0) / o - k.top, ara: o > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0 }
}
planlar.addEventListener("pointerdown", e => {
  if (e.button || parmaklar.size > 1) return
  parmaklar.set(e.pointerId, [e.clientX, e.clientY])
  planlar.setPointerCapture(e.pointerId)
  if (parmaklar.size === 1) basla = [e.clientX, e.clientY]
  else basla = null
})
planlar.addEventListener("pointermove", e => {
  if (!parmaklar.has(e.pointerId)) return
  const a = durum()
  parmaklar.set(e.pointerId, [e.clientX, e.clientY])
  const b = durum()
  kayX += b.x - a.x
  kayY += b.y - a.y
  if (a.ara && b.ara) planYakin(olcek * b.ara / a.ara, b.x, b.y)
  else planYaz()
})
planlar.addEventListener("pointerup", e => {
  const dokunus = basla && Math.hypot(e.clientX - basla[0], e.clientY - basla[1]) < 10
  const k = planlar.getBoundingClientRect()
  if (dokunus && e.timeStamp - sonDokunus < 320) {
    planYakin(olcek > 1.05 ? 1 : 2.6, e.clientX - k.left, e.clientY - k.top)
    sonDokunus = 0
  } else sonDokunus = dokunus ? e.timeStamp : 0
})
for (const ad of ["pointerup", "pointercancel"]) planlar.addEventListener(ad, e => parmaklar.delete(e.pointerId))
addEventListener("resize", () => planYakin(1, 0, 0))

if (navigator.share) {
  kimlik("paylas").hidden = false
  kimlik("paylas").addEventListener("click", () => {
    navigator.share({ title: document.title, url: new URL(`./#taslak-${taslak}`, document.baseURI).href }).catch(() => {})
  })
}
