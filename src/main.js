
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/barlow-condensed/600.css'
import 'katex/dist/katex.min.css'
import './style.css'
import katex from 'katex'
import { defaultState, loadState, saveState, readImport, makeBackup, mergeBackup } from './data'
import { appVersion, setupPwa } from './pwa'
import { addDays, grade, localDay, progress, studyPlan } from './learning'
import { drawTheoryDiagram } from './diagrams'

const app = document.querySelector('#app')
const sections = {snov:'Snov',naloge:'Naloge',kartice:'Kartice'}
let state = defaultState()
let pending = Promise.resolve()
let notice = ''
let offline = 'Preverjam stanje povezave'
let update
let backupPreview
let cardId
let revealed = false
let manualCards = false
let cardMode = 'mixed'
let lastRequestedCard
let simulation = false
let simulationResults
let simulationQueue = []
let exerciseFilter = ''
let exerciseKind = ''
let prepMode = false
const assessmentBySubject = Object.create(null)
let route
let lectureImageUrl
const day = () => localDay()
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const math = (formula, displayMode=false) => katex.renderToString(formula, {displayMode, throwOnError:false, trust:false})
const rich = value => String(value ?? '').split(/(\$[^$\n]+\$)/g).map((part,i)=>
  i%2 ? math(part.slice(1,-1)) : esc(part).replaceAll('\n','<br>')).join('')
const formulaBlock = value => String(value).split(/(\$[^$\n]+\$)/g).map((part,i)=>{
  if (!part.trim()) return ''
  return i%2 ? `<div class="math-line">${math(part.slice(1,-1),true)}</div>` :
    `<span class="math-prose">${esc(part.trim())}</span>`
}).join('')
const fmt = value => value ? new Date(value + 'T12:00:00').toLocaleDateString('sl-SI', {day:'numeric', month:'short'}) : ''
const formText = (name, label, value='', props='') => `<label>${label}<input name="${name}" value="${esc(value)}" ${props}></label>`
const button = (label, action, attrs='', style='') => `<button type="button" class="${style}" data-action="${action}" ${attrs}>${label}</button>`
const attr = (name, value) => `data-${name}="${esc(value)}"`
const empty = (title, body, extra='') => `<section class="panel empty"><h2>${title}</h2><p>${body}</p>${extra}</section>`
const splitRoute = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(part => {
  try { return decodeURIComponent(part) } catch { return '' }
})
const url = (tab, id='') => '#' + [route.subject,route.assessment,tab,...(id?[id]:[])].map(encodeURIComponent).join('/')
const link = (label, tab, id='', style='') => `<a class="${style}" href="${url(tab,id)}">${label}</a>`
const scope = () => `${route.subject}/${route.assessment}`
const scoped = record => record.subjectId === route.subject && record.assessmentId === route.assessment
const inScope = key => state[key].filter(scoped)
const assessment = () => state.assessments.find(item => item.id === route.assessment && item.subjectId === route.subject)
const subject = () => state.subjects.find(item => item.id === route.subject)
const pack = () => inScope('packs').find(item=>item.preparedId) ?? inScope('packs').find(item=>!item.id.endsWith('/outline'))
const topicList = () => pack()?.topics ?? []
const exerciseList = () => pack()?.exercises ?? []
const topicName = id => topicList().find(topic => topic.id === id)?.title ?? ''
const scopeFields = () => ({subjectId:route.subject,assessmentId:route.assessment})
const find = (key,id) => state[key].find(item => item.id === id)
const upsert = (key, value) => {
  const i = state[key].findIndex(item => item.id === value.id)
  if (i < 0) state[key].push(value)
  else state[key][i] = value
}
function persist() {
  const snapshot = structuredClone(state)
  const write = pending.catch(() => {}).then(() => saveState(snapshot))
  pending = write
  write.catch(error => {
    notice = error.name === 'QuotaExceededError' ? 'Zmanjkalo je prostora. Izvozi kopijo ali uvozi manjše gradivo.' : 'Shranjevanje ni uspelo. ' + error.message
    updateNotice()
  })
  return write
}
function updateNotice() {
  const element = document.querySelector('#notice')
  if (element) {
    element.textContent = notice
    element.hidden = !notice
  }
}
function record(type, data) {
  state.events.push({id:crypto.randomUUID(),...scopeFields(),type,at:new Date().toISOString(),day:day(),...data})
}
function getRoute() {
  const [subjectId, assessmentId, tab, id] = splitRoute()
  const subject = state.subjects.some(s => s.id === subjectId) ? subjectId : state.subjects[0].id
  const allowed = state.assessments.filter(a => a.subjectId === subject)
  const last = assessmentBySubject[subject]
  const assessment = allowed.some(a => a.id === assessmentId) ? assessmentId :
    allowed.find(a=>a.id===last)?.id ?? allowed.find(a=>a.id==='prvi-kolokvij')?.id ?? allowed[0]?.id ?? 'brez'
  assessmentBySubject[subject] = assessment
  return {subject, assessment, tab: (Object.hasOwn(sections,tab) || tab === 'danes') ? tab : 'danes', id}
}
function selectSubject(id) {
  const assessment = assessmentBySubject[id] ?? state.assessments.find(a => a.subjectId === id)?.id ?? 'brez'
  location.hash = `${id}/${assessment}/danes`
}
function render() {
  if (lectureImageUrl) {
    URL.revokeObjectURL(lectureImageUrl)
    lectureImageUrl=undefined
  }
  route = getRoute()
  const selected = assessment()
  const list = state.assessments.filter(a => a.subjectId === route.subject)
  const selectedPack = pack()
  const header = `<header class="mast"><div class="frame bar"><a class="brand" href="${url('danes')}" aria-label="Učnica, danes"><span class="mark" aria-hidden="true">⌑</span> Učnica</a>
    <div class="subjects" aria-label="Predmeti">${state.subjects.map(s => button(esc(s.name),'subject',`${attr('id',s.id)} aria-pressed="${s.id === route.subject}"`)).join('')}${button('<span aria-hidden="true">＋</span>','new-subject','aria-label="Dodaj predmet"','plus')}</div>
    <label class="subject-mobile">Predmet<select id="mobile-subject">${state.subjects.map(s => `<option value="${esc(s.id)}" ${s.id===route.subject?'selected':''}>${esc(s.name)}</option>`).join('')}<option value="+">＋ Dodaj predmet</option></select></label>
    <span class="connection"><i></i><span id="offline">${esc(offline)}</span></span></div></header>`
  const nav = `<div class="workspace"><div class="frame workspace-inner"><a class="today ${route.tab==='danes'?'active':''}" href="${url('danes')}" ${route.tab==='danes'?'aria-current="page"':''}>Danes</a><div class="tabs" aria-label="Oddelek predmeta">${Object.entries(sections).map(([id,title]) => `<a href="${url(id)}" ${route.tab===id?'class="active" aria-current="page"':''}>${title}</a>`).join('')}</div>
    <div class="assessments" aria-label="Ocenjevanja">${list.map(a => button(esc(a.name),'select-assessment',
      `${attr('id',a.id)} aria-pressed="${a.id===route.assessment}"`)).join('')}${button('<span aria-hidden="true">＋</span>','new-assessment','aria-label="Dodaj ocenjevanje"','plus')}</div></div></div>`
  const screens = {danes: todayScreen, snov: topicsScreen, naloge: exercisesScreen, kartice: cardsScreen}
  app.innerHTML = `<a class="skip" href="#content">Preskoči na vsebino</a>${header}${nav}<main class="frame" id="content" tabindex="-1">
    <div id="notice" role="status" ${notice?'':'hidden'}>${esc(notice)}</div>
    <div id="update" ${update?'':'hidden'}>Na voljo je nova različica. ${button('Posodobi','update')}</div>
    ${progressOverview(selectedPack)}
    ${screens[route.tab](selected, selectedPack)}
  </main><footer class="frame footer"><span>Podatki so shranjeni v tem brskalniku.</span><span>Različica ${esc(appVersion)} · ${button('Varnostna kopija','backup-dialog','','text-button')}</span></footer>
  <dialog id="dialog" aria-labelledby="dialog-title"></dialog>`
  drawFigures()
}
function drawFigures() {
  for (const canvas of document.querySelectorAll('canvas[data-sketch]')) sketch(canvas)
  for (const canvas of document.querySelectorAll('canvas[data-diagram]')) drawTheoryDiagram(canvas)
  syncMathFocus()
  document.fonts.ready.then(syncMathFocus)
}
function syncMathFocus() {
  for (const line of document.querySelectorAll('.math-line')) line.tabIndex=line.scrollWidth>line.clientWidth ? 0 : -1
}
function headline(title, label='') {
  return `<header class="page-title"><div class="context">${esc(subject().name)}${assessment() ? ' / ' + esc(assessment().name) : ''}</div><h1>${title}</h1>${label ? `<p>${label}</p>`:''}</header>`
}
function todayScreen(selected, selectedPack) {
  const hasContent = Boolean(selectedPack?.topics.length)
  const core = topicList().filter(t=>!t.optional&&!t.provisional).sort((a,b)=>
    ['visok','srednji','navaden'].indexOf(a.priority??'navaden')-['visok','srednji','navaden'].indexOf(b.priority??'navaden'))
  const goal = core.find(t => progress(t.id,inScope('events'),exerciseList()) === 'Ponovi po napakah')
    ?? core.find(t => ['Novo','V vaji'].includes(progress(t.id,inScope('events'),exerciseList())))
    ?? core[0] ?? topicList()[0]
  const config = selected ?? {date:'',minutes:35}
  const planId = scope() + '/plan'
  let saved = find('plans',planId)
  if (hasContent && selected && !saved) {
    saved={id:planId,...scopeFields(),start:day(),done:[],log:[]}
    upsert('plans',saved)
    persist()
  }
  const start = saved?.start ?? day()
  const plan = studyPlan(topicList().filter(item => !item.optional && !item.provisional),exerciseList(),start,config.date,config.minutes ?? 35)
  const next = plan.rows.find(row => !(saved?.done ?? []).includes(row.day))
  const other = state.assessments.filter(a => a.id!==route.assessment).flatMap(a => {
    const p = state.plans.find(item => item.subjectId===a.subjectId && item.assessmentId===a.id)
    if (!p || p.start > day() || p.done?.includes(day()) || !studyPlan([],[],p.start,a.date,a.minutes??35).rows.some(row=>row.day===day())) return []
    return [{...a,subject:state.subjects.find(s => s.id===a.subjectId)?.name}]
  })
  const title = selected?.name ?? 'Začni s predmetom'
  return `<section class="hero"><div class="hero-copy"><div class="context">${esc(subject().name)}</div><h1>${esc(title)}</h1>
   <p>${hasContent ? `${esc(goal.title)}. Začni s kratko razlago, nato reši en korak.` : 'Vsebina za to ocenjevanje je še v pripravi.'}</p>
   ${hasContent ? `<div class="actions">${link('Začni učenje','snov',goal.id,'primary')}</div>` : ''}
   </div><div class="hero-figure"><canvas data-sketch="hero" width="460" height="270" role="img" aria-label="Natezna palica z dvema nasprotnima silama in označenim prečnim prerezom"></canvas></div></section>
   <section class="agenda"><div><h2>Načrt učenja</h2>${selected ? button('Nastavi datum in čas','settings','','outline') : button('Dodaj ocenjevanje','new-assessment','','outline')}</div>
   ${hasContent ? `<p>${config.minutes ?? 35} minut na dan${config.date ? ' · Kolokvij ' + fmt(config.date) : ''}</p>
    ${other.length ? `<p>Danes še ${other.map(a=>`<a href="#${esc(a.subjectId)}/${esc(a.id)}/danes">${esc(a.subject)} (${a.minutes ?? 35} min)</a>`).join(', ')}.</p>`:''}
    ${plan.omitted.length ? `<p class="warning">V ta razpored se ne uvrstijo ${esc(plan.omitted.join(', '))}. Dosegljive so v zavihku Snov.</p>`:''}
    ${next && next.day < day() ? button('Prestavi preostale dni na danes','shift','','outline') : ''}
    <ol class="schedule">${plan.rows.map((row,i) => {
      const completed = saved?.done?.includes(row.day)
      return `<li class="${next?.day===row.day?'current':''}"><div><strong>${fmt(row.day)}</strong><small>${completed?'Opravljeno':row.final?'Ponovitev':'Dan ' + (i+1)}</small></div><div><strong>${row.final?'Poskusni preizkus':esc(row.focus.map(topicName).join(' · ') || 'Priklic snovi')}</strong><small>${row.blocks.map(b=>`${b.text} ${b.minutes} min`).join(' · ')}</small>${row.exercise&&!row.final?link('Odpri nalogo','naloge',row.exercise):''}${row.final?button('Zaženi preizkus','simulate','','text-button'):''}</div>${next?.day===row.day ? button('Opravljeno','done',attr('day',row.day),'outline'):''}</li>`
    }).join('')}</ol>${saved?.log?.length ? `<p class="source">Zaključeni sklopi · ${saved.log.map(fmt).join(', ')}</p>`:''}` : '<p>Razpored bo na voljo skupaj z učno vsebino.</p>'}
   </section>
   ${selectedPack?.note ? `<section class="scope-note"><h2>Obseg ocenjevanja</h2><p>${rich(selectedPack.note)}</p>
   ${selectedPack.status==='draft'&&!selected?.scopeConfirmed?button('Potrdi prikazani obseg','confirm-scope','','outline'):''}</section>`:''}
   ${selectedPack?.links?.length ? `<section class="scope-note"><h2>Dodatni javni viri</h2><ul>${selectedPack.links.filter(item=>item.url.startsWith('https://')).map(item=>`<li><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.title)}</a></li>`).join('')}</ul></section>`:''}`
}

function theoryFigure(diagram) {
  return `<figure class="theory-figure">
    <canvas width="600" height="340" data-diagram="${esc(diagram.kind)}" role="img" aria-label="${esc(diagram.caption)}"></canvas>
    <figcaption>${rich(diagram.caption)}</figcaption>
  </figure>`
}
function lectureIndex(topics,current) {
  const groups=new Map()
  for (const topic of topics) {
    const group=topic.lecture?.group ?? (topic.optional?'Izbirno':'Poglavja')
    if (!groups.has(group)) groups.set(group,[])
    groups.get(group).push(topic)
  }
  return `<nav class="theory-index" tabindex="-1" aria-label="Kazalo predavanj"><h2>Kazalo predavanj</h2>
    ${[...groups].map(([group,items])=>`<div class="lecture-group"><h3>${esc(group)}</h3><ul>${items.map(item=>
      `<li><a href="${url('snov',item.id)}" ${item===current?'aria-current="page"':''}>${esc(item.title)}</a></li>`).join('')}</ul></div>`).join('')}</nav>`
}

function lectureFigure(diagram) {
  const annotations=(diagram.labels ?? []).map(label=>
    `<span class="sketch-label" style="--label-x:${label.x}%;--label-y:${label.y}%">${esc(label.text)}</span>`).join('')
  return `<figure class="lecture-figure"><div class="diagram-stage">
    <canvas width="600" height="340" data-diagram="${esc(diagram.kind)}" role="img" aria-label="${esc(diagram.caption)}"></canvas>
    ${annotations}</div><figcaption>${rich(diagram.caption)}</figcaption></figure>`
}
function lecturePanel(frame,i) {
  const sketches=frame.sketches ?? [{...frame.diagram,labels:frame.labels}]
  const explanation=frame.explanation ?? frame.reason ?? frame.points?.[0]?.text
  return `<section class="lecture-panel" id="lecture-${esc(frame.id)}" tabindex="-1">
    <header class="lecture-panel-title"><span aria-hidden="true">${i+1}</span><h2>${esc(frame.title)}</h2>
      ${frame.archive ? `<span class="archive-marker" title="${esc(frame.archive)}">V starih vprašanjih</span>`:''}</header>
    ${explanation ? `<p class="lecture-explanation">${rich(explanation)}</p>`:''}
    <div class="lecture-visual ${sketches.length>1?'sketch-gallery':''}">${sketches.map(lectureFigure).join('')}</div>
    ${frame.formula || frame.symbols?.length?`<div class="lecture-equation">
      ${frame.formula?`<div class="equation-values">${formulaBlock(frame.formula)}</div>`:''}
      ${frame.symbols?.length?`<dl class="formula-symbols" aria-label="Pomen simbolov">${frame.symbols.map(symbol=>
        `<div><dt>${rich(symbol.symbol)}</dt><dd>${rich(symbol.meaning)}</dd></div>`).join('')}</dl>`:''}
    </div>`:''}
    <p class="source lecture-reference">${esc(frame.source)}${frame.archive ? `<span class="archive-reference">Arhiv · ${esc(frame.archive)}</span>`:''}</p>
  </section>`
}
function lectureBody(topic) {
  const {intro,source,frames,example}=topic.lecture
  const photo=example && pack()?.assets?.find(asset=>asset.name===example.asset)?.blob
  if (photo instanceof Blob) lectureImageUrl=URL.createObjectURL(photo)
  return `<div class="lecture-body">
    ${example ? `<section class="lecture-example" aria-label="Primer iz prakse">
      ${lectureImageUrl?`<figure><img src="${esc(lectureImageUrl)}" width="1536" height="1024" alt="${esc(example.alt)}">
      <figcaption>Ilustrativna slika</figcaption></figure>`:''}
      <div><p class="context">Primer iz prakse</p><h2>${esc(example.title)}</h2><p>${rich(example.text)}</p></div>
    </section>` : `<p class="lecture-intro">${rich(intro)}</p>`}
    <nav class="lecture-jumps" aria-label="Razlage v predavanju">${frames.map((frame,i)=>
      button(`<span>${i+1}</span> ${esc(frame.title)}`,'lecture-jump',attr('id',frame.id))).join('')}</nav>
    ${frames.map(lecturePanel).join('')}
    <div class="theory-source"><strong>Vir predavanja</strong><p>${esc(source)}</p></div>
  </div>`
}
function topicsScreen(_, selectedPack) {
  if (!selectedPack?.topics.length) return headline('Snov') + empty('Snov je v pripravi','Ko bo pripravljena, se bo prikazala v tem predmetu.')
  const [topicId]=(route.id ?? '').split('~')
  const topics=topicList()
  const topic=topics.find(t=>t.id===topicId) ?? topics[0]
  const next=topics[topics.indexOf(topic)+1]
  const related=exerciseList().find(e=>e.topic===topic.id && e.kind==='teorija') ?? exerciseList().find(e=>e.topic===topic.id)
  const events=inScope('events')
  if (!events.some(e=>e.type==='view' && e.topic===topic.id)) {
    record('view',{topic:topic.id})
    persist()
  }
  const sidebar=lectureIndex(topics,topic)
  const content=topic.lecture ? lectureBody(topic) :
    `<article class="theory-paper"><p class="lead">${rich(topic.summary)}</p>
    <p>${rich(topic.why)}</p><p class="source">${esc(topic.source)}</p></article>`
  const attempts = events.filter(e=>e.topic===topic.id && e.type==='attempt')
  const first = attempts.filter(e=>e.first)
  const later = attempts.filter(e=>!e.first)
  const level = progress(topic.id,events,exerciseList())
  return `<div class="theory-layout">${sidebar}<div class="theory-content">
    ${headline(esc(topic.title))}${button('Kazalo predavanj','theory-index','','outline theory-mobile-index')}${content}
    <section class="theory-practice">
      ${related ? link('Vadi to temo','naloge',related.id,'primary') : ''}
      ${next ? link('Naslednje poglavje','snov',next.id,'outline') : ''}
    </section>
    <section class="theory-review"><h2>Napredek pri temi</h2><p>${level}${attempts.length ? `<br>${first.filter(e=>e.ok).length}/${first.length} pravilnih prvih poskusov · ${later.filter(e=>e.ok).length}/${later.length} pravilnih ponovitev`:''}</p>
    <div class="actions">${['Ni jasno','Delno','Jasno'].map(s=>button(s,'clarity',`${attr('value',s)} ${attr('topic',topic.id)}`,'outline')).join('')}</div></section>
  </div></div>`
}

function draftFor(id) {
  return find('drafts',scope()+'/'+id) ?? {id:scope()+'/'+id,...scopeFields(),exercise:id,index:0,answers:{},attempts:0,helped:false}
}
function setDraft(draft) { upsert('drafts',draft); persist() }
function answerControls(step, current) {
  if (step.options) return `<fieldset><legend class="sr">Možni odgovori</legend>${step.options.map((value,i)=>`<label class="choice"><input name="answer" type="${step.correct.length>1?'checkbox':'radio'}" value="${i}" ${Array.isArray(current)&&current.includes(i)?'checked':''}><span>${rich(value)}</span></label>`).join('')}</fieldset>`
  if (typeof step.answer === 'number') return formText('answer',step.unit?'Odgovor ('+esc(step.unit)+')':'Odgovor',current ?? '', 'inputmode="text" autocomplete="off" required')
  return `<label>Tvoj postopek<textarea name="answer" rows="3" required>${esc(current ?? '')}</textarea></label>`
}
function exerciseRows(exercises) {
  return `<div class="list">${exercises.map(e => `<a class="list-row" href="${url('naloge',e.id)}"><div><strong>${esc(e.title)}</strong><small>${esc(topicName(e.topic))} · ${esc(e.source)}</small></div><span class="tag">${esc(e.origin)}</span></a>`).join('')}</div>`
}
function exercisesScreen() {
  const exercises = exerciseList()
  if (!exercises.length) return headline('Naloge') + empty('Naloge so v pripravi','Pripravljene naloge se bodo prikazale pri tem ocenjevanju.')
  if (simulationResults) {
    const score = simulationResults.filter(a=>a.ok===true).length
    const auto = simulationResults.filter(a=>a.ok!==null).length
    return headline('Rezultat preizkusa')+`<section class="panel"><h2>${score} od ${auto} samodejno preverjenih korakov</h2><p>${simulationResults.filter(a=>a.ok===null).length} korakov za samooceno.</p>${simulationResults.map(item=>`<details><summary>${esc(item.title)} · ${item.ok===null?'Samoocena':item.ok?'Pravilno':'Za ponovitev'}</summary><p>${rich(item.explanation)}</p></details>`).join('')}${button('Zapri rezultate','close-results','','primary')}</section>`
  }
  const ex = exercises.find(e=>e.id===route.id)
  if (!ex) {
    const filter = `<label class="filter">Tema <select id="exercise-filter"><option value="">Vse teme</option>${topicList().map(t=>`<option value="${esc(t.id)}" ${exerciseFilter===t.id?'selected':''}>${esc(t.title)}</option>`).join('')}</select></label>`
    const kinds = exercises.some(e=>e.kind==='teorija') ? `<label class="filter">Vrsta <select id="exercise-kind"><option value="">Vse naloge</option><option value="teorija" ${exerciseKind==='teorija'?'selected':''}>Teorija</option><option value="racun" ${exerciseKind==='racun'?'selected':''}>Računske in druge naloge</option></select></label>` : ''
    const matching = exercises.filter(e=>(!exerciseFilter || e.topic===exerciseFilter) &&
      (!exerciseKind || (e.kind==='teorija' ? 'teorija' : 'racun')===exerciseKind))
    return headline('Naloge')+`<div class="row-tools">${filter}${kinds}${button('Poskusni preizkus','simulate','','outline')}</div>
      ${matching.length ? exerciseRows(matching) : '<p>Za izbrana filtra ni nalog.</p>'}`
  }
  const simEntry = simulation ? simulationQueue[0] : null
  const draft = simulation ? {index:simEntry?.index ?? 0,answers:{[simEntry?.index]:find('drafts',scope()+'/simulation')?.field}} : draftFor(ex.id)
  const step = ex.steps[draft.index]
  if (!step || draft.finished) {
    const next = exercises.slice(exercises.indexOf(ex)+1).find(e=>e.topic===ex.topic) ?? exercises.find(e=>e.topic===ex.topic && e.id!==ex.id)
    return headline(esc(ex.title)) + `<section class="panel"><h2>Vaja je končana</h2><p>${draft.helped?'Vajo si zaključil z namigom, prikazom rešitve ali samooceno.':draft.hadError?'Vajo si zaključil po popravku odgovora.':'Zaključil si vse korake brez namiga.'}</p>${ex.check?`<p>${rich(ex.check)}</p>`:''}<div class="actions">${next ? link('Sorodna naloga','naloge',next.id,'primary') : link('Vse naloge','naloge','','primary')}${button('Ponovi vajo','restart',attr('id',ex.id),'outline')}</div></section>`
  }
  const feedback = draft.result
  const attemptBody = feedback === 'wrong' ? `<p class="warning">${step.options?'Preveri izbrane trditve.':'Preveri postopek, predznak in enoto.'} ${rich(step.hint)}</p>`
    : feedback === 'correct' ? `<p class="success">Pravilno.</p><p>${rich(step.explanation)}</p>`
    : feedback === 'self' || feedback === 'solution' ? `<p>${rich(step.explanation)}</p>` : ''
  const itemFeedback = !!feedback && step.options && ['correct','solution','wrong'].includes(feedback)
  const incorrectText = itemFeedback && feedback==='wrong' ? step.options.map((option,index)=>{
    const selected = draft.answers[draft.index]?.includes(index)
    const correct = step.correct.includes(index)
    if (Boolean(selected)===correct) return ''
    const reason = step.feedback?.[index] ?? step.explanation
    return `<li>${selected?'Napačno izbrana':'Manjka pravilna izbira'} · ${rich(option)} · ${rich(reason)}</li>`
  }).join('') : ''
  const explanation = itemFeedback && feedback!=='wrong' ? `<ul>${step.options.map((text,i)=>`<li>${step.correct.includes(i)?'Pravilno':'Napačno'} · ${rich(text)}${step.feedback?.[i]?' · '+rich(step.feedback[i]):''}</li>`).join('')}</ul>` : ''
  return `${headline(esc(ex.title))}<div class="lesson"><article class="panel exercise"><div class="context">${simulation?'Poskusni preizkus':'Korak '+(draft.index+1)+' od '+ex.steps.length}</div><p class="lead">${rich(ex.prompt)}</p>
    <p class="question">${rich(step.prompt)}</p><form id="answer-form" data-id="${esc(ex.id)}">${answerControls(step,draft.answers[draft.index])}
    <div class="actions"><button type="submit" class="primary">${simulation?'Oddaj korak':'Preveri'}</button>${!simulation && !['correct','solution','self'].includes(feedback) ? button('Namig','hint',attr('id',ex.id),'outline') : ''}
    ${!simulation&&!['correct','solution','self'].includes(feedback)?button('Pokaži rešitev','solution',attr('id',ex.id),'text-button'):''}</div></form>
    <div aria-live="polite">${draft.showHint ? `<p class="hint">${rich(step.hint)}</p>`:''}${attemptBody}${incorrectText?`<ul>${incorrectText}</ul>`:''}${explanation}</div>
    ${['correct','solution','self'].includes(feedback) ? `<div class="actions">${feedback==='self'?button('Moj postopek je pravilen','next',`${attr('id',ex.id)} data-value="true"`,'primary')+button('Potrebujem ponovitev','next',`${attr('id',ex.id)} data-value="false"`,'outline'):button(draft.index+1===ex.steps.length?'Zaključi vajo':'Naslednji korak','next',attr('id',ex.id),'primary')}</div>`:''}
    <p class="source">${esc(ex.origin)} · ${esc(ex.source)}</p></article>
    ${!simulation ? `<aside class="panel clarity"><h2>Jasnost koraka</h2>${['Ni jasno','Delno','Jasno'].map(s=>button(s,'clarity',`${attr('value',s)} ${attr('topic',ex.topic)} ${attr('exercise',ex.id)} ${attr('index',draft.index)}`,'outline')).join('')}</aside>` : ''}</div>`
}

function cardCandidates() {
  const available = inScope('reviews')
  const due = new Map(available.map(review=>[review.card,review.due]))
  const base = pack()?.cards ?? []
  const exam = topicList().filter(topic=>!topic.optional&&!topic.provisional).flatMap(topic=>
    (topic.lessons ?? []).map(lesson=>({id:'izpit-'+topic.id+'-'+lesson.id,topic:topic.id,
      front:lesson.feedback && lesson.recall ? lesson.recall : lesson.question,
      back:lesson.feedback && lesson.recall ? lesson.feedback : lesson.why[0],
      source:lesson.source,diagram:lesson.diagram,lesson})))
  const filter = card => manualCards || !due.has(card.id) || due.get(card.id)<=day()
  const questions=exam.filter(filter)
  const quick=base.filter(filter)
  if (cardMode==='exam') return questions
  if (cardMode==='quick') return quick
  return Array.from({length:Math.max(Math.ceil(questions.length/2),quick.length)},(_,i)=>[
    ...questions.slice(i*2,i*2+2), ...quick.slice(i,i+1)
  ]).flat()
}
function cardsScreen() {
  const all = pack()?.cards ?? []
  const hasExam = topicList().some(topic=>!topic.optional&&!topic.provisional&&topic.lessons?.length)
  if (!all.length && !hasExam) return headline('Kartice')+empty('Kartice so v pripravi','Pripravljene kartice se bodo prikazale pri tem ocenjevanju.')
  const filters=hasExam ? `<div class="card-modes" role="group" aria-label="Vrsta kartic">${[['mixed','Mešano'],['exam','Izpitna teorija'],['quick','Kratki priklic']].map(([value,label])=>
    button(label,'card-mode',`${attr('value',value)} aria-pressed="${cardMode===value}"`)).join('')}</div>` : ''
  const candidates = cardCandidates()
  const direct = route.id && route.id!==lastRequestedCard ? candidates.find(c=>c.id===route.id) : null
  if (route.id) lastRequestedCard=route.id
  const card = direct ?? candidates.find(c=>c.id===cardId) ?? candidates[0]
  if (!card) return headline('Kartice')+filters+empty(manualCards?'Za to vrsto še ni kartic':'Kartice za danes so opravljene','Kartice lahko kadarkoli ponoviš tudi ročno.',manualCards?'':button('Začni ročno ponavljanje','manual-cards','','primary'))
  cardId = card.id
  const topic=topicList().find(t=>t.id===card.topic)
  const lesson=card.lesson
  const label=lesson ? (lesson.kind==='priredba'?'Vaja po predlogi':'Izpitna teorija') : 'Kratki priklic'
  return headline('Kartice')+filters+`<article class="flash-card">
    <div class="flash-question"><div class="flash-meta"><span>${label}</span><span>${esc(topicName(card.topic))}</span></div>
    <h2>${rich(card.front)}</h2>
    ${!revealed && lesson ? '<p>Poskusi odgovor zapisati in skico narisati na papir.</p>' : ''}
    ${revealed?'':button('Obrni kartico','reveal','','primary')}</div>
    ${revealed?`<div class="flash-back" role="region" aria-label="Odgovor na kartici" tabindex="-1">
      <p class="lead">${rich(card.back)}</p>${card.diagram ? theoryFigure(card.diagram) : ''}
      ${lesson && topic?link('Poglej razlago v snovi','snov',topic.id,'theory-jump'):''}
      <p class="source">${esc(card.source)}</p>
      <div class="flash-rating"><strong>Samoocena</strong><div class="actions">${['Pozabil','Težko','Znam'].map(s=>button(s,'rate',attr('value',s),s==='Znam'?'primary':'outline')).join('')}</div></div>
    </div>`:''}
   </article><div class="flash-footer"><span>${manualCards?'Ročno ponavljanje':'Za ponavljanje danes · '+candidates.length}</span>${button(manualCards?'Nazaj na razpored':'Ročno ponavljanje','manual-cards','','text-button')}</div>`
}
function progressOverview(selectedPack) {
  const topics = selectedPack?.topics.filter(topic=>!topic.optional&&!topic.provisional) ?? []
  if (!topics.length) return ''
  const events = inScope('events')
  const exercises = exerciseList()
  const levels = topics.map(topic=>progress(topic.id,events,exercises))
  const practiced = levels.filter(level=>level!=='Novo').length
  const independent = levels.filter(level=>level==='Samostojno' || level==='Utrjeno').length
  const reinforced = levels.filter(level=>level==='Utrjeno').length
  const attempts = events.filter(e=>e.type==='attempt')
  const first = attempts.filter(e=>e.first)
  const later = attempts.filter(e=>!e.first)
  return `<section class="progress-overview" aria-label="Napredek">
    <span class="progress-title">Napredek</span>
    <progress max="${topics.length}" value="${practiced}" aria-label="Število tem v vaji"></progress>
    <span>${practiced} od ${topics.length} tem v vaji</span>
    <span>${independent} samostojno · ${reinforced} utrjeno</span>
    ${attempts.length ? `<small>${first.filter(e=>e.ok).length}/${first.length} pravilnih prvih poskusov · ${later.filter(e=>e.ok).length}/${later.length} pravilnih ponovitev</small>`:''}
  </section>`
}
function dialog(title, body) {
  const box = document.querySelector('#dialog')
  box.innerHTML = `<div class="dialog-heading"><h2 id="dialog-title">${title}</h2>${button('Zapri','close-dialog','','text-button')}</div>${body}`
  if (!box.open) box.showModal()
}
function editor(kind) {
  if (kind==='new-subject') {
    dialog('Dodaj predmet',`<form id="subject-form">${formText('name','Ime predmeta','','required maxlength="100"')}<button class="primary">Shrani predmet</button></form>`)
  } else {
    const current = kind==='settings' ? assessment() : null
    dialog(current?'Datum in čas učenja':'Dodaj ocenjevanje',`<form id="assessment-form" ${current?'data-edit':''}>
      ${formText('name','Ime ocenjevanja',current?.name ?? '','required maxlength="100"')}
      ${formText('date','Datum ocenjevanja',current?.date ?? '','type="date"')}
      ${formText('minutes','Minute na dan',current?.minutes ?? 35,'type="number" min="5" max="180" required')}
      <button class="primary">Shrani</button></form>`)
  }
}
function backupState(source) {
  return {...source,materials:[],packs:[]}
}
async function inspectBackup(file) {
  const {kind,data}=await readImport(file)
  if (kind!=='backup') throw Error('Izberi varnostno kopijo napredka iz Učnice.')
  backupPreview=backupState(data)
  dialog('Obnovi napredek',`<p>V kopiji je ${data.events.length} učnih dogodkov. Napredek se bo združil z obstoječim.</p>${button('Potrdi obnovitev','confirm-backup','','primary')}`)
}
async function restoreBackup() {
  const before=state
  state=mergeBackup(state,backupPreview)
  try {
    await persist()
  } catch (error) {
    state=before
    throw error
  }
  backupPreview=undefined
  notice='Napredek je obnovljen.'
  render()
}
function navigate(hash) {
  const target = '#'+hash.replace(/^#/,'')
  if (location.hash===target) {
    prepMode=false
    render()
  }
  else location.hash=target
}
function startSimulation() {
  const topics = topicList().filter(t=>!t.optional&&!t.provisional).map(t=>t.id)
  const pool = exerciseList().filter(e=>topics.includes(e.topic))
  const preferred = pool.filter(e=>e.origin==='stari rok'||e.origin==='nova vaja')
  const unique = [...new Map([...pool,...preferred].map(e=>[e.topic,e])).values()].slice(0,6)
  if (!unique.length) return
  const existing = find('drafts',scope()+'/simulation')
  const available = existing?.queue?.length && existing.queue.every(entry=>pool.some(e=>e.id===entry.id&&e.steps[entry.index])) ? existing : null
  simulationQueue = available?.queue ?? unique.flatMap(e=>e.steps.map((_,index)=>({id:e.id,index})))
  prepMode = true
  simulation = true
  simulationResults = undefined
  setDraft({id:scope()+'/simulation',...scopeFields(),queue:simulationQueue,results:available?.results ?? [],field:available?.field ?? ''})
  navigate(url('naloge',simulationQueue[0].id))
}
function runAnswer(form) {
  const ex = exerciseList().find(e=>e.id===form.dataset.id)
  if (!ex) return
  const data = new FormData(form)
  if (simulation) {
    const entry = simulationQueue[0]
    const step = ex.steps[entry.index]
    const value = step.options ? data.getAll('answer').map(Number) : data.get('answer')
    if (!value || Array.isArray(value) && !value.length) { notice='Najprej dodaj odgovor.'; updateNotice(); return }
    const ok = grade(step,value)
    const previous = find('drafts',scope()+'/simulation')
    previous.results.push({title:ex.title, explanation:step.explanation, ok})
    simulationQueue.shift()
    previous.queue = simulationQueue
    previous.field = ''
    setDraft(previous)
    if (simulationQueue.length) {
      prepMode = true
      navigate(url('naloge',simulationQueue[0].id))
    } else {
      simulation = false
      simulationResults = previous.results
      record('simulation',{results:simulationResults}); persist()
      render()
    }
    return
  }
  const draft = draftFor(ex.id)
  if (['correct','solution','self'].includes(draft.result)) return
  const step = ex.steps[draft.index]
  const value = step.options ? data.getAll('answer').map(Number) : data.get('answer')
  if (!value || Array.isArray(value) && !value.length) { notice='Najprej dodaj odgovor.'; updateNotice(); return }
  notice=''
  draft.answers[draft.index]=value
  const ok = grade(step,value)
  const first = !inScope('events').some(e=>e.exercise===ex.id&&e.index===draft.index&&e.type==='attempt')
  draft.attempts++
  if (ok===false) draft.hadError=true
  if (ok===null) draft.helped=true
  draft.result = ok===null?'self':ok?'correct':'wrong'
  if (ok!==null) record('attempt',{topic:ex.topic,exercise:ex.id,index:draft.index,ok,first,independent:!draft.helped&&!draft.hadError,error:ok?null:'Preveri izbiro, izračun ali enoto'})
  setDraft(draft)
  render()
  document.querySelector(draft.result==='wrong'?'#answer-form input, #answer-form textarea':'[data-action="next"]')?.focus()
}
function rememberField(form) {
  const ex = exerciseList().find(e=>e.id===form.dataset.id)
  if (!ex) return
  const data = new FormData(form)
  if (simulation) {
    const draft=find('drafts',scope()+'/simulation')
    const step=ex.steps[simulationQueue[0].index]
    draft.field=step.options?data.getAll('answer').map(Number):data.get('answer')
    setDraft(draft)
    return
  }
  const draft = draftFor(ex.id)
  const step = ex.steps[draft.index]
  if (!step || ['correct','self','solution'].includes(draft.result)) return
  draft.answers[draft.index] = step.options ? data.getAll('answer').map(Number) : data.get('answer')
  setDraft(draft)
}
function rateCard(value) {
  if (!revealed) return
  const cards = cardCandidates()
  const i = cards.findIndex(c=>c.id===cardId)
  const id = scope()+'/'+cardId
  const last = find('reviews',id)
  const streak = value==='Znam' ? (last?.streak ?? 0)+1 : 0
  const days = value==='Pozabil'?0:value==='Težko'?1:Math.min(3*2**(streak-1),90)
  upsert('reviews',{id,...scopeFields(),card:cardId,due:addDays(day(),days),streak})
  record('review',{card:cardId,topic:cards[i]?.topic,value,due:addDays(day(),days)})
  cardId = cards[(i+1)%cards.length]?.id
  revealed=false
  persist(); render()
}
async function clickAction(action, data) {
  const ex = exerciseList().find(e=>e.id===data.id)
  switch (action) {
    case 'subject': selectSubject(data.id); break
    case 'select-assessment': navigate([route.subject,data.id,'danes'].map(encodeURIComponent).join('/')); break
    case 'theory-index': {
      const index=document.querySelector('.theory-index')
      index?.focus({preventScroll:true})
      index?.scrollIntoView()
      break
    }
    case 'lecture-jump': {
      const panel=document.getElementById('lecture-'+data.id)
      panel?.focus({preventScroll:true})
      panel?.scrollIntoView()
      break
    }
    case 'new-subject': case 'new-assessment': case 'settings': editor(action); break
    case 'close-dialog': document.querySelector('#dialog').close(); break
    case 'backup-dialog':
      dialog('Varnostna kopija',`<p>Prenesi ali obnovi napredek, osnutke in ponovitve kartic.</p><div class="actions">${button('Izvozi kopijo','backup','','outline')}</div><label class="file-control">Obnovi iz kopije<input type="file" id="files" accept=".zip"></label>`)
      break
    case 'confirm-backup': await restoreBackup(); break
    case 'confirm-scope': assessment().scopeConfirmed=true; persist(); render(); break
    case 'update': await update?.(); break
    case 'clarity':
      record('clarity',{topic:data.topic,exercise:data.exercise,index:data.index == null ? undefined : Number(data.index),value:data.value})
      persist(); notice='Samoocena shranjena.'; updateNotice(); break
    case 'hint': case 'solution': {
      if (!ex) return
      const draft=draftFor(ex.id)
      draft.helped=true
      if (action==='hint') draft.showHint=true
      else draft.result='solution'
      record(action,{topic:ex.topic,exercise:ex.id,index:draft.index})
      setDraft(draft); render()
      document.querySelector(action==='hint'?'[data-action="hint"]':'[data-action="next"]')?.focus()
      break
    }
    case 'next': {
      if (!ex) return
      const draft=draftFor(ex.id)
      if (draft.result==='self') {
        const first=!inScope('events').some(e=>e.exercise===ex.id&&e.index===draft.index&&e.type==='attempt')
        record('attempt',{topic:ex.topic,exercise:ex.id,index:draft.index,ok:data.value==='true',first,independent:false,self:true})
      }
      draft.index++
      draft.showHint=false
      draft.result=undefined
      if (draft.index===ex.steps.length) {
        draft.finished=true
        record('completion',{topic:ex.topic,exercise:ex.id,independent:!draft.helped&&!draft.hadError})
      }
      setDraft(draft); render()
      document.querySelector('#answer-form input, #answer-form textarea, .lesson .primary, .panel .primary')?.focus()
      break
    }
    case 'restart': setDraft({...draftFor(data.id),index:0,answers:{},attempts:0,helped:false,hadError:false,finished:false,result:undefined,showHint:false}); render(); break
    case 'simulate': startSimulation(); break
    case 'close-results': simulationResults=undefined; navigate(url('naloge')); break
    case 'reveal': revealed=true; render(); document.querySelector('.flash-back')?.focus(); break
    case 'rate': rateCard(data.value); document.querySelector('[data-action="reveal"], [data-action="manual-cards"]')?.focus(); break
    case 'manual-cards': manualCards=!manualCards; cardId=undefined; revealed=false; render(); break
    case 'card-mode':
      cardMode=data.value; cardId=undefined; revealed=false; render()
      document.querySelector('[data-action="card-mode"][aria-pressed="true"]')?.focus()
      break
    case 'backup': {
      const blob=await makeBackup(backupState(state),false)
      const download=document.createElement('a')
      download.href=URL.createObjectURL(blob)
      download.download='ucnica-kopija-'+day()+'.zip'
      download.click()
      setTimeout(()=>URL.revokeObjectURL(download.href),1000)
      break
    }
    case 'done': case 'shift': {
      const id=scope()+'/plan'
      const old=find('plans',id)
      const plan={id,...scopeFields(),start:old?.start ?? day(),done:old?.done ?? []}
      if (action==='shift') {
        const remaining=studyPlan(topicList(),exerciseList(),plan.start,assessment()?.date,assessment()?.minutes??35)
          .rows.find(row=>!plan.done.includes(row.day))
        if (remaining) {
          const delta=Math.round((new Date(day()+'T12:00:00')-new Date(remaining.day+'T12:00:00'))/86400000)
          plan.start=addDays(plan.start,Math.max(0,delta))
          plan.done=plan.done.map(oldDay=>addDays(oldDay,Math.max(0,delta)))
          plan.log=old?.log ?? old?.done ?? []
        }
      } else { plan.done.push(data.day); plan.log=[...(old?.log ?? []),data.day] }
      upsert('plans',plan); persist(); render(); break
    }
  }
}
function frontendError(error) {
  notice=error.message
  updateNotice()
}
app.addEventListener('click',event=>{
  const skip=event.target.closest('.skip')
  if (skip) { event.preventDefault(); document.querySelector('#content').focus(); return }
  const control=event.target.closest('button[data-action]')
  if (control) {
    control.disabled=true
    clickAction(control.dataset.action,control.dataset).catch(frontendError).finally(()=>{ if(control.isConnected)control.disabled=false })
  }
})
app.addEventListener('submit',event=>{
  event.preventDefault()
  const form=event.target
  const fields=new FormData(form)
  if (form.id==='answer-form') { runAnswer(form); return }
  const name=fields.get('name')?.trim()
  if (!name) return
  if (form.id==='subject-form') {
    const id=crypto.randomUUID()
    state.subjects.push({id,name})
    persist(); selectSubject(id)
  }
  if (form.id==='assessment-form') {
    const edit=form.hasAttribute('data-edit')
    const id=edit ? route.assessment : crypto.randomUUID()
    const old=edit?assessment():{}
    upsert('assessments',{...old,id,subjectId:route.subject,name,date:fields.get('date'),minutes:Number(fields.get('minutes'))})
    persist(); assessmentBySubject[route.subject]=id
    navigate(route.subject+'/'+id+'/danes')
  }
})
app.addEventListener('change',event=>{
  const field=event.target
  if (field.id==='mobile-subject') { if (field.value==='+') editor('new-subject'); else selectSubject(field.value); return }
  if (field.id==='files' && field.files.length) { inspectBackup(field.files[0]).catch(error=>{
    dialog('Obnovitev kopije',`<p role="alert">${esc(error.message)}</p>`)
  }); field.value=''; return }
  if (field.id==='exercise-filter') { exerciseFilter=field.value; render(); document.querySelector('#exercise-filter')?.focus(); return }
  if (field.id==='exercise-kind') { exerciseKind=field.value; render(); document.querySelector('#exercise-kind')?.focus(); return }
})
app.addEventListener('input',event=>{ if (event.target.form?.id==='answer-form') rememberField(event.target.form) })
window.addEventListener('hashchange',()=>{
  const next=getRoute()
  if (next.subject!==route.subject || next.assessment!==route.assessment) {
    exerciseFilter=''; exerciseKind=''; cardId=undefined; manualCards=false; cardMode='mixed'
  }
  if (!prepMode && (next.tab!=='naloge'||next.id!==route.id||next.assessment!==route.assessment)) {
    simulation=false; simulationResults=undefined
  }
  prepMode=false
  if (next.tab!=='kartice' || route.id!==next.id) lastRequestedCard=undefined
  if (next.tab==='kartice' && next.id) { cardMode='mixed'; manualCards=true }
  revealed=false
  notice=''
  render()
  document.querySelector('#content').focus({preventScroll:true})
  window.scrollTo(0,0)
})
document.addEventListener('click',event=>{
  if (event.target.closest('#dialog [data-action="close-dialog"]')) {
    if (document.querySelector('#mobile-subject')?.value==='+') document.querySelector('#mobile-subject').value=route.subject
  }
})
window.addEventListener('resize',syncMathFocus)


function sketch(canvas) {
  const ctx=canvas.getContext('2d')
  const type=canvas.dataset.sketch
  const dark=type==='hero'
  const ink=dark?'#e7f2ef':'#183638'
  const green=dark?'#81b5a9':'#0d5e59'
  const accent=dark?'#f4c652':'#956615'
  const grid=dark?'#2c484a':'#dce6e3'
  const w=canvas.width, h=canvas.height
  function line(a,b,color=ink,width=1.5,dash=[]) {
    ctx.strokeStyle=color; ctx.lineWidth=width; ctx.setLineDash(dash); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.setLineDash([])
  }
  function text(value,x,y,color=ink,size=15) {
    ctx.fillStyle=color; ctx.font=`600 ${size}px "IBM Plex Sans", system-ui`; ctx.fillText(value,x,y)
  }
  function arrow(a,b,color=accent) {
    line(a,b,color,2)
    const angle=Math.atan2(b[1]-a[1],b[0]-a[0])
    line(b,[b[0]-10*Math.cos(angle-.46),b[1]-10*Math.sin(angle-.46)],color,2)
    line(b,[b[0]-10*Math.cos(angle+.46),b[1]-10*Math.sin(angle+.46)],color,2)
  }
  for (let x=10;x<w;x+=20) line([x,0],[x,h],grid,.65)
  for (let y=10;y<h;y+=20) line([0,y],[w,y],grid,.65)
  if (dark) {
    line([38,133],[420,133],green,1,[5,6])
    ctx.strokeStyle=green; ctx.lineWidth=2; ctx.strokeRect(109,92,240,82)
    ctx.fillStyle='#2c5050'; ctx.fillRect(207,92,48,82)
    for (let y=102;y<175;y+=9) {
      line([207,y],[Math.min(255,207+y-92),Math.max(92,y-48)],green,1)
    }
    line([207,92],[207,174],ink,2); line([255,92],[255,174],ink,2)
    arrow([109,133],[55,133]); arrow([349,133],[406,133])
    text('F',66,119,accent,20); text('F',381,119,accent,20)
    line([232,91],[232,53],ink,1); line([232,53],[279,53],ink,1); text('Prerez A',285,58)
    line([109,200],[349,200],green,1); line([109,188],[109,211],green,1); line([349,188],[349,211],green,1)
    text('Natezna palica',173,224,green)
  } else if (type==='weld') {
    ctx.fillStyle='#d5e6e1'; ctx.fillRect(70,102,220,40); ctx.fillRect(169,142,221,40)
    ctx.strokeStyle=green; ctx.strokeRect(70,102,220,40); ctx.strokeRect(169,142,221,40)
    ctx.beginPath(); ctx.moveTo(143,142); ctx.lineTo(169,142); ctx.lineTo(169,169); ctx.closePath(); ctx.fillStyle='#72a99d'; ctx.fill()
    line([169,142],[156,156],accent,3)
    arrow([70,122],[25,122]); arrow([390,163],[435,163])
    text('F',30,108,accent); text('F',414,148,accent)
    line([158,155],[124,192],accent); text('Učinkovito grlo a',71,216)
    text('Plošča 1',183,126); text('Plošča 2',246,167)
  } else {
    arrow([65,196],[410,196],ink); arrow([65,196],[65,32],ink)
    line([65,196],[336,57],green,3)
    line([177,139],[267,139],accent,2,[4,3]); line([267,139],[267,93],accent,2,[4,3])
    text('F [N]',20,25); text('Pomik [mm]',306,224); text('ΔF',278,120,accent); text('Δl',212,161,accent)
    text('Naklon = ΔF / Δl = k',135,49,green)
  }
}

async function loadPreparedCourses() {
  if (!['localhost','127.0.0.1','[::1]'].includes(location.hostname) || !navigator.onLine) return false
  const base=import.meta.env.BASE_URL+'__ucnica/'
  const settings={cache:'no-store',signal:AbortSignal.timeout(6000)}
  const response=await fetch(base+'catalog.json',settings)
  if (!response.ok) throw Error('Lokalni katalog učnih vsebin trenutno ni dosegljiv.')
  const {packs}=await response.json()
  let changed=false
  for (const entry of packs) {
    const id=entry.subjectId+'/'+entry.assessmentId+'/pack'
    if (find('packs',id)?.preparedRevision===entry.revision) continue
    try {
      const source=await fetch(base+'packs/'+encodeURIComponent(entry.file),{...settings,signal:AbortSignal.timeout(10000)})
      if (!source.ok) throw Error('Paketa ni mogoče prebrati.')
      const {kind,data}=await readImport(new File([await source.blob()],entry.file,{type:'application/zip'}))
      if (kind!=='course' || data.assessment!==entry.name) throw Error('Paket se ne ujema z ocenjevanjem.')
      if (!find('subjects',entry.subjectId)) state.subjects.push({id:entry.subjectId,name:data.subject})
      const existing=find('assessments',entry.assessmentId)
      if (existing && existing.subjectId!==entry.subjectId) throw Error('Identiteta ocenjevanja je že v uporabi.')
      if (!existing) state.assessments.push({id:entry.assessmentId,subjectId:entry.subjectId,name:entry.name,date:'',minutes:35})
      upsert('packs',{...data,id,subjectId:entry.subjectId,assessmentId:entry.assessmentId,
        preparedId:entry.id,preparedRevision:entry.revision})
      changed=true
    } catch (error) {
      notice=entry.name+' · '+error.message
    }
  }
  return changed
}

try {
  state=await loadState()
} catch(error) {
  notice='Lokalna shramba trenutno ni dosegljiva. '+error.message
}
try {
  if (await loadPreparedCourses()) await persist()
} catch(error) {
  if (!state.packs.length) notice=error.message
}
render()
document.fonts.ready.then(drawFigures)
setupPwa({
  onStatus(status) {
    offline=status
    const indicator=document.querySelector('#offline')
    if (indicator) indicator.textContent=status
  },
  onUpdate(callback) {
    update=callback
    const banner=document.querySelector('#update')
    if (banner) banner.hidden=!callback
  },
  beforeUpdate:()=>pending,
}).catch(frontendError)

