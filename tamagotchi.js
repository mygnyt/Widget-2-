// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: yellow; icon-glyph: paw;

// ===================================================================
//  ПУХЛИК: пиксельный тамагочи для виджета Scriptable
//  Богатство  = заряд батареи
//  Форма      = шаги за сегодня (передаются из приложения «Команды»)
// ===================================================================

const NAME = "Пухлик"
const STEP_GOAL = 10000          // цель по шагам на день
const FILE = "tamagotchi_steps.json"

const THEMES = {
  rich:  { badge: "МАЖОР",   accent: "#FFD54A", card: "#1A0B2E", text: "#FFF8E1" },
  ok:    { badge: "НОРМ",    accent: "#FF8FB8", card: "#0D3550", text: "#FFFFFF" },
  poor:  { badge: "БЕДНЯГА", accent: "#E8B07A", card: "#24170F", text: "#FFF1E0" },
  broke: { badge: "БОМЖ",    accent: "#FF6B6B", card: "#06080C", text: "#E6ECF2" },
}
const STEP_COLOR = "#5BE37D"

const HEART = [
  ".oo.oo.",
  "owwoooo",
  "owooooo",
  "ooooooo",
  ".ooooo.",
  "..ooo..",
  "...o...",
]

const ICONS = {
  battery: [
    "oooooooooo..",
    "offfffffffoo",
    "offfffffffoo",
    "offfffffffoo",
    "oooooooooo..",
  ],
  shoe: [
    "...oooo.....",
    "...offo.....",
    "...offfooo..",
    "oooffffffoo.",
    "offffffffffo",
    "owwwwwwwwwwo",
  ],
}

const fm = FileManager.local()
const dataPath = fm.joinPath(fm.documentsDirectory(), FILE)
const todayKey = new Date().toDateString()

// ---------- Запуск из «Команд»: сохраняем шаги и выходим ----------
if (args.shortcutParameter !== null && args.shortcutParameter !== undefined) {
  const steps = parseSteps(args.shortcutParameter)
  fm.writeString(dataPath, JSON.stringify({ steps, date: todayKey, updated: Date.now() }))
  Script.setShortcutOutput(`${NAME} записал ${steps} шагов 🐾`)
  Script.complete()
} else {
  await runWidget()
}

// ===================================================================

async function runWidget() {
  const s = makeState(Device.batteryLevel(), Device.isCharging(), readSteps())
  const family = config.widgetFamily || "medium"

  const w = new ListWidget()
  w.setPadding(0, 0, 0, 0)
  w.backgroundImage = render(family, s)
  w.addSpacer()
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000)

  if (config.runsInWidget) Script.setWidget(w)
  else await w.presentMedium()
  Script.complete()
}

function makeState(battery, charging, st) {
  const stepP = st.steps / STEP_GOAL
  const tier = battery >= 0.8 ? "rich" : battery >= 0.5 ? "ok" : battery >= 0.2 ? "poor" : "broke"
  const mood = stepP >= 1 ? "sport" : stepP >= 0.3 ? "normal" : "lazy"
  const [line1, line2] = pickPhrase(tier, mood, charging)
  return {
    battery, charging, tier, mood, stepP,
    steps: st.steps, fresh: st.fresh,
    happy: Math.min(1, 0.6 * battery + 0.4 * Math.min(1, stepP)),
    theme: THEMES[tier],
    line1, line2: st.fresh ? line2 : st.hint,
  }
}

// ---------------------------- данные ----------------------------

function parseSteps(p) {
  let s = String(p).trim()
  s = s.replace(/[.,]\d{1,2}$/, "")   // отрезаем дробную часть, если есть
  const n = parseInt(s.replace(/\D/g, ""), 10)
  return isNaN(n) ? 0 : n
}

function readSteps() {
  if (!fm.fileExists(dataPath)) return { steps: 0, fresh: false, hint: "Шаги не настроены, см. README" }
  try {
    const d = JSON.parse(fm.readString(dataPath))
    if (d.date !== todayKey) return { steps: 0, fresh: false, hint: "Шаги сегодня ещё не обновлялись" }
    return { steps: d.steps || 0, fresh: true }
  } catch (e) {
    return { steps: 0, fresh: false, hint: "Ошибка чтения шагов" }
  }
}

function pickPhrase(tier, mood, charging) {
  const P = {
    rich:  ["Я на чиле, я на вилле 😎", "Купи мне ещё одну корону", "Деньги? Обожаю их 💸"],
    ok:    ["Жить можно 🙂", "Средний класс, стабильно", "Хочу на Мальдивы, но и так норм"],
    poor:  ["Доширак на ужин 🍜", "Режим экономии…", "Подзаряди, а? Пожалуйста…"],
    broke: ["Подайте на зарядку 🥺", "Всё, я банкрот…", "Холодно, голодно, мокро…"],
  }
  const S = {
    lazy:   "Мы сегодня вообще ходили? 😴",
    normal: "Шагаем дальше 🚶",
    sport:  "Цель выполнена, я атлет! 💪",
  }
  const list = P[tier]
  const main = charging ? "Ням-ням, кушаю ток ⚡" : list[new Date().getHours() % list.length]
  return [main, S[mood]]
}

// ============================ РЕНДЕР ============================
// Весь виджет рисуется одной картинкой: пиксельная сцена + зверёк + интерфейс.

function render(family, s) {
  const L =
    family === "small" ? { W: 510, H: 510, C: 9, floor: 41 } :
    family === "large" ? { W: 1092, H: 1146, C: 18, floor: 40 } :
                         { W: 1092, H: 510, C: 11, floor: 38 }
  L.family = family
  L.cols = Math.ceil(L.W / L.C)
  L.rows = Math.ceil(L.H / L.C)
  L.petX = family === "medium" ? 4 : Math.floor((L.cols - 32) / 2)
  L.petY = L.floor - 31
  L.floorY = L.floor * L.C

  const dc = new DrawContext()
  dc.size = new Size(L.W, L.H)
  dc.opaque = true
  dc.respectScreenScale = false
  const cell = (x, y, hex, a = 1) => {
    if (x < 0 || y < 0 || x >= L.cols || y >= L.rows) return
    dc.setFillColor(new Color(hex, a))
    dc.fillRect(new Rect(x * L.C, y * L.C, L.C, L.C))
  }

  drawScene(cell, L, s)

  // тень под зверьком
  for (let y = L.floor; y < L.floor + 3; y++) for (let x = L.petX; x < L.petX + 32; x++)
    if (((x + 0.5 - (L.petX + 16)) / 11) ** 2 + ((y + 0.5 - (L.floor + 0.6)) / 1.7) ** 2 <= 1) cell(x, y, "#000000", 0.3)

  const g = petGrid(s.tier, s.mood, s.charging)
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++)
    if (g[y][x]) cell(L.petX + x, L.petY + y, g[y][x])

  if (family === "medium") drawMediumUI(dc, L, s)
  else drawTallUI(dc, L, s)
  return dc.getImage()
}

// ---------------------------- сцены ----------------------------

function drawScene(cell, L, s) {
  const r = rng(7)
  const { cols, rows, floor } = L
  const sky = {
    rich:  ["#12082B", "#230C4A", "#3D166B", "#62237F", "#8C3A86"],
    ok:    ["#49B3EC", "#66C2F0", "#87D1F3", "#A9E0F6", "#CDEFF9"],
    poor:  ["#36241D", "#412C23", "#4C342A", "#573C31", "#614437"],
    broke: ["#06080C", "#0B0F15", "#11171F", "#18202A", "#1F2835"],
  }[s.tier]

  // небо / стена (полосами с пиксельным дизерингом)
  for (let y = 0; y < floor; y++) for (let x = 0; x < cols; x++) {
    const f = (y / floor) * sky.length, i = Math.floor(f), fr = f - i
    let c = sky[Math.min(sky.length - 1, i + (fr > 0.55 && (x + y) % 2 === 0 ? 1 : 0))]
    if (s.tier === "poor") {                     // кирпичная стена
      const off = (Math.floor(y / 3) % 2) * 3
      if (y % 3 === 2 || (x + off) % 6 === 5) c = "#2A1C16"
    }
    cell(x, y, c)
  }

  // пол
  for (let y = floor; y < rows; y++) for (let x = 0; x < cols; x++) {
    const d = y - floor
    let c
    if (s.tier === "rich") c = d === 0 ? "#FFE38A" : d === 1 ? "#F0C04E" : (Math.floor(x / 3) + Math.floor((d - 2) / 3)) % 2 ? "#D9A93C" : "#B8862A"
    else if (s.tier === "ok") c = d === 0 ? "#8EE06A" : d === 1 ? "#62C04C" : d === 2 ? "#4FA53D" : r() < 0.15 ? "#7A4E28" : "#8F5E33"
    else if (s.tier === "poor") c = d === 0 ? "#8C827B" : r() < 0.1 ? "#4F4742" : Math.floor(x / 6) % 2 ? "#6F6660" : "#686059"
    else c = d === 0 ? "#3C434D" : r() < 0.1 ? "#1C2026" : "#272C33"
    cell(x, y, c)
  }

  const disk = (cx, cy, rad, hex, a = 1) => {
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++)
      if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= rad * rad) cell(x, y, hex, a)
  }

  if (s.tier === "rich") {
    for (let i = 0; i < (cols * floor) / 40; i++) {
      const x = Math.floor(r() * cols), y = Math.floor(r() * (floor - 6))
      const c = r() < 0.5 ? "#FFFFFF" : "#FFE38A"
      cell(x, y, c)
      if (r() < 0.25) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => cell(x + dx, y + dy, c, 0.45))
    }
    if (L.family === "medium") { disk(5, 5, 3.2, "#FFF4C2"); cell(4, 4, "#E8DCA0"); cell(6, 6, "#E8DCA0") }
    coins(cell, L.petX - 4, floor, 4)
    coins(cell, L.petX + 33, floor, 6)
    coins(cell, L.petX + 37, floor, 3)
  } else if (s.tier === "ok") {
    if (L.family === "medium") { disk(4.5, 4.5, 4.2, "#FFF3B0", 0.45); disk(4.5, 4.5, 2.8, "#FFE066") }
    for (let i = 0; i < cols / 12; i++) cloud(cell, Math.floor(r() * cols), 2 + Math.floor(r() * (floor - 16)))
    for (let i = 0; i < cols / 3; i++) cell(Math.floor(r() * cols), floor - 1, "#62C04C")
    for (let i = 0; i < cols / 8; i++) {
      const x = Math.floor(r() * cols)
      cell(x, floor - 1, "#3F9A35"); cell(x, floor - 2, r() < 0.5 ? "#FF6FA5" : "#FFF176")
    }
  } else if (s.tier === "poor") {
    const cx = L.petX + 16
    for (let rad = 9; rad > 1; rad -= 1.5) disk(cx, 1, rad, "#FFD9A0", 0.07)
    cell(cx - 1, 0, "#1A1A1A"); cell(cx - 1, 1, "#FFE9B0"); cell(cx - 1, 2, "#FFF6D8")
    box(cell, L.petX + 33, floor, 8, 6)
    box(cell, L.petX - 7, floor, 5, 4)
  } else {
    for (let x = 0; x < cols; x++) {
      cell(x, 0, "#2E3642"); cell(x, 1, "#2E3642")
      if (x % 6 < 4) cell(x, 2, "#2A313C")
    }
    for (let i = 0; i < (cols * floor) / 16; i++) {
      const x = Math.floor(r() * cols), y = 3 + Math.floor(r() * (floor - 3))
      cell(x, y, "#8FB3D9", 0.45); cell(x - 1, y + 1, "#8FB3D9", 0.25)
    }
    puddle(cell, L.petX - 4, floor + 3, 9)
    puddle(cell, L.petX + 30, floor + 4, 11)
  }
}

function coins(cell, x, floor, h) {
  for (let i = 0; i < h; i++) {
    const y = floor - 1 - i
    cell(x, y, "#9C6E1C"); cell(x + 3, y, "#B8862A")
    cell(x + 1, y, i % 2 ? "#F2C23E" : "#FFD54A"); cell(x + 2, y, i % 2 ? "#E6B436" : "#F7CB45")
  }
  cell(x + 1, floor - h, "#FFF2A0"); cell(x + 2, floor - h, "#FFE38A")
}

function cloud(cell, x, y) {
  for (let i = 2; i < 6; i++) cell(x + i, y, "#FFFFFF")
  for (let i = 0; i < 8; i++) cell(x + i, y + 1, "#FFFFFF")
  for (let i = 1; i < 7; i++) cell(x + i, y + 2, "#DDF1FA")
}

function box(cell, x, floor, w, h) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const y = floor - h + j
    const edge = i === 0 || j === 0 || i === w - 1 || j === h - 1
    cell(x + i, y, edge ? "#6B4A2B" : j === 1 ? "#D9B07A" : "#B8875A")
  }
  for (let j = 1; j < 3; j++) cell(x + Math.floor(w / 2), floor - h + j, "#E8CFA0")
}

function puddle(cell, x, y, w) {
  for (let i = 1; i < w - 1; i++) cell(x + i, y, "#2F4B6A")
  for (let i = 0; i < w; i++) cell(x + i, y + 1, "#2F4B6A")
  cell(x + 2, y, "#6F93BA"); cell(x + 3, y, "#5C7EA3")
}

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// --------------------------- интерфейс ---------------------------

function drawMediumUI(dc, L, s) {
  const T = s.theme
  const cx = 470, cy = 26, cw = L.W - cx - 26, ch = L.H - 52
  rrect(dc, cx, cy, cw, ch, 40, new Color(T.card, 0.66), new Color("#FFFFFF", 0.18))
  const x0 = cx + 34, inner = cw - 68

  text(dc, NAME, x0, cy + 22, inner, 80, Font.heavyRoundedSystemFont(58), T.text)
  badge(dc, s.charging ? "⚡ " + T.badge : T.badge, x0 + inner, cy + 34, 52, T)

  const money = (Math.round(s.battery * 100) * 1000).toLocaleString("ru-RU")
  text(dc, `💰 ${money} ₽`, x0, cy + 102, inner, 46, Font.semiboldRoundedSystemFont(32), T.text, "left", 0.85)
  hearts(dc, x0 + inner - 5 * 52 + 10, cy + 108, 6, s.happy)

  text(dc, s.line1 + "\n" + s.line2, x0, cy + 160, inner, 96, Font.mediumRoundedSystemFont(30), T.text, "left", 0.92)

  barRow(dc, x0, cy + 296, inner, 50, "battery", s.battery, T.accent, `${Math.round(s.battery * 100)}%`)
  barRow(dc, x0, cy + 372, inner, 50, "shoe", s.stepP, STEP_COLOR, s.fresh ? s.steps.toLocaleString("ru-RU") : "—")
}

function drawTallUI(dc, L, s) {
  const T = s.theme
  const k = L.W / 510
  const big = L.family === "large"

  text(dc, NAME, 26 * k, 16 * k, 300 * k, 60 * k, Font.heavyRoundedSystemFont(44 * k), T.text)
  badge(dc, s.charging ? "⚡ " + T.badge : T.badge, L.W - 24 * k, 20 * k, 44 * k, T)
  hearts(dc, 28 * k, 72 * k, 4 * k, s.happy)

  const px = 18 * k, py = L.floorY + 10 * k, pw = L.W - 36 * k, ph = L.H - py - 16 * k
  rrect(dc, px, py, pw, ph, 26 * k, new Color(T.card, 0.66), new Color("#FFFFFF", 0.18))

  const rowH = big ? 30 * k : 40, ix = px + 18 * k, iw = pw - 36 * k
  const y2 = py + ph - 14 * k - rowH, y1 = y2 - rowH - 10 * k
  if (big) {
    const money = (Math.round(s.battery * 100) * 1000).toLocaleString("ru-RU")
    text(dc, `💰 ${money} ₽`, ix, py + 14 * k, iw, 26 * k, Font.semiboldRoundedSystemFont(17 * k), T.text, "left", 0.85)
    text(dc, s.line1 + "\n" + s.line2, ix, py + 44 * k, iw, 52 * k, Font.mediumRoundedSystemFont(15 * k), T.text, "left", 0.92)
  }
  barRow(dc, ix, y1, iw, rowH, "battery", s.battery, T.accent, `${Math.round(s.battery * 100)}%`)
  barRow(dc, ix, y2, iw, rowH, "shoe", s.stepP, STEP_COLOR, s.fresh ? short(s.steps) : "—")
}

function barRow(dc, x, y, w, h, icon, p, color, label) {
  const iconCell = Math.floor(h / 7)
  pattern(dc, ICONS[icon], x, y + (h - iconCell * ICONS[icon].length) / 2, iconCell, { o: "#FFFFFF", f: color, w: "#FFFFFF" })
  const labelW = h * 3
  const bx = x + iconCell * 12 + h * 0.3
  const bw = w - (bx - x) - labelW - h * 0.2
  segBar(dc, bx, y + h * 0.12, bw, h * 0.76, p, color)
  text(dc, label, x + w - labelW, y + h * 0.02, labelW, h, Font.boldRoundedSystemFont(h * 0.7), "#FFFFFF", "right")
}

function segBar(dc, x, y, w, h, p, color) {
  rrect(dc, x, y, w, h, h * 0.28, new Color("#000000", 0.4), new Color("#FFFFFF", 0.22))
  const n = 12, pad = h * 0.16, gap = h * 0.12
  const sw = (w - pad * 2 - gap * (n - 1)) / n, sh = h - pad * 2
  const filled = p > 0 ? Math.max(1, Math.round(Math.min(1, p) * n)) : 0
  for (let i = 0; i < n; i++) {
    const sx = x + pad + i * (sw + gap)
    dc.setFillColor(i < filled ? new Color(color) : new Color("#FFFFFF", 0.08))
    dc.fillRect(new Rect(sx, y + pad, sw, sh))
    if (i < filled) {
      dc.setFillColor(new Color("#FFFFFF", 0.35))
      dc.fillRect(new Rect(sx, y + pad, sw, sh * 0.3))
      dc.setFillColor(new Color("#000000", 0.18))
      dc.fillRect(new Rect(sx, y + pad + sh * 0.78, sw, sh * 0.22))
    }
  }
}

function hearts(dc, x, y, c, v) {
  const total = 5, val = Math.round(v * total * 2) / 2
  for (let i = 0; i < total; i++) {
    const fill = val >= i + 1 ? 1 : val >= i + 0.5 ? 0.5 : 0
    const hx = x + i * c * 8.5
    HEART.forEach((row, ry) => [...row].forEach((ch, rx) => {
      if (ch === ".") return
      const on = fill === 1 || (fill === 0.5 && rx < 4)
      dc.setFillColor(ch === "w" && on ? new Color("#FFFFFF", 0.9) : on ? new Color("#FF4D6D") : new Color("#FFFFFF", 0.22))
      dc.fillRect(new Rect(hx + rx * c, y + ry * c, c, c))
    }))
  }
}

function badge(dc, str, right, y, h, T) {
  const w = str.length * h * 0.48 + h * 0.9
  rrect(dc, right - w, y, w, h, h / 2, new Color(T.accent))
  text(dc, str, right - w, y + h * 0.17, w, h, Font.heavyRoundedSystemFont(h * 0.52), T.card, "center", 1, false)
}

function text(dc, str, x, y, w, h, font, hex, align = "left", alpha = 1, shadow = true) {
  dc.setFont(font)
  if (align === "center") dc.setTextAlignedCenter()
  else if (align === "right") dc.setTextAlignedRight()
  else dc.setTextAlignedLeft()
  if (shadow) {
    dc.setTextColor(new Color("#000000", 0.35))
    dc.drawTextInRect(str, new Rect(x + 2, y + 3, w, h))
  }
  dc.setTextColor(new Color(hex, alpha))
  dc.drawTextInRect(str, new Rect(x, y, w, h))
}

function rrect(dc, x, y, w, h, r, fill, stroke) {
  const p = new Path()
  p.addRoundedRect(new Rect(x, y, w, h), r, r)
  dc.addPath(p)
  dc.setFillColor(fill)
  dc.fillPath()
  if (stroke) {
    dc.addPath(p)
    dc.setStrokeColor(stroke)
    dc.setLineWidth(3)
    dc.strokePath()
  }
}

function pattern(dc, rows, x, y, c, colors) {
  rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
    if (!colors[ch]) return
    dc.setFillColor(new Color(colors[ch]))
    dc.fillRect(new Rect(x + rx * c, y + ry * c, c, c))
  }))
}

function short(n) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(".0", "") + "k" : String(n)
}

// =========================== ПИКСЕЛЬ-АРТ ===========================
// Сетка 32x32. Зеркало x: 31 - x.

function petGrid(tier, mood, charging) {
  const N = 32
  const grid = [...Array(N)].map(() => Array(N).fill(null))
  const mask = [...Array(N)].map(() => Array(N).fill(0))
  const edge = [...Array(N)].map(() => Array(N).fill(false))
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N) grid[y][x] = c }
  const rect = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, c) }
  const mir = (pts, c) => pts.forEach(([x, y]) => { set(x, y, c); set(31 - x, y, c) })
  const inE = (x, y, cx, cy, rx, ry) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1

  const PAL = {
    rich:  { body: "#FFC94D", hi: "#FFE68F", sh: "#E39A2B", belly: "#FFF0BF", line: "#5E3500", foot: "#D98E1F", ear: "#FF9EC4", blush: "#FF8FA8" },
    ok:    { body: "#F9A9C6", hi: "#FFD3E3", sh: "#DF7FA3", belly: "#FFE8F0", line: "#62283F", foot: "#D9779C", ear: "#FF6F9F", blush: "#FF6F9F" },
    poor:  { body: "#C9A88C", hi: "#DEC4AC", sh: "#A6866A", belly: "#E8DACB", line: "#4A3829", foot: "#9C7D63", ear: "#D99A94", blush: "#D99A94" },
    broke: { body: "#9EA3A8", hi: "#B9BDC1", sh: "#7B8085", belly: "#C9CDD1", line: "#26292D", foot: "#6E7378", ear: "#B39494", blush: null },
  }[tier]
  const fat = mood === "lazy" ? 12.8 : mood === "sport" ? 11.4 : 12   // ленивый толще, спортсмен стройнее

  const inBody = (x, y, o = 0) => inE(x, y, 16 - o, 19 - o, fat, 10.5)
  const inEar = (x, y, o = 0) => inE(x, y, 8.5 - o, 10.5 - o, 3.2, 3.2) || inE(x, y, 23.5 - o, 10.5 - o, 3.2, 3.2)

  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (inE(x, y, 11, 29.5, 3.3, 1.9) || inE(x, y, 21, 29.5, 3.3, 1.9)) mask[y][x] = 2
    if (inBody(x, y) || inEar(x, y)) mask[y][x] = 1
  }
  const sneakers = mood === "sport"
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const m = mask[y][x]
    if (!m) continue
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => (mask[y + dy] || [])[x + dx] || 0)
    if (nb.some(v => v === 0 || (m === 2 && v === 1))) { edge[y][x] = true; set(x, y, PAL.line); continue }
    if (m === 2) { set(x, y, sneakers ? (y === 29 ? "#FF3B30" : "#FFFFFF") : PAL.foot); continue }
    let c = PAL.body
    const shaded = inBody(x, y) ? !inBody(x, y, 1.8) : !inEar(x, y, 1.2)
    if (inE(x, y, 16, 23, 7.5, 5.5)) c = shaded ? PAL.body : PAL.belly
    else if (shaded) c = PAL.sh
    if (inE(x, y, 10.5, 13.5, 3.4, 2.2)) c = PAL.hi
    set(x, y, c)
  }
  // внутренняя часть ушей
  for (let y = 7; y < 14; y++) for (let x = 5; x < 12; x++)
    if (inE(x, y, 8.5, 10.5, 1.6, 1.6) && !edge[y][x]) { set(x, y, PAL.ear); set(31 - x, y, PAL.ear) }
  // лапки
  mir([[10, 24], [11, 24], [10, 25]], PAL.foot)
  mir([[9, 24], [10, 23], [11, 23]], PAL.line)

  const D = "#1E1414", W = "#FFFFFF", BLUE = "#5AC8FA", GOLD = "#FFD700", GOLD_D = "#C99A00", GOLD_L = "#FFF2A0"

  if (PAL.blush) mir([[9, 20], [10, 20]], PAL.blush)

  // глаза
  const eyes = () => { mir([[11, 16], [12, 16], [11, 17], [12, 17], [11, 18], [12, 18]], D); set(11, 16, W); set(19, 16, W) }
  if (tier === "broke") {
    eyes()
    mir([[10, 15], [11, 14], [12, 14]], D)           // грустные брови
    mir([[12, 19], [12, 20], [11, 21]], BLUE)        // слёзы
  } else if (mood === "lazy") {
    mir([[10, 17], [11, 18], [12, 18], [13, 17]], D) // сонные глазки
  } else if (tier === "rich") {
    rect(9, 16, 5, 3, "#15151F"); rect(18, 16, 5, 3, "#15151F"); rect(14, 16, 4, 1, "#15151F")
    set(10, 16, W); set(11, 16, "#9A9AC0"); set(19, 16, W); set(20, 16, "#9A9AC0")
  } else {
    eyes()
    if (tier === "poor") mir([[10, 14], [11, 14], [12, 14]], D)
  }

  // носик и рот
  mir([[15, 20]], tier === "broke" ? "#6E5A5A" : "#E0607E")
  if (tier === "broke" || (tier === "poor" && mood === "lazy")) {
    mir([[14, 23], [15, 22]], D)                     // грустный
  } else if (tier === "poor") {
    mir([[14, 22], [15, 22]], D)                     // ровный
  } else if (mood === "sport" || tier === "rich") {
    mir([[14, 21], [15, 21], [14, 22], [15, 23]], D) // смеётся
    mir([[15, 22]], "#FF5A6E")
  } else {
    mir([[13, 21], [14, 22], [15, 21]], D)           // мордочка «w»
  }

  // аксессуары по богатству
  if (tier === "rich") {
    rect(11, 6, 10, 2, GOLD); rect(11, 8, 10, 1, GOLD_D)
    mir([[11, 5], [11, 4], [12, 5], [15, 5], [15, 4], [14, 5]], GOLD)
    mir([[11, 3], [15, 3]], GOLD_L)
    mir([[13, 7]], "#E53935"); mir([[15, 7]], "#2196F3")
    set(12, 6, GOLD_L)
    mir([[9, 22], [10, 23]], GOLD)
    mir([[12, 25], [13, 25], [14, 26]], GOLD)
    rect(15, 26, 2, 2, GOLD); set(15, 26, GOLD_L)
  } else if (tier === "ok") {
    mir([[13, 7], [14, 7], [13, 8], [14, 8], [14, 6]], "#FF4F8B")
    mir([[15, 7], [15, 8]], "#D93A72")
    set(13, 7, "#FF9EC4")
  } else if (tier === "poor") {
    rect(21, 22, 4, 4, "#8B6A4A")
    ;[[21, 22], [24, 22], [21, 25], [24, 25]].forEach(([x, y]) => set(x, y, "#3E2C1C"))
    set(27, 5, D); set(26, 4, "#DDDDDD"); set(28, 4, "#DDDDDD")
  } else {
    rect(18, 10, 4, 2, "#F2D2A9"); set(19, 10, "#C9A27A"); set(20, 11, "#C9A27A")
    rect(21, 23, 3, 3, "#6E6E6E"); set(22, 24, "#4A4A4A")
    set(27, 5, D); set(26, 4, "#BBBBBB"); set(28, 4, "#BBBBBB")
  }

  // аксессуары по шагам
  if (mood === "sport") {
    for (let y = 12; y <= 13; y++) for (let x = 0; x < N; x++)
      if (mask[y][x] === 1 && !edge[y][x]) set(x, y, y === 12 ? "#FF3B30" : "#C62A20")
    set(28, 14, BLUE); set(28, 15, BLUE); set(27, 15, BLUE); set(28, 16, "#B8E8FF")
  } else if (mood === "lazy") {
    rect(25, 1, 4, 1, W); set(27, 2, W); set(26, 3, W); rect(25, 4, 4, 1, W)
    rect(28, 6, 3, 1, W); set(29, 7, W); rect(28, 8, 3, 1, W)
  }

  if (charging) {
    ;[[4, 1], [5, 1], [3, 2], [4, 2], [3, 3], [2, 4], [3, 4], [4, 4], [5, 4], [4, 5], [3, 6], [3, 7], [2, 8]]
      .forEach(([x, y]) => set(x, y, "#FFEB3B"))
  }
  return grid
}
