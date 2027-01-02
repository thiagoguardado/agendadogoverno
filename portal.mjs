import {brasilia} from './agenda.mjs?v=seo1'
// Navegação local usa base. Compartilhamentos usam o domínio público.
export const base=new URL('./',import.meta.url)
export const site='https://horapublica.com.br/'
export const api='https://horapublica.thiagoguardado.workers.dev/api/'
const amostra=new Set(["40732/1024955","14248/1022931","48778/1024856","48835/1023480","15618/1022962","48829/1021415","48470/1021233","15262/1020057","41986/1025219","48728/1024464","46227/1024888","46984/1024805","39560/1021331","48767/1026257","14309/1026244","15300/1025685"])
export function caminho(a,id){
  const chave=a+'/'+id
  return 'compromisso/'+(amostra.has(chave)?chave+'/':'?a='+a+'&id='+id)
}

export const vazio=()=>({versao:1,orgaos:[],autoridades:[]})
export function validar(dados,pessoas){
  const orgaos=new Set(Object.values(pessoas).map(p=>p.orgao_id))
  if(dados?.versao!==1 || Object.keys(dados).length!==3)throw Error()
  const selecao=vazio()
  for(const campo of ['orgaos','autoridades']){
    const lista=dados[campo]
    if(!Array.isArray(lista) || lista.length>Object.keys(pessoas).length ||
        !lista.every(i=>Number.isSafeInteger(i) && (campo==='orgaos'?orgaos.has(i):!!pessoas[i])))throw Error()
    selecao[campo]=[...new Set(lista)]
  }
  return selecao
}

const armazenamento='hora-publica:agenda:v1'
export function lerFavoritos(pessoas){
  const salvo=localStorage.getItem(armazenamento)
  return salvo?validar(JSON.parse(salvo),pessoas):vazio()
}
export function salvarFavoritos(selecao){
  if(selecao.orgaos.length+selecao.autoridades.length)localStorage.setItem(armazenamento,JSON.stringify(selecao))
  else localStorage.removeItem(armazenamento)
}

export function segue(selecao,p){
  return selecao.autoridades.includes(p.id)||selecao.orgaos.includes(p.orgao_id)
}

export function filtrar(linhas,pessoas,{de,ate,orgao,autoridade,tipo},combina=()=>true){
  return linhas.filter(([i,,inicio,,,classe,titulo])=>{
    const dia=inicio.slice(0,10)
    return (!de||dia>=de) && (!ate||dia<=ate) && (!orgao||pessoas[i]?.orgao_id===+orgao) &&
      (!autoridade||i===+autoridade) && (!tipo||tipo===classe) && combina(titulo)
  })
}

// Datas civis de Brasília. Aritmética em UTC evita depender do fuso do aparelho.
export function deslocar(dia,n){
  const d=new Date(dia+'T00:00:00Z')
  d.setUTCDate(d.getUTCDate()+n)
  return d.toISOString().slice(0,10)
}
export function periodoBusca(de,ate,hoje){
  const inicio='2022-10-09'
  if(!ate)ate=de?deslocar(de,29):hoje
  if(!de)de=deslocar(ate,-29)
  if(de<inicio)de=inicio
  if(de>ate)throw Error('A data inicial precisa vir antes da final.')
  const limite=new Date(ate+'T00:00:00Z')
  limite.setUTCMonth(limite.getUTCMonth()-2,1)
  const corte=limite.toISOString().slice(0,10)
  return {de:de<corte?corte:de,ate,anterior:de<corte?deslocar(corte,-1):null}
}

// A reserva nunca substitui outro mês nem transforma uma falha em agenda vazia.
export async function comReserva(mes,consultar){
  const id='reserva-'+mes
  try{
    const dados=await consultar()
    document.getElementById(id)?.remove()
    return dados
  }catch(erro){
    if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(mes))throw erro
    const r=await fetch(base+'indice/reserva-'+mes+'.json',{signal:AbortSignal.timeout(8000)})
    if(!r.ok)throw erro
    const dados=await r.json()
    const ultima=Object.values(dados).map(p=>p.coleta).filter(Boolean).sort().at(-1)
    if(!ultima||!Number.isFinite(Date.parse(ultima)))throw erro
    const aviso=document.getElementById(id)||document.createElement('aside')
    aviso.id=id
    aviso.className='reserva'
    aviso.setAttribute('role','status')
    aviso.textContent='Cópia de '+mes.split('-').reverse().join('/')+' · Última coleta em '+new Date(ultima).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'})+' (Brasília). A agenda pode ter mudado.'
    document.querySelector('header').after(aviso)
    return dados
  }
}

// Só dados públicos. O navegador separa os ambientes pela origem.
// Um bloqueio por chave evita repetir o pedido ao abrir duas abas juntas.
const emCurso=new Map()
function reutilizar(tipo,chave,carregar){
  const nome='horapublica-v1-'+tipo
  const id=nome+'/'+chave
  if(emCurso.has(id))return emCurso.get(id)
  const duracao=tipo==='ficha'?600000:intervalo(economia(),false)
  const limite=tipo==='ficha'?60:3
  async function ler(){
    const inicio=Date.now()
    let cache
    const url=new URL('./_cache/'+id,base).href
    try{
      cache=await globalThis.caches.open(nome)
      const r=await cache.match(url)
      if(r){
        const expira=Number(r.headers.get('X-Expira'))
        if(expira>inicio&&expira<=inicio+duracao)return {dados:await r.json(),expira}
        await cache.delete(url)
      }
    }catch{} // Armazenamento bloqueado ou indisponível.
    const {dados,validade}=await carregar()
    const expira=Math.min(inicio+duracao,validade??Infinity)
    if(cache)try{
      await cache.put(url,Response.json(dados,{headers:{'X-Expira':String(expira)}}))
      const chaves=await cache.keys()
      await Promise.all(chaves.slice(0,Math.max(0,chaves.length-limite)).map(k=>cache.delete(k)))
    }catch{} // Sem espaço, a consulta continua válida nesta página.
    return {dados,expira}
  }
  async function obter(){
    let iniciou=false
    try{
      return await navigator.locks.request(id,()=>{iniciou=true;return ler()})
    }catch(erro){
      if(iniciou)throw erro
      return ler()
    }
  }
  const pedido=obter().finally(()=>emCurso.delete(id))
  emCurso.set(id,pedido)
  return pedido
}

export async function consultarFicha(chave){
  if(!/^[1-9]\d{0,8}\/[1-9]\d{0,9}$/.test(chave))throw Error()
  return reutilizar('ficha',chave,async()=>{
    const r=await fetch(api+'compromissos/'+chave+'.json',{signal:AbortSignal.timeout(12000)})
    if(!conferirLimite(r).ok)throw Error()
    const ficha=await r.json()
    if(!Array.isArray(ficha.participantes))throw Error()
    return {dados:ficha}
  })
}

// O fluxo público registra o instante da consulta, nunca a hora de abertura.
const instantaneo=0
export async function agendaPublica(mes,consultar,instante=instantaneo){
  const agora=Date.now()
  const validade=instante+300000
  if(instante<=agora&&agora<validade&&mes===brasilia(new Date(instante)).slice(0,7)){
    try{
      const r=await fetch(base+'indice/atual.json?v='+instante,{signal:AbortSignal.timeout(3500)})
      if(!r.ok)throw Error()
      const copia=await r.json()
      if(copia.instante===instante&&copia.mes===mes&&Date.now()<validade&&
         Object.keys(copia.dados).length&&Object.values(copia.dados).every(p=>Array.isArray(p.eventos)))
        return {dados:copia.dados,validade}
    }catch{} // A publicação do site e a do arquivo podem chegar em momentos diferentes.
  }
  return {dados:await consultar(mes)}
}

// O Worker devolve o próprio arquivo estático para meses encerrados.
// O CORS do arquivo só permite a origem oficial. Prévias continuam na API.
export function criarConsultaMensal(consultar,origem=base.origin,relogio=()=>new Date()){
  const recentes=new Map()
  return mes=>{
    const agora=relogio()
    const arquivo=origem===new URL(site).origin&&/^20\d\d-(0[1-9]|1[0-2])$/.test(mes)&&mes<brasilia(agora).slice(0,7)
    const salvo=recentes.get(mes)
    if(salvo&&salvo.arquivo===arquivo&&+agora<salvo.expira)return salvo.pedido
    const entrada={arquivo,expira:+agora+(arquivo?3600000:intervalo(economia(),false))}
    entrada.pedido=comReserva(mes,async()=>{
      if(!arquivo){
        const {dados,expira}=await reutilizar('agenda',mes,()=>agendaPublica(mes,consultar))
        entrada.expira=Math.min(entrada.expira,expira)
        return dados
      }
      const resposta=await fetch(new URL('../'+mes+'.json',api),{signal:AbortSignal.timeout(10000)})
      if(!resposta.ok)throw Error()
      return resposta.json()
    }).catch(erro=>{
      if(recentes.get(mes)===entrada)recentes.delete(mes)
      throw erro
    })
    recentes.delete(mes)
    if(recentes.size>=3)recentes.delete(recentes.keys().next().value)
    recentes.set(mes,entrada)
    return entrada.pedido
  }
}

// O sinal público só contém a faixa diária e os meses arquivados.
let sinal={},tentativa=0,limitadoAte=0
export function faixa(s,agora=Date.now()){
  return s?.dia===new Date(agora).toISOString().slice(0,10)&&[50,75,90].includes(s.nivel)?s.nivel:0
}
export const economia=()=>Date.now()<limitadoAte?90:faixa(sinal)
function avisoEconomia(){
  const id='economia'
  if(economia()<90){document.getElementById(id)?.remove();return}
  if(document.getElementById(id))return
  const aviso=document.createElement('aside')
  aviso.id=id
  aviso.className='reserva'
  aviso.setAttribute('role','status')
  aviso.textContent='Atualização automática pausada para economizar consultas. Confira o horário da coleta.'
  document.querySelector('header')?.after(aviso)
}
export function conferirLimite(r){
  if(r.status===429||r.status===503){
    limitadoAte=Date.now()+900000
    if(typeof document!=='undefined'&&document.createElement)avisoEconomia()
  }
  return r
}
const oficial=base.origin===new URL(site).origin
export async function atualizarFaixa(){
  if(!oficial||Date.now()-tentativa<300000)return
  tentativa=Date.now()
  try{
    const r=await fetch(new URL('../economia.json',api),{signal:AbortSignal.timeout(4000)})
    if(r.ok)sinal=await r.json()
    avisoEconomia()
  }catch{} // A ausência de métricas não impede a consulta.
}
if(typeof document!=='undefined')atualizarFaixa()

export async function indice(nome){
  // O arquivo do Pages permanece como reserva se a distribuição estática falhar.
  if(oficial&&/^(nomes-)?20\d\d-\d\d$|^a\d+$/.test(nome)){
    try{
      const r=await fetch(new URL('../indice/'+nome+'.json',api),{signal:AbortSignal.timeout(6000)})
      if(r.ok)return await r.json()
    }catch{}
  }
  const r=await fetch(base+'indice/'+nome+'.json',{signal:AbortSignal.timeout(12000)})
  if(!r.ok)throw Error()
  return r.json()
}

export async function historicoPublico(mes,id,consultar){
  if(oficial&&sinal?.meses?.includes(mes)&&mes<brasilia().slice(0,7)){
    const rota=mes+(id?'/'+id:'')
    try{
      const r=await fetch(new URL('../mudancas/'+rota+'.json',api),{signal:AbortSignal.timeout(5000)})
      if(r.ok){
        const h=await r.json()
        if(h.mes===mes&&(id?h.id===Number(id)&&Array.isArray(h.itens):h.agendas))return h
      }
    }catch{}
  }
  return consultar()
}

export function intervalo(nivel,inativo){
  return (nivel>=75||inativo?15:nivel>=50?10:5)*60000
}

// A compilação só registra caminhos para os quais existe HTML estático.
const rotasPublicas={"estatisticas":"estatisticas/","40732":"autoridade/alexandre-rocha-santos-padilha-40732/","orgao/ms":"orgao/ministerio-da-saude-563/","14248":"autoridade/alexandre-silveira-de-oliveira-14248/","orgao/mme":"orgao/ministerio-de-minas-e-energia-661/","48778":"autoridade/andre-carlos-alves-de-paula-filho-48778/","orgao/mapa":"orgao/ministerio-da-agricultura-e-pecuaria-1419/","48835":"autoridade/antonio-vladimir-moura-lima-48835/","orgao/mcid":"orgao/ministerio-das-cidades-1395/","15618":"autoridade/antonio-waldez-goes-da-silva-15618/","orgao/midr":"orgao/ministerio-da-integracao-e-do-desenvolvimento-regional-1393/","48829":"autoridade/bruno-moretti-48829/","orgao/mpo":"orgao/ministerio-do-planejamento-e-orcamento-1401/","48470":"autoridade/dario-carnevalli-durigan-48470/","orgao/mf":"orgao/ministerio-da-fazenda-1384/","15262":"autoridade/esther-dweck-15262/","orgao/mgisp":"orgao/ministerio-da-gestao-e-da-inovacao-em-servicos-publicos-1391/","41986":"autoridade/frederico-de-siqueira-filho-41986/","orgao/mcom":"orgao/ministerio-das-comunicacoes-860/","48728":"autoridade/george-andre-palermo-santoro-48728/","orgao/mt":"orgao/ministerio-dos-transportes-1411/","46227":"autoridade/guilherme-castro-boulos-46227/","orgao/sg":"orgao/secretaria-geral-da-presidencia-da-republica-1372/","46984":"autoridade/gustavo-costa-feliciano-46984/","orgao/mtur":"orgao/ministerio-do-turismo-714/","39560":"autoridade/gabriel-muricca-galipolo-39560/","orgao/bcb":"orgao/banco-central-do-brasil-521/","48767":"autoridade/joao-paulo-ribeiro-capobianco-48767/","orgao/mma":"orgao/ministerio-do-meio-ambiente-647/","14309":"autoridade/jose-mucio-monteiro-filho-14309/","orgao/md":"orgao/ministerio-da-defesa-679/","49011":"autoridade/jose-nobre-guimaraes-49011/","orgao/sri-pr":"orgao/secretaria-de-relacoes-institucionais-da-presidencia-da-republica-1387/","15300":"autoridade/jose-wellington-barroso-de-araujo-dias-15300/","orgao/mds":"orgao/ministerio-do-desenvolvimento-e-assistencia-social-familia-e-combate-a-fome-1389/","48758":"autoridade/leonardo-osvaldo-barchini-rosa-48758/","orgao/mec":"orgao/ministerio-da-educacao-549/","49479":"autoridade/luiz-henrique-eloy-amado-49479/","orgao/mpi":"orgao/ministerio-dos-povos-indigenas-1397/","17900":"autoridade/luiz-marinho-17900/","orgao/mte":"orgao/ministerio-do-trabalho-e-emprego-1421/","48764":"autoridade/marcio-fernando-elias-rosa-48764/","orgao/mdic":"orgao/ministerio-do-desenvolvimento-industria-comercio-e-servicos-1399/","20834":"autoridade/marcos-antonio-amaro-dos-santos-20834/","orgao/gsi-pr":"orgao/gabinete-de-seguranca-institucional-da-presidencia-da-republica-512/","18342":"autoridade/mauro-luiz-iecker-vieira-18342/","orgao/mre":"orgao/ministerio-das-relacoes-exteriores-560/","48838":"autoridade/miriam-belchior-48838/","orgao/cc-pr":"orgao/casa-civil-da-presidencia-da-republica-659/","48722":"autoridade/paulo-henrique-perna-cordeiro-48722/","orgao/mesp":"orgao/ministerio-do-esporte-1403/","49427":"autoridade/paulo-henrique-rodrigues-pereira-49427/","orgao/memp":"orgao/ministerio-do-empreendedorismo-da-microempresa-e-da-empresa-de-pequeno-porte-1429/","48658":"autoridade/rachel-barros-de-oliveira-48658/","orgao/mir":"orgao/ministerio-da-igualdade-racial-1405/","48655":"autoridade/rivetla-edipo-araujo-cruz-48655/","orgao/mpa":"orgao/ministerio-da-pesca-e-aquicultura-1413/","39729":"autoridade/sidonio-cardoso-palmeira-39729/","orgao/secom":"orgao/secretaria-de-comunicacao-social-da-presidencia-da-republica-1381/","48773":"autoridade/tome-barros-monteiro-da-franca-48773/","orgao/mpor":"orgao/ministerio-de-portos-e-aeroportos-1415/","14232":"autoridade/vinicius-marques-de-carvalho-14232/","orgao/cgu":"orgao/controladoria-geral-da-uniao-832/","47231":"autoridade/wellington-cesar-lima-e-silva-47231/","orgao/mjsp":"orgao/ministerio-da-justica-e-seguranca-publica-856/","42176":"autoridade/wolney-queiroz-maciel-42176/","orgao/mps":"orgao/ministerio-da-previdencia-social-1417/","48876":"autoridade/fernanda-machiaveli-morao-de-oliveira-48876/","orgao/mda":"orgao/ministerio-do-desenvolvimento-agrario-e-agricultura-familiar-1407/","14418":"autoridade/luciana-barbosa-de-oliveira-santos-14418/","orgao/mcti":"orgao/ministerio-da-ciencia-tecnologia-e-inovacao-862/","42329":"autoridade/marcia-helena-carvalho-lopes-42329/","orgao/mmulheres":"orgao/ministerio-das-mulheres-1424/","16097":"autoridade/margareth-menezes-da-purificacao-16097/","orgao/minc":"orgao/ministerio-da-cultura-1409/","48660":"autoridade/janine-mello-dos-santos-48660/","orgao/mdhc":"orgao/ministerio-dos-direitos-humanos-e-da-cidadania-1386/","14380":"autoridade/nisia-veronica-trindade-lima-14380/","11017":"autoridade/marcelo-antonio-cartaxo-queiroga-lopes-11017/","1663":"autoridade/adolfo-sachsida-1663/","20027":"autoridade/carlos-henrique-baqueta-favaro-20027/","15563":"autoridade/jader-fontenelle-barbalho-filho-15563/","17565":"autoridade/simone-nassar-tebet-rocha-17565/","14641":"autoridade/fernando-haddad-14641/","14349":"autoridade/jose-juscelino-dos-santos-rezende-filho-14349/","216":"autoridade/fabio-salustino-mesquita-de-faria-216/","16731":"autoridade/jose-renan-vasconcelos-calheiros-filho-16731/","14665":"autoridade/marcio-costa-macedo-14665/","2688":"autoridade/luiz-eduardo-ramos-baptista-pereira-2688/","23660":"autoridade/celso-sabino-de-oliveira-23660/","14578":"autoridade/daniela-mote-de-souza-carneiro-14578/","4371":"autoridade/carlos-alberto-gomes-de-brito-4371/","14450":"autoridade/maria-osmarina-marina-da-silva-vaz-de-lima-14450/","2038":"autoridade/joaquim-alvaro-pereira-leite-2038/","1133":"autoridade/paulo-sergio-nogueira-de-oliveira-1133/","40722":"autoridade/gleisi-helena-hoffmann-40722/","15018":"autoridade/alexandre-rocha-santos-padilha-15018/","14228":"autoridade/camilo-sobreira-de-santana-14228/","5389":"autoridade/victor-godoy-veiga-5389/","21599":"autoridade/sonia-bone-de-sousa-silva-santos-21599/","16352":"autoridade/geraldo-jose-rodrigues-alckmin-filho-16352/","20602":"autoridade/ricardo-garcia-cappelli-20602/","14420":"autoridade/marco-edson-goncalves-dias-14420/","4082":"autoridade/augusto-heleno-ribeiro-pereira-4082/","14260":"autoridade/rui-costa-14260/","349":"autoridade/ciro-nogueira-lima-filho-349/","25883":"autoridade/andre-luiz-carvalho-ribeiro-25883/","15692":"autoridade/ana-beatriz-moser-15692/","49140":"autoridade/francisco-tadeu-barbosa-de-alencar-49140/","28006":"autoridade/marcio-luiz-franca-gomes-28006/","15917":"autoridade/anielle-francisco-da-silva-15917/","16683":"autoridade/andre-carlos-alves-de-paula-filho-16683/","37743":"autoridade/paulo-roberto-severo-pimenta-37743/","34895":"autoridade/laercio-portela-delgado-34895/","14617":"autoridade/paulo-roberto-severo-pimenta-14617/","25326":"autoridade/silvio-serafim-costa-filho-25326/","17320":"autoridade/marcio-luiz-franca-gomes-17320/","1202":"autoridade/wagner-de-campos-rosario-1202/","47163":"autoridade/manoel-carlos-de-almeida-neto-47163/","31008":"autoridade/enrique-ricardo-lewandowski-31008/","14229":"autoridade/flavio-dino-de-castro-e-costa-14229/","773":"autoridade/anderson-gustavo-torres-773/","20949":"autoridade/carlos-roberto-lupi-20949/","16994":"autoridade/luiz-paulo-teixeira-ferreira-16994/","3864":"autoridade/paulo-cesar-rezende-de-carvalho-alvim-3864/","18302":"autoridade/aparecida-goncalves-18302/","37714":"autoridade/macae-maria-evaristo-dos-santos-37714/","15401":"autoridade/silvio-luiz-de-almeida-15401/"}
const arquivos=new Set(["40732","14248","48778","48835","15618","48829","48470","15262","41986","48728","46227","46984","39560","48767","14309","49011","15300","48758","49479","17900","48764","20834","18342","48838","48722","49427","48658","48655","39729","48773","14232","47231","42176","48876","14418","42329","16097","48660","14380","11017","1663","20027","15563","17565","14641","14349","216","16731","14665","2688","23660","14578","4371","14450","2038","1133","40722","15018","14228","5389","21599","16352","20602","14420","4082","14260","349","25883","15692","49140","28006","15917","16683","37743","34895","14617","25326","17320","1202","47163","31008","14229","773","20949","16994","3864","18302","37714","15401","orgao/bcb","orgao/cc-pr","orgao/cgu","orgao/gsi-pr","orgao/mapa","orgao/mcid","orgao/mcom","orgao/mcti","orgao/md","orgao/mda","orgao/mdhc","orgao/mdic","orgao/mds","orgao/mec","orgao/memp","orgao/mesp","orgao/mf","orgao/mgisp","orgao/midr","orgao/minc","orgao/mir","orgao/mjsp","orgao/mma","orgao/mme","orgao/mmulheres","orgao/mpa","orgao/mpi","orgao/mpo","orgao/mpor","orgao/mps","orgao/mre","orgao/ms","orgao/mt","orgao/mte","orgao/mtur","orgao/secom","orgao/sg","orgao/sri-pr"])
export const temArquivo=chave=>arquivos.has(chave)
const porCaminho=new Map()
for(const [chave,caminho] of Object.entries(rotasPublicas)){
  porCaminho.set(base.pathname+caminho,'#'+chave)
  if(chave!=='estatisticas')porCaminho.set(base.pathname+caminho+'estatisticas/','#'+chave+'/estatisticas')
}
export function rotaDoCaminho(caminho){
  return porCaminho.get(caminho)
}
export function rotaAtual(){
  return location.hash||rotaDoCaminho(location.pathname)||''
}

export function enderecoRota(chave,data='',raiz=base){
  const id=chave.replace(/\/estatisticas$/,'')
  const estatistica=id!==chave
  const caminho=Object.hasOwn(rotasPublicas,id)?rotasPublicas[id]:null
  const url=new URL(caminho?caminho+(estatistica?'estatisticas/':''):'',raiz)
  if(!caminho&&chave!=='inicio')url.hash=chave
  if(data)url.searchParams.set('data',data)
  return url.href
}
