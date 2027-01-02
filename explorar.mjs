import {enderecoRota,indice,historicoPublico,economia,atualizarFaixa,conferirLimite,consultarFicha,criarConsultaMensal,periodoBusca,api,base,site,caminho,filtrar,segue,lerFavoritos,salvarFavoritos,vazio} from './portal.mjs?v=seo1'
import {buscarCadastro,esc,legivel,pesquisa,hora,tipos,conteudoFicha} from './ficha.mjs?v=seo1'
import {rotaOrgao,situacaoVinculo,brasilia,tempo,numero,emExercicio,semana} from './agenda.mjs?v=seo1'
import {simbolo} from './orgaos.mjs'
import {avatar} from './retratos.mjs'

const icon=id=>`<svg class="icon" aria-hidden="true"><use href="${base}icons.svg#${id}"/></svg>`
const $=id=>document.getElementById(id)
const painel=$('painelNovo'), estado=$('estadoNovo'), resultados=$('resultados')
const {secao,chave}=document.querySelector('main').dataset
const parametros=new URLSearchParams(location.search)
const agora=brasilia(), hoje=agora.slice(0,10), atual=hoje.slice(0,7)
const data=s=>s.slice(0,10).split('-').reverse().join('/')
const quando=e=>data(e.inicio)+' · '+hora({...e,id:'compromisso-1'})
const endereco=(i,n)=>new URL(caminho(i,n),base).href
const agenda=(i,dia)=>enderecoRota(String(i),dia)
const rosto=p=>'<span class="avatar">'+avatar(p.id,p.sigla)+'</span>'
const opcoes=itens=>itens.map(([i,n])=>`<option value="${i}">${esc(n)}</option>`).join('')
const ordenar=(a,b)=>a[1].localeCompare(b[1],'pt-BR')
let pessoas,lista,meses,orgaos,cobertura
async function ler(url){
  const r=await fetch(url,{signal:AbortSignal.timeout(18000)})
  if(!conferirLimite(r).ok)throw Object.assign(Error(),{status:r.status})
  return r.json()
}
const calendario=criarConsultaMensal(mes=>ler(api+mes+'.json'))
async function lotes(itens,executar){
  let indice=0
  async function consumir(){
    while(indice<itens.length)await executar(itens[indice++])
  }
  await Promise.all([consumir(),consumir(),consumir()])
}
function filtros(){
  return `<label>Órgão<select name="orgao"><option value="">Todos os órgãos</option>${opcoes(orgaos)}</select></label>
  <label>Autoridade<select name="autoridade"><option value="">Todas as autoridades</option>${opcoes(lista.map(p=>[p.id,p.nome+' · '+p.sigla]))}</select></label>`
}
function ligar(form,executar){
  const {orgao,autoridade}=form.elements
  orgao.onchange=()=>{
    autoridade.value=''
    for(const o of autoridade.options)o.hidden=!!(o.value&&orgao.value&&pessoas[o.value].orgao_id!==+orgao.value)
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    const valores=Object.fromEntries(new FormData(form))
    resultados.replaceChildren()
    const campos=form.querySelector('fieldset')
    campos.disabled=true
    resultados.setAttribute('aria-busy','true')
    if(secao==='buscar')estado.classList.add('consultando')
    try{await executar(valores)}
    catch{estado.textContent='Consulta indisponível. Tente novamente.'}
    finally{
      campos.disabled=false
      estado.classList.remove('consultando')
      resultados.removeAttribute('aria-busy')
    }
  }
}
function paginar(alvo,itens,renderizar){
  let pos=0
  const mais=document.createElement('button')
  mais.textContent='Mostrar mais'
  function mostrar(){
    mais.remove()
    alvo.insertAdjacentHTML('beforeend',itens.slice(pos,pos+15).map(renderizar).join(''))
    pos+=15
    if(pos<itens.length)alvo.append(mais)
  }
  mais.onclick=mostrar
  mostrar()
}
function linha([i,n,inicio,fim,diaInteiro,tipo,titulo,nome]){
  const p=pessoas[i]
  return `<a class="achado" href="${endereco(i,n)}">
    <small>${esc(quando({inicio,fim,diaInteiro}))} · ${esc(tipos[tipo]||'Compromisso')}</small>
    <strong>${esc(titulo||'Compromisso')}</strong>${esc(p.nome)} · ${esc(p.sigla)}
    ${nome?'<span class="participante">Participante · '+esc(legivel(nome))+'</span>':''}</a>`
}
function linhas(dados,mes){
  const itens=[]
  for(const p of Object.values(dados)){
    if(p.erro||!pessoas[p.id])continue
    for(const e of p.eventos){
      if(/^compromisso-[1-9]\d{0,9}$/.test(e.id)&&e.tipo!=='donativo'&&e.inicio.startsWith(mes)&&emExercicio(p,e.inicio.slice(0,10)))
        itens.push([p.id,+e.id.slice(12),e.inicio,e.fim,e.diaInteiro,e.tipo,e.titulo])
    }
  }
  return itens
}
function buscar(){
  const inicial=periodoBusca('','',hoje)
  const ultimo=cobertura.at(-1)
  const periodo=ultimo?ultimo.slice(5)+'/'+ultimo.slice(0,4):'período indisponível'
  painel.innerHTML=`<form class="busca-geral"><fieldset>
    <div class="inteira termo-geral">
      <input type="search" name="termo" aria-label="Nome, órgão, sigla ou assunto" placeholder="Nome, órgão, sigla ou assunto" maxlength="150" autocomplete="off" enterkeyhint="search">
      <button aria-label="Buscar">${icon('search')}<span>Buscar</span></button>
    </div>
    <div class="inteira escopos" role="radiogroup" aria-label="Mostrar resultados de">
      ${[['','Tudo'],['titulares','Titulares'],['pastas','Órgãos'],['agenda','Compromissos']].map(([v,n])=>
        `<label><input type="radio" name="escopo" value="${v}" ${v?'':'checked'}><span>${n}</span></label>`).join('')}
    </div>
    <details id="refinar" class="inteira">
      <summary>Filtros de compromissos</summary>
      <div class="campos">
        <label class="inteira">Pesquisar em<select name="campo"><option value="">Títulos e participantes</option><option value="pessoas">Somente participantes</option><option value="titulos">Somente títulos</option></select></label>
        <label>De<input type="date" name="de" min="2022-10-09" max="9999-12-31" value="${inicial.de}"></label>
        <label>Até<input type="date" name="ate" min="2022-10-09" max="9999-12-31" value="${inicial.ate}"></label>
        ${filtros()}
        <label>Tipo<select name="tipo"><option value="">Todos os tipos</option>${opcoes(Object.entries(tipos).slice(0,4))}</select></label>
        <button>Buscar compromissos</button>
      </div>
    </details>
  </fieldset></form>
  <div id="diretorio" aria-live="polite"></div>
  <div id="notaBusca">
    <p class="cobertura-busca">Sem datas, a busca de compromissos cobre os últimos 30 dias. Períodos maiores são consultados em blocos de até três meses.</p>
    <p>Participantes até ${periodo}, com cobertura parcial. Pode haver homônimos. A lista não confirma presença.</p>
    <a class="acao-icone" href="${base}arquivo/">Explorar arquivo histórico ${icon('arrow-right')}</a>
  </div>`
  const form=painel.querySelector('form')
  const diretorio=$('diretorio')
  resultados.after($('notaBusca'))
  form.addEventListener('invalid',()=>{$('refinar').open=true},true)
  const soCadastro=escopo=>escopo==='titulares'||escopo==='pastas'
  function exibirCadastro(){
    const {termo,escopo}=form.elements
    const modo=escopo.value, texto=termo.value.trim(), exclusivo=soCadastro(modo)
    $('refinar').hidden=exclusivo
    $('notaBusca').hidden=exclusivo
    for(const input of form.querySelectorAll('input[type=date]'))input.disabled=exclusivo
    termo.placeholder=modo==='titulares'?'Nome de titular ou ex-titular':modo==='pastas'?'Nome do órgão ou sigla':modo==='agenda'?'Assunto ou participante':'Nome, órgão, sigla ou assunto'
    termo.setAttribute('aria-label',termo.placeholder)
    diretorio.replaceChildren()
    if(modo==='agenda'||(!exclusivo&&!texto))return
    const {titulares,pastas}=buscarCadastro(lista,texto,hoje)
    const vinculo=p=>{
      const rotulo=situacaoVinculo(p,hoje)
      return `<a class="achado alvo" href="${agenda(p.id)}">${rosto(p)}
        <div><strong>${esc(p.nome)}</strong><p>${esc(p.orgao)}</p>
        <small>${rotulo} · ${p.fim?data(p.inicio)+' a '+data(p.fim):'Desde '+data(p.inicio)}</small></div>${icon('chevron-right')}</a>`
    }
    const pasta=p=>{
      const vigente=emExercicio(p,hoje)
      const dia=vigente?'':p.fim
      return `<a class="achado alvo" href="${enderecoRota(rotaOrgao(p.sigla),dia)}">
        <span class="avatar emblema"><svg aria-hidden="true" viewBox="0 0 24 24">${simbolo(p.sigla)}</svg></span>
        <div><small>${esc(p.sigla)}</small><strong>${esc(p.orgao)}</strong>
        <p>${vigente?'Titular · '+esc(p.nome):'Histórico de titulares'}</p></div>${icon('chevron-right')}</a>`
    }
    function grupo(chave,titulo,itens,render){
      if(!itens.length||modo&&modo!==chave)return
      const sec=document.createElement('section')
      sec.innerHTML=`<h2>${titulo} <span>${itens.length}</span></h2>`
      diretorio.append(sec)
      if(exclusivo)paginar(sec,itens,render)
      else{
        sec.insertAdjacentHTML('beforeend',itens.slice(0,3).map(render).join(''))
        if(itens.length>3){
          const todos=document.createElement('button')
          todos.className='leve'
          todos.textContent='Ver todos ('+itens.length+')'
          todos.onclick=()=>{form.elements.escopo.value=chave;form.oninput();form.querySelector('input:checked').focus()}
          sec.append(todos)
        }
      }
    }
    grupo('pastas','Órgãos',pastas,pasta)
    grupo('titulares','Titulares e ex-titulares',titulares,vinculo)
    if(exclusivo&&!diretorio.children.length)diretorio.innerHTML='<p>Nenhum resultado no cadastro. Tente outro nome ou sigla.</p>'
  }
  const anterior=document.createElement('button')
  anterior.type='button'
  anterior.className='leve'
  anterior.hidden=true
  estado.after(anterior)
  const completar=document.createElement('button')
  completar.type='button'
  completar.hidden=true
  estado.after(completar)
  let detalhar=false
  completar.onclick=()=>{detalhar=true;continuar=completar.dataset.ate;form.requestSubmit()}
  let continuar=''
  form.oninput=()=>{
    anterior.hidden=true;completar.hidden=true;detalhar=false;continuar=''
    estado.textContent=''
    resultados.replaceChildren()
    exibirCadastro()
  }
  anterior.onclick=()=>{
    continuar=anterior.dataset.ate
    form.requestSubmit()
  }
  ligar(form,async f=>{
    exibirCadastro()
    if(soCadastro(f.escopo))return
    atualizarFaixa()
    const consultarExtras=detalhar
    detalhar=false
    completar.hidden=true
    const ate=continuar||f.ate
    continuar=''
    anterior.hidden=true
    let bloco
    try{bloco=periodoBusca(f.de,ate,hoje)}
    catch(e){estado.textContent=e.message;return}
    if(!f.de)form.elements.de.value=bloco.de
    if(!f.ate)form.elements.ate.value=bloco.ate
    f.de=bloco.de
    f.ate=bloco.ate
    const termo=f.termo.trim()
    if(!termo&&f.campo==='pessoas'){estado.textContent='Digite o nome de um participante.';return}
    const selecionados=meses.filter(m=>m>=f.de.slice(0,7)&&m<=f.ate.slice(0,7))
    const combina=pesquisa(termo)
    const buscarNomes=termo&&f.campo!=='titulos'
    const encontrados=new Map(), pendentes=[]
    let erros=0,feitos=0,semFicha=0
    const progresso=()=>estado.textContent=`Buscando em ${feitos} de ${selecionados.length} meses…`
    progresso()
    function conferir(r,participantes){
      const nome=participantes.find(combina)
      if(nome||(f.campo!=='pessoas'&&combina(r[6]))){
        const id=r[0]+'/'+r[1]
        if(!encontrados.has(id)||nome)encontrados.set(id,[...r,nome])
      }
    }
    await lotes(selecionados,async mes=>{
      try{
        let itens
        if(mes===atual){
          const dados=await calendario(mes)
          if(Object.values(dados).some(p=>p.erro))erros++
          itens=linhas(dados,mes)
        }else itens=await indice(mes)
        const filtrados=filtrar(itens,pessoas,f)
        let nomes=[],refs={}
        if(buscarNomes&&filtrados.length&&cobertura.includes(mes)){
          try{[nomes,refs]=await indice('nomes-'+mes)}
          catch{erros++}
        }
        for(const r of filtrados){
          const ids=refs[r[0]+'/'+r[1]]
          if(buscarNomes&&!ids)pendentes.push(r)
          conferir(r,ids?ids.map(i=>nomes[i]):[])
        }
      }catch{erros++}
      feitos++
      progresso()
    })
    if(pendentes.length&&pendentes.length<=15&&economia()>=75&&!consultarExtras){
      semFicha=pendentes.length
      completar.textContent='Consultar fichas pendentes ('+semFicha+')'
      completar.dataset.ate=f.ate
      completar.hidden=false
    }else if(pendentes.length&&pendentes.length<=15){
      estado.textContent='Conferindo participantes nas fichas da CGU…'
      await lotes(pendentes,async r=>{
        try{
          const {dados:ficha}=await consultarFicha(r[0]+'/'+r[1])
          const nomes=ficha.participantes.map(p=>p.nome)
          if(!nomes.length)semFicha++
          conferir(r,nomes)
        }catch{semFicha++}
      })
    }else semFicha=pendentes.length
    const itens=[...encontrados.values()].sort((a,b)=>b[2].localeCompare(a[2])||b[1]-a[1])
    if(bloco.anterior){
      anterior.dataset.ate=bloco.anterior
      anterior.textContent='Buscar período anterior até '+data(bloco.anterior)
      anterior.hidden=false
    }
    estado.textContent='Compromissos · '+data(f.de)+' a '+data(f.ate)+' · '+(itens.length?numero(itens.length)+(itens.length===1?' resultado':' resultados'):'Nenhum resultado nos dados consultados.')+
      (erros?' Consulta incompleta. Tente novamente.':'')+
      (semFicha?' Sem dados de participantes em '+numero(semFicha)+(semFicha===1?' compromisso.':' compromissos.'):'')+
      (pendentes.length>15?' Filtre por data ou autoridade para consultar até 15 fichas fora do índice por busca.':'')
    paginar(resultados,itens,linha)
    const alvo=diretorio.children.length?diretorio:estado
    if(alvo.getBoundingClientRect().top>innerHeight/2)alvo.scrollIntoView({block:'start'})
  })
}

const acoes={inclusao:'Inclusão',alteracao:'Alteração',ausencia:'Ausência'}
// Refiltrar o mesmo mês não deve repetir uma consulta por vínculo.
const consultas=new Map()
async function lerHistorico(mes,id){
  const chave=mes+'/'+id
  const salvo=consultas.get(chave)
  if(salvo&&Date.now()-salvo.instante<300000)return salvo.h
  const h=await historicoPublico(mes,id,()=>ler(api+'mudancas/'+chave+'.json'))
  if(h.id!==id||h.mes!==mes||!Array.isArray(h.itens))throw Error()
  if(consultas.size>=90)consultas.delete(consultas.keys().next().value)
  consultas.set(chave,{h,instante:Date.now()})
  return h
}
async function historico(alvo,grupo,mes,evento='',acao=''){
  alvo.innerHTML='<p class="consultando" role="status">Consultando alterações…</p>'
  const registros=[]
  let faltas=0
  let conjunto
  if(grupo.length>1){
    const salvo=consultas.get(mes)
    try{
      conjunto=salvo&&Date.now()-salvo.instante<300000?salvo.h:await historicoPublico(mes,null,()=>ler(api+'mudancas/'+mes+'.json'))
      if(conjunto.mes!==mes||!conjunto.agendas)throw Error()
      if(conjunto!==salvo?.h)consultas.set(mes,{h:conjunto,instante:Date.now()})
    }catch(e){
      // A prévia usa o Worker publicado, que pode ainda não ter a rota em lote.
      if(e.status!==404||!document.querySelector('.previa')){
        alvo.textContent='Não foi possível consultar as mudanças. Tente novamente.'
        return
      }
    }
  }
  const dados=conjunto?{}:await calendario(mes).catch(()=>({}))
  let feitos=0
  await lotes(grupo,async p=>{
    try{
      const h=conjunto?conjunto.agendas[p.id]:await lerHistorico(mes,p.id)
      if(!h.ultimaColeta||h.parcial||h.falha)faltas++
      const titulos=new Map(dados[p.id]?.eventos.map(e=>[e.id,e.titulo])||[])
      for(const m of h.itens){
        if((!evento||m.evento===evento)&&(!acao||m.acao===acao)&&/^compromisso-\d+$/.test(m.evento))
          registros.push({m,p,titulo:m.titulo||titulos.get(m.evento)})
      }
    }catch{faltas++}
    feitos++
    if(grupo.length>1)alvo.firstElementChild.textContent=`Consultando agendas · ${feitos} de ${grupo.length}`
  })
  registros.sort((a,b)=>b.m.observado.localeCompare(a.m.observado))
  alvo.innerHTML=`<p>${registros.length?registros.length===1?'1 mudança detectada.':numero(registros.length)+' mudanças detectadas.':faltas||conjunto?.parcial?'Nenhuma mudança encontrada nos dados disponíveis.':'Sem mudanças registradas nesta consulta.'}
    ${conjunto?.parcial?'A consulta geral considera até 500 alterações recentes do mês. Selecione uma autoridade para ver o histórico individual.':''}
    ${faltas?'Cobertura parcial ou indisponível em '+faltas+' de '+grupo.length+' agendas.':''}</p>`
  paginar(alvo,registros,({m,p,titulo})=>{
    const id=+m.evento.slice(12)
    const antes=m.campos.includes('horário')?'<del>'+esc(quando(m.antes))+'</del> → ':''
    return `<div class="achado"><small>${acoes[m.acao]} · Detectada em ${esc(data(m.observado))} às ${esc(m.observado.slice(11,16))}</small>
      ${evento?'':`<a href="${endereco(p.id,id)}">${esc(titulo||'Compromisso nº '+id)}</a>${esc(p.nome)} · ${esc(p.sigla)}`}
      <span>${esc(m.campos.join(' e '))} ${antes}${esc(quando(m.depois||m.antes))}</span>
      ${m.acao==='ausencia'?'Deixou de aparecer na consulta. Pode voltar à agenda.':''}</div>`
  })
}
function mudancas(){
  painel.innerHTML=`<form><fieldset>
    <label>Mês da agenda<select name="mes">${opcoes(meses.map(m=>[m,m.slice(5)+'/'+m.slice(0,4)]))}</select></label>
    <label>Mudança<select name="acao"><option value="">Todas</option>${opcoes(Object.entries(acoes))}</select></label>
    ${filtros()}<button class="inteira">${icon('history')}Consultar mudanças</button></fieldset></form>`
  estado.textContent='Horários de detecção em Brasília. A publicação oficial pode ter ocorrido antes. Ausência não confirma cancelamento.'
  ligar(painel.querySelector('form'),f=>{
    const grupo=lista.filter(p=>p.inicio.slice(0,7)<=f.mes&&(!p.fim||p.fim.slice(0,7)>=f.mes)&&
      (!f.orgao||p.orgao_id===+f.orgao)&&(!f.autoridade||p.id===+f.autoridade))
    if(!grupo.length){resultados.textContent='Sem agenda coberta nesse período.';return}
    return historico(resultados,grupo,f.mes,'',f.acao)
  })
}

async function compromisso(){
  const par=chave||parametros.get('a')+'/'+parametros.get('id')
  if(!/^[1-9]\d{0,8}\/[1-9]\d{0,9}$/.test(par))throw Error()
  const [i,n]=par.split('/'),p=pessoas[i]
  if(!p)throw Error()
  if(chave===''&&caminho(i,n).endsWith('/'))history.replaceState(null,'',endereco(i,n))
  const mapa=await indice('a'+i)
  const id='compromisso-'+n
  let registro,mes=mapa[n]||atual,erro=false
  for(const periodo of new Set([mes,atual])){
    try{
      const titular=(await calendario(periodo))[i]
      if(titular?.erro){erro=true;continue}
      registro=titular?.eventos.find(e=>e.id===id&&e.tipo!=='donativo'&&emExercicio(p,e.inicio.slice(0,10)))
      if(registro){mes=periodo;break}
    }catch{erro=true}
  }
  const e=registro, titulo=e?.titulo||'Compromisso nº '+n
  const dia=e?.inicio.slice(0,10)||p.fim||hoje
  const url=new URL(caminho(i,n),site).href
  if(!document.querySelector('main').dataset.chave)document.title=titulo+' · '+p.nome+' | Hora Pública'
  estado.classList.remove('inicial')
  estado.textContent=''
  painel.innerHTML=`<article class="unico">
    <div class="person">${rosto(p)}<span><a href="${agenda(i,dia)}">${esc(p.nome)}</a><small><a href="${enderecoRota(rotaOrgao(p.sigla),dia)}">${esc(p.orgao)}</a></small></span></div>
    <p>${e?esc(quando(e))+' · Brasília':''}</p><h2>${esc(titulo)}</h2>
    <p>${e?'A agenda publicada não confirma presença.':erro?'Falha ao consultar a agenda. Tente novamente.':'O registro não aparece nos dados disponíveis. Isso não confirma cancelamento.'}</p>
    <div class="acoes"><button id="linkEvento">${icon('share')}Compartilhar link</button>${e?`<button class="leve" id="imagemEvento">${icon('image')}Imagem</button>`:''}</div>
    <div class="conteudo-ficha consultando" id="dados" role="status">Consultando ficha pública…</div>
    <a class="acao-icone" href="https://eagendas.cgu.gov.br/agenda/${par.replace('/','/compromisso/')}">Ver ficha na CGU ${icon('arrow-up-right')}</a>
    <details><summary>Histórico de alterações</summary><p>Detecções do portal em Brasília, distintas das datas oficiais.</p><div id="historico"></div></details>
    <div class="acoes"><a class="acao-icone" href="${agenda(i,dia)}">${icon('calendar-days')}Ver agenda</a><a class="acao-icone" href="${base}minha-agenda/?seguir=${i}">${icon('heart')}Acompanhar</a></div></article>`
  painel.removeAttribute('aria-busy')
  $('linkEvento').onclick=async()=>{
    try{
      if(navigator.share)await navigator.share({title:document.title,url})
      else{await navigator.clipboard.writeText(url);$('linkEvento').textContent='Link copiado'}
    }catch(err){if(err.name!=='AbortError')window.prompt('Copie o link',url)}
  }
  painel.querySelector('details').addEventListener('toggle',()=>historico($('historico'),[p],mes,id),{once:true})
  if(e){
    $('imagemEvento').onclick=async()=>{
      const {abrir}=await import('./cartoes.mjs?v=seo1')
      abrir({...p,compromissos:[e]},dia,calendario,hora,false,null,url)
    }
    const outros=linhas(await calendario(mes),mes).filter(r=>r[0]===p.id&&r[1]!==+n&&r[2].startsWith(dia))
    if(outros.length){
      resultados.innerHTML='<h2>Na mesma agenda neste dia</h2>'
      paginar(resultados,outros,linha)
    }
  }
  try{$('dados').innerHTML=conteudoFicha((await consultarFicha(par)).dados,icon)}
  catch{$('dados').textContent='Detalhes indisponíveis no momento. Consulte a fonte oficial.'}
  finally{$('dados').classList.remove('consultando')}
}

function favoritos(){
  let selecao=vazio()
  try{
    selecao=lerFavoritos(pessoas)
  }catch{estado.textContent='Não foi possível ler os favoritos deste navegador.'}
  const seguir=lista.find(p=>String(p.id)===parametros.get('seguir'))
  painel.innerHTML=`<article>
    <form><fieldset>
    <label>Acompanhar por<select id="campo"><option value="autoridades">Autoridade neste cargo</option><option value="orgaos">Órgão</option></select></label>
    <label>Escolha<select id="escolha" required></select></label><button class="inteira">${icon('heart')}Adicionar à minha agenda</button></fieldset></form>
    <p>O órgão continua na seleção quando muda o titular. A autoridade fica vinculada apenas a este mandato.</p>
    <div id="favoritos"></div>
    </article>`
  const campo=$('campo'), escolha=$('escolha')
  campo.onchange=()=>{
    const orgao=campo.value==='orgaos'
    const disponiveis=lista.filter(p=>emExercicio(p,hoje)||p===seguir)
    escolha.innerHTML='<option value="">Selecione…</option>'+opcoes(orgao?orgaos:disponiveis.map(p=>[p.id,p.nome+' · '+p.sigla+(p.fim&&p.fim<hoje?' · encerrado':'')]))
    if(seguir)escolha.value=orgao?seguir.orgao_id:seguir.id
  }
  const seguirOrgao=parametros.get('orgao')
  if(orgaos.some(([id])=>String(id)===seguirOrgao))campo.value='orgaos'
  campo.onchange()
  if(campo.value==='orgaos')escolha.value=seguirOrgao
  function salvar(){
    estado.textContent=''
    try{
      salvarFavoritos(selecao)
    }catch{estado.textContent='Este navegador não conseguiu salvar a alteração. Ela vale só até você sair desta página.'}
    exibir()
  }
  painel.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    const ids=selecao[campo.value]
    if(!ids.includes(+escolha.value))ids.push(+escolha.value)
    salvar()
  }
  function exibir(){
    $('favoritos').replaceChildren()
    for(const grupo of ['autoridades','orgaos'])for(const i of selecao[grupo]){
      const btn=document.createElement('button')
      const p=pessoas[i]
      const nome=grupo==='orgaos'?new Map(orgaos).get(i):p.nome+' · '+p.sigla+(p.fim&&p.fim<hoje?' · encerrado':'')
      btn.textContent=nome
      btn.insertAdjacentHTML('beforeend',icon('close'))
      btn.setAttribute('aria-label','Remover '+nome)
      btn.onclick=()=>{selecao[grupo]=selecao[grupo].filter(id=>id!==i);salvar()}
      $('favoritos').append(btn)
    }
    const grupo=lista.filter(p=>segue(selecao,p)&&emExercicio(p,hoje))
    const area=document.createElement('div')
    resultados.replaceChildren(area)
    if(!grupo.length){
      area.textContent=$('favoritos').childElementCount?'Nenhuma agenda ativa na seleção.':'Adicione um órgão ou uma autoridade para começar.'
      return
    }
    area.innerHTML='<p class="consultando" role="status">Consultando suas agendas…</p>'
    acompanhamento(area,grupo).catch(()=>area.textContent='Não foi possível consultar as agendas. Tente novamente.')
  }
  exibir()
}
async function acompanhamento(area,grupo){
  const dados=await calendario(atual)
  const eventos=linhas(dados,atual).filter(([id,,inicio,fim,inteiro])=>
    grupo.some(p=>p.id===id)&&(inteiro?inicio.slice(0,10)>=hoje:(fim||inicio)>agora))
  eventos.sort((a,b)=>a[2].localeCompare(b[2]))
  const falha=grupo.some(p=>!dados[p.id]||dados[p.id].erro)
  area.innerHTML=`<h2>Agora e até o fim do mês</h2>${falha?'<p>Consulta incompleta para parte da seleção.</p>':''}
    <section>${eventos.length?'':'Sem próximos compromissos nos dados consultados.'}</section>
    <h2>7 dias anteriores</h2><article><span class="consultando" role="status">Calculando totais…</span></article>
    <details><summary>O que mudou neste mês</summary><div></div></details>`
  paginar(area.querySelector('section'),eventos,linha)
  const novidades=area.querySelector('details')
  novidades.addEventListener('toggle',()=>historico(novidades.querySelector('div'),grupo,atual),{once:true})
  const totais=await Promise.all(grupo.map(async p=>{
    const r=await semana(p.id,hoje,calendario,agora).catch(()=>null)
    return `<a class="person" href="${agenda(p.id,hoje)}">${rosto(p)}<span>${esc(p.nome)} · ${esc(p.sigla)}
      <small>${r?numero(r.total)+(r.total===1?' compromisso · ':' compromissos · ')+tempo(r.minutos)+' agendadas':'Sem sete dias completos neste vínculo'}</small></span></a>`
  }))
  area.querySelector('article').innerHTML=totais.join('')+'<p>Horas agendadas não medem jornada de trabalho.</p>'
}
async function iniciar(){
  $('relogio').textContent=agora.slice(11,16)+' · Brasília'
  const catalogo=await ler(base+'indice/catalogo.json')
  cobertura=catalogo.cobertura||[]
  pessoas=catalogo.pessoas
  lista=Object.values(pessoas).sort((a,b)=>a.nome.localeCompare(b.nome,'pt-BR'))
  orgaos=[...new Map(lista.map(p=>[p.orgao_id,p.orgao])).entries()].sort(ordenar)
  meses=[...new Set([...catalogo.meses,atual])].sort().reverse()
  if(secao!=='compromisso'){
    estado.classList.remove('inicial')
    estado.textContent=''
    painel.removeAttribute('aria-busy')
  }
  await ({buscar,mudancas,compromisso,'minha-agenda':favoritos})[secao]()
}
iniciar().catch(()=>{
  painel.removeAttribute('aria-busy')
  painel.querySelector('.esqueleto')?.remove()
  estado.classList.remove('inicial')
  estado.classList.add('falha')
  estado.innerHTML='Não foi possível abrir esta consulta. Confira o endereço ou tente novamente. <button>Tentar novamente</button>'
  estado.querySelector('button').onclick=()=>location.reload()
})
