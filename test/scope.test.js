import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scopeEvidence } from '../src/scope.js'

test('evidence counts designated distinct terms and keeps unmatched archive parts provisional', () => {
  const topics = [
    {id:'a',title:'Kotni zvar'},
    {id:'b',title:'Wöhlerjeva krivulja'},
    {id:'c',title:'Oblikovna trdnost'},
  ]
  const rows = [
    {key:'1',term:'K1 2023',source:'1',text:'a) Opiši kotni zvar.\nb) Opiši hidravlično črpalko.'},
    {key:'2',term:'K1 2023',source:'kopija',text:'Opiši kotni zvar.'},
    {key:'3',term:'K1 2024',source:'3',text:'Navedi kotni zvar in pojasni prerez.'},
    {key:'4',term:'K1 2024',source:'4',text:'Opiši Wöhlerjevo krivuljo.'},
    {key:'5',source:'neznan rok',text:'Opiši oblikovno trdnost.'},
  ]
  const result = scopeEvidence(topics,rows)
  assert.deepEqual(result.topics.map(t=>t.priority),['visok','srednji','navaden'])
  assert.match(result.topics[0].evidence,/^2 od 2/)
  assert.equal(result.mapping[0].status,'znotraj')
  assert.equal(result.mapping[1].status,'nejasno')
  assert.match(result.mapping.at(-1).source,/Rok ni potrjen/)
})
