import { jointDiagrams } from './joint-diagrams.js'

const ink = '#203648'
const muted = '#486272'
const teal = '#17665d'
const pale = '#d9eeea'
const amber = '#985721'
const plum = '#785175'
const plate = '#dce7ec'
const border = '#77909e'
const paper = '#f7fbfa'
const dash = [7, 6]
const width = 600
const height = 340

function painter(ctx) {
  function stroke(colour, size, pattern = []) {
    ctx.strokeStyle = colour
    ctx.lineWidth = size
    ctx.setLineDash(pattern)
    ctx.stroke()
    ctx.setLineDash([])
  }
  function line(points, colour = ink, size = 2, pattern) {
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (const point of points.slice(1)) ctx.lineTo(...point)
    stroke(colour, size, pattern)
  }
  function curve(start, sections, colour = teal, size = 4) {
    ctx.beginPath()
    ctx.moveTo(...start)
    for (const section of sections) ctx.bezierCurveTo(...section)
    stroke(colour, size)
  }
  function polygon(points, colour, outline, size = 2) {
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (const point of points.slice(1)) ctx.lineTo(...point)
    ctx.closePath()
    ctx.fillStyle = colour
    ctx.fill()
    if (outline) stroke(outline, size)
  }
  function box(x, y, w, h, colour, outline) {
    ctx.fillStyle = colour
    ctx.fillRect(x, y, w, h)
    if (outline) {
      ctx.strokeStyle = outline
      ctx.lineWidth = 2
      ctx.strokeRect(x, y, w, h)
    }
  }
  function circle(x, y, radius, colour, outline, size = 2) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, 2 * Math.PI)
    ctx.fillStyle = colour
    ctx.fill()
    if (outline) stroke(outline, size)
  }
  function label(text, x, y, colour = ink, align = 'left', size = 23, weight = 600) {
    ctx.fillStyle = colour
    ctx.font = `${weight} ${size}px "IBM Plex Sans", system-ui, sans-serif`
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x, y)
  }
  function head([x, y], angle, colour, size) {
    const wing = 0.46
    polygon([[x, y],
      [x - size * Math.cos(angle - wing), y - size * Math.sin(angle - wing)],
      [x - size * Math.cos(angle + wing), y - size * Math.sin(angle + wing)]], colour)
  }
  function arrow(from, to, colour = ink, size = 2.5, tip = 12) {
    line([from, to], colour, size)
    head(to, Math.atan2(to[1] - from[1], to[0] - from[0]), colour, tip)
  }
  function measure(from, to, colour = amber) {
    const angle = Math.atan2(to[1] - from[1], to[0] - from[0])
    line([from, to], colour, 2)
    head(from, angle + Math.PI, colour, 9)
    head(to, angle, colour, 9)
  }
  function axes(x, y, horizontal, vertical, right = 550, top = 36) {
    arrow([x, y], [right, y])
    arrow([x, y], [x, top])
    label(horizontal, right, y + 28, ink, 'right')
    label(vertical, x + 13, top + 5)
  }
  function tick(x, y, text) {
    line([[x, y - 5], [x, y + 6]], ink, 2)
    label(text, x, y + 27, ink, 'center', 21)
  }
  return { line, curve, polygon, box, circle, label, arrow, measure, axes, tick }
}

function tensile(p) {
  p.axes(77, 263, 'ε', 'σ', 545)
  p.line([[77, 113], [191, 113]], amber, 1.8, dash)
  p.line([[77, 62], [375, 62]], plum, 1.8, dash)
  p.line([[375, 62], [375, 263]], plum, 1.5, dash)
  p.line([[116, 263], [218, 59]], amber, 2.6, dash)
  p.line([[77, 263], [148, 121]], teal, 4)
  p.curve([148, 121], [
    [151, 116, 166, 115, 191, 113],
    [242, 107, 305, 62, 375, 62],
    [420, 62, 461, 77, 488, 106],
  ])
  p.circle(191, 113, 5, amber, paper)
  p.circle(375, 62, 5, plum, paper)
  p.label('Rₚ₀,₂', 65, 113, amber, 'right')
  p.label('Rₘ', 65, 62, plum, 'right')
  p.label('0', 66, 284, muted, 'right', 21)
  p.tick(116, 263, '0,2 %')
  p.label('Vzporednica', 223, 199, amber)
  p.line([[212, 199], [170, 199], [148, 196]], amber, 1.8)
  p.label('Največja napetost', 395, 36, plum)
}

function testPiece(p) {
  const specimen = [[117, 137], [180, 137], [211, 155], [389, 155], [420, 137], [483, 137],
    [483, 211], [420, 211], [389, 193], [211, 193], [180, 211], [117, 211]]
  p.polygon(specimen, plate, border, 3)
  p.line([[115, 174], [485, 174]], muted, 1.5, dash)
  p.box(294, 157, 12, 34, pale)
  p.line([[300, 155], [300, 193]], teal, 3)
  p.arrow([118, 174], [45, 174], amber, 4, 17)
  p.arrow([482, 174], [555, 174], amber, 4, 17)
  p.label('Sila F', 44, 124, amber, 'left', 28)
  p.label('Sila F', 556, 124, amber, 'right', 28)
  p.label('Začetni prerez A₀', 300, 63, teal, 'center', 30)
  p.line([[300, 84], [300, 151]], teal, 2.5)

  for (const x of [221, 379]) {
    p.line([[x, 151], [x, 197]], ink, 2.5)
    p.line([[x, 198], [x, 251]], muted, 1.7, dash)
  }
  p.measure([221, 243], [379, 243], plum)
  p.label('Začetna merilna dolžina L₀', 300, 287, plum, 'center', 29)
}

function tensileAxes(p) {
  p.axes(94, 258, 'ε [%]', 'σ [MPa]', 553, 40)
}

function tensileYield(p) {
  tensileAxes(p)
  const yieldAt = [158, 133]
  p.line([[94, 133], yieldAt], amber, 2, dash)
  p.line([[94, 258], yieldAt, [243, 133]], teal, 5)
  p.curve([243, 133], [[292, 132, 345, 72, 421, 76], [456, 77, 476, 91, 494, 108]], teal, 5)
  p.circle(...yieldAt, 6, amber, paper)
  p.label('Rₑ', 79, 133, amber, 'right', 29)
  p.line([[163, 138], [185, 171], [213, 171]], amber, 2.3)
  p.label('Meja tečenja', 224, 172, amber, 'left', 30)
  p.line([[134, 181], [163, 223], [182, 223]], plum, 2.3)
  p.label('Elastični naklon E', 190, 225, plum, 'left', 29)
}

function tensileProof(p) {
  tensileAxes(p)
  p.line([[94, 130], [221, 130]], amber, 2, dash)
  p.line([[157, 258], [250, 72]], amber, 3, dash)
  p.line([[94, 258], [155, 136]], teal, 5)
  p.curve([155, 136], [[157, 132, 172, 132, 221, 130], [273, 124, 352, 74, 427, 74],
    [456, 74, 478, 87, 497, 103]], teal, 5)
  p.circle(221, 130, 6, amber, paper)
  p.label('Rₚ₀,₂', 83, 130, amber, 'right', 29)
  p.line([[227, 134], [258, 174], [283, 174]], amber, 2.3)
  p.label('Dogovorna meja', 291, 175, amber, 'left', 28)
  p.line([[130, 186], [147, 161]], plum, 2.2)
  p.label('E', 133, 188, plum, 'left', 27)
  p.line([[183, 206], [201, 227], [228, 227]], amber, 2.2)
  p.label('Vzporednica z E', 237, 228, amber, 'left', 28)
  p.line([[157, 255], [157, 269]], amber, 2.5)
  p.label('0,2 %', 157, 291, amber, 'center', 27)
}

function tensileBrittle(p) {
  tensileAxes(p)
  const failure = [216, 94]
  p.line([[94, 94], failure], plum, 2, dash)
  p.line([failure, [216, 258]], amber, 1.8, dash)
  p.line([[94, 258], [184, 132]], teal, 5)
  p.curve([184, 132], [[194, 118, 205, 103, 216, 94]], teal, 5)
  p.circle(...failure, 6, amber, paper)
  p.label('Rₘ', 79, 94, plum, 'right', 29)
  p.line([[222, 95], [251, 111], [277, 111]], amber, 2.3)
  p.label('Natezna trdnost', 287, 112, amber, 'left', 29)
  p.label('Lom z majhnim raztezkom', 290, 224, ink, 'left', 24)
  p.line([[216, 232], [267, 224], [280, 224]], amber, 2)
}

function tensileTypes(p) {
  for (const [x, title] of [[41, 'Jasno tečenje'], [224, 'Postopen prehod'], [407, 'Krhek lom']]) {
    p.axes(x, 259, 'ε', 'σ', x + 153, 66)
    p.label(title, x + 74, 34, ink, 'center', 21)
  }
  p.line([[41, 259], [75, 151], [85, 167], [115, 167]], teal, 3.3)
  p.curve([115, 167], [[136, 155, 151, 115, 178, 126]], teal, 3.3)
  p.circle(75, 151, 4.5, teal, paper)
  p.label('Rₑ', 95, 133, teal)
  p.line([[92, 136], [79, 148]], teal, 1.5)

  p.line([[224, 259], [259, 149]], plum, 3.3)
  p.curve([259, 149], [[267, 142, 270, 144, 277, 143], [305, 138, 340, 107, 365, 127]], plum, 3.3)
  p.line([[240, 259], [286, 114.4]], amber, 2, dash)
  p.circle(277, 143, 4.5, amber, paper)
  p.label('Rₚ₀,₂', 312, 165, amber)
  p.line([[304, 163], [278, 148]], amber, 1.5)
  p.tick(240, 259, '0,2 %')

  p.line([[407, 259], [446, 119]], amber, 3.3)
  p.circle(446, 119, 4.5, amber, paper)
  p.label('Rₘ', 459, 116, amber)
  p.label('Imenska napetost σ in relativni raztezek ε', 300, 322, muted, 'center', 21)
}

function mohr(p) {
  const [x, y, radius] = [300, 165, 108]
  p.circle(x, y, radius, pale, teal, 4)
  p.arrow([103, y], [532, y])
  p.arrow([x, 306], [x, 27])
  p.label('σ', 540, y - 22)
  p.label('τ', x - 25, 39)
  p.measure([x, y], [376, 89], plum)
  p.circle(x, y, 4.5, ink)
  p.circle(x + radius, y, 5, teal, paper)
  p.circle(x - radius, y, 5, teal, paper)
  p.circle(x, y - radius, 5, teal, paper)
  p.circle(x, y + radius, 5, teal, paper)
  p.label('σ₁ = +|τxy|', x + radius + 12, y + 26, ink, 'left', 21)
  p.label('σ₂ = −|τxy|', x - radius - 12, y + 26, ink, 'right', 21)
  p.label('C = (0, 0)', x + 12, y + 27, ink, 'left', 21)
  p.label('+|τxy|', x + 15, y - radius, teal, 'left', 21)
  p.label('−|τxy|', x + 15, y + radius, teal, 'left', 21)
  p.label('R = |τxy|', 408, 99, plum)
  p.label('Čisti strig', 190, 308, muted, 'center', 22)
}

function mohrUniaxial(p) {
  const [x, y, radius] = [300, 165, 112]
  p.circle(x, y, radius, pale, teal, 4)
  p.arrow([111, y], [541, y])
  p.arrow([x - radius, 309], [x - radius, 27])
  p.label('σ', 549, y + 26)
  p.label('τ', x - radius - 24, 39)
  p.measure([x, y], [x, y - radius], plum)
  p.circle(x, y, 4.5, ink)
  p.circle(x + radius, y, 5, teal, paper)
  p.circle(x - radius, y, 5, teal, paper)
  p.label('0', x - radius - 14, y + 23, ink, 'right')
  p.label('σ₁ = σ', x + radius + 16, y + 27)
  p.label('C = (σ/2, 0)', x, y + 28, ink, 'center', 22)
  p.label('R = σ/2', x + 16, 105, plum)
  p.label('Enoosni nateg', x, 308, muted, 'center', 22)
}

function loads(p) {
  const panels = [
    { x: 65, y: 58, title: 'Stalna', values: [27, 27, 27, 27, 27, 27, 27, 27, 27, 27, 27] },
    { x: 360, y: 58, title: 'Utripna', values: [0, 21, 31, 21, 0, 21, 31, 21, 0, 21, 31] },
    { x: 65, y: 213, title: 'Izmenična', values: [0, 29, 0, -29, 0, 29, 0, -29, 0, 29, 0] },
    { x: 360, y: 213, title: 'Naključna', values: [0, 5, -12, 31, 9, -23, 3, 18, 8, -9, 18] },
  ]
  for (const { x, y, title, values } of panels) {
    const zero = y + 56
    p.label(title, x, y - 19, ink, 'left', 25)
    p.arrow([x - 12, zero], [x + 211, zero], muted, 1.7, 9)
    p.arrow([x, zero + 27], [x, y + 8], muted, 1.7, 9)
    p.label('σ', x - 6, y + 12, muted, 'right', 20)
    p.label('t', x + 211, zero + 17, muted, 'right', 20)
    p.line(values.map((value, index) => [x + index * 19, zero - value]), teal, 3.2)
  }
}

function fracture(p) {
  p.label('Nateg: žilav lom', 151, 44, ink, 'center', 22)
  p.label('Nateg: krhek lom', 449, 44, ink, 'center', 22)
  p.label('Vzvoj: žilav lom', 151, 189, ink, 'center', 22)
  p.label('Vzvoj: krhek lom', 449, 189, ink, 'center', 22)

  p.polygon([[67, 83], [117, 83], [137, 95], [146, 97], [152, 108], [146, 119], [137, 121],
    [117, 133], [67, 133]], plate, border)
  p.polygon([[168, 97], [178, 95], [197, 83], [235, 83], [235, 133],
    [197, 133], [178, 121], [168, 119], [162, 108]], plate, border)
  p.line([[146, 97], [152, 108], [146, 119]], teal, 3.2)
  p.line([[168, 97], [162, 108], [168, 119]], teal, 3.2)
  p.label('Zožen vrat', 151, 154, teal, 'center', 21)

  p.box(366, 83, 169, 50, plate, border)
  p.polygon([[442, 82], [453, 82], [450, 98], [454, 116], [451, 134],
    [440, 134], [443, 116], [439, 98]], paper)
  p.line([[442, 83], [439, 98], [443, 116], [440, 133]], plum, 3.2)
  p.label('Skoraj prečen', 449, 154, plum, 'center', 21)

  for (const [left, right] of [[67, 235], [366, 535]]) {
    p.arrow([left, 108], [left - 38, 108], ink, 2.6)
    p.arrow([right, 108], [right + 38, 108], ink, 2.6)
    p.label('F', left - 37, 83, ink, 'left', 21)
    p.label('F', right + 36, 83, ink, 'right', 21)
  }

  p.box(67, 226, 168, 50, plate, border)
  p.box(145, 225, 11, 52, paper)
  p.line([[145, 226], [145, 276]], teal, 3.2)
  p.label('Strig v prerezu', 151, 306, teal, 'center', 21)

  p.box(366, 226, 169, 50, plate, border)
  p.polygon([[417, 225], [430, 225], [480, 277], [467, 277]], paper)
  p.line([[417, 226], [467, 276]], plum, 3.2)
  p.label('Vijačnica ≈ 45°', 449, 306, plum, 'center', 21)
  for (const [left, right] of [[67, 235], [366, 535]]) {
    p.curve([left - 8, 226], [[left - 29, 229, left - 29, 248, left - 19, 254]], ink, 2)
    p.arrow([left - 19, 254], [left - 11, 258], ink, 2, 8)
    p.curve([right + 8, 259], [[right + 29, 255, right + 29, 235, right + 18, 230]], ink, 2)
    p.arrow([right + 18, 230], [right + 10, 227], ink, 2, 8)
    p.label('Mₜ', left - 14, 281, ink, 'right', 20)
    p.label('Mₜ', right + 10, 281, ink, 'left', 20)
  }
}

function fatigueFracture(p) {
  const y = 172
  const radius = 65
  const stages = [
    { x: 104, title: 'Začetek', detail: 'Zarodek razpoke' },
    { x: 300, title: 'Širjenje', detail: 'Čelo razpoke' },
    { x: 496, title: 'Trenutni lom', detail: 'Preostali prerez' },
  ]
  for (const [index, { x, title, detail }] of stages.entries()) {
    p.label(title, x, 66, ink, 'center', 25)
    p.circle(x, y, radius, plate, border, 2.5)
    p.circle(x - radius, y, 4.5, amber, paper)
    p.line([[x - radius + 1, y], [x - 49, y]], amber, 3)
    if (index >= 1) {
      for (const spread of [21, 33, 45]) {
        const endX = x - Math.sqrt(radius * radius - spread * spread)
        p.curve([endX, y - spread], [
          [endX + spread * 0.9, y - spread * 0.5, endX + spread * 0.9, y + spread * 0.5, endX, y + spread],
        ], teal, 2.4)
      }
    }
    if (index === 2) {
      const cap = Array.from({ length: 25 }, (_, step) => {
        const angle = -Math.PI * 0.44 + step / 24 * Math.PI * 0.88
        return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)]
      })
      p.polygon([...cap, [x + 7, y + 42], [x + 16, y + 29], [x + 7, y + 12],
        [x + 16, y - 5], [x + 6, y - 26], [x + 17, y - 42]], '#efdbca', amber, 2.3)
      p.line([[x + 31, y - 32], [x + 47, y - 18]], amber, 1.8)
      p.line([[x + 27, y - 2], [x + 51, y + 19]], amber, 1.8)
      p.line([[x + 21, y + 27], [x + 36, y + 40]], amber, 1.8)
    }
    p.label(detail, x, 271, index === 1 ? teal : amber, 'center', 21)
  }
  p.arrow([183, y], [220, y], muted, 2.1, 10)
  p.arrow([379, y], [416, y], muted, 2.1, 10)
}

function cycle(p) {
  p.axes(104, 264, 't', 'σ(t)', 551)
  const [top, mean, bottom] = [66, 149, 232]
  for (const [y, name] of [[top, 'σmax'], [mean, 'σₘ'], [bottom, 'σmin']]) {
    p.line([[104, y], [505, y]], y === mean ? amber : border, 1.8, dash)
    p.label(name, 93, y, y === mean ? amber : ink, 'right')
  }
  const wave = Array.from({ length: 92 }, (_, index) => {
    const x = 106 + index * 4
    return [x, mean - 83 * Math.cos((x - 164) * Math.PI / 82)]
  })
  p.line(wave, teal, 4)
  p.measure([493, mean], [493, top], plum)
  p.label('σₐ', 506, 105, plum)
  for (const x of [164, 328]) p.line([[x, 276], [x, 301]], muted, 1.3, dash)
  p.measure([164, 295], [328, 295])
  p.label('T', 246, 317, amber, 'center')
}

function wohler(p) {
  p.axes(88, 257, '', 'σₐ', 551)
  p.label('N (log)', 551, 301, ink, 'right')
  p.label('Pri danem R', 525, 53, muted, 'right', 21)
  const ticks = [[139, '10³'], [222, '10⁴'], [305, '10⁵'], [388, '10⁶'], [471, '10⁷']]
  for (const [x, label] of ticks) p.tick(x, 257, label)
  p.line([[88, 202], [388, 202]], plum, 1.8, dash)
  p.line([[388, 202], [388, 257]], plum, 1.8, dash)
  p.line([[139, 86], [388, 202], [516, 202]], teal, 4)
  p.circle(388, 202, 5, plum, paper)
  p.label('σD', 76, 202, plum, 'right')
  p.label('Končna življenjska doba', 153, 63, teal, 'left', 21)
  p.label('Prelom', 397, 174, plum, 'left', 21)
  p.label('Primer modela z mejo utrujanja', 302, 319, muted, 'center', 21)
}

function miner(p) {
  p.label('D = Σ nᵢ/Nᵢ', 68, 51, teal, 'left', 31)
  p.label('Meja po Minerju', 530, 80, amber, 'right', 22)
  p.line([[528, 96], [528, 248]], amber, 2, dash)
  const y = 122
  const segment = [
    { share: 0.2, name: 'n₁/N₁', value: '0,20', colour: teal },
    { share: 0.35, name: 'n₂/N₂', value: '0,35', colour: plum },
    { share: 0.15, name: 'n₃/N₃', value: '0,15', colour: amber },
  ]
  p.box(68, y, 460, 45, plate)
  let x = 68
  for (const { share, name, value, colour } of segment) {
    const length = share * 460
    p.box(x, y, length, 45, colour)
    p.label(name, x + length / 2, y + 22, paper, 'center', 22)
    p.label(value, x + length / 2, y + 69, colour, 'center', 24)
    x += length
  }
  p.measure([68, 227], [x, 227], teal)
  p.label('D = 0,70', (68 + x) / 2, 265, teal, 'center', 26)
  p.label('1', 528, 268, amber, 'center', 24)
  p.label('Vsak odsek prištejemo k skupni poškodbi.', 300, 311, muted, 'center', 21)
}

function smith(p) {
  const x = 110
  const y = 224
  const yieldAt = [467, 61]
  const max = [[x, 141], [366, 61], yieldAt]
  const min = [[x, 307], [366, 153], yieldAt]
  p.polygon([...max, ...min.toReversed()], pale)
  p.arrow([x, y], [546, y])
  p.arrow([x, 318], [x, 35])
  p.label('σₘ', 546, 252, ink, 'right')
  p.label('σmax, σmin', 124, 32)
  p.line([[x, y], yieldAt], muted, 2.4, dash)
  p.line([yieldAt, [467, y]], amber, 1.8, dash)
  p.line(max, teal, 4)
  p.line(min, teal, 4)
  p.circle(...yieldAt, 5, amber, paper)
  p.label('Rₑ', 98, 61, amber, 'right')
  p.line([[x, 61], [366, 61]], amber, 1.5, dash)
  p.label('+σD', 99, 141, teal, 'right', 22)
  p.label('−σD', 99, 307, teal, 'right', 22)
  p.label('σmax', 283, 112, teal)
  p.label('σmin', 273, 250, teal)
  p.label('σ = σₘ', 188, 159, muted, 'center', 20)
  p.tick(467, y, 'Rₑ')
  p.label('Dovoljeni cikel ostane med mejama.', 332, 310, muted, 'center', 21)
}

function haigh(p) {
  p.polygon([[96, 95], [478, 263], [96, 263]], pale)
  p.axes(96, 263, 'σₘ', 'σₐ', 547)
  p.line([[96, 95], [478, 263]], teal, 4)
  p.circle(96, 95, 5, teal, paper)
  p.circle(478, 263, 5, teal, paper)
  p.label('σD', 80, 95, teal, 'right')
  p.tick(478, 263, 'Rₘ')
  p.label('Goodmanov model', 277, 105, teal, 'center')
  p.line([[277, 126], [277, 174]], teal, 1.7)
  p.label('Pod mejo utrujanja', 136, 227, muted, 'left', 21)
}

function mkj(p) {
  const [x, y, midpoint, ratioPoint, limit] = [96, 259, 309, 373, 522]
  p.axes(x, y, '', 'σmax', 551)
  p.label('R = σmin/σmax', 551, 318, ink, 'right')
  p.line([[x, 118], [ratioPoint, 118], [ratioPoint, y]], plum, 2, dash)
  p.line([[x, 68], [463, 68]], amber, 1.6, dash)
  p.curve([x, 194], [
    [175, 185, 241, 161, midpoint, 147],
    [337, 141, 351, 132, ratioPoint, 118],
    [408, 98, 436, 78, 463, 68],
  ])
  p.line([[463, 68], [limit, 68]], teal, 4)
  p.circle(x, 194, 5, teal, paper)
  p.circle(midpoint, 147, 5, teal, paper)
  p.circle(ratioPoint, 118, 5, plum, paper)
  p.label('σD(R)', 85, 118, plum, 'right', 22)
  p.label('Rₚ₀,₂', 516, 44, amber, 'right', 22)
  p.tick(x, y, '−1')
  p.tick(midpoint, y, '0')
  p.tick(ratioPoint, y, '0,3')
  p.tick(limit, y, '1')
}

function strengthDensities() {
  const [x, y, mean] = [104, 258, 331]
  const quantile = 1.28155
  const wide = 80
  const narrow = 43
  const density = (value, deviation) => {
    const distance = (value - mean) / deviation
    return y - 160 * (43 / deviation) * Math.exp(-distance * distance / 2)
  }
  const points = (end, deviation) => Array.from({ length: Math.ceil((end - x) / 3) + 1 }, (_, index) => {
    const value = Math.min(end, x + index * 3)
    return [value, density(value, deviation)]
  })
  return {x, y, mean, wide, narrow, density, points, cutoff: deviation => mean - deviation * quantile}
}

function scatter(p) {
  const {x, y, mean, wide, narrow, density, points, cutoff} = strengthDensities()
  const widerCutoff = cutoff(wide)
  const narrowerCutoff = cutoff(narrow)
  p.polygon([[x, y], ...points(widerCutoff, wide), [widerCutoff, y]], '#efdbca')
  p.polygon([[x, y], ...points(narrowerCutoff, narrow), [narrowerCutoff, y]], pale)
  p.axes(x, y, '', 'Gostota', 554)
  p.label('Rₘ [MPa]', 552, 291, ink, 'right', 27)
  p.line([[mean, 87], [mean, y]], muted, 1.8, dash)
  p.line([[widerCutoff, density(widerCutoff, wide)], [widerCutoff, y]], amber, 2, dash)
  p.line([[narrowerCutoff, density(narrowerCutoff, narrow)], [narrowerCutoff, y]], teal, 2, dash)
  p.line(points(530, wide), amber, 4)
  p.line(points(530, narrow), teal, 4)
  p.label('Manjši raztros', 332, 59, teal, 'center', 27)
  p.label('Večji raztros', 536, 153, amber, 'right', 27)
  p.line([[456, 170], [417, density(417, wide)]], amber, 2)
  p.label('xₚ,₂', widerCutoff, 286, amber, 'center', 26)
  p.label('xₚ,₁', narrowerCutoff, 286, teal, 'center', 26)
  p.label('μ', mean, 286, muted, 'center', 25)
  p.label('V vsakem repu je spodnjih 10 %', 300, 319, muted, 'center', 23)
}

function scatterSingle(p, isWide) {
  const {x, y, mean, wide, narrow, density, points, cutoff} = strengthDensities()
  const deviation = isWide ? wide : narrow
  const colour = isWide ? amber : teal
  const xp = cutoff(deviation)
  p.polygon([[x, y], ...points(xp, deviation), [xp, y]], isWide ? '#efd5be' : pale)
  p.axes(x, y, '', 'Gostota', 554)
  p.line([[mean, density(mean, deviation)], [mean, y]], muted, 2, dash)
  p.line([[xp, density(xp, deviation)], [xp, y]], colour, 2.6, dash)
  p.line(points(530, deviation), colour, 5)
  p.circle(xp, density(xp, deviation), 5, colour, paper)
  p.label(isWide ? 'Večji raztros' : 'Manjši raztros', mean, 60, colour, 'center', 30)
  p.label('Spodnjih 10 %', 121, 115, colour, 'left', 27)
  p.arrow([182, 134], [xp - 15, 248], colour, 2.2, 10)
  p.label('xₚ', xp, 286, colour, 'center', 31)
  p.label('μ', mean, 286, muted, 'center', 31)
  p.label('Natezna trdnost Rₘ [MPa]', 551, 321, ink, 'right', 24)
}

function notch(p) {
  const metal = [[85, 114], [242, 114], [255, 120], [267, 142], [278, 156], [288, 161], [300, 163],
    [312, 161], [322, 156], [333, 142], [345, 120], [358, 114], [515, 114], [515, 226], [85, 226]]
  p.polygon(metal, plate)
  p.line([[242, 114], [85, 114], [85, 226], [515, 226], [515, 114], [358, 114]], border, 2.4)
  p.curve([242, 114], [
    [269, 114, 264, 163, 300, 163],
    [336, 163, 331, 114, 358, 114],
  ], teal, 4)
  p.line([[300, 163], [300, 226]], amber, 1.8, dash)
  p.arrow([85, 178], [30, 178], ink, 3)
  p.arrow([515, 178], [570, 178], ink, 3)
  p.label('F', 32, 152)
  p.label('F', 570, 152, ink, 'right')
  p.label('σlok', 300, 64, amber, 'center')
  p.line([[300, 83], [300, 157]], amber, 2)
  p.circle(300, 163, 5, amber, paper)
  p.line([[300, 226], [300, 255]], amber, 1.5, dash)
  p.label('σnom = F/A', 300, 277, muted, 'center', 23)
  p.label('A je neto prerez', 300, 309, muted, 'center', 21)
}

function weld(p) {
  p.box(83, 234, 434, 44, plate, border)
  p.box(208, 43, 46, 191, plate, border)
  const root = [254, 234]
  const face = [319, 169]
  p.polygon([root, [254, 104], [384, 234]], pale, teal, 3)
  p.measure(root, face, plum)
  p.line([[312, 176], [319, 183], [326, 176]], plum, 2)
  p.circle(...root, 4, plum, paper)
  p.label('a', 277, 183, plum, 'center', 28)
  p.label('Čelo zvara', 432, 124, teal)
  p.line([[424, 124], [398, 124], [343, 193]], teal, 1.7)
  p.label('Koren', 212, 307, plum, 'right')
  p.line([[222, 307], [245, 307], [255, 243]], plum, 1.7)
  p.label('a je pravokotno na čelo.', 565, 307, plum, 'right', 21)
}

function consoleDiagram(p) {
  p.box(113, 124, 377, 51, plate, border)
  p.line([[113, 86], [113, 226]], ink, 4)
  for (let y = 91; y < 225; y += 14) p.line([[112, y], [94, y + 12]], border, 2)
  p.line([[115, 116], [115, 184]], teal, 4)
  p.arrow([490, 73], [490, 217], amber, 3.2, 15)
  p.label('F', 505, 81, amber, 'left', 28)
  p.label('M = F · e', 129, 59, teal, 'left', 30)
  p.label('Kritični prerez', 142, 223, teal)
  p.line([[133, 211], [126, 201], [116, 187]], teal, 1.8)
  p.line([[115, 232], [115, 293]], muted, 1.5, dash)
  p.line([[490, 232], [490, 293]], muted, 1.5, dash)
  p.measure([115, 277], [490, 277])
  p.label('e', 302, 304, amber, 'center', 27)
}

function lap(p) {
  p.box(84, 105, 297, 47, plate, border)
  p.box(220, 187, 297, 47, plate, border)
  p.box(220, 152, 161, 35, pale, teal)
  p.arrow([84, 128], [29, 128], ink, 3.2)
  p.arrow([517, 211], [572, 211], ink, 3.2)
  p.label('F', 29, 103)
  p.label('F', 572, 185, ink, 'right')
}

function solder(p) {
  lap(p)
  p.label('Lot', 300, 58, teal, 'center', 26)
  p.line([[300, 78], [300, 163]], teal, 1.8)
  p.circle(300, 167, 3, teal)
  p.measure([405, 151], [405, 187], plum)
  p.label('h', 418, 169, plum, 'left', 26)
  p.line([[226, 187], [179, 257], [150, 257]], amber, 2)
  p.circle(226, 187, 5, amber, paper)
  p.label('Omočena površina', 146, 278, amber, 'left', 22)
}

function adhesive(p) {
  lap(p)
  p.arrow([250, 161], [303, 161], teal, 2.5)
  p.arrow([351, 177], [300, 177], teal, 2.5)
  p.label('Strig v lepilnem sloju', 303, 286, teal, 'center', 23)
  p.line([[301, 268], [279, 243], [279, 178]], teal, 1.7)
  p.arrow([375, 148], [375, 84], amber, 2.8)
  p.arrow([375, 190], [375, 244], amber, 2.8)
  p.label('Luščenje ob robu', 389, 67, amber, 'left', 22)
}

function bolt(p) {
  p.axes(92, 267, 'Skupni pomik Δl', 'Sila F', 550)
  const preload = [300, 154]
  p.line([[130, 212], preload, [510, 82]], teal, 4)
  p.line([[130, 74], preload, [510, 253]], plum, 4)
  p.line([[92, 154], preload], amber, 1.8, dash)
  p.line([preload, [300, 267]], amber, 1.8, dash)
  p.circle(...preload, 5.5, amber, paper)
  p.label('Fᵥ', 78, 154, amber, 'right')
  p.label('Vijak', 469, 63, teal)
  p.label('Vpeti deli', 525, 192, plum, 'right')
  p.label('Prednapetje', 300, 103, amber, 'center', 22)
  p.line([[300, 119], [300, 146]], amber, 1.7)
  p.tick(300, 267, '0')
}

function beam(p) {
  const top = 88
  const bottom = 244
  const zero = 336
  p.box(121, top, 96, bottom - top, plate, border)
  p.polygon([[zero, top], [470, top], [365, bottom], [zero, bottom]], pale)
  p.line([[94, 166], [499, 166]], muted, 1.5, dash)
  p.line([[zero, top], [zero, bottom + 12]], muted, 2)
  p.line([[418, top], [418, bottom + 12]], plum, 1.8, dash)
  p.line([[zero, top], [470, top], [365, bottom], [zero, bottom]], teal, 3.5)
  p.arrow([169, 166], [169, 53], ink, 2)
  p.label('y', 182, 63)
  p.label('+c', 106, top, ink, 'right')
  p.label('−c', 106, bottom, ink, 'right')
  p.label('Prerez', 169, 271, muted, 'center')
  p.label('F/A + Mc/I', 435, 56, teal, 'center')
  p.label('F/A − Mc/I', 342, 277, teal, 'center')
  p.label('F/A', 418, 311, plum, 'center')
  p.arrow([zero, 166], [504, 166])
  p.label('σ', 511, 165)
}

const diagrams = {
  tensile, 'test-piece': testPiece, 'tensile-yield': tensileYield, 'tensile-proof': tensileProof,
  'tensile-brittle': tensileBrittle, 'tensile-types': tensileTypes, mohr, 'mohr-uniaxial': mohrUniaxial,
  cycle, loads, fracture, 'fatigue-fracture': fatigueFracture, wohler, miner, smith, haigh, mkj, scatter,
  'scatter-wide': p => scatterSingle(p, true), 'scatter-narrow': p => scatterSingle(p, false), notch, weld,
  console: consoleDiagram, solder, adhesive, bolt, beam,
}

export function drawTheoryDiagram(canvas) {
  const diagram = canvas.dataset.diagram
  const draw = Object.hasOwn(diagrams, diagram) ? diagrams[diagram] : undefined
  const drawJoint = Object.hasOwn(jointDiagrams, diagram) ? jointDiagrams[diagram] : undefined
  if (!draw && !drawJoint) return false
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  ctx.save()
  ctx.scale(canvas.width / width, canvas.height / height)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const paint = painter(ctx)
  paint.box(0, 0, width, height, paper)
  if (draw) draw(paint)
  else drawJoint(ctx, paint)
  ctx.restore()
  return true
}
