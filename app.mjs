import {avatar} from './retratos.mjs'
import {csvMudancas,brasilia,resumo,duracaoExtensa,anterior,compararSemana,destaques,mensal,emExercicio,diaDoPerfil} from './agenda.mjs'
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
let semanaInicial=new URLSearchParams(location.search).get('semana')==='1' && /^#\d+$/.test(location.hash)
const dataInicial = new URLSearchParams(location.search).get('data')
if(dataInicial) dia.value=dataInicial
automatico=!dia.value
if(automatico) dia.value=brasilia().slice(0,10)

const icon = id => `<svg class="icon" aria-hidden="true"><use href="icons.svg#${id}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
const selo=p=>`<span class="avatar">${avatar(p.id,p.sigla)}</span>`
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

const acoes={inclusao:['Inclusão','publicada'],alteracao:['Alteração','alerta'],ausencia:['Ausência','erro']}
const detectado=s=>dataCurta(s)+' · '+s.slice(11,16)
function intervalo(e){
  if(e.diaInteiro) return dataCurta(e.inicio)+' · Dia inteiro'
  const inicio=dataCurta(e.inicio)+' · '+e.inicio.slice(11,16)
  if(!e.fim) return inicio
  const mesmoDia=e.fim.slice(0,10)===e.inicio.slice(0,10)
  return inicio+' – '+(mesmoDia?'':dataCurta(e.fim)+' · ')+e.fim.slice(11,16)
}

function registro(m,titulos,pessoa){
  const [nome,cor]=acoes[m.acao]
  const horario=m.campos.includes('horário')
    ? '<del>'+esc(intervalo(m.antes))+'</del> → '+esc(intervalo(m.depois))
    : esc(intervalo(m.depois||m.antes))
  const titulo=titulos.get(m.evento)||'Compromisso nº '+m.evento.slice(12)
  const id=/^compromisso-([1-9]\d{0,9})$/.exec(m.evento)?.[1]
  const consulta=id && titulos.has(m.evento) && m.acao!=='ausencia'?`<details class="datas-cgu" data-origem="${pessoa}/${id}">
    <summary>Datas na CGU</summary>
    <div class="conteudo-ficha" role="status"></div>
    <a href="https://eagendas.cgu.gov.br/agenda/${pessoa}/compromisso/${id}" target="_blank" rel="noopener noreferrer">Ver ficha atual na CGU ↗</a>
  </details>`:''
  return `<li><time datetime="${esc(m.observado)}">Detectado em <br>${esc(detectado(m.observado))}</time>
    <div class="evento"><div>${tag(nome,cor)}<small>${esc(m.campos.join(' e '))}</small>
    <h3>${esc(titulo)}</h3><p>${horario}</p>
    ${m.acao==='ausencia'?'<p>Deixou de aparecer nessa consulta. Pode voltar à agenda.</p>':''}${consulta}</div></div></li>`
}

let painelHistorico
function historico(p,grupo){
  const data=dia.value, periodo=data.slice(0,7), chave=p.id+'-'+data
  const titulos=new Map(dados[p.id].eventos.map(e=>[e.id,e.titulo]))
  // Manter filtro, expansão durante a atualização automática da agenda.
  if(painelHistorico?.chave===chave && Date.now()-painelHistorico.criado<300000 &&
      painelHistorico.coleta===p.coleta && painelHistorico.erro===p.erro){
    if(!grupo.contains(painelHistorico.el)) grupo.append(painelHistorico.el)
    return
  }
  grupo.querySelector('.mudancas')?.remove()
  const el=document.createElement('div')
  el.className='mudancas'
  el.innerHTML=`<p>O portal registra as detecções no horário de Brasília. As datas da CGU se referem à ficha atual.
    Ausência não confirma cancelamento. <a href="#sobre">Como ler</a></p>
    <div class="consultando" role="status">Consultando alterações…</div>`
  grupo.append(el)
  const estado=el.querySelector('[role=status]')
  const anterior=painelHistorico?.chave===chave?painelHistorico:null
  const painel={el,chave,criado:Date.now(),coleta:p.coleta,erro:p.erro,
    filtrar:anterior?.filtrar??false,limite:anterior?.limite??6}
  painelHistorico=painel
  fetch('https://agenda-do-governo.thiagoguardado.workers.dev/api/mudancas/'+periodo+'/'+p.id+'.json',{signal:AbortSignal.timeout(15000)}).then(async r=>{
    if(!r.ok) throw Error()
    const h=await r.json()
    if(h.id!==p.id||h.mes!==periodo||!Array.isArray(h.itens)) throw Error()
    if(!h.ultimaColeta&&!h.itens.length){
      estado.textContent=h.falha?'Falha na coleta. Sem histórico disponível.':'Sem monitoramento registrado para este mês. O arquivo mensal não permite reconstruir alterações.'
      return
    }
    estado.textContent=(h.ultimaColeta?'Última coleta válida em '+detectado(h.ultimaColeta)+'. ':'')+
      (h.falha?'Falha na consulta mais recente. ':'')+(h.parcial?'Histórico parcial. Exibimos até 500 mudanças recentes. ':'')+
      (!h.itens.length?'Nenhuma mudança de compromisso detectada nas consultas disponíveis.':'')
    if(!h.itens.length) return
    el.insertAdjacentHTML('beforeend',`<div class="bar controles">
      <label><input type="checkbox"> Só compromissos de ${dataCurta(data)}</label>
      <button type="button" class="csv">Baixar CSV</button></div>
      <div class="contagens" aria-live="polite"></div><ol></ol><button type="button" class="mais">Mostrar mais</button>`)
    const filtro=el.querySelector('input'), mais=el.querySelector('.mais'), csv=el.querySelector('.csv')
    filtro.checked=painel.filtrar
    function exibir(){
      const itens=h.itens.filter(m=>!painel.filtrar||[m.antes,m.depois].some(e=>e?.inicio.startsWith(data)))
      const contagens=['inclusao','alteracao','ausencia'].map((acao,i)=>{
        const n=itens.filter(m=>m.acao===acao).length
        const texto=n===1?acoes[acao][0].toLowerCase():['inclusões','alterações','ausências'][i]
        return tag(n+' '+texto,acoes[acao][1])
      })
      el.querySelector('.contagens').innerHTML=itens.length?contagens.join(''):'Nenhuma mudança detectada para esta data.'
      el.querySelector('ol').innerHTML=itens.slice(0,painel.limite).map(m=>registro(m,titulos,p.id)).join('')
      for(const card of el.querySelectorAll('.datas-cgu')) ligarFicha(card,card.dataset.origem,datasHistorico)
      mais.hidden=itens.length<=painel.limite
      csv.disabled=!itens.length
      csv.onclick=()=>{
        const link=document.createElement('a')
        link.href=URL.createObjectURL(new Blob([csvMudancas(p.id,itens)],{type:'text/csv;charset=utf-8'}))
        link.download='alteracoes-'+p.id+'-'+(painel.filtrar?data:periodo)+'.csv'
        link.click()
        setTimeout(()=>URL.revokeObjectURL(link.href),30000)
      }
    }
    filtro.onchange=()=>{painel.filtrar=filtro.checked;painel.limite=6;exibir()}
    mais.onclick=()=>{painel.limite+=12;exibir()}
    exibir()
  }).catch(()=>{
    painel.criado=0
    estado.textContent='Histórico indisponível no momento. '
    const tentar=document.createElement('button')
    tentar.textContent='Tentar novamente'
    tentar.onclick=()=>historico(p,grupo)
    estado.append(tentar)
  }).finally(()=>estado.classList.remove('consultando'))
}

function legivel(s){
  if(!s || s!==s.toLocaleUpperCase('pt-BR')) return s
  return s.split(' ').map((palavra,i)=>{
    if(i && /^(DE|DA|DO|DAS|DOS|E|EM|PARA|COM|NA|NO)$/.test(palavra)) return palavra.toLowerCase()
    if(palavra.length<=2) return palavra
    return palavra.slice(0,1)+palavra.slice(1).toLocaleLowerCase('pt-BR')
  }).join(' ')
}

function conteudoFicha(f){
  const bloco=(rotulo,conteudo)=>conteudo?`<div class="campo"><strong>${rotulo}</strong>${conteudo}</div>`:''
  const linha=(nome,valor)=>valor?bloco(nome,'<p>'+esc(valor)+'</p>'):''
  // Em audiências, deixe os representantes externos visíveis antes da lista da pasta.
  const pessoas=[...f.participantes].sort((a,b)=>Number(a.grupo==='Agente público')-Number(b.grupo==='Agente público'))
  const lista=pessoas.map(p=>`<div class="convidado"><b>${esc(legivel(p.nome))}</b>
    <p>${esc(p.grupo)}${p.cargo?' · '+esc(p.cargo):''}</p>
    ${p.representando?'<p>Representa '+esc(p.representando)+'</p>':''}</div>`)
  const demais=lista.length>3?`<details class="demais"><summary><span>Ver mais ${lista.length-3}</span><span>Mostrar menos</span></summary>${lista.slice(3).join('')}</details>`:''
  return linha(icon('map')+' Local',f.local)+linha('Pauta',f.pauta)+linha('Objetivos',f.objetivos.join(' · '))+
    (lista.length?bloco(icon('users-round')+' Participantes informados ('+lista.length+')',lista.slice(0,3).join('')+demais):'')+
    datasOficiais(f) ||
    '<p>Sem informações adicionais na ficha pública.</p>'
}

function datasOficiais(f){
  const datas=[f.publicado && 'Publicação na CGU em '+f.publicado,
    f.atualizado && f.atualizado!==f.publicado && 'Última atualização na CGU em '+f.atualizado].filter(Boolean)
  return datas.length?'<p class="carimbo">'+datas.map(esc).join('<br>')+'</p>':''
}

function datasHistorico(f){
  const datas=datasOficiais(f)
  if(!datas) return '<p>A ficha atual não informa datas válidas.</p>'
  return datas+(f.atualizado && f.atualizado!==f.publicado?
    '<p>A última atualização pode corresponder a outra mudança.</p>':'')
}

function ligarFicha(el,chave=el.dataset.ficha,renderizar=conteudoFicha){
  const alvo=el.querySelector('.conteudo-ficha')
  let carregando=false,validade=0
  async function carregar(){
    if(!el.open||carregando||Date.now()<validade) return
    carregando=true
    alvo.classList.add('consultando')
    alvo.textContent='Consultando o e-Agendas…'
    const altura=alvo.offsetHeight
    try{
      const r=await fetch('https://agenda-do-governo.thiagoguardado.workers.dev/api/compromissos/'+chave+'.json',{signal:AbortSignal.timeout(12000)})
      if(!r.ok) throw Error()
      alvo.innerHTML=renderizar(await r.json())
      validade=Date.now()+600000
    }catch{
      alvo.innerHTML='<p>Não foi possível carregar os detalhes. <button type="button">Tentar novamente</button></p>'
      alvo.querySelector('button').onclick=carregar
    }finally{
      carregando=false
      alvo.classList.remove('consultando')
      if(el.open && !reduzir.matches && alvo.animate){
        alvo.animate({height:[altura+'px',alvo.offsetHeight+'px'],opacity:[.35,1],overflow:['clip','clip']},
          {duration:210,easing:'ease-out'})
      }
    }
  }
  el.ontoggle=carregar
  el.atualizarFicha=carregar
}

function montarHistorico(lista,p,anterior){
  const chave=p.id+'-'+dia.value
  const grupo=anterior?.dataset.chave===chave?anterior:document.createElement('details')
  if(grupo!==anterior){
    grupo.className='historico'
    grupo.dataset.chave=chave
    const mesNome=new Date(dia.value+'T12:00:00Z').toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'})
    grupo.innerHTML=`<summary>Histórico de alterações <span>${mesNome}</span>${icon('chevron-right')}</summary>`
  }
  lista.append(grupo)
  const consultar=()=>{
    if(grupo.open && grupo.isConnected) historico(p,grupo)
  }
  grupo.ontoggle=consultar
  consultar()
}

function montarPerfil(lista,p,hoje){
  const anteriorHistorico=lista.querySelector('.historico')
  const anteriores=new Map([...lista.querySelectorAll('details[data-ficha]')].map(el=>[el.dataset.ficha,el]))
  const foco=lista.contains(document.activeElement)?document.activeElement:null
  lista.innerHTML=perfil(p,hoje)
  for(const el of lista.querySelectorAll('details[data-ficha]')){
    const anterior=anteriores.get(el.dataset.ficha)
    if(anterior){
      // Preserva a expansão e a consulta em andamento durante o refresh de minuto.
      anterior.querySelector('summary').innerHTML=el.querySelector('summary').innerHTML
      el.replaceWith(anterior)
      anterior.atualizarFicha()
    }else ligarFicha(el)
  }
  if(p) montarHistorico(lista,p,anteriorHistorico)
  if(foco?.isConnected) foco.focus({preventScroll:true})
}

function perfil(p,hoje) {
  if(!p) return '<article>Autoridade sem cobertura nesta data.</article>'
  const atual = ativo(p)
  const proximo = p.proximos[0]
  const timeline = p.eventos.map(e=>{
    const emCurso=atual&&p.atuais.includes(e)
    const id=/^compromisso-([1-9]\d{0,9})$/.exec(e.id)?.[1]
    const titulo=`<div>${tag(tipo(e),'publicada')}${emCurso?tag('Agendado agora','live'):''}<h3>${assunto(e)}</h3></div>`
    const cartao=id?`<details class="ficha" data-ficha="${p.id}/${id}">
        <summary class="evento">${titulo}<span class="abrir-ficha">${icon('chevron-right')}</span></summary>
        <div class="dados-ficha"><div class="conteudo-ficha" role="status"></div>
        <a href="https://eagendas.cgu.gov.br/agenda/${p.id}/compromisso/${id}" target="_blank" rel="noopener noreferrer">Ver ficha na CGU ${icon('arrow-up-right')}</a></div>
      </details>`:`<a href="${esc(e.url)}" class="evento">${titulo}${icon('arrow-up-right')}</a>`
    return `<li class="${emCurso?'curso':''}"><time>${hora(e)}</time>${cartao}</li>`
  }).join('')
  return `<article class="perfil"><div class="person">${selo(p)}<div><small>${esc(p.sigla)}</small><h2>${esc(p.orgao)}</h2></div></div>
    <a class="oficial" href="${fonte(p)}">Ver na CGU ${icon('arrow-up-right')}</a></article>
    <div class="detalhes"><aside><article><h3>${icon('activity')} Resumo do dia</h3>
    <p>Compromissos <b>${p.compromissos.length}</b></p><p>Horas agendadas <b>${tempo(p.minutos)}</b></p>
    ${hoje||p.erro?'<section>'+destaque(p,hoje)+(atual&&proximo?'<p>Próximo · '+hora(proximo)+'<br>'+assunto(proximo)+'</p>':'')+'</section>':''}
    ${!p.erro && p.coleta?'<button id="criarCartao" aria-haspopup="dialog">'+icon('calendar-range')+' Criar card para compartilhar</button>':''}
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

const dataBR=s=>s.split('-').reverse().join('/')
const periodoSemana=data=>dataBR(anterior(data,7))+' a '+dataBR(anterior(data,1))
function realcar(itens,periodo){
  const {grupo,empate,cobertas}=destaques(itens)
  const abas=document.querySelector('#painel .abas')
  if(!grupo.length||!abas)return
  const data=dia.value, rota=location.hash
  const nota=empate?'Mais '+empate+(empate===1?' agenda com ':' agendas com ')+tempo(grupo[2].minutos)+'. ':''
  const longo=rota==='#mensal'||rota==='#anual'
  const unidade=longo?['gestão ministerial','gestões ministeriais']:['agenda ministerial','agendas ministeriais']
  const base=cobertas+' '+unidade[Number(cobertas!==1)]+' com dados'
  const registros=grupo.map(p=>({...p,detalhe:quantidade(p.total)+(rota==='#estatisticas'?'':' · '+p.dias+(p.dias===1?' dia':' dias'))}))
  abas.insertAdjacentHTML('afterend',`<article class="destaques">
    <div class="bar"><div><small>${esc(periodo)}</small><h2>Mais horas agendadas</h2></div>
    <button id="cardDestaques" aria-haspopup="dialog">${icon('calendar-range')} Criar card</button></div>
    <div class="trio">${registros.map(p=>`<a href="?data=${p.perfil}#${p.id}" aria-label="${esc(p.nome+' · '+p.orgao+' · '+tempo(p.minutos)+' · '+p.detalhe)}">
      ${selo(p)}<div><b>${esc(p.nome)}</b><small>${esc(p.sigla)} · ${p.detalhe}</small>
      <div class="duracao"><strong>${tempo(p.minutos)}</strong><div class="track"><div style="width:${100*p.minutos/grupo[0].minutos}%"></div></div></div></div>
    </a>`).join('')}</div>
    <p>${nota}${base}. Horas em compromissos públicos não medem jornada de trabalho.</p>
  </article>`)
  const btn=$('cardDestaques')
  btn.onclick=async()=>{
    btn.disabled=true
    try{
      const {abrirDestaques}=await import('./cartoes.mjs')
      if(btn.isConnected)abrirDestaques({registros,periodo,nota,base,data,rota})
    }catch{btn.textContent='Tentar novamente'}
    finally{btn.disabled=false}
  }
}

async function painelSemana(){
  const data=dia.value, token=++pedido
  if(tela!==chaveTela())esperar('Reunindo sete dias de agendas…')
  const atual=()=>token===pedido&&location.hash==='#semanal'&&data===dia.value
  let resultado
  try{
    resultado=await compararSemana(data,consultarMes)
  }catch{
    if(atual()){
      $('painel').innerHTML=abas()+'<article>Não foi possível consultar a semana. <button id="repetirSemana">Tentar novamente</button></article>'
      $('repetirSemana').onclick=carregar
      $('lista').replaceChildren()
      concluir()
    }
    return
  }
  if(!atual())return
  if(!resultado?.itens.length){
    $('painel').innerHTML=abas()+'<article>Sem sete dias encerrados com cobertura completa. Escolha outra data.</article>'
    $('lista').replaceChildren()
    concluir()
    return
  }
  const {itens,excluidas}=resultado
  itens.sort((a,b)=>b.minutos-a.minutos||a.nome.localeCompare(b.nome,'pt-BR'))
  const maior=Math.max(1,itens[0].minutos)
  $('painel').innerHTML=metricas([[itens.length,'Autoridades','users-round'],[itens.reduce((n,p)=>n+p.total,0),'Compromissos','calendar-check-2'],
    [itens.filter(p=>p.total).length,'Com compromissos','calendar-range'],[tempo(soma(itens)),'Horas agendadas','clock-3']])+abas()+
    `<article class="explica">Sete dias encerrados antes de ${dataBR(data)}. Só entram titulares com coleta válida durante todo o período. ${excluidas?excluidas+' sem cobertura completa. ':''}Horários simultâneos contam uma vez. O Banco Central entra apenas na comparação geral.</article>`
  realcar(itens,periodoSemana(data))
  $('lista').innerHTML='<h2 class="mes-titulo">Todas as autoridades</h2>'+itens.map(p=>
    `<a class="row mensal" href="?data=${p.perfil}#${p.id}"><div class="person">${selo(p)}<div><b>${esc(p.nome)}</b><p>${esc(p.orgao)}</p></div></div>
    <div class="track"><div style="width:${p.minutos*100/maior}%"></div></div>
    <div class="num">${tempo(p.minutos)}<p>${quantidade(p.total)}</p></div>${icon('chevron-right')}</a>`).join('')
  concluir()
}

function comparativo(agora) {
  const pessoas=Object.values(dados).map(p=>mensal(p,mes,agora))
  const validas=pessoas.filter(p=>p.dias)
  const total=validas.reduce((n,p)=>n+p.total,0)
  const sem=validas.reduce((n,p)=>n+p.sem,0)
  $('painel').innerHTML=metricas([[validas.length,'Com dados','users-round'],[total,'Compromissos','calendar-check-2'],
    [sem,'Dias sem registros','calendar-x-2'],[tempo(soma(validas)),'Horas agendadas','clock-3']])+abas()+
    `<article class="explica">A cobertura histórica é parcial. Em meses de transição, cada titular aparece no seu período. Os totais incluem os dias encerrados antes da última coleta válida de cada autoridade. Para contar dias sem compromissos, consideramos segunda a sexta, inclusive feriados, e excluímos afastamentos de dia inteiro. Cada pessoa conta separadamente. ${regraDuracao} Dias sem registros não indicam ausência de trabalho.</article>`
  realcar(validas.map(p=>({...p,perfil:diaDoPerfil(p,dia.value)})), $('data').textContent)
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
  if(ano!==anoCarregado){
    if(tela!==chaveTela()) esperar('Carregando o ano…')
    try {
      const resposta=await fetch('https://agenda-do-governo.thiagoguardado.workers.dev/ano-'+ano+'.json',{cache:'no-cache',signal:AbortSignal.timeout(20000)})
      if(!resposta.ok) throw Error()
      const resumo=await resposta.json()
      if(token!==pedidoAno || location.hash!=='#anual') return
      anual=resumo
      anoCarregado=ano
    } catch {
      if(token===pedidoAno && location.hash==='#anual'){
        $('painel').innerHTML='<article>Ano indisponível. Consulte os meses no arquivo abaixo.</article>'+abas()
        $('lista').replaceChildren()
        concluir()
      }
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
    [total('sem'),'Dias sem registros','calendar-x-2'],[tempo(total('minutos')),'Horas agendadas','clock-3']])+abas()+
    `<article class="explica">Cobertura parcial de ${ano} · ${anual.meses} meses no arquivo. ${anual.falhas?anual.falhas+' consultas mensais com falha foram excluídas. ':''}Cada compromisso conta uma vez por titular, mesmo que atravesse dois meses. ${regraDuracao} A média diária divide as horas agendadas por todos os dias cobertos, inclusive fins de semana. Dias sem registros contam de segunda a sexta, exceto afastamentos integrais.</article>`
  if(!pasta)realcar(itens.map(p=>({...p,perfil:p.perfil||p.primeiro})),ano)
  const max=Math.max(1,...itens.map(p=>p.minutos/p.dias))
  $('lista').innerHTML=`<div class="bar filtros"><h2>Comparar gestões</h2><select id="pasta" aria-label="Filtrar por órgão"><option value="">Todos os órgãos</option>${opcoes}</select></div>`+
    (itens.map(p=>`<a class="row mensal" href="?data=${p.perfil||p.primeiro}#${p.id}">
      <div class="person">${selo(p)}<div><b>${esc(p.nome)}</b><p>${esc(p.orgao)}</p>
      <p>${dataCurta(p.primeiro)} a ${dataCurta(p.ultimo)} · ${p.dias} dias cobertos</p></div></div>
      <div><p>${tempo(Math.round(p.minutos/p.dias))} por dia</p><div class="track"><div style="width:${100*p.minutos/p.dias/max}%"></div></div>
      <p>${p.uteis?p.sem+' de '+p.uteis+' dias sem registros':'Sem dias elegíveis'}</p></div>
      <div class="num">${tempo(p.minutos)}<p>${quantidade(p.total)}</p></div>${icon('chevron-right')}</a>`).join('')||'<article>Sem dias encerrados com dados disponíveis.</article>')
  concluir()
  $('pasta').onchange=e=>{
    const url=new URL(location.href)
    if(e.target.value) url.searchParams.set('orgao',e.target.value)
    else url.searchParams.delete('orgao')
    history.replaceState(null,'',url)
    mostrar()
    $('pasta').focus()
  }
}

function abas(){
  return '<div class="abas">'+[['estatisticas','Dia'],['semanal','7 dias'],['mensal','Mês'],['anual','Ano']].map(([rota,nome])=>
    `<a href="#${rota}" ${location.hash==='#'+rota?'class="ativa" aria-current="page"':''}>${nome}</a>`).join('')+'</div>'
}

const reduzir=matchMedia('(prefers-reduced-motion: reduce)')
let tela='', expandindo=false
const chaveTela=()=>location.hash+'|'+dia.value
function revelar(el,delay=0){
  if(!reduzir.matches && el?.animate)
    el.animate([{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],
      {duration:210,delay,easing:'ease-out',fill:'backwards'})
}
function esperar(texto){
  tela=''
  $('lista').replaceChildren()
  $('lista').setAttribute('aria-busy','true')
  $('painel').replaceChildren()
  $('espera').hidden=false
  $('espera').querySelector('p').textContent=texto
}
function concluir(){
  $('espera').hidden=true
  $('lista').removeAttribute('aria-busy')
  if(tela===chaveTela()) return
  tela=chaveTela()
  if(reduzir.matches) return
  revelar($('painel').firstElementChild)
  const lista=$('lista')
  if(lista.querySelector('.perfil')){
    if(!expandindo) revelar(lista.firstElementChild)
    revelar(lista.querySelector('aside'))
    revelar(lista.querySelector('.detalhes>div'),35)
    return
  }
  if(!lista.firstElementChild?.matches('.row')){
    revelar(lista.firstElementChild)
    return
  }
  for(let i=0;i<5;i++){
    const el=lista.children[i]
    if(!el || el.getBoundingClientRect().top>innerHeight) break
    revelar(el,i*28)
  }
}
function mostrar(carregando=false){
  desenhar(carregando)
  if(!carregando && !['#anual','#semanal'].includes(location.hash)) concluir()
}
function desenhar(carregando){
  const rota=location.hash.slice(1)||'inicio', porMes=rota==='mensal', porAno=rota==='anual', porSemana=rota==='semanal', stats=porSemana||porAno||porMes||rota==='estatisticas', sobre=rota==='sobre'
  const individual=/^\d+$/.test(rota), agora=brasilia(), hoje=dia.value===agora.slice(0,10)
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.hash==='#'+(individual?'inicio':stats?'estatisticas':rota)))
  document.querySelector('#relogio span').textContent=agora.slice(11,16)+' · Brasília'
  document.querySelector('.datas').hidden=sobre
  $('contexto').innerHTML=individual?`<a href="#inicio">${icon('arrow-left')} Todas as agendas</a>`:'Projeto independente'
  $('slogan').hidden=individual||stats||sobre
  $('titulo').textContent=sobre?'Sobre o projeto':porSemana?'Estatísticas da semana':porAno?'Estatísticas do ano':porMes?'Estatísticas do mês':stats?'Estatísticas do dia':individual?'Agenda individual':hoje?'Agendas de hoje':'Agendas públicas'
  $('data').textContent=new Date(dia.value+'T12:00:00Z').toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
  dia.setAttribute('aria-label',porSemana?'Dia após o fim da semana':'Data da agenda')
  if(porSemana) $('data').textContent=periodoSemana(dia.value)
  if(porMes) $('data').textContent=new Date(dia.value+'T12:00:00Z').toLocaleDateString('pt-BR',{month:'long',year:'numeric'})
  if(porAno) $('data').textContent=dia.value.slice(0,4)
  const nome=individual && mes===dia.value.slice(0,7) && dados?.[rota]?.nome
  document.title=(nome||$('titulo').textContent)+(sobre?'':' · '+$('data').textContent)+' | Agenda do Governo'
  $('antes').setAttribute('aria-label',porSemana?'Semana anterior':porAno?'Ano anterior':porMes?'Mês anterior':'Dia anterior')
  $('depois').setAttribute('aria-label',porSemana?'Semana seguinte':porAno?'Ano seguinte':porMes?'Mês seguinte':'Dia seguinte')
  if(!porAno&&!porSemana) $('painel').innerHTML=''
  $('arquivo').hidden=sobre
  $('meses').value=dia.value.slice(0,7)
  if($('meses').selectedIndex<0) $('meses').selectedIndex=0
  const lista=$('lista')
  document.querySelector('.filtros').hidden=true
  if(porAno) return compararAno(dia.value.slice(0,4))
  pedidoAno++
  if(porSemana)return painelSemana()
  if(carregando) return esperar(individual?'Carregando agenda…':'Consultando calendários…')
  if(sobre){
    if(!lista.querySelector('.sobre')) lista.replaceChildren($('projeto').content.cloneNode(true))
    return
  }
  if(!dados || mes!==dia.value.slice(0,7)){
    lista.innerHTML='<article>Mês indisponível nesta coleta. <a href="#inicio" id="voltar">Voltar a hoje</a></article>'+(stats?abas():'')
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
    montarPerfil(lista,p,hoje)
    const criar=$('criarCartao')
    if(criar){
      const data=dia.value, fonte=dados
      criar.onclick=async()=>{
        const rotulo=criar.innerHTML
        criar.disabled=true
        criar.textContent='Preparando card…'
        try{
          const {abrir}=await import('./cartoes.mjs')
          if(criar.isConnected) abrir(p,data,async alvo=>alvo===data.slice(0,7)?fonte:consultarMes(alvo),hora,semanaInicial)
          semanaInicial=false
        }catch{
          criar.textContent='Tentar criar card novamente'
          return
        }finally{criar.disabled=false}
        criar.innerHTML=rotulo
      }
      if(semanaInicial) criar.click()
    }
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
    (vazio?`<article class="aviso">${icon('calendar-x-2')} Sem compromissos publicados para este dia. ${recente?`<a href="?data=${recente}#${rota}">Ver ${recente.slice(8)}/${recente.slice(5,7)} ${icon('arrow-right')}</a>`:''}</article>`:'')+(stats?abas()+graficos(eventos):'')
  if(stats)realcar(validos.map(p=>({...p,dias:1,total:p.compromissos.length,perfil:dia.value})),dataBR(dia.value))
  if(!stats && dia.value>='2023-01-01'){
    const planalto='https://www.gov.br/planalto/pt-br/acompanhe-o-planalto/agenda-do-presidente-da-republica-lula/agenda-do-presidente-da-republica'
    $('painel').insertAdjacentHTML('beforeend',`<a class="presidencia" href="${planalto}" target="_blank" rel="noopener noreferrer">
      ${icon('landmark')}<span>Agenda do presidente da República<small>Escolha a data no Planalto · Fora dos totais</small></span>${icon('arrow-up-right')}</a>`)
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
  lista.innerHTML=resultados.map(p=>`<a class="row" href="#${p.id}">
    <div class="person">${selo(p)}<div><b>${esc(p.nome)}</b><p>${esc(p.orgao)}</p></div></div>
    <div>${stats&&!p.erro?`<div class="track"><div style="width:${100*p.minutos/max}%"></div></div>`:destaque(p,hoje)}</div>
    <div class="num">${p.erro?'—':tempo(p.minutos)+'<p>'+quantidade(p.compromissos.length)+'</p>'}</div>${icon('chevron-right')}</a>`).join('')||'<article>Nenhum resultado para esta seleção.</article>'
}
async function consultarMes(alvo){
  const res=await fetch('https://agenda-do-governo.thiagoguardado.workers.dev/api/'+alvo+'.json',{cache:'no-store',signal:AbortSignal.timeout(20000)})
  if(!res.ok) throw Error()
  return res.json()
}
async function carregar(){
  const token=++pedido, alvo=dia.value.slice(0,7)
  if(location.hash==='#semanal'||location.hash==='#anual'||location.hash==='#sobre') return mostrar()
  if(mes!==alvo) mostrar(true)
  try{
    const json=await consultarMes(alvo)
    if(token!==pedido)return
    dados=json;mes=alvo
  }catch{
    if(token!==pedido)return
    if(mes===alvo&&dados) Object.values(dados).forEach(p=>p.erro=true)
  }
  mostrar()
}
function mudar(valor,auto=false){
  semanaInicial=false
  automatico=auto
  dia.value=valor
  const url=new URL(location.href)
  url.searchParams.delete('semana')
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
  else data.setUTCDate(data.getUTCDate()+n*(location.hash==='#semanal'?7:1))
  mudar(data.toISOString().slice(0,10))
}
busca.oninput=filtro.onchange=()=>mostrar()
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
window.onhashchange=()=>{
  semanaInicial=false
  document.querySelector('dialog.cartoes')?.close()
  const alvo=location.hash
  const origem=/^#\d+$/.test(alvo) && $('lista').querySelector('.row[href="'+alvo+'"]')
  function navegar(){
    if(location.hash!==alvo) return
    window.scrollTo(0,0)
    if(mes!==dia.value.slice(0,7)) carregar()
    else {pedido++;mostrar()}
  }
  if(!origem || reduzir.matches || !document.startViewTransition) return navegar()
  origem.style.viewTransitionName='autoridade'
  const transicao=document.startViewTransition(()=>{
    origem.style.viewTransitionName=''
    expandindo=true
    try{navegar()}finally{expandindo=false}
    const perfil=document.querySelector('.perfil')
    if(perfil){
      perfil.style.viewTransitionName='autoridade'
      transicao.finished.then(()=>{perfil.style.viewTransitionName=''})
    }
  })
}
setInterval(()=>{if(automatico)dia.value=brasilia().slice(0,10);carregar()},60000)
carregar()
