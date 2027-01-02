import {esc,normal,hora,tipos,conteudoFicha,datasOficiais} from './ficha.mjs?v=seo1'
import {temArquivo,rotaAtual,rotaDoCaminho,enderecoRota,historicoPublico,intervalo as intervaloConsulta,atualizarFaixa,economia,conferirLimite,caminho,consultarFicha,criarConsultaMensal,lerFavoritos,salvarFavoritos} from './portal.mjs?v=seo1'
import {avatar} from './retratos.mjs'
import {simbolo} from './orgaos.mjs'
import {simultaneasPorHora,somarSeries,rotaPerfil,rotaOrgao,semanaPerfil,situacaoVinculo,outrasPastas,intervalosSemCadastro,porOrgao,diaSemana,escala,tracos,numero,tempo,estadoSemHoras,csvMudancas,brasilia,resumo,duracaoExtensa,anterior,compararSemana,destaques,mensal,emExercicio,diaDoPerfil} from './agenda.mjs?v=seo1'
const $ = id => document.getElementById(id)
const dia = $('dia'), busca = $('busca'), filtro = $('filtro')
function horasVisuais(minutos){
  const valor=tempo(minutos)
  if(minutos<6000)return valor
  const [horas,resto]=valor.split(' h ')
  return `<span class="horas-longas">${horas}<span> h</span> <span>${resto}</span></span>`
}
const regraDuracao = 'Compromissos com duração de 24h ou mais contam só na data inicial e ficam fora da soma de horas.'
const soma = lista => lista.reduce((n,p)=>n+p.minutos,0)
const fonte = p => 'https://eagendas.cgu.gov.br/agenda/'+p.id+'/calendario'
const atrasado = p => p.erro || !p.coleta || Date.now()-Date.parse(p.coleta)>1800000
const ativo = p => !atrasado(p) && p.atuais.length>0
let dados, mes, pedido=0, automatico=true
$('dia').addEventListener('click',()=>{
  try { dia.showPicker?.() } catch { /* O navegador pode delegar ao seletor nativo. */ }
})
let semanaInicial=new URLSearchParams(location.search).get('semana')==='1' && /^#\d+$/.test(rotaAtual())
const tituloOriginal=document.title, caminhoOriginal=location.pathname
const paginaOriginal=()=>location.pathname===caminhoOriginal&&!location.hash
const fimPerfil=document.documentElement.dataset.fim
const dataInicial = new URLSearchParams(location.search).get('data')||
  (fimPerfil&&fimPerfil<brasilia().slice(0,10)?fimPerfil:null)
const urlRota=(chave,data=automatico?'':dia.value)=>enderecoRota(String(chave),data)
if(dataInicial) dia.value=dataInicial
automatico=!dia.value
if(automatico) dia.value=brasilia().slice(0,10)

const icon = id => `<svg class="icon" aria-hidden="true"><use href="icons.svg#${id}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))
const imagem='<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m4 18 5-5 3 3 4-5 5 6"/></svg>'
const selo=p=>`<span class="avatar">${avatar(p.id,p.sigla)}</span>`
const tag = (s,c='') => `<span class="tag ${c}">${s}</span>`
const tipo = e => tipos[e.tipo]||'Outro'
const quantidade = n => numero(n)+' '+(n===1?'compromisso':'compromissos')
const assunto = e => esc(e.titulo.replace(/^(Reunião|Evento|Audiência)\s+-\s+/i,'') || tipo(e))
const metricas = itens => '<div class="metricas">'+itens.map(([v,k,i],n)=>
  `<div class="metric"><span class="selo c${n}">${icon(i)}</span><div><strong>${typeof v==='number'?numero(v):v}</strong>${k}</div></div>`).join('')+'</div>'

function mini(p,maximo){
  const formas=tracos(p,maximo)
  if(!formas.length)return ''
  return `<svg class="mini" viewBox="0 0 240 24" preserveAspectRatio="none" aria-hidden="true">${formas.map(
    ([x,y,w,h,cor])=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${cor}"/>`
  ).join('')}</svg>`
}

function identidadeLinha(p,href){
  const pasta=rotaPerfil(rotaAtual())?.orgao
    ? rotuloVinculo(p)
    : `<a class="nome-pasta" href="${urlRota(rotaOrgao(p.sigla))}">${esc(p.orgao)} ${icon('chevron-right')}</a>`
  return `<div class="person">${selo(p)}<div>
    <a class="abrir-agenda" href="${href}"><b>${esc(p.nome)}</b></a>
    <p>${pasta}</p>
    </div></div>`
}

function linhaHoras(p,maximo,extra='',aviso=''){
  const total=p.total??p.compromissos?.length
  const coberto=p.dias!==0&&!p.erro
  const grafico=aviso||(!coberto?tag(p.erro?'Falha na coleta':'Sem dias cobertos'):
    p.minutos?mini(p,maximo):`<span class="sem-horas">${estadoSemHoras(total,p.eventos)}</span>`)
  return `<div class="row estat vinculo">
    ${identidadeLinha(p,linkEstatistica(p.id))}
    <div class="num">${coberto?horasVisuais(p.minutos):'—'}</div>
    <div class="serie">${grafico}</div>${icon('chevron-right')}
    ${coberto&&(total||extra||aviso)?`<p class="resumo-horas">${quantidade(total)}${extra}</p>`:''}</div>`
}

function metodo(resumo,detalhes){
  return `<details class="explica"><summary>${resumo}</summary><p>${detalhes}</p></details>`
}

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
  if(painelHistorico?.chave===chave && (economia()>=90||Date.now()-painelHistorico.criado<intervaloConsulta(economia(),false)) &&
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
  historicoPublico(periodo,p.id,async()=>{
    const r=await fetch('https://horapublica.thiagoguardado.workers.dev/api/mudancas/'+periodo+'/'+p.id+'.json',{signal:AbortSignal.timeout(15000)})
    if(!conferirLimite(r).ok)throw Error()
    return r.json()
  }).then(h=>{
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

function datasHistorico(f){
  const datas=datasOficiais(f)
  if(!datas) return '<p>A ficha atual não informa datas válidas.</p>'
  return datas+(f.atualizado && f.atualizado!==f.publicado?
    '<p>A última atualização pode corresponder a outra mudança.</p>':'')
}

function ligarFicha(el,chave=el.dataset.ficha,renderizar=f=>conteudoFicha(f,icon)){
  const alvo=el.querySelector('.conteudo-ficha')
  let carregando=false,validade=0
  async function carregar(){
    if(!el.open||carregando||Date.now()<validade) return
    carregando=true
    alvo.classList.add('consultando')
    alvo.textContent='Consultando o e-Agendas…'
    const altura=alvo.offsetHeight
    try{
      const {dados,expira}=await consultarFicha(chave)
      alvo.innerHTML=renderizar(dados)
      validade=expira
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
  if(!p) return `<article>Autoridade sem cobertura nesta data. <a href="arquivo/">Consultar histórico por ano ou órgão</a></article>`
  const atual = ativo(p)
  const proximo = p.proximos[0]
  const timeline = p.eventos.map(e=>{
    const emCurso=atual&&p.atuais.includes(e)
    const id=/^compromisso-([1-9]\d{0,9})$/.exec(e.id)?.[1]
    const titulo=`<div>${tag(tipo(e),'publicada')}${emCurso?tag('Agendado agora','live'):''}<h3>${assunto(e)}</h3></div>`
    const cartao=id?`<details class="ficha" data-ficha="${p.id}/${id}">
        <summary class="evento">${titulo}<span class="abrir-ficha">${icon('chevron-right')}</span></summary>
        <div class="dados-ficha"><div class="conteudo-ficha" role="status"></div>
        <a class="ver-evento" href="${caminho(p.id,id)}">Ver e compartilhar compromisso →</a>
        <a href="https://eagendas.cgu.gov.br/agenda/${p.id}/compromisso/${id}" target="_blank" rel="noopener noreferrer">Ver ficha na CGU ${icon('arrow-up-right')}</a></div>
      </details>`:`<a href="${esc(e.url)}" class="evento">${titulo}${icon('arrow-up-right')}</a>`
    return `<li class="${emCurso?'curso':''}"><time>${hora(e)}</time>${cartao}</li>`
  }).join('')
  return `<div class="detalhes"><aside><article><h3>${icon('activity')} Resumo do dia</h3>
    ${p.erro?'':`<div class="totais-dia">
      <div><b>${numero(p.compromissos.length)}</b>Compromissos</div>
      <div><b>${horasVisuais(p.minutos)}</b>Horas agendadas</div>
    </div>${mini(p,1)}`}
    ${hoje||p.erro?'<section>'+destaque(p,hoje)+(atual&&proximo?'<p>Próximo · '+hora(proximo)+'<br>'+assunto(proximo)+'</p>':'')+'</section>':''}
    ${!p.erro && p.coleta?'<button id="criarCartao" aria-haspopup="dialog">'+imagem+' Compartilhar imagem</button>':''}
    <div class="nota">Última coleta · ${p.coleta?new Date(p.coleta).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'Indisponível'}
      <a href="${esc(fonte(p))}" target="_blank" rel="noopener noreferrer">Ver na CGU ${icon('arrow-up-right')}</a>
    </div>
    </article></aside><div><h2>Linha do tempo</h2><ol>${timeline||'<li class="vazio">'+(p.erro?'Agenda indisponível':'Nenhum compromisso publicado para este dia.')+'</li>'}</ol></div></div>`
}

function horariosPerfil(p){
  const marcas=[0,3,6,9,12,15,18,21,24].map(h=>`<span style="left:${100*h/24}%">${h}h</span>`).join('')
  const relogio=m=>tempo(Math.floor(m)).replace('h',':')
  const intervalos=p.faixas.map(([a,b])=>`<span>${relogio(a)}–${relogio(b)}</span>`).join('')
  return `<article><h3>Horários agendados</h3>${intervalos?
    `<div class="horarios-perfil">${mini(p,1)}${marcas}</div><div class="intervalos-perfil">${intervalos}</div>`:
    '<p>Sem horários definidos.</p>'}</article>`
}

function graficos(itens,perfil=false){
  const tiposDoDia={}
  for(const p of itens)for(const e of p.compromissos){
    const nome=tipo(e)
    tiposDoDia[nome]=(tiposDoDia[nome]||0)+1
  }
  const grafico=perfil?horariosPerfil(itens[0]):
    barrasEstatisticas('Autoridades com compromissos',simultaneasPorHora(itens),h=>h+'h',3,true)
  return desenharGraficos(grafico,tiposDoDia)
}

function graficosPeriodo(itens,periodo){
  if(!itens.length||itens.some(p=>!p.serie||!p.tipos))return ''
  const valores=somarSeries(itens), contagem={}
  for(const p of itens){
    for(const [chave,n] of Object.entries(p.tipos)){
      const nome=Object.hasOwn(tipos,chave)?tipos[chave]:'Outro'
      contagem[nome]=(contagem[nome]||0)+n
    }
  }
  const meses='jan fev mar abr mai jun jul ago set out nov dez'.split(' ')
  const rotulo=i=>periodo==='ano'?meses[i]:periodo==='semana'?dataBR(anterior(dia.value,7-i)).slice(0,5):String(i+1)
  return desenharGraficos(barrasEstatisticas(periodo==='ano'?'Horas por mês':'Horas por dia',valores,rotulo,
    periodo==='ano'?2:periodo==='semana'?1:5),contagem)
}

function passoHoras(minimo){
  const unidade=10**Math.floor(Math.log10(minimo))
  return [1,1.5,2,2.5,3,4,5,6,8,10].map(n=>Math.ceil(n*unidade)).find(n=>n>=minimo)
}

function barrasEstatisticas(titulo,valores,rotulo,passo,autoridades=false){
  const pico=Math.max(0,...valores)
  const intervalo=autoridades?Math.max(1,Math.ceil(pico/4)):[1,2,5,10,15,30,60].find(n=>4*n>=pico)??passoHoras(pico/240)*60
  const max=4*intervalo
  const eixo=[4,3,2,1,0].map(i=>{
    const n=i*intervalo
    return `<span>${autoridades?n:n%60?tempo(n):numero(n/60)+'h'}</span>`
  }).join('')
  const barras=valores.map((n,i)=>{
    const nome=rotulo(i), descricao=n==null?'Sem dados':autoridades?n+(n===1?' autoridade':' autoridades'):tempo(n)
    const semana=valores.length===7?diaSemana(anterior(dia.value,7-i)):''
    const legendaDia=semana?`<span>${semana.slice(0,3)}</span>`:''
    return `<div tabindex="0" class="${n==null?'lacuna':''}" aria-label="${semana?semana+', ':''}${nome}, ${descricao}" data-tip="${nome} · ${descricao}">
      <i style="height:${100*n/max}%" class="${n&&n===pico?'pico':''}"></i><small>${i%passo||passo===5&&i>valores.length-3?'':nome}${legendaDia}</small></div>`
  }).join('')
  return `<article><h3>${titulo}</h3>${autoridades?'<p class="sub-grafico">Pico simultâneo em cada hora</p>':''}<div class="escala-horas"><div class="eixo-horas" aria-hidden="true">${eixo}</div><div class="bars${valores.length===7?' sete':''}">${barras}</div></div></article>`
}

function desenharGraficos(grafico,contagem){
  const quantidadeTotal=Object.values(contagem).reduce((a,b)=>a+b,0)
  if(!quantidadeTotal)return ''
  const cores=['#109981','#25556a','#f7bd4d','#7799cc','#bd7eac']
  let total=0
  const gradiente=[], legenda=[]
  Object.entries(contagem).sort((a,b)=>b[1]-a[1]).forEach(([t,n],i)=>{
    const inicio=total, cor=cores[i%cores.length]
    total+=100*n/quantidadeTotal
    gradiente.push(cor+' '+inicio+'% '+total+'%')
    legenda.push(`<p><i style="background:${cor}"></i>${t}<b>${numero(n)}</b></p>`)
  })
  return `<div class="charts">${grafico}
    <article><h3>Tipos de compromisso</h3><div class="mix"><div class="donut${quantidadeTotal>=1000?' muitos':''}" style="background:conic-gradient(${gradiente})"><strong>${numero(quantidadeTotal)}</strong></div><div>${legenda.join('')}</div></div></article></div>`
}

const dataBR=s=>s.split('-').reverse().join('/')
const periodoSemana=data=>dataBR(anterior(data,7))+' a '+dataBR(anterior(data,1))
function realcar(itens,periodo){
  const {grupo}=destaques(itens)
  const maximo=escala(itens)
  const abas=document.querySelector('#painel .escolha-ano')||document.querySelector('#painel .abas')
  if(!grupo.length||!abas)return
  const data=dia.value, rota=rotaAtual()
  const registros=grupo.map(p=>({...p,maximo,detalhe:quantidade(p.total)+(rota==='#estatisticas'?'':' · '+p.dias+(p.dias===1?' dia':' dias'))}))
  abas.insertAdjacentHTML('afterend',`<article class="destaques">
    <div class="bar"><div><small>${esc(periodo)}</small><h2>Mais horas agendadas</h2></div>
    <button id="cardDestaques" aria-haspopup="dialog" aria-label="Compartilhar imagem dos destaques">${imagem} Imagem</button></div>
    <div class="trio${grupo.some(p=>p.minutos>=6000)?' totais-longos':''}">${registros.map(p=>`<a href="${linkEstatistica(p.id)}" aria-label="${esc(p.nome+' · '+p.orgao+' · '+tempo(p.minutos)+' · '+p.detalhe)}">
      ${selo(p)}<div><b>${esc(p.nome)}</b><small>${esc(p.sigla)} · ${p.detalhe}</small>
      <div class="duracao"><strong>${horasVisuais(p.minutos)}</strong>${mini(p,maximo)}</div></div>
    </a>`).join('')}</div>
    <p>Horas agendadas não medem a jornada de trabalho.</p>
  </article>`)
  const btn=$('cardDestaques')
  btn.onclick=async()=>{
    btn.disabled=true
    try{
      const {abrirDestaques}=await import('./cartoes.mjs?v=seo1')
      if(btn.isConnected)abrirDestaques({registros,periodo,data,rota})
    }catch{btn.textContent='Tentar novamente'}
    finally{btn.disabled=false}
  }
}

async function painelSemana(){
  const data=dia.value, token=++pedido
  if(tela!==chaveTela())esperar('Reunindo sete dias de agendas…')
  const atual=()=>token===pedido&&rotaAtual()==='#semanal'&&data===dia.value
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
  const maior=escala(itens)
  $('painel').innerHTML=metricas([[itens.length,'Autoridades','users-round'],[itens.reduce((n,p)=>n+p.total,0),'Compromissos','calendar-check-2'],
    [itens.filter(p=>p.total).length,'Com compromissos','calendar-range'],[horasVisuais(soma(itens)),'Horas agendadas','clock-3']])+abas()+graficosPeriodo(itens,'semana')+
    metodo(`7 dias completos · ${excluidas?excluidas+' agendas excluídas':'Como calculamos'}`,
      'Só entram titulares com dados nos sete dias anteriores à data escolhida. Horários simultâneos contam uma vez. O Banco Central participa apenas da lista geral.')
  realcar(itens,periodoSemana(data))
  $('lista').innerHTML='<h2 class="mes-titulo">Horas agendadas</h2>'+itens.map(p=>linhaHoras(p,maior)).join('')
  concluir()
}

function comparativo(agora) {
  const pessoas=Object.values(dados).map(p=>mensal(p,mes,agora))
  const validas=pessoas.filter(p=>p.dias)
  const total=validas.reduce((n,p)=>n+p.total,0)
  const sem=validas.reduce((n,p)=>n+p.sem,0)
  $('painel').innerHTML=metricas([[validas.length,'Com dados','users-round'],[total,'Compromissos','calendar-check-2'],
    [sem,'Dias sem registros','calendar-x-2'],[horasVisuais(soma(validas)),'Horas agendadas','clock-3']])+abas()+graficosPeriodo(validas,'mes')+
    metodo('Cobertura parcial · Como contamos os dias',
      `Cada titular entra nos dias encerrados antes da última coleta válida. Dias sem registros incluem feriados de segunda a sexta e excluem afastamentos integrais. ${regraDuracao}`)
  realcar(validas.map(p=>({...p,perfil:diaDoPerfil(p,dia.value)})), $('data').textContent)
  const maior=escala(validas)
  $('lista').innerHTML='<h2 class="mes-titulo">Horas agendadas</h2>'+pessoas.sort((a,b)=>b.minutos-a.minutos||b.dias-a.dias||a.nome.localeCompare(b.nome))
    .map(p=>linhaHoras(p,maior,' · '+diasSem(p))).join('')
}

function diasSem(p,curto=false){
  return p.uteis?p.sem+' de '+p.uteis+(curto?' sem registros':' dias sem registros'):'Sem dias elegíveis'
}

let consultaCadastro
function lerCadastro(){
  consultaCadastro??=fetch('indice/catalogo.json',{signal:AbortSignal.timeout(8000)})
    .then(r=>r.ok?r.json():Promise.reject()).then(r=>r.pessoas)
    .catch(()=>{consultaCadastro=null;return {}})
  return consultaCadastro
}
const linkOrgao=(sigla,data)=>urlRota(rotaOrgao(sigla),data)
function rotuloVinculo(p){
  const situacao=situacaoVinculo(p,brasilia().slice(0,10))
  return tag(situacao,situacao==='Titular atual'?'publicada':'')
}
function trajetoria(p,cadastro){
  if(!p)return ''
  return outrasPastas(p,cadastro).map(q=>{
    const quando=q.inicio>p.inicio?'Depois':'Antes'
    return `<a class="outra" href="${linkOrgao(q.sigla,q.inicio)}">${quando} · ${esc(q.sigla)} ${icon('chevron-right')}</a>`
  }).join('')
}
function periodoTitular(p){
  const status=situacaoVinculo(p,brasilia().slice(0,10))
  if(!p.inicio)return status
  if(status==='Ex-titular')return `Ex-titular · ${dataBR(p.inicio)} a ${dataBR(p.fim)}`
  if(status==='Início previsto')return 'Início previsto em '+dataBR(p.inicio)
  return 'Titular desde '+dataBR(p.inicio)
}

function perfilOrgao(pessoa){
  $('orgaoPerfil').innerHTML=`<a href="${linkOrgao(pessoa.sigla)}">${esc(pessoa.orgao)} ${icon('chevron-right')}</a>
    <span>${periodoTitular(pessoa)}</span>`
}

function trajetoriaPerfil(pessoa,cadastro){
  const outras=outrasPastas(pessoa,cadastro)
  if(!outras.length)return ''
  const passagens=[pessoa,...outras].sort((a,b)=>b.inicio.localeCompare(a.inicio))
  return `<details class="historico-orgao trajetoria"><summary>Trajetória profissional</summary>
    ${passagens.map(p=>`<a href="${linkOrgao(p.sigla,p.inicio)}">${esc(p.orgao)} ${icon('chevron-right')}
      <small>${periodoTitular(p)}</small></a>`).join('')}
    </details>`
}

function historicoPasta(lista,cadastro,ano){
  if(!lista.length)return '<article>Histórico de titulares indisponível.</article>'
  const hoje=brasilia().slice(0,10)
  const ficha=p=>{
    const data=p.fim&&p.fim<hoje?p.fim:hoje
    return `<div class="passagem">${selo(p)}<div>
      <a href="${urlRota(p.id,data)}">${esc(p.nome)}</a>
      <p>${p.fim?dataBR(p.inicio)+' a '+dataBR(p.fim):'Desde '+dataBR(p.inicio)}</p>
      ${trajetoria(p,cadastro)}</div></div>`
  }
  const atual=lista.find(p=>emExercicio(p,hoje))
  const anteriores=lista.filter(p=>p.fim&&p.fim<hoje).sort((a,b)=>b.inicio.localeCompare(a.inicio))
  const lacunas=intervalosSemCadastro(lista).filter(l=>l.de.slice(0,4)<=ano&&l.ate.slice(0,4)>=ano)
  return `<article class="pasta-hist"><h2>${esc((atual||lista[0]).orgao)}</h2>
    <h3>Titular atual</h3>${atual?ficha(atual):'<p>Sem confirmação no cadastro.</p>'}
    ${anteriores.length?`<details><summary>Titulares anteriores (${anteriores.length})</summary>${anteriores.map(ficha).join('')}</details>`:''}
    ${lacunas.map(l=>`<p class="lacuna-pasta">Sem titular identificado no cadastro de ${dataBR(l.de)} a ${dataBR(l.ate)}.</p>`).join('')}
  </article>`
}

function linhaAnual(p,max,cadastro,grupo,ano,dadosAno){
  const vinculo=cadastro[p.id]
  const url=linkOrgao(p.sigla)
  const perfil=grupo?url:linkEstatistica(p.id)
  const detalhe=grupo?`<a class="nome-pasta" href="${urlRota(rotaOrgao(p.sigla)+'/anual')}">Estatísticas de ${ano} ${icon('chevron-right')}</a>`:
    `<a class="nome-pasta" href="${url}">${esc(p.orgao)} ${icon('chevron-right')}</a>`
  const periodo=grupo?'':dataCurta(p.primeiro)+' a '+dataCurta(p.ultimo)+' · '
  const falhas=dadosAno.falhasPorId?.[p.id]||[]
  const mesAtual=brasilia().slice(0,7)
  const meses='jan fev mar abr mai jun jul ago set out nov dez'.split(' ')
  const faltas=grupo?[]:p.serie.flatMap((v,i)=>{
    const mes=ano+'-'+String(i+1).padStart(2,'0')
    if(v!=null||falhas.includes(mes)||mes<'2022-10'||mes>=mesAtual)return []
    if(!vinculo||mes<vinculo.inicio.slice(0,7)||vinculo.fim&&mes>vinculo.fim.slice(0,7))return []
    return [meses[i]]
  })
  return `<div class="row estat vinculo">
    <div class="person">${grupo?emblema(p):selo(p)}<div>
      <a class="abrir-agenda" href="${perfil}"><b>${esc(grupo?p.orgao:p.nome)}</b></a>
      <p>${detalhe}</p>${grupo?'':rotuloVinculo(vinculo)+trajetoria(vinculo,cadastro)}</div></div>
    <div class="num">${horasVisuais(p.minutos)}</div><div class="serie">${mini(p,max)}</div>${icon('chevron-right')}
    <p class="resumo-horas">${quantidade(p.total)} · ${tempo(Math.round(p.minutos/p.dias))} por dia<br>
    ${periodo}${p.dias} dias cobertos${grupo?'':' · '+diasSem(p,true)}
    ${falhas.length?`<br><strong>Falha na coleta em ${falhas.map(m=>meses[Number(m.slice(5))-1]).join(', ')}</strong>`:''}
    ${faltas.length?`<br><strong>Sem dados em ${faltas.join(', ')}</strong>`:''}</p></div>`
}

let anoCarregado, anual, pedidoAno=0
const dataCurta = valor => valor.slice(8,10)+'/'+valor.slice(5,7)
async function obterAno(ano){
  if(ano===anoCarregado)return anual
  const resposta=await fetch('https://horapublica.thiagoguardado.workers.dev/ano-'+ano+'.json',{cache:'no-cache',signal:AbortSignal.timeout(20000)})
  if(!resposta.ok) throw Error()
  const resumo=await resposta.json()
  anual=resumo
  anoCarregado=ano
  return resumo
}
async function compararAno(ano){
  const token=++pedidoAno, catalogo=lerCadastro()
  let dadosAno=anual
  if(ano!==anoCarregado){
    if(tela!==chaveTela()) esperar('Carregando o ano…')
    try {
      dadosAno=await obterAno(ano)
      if(token!==pedidoAno || rotaAtual()!=='#anual') return
    } catch {
      if(token===pedidoAno && rotaAtual()==='#anual'){
        $('painel').innerHTML='<article>Ano indisponível. Consulte os meses no arquivo abaixo.</article>'+abas()
        $('lista').replaceChildren()
        concluir()
      }
      return
    }
  }
  const cadastro=await catalogo
  if(token!==pedidoAno||rotaAtual()!=='#anual')return
  const lista=Object.values(cadastro)
  const orgaos=new Map([...dadosAno.pessoas,...lista].map(p=>[p.sigla,p.orgao]))
  const parametros=new URL(location.href).searchParams
  const filtroOrgao=parametros.get('orgao')
  const pasta=orgaos.has(filtroOrgao)?filtroOrgao:''
  const grupo=!pasta&&parametros.get('visao')==='orgaos'
  const idOrgao=lista.find(p=>p.sigla===pasta)?.orgao_id
  const pertence=p=>idOrgao!=null&&cadastro[p.id]?cadastro[p.id].orgao_id===idOrgao:p.sigla===pasta
  if(pasta)document.title=orgaos.get(pasta)+' · '+document.title
  const itens=dadosAno.pessoas.filter(p=>!pasta||pertence(p))
  itens.sort((a,b)=>pasta?b.primeiro.localeCompare(a.primeiro):b.minutos-a.minutos)
  const historico=lista.filter(pertence)
  const hoje=brasilia().slice(0,10)
  const semDados=(pasta?historico:grupo?[]:lista).filter(p=>
    p.inicio<hoje&&ano+'-01-01'<hoje&&p.inicio.slice(0,4)<=ano&&
    (!p.fim||p.fim.slice(0,4)>=ano)&&!itens.some(q=>q.id===p.id))
  const total=k=>itens.reduce((n,p)=>n+p[k],0)
  const opcoes=[...orgaos].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR')).map(([s,n])=>
    `<option value="${esc(s)}" ${pasta===s?'selected':''}>${esc(n)}</option>`).join('')
  const baseAno='?data='+dia.value
  const modos=`<div class="modos-ano"><a href="${baseAno}#anual" ${!grupo?'aria-current="page"':''}>Por titular</a>
      <a href="${baseAno}&amp;visao=orgaos#anual" ${grupo?'aria-current="page"':''}>Por órgão</a></div>`
  const linhas=grupo?porOrgao(itens,cadastro):itens
  const opcoesAno=`<div class="escolha-ano">${pasta?'':modos}<select id="pasta" aria-label="Filtrar por órgão"><option value="">Todos os órgãos</option>${opcoes}</select></div>`
  const cobertura=dadosAno.falhas&&!pasta?` · ${dadosAno.falhas} consultas com falha`:''
  $('painel').innerHTML=metricas([[linhas.length,grupo?'Órgãos com dados':'Vínculos com dados','users-round'],[total('total'),'Compromissos','calendar-check-2'],
    [total('sem'),'Dias sem registros','calendar-x-2'],[horasVisuais(total('minutos')),'Horas agendadas','clock-3']])+abas()+opcoesAno+
    (pasta?historicoPasta(historico,cadastro,ano):'')+
    graficosPeriodo(itens,'ano')+metodo('Como calculamos'+cobertura,
      `Cada compromisso conta uma vez por titular. A média inclui fins de semana. Dias sem registros contam de segunda a sexta, exceto afastamentos integrais. As datas dos vínculos vêm do cadastro do e-Agendas e podem ser ajustadas para evitar sobreposição. ${regraDuracao}`)
  if(!pasta&&!grupo)realcar(itens.map(p=>({...p,perfil:p.perfil||p.primeiro})),ano)
  const max=escala(linhas)
  const chave=linhas.length?'<p class="chave-ano">Janeiro a dezembro · Traço indica zero horas. Espaço vazio indica mês sem cobertura.</p>':''
  $('lista').innerHTML=`<div class="bar filtros"><h2>Horas agendadas · ${ano}</h2>${pasta?`<a href="${baseAno}&amp;visao=orgaos#anual">Comparar órgãos</a>`:''}</div>
    ${chave}`+
    linhas.map(p=>linhaAnual(p,max,cadastro,grupo,ano,dadosAno)).join('')+
    semDados.map(p=>`<article><b>${esc(p.nome)}</b><p>${dadosAno.falhasPorId?.[p.id]?'Falha na coleta':'Sem dados consolidados'} em ${ano}.</p></article>`).join('')+
    (linhas.length||semDados.length?'':`<article>Sem dias encerrados com dados disponíveis. <a href="?data=${Number(ano)-1}-01-01${pasta?'&amp;orgao='+encodeURIComponent(pasta):grupo?'&amp;visao=orgaos':''}#anual">Ver ${Number(ano)-1}</a></article>`)
  concluir()
  $('pasta').onchange=e=>{
    const url=new URL(location.href)
    if(e.target.value)url.searchParams.delete('visao')
    if(e.target.value) url.searchParams.set('orgao',e.target.value)
    else url.searchParams.delete('orgao')
    history.replaceState(null,'',url)
    mostrar()
    $('pasta').focus()
  }
}

function abas(chave=''){
  return '<div class="abas">'+[['estatisticas','Dia'],['semanal','7 dias'],['mensal','Mês'],['anual','Ano']].map(([rota,nome])=>
    `<a href="${urlRota((chave?chave+'/':'')+rota)}" ${periodoAtual()===rota?'class="ativa" aria-current="page"':''}>${nome}</a>`).join('')+'</div>'
}

const reduzir=matchMedia('(prefers-reduced-motion: reduce)')
let tela=''
const chaveTela=()=>rotaAtual()+'|'+dia.value
function revelar(el){
  if(!reduzir.matches && el?.animate)
    el.animate([{opacity:.65},{opacity:1}],{duration:150,easing:'ease-out'})
}
function esperar(texto){
  tela=''
  $('lista').replaceChildren()
  $('lista').setAttribute('aria-busy','true')
  $('painel').replaceChildren()
  $('espera').classList.toggle('individual',/^#\d+$/.test(rotaAtual()))
  $('espera').hidden=false
  $('espera').querySelector('p').textContent=texto
}
function concluir(){
  $('espera').hidden=true
  $('lista').removeAttribute('aria-busy')
  if(tela===chaveTela()) return
  tela=chaveTela()
  if(reduzir.matches) return
  // O cartão que cruza a faixa do cabeçalho deve continuar opaco.
  const lista=$('lista')
  if(!document.querySelector('.perfil')) revelar(lista.querySelector('.row'))
  for(const valor of document.querySelectorAll('#painel .metric strong')) revelar(valor)
  revelar(lista.querySelector('.detalhes>div'))
}
const periodoAtual=()=>rotaPerfil(rotaAtual())?.periodo??rotaAtual().slice(1)
const linkEstatistica=id=>urlRota(id+'/'+periodoAtual())
const emblema=p=>`<span class="avatar emblema"><svg aria-hidden="true" viewBox="0 0 24 24">${simbolo(p.sigla)}</svg></span>`
let atualizarFavorito
window.addEventListener('storage',()=>atualizarFavorito?.())
window.addEventListener('pageshow',()=>atualizarFavorito?.())

function favoritoPerfil(ref,orgao,cadastro){
  const botao=$('seguirPerfil'), aviso=$('avisoFavorito')
  const campo=orgao?'orgaos':'autoridades', id=orgao?ref.orgao_id:ref.id
  const nome=orgao?ref.orgao:ref.nome
  botao.setAttribute('aria-label','Favorito · '+nome)
  function atualizar(alternar=false){
    aviso.textContent=''
    try{
      const selecao=lerFavoritos(cadastro)
      const ids=selecao[campo]
      if(alternar){
        selecao[campo]=ids.includes(id)?ids.filter(i=>i!==id):[...ids,id]
        salvarFavoritos(selecao)
      }
      const ativo=selecao[campo].includes(id)
      botao.setAttribute('aria-pressed',String(ativo))
      botao.title=ativo?'Remover dos favoritos':'Adicionar aos favoritos'
    }catch{
      if(alternar)aviso.textContent='Não foi possível atualizar os favoritos neste navegador.'
      else{
        botao.setAttribute('aria-pressed','false')
        botao.title='Favoritos indisponíveis neste navegador'
      }
    }
  }
  atualizarFavorito=atualizar
  botao.onclick=()=>atualizar(true)
  atualizar()
}

function cabecalhoPerfil(rota,vinculos,data,cadastro){
  const {chave,orgao,periodo}=rota
  const titular=vinculos.find(p=>emExercicio(p,data))
  const ref=titular||vinculos[0]
  $('identidade').classList.add('perfil')
  $('cobertura').hidden=true
  for(const id of ['retrato','orgaoPerfil','seguirPerfil','abasPerfil'])$(id).hidden=false
  $('titulo').textContent=orgao?ref.orgao:ref.nome
  $('retrato').innerHTML=orgao?emblema(ref):selo(ref)
  if(orgao){
    const agregado=periodo&&periodo!=='estatisticas'
    const pessoa=agregado?vinculos.find(p=>emExercicio(p,brasilia().slice(0,10))):titular
    const diaLink=agregado?brasilia().slice(0,10):data
    $('orgaoPerfil').innerHTML=pessoa?`${agregado?'Titular atual':'Titular na data'} · <a href="${urlRota(pessoa.id,diaLink)}">${esc(pessoa.nome)} ${icon('chevron-right')}</a>`:'Sem titular identificado'
  }else perfilOrgao(ref)
  // A seleção local só pode ser validada contra o catálogo completo.
  $('seguirPerfil').hidden=!cadastro
  if(cadastro)favoritoPerfil(ref,orgao,cadastro)
  const diaAgenda=orgao||titular||!periodo?data:ref.fim&&data>ref.fim?ref.fim:[ref.inicio,'2022-10-09'].sort().at(-1)
  const agenda=urlRota(chave,diaAgenda===data?undefined:diaAgenda)
  $('abasPerfil').innerHTML=`<a href="${agenda}" ${periodo?'':'aria-current="page"'}>${icon('calendar-days')}Agenda</a>
    <a href="${urlRota(chave+'/'+(periodo||'estatisticas'))}" ${periodo?'aria-current="page"':''}>${icon('chart-no-axes-column')}Estatísticas</a>`
  document.title=paginaOriginal()?tituloOriginal:
    (periodo?'Estatísticas':'Agenda')+' · '+$('titulo').textContent+' | Hora Pública'
  return titular
}

function estatisticasPerfil(rota,itens,data){
  const painel=$('painel'), lista=$('lista')
  painel.innerHTML=abas(rota.chave)
  lista.replaceChildren()
  if(!itens.length){
    const anteriorAno=rota.periodo==='anual'&&Number(data.slice(0,4))>2022
    painel.insertAdjacentHTML('beforeend',`<article>Sem dados consolidados para este período. ${anteriorAno?`<a href="?data=${Number(data.slice(0,4))-1}-01-01#${rota.chave}/anual">Ver ano anterior</a>`:''}</article>`)
    return
  }
  const total=k=>itens.reduce((n,p)=>n+p[k],0)
  const dias=total('dias'), minutos=soma(itens)
  const periodo={mensal:'mes',anual:'ano',semanal:'semana'}[rota.periodo]
  const distribuicoes=periodo?graficosPeriodo(itens,periodo):graficos(itens,true)
  const indicadores=[[horasVisuais(minutos),'Horas agendadas','clock-3'],[total('total'),'Compromissos','calendar-check-2']]
  if(periodo)indicadores.push([dias,'Dias cobertos','calendar-range'],[horasVisuais(Math.round(minutos/dias)),'Média por dia','activity'])
  const nota=periodo?'A média inclui todos os dias cobertos, inclusive fins de semana.':''
  painel.insertAdjacentHTML('beforeend',`<div class="indicadores-perfil">${metricas(indicadores)}</div>
    ${distribuicoes||'<article>Sem compromissos publicados nos dias cobertos.</article>'}
    ${metodo('Como calculamos',nota+' Horários simultâneos contam uma vez. Horas agendadas não medem a jornada de trabalho.')}`)
  if(rota.orgao&&periodo){
    const max=escala(itens)
    lista.innerHTML='<h2 class="mes-titulo">Por titular</h2>'+itens.map(p=>linhaHoras(p,max,' · '+p.dias+(p.dias===1?' dia':' dias'))).join('')
  }
}

async function carregarPerfil(rota){
  const token=++pedido, data=dia.value, telaAtual=chaveTela()
  const vigente=()=>token===pedido&&telaAtual===chaveTela()
  const {periodo,orgao,chave}=rota
  const painel=$('painel'), lista=$('lista')
  const historicoAberto=tela===telaAtual&&document.querySelector('.historico-orgao')?.open
  if(tela!==telaAtual){
    esperar('Consultando o perfil…')
    // Aproveita o HTML de entrada ou a agenda já aberta antes de aguardar a rede.
    const inicial=document.documentElement.dataset.perfil
    const vinculos=paginaOriginal()&&inicial?JSON.parse(inicial):
      !orgao&&dados?.[chave]?.nome?[dados[chave]]:[]
    if(vinculos.length)cabecalhoPerfil(rota,vinculos,data)
  }
  try{
    const cadastro=await lerCadastro()
    if(!vigente())return
    if(!Object.keys(cadastro).length)throw Error()
    const pessoas=Object.values(cadastro)
    const idOrgao=orgao&&pessoas.find(p=>rotaOrgao(p.sigla)===chave)?.orgao_id
    const vinculos=orgao?pessoas.filter(p=>idOrgao&&p.orgao_id===idOrgao):[cadastro[chave]].filter(Boolean)
    if(!vinculos.length)throw Error()
    const titular=cabecalhoPerfil(rota,vinculos,data,cadastro)
    const ano=data.slice(0,4), mesAlvo=data.slice(0,7), agora=brasilia()
    const linhaDoTempo=orgao?`<details class="historico-orgao"><summary>Histórico de titulares</summary>${historicoPasta(vinculos,cadastro,ano)}</details>`:trajetoriaPerfil(vinculos[0],cadastro)
    let itens=[], falha=false
    if(periodo==='anual'){
      const resumoAno=await obterAno(ano)
      if(!vigente())return
      const ids=new Set(vinculos.map(p=>p.id))
      itens=resumoAno.pessoas.filter(p=>ids.has(p.id)).map(p=>({...cadastro[p.id],...p}))
      falha=vinculos.some(p=>resumoAno.falhasPorId?.[p.id]?.length)
    }else if(periodo==='semanal'){
      const semana=await semanaPerfil(vinculos,data,consultarMes,agora)
      itens=semana.itens
      falha=semana.falha
    }else if(periodo==='mensal'){
      const fonte=await consultarMes(mesAlvo)
      const abrangidos=vinculos.filter(p=>p.inicio.slice(0,7)<=mesAlvo&&(!p.fim||p.fim.slice(0,7)>=mesAlvo))
      falha=abrangidos.some(p=>!fonte[p.id]||fonte[p.id].erro)
      itens=abrangidos.filter(p=>fonte[p.id]).map(p=>mensal({...fonte[p.id],inicio:p.inicio,fim:p.fim},mesAlvo,agora)).filter(p=>p.dias)
    }else if(titular){
      const fonte=await consultarMes(mesAlvo)
      if(!vigente())return
      const ficha=fonte[titular.id]
      if(!ficha)throw Error()
      const p=resumo(ficha,data,agora)
      falha=p.erro||!p.coleta
      if(!falha)itens=[{...p,dias:1,total:p.compromissos.length}]
      if(!periodo){
        painel.replaceChildren()
        dados=fonte;mes=mesAlvo
        agendaPerfil(p,data===agora.slice(0,10),fonte)
      }
    }else if(!periodo){
      painel.replaceChildren()
      const ref=vinculos[0]
      const ativa=ref.fim&&data>ref.fim?ref.fim:[ref.inicio,'2022-10-09'].sort().at(-1)
      lista.innerHTML=orgao?'<article>Sem titular identificado no cadastro para esta data.</article>':
        `<article>Data fora do período deste vínculo. <a href="?data=${ativa}#${ref.id}">Ver agenda de ${dataBR(ativa)}</a></article>`
    }
    if(!vigente())return
    if(periodo)estatisticasPerfil(rota,itens,data)
    if(temArquivo(chave)){
      const caminho=orgao?chave:'titular/'+chave
      lista.insertAdjacentHTML('beforeend',`<p class="nota"><a href="/arquivo/${caminho}/">Consultar histórico por ano →</a></p>`)
    }
    if(falha&&periodo)painel.insertAdjacentHTML('beforeend','<p>Há falhas na coleta deste período.</p>')
    if(linhaDoTempo){
      const destino=orgao?painel:lista.querySelector('aside article')||lista
      destino.insertAdjacentHTML(orgao?'afterbegin':'beforeend',linhaDoTempo)
      if(historicoAberto)destino.querySelector('.historico-orgao').open=true
    }
  }catch(erro){
    if(!vigente())return
    painel.innerHTML=(periodo?abas(chave):'')+'<article>Não foi possível consultar o perfil neste período. <button id="repetirPerfil">Tentar novamente</button></article>'
    lista.replaceChildren()
    $('repetirPerfil').onclick=carregar
  }finally{
    if(vigente())concluir()
  }
}


function agendaPerfil(p,hoje,fonte){
  const lista=$('lista')
  montarPerfil(lista,p,hoje)
  const criar=$('criarCartao')
  if(criar){
    const data=dia.value
    criar.onclick=async()=>{
      const rotulo=criar.innerHTML
      criar.disabled=true
      criar.textContent='Preparando imagem…'
      try{
        const {abrir}=await import('./cartoes.mjs?v=seo1')
        if(criar.isConnected) abrir(p,data,async alvo=>alvo===data.slice(0,7)?fonte:consultarMes(alvo),hora,semanaInicial)
        semanaInicial=false
      }catch{
        criar.textContent='Tentar novamente'
        return
      }finally{criar.disabled=false}
      criar.innerHTML=rotulo
    }
    if(semanaInicial) criar.click()
  }
}
function mostrar(carregando=false){
  const renderizacao=desenhar(carregando)
  if(!carregando && !rotaPerfil(rotaAtual()) && !['#anual','#semanal'].includes(rotaAtual())) concluir()
  return renderizacao
}
function desenhar(carregando){
  const alvoPerfil=rotaPerfil(rotaAtual())
  const rota=periodoAtual()||'inicio', porMes=rota==='mensal', porAno=rota==='anual', porSemana=rota==='semanal', stats=porSemana||porAno||porMes||rota==='estatisticas', sobre=rota==='sobre'
  const individual=!!alvoPerfil, agora=brasilia(), hoje=dia.value===agora.slice(0,10)
  const destino='#'+(stats?'estatisticas':individual?'inicio':rota)
  for(const a of document.querySelectorAll('nav a')){
    if(a.pathname==='/estatisticas/')a.href=urlRota('estatisticas')
    if(a.hash==='#inicio'||a.dataset.inicio){
      a.dataset.inicio='1'
      a.href=urlRota('inicio')
    }
    const selecionado=(a.dataset.inicio&&destino==='#inicio')||a.hash===destino||(stats&&a.pathname==='/estatisticas/')
    a.classList.toggle('on',selecionado)
    if(selecionado) a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  document.querySelector('#relogio span').textContent=agora.slice(11,16)+' · Brasília'
  document.querySelector('.datas').hidden=sobre
  document.querySelector('.datas').classList.toggle('semana',porSemana)
  $('contexto').hidden=!individual
  const voltar=$('contexto').querySelector('a')
  voltar.href=urlRota(stats?rota:'inicio')
  voltar.lastChild.textContent=stats?' Todas as estatísticas':' Todas as agendas'
  $('abasPerfil').hidden=!individual
  $('cobertura').hidden=sobre||individual
  if(!individual||tela!==chaveTela()){
    atualizarFavorito=null
    $('avisoFavorito').textContent=''
    $('identidade').classList.remove('perfil')
    for(const id of ['retrato','orgaoPerfil','seguirPerfil','abasPerfil'])$(id).hidden=true
  }
  if(!individual||tela!==chaveTela()) $('titulo').textContent=sobre?'Sobre o projeto':porSemana?'Estatísticas da semana':porAno?'Estatísticas do ano':porMes?'Estatísticas do mês':stats?'Estatísticas do dia':individual?'Agenda individual':hoje?'Agendas de hoje':'Agendas públicas'
  $('data').textContent=new Date(dia.value+'T12:00:00Z').toLocaleDateString('pt-BR',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).replaceAll(' de ',' ').replaceAll('.','')
  dia.setAttribute('aria-label',porSemana?'Dia após o fim da semana':'Data da agenda')
  if(porSemana){
    const [de,ate]=periodoSemana(dia.value).split(' a ')
    $('data').textContent=(de.slice(-4)===ate.slice(-4)?de.slice(0,5):de)+' a '+ate
  }
  if(porMes) $('data').textContent=new Date(dia.value+'T12:00:00Z').toLocaleDateString('pt-BR',{month:'long',year:'numeric'})
  if(porAno) $('data').textContent=dia.value.slice(0,4)
  document.title=paginaOriginal()?tituloOriginal:rota==='inicio'?'Hora Pública | Agendas de ministros e autoridades do Brasil':$('titulo').textContent+' | Hora Pública'
  $('antes').setAttribute('aria-label',porSemana?'Semana anterior':porAno?'Ano anterior':porMes?'Mês anterior':'Dia anterior')
  $('depois').setAttribute('aria-label',porSemana?'Semana seguinte':porAno?'Ano seguinte':porMes?'Mês seguinte':'Dia seguinte')
  if(!individual&&!porAno&&!porSemana) $('painel').innerHTML=''
  $('arquivo').hidden=!stats||individual
  $('hoje').hidden=hoje
  $('linkDia').querySelector('span').textContent='Data escolhida · '+dataBR(dia.value)
  const principal=document.querySelector('.barra-titulo .compartilhar')
  if(principal){
    principal.title=stats?'Compartilhar link do período':sobre?'Compartilhar link do projeto':'Compartilhar agenda'
    principal.setAttribute('aria-label',principal.title)
    if(stats||sobre)principal.removeAttribute('aria-haspopup')
    else principal.setAttribute('aria-haspopup','dialog')
  }
  const lista=$('lista')
  document.querySelector('.filtros').hidden=true
  if(alvoPerfil){pedidoAno++;return carregarPerfil(alvoPerfil)}
  if(porAno) return compararAno(dia.value.slice(0,4))
  pedidoAno++
  if(porSemana)return painelSemana()
  if(carregando) return esperar(individual?'Carregando agenda…':'Consultando calendários…')
  if(sobre){
    if(!$('projeto'))return location.replace('/#sobre')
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
  if(hoje)for(const p of validos){
    if(!atrasado(p))p.marcaAgora=Number(agora.slice(11,13))*60+Number(agora.slice(14,16))
  }
  const eventos=validos.flatMap(p=>p.compromissos)
  const ultima=validos.map(p=>p.coleta).sort().at(-1)
  const falhas=todos.length-validos.length
  const antigos=hoje?validos.filter(atrasado).length:0
  const indicadores=[[todos.length,'Autoridades','users-round'],[eventos.length,'Compromissos','calendar-check-2'],
    hoje?[validos.filter(ativo).length,'Agendados agora','radio']:[validos.filter(p=>p.compromissos.length).length,'Com compromissos','calendar-range'],
    [horasVisuais(soma(validos)),'Horas agendadas','clock-3']]
  $('painel').innerHTML=metricas(indicadores)+`<div class="bar nota"><span>${icon('calendar-clock')}${ultima?'Coleta em '+ultima.slice(8,10)+'/'+ultima.slice(5,7)+' às '+ultima.slice(11,16):'Coleta indisponível'}${falhas?' · '+falhas+' falhas':''}</span>
    <a href="#sobre">${icon('circle-help')} ${mes<agora.slice(0,7)?'Cobertura parcial · ':''}Como ler os dados</a></div>`+
    (antigos?`<article class="aviso">${icon('clock-3')} Dados desatualizados há mais de 30 min em ${antigos} ${antigos===1?'agenda':'agendas'}.</article>`:'')+
    (stats?abas()+graficos(validos):'')
  if(stats)realcar(validos.map(p=>({...p,dias:1,total:p.compromissos.length,perfil:dia.value})),dataBR(dia.value))
  $('sub').textContent=stats?'Horas agendadas':'Autoridades'
  document.querySelector('.filtros').hidden=false
  filtro.options[1].disabled=!hoje
  if(!hoje&&filtro.value==='agora') filtro.value=''
  const resultados=todos.filter(p=>normal([p.nome,p.orgao,p.sigla,...p.eventos.map(e=>e.titulo)].join(' ')).includes(normal(busca.value)) &&
    (!filtro.value || (!p.erro && (filtro.value==='agora'?ativo(p):Boolean(p.compromissos.length)===(filtro.value==='com')))))
  resultados.sort((a,b)=>(stats?b.minutos-a.minutos:Number(ativo(b))-Number(ativo(a))||b.compromissos.length-a.compromissos.length)||a.nome.localeCompare(b.nome))
  $('sub').innerHTML+=' <small>'+resultados.length+'</small>'
  lista.innerHTML=resultados.map(p=>stats?linhaHoras(p,1,'',hoje&&atrasado(p)?destaque(p,hoje):''):`<div class="row agenda-dia vinculo">
    ${identidadeLinha(p,urlRota(p.id))}
    <div>${destaque(p,hoje)}${p.erro||hoje&&atrasado(p)?'':mini(p,1)}</div>
    <div class="num">${p.erro?'—':tempo(p.minutos)+'<p>'+quantidade(p.compromissos.length)+'</p>'}</div>${icon('chevron-right')}</div>`).join('')||'<article>Nenhum resultado para esta seleção.</article>'
  if(busca.value.trim())lista.insertAdjacentHTML('afterbegin','<p><a href="buscar/">Buscar por participante ou assunto →</a></p>')
  if(!stats && dia.value>='2023-01-01' && !busca.value.trim() && !filtro.value){
    const planalto='https://www.gov.br/planalto/pt-br/acompanhe-o-planalto/agenda-do-presidente-da-republica-lula/agenda-do-presidente-da-republica'
    lista.insertAdjacentHTML('beforeend',`<p class="presidencia"><a href="${planalto}" target="_blank" rel="noopener noreferrer">Agenda do presidente no Planalto ${icon('arrow-up-right')}</a> <span>Consulta externa · Fora dos totais</span></p>`)
  }
}
const consultarMes=criarConsultaMensal(async alvo=>{
  const res=await fetch('https://horapublica.thiagoguardado.workers.dev/api/'+alvo+'.json',{signal:AbortSignal.timeout(10000)})
  if(!conferirLimite(res).ok)throw Error()
  return res.json()
})
let ultimaConsulta=0,atividade=Date.now()
async function carregar(){
  ultimaConsulta=Date.now()
  const token=++pedido, alvo=dia.value.slice(0,7)
  if(rotaPerfil(rotaAtual())||['#semanal','#anual','#sobre'].includes(rotaAtual())) return mostrar()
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
  if(periodoAtual()==='anual') data.setUTCFullYear(data.getUTCFullYear()+n,0,1)
  else if(periodoAtual()==='mensal') data.setUTCMonth(data.getUTCMonth()+n,1)
  else data.setUTCDate(data.getUTCDate()+n*(periodoAtual()==='semanal'?7:1))
  mudar(data.toISOString().slice(0,10))
}
busca.oninput=filtro.onchange=()=>mostrar()
setInterval(()=>{anoCarregado=null},300000)
// Reutiliza o calendário em memória. Links abertos em nova aba continuam
// funcionando pelo HTML estático, inclusive sem JavaScript.
document.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return
  const a=e.target.closest('a[href]')
  if(!a||a.target||a.hasAttribute('download')||a.origin!==location.origin)return
  const url=new URL(a.href)
  if(!rotaDoCaminho(url.pathname)&&!(url.pathname==='/'&&!url.hash))return
  if(url.pathname==='/'&&!$('projeto'))return
  if(url.hash||url.search!==location.search||url.searchParams.has('semana'))return
  e.preventDefault()
  if(url.href===location.href)return
  history.pushState(null,'',url)
  navegarRota()
})
window.addEventListener('popstate',()=>{
  const data=new URLSearchParams(location.search).get('data')||(paginaOriginal()&&fimPerfil&&fimPerfil<brasilia().slice(0,10)?fimPerfil:null)
  automatico=!data
  dia.value=data||brasilia().slice(0,10)
  navegarRota()
})
function navegarRota(){
  const canonical=document.querySelector('link[rel=canonical]')
  if(canonical)canonical.href=new URL(location.pathname,canonical.href).href
  semanaInicial=false
  document.querySelector('dialog.cartoes')?.close()
  const alvo=rotaAtual()
  const origem=/^#\d+$/.test(alvo) && $('lista').querySelector('.agenda-dia .abrir-agenda[href="'+urlRota(alvo.slice(1))+'"]')?.closest('.row')
  function navegar(){
    if(rotaAtual()!==alvo) return
    window.scrollTo(0,0)
    if(mes!==dia.value.slice(0,7))return carregar()
    pedido++;return mostrar()
  }
  if(!origem || reduzir.matches || !document.startViewTransition) return navegar()
  const retrato=origem.querySelector('.avatar')||origem
  retrato.style.viewTransitionName='autoridade'
  const transicao=document.startViewTransition(()=>{
    retrato.style.viewTransitionName=''
    // A captura do destino não deve congelar a tela até o fim da consulta.
    navegar()
    const perfil=document.querySelector('.perfil .avatar')
    if(perfil){
      perfil.style.viewTransitionName='autoridade'
      transicao.finished.then(()=>{perfil.style.viewTransitionName=''})
    }
  })
}
// Manter o relógio local sem refazer consultas em abas ociosas.
function atualizarVisivel(){
  if(document.hidden)return
  atualizarFaixa()
  const agora=brasilia(), hoje=agora.slice(0,10), nivel=economia()
  document.querySelector('#relogio span').textContent=agora.slice(11,16)+' · Brasília'
  if(automatico&&dia.value!==hoje){dia.value=hoje;carregar();return}
  const historica=dia.value.slice(0,7)<hoje.slice(0,7)
  const espera=intervaloConsulta(nivel,Date.now()-atividade>=300000)
  if(nivel<90&&(!historica||rotaAtual()==='#anual')&&Date.now()-ultimaConsulta>=espera){carregar();return}
  if(mes===hoje.slice(0,7)&&dia.value===hoje&&!['anual','semanal','sobre'].includes(periodoAtual()))mostrar()
}
function acompanhar(){
  setInterval(atualizarVisivel,60000)
  function retomar(e){
    if(document.hidden)return
    const agora=Date.now(),ociosa=agora-atividade>=300000
    atividade=agora
    if(e.type==='visibilitychange'||ociosa)atualizarVisivel()
  }
  for(const tipo of ['visibilitychange','click','keydown','scroll'])
    document.addEventListener(tipo,retomar,{passive:true})
}
acompanhar()
carregar()
