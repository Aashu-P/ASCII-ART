const bark = ['#754858', '#a56372', '#c18b8e', '#de9c9e', '#f5c0b4']
const pink = ['#a93563', '#ce4671', '#e85c82', '#fc8095', '#ff9dae', '#ffbdc1', '#ffdbd6']

// Quadratic branches in a 160 × 100 drawing. Each endpoint has its own radius.
const branches = [
  [62, 89, 4, [48, 95, 29, 95, 0]],
  [67, 89, 4, [74, 95, 99, 95, 0]],
  [61, 90, 4, [56, 90, 48, 96, 0]],
  [64, 90, 4, [68, 94, 80, 97, 0]],
  [65, 68, 2.5, [56, 61, 43, 63, 1.4], [24, 66, 19, 55, 0]],
  [45, 63, 1.2, [33, 60, 34, 49, 0]],
  [42, 61, .7, [42, 56, 38, 53, 0]],
  [72, 59, 2.5, [56, 55, 51, 42, 1.6], [49, 34, 38, 32, 0]],
  [54, 49, 1.4, [39, 49, 28, 39, 0]],
  [51, 42, 1, [54, 31, 62, 26, 0]],
  [64, 57, 1, [60, 49, 65, 42, 0]],
  [81, 44, 2.1, [77, 33, 65, 31, 1.2], [58, 29, 52, 21, 0]],
  [75, 35, 1, [69, 32, 71, 19, 0]],
  [83, 36, 1.7, [92, 28, 106, 27, 1], [113, 26, 117, 18, 0]],
  [98, 29, 1, [103, 25, 103, 16, 0]],
  [77, 51, 2.5, [93, 48, 104, 41, 1.7], [118, 31, 131, 32, 0]],
  [94, 46, 1.2, [94, 40, 88, 35, 0]],
  [107, 39, 1, [111, 34, 109, 29, 0]],
  [115, 35, 1, [126, 43, 145, 38, 0]],
  [62, 72, 3.2, [76, 58, 96, 57, 2.2], [117, 58, 128, 45, 1.2], [132, 39, 144, 35, 0]],
  [96, 57, 1.6, [107, 57, 111, 47, 0]],
  [115, 54, 1, [125, 55, 137, 50, 0]],
  [84, 59, 1.6, [94, 68, 110, 61, 0]],
  [63, 92, 7.4, [68, 85, 62, 78, 5], [57, 69, 72, 59, 3.8], [86, 48, 82, 32, 2.2], [78, 23, 90, 11, 0]],
]

// Blossom masses, from distant shadow to the nearest sunlit sprays.
const sprays = [
  [74, 18, 12, 6], [95, 20, 16, 6], [109, 19, 11, 5],
  [84, 13, 15, 7], [97, 12, 8, 4],
  [55, 26, 14, 6], [42, 29, 10, 5], [63, 24, 8, 4],
  [122, 31, 17, 5], [139, 37, 13, 6], [132, 29, 10, 5],
  [147, 41, 7, 6], [113, 31, 10, 5], [92, 37, 10, 6],
  [32, 40, 14, 6], [23, 42, 9, 5], [42, 37, 9, 5],
  [58, 44, 11, 5], [67, 46, 6, 4],
  [19, 56, 13, 6], [13, 61, 6, 6], [31, 53, 11, 6],
  [125, 50, 14, 6], [137, 53, 9, 5], [116, 48, 9, 5],
  [103, 62, 12, 6], [113, 65, 8, 5],
]

function drawTree(ctx, width, height, size) {
  let seed = 36
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  const pick = s => s[Math.floor(random() * s.length)]
  const cols = Math.max(1, Math.round(width / (size * .61)))
  const rows = Math.max(1, Math.round(height / (size * .91)))
  const sx = cols / 160, sy = rows / 100
  const grid = Array.from({length: rows}, () => [])
  function put(x, y, glyph, color) {
    const row = grid[Math.floor((2 + y * .96) * sy)]
    if (row && x >= 0 && x < 160) row[Math.floor((2 + x*.975) * sx)] = [glyph, color]
  }

  for (let i = 0; i < 280; i++) {
    const x = 66 + (random() - random()) * 64
    put(x, 94 + (random() - random()) * 5, pick('_,.-*:.'), random() < .35 ? pick(pink) : pick(bark))
  }
  for (const [x0, y0, r0, ...curves] of branches) {
    let x = x0, y = y0, r = r0
    for (const [cx, cy, ex, ey, endRadius] of curves) {
      const steps = Math.ceil(Math.hypot((ex - x) * sx, (ey - y) * sy) * 2)
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, u = 1 - t
        const px = u*u*x + 2*t*u*cx + t*t*ex
        const py = u*u*y + 2*t*u*cy + t*t*ey
        const angle = Math.atan2((cy-y)*u + (ey-cy)*t, (cx-x)*u + (ex-cx)*t)
        const dx = Math.cos(angle), dy = Math.sin(angle)
        const radius = r*u + endRadius*t
        const stroke = Math.abs(dy) < .32 ? '-_=' : Math.abs(dx) < .26 ? '|{}' : dx*dy > 0 ? '\\\\Y' : '//Y'
        for (let d = -radius; d <= radius + .001; d += .33) {
          const glyph = radius > 1 && random() < .5 ? pick('#%&=+X') : pick(stroke)
          const light = Math.floor(1.5 + 1.8*random() - (dx-dy)*d/(radius+.1))
          put(px - dy*d, py + dx*d, glyph, bark[Math.max(0, light)])
        }
      }
      x = ex
      y = ey
      r = endRadius
    }
  }

  seed = 34
  for (const [x, y, w, h] of sprays) {
    for (let i = 0; i < 16; i++) {
      const angle = random() * Math.PI * 2
      const distance = Math.sqrt(random()) * .85
      const cx = x + Math.cos(angle)*distance*w
      const cy = y + Math.sin(angle)*distance*h
      const shade = 2 + (y-cy)/h * 2 + random()
      for (let j = 0; j < w*h*.55; j++) {
        const a = random() * Math.PI * 2
        const r = random() ** .65
        const px = cx + Math.cos(a)*r*w*.56
        const py = cy + Math.sin(a)*r*h*.74
        const tone = Math.round(shade + random()*2 - 1 + (cy-py)/h * 3)
        put(px, py, pick(r > .78 ? ".,:+'*" : '*+o%x#@**'), pink[Math.max(0, Math.min(6, tone))])
      }
    }
  }
  grid.forEach((row, j) => row.forEach(([glyph, color], i) => {
    ctx.fillStyle = color
    ctx.fillText(glyph, (i+.5)*width/cols, (j+.5)*height/rows)
  }))
}

export function startTree(canvas) {
  const ctx = canvas.getContext('2d')
  const still = document.createElement('canvas')
  const background = still.getContext('2d')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let frame, width, height, treeHeight, top, last = 0
  function render(time) {
    if (!reduced.matches) frame = requestAnimationFrame(render)
    if (time && time-last < 40) return
    last = time
    // Anchor the trunk at the ground while the upper branches sway in the breeze.
    const wind = reduced.matches ? 0 : Math.sin(time / 1950) * .008 + Math.sin(time / 810) * .002
    ctx.fillStyle = '#09090b'
    ctx.fillRect(0, 0, width, height)
    ctx.save()
    ctx.transform(1, 0, -wind, 1, wind * (top + .94 * treeHeight), 0)
    ctx.drawImage(still, 0, 0, width, height)
    ctx.restore()
    for (let i = 0; i < 36; i++) {
      const [x,y] = sprays[(i*11) % sprays.length]
      const t = (i*.618 + time/(8000 + i%6*1100)) % 1
      const drift = Math.sin(t*9+i) * 5 + t*20
      ctx.fillStyle = pink[i%pink.length]
      ctx.fillText(".*,'+"[i%5], (x + drift)*width/160, top + (y + (97-y)*t)*treeHeight/100)
    }
  }
  function resize() {
    cancelAnimationFrame(frame)
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    const scale = devicePixelRatio || 1
    canvas.width = still.width = Math.round(width * scale)
    canvas.height = still.height = Math.round(height * scale)
    // Keep the canopy broad on tall phones, with space above and below.
    treeHeight = Math.min(height, width * 1.18)
    top = (height - treeHeight) / 2
    const size = Math.max(7, Math.min(treeHeight / 34, Math.max(8, width / 88)))
    for (const c of [ctx, background]) {
      c.scale(scale, scale)
      c.font = `500 ${size}px "Fira Code", monospace`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
    }
    background.fillStyle = '#09090b'
    background.fillRect(0, 0, width, height)
    background.translate(0, top)
    drawTree(background, width, treeHeight, size)
    render(0)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  reduced.addEventListener('change', resize)
  return () => {
    cancelAnimationFrame(frame)
    observer.disconnect()
    reduced.removeEventListener('change', resize)
  }
}
