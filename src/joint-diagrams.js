const ink = '#203648'
const muted = '#486272'
const teal = '#17665d'
const pale = '#d9eeea'
const amber = '#985721'
const plum = '#785175'
const plate = '#dce7ec'
const border = '#77909e'
const dash = [7, 6]

function weldResidual(_ctx, p) {
  p.box(102, 52, 396, 57, plate, border)
  p.box(276, 52, 48, 57, '#b8ddd6', teal)
  for (let x = 281; x < 323; x += 8) {
    p.line([[x, 59], [x, 102]], teal, 1)
  }
  p.label('Zvar', 300, 28, teal, 'center')
  p.label('Osnovni material', 189, 80, muted, 'center', 20)
  p.line([[276, 111], [276, 229]], border, 1.5, dash)
  p.line([[324, 111], [324, 229]], border, 1.5, dash)

  p.arrow([92, 229], [539, 229])
  p.arrow([102, 298], [102, 132])
  p.label('σz', 89, 143, ink, 'right')
  p.label('0', 87, 229, ink, 'right', 20)
  p.label('x po širini', 547, 300, ink, 'right', 22)
  // The signed areas are balanced in this free, constant-thickness schematic.
  p.curve([102, 229], [[156, 251.2, 210, 251.2, 264, 229]], amber)
  p.curve([264, 229], [[288, 129, 312, 129, 336, 229]], teal)
  p.curve([336, 229], [[390, 251.2, 444, 251.2, 498, 229]], amber)
  p.label('+ nateg', 337, 155, teal)
  p.label('− tlak', 208, 290, amber, 'center')
  p.label('− tlak', 391, 290, amber, 'center')
}

function solderCapillary(ctx, p) {
  p.label('Omočljiva reža', 130, 44, ink, 'center')
  p.box(51, 101, 156, 43, plate, border)
  p.box(51, 185, 156, 43, plate, border)
  ctx.beginPath()
  ctx.moveTo(51, 144)
  ctx.lineTo(190, 144)
  ctx.quadraticCurveTo(168, 164.5, 190, 185)
  ctx.lineTo(51, 185)
  ctx.closePath()
  ctx.fillStyle = '#b8ddd6'
  ctx.fill()
  p.arrow([76, 165], [145, 165], teal)
  p.curve([190, 144], [[176, 154, 176, 175, 190, 185]], teal, 3)
  p.line([[207, 144], [239, 144]], amber, 1.5)
  p.line([[207, 185], [239, 185]], amber, 1.5)
  p.measure([229, 146], [229, 183])
  p.label('g', 245, 164, amber)
  p.label('Staljeni lot', 122, 262, teal, 'center', 22)

  p.box(327, 80, 29, 151, '#f2e3d3')
  p.axes(327, 232, 'g [mm]', 'Δp [Pa]', 562, 65)
  p.curve([356, 99], [
    [362, 135, 375, 167, 400, 183],
    [430, 201, 485, 210, 546, 216],
  ])
  p.line([[356, 84], [356, 232]], amber, 1.5, dash)
  p.label('Pretesna reža', 438, 296, amber, 'center', 20)
  p.line([[367, 296], [338, 296], [338, 245]], amber, 1.5)
}

function adhesiveAging(_ctx, p) {
  p.label('Vrsta lepila', 147, 24, ink, 'center')
  p.label('Vpliv okolja', 452, 24, ink, 'center')
  p.axes(55, 226, 'T [°C]', 'τKB [MPa]', 279, 57)
  p.axes(352, 226, 't [tedni]', 'τKB [MPa]', 574, 57)

  p.curve([63, 117], [
    [104, 87, 146, 81, 169, 112],
    [196, 146, 205, 196, 263, 211],
  ], teal)
  p.curve([63, 153], [
    [128, 150, 203, 151, 263, 164],
  ], plum)
  p.curve([361, 93], [
    [401, 140, 457, 151, 565, 155],
  ], teal)
  p.curve([361, 93], [
    [397, 161, 451, 184, 565, 196],
  ], plum)

  p.line([[55, 281], [83, 281]], teal, 4)
  p.label('Za sobno T', 94, 281, teal, 'left', 21)
  p.line([[55, 312], [83, 312]], plum, 4)
  p.label('Za povišano T', 94, 312, plum, 'left', 21)
  p.line([[352, 281], [380, 281]], teal, 4)
  p.label('Na zraku', 391, 281, teal, 'left', 21)
  p.line([[352, 312], [380, 312]], plum, 4)
  p.label('V slani vodi', 391, 312, plum, 'left', 21)
}

function adhesiveMechanisms(_ctx, p) {
  p.label('Fizikalna vez', 101, 37, ink, 'center', 22)
  p.label('Kemična vez', 300, 37, ink, 'center', 22)
  p.label('Mehanska vez', 499, 37, ink, 'center', 22)
  p.line([[199, 61], [199, 270]], border, 1.5, dash)
  p.line([[401, 61], [401, 270]], border, 1.5, dash)

  for (const x of [25, 224]) {
    p.box(x, 101, 150, 55, pale, teal)
    p.box(x, 181, 150, 62, plate, border)
    for (const offset of [26, 75, 124]) {
      p.circle(x + offset, 147, 6, teal)
      p.circle(x + offset, 190, 6, ink)
    }
  }
  for (const offset of [26, 75, 124]) {
    p.line([[25 + offset, 156], [25 + offset, 180]], amber, 3, [3, 5])
    p.line([[224 + offset, 150], [224 + offset, 187]], plum, 3)
  }
  p.label('Privlak', 100, 274, amber, 'center', 21)
  p.label('Kemijska vez', 299, 274, plum, 'center', 21)

  const interfacePoints = [[424, 168], [449, 168], [455, 199], [476, 196], [482, 164],
    [502, 164], [510, 207], [530, 207], [541, 171], [574, 171]]
  p.polygon([[424, 101], [574, 101], ...interfacePoints.slice().reverse()], pale, teal)
  p.polygon([...interfacePoints, [574, 243], [424, 243]], plate, border)
  p.line(interfacePoints, teal, 3)
  p.arrow([523, 135], [519, 198], amber, 2.5, 10)
  p.label('Sidranje', 499, 274, amber, 'center', 21)

  p.box(154, 310, 20, 15, pale, teal)
  p.label('Lepilo', 184, 317, muted, 'left', 20)
  p.box(322, 310, 20, 15, plate, border)
  p.label('Podlaga', 352, 317, muted, 'left', 20)
}

function adhesiveConcentration(_ctx, p) {
  p.box(109, 72, 286, 35, plate, border)
  p.box(205, 107, 190, 13, '#b8ddd6', teal)
  p.box(205, 120, 286, 35, plate, border)
  p.measure([206, 49], [395, 49])
  p.label('l', 300, 32, amber, 'center', 23)
  p.arrow([108, 89], [56, 89])
  p.arrow([492, 137], [544, 137])
  p.label('F', 60, 67, ink, 'center')
  p.label('F', 548, 158, ink, 'center')
  p.line([[205, 157], [205, 283]], border, 1.5, dash)
  p.line([[395, 157], [395, 283]], border, 1.5, dash)
  p.line([[396, 89], [527, 89]], border, 1.5, dash)
  p.measure([516, 91], [516, 135])
  p.label('e', 530, 113, amber, 'left', 22)

  p.axes(193, 284, 's', 'τ(s)', 433, 174)
  p.line([[205, 230], [395, 230]], amber, 1.7, dash)
  p.curve([205, 195], [
    [229, 230, 256, 247, 300, 247],
    [344, 247, 371, 230, 395, 195],
  ])
  p.circle(205, 195, 4, teal)
  p.circle(395, 195, 4, teal)
  p.label('Robna vrhova', 326, 177, teal, 'center', 21)
  p.label('τ̄', 404, 230, amber, 'left', 22)
}

function weldCriticalPlanes(_ctx, p) {
  p.label('Soležni zvar', 143, 36, ink, 'center', 25)
  p.label('Kotni zvar', 452, 36, ink, 'center', 25)
  p.line([[296, 67], [296, 269]], border, 1.5, dash)

  p.box(34, 114, 222, 65, plate, border)
  p.box(132, 114, 26, 65, pale, teal)
  p.line([[145, 105], [145, 188]], teal, 4)
  p.arrow([146, 145], [200, 145], amber)
  p.label('σ⊥', 198, 123, amber, 'center')
  p.measure([96, 114], [96, 179], plum)
  p.label('t', 80, 146, plum, 'center')
  p.label('Polni prerez', 145, 218, teal, 'center', 23)

  p.box(337, 194, 215, 41, plate, border)
  p.box(380, 72, 39, 122, plate, border)
  p.polygon([[419, 194], [419, 100], [513, 194]], pale, teal)
  const root = [419, 194]
  const face = [466, 147]
  p.measure(root, face, plum)
  p.line([[460, 153], [466, 159], [472, 153]], plum, 1.6)
  p.label('a', 438, 171, plum, 'right', 24)
  p.arrow([446, 167], [475, 196], amber, 2, 9)
  p.label('σ⊥', 486, 204, amber, 'left')
  p.label('Grlo zvara', 452, 262, teal, 'center', 23)
  p.label('Os zvara poteka v globino skice.', 300, 310, muted, 'center', 21)
}

function weldStressComponents(_ctx, p) {
  p.polygon([[113, 127], [423, 83], [496, 202], [186, 246]], pale, teal)
  p.line([[144, 178], [458, 134]], border, 1.5, dash)
  const origin = [280, 161]
  p.arrow(origin, [408, 143], teal, 3)
  p.arrow(origin, [329, 241], plum, 3)
  p.arrow(origin, [253, 58], amber, 3)
  p.circle(...origin, 4, ink)
  p.label('σ⊥', 218, 37, amber, 'center')
  p.label('Pravokotno na grlo', 269, 37, amber, 'left', 21)
  p.label('τ∥', 422, 130, teal)
  p.label('τ⊥', 344, 244, plum)
  p.label('Os zvara', 85, 184, muted, 'left', 21)
  p.label('Strižni puščici ležita v grlu.', 303, 302, ink, 'center', 22)
}

function weldConsoleStatic(_ctx, p) {
  const fixed = 121
  const loaded = 505
  p.box(fixed, 57, loaded - fixed, 32, plate, border)
  p.line([[fixed, 39], [fixed, 100]], ink, 3)
  for (let y = 41; y < 97; y += 11) p.line([[fixed, y], [fixed - 14, y + 9]], border, 1.5)
  p.arrow([loaded, 31], [loaded, 109], amber)
  p.label('F', loaded + 13, 36, amber)
  p.label('Vpetje', 110, 30, teal, 'right')
  p.measure([fixed, 109], [loaded, 109])
  p.label('L', 305, 131, amber, 'center')

  p.polygon([[fixed, 173], [loaded, 173], [fixed, 226]], pale)
  p.arrow([fixed, 173], [536, 173])
  p.line([[fixed, 173], [fixed, 226], [loaded, 173]], teal, 3.2)
  p.label('M', 104, 173, ink, 'right')
  p.label('−FL', 105, 226, teal, 'right')
  p.label('0', 506, 151, ink, 'center', 20)
  p.label('x', 539, 173, ink)

  p.polygon([[fixed, 272], [loaded, 272], [loaded, 309], [fixed, 309]], pale)
  p.arrow([fixed, 309], [536, 309])
  p.line([[fixed, 309], [fixed, 272], [loaded, 272], [loaded, 309]], teal, 3.2)
  p.label('|T|', 104, 309, ink, 'right')
  p.label('F', 105, 272, teal, 'right')
  p.label('x', 539, 309, ink)
}

function weldConsoleComponents(_ctx, p) {
  const [cutX, cutY, loadX, loadY] = [100, 203, 430, 107]
  p.box(cutX, cutY - 14, loadX - cutX, 28, plate, border)
  p.box(loadX - 10, loadY, 20, cutY - loadY, plate, border)
  p.line([[cutX, 163], [cutX, 238]], ink, 3)
  for (let y = 166; y < 230; y += 12) p.line([[cutX, y], [cutX - 12, y + 9]], border, 1.5)
  p.circle(loadX, loadY, 49, '#edf4f8', border)
  p.circle(loadX, loadY, 6, ink)
  p.arrow([loadX, loadY], [521, loadY], amber, 3)
  p.arrow([loadX, loadY], [loadX, 178], plum, 3)
  p.label('F_x', 490, 85, amber, 'center')
  p.label('F_y', 450, 160, plum)
  p.label('Os kolesa', 354, 53, muted, 'right', 22)
  p.line([[363, 53], [388, 53], [418, 95]], muted, 1.5)
  p.circle(cutX, cutY, 4, teal)
  p.label('Težišče reza', 111, 240, teal, 'left', 21)
  p.line([[cutX, 216], [cutX, 278]], border, 1.5, dash)
  p.line([[loadX, 218], [loadX, 278]], border, 1.5, dash)
  p.line([[loadX + 14, cutY], [557, cutY]], border, 1.5, dash)
  p.line([[523, loadY], [557, loadY]], border, 1.5, dash)
  p.measure([cutX, 273], [loadX, 273], amber)
  p.measure([551, loadY], [551, cutY], plum)
  p.label('x – ročica F_y', 265, 300, amber, 'center', 21)
  p.label('y', 565, 155, plum)
}

function weldTProfile(_ctx, p) {
  const neutral = 138
  const top = 61
  const bottom = 250
  const sigmaZero = 394
  p.polygon([[90, top], [262, top], [262, 101], [201, 101], [201, bottom],
    [153, bottom], [153, 101], [90, 101]], plate, border)
  p.arrow([175, neutral], [59, neutral], ink, 2)
  p.arrow([175, neutral], [175, 27], ink, 2)
  p.label('z', 55, neutral + 16, ink, 'left')
  p.label('y', 188, 31, ink, 'left')
  p.circle(175, neutral, 4, ink)
  p.label('Pasnica', 245, 80, muted, 'right')
  p.label('Stojina', 169, 282, muted, 'center')
  p.line([[94, top], [475, top]], border, 1.4, dash)
  p.line([[88, neutral], [526, neutral]], border, 1.4, dash)
  p.line([[151, bottom], [394, bottom]], border, 1.4, dash)

  p.polygon([[sigmaZero, top], [465, top], [sigmaZero, neutral]], pale)
  p.polygon([[sigmaZero, neutral], [291, bottom], [sigmaZero, bottom]], '#f2e3d3')
  p.arrow([sigmaZero, 269], [sigmaZero, 34], ink, 2)
  p.arrow([276, neutral], [525, neutral], ink, 2)
  p.line([[465, top], [sigmaZero, neutral], [291, bottom]], teal, 3.4)
  p.label('Nateg +', 465, 41, teal, 'center', 23)
  p.label('Tlak −', 296, 271, amber, 'center', 23)
  p.label('σ', 531, neutral + 3, ink)
  p.label('σ = 0 na težiščni osi', 397, 312, muted, 'center', 21)
}

function weldTProfileShear(_ctx, p) {
  const [zero, top, transition, bottom] = [332, 61, 101, 250]
  p.polygon([[90, top], [262, top], [262, transition], [201, transition], [201, bottom],
    [153, bottom], [153, transition], [90, transition]], plate, border)
  p.label('Pasnica', 245, 80, muted, 'right')
  p.label('Stojina', 169, 282, muted, 'center')
  p.line([[94, top], [zero, top]], border, 1.4, dash)
  p.line([[201, transition], [462, transition]], border, 1.4, dash)
  p.line([[151, bottom], [zero, bottom]], border, 1.4, dash)
  p.arrow([zero, 269], [zero, 34], ink, 2)
  p.arrow([zero, 267], [547, 267], ink, 2)
  p.curve([zero, top], [[339, 73, 354, 96, 366, transition]], teal, 3.3)
  p.line([[366, transition], [440, transition]], teal, 3.3)
  p.curve([440, transition], [
    [465, 126, 470, 141, 457, 174],
    [442, 210, 385, 240, zero, bottom],
  ], teal, 3.3)
  p.label('τ', 547, 291, ink)
  p.label('Ožja stojina', 464, 83, teal, 'center', 22)
  p.label('Skok na stiku', 485, 134, teal, 'left', 18)
  p.label('τ = 0 na obeh robovih', 412, 310, muted, 'center', 21)
}

function weldTThroats(_ctx, p) {
  p.label('Vodoravno grlo ob pasnici', 300, 34, ink, 'center', 24)
  p.box(146, 72, 308, 23, pale, teal)
  p.box(225, 133, 23, 114, pale, teal)
  p.box(352, 133, 23, 114, pale, teal)
  p.line([[146, 116], [454, 116], [454, 97]], border, 1.4, dash)
  p.line([[248, 116], [248, 247], [352, 247], [352, 116]], border, 1.4, dash)
  p.arrow([300, 143], [300, 56], ink, 2)
  p.arrow([300, 143], [117, 143], ink, 2)
  p.circle(300, 143, 4, ink)
  p.label('y', 316, 59, ink)
  p.label('z', 105, 153, ink)
  p.arrow([236.5, 151], [236.5, 219], plum, 3)
  p.arrow([363.5, 151], [363.5, 219], plum, 3)
  p.label('a', 205, 215, teal, 'center')
  p.label('Navpični grli ob stojini', 300, 280, ink, 'center', 23)
  p.label('Puščici označujeta prenos prečne sile.', 300, 315, plum, 'center', 20)
}

function solderTube(_ctx, p) {
  p.box(83, 115, 269, 26, plate, border)
  p.box(83, 199, 269, 26, plate, border)
  p.box(244, 77, 269, 32, plate, border)
  p.box(244, 231, 269, 32, plate, border)
  p.box(244, 109, 108, 6, '#b8ddd6', teal)
  p.box(244, 225, 108, 6, '#b8ddd6', teal)
  p.line([[62, 170], [535, 170]], border, 1.4, dash)
  p.arrow([84, 170], [37, 170], ink, 2.5)
  p.arrow([512, 170], [560, 170], ink, 2.5)
  p.label('F', 43, 149, ink)
  p.label('F', 557, 149, ink, 'right')
  p.line([[352, 112], [459, 112]], border, 1.1, [4, 4])
  p.line([[352, 228], [459, 228]], border, 1.1, [4, 4])
  p.measure([451, 112], [451, 228], plum)
  p.label('d', 467, 170, plum)
  p.measure([244, 287], [352, 287], amber)
  p.line([[244, 267], [244, 291]], border, 1.3, dash)
  p.line([[352, 237], [352, 291]], border, 1.3, dash)
  p.label('b', 298, 309, amber, 'center')
  p.label('Lot v strigu', 142, 40, teal, 'center', 23)
  p.line([[197, 50], [213, 86], [261, 112]], teal, 1.7)
}

function solderLap(_ctx, p) {
  p.box(91, 94, 291, 46, plate, border)
  p.box(218, 149, 291, 46, plate, border)
  p.box(218, 140, 164, 9, '#b8ddd6', teal)
  p.arrow([92, 117], [37, 117])
  p.arrow([508, 172], [563, 172])
  p.label('F', 42, 94, ink)
  p.label('F', 555, 149, ink, 'right')
  p.label('Lot v strigu', 301, 51, teal, 'center')
  p.line([[300, 70], [300, 139]], teal, 1.6)
  p.line([[218, 199], [218, 243]], border, 1.5, dash)
  p.line([[382, 199], [382, 243]], border, 1.5, dash)
  p.measure([218, 238], [382, 238])
  p.label('Dolžina preklopa ℓ', 300, 267, amber, 'center', 22)
}

function boltPreload(_ctx, p) {
  const [x0, xV, xT, y0, yV] = [93, 297, 500, 247, 120]
  p.axes(x0, y0, 'Pomik', 'Sila F', 550, 44)
  p.line([[x0, y0], [xV, yV], [411, 49]], teal, 4)
  p.line([[183, 49], [xV, yV], [xT, y0]], plum, 4)
  p.line([[x0, yV], [xV, yV], [xV, y0]], amber, 1.5, dash)
  p.circle(xV, yV, 5, amber)
  p.label('Fᵥ', 79, yV, amber, 'right')
  p.label('Vijak', 420, 42, teal)
  p.label('Vpeti deli', 473, 193, plum, 'center')
  p.measure([x0, 291], [xV, 291], teal)
  p.measure([xV, 291], [xT, 291], plum)
  p.label('fₛ – raztezek', 195, 316, teal, 'center', 21)
  p.label('fₜ – skrček', 398, 316, plum, 'center', 21)
}

function boltLoadShare(_ctx, p) {
  const [x0, xV, xB, y0, yV, yS, yT] = [84, 232, 331, 246, 145, 96, 207]
  p.axes(x0, y0, 'Pomik', 'Sila F', 550, 45)
  p.line([[91, 215], [xV, yV], [xB, yS], [436, 44]], teal, 4)
  p.line([[104, 65], [xV, yV], [xB, yT], [393, y0]], plum, 4)
  p.line([[x0, yV], [477, yV]], amber, 1.5, dash)
  p.line([[xV, yV], [xV, y0]], border, 1.5, dash)
  p.line([[xB, yS], [xB, y0]], border, 1.5, dash)
  p.line([[xB, yS], [477, yS]], border, 1.5, dash)
  p.line([[xB, yT], [477, yT]], border, 1.5, dash)
  p.circle(xV, yV, 5, amber)
  p.circle(xB, yS, 5, teal)
  p.circle(xB, yT, 5, plum)
  p.label('Fᵥ', 72, yV, amber, 'right')
  p.measure([368, yS + 2], [368, yV - 2], teal)
  p.label('ΔFₛ', 383, 119, teal)
  p.measure([368, yV + 2], [368, yT - 2], plum)
  p.label('Padec stiska', 383, 165, plum, 'left', 19)
  p.measure([477, yS + 2], [477, yT - 2], amber)
  p.label('F_B', 493, 152, amber)
  p.measure([xV, 284], [xB, 284], ink)
  p.label('Δf', 281, 312, ink, 'center', 22)
}

function boltJointTypes(_ctx, p) {
  p.label('Prilagodni spoj', 148, 32, ink, 'center', 24)
  p.label('Prednapeti torni spoj', 455, 32, ink, 'center', 24)
  p.line([[299, 64], [299, 265]], border, 1.5, dash)
  for (const [center, hole] of [[148, 12], [450, 21]]) {
    const shaftWidth = 12
    for (const top of [104, 151]) {
      p.box(center - 100, top, 100 - hole, 47, plate, border)
      p.box(center + hole, top, 100 - hole, 47, plate, border)
    }
    p.box(center - shaftWidth, 85, 2 * shaftWidth, 130, '#f3e5ed', plum)
    p.box(center - 25, 82, 50, 22, '#f3e5ed', plum)
    p.box(center - 25, 198, 50, 21, '#f3e5ed', plum)
    p.arrow([center - 65, 125], [center - 126, 125], ink)
    p.arrow([center + 65, 174], [center + 126, 174], ink)
    p.label('F', center - 122, 103, ink, 'center', 22)
    p.label('F', center + 122, 153, ink, 'center', 22)
  }
  p.circle(160, 125, 4, amber)
  p.circle(136, 173, 4, amber)
  p.label('Stik stebla z izvrtino', 148, 260, amber, 'center', 21)
  p.arrow([415, 108], [415, 141], teal, 2.5, 9)
  p.arrow([485, 195], [485, 162], teal, 2.5, 9)
  p.arrow([364, 148], [410, 148], amber, 2.5, 9)
  p.arrow([537, 155], [491, 155], amber, 2.5, 9)
  p.label('Trenje med ploščama', 448, 260, amber, 'center', 21)
}

export const jointDiagrams = {
  'weld-critical-planes': weldCriticalPlanes,
  'weld-stress-components': weldStressComponents,
  'weld-residual': weldResidual,
  'weld-console-static': weldConsoleStatic,
  'weld-console-components': weldConsoleComponents,
  'weld-t-profile': weldTProfile,
  'weld-t-profile-shear': weldTProfileShear,
  'weld-t-throats': weldTThroats,
  'solder-capillary': solderCapillary,
  'solder-tube': solderTube,
  'solder-lap': solderLap,
  'adhesive-aging': adhesiveAging,
  'adhesive-mechanisms': adhesiveMechanisms,
  'adhesive-concentration': adhesiveConcentration,
  'bolt-preload': boltPreload,
  'bolt-load-share': boltLoadShare,
  'bolt-joint-types': boltJointTypes,
}
