
const stopWords = new Set('katera kateri katere katerega koliko opiši razloži izračunaj navedi primer podaj določi glede zakaj kako tema teorija snov naloga čemu file predavanje strani stran'.split(' '))
const normalize = text => String(text ?? '').toLocaleLowerCase('sl').normalize('NFD').replace(/\p{M}/gu,'')
function terms(text) {
  return new Set(normalize(text).match(/[a-z]{4,}/g)?.filter(word=>!stopWords.has(word)).map(word=>word.slice(0,6)) ?? [])
}
export function archiveParts(text) {
  const clean = text.trim()
  const slices = clean.split(/(?=^\s*(?:\d+[.)]\s+|\d+[a-z][.)]\s+|[a-z][)]\s+))/im).map(part=>part.trim()).filter(Boolean)
  return slices.length ? slices : []
}
export function scopeEvidence(topics, archive) {
  const searchable=topics.map(t=>({...t,words:terms(t.title+' '+(t.keywords??''))}))
  const accepted=new Set()
  const matches=new Map(topics.map(t=>[t.id,new Set()]))
  const mapping=[]
  for (const row of archive) {
    const term=row.term?.trim()
    if (term) accepted.add(normalize(term))
    for (const [part,text] of archiveParts(row.text).entries()) {
      const phrase=terms(text)
      const ranked=searchable.map(t=>({t,score:[...t.words].filter(word=>phrase.has(word)).length}))
        .sort((a,b)=>b.score-a.score)
      const best=ranked[0]
      const clear=best?.score>=2 && best.score>(ranked[1]?.score??0)
      const status=clear?'znotraj':best?.score ? 'delno' : 'nejasno'
      if (clear&&term) matches.get(best.t.id).add(normalize(term))
      mapping.push({id:'arhiv-'+row.key+'-'+part,task:text.replace(/\s+/g,' ').slice(0,180),source:row.source+(term?' · '+term:' · Rok ni potrjen'),status,...(best?.score?{topic:best.t.id}:{})})
    }
  }
  return {
    topics:topics.map(topic=>{
      const n=matches.get(topic.id).size
      return {...topic,priority:n>=2?'visok':n===1?'srednji':'navaden',
        evidence:accepted.size?`${n} od ${accepted.size} ročno označenih rokov. Ujemanje po izrazih je predlog za pregled.`:'Pogostost še ni ocenjena. Za štetje označi identiteto primerljivega roka.'}
    }),
    mapping,
  }
}

