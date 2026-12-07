export const demo = {
  id:'demo', subjectId:'strojni-elementi', assessmentId:'demo', status:'confirmed',
  note:'Sintetični primeri za spoznavanje aplikacije.',
  topics:[
    {id:'demo-prerez',title:'Napetost v natezni palici',summary:'Sila potuje skozi prerez palice. Pri enaki sili tanjši prerez pomeni večjo povprečno napetost.',why:'Pri osni obremenitvi in enakomerni porazdelitvi je $\sigma = F/A$. Enota $\mathrm{N/mm^2}$ je enaka $\mathrm{MPa}$.',recognize:'Dani sta osna sila in površina prereza. Iščeš povprečno normalno napetost.',source:'Demo · izvirni primer',priority:'srednji'},
    {id:'demo-spring',title:'Togost vzmeti',summary:'Bolj toga vzmet se pod isto silo manj podaljša. Naklon grafa sile v odvisnosti od podaljška predstavlja togost.',why:'V linearnem območju velja $F = k\Delta l$.',recognize:'Poznaš silo in podaljšek, izračunati moraš naklon premice.',source:'Demo · izvirni primer',diagram:'bolt'}
  ],
  exercises:[
    {id:'demo-primer',topic:'demo-prerez',title:'Prvi račun s prerezom',prompt:'Na ravno palico deluje osna natezna sila 800 N. Prerez je 20 mm².',source:'Demo · izvirni primer',origin:'primer',steps:[
      {prompt:'Katero količino najprej uporabiš za opis prereza?',options:['Površino A','Dolžino palice','Maso palice'],correct:[0],feedback:['Površina določa, čez kako velik prerez se prenaša osna sila.','Dolžina je pomembna za raztezek in je za ta račun ne potrebuješ.','Masa ne nastopa v ravnotežju danega prereza.'],hint:'Zamisli si, da palico prerežeš pravokotno na silo.',explanation:'Za povprečno normalno napetost uporabiš površino prereza.'},
      {prompt:'Kolikšna je povprečna normalna napetost?',answer:40,unit:'MPa',hint:'Silo v N deli s površino v mm².',explanation:'$\sigma = F/A = 800/20 = 40\,\mathrm{MPa}$.'}],check:'N/mm² in MPa sta enaki enoti.'},
    {id:'demo-varianta',topic:'demo-prerez',title:'Iz napetosti do sile',prompt:'Tanko natezno vez s prerezom 35 mm² obremeniš do povprečne napetosti 60 MPa.',source:'Demo · izvirna varianta',origin:'nova vaja',steps:[{prompt:'Kolikšna je sila v vezi?',answer:2100,unit:'N',hint:'Pomnoži napetost s površino. MPa pomeni N/mm².',explanation:'$F = \sigma A = 60\cdot 35 = 2100\,\mathrm N$.'}],check:'Pri večjem prerezu lahko pri isti napetosti prenašaš večjo silo.'}
  ],
  cards:[
    {id:'demo-k1',topic:'demo-prerez',front:'Koliko MPa je 1 N/mm²?',back:'1 MPa.',source:'Demo · izvirna kartica'},
    {id:'demo-k2',topic:'demo-spring',front:'Kaj je naklon grafa F v odvisnosti od podaljška?',back:'Togost k, v N/mm pri podaljšku v mm.',source:'Demo · izvirna kartica'}
  ]
}
