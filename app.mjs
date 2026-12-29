import {brasilia,resumo,duracaoExtensa,mensal,emExercicio,diaDoPerfil} from './agenda.mjs'
const $ = id => document.getElementById(id)
const dia = $('dia'), busca = $('busca'), filtro = $('filtro')
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const normal = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const tempo = m => Math.floor(m/60)+'h'+String(m%60).padStart(2,'0')
const regraDuracao = 'Compromissos com duração de 24h ou mais contam só na data inicial e ficam fora da soma de horas.'
function hora(e) {
  if (e.diaInteiro) return 'Dia inteiro'
  const variosDias = e.fim && e.inicio.slice(0,10) !== e.fim.slice(0,10)
  const formatar = s => (variosDias ? s.slice(8,10)+'/'+s.slice(5,7)+' ' : '') + s.slice(11,16)
  return formatar(e.inicio) + (e.fim ? ' – '+formatar(e.fim) : '') + (duracaoExtensa(e) ? ' · Fora da soma (24h ou mais)' : '')
}
const soma = lista => lista.reduce((n,p)=>n+p.minutos,0)
const fonte = p => 'https://eagendas.cgu.gov.br/agenda/'+p.id+'/calendario'
const atrasado = p => p.erro || !p.coleta || Date.now()-Date.parse(p.coleta)>1800000
const ativo = p => !atrasado(p) && p.atuais.length>0
let dados, mes, pedido=0, automatico=true
$('dia').addEventListener('click',()=>{
  try { dia.showPicker?.() } catch { /* O navegador pode delegar ao seletor nativo. */ }
})
const dataInicial = new URLSearchParams(location.search).get('data')
if(dataInicial) dia.value=dataInicial
automatico=!dia.value
if(automatico) dia.value=brasilia().slice(0,10)

const icon = id => `<svg class="icon" aria-hidden="true"><use href="icons.svg#${id}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
const areas = {
  BCB:'landmark',MS:'heart-pulse',MME:'zap',MAPA:'wheat',MCID:'building-2',MIDR:'map',MPO:'chart-pie',MF:'wallet',
  MGISP:'settings-2',MCOM:'antenna',MT:'route',SG:'landmark',MTur:'plane',MMA:'leaf',MD:'shield',
  'SRI/PR':'handshake',MDS:'utensils',MEC:'graduation-cap',MPI:'trees',MTE:'briefcase-business',
  MDIC:'factory','GSI/PR':'shield-check',MRE:'globe','CC-PR':'flag',MESP:'trophy',MEMP:'store',
  MIR:'scale',MPA:'fish',SECOM:'megaphone',MPOR:'ship',CGU:'clipboard-check',MJSP:'gavel',
  MPS:'umbrella',MDA:'sprout',MCTI:'flask-conical',MMULHERES:'venus',MinC:'palette',MDHC:'hand-heart'
}
const selo = p => `<span class="selo c${p.id%5}">${icon(areas[p.sigla]||'landmark')}</span>`
const tag = (s,c='') => `<span class="tag ${c}">${s}</span>`
const tipos = {reuniao:'Reunião',audiencia:'Audiência','evento-publico':'Evento','audiencia-publica':'Audiência pública',afastamento:'Afastamento',viagem:'Viagem','viagem-scdp':'Viagem'}
const tipo = e => tipos[e.tipo]||'Outro'
const quantidade = n => n+' '+(n===1?'compromisso':'compromissos')
const assunto = e => esc(e.titulo.replace(/^(Reunião|Evento|Audiência)\s+-\s+/i,'') || tipo(e))
const metricas = itens => '<div class="metricas">'+itens.map(([v,k,i],n)=>
  `<div class="metric"><span class="selo c${n}">${icon(i)}</span><div><strong>${v}</strong>${k}</div></div>`).join('')+'</div>'

function destaque(p,hoje) {
  if(p.erro) return tag('Falha na coleta','erro')
  if(hoje && atrasado(p)) return tag('Dados desatualizados','alerta')
  if(ativo(p)) return tag('Agendado agora','live')+p.atuais.map(e=>`<p>${hora(e)} · ${assunto(e)}</p>`).join('')
  const proximo = hoje?p.proximos[0]:p.compromissos.find(e=>e.inicio.startsWith(dia.value))||p.compromissos[0]
  const extra=p.eventos.find(e=>e.diaInteiro)
  const status = hoje?'Sem compromisso agora':proximo?tipo(proximo):extra?tipo(extra):'Sem compromissos publicados'
  return tag(status,!hoje&&proximo?'publicada':'')+
    (proximo?`<p>${hoje?'Próximo às ':''}${hora(proximo)} · ${assunto(proximo)}</p>`:
      extra?`<p>${assunto(extra)}</p>`:hoje?`<p>${p.compromissos.length?'Sem próximos compromissos':'Sem compromissos publicados'}</p>`:'')
}

function perfil(p,hoje) {
  if(!p) return '<article>Autoridade sem cobertura nesta data.</article>'
  const atual = ativo(p)
  const proximo = p.proximos[0]
  const timeline = p.eventos.map(e=>{
    const emCurso=atual&&p.atuais.includes(e)
    return `<li class="${emCurso?'curso':''}"><time>${hora(e)}</time>
      <a href="${esc(e.url)}" class="evento"><div>${tag(tipo(e),'publicada')}${emCurso?tag('Agendado agora','live'):''}
      <h3>${assunto(e)}</h3></div>${icon('arrow-up-right')}</a></li>`
  }).join('')
  return `<article class="perfil"><div class="person">${selo(p)}<div><small>${esc(p.sigla)}</small><h2>${esc(p.orgao)}</h2></div></div>
    <a class="oficial" href="${fonte(p)}">Ver na CGU ${icon('arrow-up-right')}</a></article>
    <div class="detalhes"><aside><article><h3>${icon('activity')} Resumo do dia</h3>
    <p>Compromissos <b>${p.compromissos.length}</b></p><p>Horas agendadas <b>${tempo(p.minutos)}</b></p>
    ${hoje||p.erro?'<section>'+destaque(p,hoje)+(atual&&proximo?'<p>Próximo · '+hora(proximo)+'<br>'+assunto(proximo)+'</p>':'')+'</section>':''}
    <div class="nota">Última coleta válida<br>${p.coleta?new Date(p.coleta).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Indisponível'}</div>
    </article></aside><div><h2>Linha do tempo</h2><ol>${timeline||'<li class="vazio">'+(p.erro?'Agenda indisponível':'Nenhum compromisso publicado para este dia.')+'</li>'}</ol></div></div>`
}

function graficos(eventos) {
  if(!eventos.length) return ''
  const horas=Array(24).fill(0), tiposDoDia={}
  for(const e of eventos){
    if(!e.diaInteiro&&e.inicio.startsWith(dia.value)) horas[Number(e.inicio.slice(11,13))]++
    tiposDoDia[tipo(e)]=(tiposDoDia[tipo(e)]||0)+1
  }
  const max=Math.max(...horas,1)
  const barras=horas.map((n,h)=>`<div tabindex="0" aria-label="${h}h, ${quantidade(n)}" data-tip="${h}h · ${n}">
    <i style="height:${100*n/max}%" class="${n===max?'pico':''}"></i><small>${h%3?'':h+'h'}</small></div>`).join('')
  const cores=['#109981','#25556a','#f7bd4d','#7799cc','#bd7eac']
  let total=0
  const gradiente=[], legenda=[]
  Object.entries(tiposDoDia).sort((a,b)=>b[1]-a[1]).forEach(([t,n],i)=>{
    const inicio=total, cor=cores[i%cores.length]
    total+=100*n/eventos.length
    gradiente.push(cor+' '+inicio+'% '+total+'%')
    legenda.push(`<p><i style="background:${cor}"></i>${t}<b>${n}</b></p>`)
  })
  return `<div class="charts"><article><h3>Inícios por horário</h3><div class="bars">${barras}</div></article>
    <article><h3>Tipos de compromisso</h3><div class="mix"><div class="donut" style="background:conic-gradient(${gradiente})"><strong>${eventos.length}</strong></div><div>${legenda.join('')}</div></div></article></div>`
}

function comparativo(agora) {
  const pessoas=Object.values(dados).map(p=>mensal(p,mes,agora))
  const validas=pessoas.filter(p=>p.dias)
  const total=validas.reduce((n,p)=>n+p.total,0)
  const sem=validas.reduce((n,p)=>n+p.sem,0)
  $('painel').innerHTML=metricas([[validas.length,'Com dados','users-round'],[total,'Compromissos','calendar-check-2'],
    [sem,'Dias sem registros','calendar-x-2'],[tempo(soma(validas)),'Horas agendadas','clock-3']])+abas(true)+
    `<article class="explica">A cobertura histórica é parcial. Em meses de transição, cada titular aparece no seu período. Os totais incluem os dias encerrados antes da última coleta válida de cada autoridade. Para contar dias sem compromissos, consideramos segunda a sexta, inclusive feriados, e excluímos afastamentos de dia inteiro. Cada pessoa conta separadamente. ${regraDuracao} Dias sem registros não indicam ausência de trabalho.</article>`
  const maior=Math.max(1,...validas.map(p=>p.minutos))
  $('lista').innerHTML='<h2 class="mes-titulo">Comparativo mensal</h2>'+pessoas.sort((a,b)=>b.minutos-a.minutos||b.dias-a.dias||a.nome.localeCompare(b.nome)).map(p=>
    `<a class="row mensal" href="?data=${diaDoPerfil(p,dia.value)}#${p.id}"><div class="person">${selo(p)}<div><b>${esc(p.nome)}</b><p>${esc(p.orgao)}</p></div></div>
    <div>${p.dias?`<div class="track"><div style="width:${p.minutos*100/maior}%"></div></div><p>${p.uteis?p.sem+' de '+p.uteis+' dias sem compromissos':'Sem dias elegíveis'}</p>`:tag(p.erro?'Falha na coleta':'Sem dias cobertos')}</div>
    <div class="num">${p.dias?tempo(p.minutos)+'<p>'+quantidade(p.total)+'</p>':'—'}</div>${icon('chevron-right')}</a>`).join('')
}

let anoCarregado, anual, pedidoAno=0
const dataCurta = valor => valor.slice(8,10)+'/'+valor.slice(5,7)
async function compararAno(ano){
  const token=++pedidoAno
  $('painel').innerHTML=abas(false,true)
  if(ano!==anoCarregado){
    $('lista').innerHTML='<article class="aguarde">Carregando o ano…</article>'
    try {
      const resposta=await fetch('https://agenda-do-governo.thiagoguardado.workers.dev/ano-'+ano+'.json',{cache:'no-cache'})
      if(!resposta.ok) throw Error()
      const resumo=await resposta.json()
      if(token!==pedidoAno || location.hash!=='#anual') return
      anual=resumo
      anoCarregado=ano
    } catch {
      if(token===pedidoAno && location.hash==='#anual')
        $('lista').innerHTML='<article>Ano indisponível. Consulte os meses no arquivo abaixo.</article>'
      return
    }
  }
  const orgaos=new Map(anual.pessoas.map(p=>[p.sigla,p.orgao]))
  const filtroOrgao=new URL(location.href).searchParams.get('orgao')
  const pasta=orgaos.has(filtroOrgao)?filtroOrgao:''
  if(pasta) document.title=orgaos.get(pasta)+' · '+document.title
  const itens=anual.pessoas.filter(p=>!pasta||p.sigla===pasta)
  itens.sort((a,b)=>pasta?a.primeiro.localeCompare(b.primeiro):b.minutos-a.minutos)
  const total=k=>itens.reduce((n,p)=>n+p[k],0)
  const opcoes=[...orgaos].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR')).map(([s,n])=>
    `<option value="${esc(s)}" ${pasta===s?'selected':''}>${esc(n)}</option>`).join('')
  $('painel').innerHTML=metricas([[itens.length,'Mandatos','users-round'],[total('total'),'Compromissos','calendar-check-2'],
    [total('sem'),'Dias sem registros','calendar-x-2'],[tempo(total('minutos')),'Horas agendadas','clock-3']])+abas(false,true)+
    `<article class="explica">Cobertura parcial de ${ano} · ${anual.meses} meses no arquivo. ${anual.falhas?anual.falhas+' consultas mensais com falha foram excluídas. ':''}Cada compromisso conta uma vez por titular, mesmo que atravesse dois meses. ${regraDuracao} A média diária divide as horas agendadas por todos os dias cobertos, inclusive fins de semana. Dias sem registros contam de segunda a sexta, exceto afastamentos integrais.</article>`
  const max=Math.max(1,...itens.map(p=>p.minutos/p.dias))
  $('lista').innerHTML=`<div class="bar filtros"><h2>Comparar gestões</h2><select id="pasta" aria-label="Filtrar por órgão"><option value="">Todos os órgãos</option>${opcoes}</select></div>`+
    (itens.map(p=>`<a class="row mensal" href="?data=${p.perfil||p.primeiro}#${p.id}">
      <div class="person">${selo(p)}<div><b>${esc(p.nome)}</b><p>${esc(p.orgao)}</p>
      <p>${dataCurta(p.primeiro)} a ${dataCurta(p.ultimo)} · ${p.dias} dias cobertos</p></div></div>
      <div><p>${tempo(Math.round(p.minutos/p.dias))} por dia</p><div class="track"><div style="width:${100*p.minutos/p.dias/max}%"></div></div>
      <p>${p.uteis?p.sem+' de '+p.uteis+' dias sem registros':'Sem dias elegíveis'}</p></div>
      <div class="num">${tempo(p.minutos)}<p>${quantidade(p.total)}</p></div>${icon('chevron-right')}</a>`).join('')||'<article>Sem dias encerrados com dados disponíveis.</article>')
  $('pasta').onchange=e=>{
    const url=new URL(location.href)
    if(e.target.value) url.searchParams.set('orgao',e.target.value)
    else url.searchParams.delete('orgao')
    history.replaceState(null,'',url)
    mostrar()
    $('pasta').focus()
  }
}

function abas(mensal,ano=false){
  return `<div class="abas"><a href="#estatisticas" class="${mensal||ano?'':'ativa'}">Dia</a><a href="#mensal" class="${mensal?'ativa':''}">Mês</a><a href="#anual" class="${ano?'ativa':''}">Ano</a></div>`
}

function mostrar(){
  const rota=location.hash.slice(1)||'inicio', porMes=rota==='mensal', porAno=rota==='anual', stats=porAno||porMes||rota==='estatisticas', sobre=rota==='sobre'
  const individual=/^\d+$/.test(rota), agora=brasilia(), hoje=dia.value===agora.slice(0,10)
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.hash==='#'+(individual?'inicio':stats?'estatisticas':rota)))
  document.querySelector('#relogio span').textContent=agora.slice(11,16)+' · Brasília'
  document.querySelector('.datas').hidden=sobre
  $('contexto').innerHTML=individual?`<a href="#inicio">${icon('arrow-left')} Todas as agendas</a>`:'Executivo Federal'
  $('titulo').textContent=sobre?'Sobre o projeto':porAno?'Estatísticas do ano':porMes?'Estatísticas do mês':stats?'Estatísticas do dia':individual?'Agenda individual':hoje?'Agendas de hoje':'Agendas públicas'
  $('data').textContent=new Date(dia.value+'T12:00:00Z').toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
  if(porMes) $('data').textContent=new Date(dia.value+'T12:00:00Z').toLocaleDateString('pt-BR',{month:'long',year:'numeric'})
  if(porAno) $('data').textContent=dia.value.slice(0,4)
  const nome=individual && mes===dia.value.slice(0,7) && dados?.[rota]?.nome
  document.title=(nome||$('titulo').textContent)+(sobre?'':' · '+$('data').textContent)+' | Agenda do Governo'
  $('antes').setAttribute('aria-label',porAno?'Ano anterior':porMes?'Mês anterior':'Dia anterior')
  $('depois').setAttribute('aria-label',porAno?'Ano seguinte':porMes?'Mês seguinte':'Dia seguinte')
  $('painel').innerHTML=''
  $('arquivo').hidden=sobre
  $('meses').value=dia.value.slice(0,7)
  if($('meses').selectedIndex<0) $('meses').selectedIndex=0
  const lista=$('lista')
  document.querySelector('.filtros').hidden=true
  if(porAno) return compararAno(dia.value.slice(0,4))
  pedidoAno++
  if(sobre){
    if(!lista.querySelector('.sobre')) lista.replaceChildren($('projeto').content.cloneNode(true))
    return
  }
  if(!dados || mes!==dia.value.slice(0,7)){
    if(stats) $('painel').innerHTML=abas(porMes)
    lista.innerHTML='Mês indisponível nesta coleta. <a href="#inicio" id="voltar">Voltar a hoje</a>'
    $('voltar').onclick=()=>$('hoje').click()
    return
  }
  if(porMes) return comparativo(agora)
  if(dia.value<'2022-10-09'){
    lista.innerHTML='<article>A cobertura começa em <a href="?data=2022-10-09">9 de outubro de 2022</a>.</article>'
    return
  }
  const todos=Object.values(dados).filter(p=>emExercicio(p,dia.value)).map(p=>resumo(p,dia.value,agora))
  const validos=todos.filter(p=>!p.erro)
  if(individual){
    const p=todos.find(p=>p.id===Number(rota))
    if(p) $('titulo').textContent=p.nome
    lista.innerHTML=perfil(p,hoje)
    return
  }
  const eventos=validos.flatMap(p=>p.compromissos)
  const ultima=validos.map(p=>p.coleta).sort().at(-1)
  const falhas=todos.length-validos.length
  const antigos=hoje?validos.filter(atrasado).length:0
  const indicadores=[[todos.length,'Autoridades','users-round'],[eventos.length,'Compromissos','calendar-check-2'],
    hoje?[validos.filter(ativo).length,'Agendados agora','radio']:[validos.filter(p=>p.compromissos.length).length,'Com compromissos','calendar-range'],
    [tempo(soma(validos)),'Horas agendadas','clock-3']]
  const vazio=!eventos.length&&validos.length&&!antigos
  const recente=vazio&&Object.values(dados).filter(p=>!p.erro).flatMap(p=>p.eventos.filter(e=>emExercicio(p,e.inicio.slice(0,10)))).filter(e=>e.id.startsWith('compromisso-')&&e.inicio<dia.value&&e.inicio.startsWith(mes)).map(e=>e.inicio.slice(0,10)).sort().at(-1)
  $('painel').innerHTML=metricas(indicadores)+`<div class="bar nota"><span>${icon('calendar-clock')}${ultima?'Coleta em '+ultima.slice(8,10)+'/'+ultima.slice(5,7)+' às '+ultima.slice(11,16):'Coleta indisponível'}${falhas?' · '+falhas+' falhas':''}</span>
    <a href="#sobre">${icon('circle-help')} ${mes<agora.slice(0,7)?'Cobertura parcial · ':''}Como ler os dados</a></div>`+
    (antigos?`<article class="aviso">${icon('clock-3')} Há ${antigos} agendas com dados de mais de 30 minutos atrás. O destaque de atividade está suspenso para essas agendas.</article>`:'')+
    (vazio?`<article class="aviso">${icon('calendar-x-2')} Sem compromissos publicados para este dia. ${recente?`<a href="?data=${recente}#${rota}">Ver ${recente.slice(8)}/${recente.slice(5,7)} ${icon('arrow-right')}</a>`:''}</article>`:'')+(stats?abas(false)+graficos(eventos):'')
  if(!stats && dia.value>='2023-01-01'){
    const planalto='https://www.gov.br/planalto/pt-br/acompanhe-o-planalto/agenda-do-presidente-da-republica-lula/agenda-do-presidente-da-republica'
    $('painel').insertAdjacentHTML('beforeend',`<a class="presidencia" href="${planalto}/${dia.value}" target="_blank" rel="noopener noreferrer">
      ${icon('landmark')}<span>Agenda do presidente da República<small>Consultar no Planalto · ${$('data').textContent} · Fora dos totais</small></span>${icon('arrow-up-right')}</a>`)
  }
  $('sub').textContent=stats?'Horas por autoridade':'Autoridades'
  document.querySelector('.filtros').hidden=false
  filtro.options[1].disabled=!hoje
  if(!hoje&&filtro.value==='agora') filtro.value=''
  const resultados=todos.filter(p=>normal([p.nome,p.orgao,p.sigla,...p.eventos.map(e=>e.titulo)].join(' ')).includes(normal(busca.value)) &&
    (!filtro.value || (!p.erro && (filtro.value==='agora'?ativo(p):Boolean(p.compromissos.length)===(filtro.value==='com')))))
  resultados.sort((a,b)=>(stats?b.minutos-a.minutos:Number(ativo(b))-Number(ativo(a))||b.compromissos.length-a.compromissos.length)||a.nome.localeCompare(b.nome))
  const max=Math.max(1,...validos.map(p=>p.minutos))
  $('sub').innerHTML+=' <small>'+resultados.length+'</small>'
  lista.innerHTML=resultados.map((p,i)=>`<a class="row" href="#${p.id}">
    <div class="person">${stats?'<b class="rank">'+(i+1)+'</b>':''}${selo(p)}<div><b>${esc(p.nome)}</b><p>${esc(p.orgao)}</p></div></div>
    <div>${stats&&!p.erro?`<div class="track"><div style="width:${100*p.minutos/max}%"></div></div>`:destaque(p,hoje)}</div>
    <div class="num">${p.erro?'—':tempo(p.minutos)+'<p>'+quantidade(p.compromissos.length)+'</p>'}</div>${icon('chevron-right')}</a>`).join('')||'<article>Nenhum resultado para esta seleção.</article>'
}
async function carregar(){
  const token=++pedido, alvo=dia.value.slice(0,7)
  if(location.hash==='#anual') return mostrar()
  if(mes!==alvo) {
    $('painel').innerHTML=''
    $('lista').innerHTML='<article class="aguarde">Consultando calendários…</article>'
    document.querySelector('.filtros').hidden=true
  }
  try{
    const res=await fetch('https://agenda-do-governo.thiagoguardado.workers.dev/api/'+alvo+'.json',{cache:'no-store'})
    if(!res.ok) throw Error()
    const json=await res.json()
    if(token!==pedido)return
    dados=json;mes=alvo
  }catch{
    if(token!==pedido)return
    if(mes===alvo&&dados) Object.values(dados).forEach(p=>p.erro=true)
  }
  mostrar()
}
function mudar(valor,auto=false){
  automatico=auto
  dia.value=valor
  const url=new URL(location.href)
  if(auto) url.searchParams.delete('data')
  else url.searchParams.set('data',valor)
  history.replaceState(null,'',url)
  if(mes===valor.slice(0,7)){pedido++;mostrar()}else carregar()
}
dia.onchange=()=>mudar(dia.value||brasilia().slice(0,10))
$('hoje').onclick=()=>mudar(brasilia().slice(0,10),true)
for(const [id,n] of [['antes',-1],['depois',1]]) $(id).onclick=()=>{
  const data=new Date(dia.value)
  if(location.hash==='#anual') data.setUTCFullYear(data.getUTCFullYear()+n,0,1)
  else if(location.hash==='#mensal') data.setUTCMonth(data.getUTCMonth()+n,1)
  else data.setUTCDate(data.getUTCDate()+n)
  mudar(data.toISOString().slice(0,10))
}
busca.oninput=filtro.onchange=mostrar
async function arquivo(){
  try {
    const res=await fetch('https://agenda-do-governo.thiagoguardado.workers.dev/meses.json',{cache:'no-store'})
    if(!res.ok) return
    const meses=await res.json()
    $('meses').replaceChildren(new Option('Meses disponíveis',''))
    for(const chave of meses){
      if(!/^\d{4}-\d{2}$/.test(chave)) continue
      const nome=new Date(chave+'-01T12:00:00Z').toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'})
      $('meses').add(new Option(nome,chave))
    }
    $('meses').value=dia.value.slice(0,7)
  if($('meses').selectedIndex<0) $('meses').selectedIndex=0
  }catch{ /* A navegação pelo calendário continua disponível. */ }
}
$('meses').onchange=()=>{
  if(!$('meses').value) return
  const data=$('meses').value
  location.href='?data='+data+(data==='2022-10'?'-09':'-01')+'#mensal'
}
arquivo()
setInterval(()=>{anoCarregado=null;arquivo()},300000)
window.onhashchange=()=>{if(mes!==dia.value.slice(0,7)) carregar();else mostrar();window.scrollTo(0,0)}
setInterval(()=>{if(automatico)dia.value=brasilia().slice(0,10);carregar()},60000)
carregar()
