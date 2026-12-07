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

function loads(p) {
  const noise = [0, 7, -4, 17, 5, 23, -10, -5, -19, 9, 15, -12, 8, 3, 25, -19, -6, 8, 17]
  function irregular(_, index) {
    const position = index / 4
    const start = Math.floor(position)
    const end = Math.min(start + 1, noise.length - 1)
    return noise[start] + (noise[end] - noise[start]) * (position - start)
  }
  const panels = [
    { x: 65, zero: 127, title: 'Statična · stalna', value: () => 27 },
    { x: 350, zero: 127, title: 'Utripna · R = 0', value: angle => 17 * (1 - Math.cos(angle)) },
    { x: 65, zero: 272, title: 'Izmenična · R = −1', value: angle => 29 * Math.sin(angle) },
    { x: 350, zero: 272, title: 'Naključna', value: irregular },
  ]
  for (const { x, zero, title, value } of panels) {
    p.label(title, x, zero - 72, ink, 'left', 21)
    p.arrow([x - 11, zero], [x + 218, zero], muted, 1.7, 9)
    p.arrow([x, zero + 36], [x, zero - 50], muted, 1.7, 9)
    p.label('σ', x - 8, zero - 43, muted, 'right', 19)
    p.label('t', x + 217, zero + 18, muted, 'right', 19)
    const path = Array.from({ length: 73 }, (_, index) =>
      [x + 2.85 * index, zero - value(index * Math.PI / 18, index)])
    p.line(path, teal, 3.2)
  }
}

function cycle(p) {
  const left = 95
  const top = 72
  const middle = 151
  const bottom = 230
  const zero = 185
  const firstPeak = 156
  const period = 160
  p.arrow([left, zero], [568, zero])
  p.arrow([left, 249], [left, 28])
  p.label('σ(t)', left + 14, 33)
  p.label('t', 578, zero + 15)
  p.label('0', left - 12, zero + 13, ink, 'right', 19)
  for (const [y, name] of [[top, 'σmax'], [middle, 'σₘ'], [bottom, 'σmin']]) {
    p.line([[left, y], [458, y]], y === middle ? amber : border, 1.8, dash)
    p.label(name, left - 10, y, y === middle ? amber : ink, 'right')
  }
  const path = Array.from({ length: 95 }, (_, index) => {
    const x = left + index * 3.78
    const angle = 2 * Math.PI * (x - firstPeak) / period
    return [x, middle - (middle - top) * Math.cos(angle)]
  })
  p.line(path, teal, 4)
  p.measure([481, top], [481, middle], plum)
  p.label('σₐ', 489, 111, plum)
  p.measure([538, top], [538, bottom], amber)
  p.line([[457, top], [546, top]], border, 1.5, dash)
  p.line([[457, bottom], [546, bottom]], border, 1.5, dash)
  p.label('Δσ', 548, 136, amber)
  for (const x of [firstPeak, firstPeak + period]) {
    p.circle(x, top, 4, teal, paper)
    p.line([[x, top + 8], [x, 280]], border, 1.2, dash)
  }
  p.measure([firstPeak, 277], [firstPeak + period, 277])
  p.label('T · ena perioda', firstPeak + period / 2, 311, amber, 'center', 22)
}

function wohler(p) {
  const x = 86
  const y = 257
  const onset = 207
  const knee = 418
  const limit = 184
  p.box(x, 58, onset - x, y - 58, '#edf0f3')
  p.box(onset, 58, knee - onset, y - 58, '#edf7f4')
  p.box(knee, 58, 551 - knee, y - 58, '#f4eee8')
  p.arrow([x, y], [568, y])
  p.arrow([x, y], [x, 32])
  p.label('σₐ (log)', x - 12, 31, ink, 'right', 19)
  p.label('log N', 564, 290, ink, 'right', 21)
  p.label('Malociklično', 148, 32, muted, 'center', 19)
  p.label('Časovna trdnost', 312, 32, teal, 'center', 20)
  p.label('Trajna trdnost', 490, 32, amber, 'center', 20)
  p.line([[onset, 58], [onset, y]], border, 1.7, dash)
  p.line([[knee, limit], [knee, y]], plum, 1.9, dash)
  p.line([[x, limit], [knee, limit]], plum, 1.9, dash)
  p.curve([102, 79], [[129, 83, 169, 99, onset, 112]], teal, 3.8)
  p.line([[onset, 112], [knee, limit], [550, limit]], teal, 3.8)
  p.circle(knee, limit, 5, plum, paper)
  p.label('σD', x - 9, limit, plum, 'right')
  p.tick(knee, y, 'Nᴅ')
  p.label('Pri izbranem R', 303, 315, muted, 'center', 21)
}

function wohlerPair(p) {
  const x = 88
  const y = 259
  const knee = 356
  p.arrow([x, y], [553, y])
  p.arrow([x, y], [x, 39])
  p.label('σmax', x + 12, 32)
  p.label('N (log)', 550, 292, ink, 'right', 21)
  p.label('Na isti ordinati primerjamo vrh cikla', 540, 33, muted, 'right', 19)
  const series = [
    { path: [[108, 66], [190, 96], [275, 136], [knee, 142], [544, 142]], colour: amber, ratio: 'R = 0', strength: 'σD,₀' },
    { path: [[108, 66], [190, 124], [275, 179], [knee, 203], [544, 203]], colour: teal, ratio: 'R = −1', strength: 'σD,₋₁' },
  ]
  for (const { path, colour, ratio, strength } of series) {
    const [, endY] = path[3]
    p.line(path, colour, 3.6)
    p.line([[x, endY], [knee, endY]], colour, 1.7, dash)
    p.circle(knee, endY, 4.5, colour, paper)
    p.label(strength, x - 10, endY, colour, 'right', 20)
    p.label(ratio, 540, endY - 18, colour, 'right', 22)
  }
  p.label('Vsaka krivulja da po eno trajno vrednost.', 316, 323, muted, 'center', 20)
}

function miner(p) {
  p.label('Iz zgodovine: nᵢ dejanskih ciklov', 60, 33, ink, 'left', 21)
  p.label('Iz S–N: Nᵢ ciklov do porušitve', 60, 63, muted, 'left', 21)
  const y = 125
  const left = 68
  const right = 528
  const width = right - left
  const segments = [
    { share: 0.2, name: 'n₁/N₁', value: '0,20', colour: teal },
    { share: 0.35, name: 'n₂/N₂', value: '0,35', colour: plum },
    { share: 0.15, name: 'n₃/N₃', value: '0,15', colour: amber },
  ]
  p.box(left, y, width, 43, plate)
  let x = left
  for (const { share, name, value, colour } of segments) {
    const length = share * width
    p.box(x, y, length, 43, colour)
    p.label(name, x + length / 2, y + 22, paper, 'center', 20)
    p.label(value, x + length / 2, y + 66, colour, 'center', 22)
    x += length
  }
  p.label('Preostanek', (x + right) / 2, y + 22, ink, 'center', 19)
  p.line([[right, y - 23], [right, 264]], amber, 1.8, dash)
  p.label('Meja D = 1', right - 4, y - 30, amber, 'right', 20)
  p.measure([left, 233], [x, 233], teal)
  p.label('Skupaj D = 0,70', (left + x) / 2, 270, teal, 'center', 23)
  p.label('Vsak blok deliš z dobo pri istem nivoju.', 300, 312, muted, 'center', 20)
}

function smith(p) {
  const originX = 105
  const originY = 205
  const x = mean => originX + mean * 395
  const y = stress => originY - stress * 150
  const upper = mean => Math.min(1, 0.46 + 0.88 * mean)
  const lower = mean => 2 * mean - upper(mean)
  const plateau = (1 - 0.46) / 0.88
  const points = [0, plateau, 1]
  const max = points.map(mean => [x(mean), y(upper(mean))])
  const min = points.map(mean => [x(mean), y(lower(mean))])
  p.polygon([...max, ...min.toReversed()], pale)
  p.arrow([originX, originY], [558, originY])
  p.arrow([originX, 298], [originX, 36])
  p.label('σₘ', 557, originY + 27, ink, 'right')
  p.label('σmax, σmin', 112, 23)
  p.line([[originX, originY], [x(1), y(1)]], border, 1.5, dash)
  p.line(max, teal, 4)
  p.line(min, teal, 4)
  p.label('+σD', 95, y(upper(0)), teal, 'right', 21)
  p.label('−σD', 95, y(lower(0)), teal, 'right', 21)
  p.line([[originX, y(1)], [x(plateau), y(1)]], amber, 1.5, dash)
  p.label('Rₚ₀,₂', 94, y(1), amber, 'right', 21)
  p.label('Zgornja veja', 529, y(1) - 18, teal, 'right', 20)
  p.label('Spodnja veja', 145, 283, teal, 'left', 20)
  const intersection = 0.46 / (2 - 0.88)
  const peak = [x(intersection), y(2 * intersection)]
  p.line([[originX, originY], peak, [x(0.55), y(1.1)]], plum, 2.4)
  p.line([[originX, peak[1]], peak, [peak[0], originY]], plum, 1.8, dash)
  p.circle(...peak, 5, plum, paper)
  p.circle(peak[0], originY, 4.5, plum, paper)
  p.label('R = 0', x(0.55) - 13, y(1.1) - 5, plum, 'right', 20)
  p.label('σmin = 0', peak[0], originY + 25, plum, 'center', 20)
  p.label('Od zgornje veje odčitaš vrh cikla.', 340, 317, muted, 'center', 21)
}

function notch(p) {
  const left = 70
  const right = 329
  const center = 200
  const middle = 172
  const outer = 83
  const inner = 42
  const neckTop = middle - inner
  const neckBottom = middle + inner
  const top = Array.from({ length: 25 }, (_, index) => {
    const offset = (index - 12) * 6
    const halfHeight = inner + (outer - inner) * (1 - Math.cos(Math.PI * offset / 72)) / 2
    return [center + offset, middle - halfHeight]
  })
  const bottom = top.toReversed().map(([x, y]) => [x, 2 * middle - y])
  p.polygon([[left, middle - outer], ...top, [right, middle - outer],
    [right, middle + outer], ...bottom, [left, middle + outer]], plate, border, 2.5)
  for (const fraction of [-0.82, -0.75, -0.35, 0, 0.35, 0.75, 0.82]) {
    const startY = middle + outer * fraction
    const neckY = middle + inner * fraction
    p.curve([left, startY], [
      [125, startY, 150, startY, 168, (startY + neckY) / 2],
      [184, neckY, 191, neckY, center, neckY],
      [209, neckY, 216, neckY, 232, (startY + neckY) / 2],
      [250, startY, 270, startY, right, startY],
    ], teal, Math.abs(fraction) > 0.7 ? 2.2 : 1.5)
  }
  p.line([[center, neckTop], [center, neckBottom]], amber, 2, dash)
  p.circle(center, neckTop, 4.5, amber, paper)
  p.circle(center, neckBottom, 4.5, amber, paper)
  p.arrow([left - 8, middle], [20, middle], ink, 2.2)
  p.arrow([right + 8, middle], [373, middle], ink, 2.2)
  p.label('F', 33, middle - 20)
  p.label('F', 365, middle - 20, ink, 'right')
  p.label('Koren zareze', center, 56, amber, 'center', 21)
  p.line([[center, 72], [center, neckTop - 8]], amber, 1.6)
  p.label('Neto prerez', center, 291, muted, 'center', 21)
  p.line([[center, neckBottom + 8], [center, 270]], amber, 1.6)
  p.label('Napetost v prerezu', 489, 56, ink, 'center', 21)
  p.arrow([404, neckBottom + 15], [404, neckTop - 15], muted, 1.8, 8)
  p.arrow([404, neckBottom + 15], [572, neckBottom + 15], muted, 1.8, 8)
  p.label('σ', 572, neckBottom + 36, ink, 'right', 20)
  p.line([[490, neckTop], [490, neckBottom]], border, 2, dash)
  p.curve([548, neckTop], [
    [517, neckTop + 8, 467, neckTop + 16, 465, middle],
    [467, neckBottom - 16, 517, neckBottom - 8, 548, neckBottom],
  ], teal, 3.4)
  p.label('σlok', 553, neckTop - 16, amber, 'right', 20)
  p.label('σnom', 490, neckBottom + 37, muted, 'center', 20)
  p.label('Povprečje ostane F/A.', 492, 291, muted, 'center', 20)
}

export const dynamicsDiagrams = { loads, cycle, wohler, 'wohler-pair': wohlerPair, miner, smith, notch }
