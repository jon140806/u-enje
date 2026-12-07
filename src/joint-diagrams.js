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
  p.curve([102, 229], [
    [153, 241, 161, 268, 210, 265],
    [236, 262, 251, 247, 264, 229],
  ], amber)
  p.curve([264, 229], [
    [278, 215, 280, 161, 300, 154],
    [320, 161, 322, 215, 336, 229],
  ], teal)
  p.curve([336, 229], [
    [349, 247, 364, 262, 390, 265],
    [439, 268, 447, 241, 498, 229],
  ], amber)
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

export const jointDiagrams = {
  'weld-residual': weldResidual,
  'solder-capillary': solderCapillary,
  'adhesive-aging': adhesiveAging,
  'adhesive-mechanisms': adhesiveMechanisms,
  'adhesive-concentration': adhesiveConcentration,
}
