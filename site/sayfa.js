"use strict"
const sec = (s, k = document) => [...k.querySelectorAll(s)]
const kimlik = ad => document.getElementById(ad)
const film = kimlik("film")
const azHareket = matchMedia("(prefers-reduced-motion: reduce)")
let taslak = 1
let sahne = null

function taslakSec(n) {
  taslak = n
  sec("[data-sec]").forEach(b => b.setAttribute("aria-pressed", b.dataset.sec === String(n)))
  sec(".kat").forEach(k => { k.inert = k.dataset.taslak !== String(n) })
  sec("#baslik p").forEach(p => { p.hidden = p.dataset.taslak !== String(n) })
  sec("[data-sutun]").forEach(h => h.classList.toggle("secili", h.dataset.sutun === String(n)))
  const ek = film.dataset.ek || ""
  if (film.getAttribute("src") !== `film/taslak-${n}${ek}.mp4`) {
    film.poster = `gorseller/taslak-${n}-film${ek}.jpg`
    film.src = `film/taslak-${n}${ek}.mp4`
    film.setAttribute("aria-label", `${n}. taslağın 22 saniyelik filmi`)
  }
  kimlik("yedek").src = `gorseller/taslak-${n}-model.jpg`
  if (sahne) sahne.yukle(window.TASLAKLAR[n])
}

const adresten = () => Number((location.hash.match(/^#taslak-([123])$/) || [0, 1])[1])
sec("[data-sec]").forEach(b => b.addEventListener("click", () => {
  taslakSec(Number(b.dataset.sec))
  history.replaceState(null, "", `${location.pathname}${location.search}#taslak-${taslak}`)
}))
addEventListener("hashchange", () => taslakSec(adresten()))

/* Üç boyutlu model. Plan santimetresi kullanılır, y ekseni ters çevrilir. */
const ISIK = 12, HARITA = 1024
const cikar = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const nokta = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const capraz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const birim = a => { const u = Math.hypot(...a); return a.map(v => v / u) }
function carp(a, b) {
  const c = new Float32Array(16)
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) c[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]
  return c
}
function bakis(goz, hedef) {
  const d = birim(cikar(hedef, goz)), s = birim(capraz(d, [0, 0, 1])), u = capraz(s, d)
  return [s[0], u[0], -d[0], 0, s[1], u[1], -d[1], 0, s[2], u[2], -d[2], 0, -nokta(s, goz), -nokta(u, goz), nokta(d, goz), 1]
}

const KOSE = `#version 300 es
uniform mat4 mvp; uniform mat4 isik[${ISIK}]; in vec3 p; in vec3 n; in vec3 c; out vec3 q; out vec3 r; flat out vec3 m;
void main(){gl_Position=mvp*vec4(p,1.);q=p;r=c;m=n;}`
const YUZ = `#version 300 es
precision highp float; precision highp sampler2DArrayShadow;
uniform sampler2DArrayShadow harita; uniform mat4 isik[${ISIK}]; in vec3 q; in vec3 r; flat in vec3 m; out vec4 o;
void main(){float g=0.;for(int i=0;i<${ISIK};i++){vec3 u=(isik[i]*vec4(q+m*2.,1.)).xyz*.5+.5;g+=1.-texture(harita,vec4(u.xy,float(i),u.z-.0015));}
o=vec4(r*dot(abs(m),vec3(.84,.76,1.))*(1.-.36*g/${ISIK}.),1.);}`
const DUZ = `#version 300 es
uniform mat4 mvp; uniform float one; in vec3 p; void main(){gl_Position=mvp*vec4(p,1.);gl_Position.z-=one;}`
const CIZGI = `#version 300 es
precision mediump float; out vec4 o; void main(){o=vec4(.016,.038,.032,.32);}`

const BAKIS = {
  genel: { x: 500, y: 900, uzak: 3900, az: 30, el: 54 },
  on: { x: 500, y: 330, uzak: 2050, az: 22, el: 58 },
  orta: { x: 520, y: 850, uzak: 2250, az: 24, el: 62 },
  arka: { x: 500, y: 1500, uzak: 2050, az: 18, el: 64 },
  ust: { x: 500, y: 900, uzak: 3900, az: 0, el: 88 },
}

function sahneKur() {
  const tuval = kimlik("tuval"), kap = kimlik("sahne")
  const gl = tuval.getContext("webgl2", { antialias: true, alpha: false })
  if (!gl) return null
  const program = (a, b) => {
    const p = gl.createProgram()
    for (const [tur, kaynak] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) {
      const s = gl.createShader(tur)
      gl.shaderSource(s, kaynak)
      gl.compileShader(s)
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    return p
  }
  const yuzP = program(KOSE, YUZ), duzP = program(DUZ, CIZGI)
  const yer = (p, ad) => gl.getUniformLocation(p, ad)
  const u = { yuzM: yer(yuzP, "mvp"), isik: yer(yuzP, "isik"), duzM: yer(duzP, "mvp"), one: yer(duzP, "one") }
  const diziler = (p, tampon, alanlar, adim) => {
    const v = gl.createVertexArray()
    gl.bindVertexArray(v)
    gl.bindBuffer(gl.ARRAY_BUFFER, tampon)
    alanlar.forEach(([ad, bas]) => {
      const a = gl.getAttribLocation(p, ad)
      gl.enableVertexAttribArray(a)
      gl.vertexAttribPointer(a, 3, gl.FLOAT, false, adim, bas)
    })
    return v
  }
  const yuzT = gl.createBuffer(), cizgiT = gl.createBuffer()
  const yuzV = diziler(yuzP, yuzT, [["p", 0], ["n", 12], ["c", 24]], 36)
  const golgeV = diziler(duzP, yuzT, [["p", 0]], 36)
  const cizgiV = diziler(duzP, cizgiT, [["p", 0]], 12)

  const harita = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D_ARRAY, harita)
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT16, HARITA, HARITA, ISIK)
  for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v)
  const golgeF = gl.createFramebuffer()
  const isiklar = Array.from({ length: ISIK }, (_, i) => {
    const a = i * 2.39996, r = .11 * Math.sqrt((i + .5) / ISIK), d = birim([.62 + r * Math.cos(a), -.42 + r * Math.sin(a), -1.05])
    const o = [1 / 1150, 0, 0, 0, 0, 1 / 1150, 0, 0, 0, 0, -1 / 1500, 0, 0, 0, -1, 1]
    return carp(o, bakis([500 - d[0] * 1500, -900 - d[1] * 1500, 60 - d[2] * 1500], [500, -900, 60]))
  })

  const etiketler = kimlik("etiketler")
  let yuzSayi = 0, cizgiSayi = 0, notlar = [], bekleyen = 0, hareket = 0
  // Dik ekranda binanın uzun kenarı ekranın uzun kenarına çevrilir.
  const dik = () => kap.clientHeight > kap.clientWidth
  const bakisAl = ad => ({ ...BAKIS[ad], ...(dik() && { genel: { az: 68, el: 58 }, ust: { az: 90 } }[ad]) })
  const kam = bakisAl("genel")

  function yukle(veri) {
    const yuz = [], cizgi = []
    const renk = veri.renk.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255))
    for (const [x, y, z, X, Y, Z, r] of veri.kutu) {
      const uc = [[x, -Y, z], [X, -y, Z]]
      for (let e = 0; e < 3; e++) {
        const [i, j] = [0, 1, 2].filter(k => k !== e)
        for (const s of [0, 1]) {
          const n = [0, 0, 0]
          n[e] = s * 2 - 1
          const q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => { const p = [...uc[s]]; p[i] = uc[a][i]; p[j] = uc[b][j]; return p })
          for (const k of [0, 1, 2, 0, 2, 3]) yuz.push(...q[k], ...n, ...renk[r])
          if (s || e < 2) for (let k = 0; k < 4; k++) cizgi.push(...q[k], ...q[(k + 1) % 4])
        }
      }
    }
    yuzSayi = yuz.length / 9
    cizgiSayi = cizgi.length / 3
    gl.bindBuffer(gl.ARRAY_BUFFER, yuzT)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(yuz), gl.STATIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER, cizgiT)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cizgi), gl.STATIC_DRAW)
    gl.enable(gl.DEPTH_TEST)
    gl.bindFramebuffer(gl.FRAMEBUFFER, golgeF)
    gl.viewport(0, 0, HARITA, HARITA)
    gl.useProgram(duzP)
    gl.uniform1f(u.one, 0)
    gl.bindVertexArray(golgeV)
    isiklar.forEach((m, i) => {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, harita, 0, i)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.uniformMatrix4fv(u.duzM, false, m)
      gl.drawArrays(gl.TRIANGLES, 0, yuzSayi)
    })
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    etiketler.replaceChildren()
    notlar = veri.etiket.map(([ad, alan, x, y]) => {
      const e = document.createElement("div"), b = document.createElement("b"), s = document.createElement("span")
      e.className = "etiket"
      b.textContent = ad
      s.textContent = alan
      e.append(b, s)
      etiketler.append(e)
      return { e, x, y, w: e.offsetWidth, h: e.offsetHeight }
    })
    iste()
  }

  function ciz() {
    bekleyen = 0
    const W = tuval.clientWidth, H = tuval.clientHeight, o = Math.min(devicePixelRatio || 1, 2)
    if (!W || !H) return
    if (tuval.width !== Math.round(W * o) || tuval.height !== Math.round(H * o)) {
      tuval.width = Math.round(W * o)
      tuval.height = Math.round(H * o)
    }
    const az = kam.az * Math.PI / 180, el = kam.el * Math.PI / 180
    const uzak = kam.uzak * (H > W ? Math.max(1, .92 * H / W) : Math.max(1, 1.5 * H / W))
    const hedef = [kam.x, -kam.y, 60]
    const goz = [hedef[0] - uzak * Math.cos(el) * Math.cos(az), hedef[1] - uzak * Math.cos(el) * Math.sin(az), hedef[2] + uzak * Math.sin(el)]
    const n = uzak * .15, f = uzak + 3000, od = 1 / Math.tan(15 * Math.PI / 180)
    const m = carp([od * H / W, 0, 0, 0, 0, od, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0], bakis(goz, hedef))
    gl.viewport(0, 0, tuval.width, tuval.height)
    gl.clearColor(.9765, .9647, .9373, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(yuzP)
    gl.uniformMatrix4fv(u.yuzM, false, m)
    gl.uniformMatrix4fv(u.isik, false, isiklar.flatMap(a => [...a]))
    gl.bindVertexArray(yuzV)
    gl.drawArrays(gl.TRIANGLES, 0, yuzSayi)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.useProgram(duzP)
    gl.uniformMatrix4fv(u.duzM, false, m)
    gl.uniform1f(u.one, .6)
    gl.bindVertexArray(cizgiV)
    gl.drawArrays(gl.LINES, 0, cizgiSayi)
    gl.disable(gl.BLEND)

    // Üst üste gelen ya da dışarı taşan oda adları gizlenir.
    const k = kap.getBoundingClientRect()
    const dolu = [kimlik("baslik"), ...kimlik("arac").children].map(e => { const r = e.getBoundingClientRect(); return [r.left - k.left, r.top - k.top, r.right - k.left, r.bottom - k.top] })
    for (const t of notlar) {
      const p = [t.x, -t.y, 130, 1], [X, Y, , w] = [0, 1, 2, 3].map(i => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i])
      const x = (X / w + 1) * W / 2 - t.w / 2, y = (1 - Y / w) * H / 2 - t.h / 2
      const r = [x, y, x + t.w, y + t.h]
      const acik = x > 4 && y > 4 && r[2] < W - 4 && r[3] < H - 4 && dolu.every(d => r[0] > d[2] + 3 || r[2] < d[0] - 3 || r[1] > d[3] + 3 || r[3] < d[1] - 3)
      if (acik) dolu.push(r)
      t.e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      t.e.style.opacity = acik ? 1 : 0
    }
  }
  const iste = () => { bekleyen ||= requestAnimationFrame(ciz) }
  const sinirla = u => Math.min(5200, Math.max(1100, u))
  const dur = () => { cancelAnimationFrame(hareket); hareket = 0 }
  const isaretle = ad => sec("[data-bakis]").forEach(b => b.setAttribute("aria-pressed", b.dataset.bakis === ad))

  function git(son, sure = 900) {
    dur()
    const bas = { ...kam }, t0 = performance.now()
    bas.az = son.az + ((bas.az - son.az + 540) % 360 + 360) % 360 - 180
    const adim = t => {
      const a = azHareket.matches ? 1 : Math.min(1, Math.max(0, (t - t0) / sure)), y = a * a * (3 - 2 * a)
      for (const k in son) kam[k] = bas[k] + (son[k] - bas[k]) * y
      ciz()
      hareket = a < 1 ? requestAnimationFrame(adim) : 0
    }
    hareket = requestAnimationFrame(adim)
  }
  function dondur(x, y) {
    dur()
    isaretle("")
    kam.az += x
    kam.el = Math.min(88, Math.max(18, kam.el + y))
    iste()
  }

  // Bir parmak döndürür, iki parmak yakınlaştırır.
  const parmak = new Map()
  const aralik = () => { const [a, b] = [...parmak.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 }
  tuval.addEventListener("pointerdown", e => {
    if (e.button || parmak.size > 1) return
    parmak.set(e.pointerId, [e.clientX, e.clientY])
    tuval.setPointerCapture(e.pointerId)
  })
  tuval.addEventListener("pointermove", e => {
    const eski = parmak.get(e.pointerId)
    if (!eski) return
    const once = parmak.size > 1 && aralik()
    parmak.set(e.pointerId, [e.clientX, e.clientY])
    if (!once) return dondur((e.clientX - eski[0]) * -.3, (e.clientY - eski[1]) * .25)
    dur()
    kam.uzak = sinirla(kam.uzak * once / aralik())
    iste()
  })
  for (const ad of ["pointerup", "pointercancel"]) tuval.addEventListener(ad, e => parmak.delete(e.pointerId))
  tuval.addEventListener("keydown", e => {
    const y = { ArrowLeft: [6, 0], ArrowRight: [-6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key]
    if (y) { e.preventDefault(); dondur(...y) }
  })
  sec("[data-bakis]").forEach(b => b.addEventListener("click", () => { isaretle(b.dataset.bakis); git(bakisAl(b.dataset.bakis)) }))
  sec("[data-yakin]").forEach(b => b.addEventListener("click", () => git({ ...kam, uzak: sinirla(kam.uzak * b.dataset.yakin) }, 250)))
  tuval.addEventListener("webglcontextlost", () => { tuval.hidden = true; etiketler.hidden = true; kimlik("arac").hidden = true; kimlik("yedek").hidden = false })
  tuval.hidden = false
  kimlik("arac").hidden = false
  kimlik("yedek").hidden = true
  new ResizeObserver(iste).observe(kap)
  return { yukle }
}

try { sahne = sahneKur() } catch (hata) { console.warn("Model açılamadı, görsel gösteriliyor.", hata) }
taslakSec(adresten())
