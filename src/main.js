
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/barlow-condensed/600.css'
import 'katex/dist/katex.min.css'
import './style.css'
import katex from 'katex'
import { defaultState, loadState, saveState, readImport, makeBackup, mergeBackup, renderPdf } from './data'
import { appVersion, setupPwa } from './pwa'
import { demo } from './demo'
import { addDays, grade, localDay, progress, studyPlan } from './learning'
import { scopeEvidence } from './scope'

const app = document.querySelector('#app')
const sections = {snov:'Snov',naloge:'Naloge',kartice:'Kartice',napredek:'Napredek',gradiva:'Gradiva'}
const categories = ['pravila/obseg','teorija','vaje','stari kolokvij/izpit','rešitve','mešano','nejasno']
let state = defaultState()
let pending = Promise.resolve()
let notice = ''
let keepNotice = false
let offline = 'Preverjam stanje povezave'
let update
let preview
let materialId
let page = 1
let cardId
let revealed = false
let manualCards = false
let simulation = false
let simulationResults
let simulationQueue = []
let exerciseFilter = ''
let exerciseKind = ''
let prepMode = false
let assessmentBySubject = { 'strojni-elementi':'prvi-kolokvij' }
let route
const day = () => localDay()
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const rich = value => esc(value).replace(/\$([^$\n]+)\$/g, (_,formula) => {
  const decoded = formula.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&').replaceAll('&#39;', "'").replaceAll('&quot;', '"')
  return katex.renderToString(decoded, {throwOnError:false, trust:false})
}).replaceAll('\n', '<br>')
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
const pack = () => route.assessment === 'demo' && route.subject === demo.subjectId ? demo :
  inScope('packs').find(item=>!item.id.endsWith('/outline')) ?? inScope('packs')[0]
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
  const assessment = allowed.some(a => a.id === assessmentId) || (subject === 'strojni-elementi' && assessmentId === 'demo')
    ? assessmentId : assessmentBySubject[subject] ?? allowed[0]?.id ?? 'brez'
  assessmentBySubject[subject] = assessment
  return {subject, assessment, tab: (Object.hasOwn(sections,tab) || tab === 'danes') ? tab : 'danes', id}
}
function selectSubject(id) {
  const assessment = assessmentBySubject[id] ?? state.assessments.find(a => a.subjectId === id)?.id ?? 'brez'
  location.hash = `${id}/${assessment}/danes`
}
function render() {
  route = getRoute()
  const selected = assessment()
  const list = state.assessments.filter(a => a.subjectId === route.subject)
  if (route.subject === 'strojni-elementi') list.push({id:'demo',name:'Demo'})
  const selectedPack = pack()
  const header = `<header class="mast"><div class="frame bar"><a class="brand" href="${url('danes')}" aria-label="Učnica, danes"><span class="mark" aria-hidden="true">⌑</span> Učnica</a>
    <div class="subjects" aria-label="Predmeti">${state.subjects.map(s => button(esc(s.name),'subject',`${attr('id',s.id)} aria-pressed="${s.id === route.subject}"`)).join('')}${button('<span aria-hidden="true">＋</span>','new-subject','aria-label="Dodaj predmet"','plus')}</div>
    <label class="subject-mobile">Predmet<select id="mobile-subject">${state.subjects.map(s => `<option value="${esc(s.id)}" ${s.id===route.subject?'selected':''}>${esc(s.name)}</option>`).join('')}<option value="+">＋ Dodaj predmet</option></select></label>
    <span class="connection"><i></i><span id="offline">${esc(offline)}</span></span></div></header>`
  const nav = `<div class="workspace"><div class="frame workspace-inner"><a class="today ${route.tab==='danes'?'active':''}" href="${url('danes')}" ${route.tab==='danes'?'aria-current="page"':''}>Danes</a><div class="tabs" aria-label="Oddelek predmeta">${Object.entries(sections).map(([id,title]) => `<a href="${url(id)}" ${route.tab===id?'class="active" aria-current="page"':''}>${title}</a>`).join('')}</div>
    <div class="assessments"><label class="sr" for="assessment">Ocenjevanje</label><select id="assessment">${!list.length?'<option value="brez">Izberi ocenjevanje</option>':''}${list.map(a => `<option value="${esc(a.id)}" ${a.id===route.assessment?'selected':''}>${esc(a.name)}</option>`).join('')}<option value="+">＋ Dodaj ocenjevanje</option></select></div></div></div>`
  const screens = {danes: todayScreen, snov: topicsScreen, naloge: exercisesScreen, kartice: cardsScreen, napredek: progressScreen, gradiva: materialsScreen}
  app.innerHTML = `<a class="skip" href="#content">Preskoči na vsebino</a>${header}${nav}<main class="frame" id="content" tabindex="-1">
    <div id="notice" role="status" ${notice?'':'hidden'}>${esc(notice)}</div>
    <div id="update" ${update?'':'hidden'}>Na voljo je nova različica. ${button('Posodobi','update')}</div>
    ${screens[route.tab](selected, selectedPack)}
  </main><footer class="frame footer"><span>Podatki so shranjeni v tem brskalniku.</span><span>Različica ${esc(appVersion)} · ${link('Varnostna kopija','gradiva')}</span></footer>
  <dialog id="dialog" aria-labelledby="dialog-title"></dialog>`
  for (const canvas of document.querySelectorAll('canvas[data-sketch]')) sketch(canvas)
  const usage=document.querySelector('#storage-usage')
  if (usage && navigator.storage?.estimate) {
    navigator.storage.estimate().then(({usage:bytes})=>{
      if (usage.isConnected && Number.isFinite(bytes)) usage.textContent='Shramba tega spletnega naslova · '+(bytes/1024/1024).toFixed(1)+' MB'
    }).catch(()=>{})
  }
}
function headline(title, label='') {
  return `<header class="page-title"><div class="context">${esc(subject().name)}${assessment() ? ' / ' + esc(assessment().name) : route.assessment === 'demo' ? ' / Demo' : ''}</div><h1>${title}</h1>${label ? `<p>${label}</p>`:''}</header>`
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
  const other = state.assessments.filter(a => a.id !== 'demo' && a.id!==route.assessment).flatMap(a => {
    const p = state.plans.find(item => item.subjectId===a.subjectId && item.assessmentId===a.id)
    if (!p || p.start > day() || p.done?.includes(day()) || !studyPlan([],[],p.start,a.date,a.minutes??35).rows.some(row=>row.day===day())) return []
    return [{...a,subject:state.subjects.find(s => s.id===a.subjectId)?.name}]
  })
  const title = selected?.name ?? (route.assessment === 'demo' ? 'Poskusi Demo' : 'Začni s predmetom')
  return `<section class="hero"><div class="hero-copy"><div class="context">${esc(subject().name)}</div><h1>${esc(title)}</h1>
   <p>${hasContent ? `${esc(goal.title)}. Začni s kratko razlago, nato reši en korak.` : 'Uvozi učni paket ali dodaj gradiva za ocenjevanje.'}</p>
   <div class="actions">${hasContent ? link('Začni učenje','snov',goal.id,'primary') : link('Odpri gradiva','gradiva','','primary')}${!hasContent && route.subject==='strojni-elementi' ? '<a href="#strojni-elementi/demo/danes" class="hero-secondary">Preizkusi Demo</a>':''}</div>
   </div><div class="hero-figure"><canvas data-sketch="hero" width="460" height="270" role="img" aria-label="Natezna palica z dvema nasprotnima silama in označenim prečnim prerezom"></canvas></div></section>
   ${selectedPack?.note && selectedPack.id !== 'demo' ? `<details class="scope-note"><summary>${selectedPack.status==='draft'&&!selected?.scopeConfirmed?'Obseg za potrditev':'Obseg gradiva'}</summary><p>${rich(selectedPack.note)}</p>${selectedPack.status==='draft'&&!selected?.scopeConfirmed?button('Potrdi prikazani obseg','confirm-scope','','outline'):''}</details>`:''}
   <section class="agenda"><div><h2>Načrt učenja</h2>${selected ? button('Nastavi datum in čas','settings','','outline') : button('Dodaj ocenjevanje','new-assessment','','outline')}</div>
   ${hasContent ? `<p>${config.minutes ?? 35} minut na dan${config.date ? ' · Kolokvij ' + fmt(config.date) : ''}</p>
    ${other.length ? `<p>Danes še ${other.map(a=>`<a href="#${esc(a.subjectId)}/${esc(a.id)}/danes">${esc(a.subject)} (${a.minutes ?? 35} min)</a>`).join(', ')}.</p>`:''}
    ${plan.omitted.length ? `<p class="warning">V ta razpored se ne uvrstijo ${esc(plan.omitted.join(', '))}. Dosegljive so v zavihku Snov.</p>`:''}
    ${next && next.day < day() ? button('Prestavi preostale dni na danes','shift','','outline') : ''}
    <ol class="schedule">${plan.rows.map((row,i) => {
      const completed = saved?.done?.includes(row.day)
      return `<li class="${next?.day===row.day?'current':''}"><div><strong>${fmt(row.day)}</strong><small>${completed?'Opravljeno':row.final?'Ponovitev':'Dan ' + (i+1)}</small></div><div><strong>${row.final?'Poskusni preizkus':esc(row.focus.map(topicName).join(' · ') || 'Priklic snovi')}</strong><small>${row.blocks.map(b=>`${b.text} ${b.minutes} min`).join(' · ')}</small>${row.exercise&&!row.final?link('Odpri nalogo','naloge',row.exercise):''}${row.final?button('Zaženi preizkus','simulate','','text-button'):''}</div>${next?.day===row.day ? button('Opravljeno','done',attr('day',row.day),'outline'):''}</li>`
    }).join('')}</ol>${saved?.log?.length ? `<details><summary>Dnevi, ko si zaključil sklop</summary><p>${saved.log.map(fmt).join(', ')}</p></details>`:''}` : '<p>Po uvozu pripravljenega paketa se tukaj prikažejo teme in razpored.</p>'}
   </section>`
}
function topicsScreen(_, selectedPack) {
  if (!selectedPack?.topics.length) return headline('Snov') + empty('Začni z gradivi','Uvozi učni paket ali potrdi, katere strani bodo del ocenjevanja.',link('Odpri gradiva','gradiva','','primary'))
  const topic = topicList().find(t => t.id === route.id)
  if (!topic) return headline('Snov') + `<div class="list">${topicList().map(t => `<a class="list-row" href="${url('snov',t.id)}"><div><strong>${esc(t.title)}</strong><small>${esc(t.source)}</small></div><span class="tag">${esc(t.priority === 'visok' ? 'Visok poudarek' : t.priority === 'srednji' ? 'Srednji poudarek' : 'Odpri temo')}</span></a>`).join('')}</div>`
  const related = exerciseList().find(e => e.topic===topic.id && e.origin==='primer') ?? exerciseList().find(e => e.topic===topic.id)
  const seen = inScope('events').some(e => e.type==='view' && e.topic===topic.id)
  if (!seen) { record('view',{topic:topic.id}); persist() }
  return `${headline(esc(topic.title))}<div class="lesson"><article class="panel reading">
    <p class="lead">${rich(topic.summary)}</p>
    ${topic.diagram ? `<canvas class="lesson-sketch" width="460" height="245" data-sketch="${esc(topic.diagram)}" role="img" aria-label="${topic.diagram==='weld'?'Zvarjeni plošči, smer sile in učinkovito grlo zvara':'Graf sile in pomika z označenim naklonom'}"></canvas>`:''}
    <details><summary>Pokaži zakaj</summary><p>${rich(topic.why)}</p></details>
    <details><summary>Kako prepoznam nalogo?</summary><p>${rich(topic.recognize)}</p></details>
    <p class="source">${esc(topic.source)}</p>${topic.evidence ? `<p class="source">${esc(topic.evidence)}</p>`:''}
    ${related ? link('Reši prvi korak','naloge',related.id,'primary') : ''}
    </article><aside class="panel clarity"><h2>Kako jasno je?</h2>${['Ni jasno','Delno','Jasno'].map(s=>button(s,'clarity',`${attr('value',s)} ${attr('topic',topic.id)}`,'outline')).join('')}</aside></div>
    ${selectedPack.links?.length ? `<details class="panel supplements"><summary>Dodatni javni viri</summary><ul>${selectedPack.links.filter(item=>item.url.startsWith('https://')).map(item=>`<li><a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.title)}</a><p>${esc(item.detail)}</p></li>`).join('')}</ul></details>`:''}`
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
  if (!exercises.length) return headline('Naloge') + empty('Naloge še čakajo','Pripravljene naloge se prikažejo po uvozu učnega paketa.',link('Odpri gradiva','gradiva','','primary'))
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
    return headline('Naloge')+`<div class="row-tools">${filter}${kinds}${button('Poskusni preizkus','simulate','','outline')}</div>${matching.length ? exerciseRows(matching) : '<p>Za izbrana filtra ni nalog.</p>'}`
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
  const all = pack()?.cards ?? []
  return manualCards ? all : all.filter(c => !find('reviews',scope()+'/'+c.id)?.due || find('reviews',scope()+'/'+c.id).due<=day())
}
function cardsScreen() {
  const all = pack()?.cards ?? []
  if (!all.length) return headline('Kartice')+empty('Kartic še ni','Uvozi učni paket s karticami.',link('Odpri gradiva','gradiva','','primary'))
  const candidates = cardCandidates()
  const card = candidates.find(c=>c.id===cardId) ?? candidates[0]
  if (!card) return headline('Kartice')+empty('Današnje kartice so opravljene','Kartice lahko kadarkoli ponoviš tudi ročno.',button('Začni ročno ponavljanje','manual-cards','','primary'))
  cardId = card.id
  return headline('Kartice')+`<div class="flash panel"><div class="context">${manualCards?'Ročno ponavljanje':'Kartice v sklopu · '+Math.min(candidates.length,10)}</div><h2>${rich(card.front)}</h2>
   ${revealed?`<div class="flash-back"><p class="lead">${rich(card.back)}</p><p class="source">${esc(topicName(card.topic))} · ${esc(card.source)}</p><p>Samoocena</p><div class="actions">${['Pozabil','Težko','Znam'].map(s=>button(s,'rate',attr('value',s),s==='Znam'?'primary':'outline')).join('')}</div></div>`:button('Obrni kartico','reveal','','primary')}
   </div><div class="actions">${button(manualCards?'Nazaj na razpored':'Ročno ponavljanje','manual-cards','','outline')}</div>`
}
function progressScreen() {
  const events = inScope('events')
  if (!topicList().length) return headline('Napredek')+empty('Za to ocenjevanje še ni napredka','Po uvozu učnega paketa se tukaj prikažejo učni cilji.',link('Odpri gradiva','gradiva','','primary'))
  const attempts = events.filter(e=>e.type==='attempt')
  return headline('Napredek')+`<div class="list">${topicList().map(topic=>{
    const tries = attempts.filter(e=>e.topic===topic.id)
    const first = tries.filter(e=>e.first)
    const later = tries.filter(e=>!e.first)
    const clarity = events.filter(e=>e.topic===topic.id&&e.type==='clarity').at(-1)
    const stop = tries.filter(e=>!e.ok).at(-1)
    return `<article class="panel progress-row"><div><h2>${link(esc(topic.title),'snov',topic.id)}</h2><p>${first.filter(e=>e.ok).length}/${first.length} pravilnih prvih poskusov · ${later.filter(e=>e.ok).length}/${later.length} pravilnih ponovitev</p>
    ${clarity?`<small>Zadnja samoocena · ${esc(clarity.value)}</small>`:''}${stop?`<small>Zadnje mesto napake · ${esc(exerciseList().find(e=>e.id===stop.exercise)?.title ?? '')}, korak ${stop.index+1}</small>`:''}
    </div><span class="tag">${progress(topic.id,events,exerciseList())}</span></article>`
  }).join('')}</div>`
}
function materialsScreen() {
  const materials = inScope('materials')
  const active = materials.find(m=>m.id===materialId)
  const selectedPack = pack()
  const files = 'PDF z besedilom, TXT, MD ali ZIP z učnim paketom oziroma varnostno kopijo.'
  const estimate = materials.reduce((sum,m)=>sum+(m.original?.size ?? 0),0)
  return headline('Gradiva', 'Dodaj izvire, uvozi učni paket ali prenesi napredek.')+
   `<div class="material-grid"><div>
     <section class="panel importer"><h2>Uvoz gradiv</h2><p>${files} Datoteke DOCX in PPTX najprej izvozi v PDF.</p>
     ${route.assessment==='brez'||route.assessment==='demo'?'<p>Za uvoz izberi ali dodaj ocenjevanje.</p>':''}
     <label class="file-control">Izberi datoteke<input type="file" id="files" multiple accept=".pdf,.txt,.md,.zip"></label>
     <p id="file-progress" role="status"></p></section>
   ${selectedPack?.id && selectedPack.id!=='demo' ? `<section class="panel pack-info"><h2>Učni paket</h2><p>${topicList().length} tem · ${exerciseList().length} nalog · ${selectedPack.cards.length} kartic</p><p>${rich(selectedPack.note)}</p>
     ${selectedPack.mapping?.length?`<details><summary>Preslikava arhivskih vprašanj in dokazov</summary><ul>${selectedPack.mapping.map(m=>`<li><strong>${esc(m.task)}</strong> · ${esc(m.status)}${m.topic?' · '+esc(topicName(m.topic)):''}<br><small>${esc(m.source)}</small></li>`).join('')}</ul></details>`:''}</section>`:''}
   ${materials.length?`<section class="panel"><h2>Uvožene datoteke</h2><p>Izvirniki pri tem ocenjevanju: ${(estimate/1024/1024).toFixed(2)} MB.</p><div class="list">${materials.map(m=>button(`<strong>${esc(m.name)}</strong><small>${m.pages.length} strani${m.year?' · '+esc(m.year):''}${m.warning?' · '+esc(m.warning):''}</small>`,'material',attr('id',m.id),'file-row')).join('')}</div></section>`:''}
   ${active ? materialDetails(active) : ''}</div>
   <aside><section class="panel backup"><h2>Varnostna kopija</h2><p>Vključi učne pakete, podatke in napredek z vseh predmetov. Kopijo lahko uvoziš prek istega izbirnika.</p><label class="check"><input type="checkbox" id="include-originals" checked> Vključi izvirne datoteke</label><p class="source" id="storage-usage"></p>
   ${button('Izvozi kopijo','backup','','outline')}</section></aside></div>`
}
function materialDetails(active) {
  const current = active.pages.find(p=>p.number===page) ?? active.pages[0]
  if (!current) return ''
  return `<section class="panel material-detail"><h2>${esc(active.name)}</h2><div class="row-tools"><label>Stran<select id="material-page">${active.pages.map(p=>`<option value="${p.number}" ${p.number===current.number?'selected':''}>${p.number}</option>`).join('')}</select></label><label>Predlagana oznaka<select id="material-category">${categories.map(c=>`<option ${c===current.category?'selected':''}>${c}</option>`).join('')}</select></label></div>
    <label class="check"><input type="checkbox" id="material-current" ${current.current?'checked':''}> Aktualno za to ocenjevanje</label>
    <label>Naslov učnega cilja na tej strani<input id="material-title" value="${esc(current.title ?? '')}" maxlength="160" placeholder="Po želji"></label>
    ${current.category==='stari kolokvij/izpit' ? `<label>Oznaka potrjenega primerljivega roka<input id="material-term" value="${esc(current.term ?? '')}" maxlength="120" placeholder="Datum, kolokvij in del"></label><p class="source">Za kopije istega roka uporabi enako oznako. Izpolni jo samo za rok, ki je primerljiv s tem ocenjevanjem.</p>`:''}
    ${active.original?.type==='application/pdf' || (active.original && active.name.toLowerCase().endsWith('.pdf')) ? `${button('Prikaži stran PDF','pdf','','outline')}<div class="pdf-scroll"><canvas id="pdf" hidden aria-label="Stran PDF"></canvas></div>` : ''}
    <details open><summary>Izločeno besedilo</summary><pre>${esc(current.text || 'Brez berljivega besedila.')}</pre></details>
    ${!pack() || pack().id.endsWith('/outline') ? button('Predlagaj učne cilje iz označenih strani','outline-topics','','outline') : ''}</section>`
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
function importReview() {
  const box = preview
  const details = box.valid.map(({file,kind,data,includesOriginals})=>{
    if (kind==='backup') return `<li><strong>${esc(file)}</strong> · kopija · ${data.materials.length} gradiv, ${data.events.length} učnih dogodkov · ${includesOriginals?'z izvirniki':'brez izvirnikov'}</li>`
    if (kind==='course') return `<li><strong>${esc(data.subject)} / ${esc(data.assessment)}</strong> · ${data.topics.length} tem, ${data.exercises.length} nalog, ${data.cards.length} kartic</li>`
    return `<li><strong>${esc(data.name)}</strong> · ${data.pages.length} strani${data.warning?' · '+esc(data.warning):''}</li>`
  }).join('')
  dialog('Predogled uvoza',`<p>Posamična gradiva bodo dodana v ${esc(assessment()?.name ?? 'izbrano ocenjevanje')}. Paket izbere predmet in ocenjevanje po imenu. Kopija se združi z lokalnimi podatki.</p>
    <ul>${details}</ul>${box.errors.length?`<ul class="warning">${box.errors.map(error=>`<li>${esc(error)}</li>`).join('')}</ul>`:''}${box.valid.length?button('Potrdi uvoz','confirm-import','','primary'):''}`)
}
async function inspectFiles(files) {
  const progress = document.querySelector('#file-progress')
  const target = scopeFields()
  const valid = []
  const errors = []
  for (const [i,file] of Array.from(files).entries()) {
    if (progress?.isConnected) progress.textContent = `Berem ${i+1} od ${files.length} datotek …`
    try {
      if (['demo','brez'].includes(target.assessmentId) && !file.name.toLowerCase().endsWith('.zip')) throw Error('Najprej izberi ocenjevanje.')
      const item=await readImport(file,target)
      if (item.kind==='course') {
        const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
        item.data.fingerprint=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('')
      }
      valid.push({file:file.name,...item})
    } catch (error) {
      errors.push(file.name + ' · ' + error.message)
    }
  }
  if (progress?.isConnected) progress.textContent = ''
  preview = {valid,errors}
  importReview()
}
async function confirmImport() {
  const before = state
  state = structuredClone(state)
  let jump
  const counts = {new:0, duplicate:0, conflicts:0}
  try {
    for (const {kind,data} of preview.valid) {
      if (kind==='backup') {
        const conflictCount = current => Object.values(current).filter(Array.isArray).flat().filter(item=>item.conflictOf).length
        const prior=conflictCount(state)
        state=mergeBackup(state,data)
        counts.conflicts+=conflictCount(state)-prior
        counts.new++
        continue
      }
      if (kind==='material') {
        if (find('materials',data.id)) counts.duplicate++
        else { state.materials.push(data); counts.new++ }
        continue
      }
      let target = state.subjects.find(s=>s.name.toLocaleLowerCase('sl')===data.subject.toLocaleLowerCase('sl'))
      if (!target) { target={id:crypto.randomUUID(),name:data.subject}; state.subjects.push(target) }
      const duplicate=state.packs.find(p=>p.subjectId===target.id && p.fingerprint===data.fingerprint)
      if (duplicate) {
        counts.duplicate++
        jump=[target.id,duplicate.assessmentId,'danes']
        continue
      }
      let criterion = state.assessments.find(a=>a.subjectId===target.id && a.name.toLocaleLowerCase('sl')===data.assessment.toLocaleLowerCase('sl'))
      if (!criterion) { criterion={id:crypto.randomUUID(),subjectId:target.id,name:data.assessment,date:'',minutes:35}; state.assessments.push(criterion) }
      const id = target.id+'/'+criterion.id+'/pack'
      const previous = find('packs',id)
      if (previous) {
        const newCriterion={...criterion,id:crypto.randomUUID(),name:criterion.name+' (nov uvoz)',scopeConfirmed:false}
        state.assessments.push(newCriterion)
        state.packs.push({...data,id:target.id+'/'+newCriterion.id+'/pack',subjectId:target.id,assessmentId:newCriterion.id})
        counts.new++
        criterion=newCriterion
      } else {
        state.packs.push({...data,id,subjectId:target.id,assessmentId:criterion.id})
        counts.new++
      }
      jump = [target.id,criterion.id,'danes']
    }
    await persist()
  } catch (error) {
    state = before
    throw error
  }
  preview = undefined
  notice = `Uvoz končan. ${counts.new} dodano, ${counts.duplicate} dvojnikov preskočenih.${counts.conflicts?' Konfliktni zapisi ohranjeni: '+counts.conflicts+'.':''}`
  if (jump) {
    keepNotice=location.hash!=='#'+jump.join('/')
    navigate(jump.join('/'))
  }
  else render()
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
function outlineTopics() {
  const pages = inScope('materials').flatMap(m=>m.pages.filter(p=>p.current&&p.text.trim()).map(p=>({p,m})))
  if (!pages.length) throw Error('Najprej označi aktualno stran z berljivim besedilom.')
  const topics = pages.slice(0,300).map(({m,p})=> ({
    id:'cilj-'+m.hash.slice(0,24)+'-'+p.number,title:p.title || p.text.trim().split('\n').find(line=>line.trim().length>8)?.trim().slice(0,85) || 'Stran '+p.number,
    summary:'Osnutek učnega cilja. Preglej označeno stran in preveri naslov.',
    why:'Odpri izvorno stran v zavihku Gradiva.',
    recognize:'Za učno razlago in preverjene naloge uvozi pripravljen paket.',
    source:m.name+', str. '+p.number, priority:'navaden'}))
  const old=inScope('materials').flatMap(m=>m.pages.filter(p=>!p.current && p.text.trim() && p.category==='stari kolokvij/izpit')
    .map(p=>({key:m.hash.slice(0,24)+'-'+p.number,source:m.name+', str. '+p.number,term:p.term,text:p.text})))
  const evidence=scopeEvidence(topics,old)
  upsert('packs',{id:scope()+'/outline',...scopeFields(),schemaVersion:1,kind:'course',subject:subject().name,assessment:assessment().name,status:'draft',
    note:'Predlog temelji na naslovih ročno označenih strani. Ujemanje iz arhiva preveri pri viru in potrdi obseg.',...evidence,exercises:[],cards:[]})
  persist(); navigate(url('snov'))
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
    case 'new-subject': case 'new-assessment': case 'settings': editor(action); break
    case 'close-dialog': document.querySelector('#dialog').close(); break
    case 'confirm-import': await confirmImport(); break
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
    case 'reveal': revealed=true; render(); document.querySelector('[data-action="rate"]')?.focus(); break
    case 'rate': rateCard(data.value); document.querySelector('[data-action="reveal"], [data-action="manual-cards"]')?.focus(); break
    case 'manual-cards': manualCards=!manualCards; cardId=undefined; revealed=false; render(); break
    case 'material': materialId=data.id; page=1; render(); document.querySelector('.material-detail')?.scrollIntoView({block:'nearest'}); break
    case 'outline-topics': outlineTopics(); break
    case 'pdf': {
      const canvas=document.querySelector('#pdf')
      canvas.hidden=false
      await renderPdf(find('materials',materialId).original,page,canvas)
      break
    }
    case 'backup': {
      const blob=await makeBackup(state,document.querySelector('#include-originals').checked)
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
  if (field.id==='assessment') { if (field.value==='+') editor('new-assessment'); else navigate(route.subject+'/'+field.value+'/danes'); return }
  if (field.id==='files' && field.files.length) { inspectFiles(field.files).catch(frontendError); field.value=''; return }
  if (field.id==='exercise-filter') { exerciseFilter=field.value; render(); document.querySelector('#exercise-filter')?.focus(); return }
  if (field.id==='exercise-kind') { exerciseKind=field.value; render(); document.querySelector('#exercise-kind')?.focus(); return }
  if (field.id==='material-page') { page=Number(field.value); render(); return }
  if (['material-category','material-current','material-title','material-term'].includes(field.id)) {
    const selected=find('materials',materialId).pages.find(p=>p.number===page)
    if (field.id==='material-category') selected.category=field.value
    if (field.id==='material-current') selected.current=field.checked
    if (field.id==='material-title') selected.title=field.value.trim()
    if (field.id==='material-term') selected.term=field.value.trim()
    persist()
    if (field.id==='material-category') render()
    return
  }
})
app.addEventListener('input',event=>{ if (event.target.form?.id==='answer-form') rememberField(event.target.form) })
window.addEventListener('hashchange',()=>{
  const next=getRoute()
  if (next.subject!==route.subject || next.assessment!==route.assessment) {
    exerciseFilter=''; exerciseKind=''; cardId=undefined; manualCards=false
  }
  if (!prepMode && (next.tab!=='naloge'||next.id!==route.id||next.assessment!==route.assessment)) {
    simulation=false; simulationResults=undefined
  }
  prepMode=false
  revealed=false
  if (!keepNotice) notice=''
  keepNotice=false
  render()
  document.querySelector('#content').focus({preventScroll:true})
  window.scrollTo(0,0)
})
document.addEventListener('click',event=>{
  if (event.target.closest('#dialog [data-action="close-dialog"]')) {
    if (document.querySelector('#assessment')?.value==='+') document.querySelector('#assessment').value=route.assessment
    if (document.querySelector('#mobile-subject')?.value==='+') document.querySelector('#mobile-subject').value=route.subject
  }
})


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
try {
  state=await loadState()
} catch(error) {
  notice='Lokalna shramba trenutno ni dosegljiva. '+error.message
}
if (!state.assessments.some(row=>row.id==='prvi-kolokvij')) {
  state.assessments.push({id:'prvi-kolokvij',subjectId:'strojni-elementi',name:'1. kolokvij',date:'',minutes:35})
  persist()
}
render()
document.fonts.ready.then(()=>{
  for (const canvas of document.querySelectorAll('canvas[data-sketch]')) sketch(canvas)
})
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

