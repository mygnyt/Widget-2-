// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: yellow; icon-glyph: paw;

// ===================================================================
//  ПУХЛИК — пиксельный тамагочи для виджета Scriptable
//  Богатство  = заряд батареи
//  Настроение = шаги за сегодня (передаются из приложения «Команды»)
// ===================================================================

const NAME = "Пухлик"
const STEP_GOAL = 10000          // цель по шагам на день
const SCALE = 8                  // размер одного «пикселя» спрайта
const FILE = "tamagotchi_steps.json"

const THEMES = {
  rich:  { bg: ["#2B1055", "#B8860B"], accent: "#FFD54A", badge: "МАЖОР 💎" },
  ok:    { bg: ["#355C7D", "#6C5B7B"], accent: "#FF9EC4", badge: "НОРМ 🙂" },
  poor:  { bg: ["#5D4E3F", "#3A3128"], accent: "#E0B07A", badge: "БЕДНЯГА" },
  broke: { bg: ["#2E2E2E", "#121212"], accent: "#FF5A5A", badge: "БОМЖ 🥲" },
}

const fm = FileManager.local()
const dataPath = fm.joinPath(fm.documentsDirectory(), FILE)
const todayKey = new Date().toDateString()

// ---------- 1. Запуск из «Команд»: сохраняем шаги и выходим ----------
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
  const battery = Device.batteryLevel()           // 0..1
  const charging = Device.isCharging()
  const stepsInfo = readSteps()
  const steps = stepsInfo.steps
  const stepP = steps / STEP_GOAL

  const tier = battery >= 0.8 ? "rich" : battery >= 0.5 ? "ok" : battery >= 0.2 ? "poor" : "broke"
  const mood = stepP >= 1 ? "sport" : stepP >= 0.3 ? "normal" : "lazy"

  const theme = THEMES[tier]
  const sprite = drawPet(tier, mood, charging)

  const w = new ListWidget()
  const grad = new LinearGradient()
  grad.colors = theme.bg.map(c => new Color(c))
  grad.locations = [0, 1]
  w.backgroundGradient = grad
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000)

  const family = config.widgetFamily || "medium"
  const phrase = pickPhrase(tier, mood, charging)
  const money = Math.round(battery * 100) * 1000

  if (family === "small") {
    w.setPadding(8, 10, 8, 10)
    const top = w.addStack()
    top.centerAlignContent()
    addText(top, NAME, 12, true)
    top.addSpacer()
    addText(top, theme.badge, 11, true)
    w.addSpacer(2)
    const imgRow = w.addStack()
    imgRow.addSpacer()
    const img = imgRow.addImage(sprite)
    img.imageSize = new Size(78, 78)
    imgRow.addSpacer()
    w.addSpacer(2)
    addBarRow(w, charging ? "⚡" : "🔋", battery, theme.accent, `${Math.round(battery * 100)}%`, 70, 9)
    w.addSpacer(3)
    addBarRow(w, "👟", stepP, "#4CD964", short(steps), 70, 9)
  } else {
    w.setPadding(10, 12, 10, 14)
    const row = w.addStack()
    row.centerAlignContent()
    const img = row.addImage(sprite)
    img.imageSize = family === "large" ? new Size(150, 150) : new Size(125, 125)
    row.addSpacer(10)

    const col = row.addStack()
    col.layoutVertically()
    const head = col.addStack()
    head.centerAlignContent()
    addText(head, NAME, 16, true)
    head.addSpacer(6)
    addText(head, theme.badge, 12, true, theme.accent)
    col.addSpacer(2)
    addText(col, `💰 ${money.toLocaleString("ru-RU")} ₽`, 12, false, "#FFFFFFCC")
    col.addSpacer(4)
    const ph = addText(col, phrase, 11, false, "#FFFFFFEE")
    ph.lineLimit = 2
    col.addSpacer(6)
    addBarRow(col, charging ? "⚡" : "🔋", battery, theme.accent, `${Math.round(battery * 100)}%`, 110, 10)
    col.addSpacer(4)
    addBarRow(col, "👟", stepP, "#4CD964", `${steps.toLocaleString("ru-RU")}`, 110, 10)
    if (!stepsInfo.fresh) {
      col.addSpacer(3)
      addText(col, stepsInfo.hint, 9, false, "#FFFFFF99")
    }
  }

  if (config.runsInWidget) {
    Script.setWidget(w)
  } else {
    await w.presentMedium()
  }
  Script.complete()
}

// ---------------------------- данные ----------------------------

function parseSteps(p) {
  let s = String(p).trim()
  s = s.replace(/[.,]\d{1,2}$/, "")   // отрезаем дробную часть, если есть
  const n = parseInt(s.replace(/\D/g, ""), 10)
  return isNaN(n) ? 0 : n
}

function readSteps() {
  if (!fm.fileExists(dataPath)) {
    return { steps: 0, fresh: false, hint: "Шаги не настроены — см. README" }
  }
  try {
    const d = JSON.parse(fm.readString(dataPath))
    if (d.date !== todayKey) return { steps: 0, fresh: false, hint: "Сегодня шаги ещё не обновлялись" }
    return { steps: d.steps || 0, fresh: true }
  } catch (e) {
    return { steps: 0, fresh: false, hint: "Ошибка чтения шагов" }
  }
}

// ----------------------------- тексты -----------------------------


function pickPhrase(tier, mood, charging) {
  const P = {
    rich:  ["Я на чиле, я на вилле 😎", "Купи мне ещё одну корону 👑", "Деньги? Обожаю их"],
    ok:    ["Жить можно 🙂", "Средний класс, стабильно", "Всё норм, но хочу на Мальдивы"],
    poor:  ["Доширак на ужин 🍜", "Режим экономии…", "Подзаряди, а? Пожалуйста…"],
    broke: ["Подайте на зарядку 🥺", "Всё, я банкрот…", "Холодно, голодно, 1%…"],
  }
  const S = {
    lazy:   "Мы сегодня вообще ходили? 😴",
    normal: "Шагаем дальше 🚶",
    sport:  "Цель выполнена, я атлет! 💪",
  }
  if (charging) return "Ням-ням, кушаю электричество ⚡ " + S[mood]
  const list = P[tier]
  const pick = list[new Date().getHours() % list.length]
  return pick + "\n" + S[mood]
}

// ---------------------------- виджет-хелперы ----------------------------

function addText(stack, str, size, bold, color = "#FFFFFF") {
  const t = stack.addText(str)
  t.font = bold ? Font.heavyRoundedSystemFont(size) : Font.mediumRoundedSystemFont(size)
  t.textColor = new Color(color.slice(0, 7), color.length > 7 ? parseInt(color.slice(7), 16) / 255 : 1)
  return t
}

function addBarRow(parent, icon, p, color, label, width, height) {
  const r = parent.addStack()
  r.centerAlignContent()
  addText(r, icon, 10, false)
  r.addSpacer(4)
  r.addImage(bar(p, color, width, height))
  r.addSpacer(4)
  addText(r, label, 10, true)
}

function bar(p, color, w, h) {
  const dc = new DrawContext()
  dc.size = new Size(w, h)
  dc.opaque = false
  dc.respectScreenScale = true
  const bg = new Path()
  bg.addRoundedRect(new Rect(0, 0, w, h), h / 2, h / 2)
  dc.addPath(bg)
  dc.setFillColor(new Color("#000000", 0.3))
  dc.fillPath()
  const v = Math.max(0, Math.min(1, p))
  if (v > 0) {
    const fg = new Path()
    fg.addRoundedRect(new Rect(0, 0, Math.max(h, w * v), h), h / 2, h / 2)
    dc.addPath(fg)
    dc.setFillColor(new Color(color))
    dc.fillPath()
  }
  return dc.getImage()
}

function short(n) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(".0", "") + "k" : String(n)
}

// =========================== ПИКСЕЛЬ-АРТ ===========================
// Сетка 32x32. Координаты симметричны: зеркало x — это 31 - x.

function drawPet(tier, mood, charging) {
  const N = 32
  const grid = [...Array(N)].map(() => Array(N).fill(null))
  const mask = [...Array(N)].map(() => Array(N).fill(0))
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N) grid[y][x] = c }
  const rect = (x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, c) }
  const mir = (pts, c) => pts.forEach(([x, y]) => { set(x, y, c); set(31 - x, y, c) })
  const inE = (x, y, cx, cy, rx, ry) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1

  const PAL = {
    rich:  { body: "#FFC94D", belly: "#FFE9A8", line: "#6B3E00", foot: "#E0A020", ear: "#FF9EC4" },
    ok:    { body: "#F7A8C4", belly: "#FFE0EC", line: "#6B2E45", foot: "#E58AAE", ear: "#FF6F9F" },
    poor:  { body: "#C9A88C", belly: "#E3D2C1", line: "#4E3B2C", foot: "#A8896F", ear: "#D9A0A0" },
    broke: { body: "#9E9E9E", belly: "#C4C4C4", line: "#2F2F2F", foot: "#7D7D7D", ear: "#B89494" },
  }[tier]
  const fat = mood === "lazy" ? 12.8 : mood === "sport" ? 11.4 : 12   // ленивый — толще

  // --- форма: ноги (2), тело и уши (1) ---
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (inE(x, y, 11, 29.5, 3.3, 1.9) || inE(x, y, 21, 29.5, 3.3, 1.9)) mask[y][x] = 2
    if (inE(x, y, 16, 19, fat, 10.5) || inE(x, y, 8.5, 10.5, 3.2, 3.2) || inE(x, y, 23.5, 10.5, 3.2, 3.2)) mask[y][x] = 1
  }
  const sneakers = mood === "sport"
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const m = mask[y][x]
    if (!m) continue
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => (mask[y + dy] || [])[x + dx] || 0)
    const edge = nb.some(v => v === 0 || (m === 2 && v === 1))
    if (edge) set(x, y, PAL.line)
    else if (m === 2) set(x, y, sneakers ? (y === 29 ? "#FF3B30" : "#FFFFFF") : PAL.foot)
    else set(x, y, inE(x, y, 16, 23, 7.5, 5.5) ? PAL.belly : PAL.body)
  }
  // внутренняя часть ушей
  for (let y = 7; y < 14; y++) for (let x = 5; x < 12; x++)
    if (inE(x, y, 8.5, 10.5, 1.6, 1.6) && grid[y][x] === PAL.body) { set(x, y, PAL.ear); set(31 - x, y, PAL.ear) }

  const D = "#1E1414", W = "#FFFFFF", BLUE = "#5AC8FA", GOLD = "#FFD700"

  // --- щёчки ---
  if (tier !== "broke") mir([[9, 20], [10, 20]], tier === "poor" ? "#D9A0A0" : "#FF7FA8")

  // --- глаза ---
  if (tier === "broke") {
    mir([[11, 17], [12, 17], [11, 18], [12, 18]], D)
    mir([[12, 17]], W)
    mir([[10, 15], [11, 15], [12, 14]], D)           // грустные брови
    mir([[11, 19], [11, 20], [11, 21]], BLUE)        // слёзы
  } else if (mood === "lazy") {
    mir([[10, 18], [11, 18], [12, 18], [13, 17]], D) // сонные глаза
  } else if (tier === "rich") {
    rect(9, 16, 5, 3, D); rect(18, 16, 5, 3, D); rect(14, 16, 4, 1, D) // очки
    set(10, 16, W); set(19, 16, W); set(11, 17, "#555555"); set(20, 17, "#555555")
  } else {
    mir([[11, 17], [12, 17], [11, 18], [12, 18]], D)
    mir([[12, 17]], W)
    if (tier === "poor") mir([[10, 15], [11, 15], [12, 15]], D) // озабоченные брови
  }

  // --- рот ---
  if (tier === "broke" || (tier === "poor" && mood === "lazy")) {
    mir([[14, 23], [15, 22]], D)                     // грустный
  } else if (tier === "poor") {
    mir([[14, 22], [15, 22]], D)                     // ровный
  } else if (mood === "sport" || tier === "rich") {
    mir([[14, 21], [15, 21], [14, 22], [15, 22]], D) // открытая улыбка
    mir([[15, 22]], "#FF5A6E")
  } else {
    mir([[14, 21], [15, 22]], D)                     // улыбка
  }

  // --- аксессуары по богатству ---
  if (tier === "rich") {
    // корона
    rect(11, 6, 10, 3, GOLD)
    mir([[11, 5], [11, 4], [15, 5], [15, 4], [15, 3]], GOLD)
    mir([[11, 3]], "#FFF2A0")
    mir([[13, 7]], "#E53935"); mir([[15, 7]], "#2196F3")
    rect(11, 8, 10, 1, "#C9A000")
    // золотая цепь с медальоном
    mir([[9, 22], [10, 23], [11, 24], [12, 24], [13, 25], [14, 25]], GOLD)
    rect(15, 25, 2, 3, GOLD); set(15, 26, "#FFF2A0")
    // монеты и блёстки
    ;[[1, 28], [28, 27], [29, 30], [2, 25]].forEach(([x, y]) => { rect(x, y, 2, 2, GOLD); set(x, y, "#FFF2A0") })
    ;[[3, 4], [28, 15], [3, 16]].forEach(([x, y]) => { set(x, y, W); set(x - 1, y, "#FFF2A0"); set(x + 1, y, "#FFF2A0"); set(x, y - 1, "#FFF2A0"); set(x, y + 1, "#FFF2A0") })
  } else if (tier === "ok") {
    // бантик
    mir([[13, 7], [14, 7], [13, 8], [14, 8], [14, 6], [15, 7], [15, 8]], "#FF4F8B")
  } else if (tier === "poor") {
    // заплатка
    rect(21, 22, 4, 4, "#8B6A4A")
    ;[[21, 22], [24, 22], [21, 25], [24, 25]].forEach(([x, y]) => set(x, y, "#3E2C1C"))
    // муха
    set(27, 6, D); set(26, 5, "#CCCCCC"); set(28, 5, "#CCCCCC")
  } else {
    // пластырь
    rect(18, 10, 4, 2, "#F2D2A9"); set(19, 10, "#C9A27A"); set(20, 11, "#C9A27A")
    // тучка с дождём
    rect(9, 2, 14, 3, "#6E6E78"); rect(11, 1, 4, 1, "#6E6E78"); rect(17, 1, 4, 1, "#6E6E78")
    ;[[10, 6], [14, 7], [18, 6], [21, 7], [12, 8]].forEach(([x, y]) => { set(x, y, BLUE); set(x, y + 1, BLUE) })
    // мухи
    set(27, 6, D); set(26, 5, "#CCCCCC"); set(28, 5, "#CCCCCC")
    set(3, 12, D); set(2, 11, "#CCCCCC"); set(4, 11, "#CCCCCC")
  }

  // --- аксессуары по шагам ---
  if (mood === "sport") {
    for (let y = 12; y <= 13; y++) for (let x = 0; x < N; x++) if (mask[y][x] === 1) set(x, y, y === 12 ? "#FF3B30" : "#D62A20")
    set(28, 14, BLUE); set(28, 15, BLUE); set(27, 15, BLUE); set(28, 16, BLUE)   // капелька пота
  } else if (mood === "lazy") {
    // Zz
    rect(25, 2, 4, 1, W); set(27, 3, W); set(26, 4, W); rect(25, 5, 4, 1, W)
    rect(28, 7, 3, 1, W); set(29, 8, W); rect(28, 9, 3, 1, W)
  }

  // --- молния при зарядке ---
  if (charging) {
    const Y = "#FFEB3B"
    ;[[4, 1], [5, 1], [3, 2], [4, 2], [3, 3], [2, 4], [3, 4], [4, 4], [5, 4], [4, 5], [3, 6], [3, 7], [2, 8]].forEach(([x, y]) => set(x, y, Y))
  }

  // --- рендер ---
  const dc = new DrawContext()
  dc.size = new Size(N * SCALE, N * SCALE)
  dc.opaque = false
  dc.respectScreenScale = false
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!grid[y][x]) continue
    dc.setFillColor(new Color(grid[y][x]))
    dc.fillRect(new Rect(x * SCALE, y * SCALE, SCALE, SCALE))
  }
  return dc.getImage()
}
