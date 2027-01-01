const formatoBR = new Intl.NumberFormat('pt-BR')
export const numero = n => formatoBR.format(n)
export function tempo(minutos) {
  const horas = Math.floor(minutos / 60)
  const resto = String(minutos % 60).padStart(2, '0')
  return horas < 100 ? horas+'h'+resto : numero(horas)+' h '+resto+' min'
}

export function brasilia(agora = new Date()) {
  const partes = new Intl.DateTimeFormat('sv-SE', {
    timeZone:'America/Sao_Paulo', dateStyle:'short', timeStyle:'medium'
  }).format(agora)
  return partes.replace(' ','T')
}

// Datas locais da CGU. O sufixo Z evita depender do fuso do navegador.
const instante = s => Date.parse(s.slice(0,19)+'Z')
export function duracaoExtensa(e) {
  return e.id.startsWith('compromisso-') && !e.diaInteiro && !!e.fim &&
    instante(e.fim)-instante(e.inicio) >= 86400000
}

export function resumo(p, dia, agora) {
  const eventos = p.eventos.filter(e => e.tipo !== 'donativo' &&
    (e.inicio.startsWith(dia) || (e.inicio < dia && e.fim > dia+'T00:00:00' && !duracaoExtensa(e))))
  const compromissos = eventos.filter(e => e.id.startsWith('compromisso-'))
  const horarios = compromissos.filter(e => !e.diaInteiro && !duracaoExtensa(e))
  const intervalos = horarios.filter(e => e.fim > e.inicio)
  const atuais = intervalos.filter(e => e.inicio <= agora && agora < e.fim && dia === agora.slice(0,10))
  const proximos = horarios.filter(e => e.inicio > agora)
  // União dos intervalos, limitada ao dia selecionado.
  const base = Date.parse(dia)
  const minuto = s => (instante(s)-base)/60000
  const faixas=[]
  let minutos = 0, ultimo = 0
  for (const e of intervalos.sort((a,b)=>instante(a.inicio)-instante(b.inicio))) {
    const fim = Math.min(1440,minuto(e.fim))
    const inicio=Math.max(0,minuto(e.inicio))
    if(fim<=inicio)continue
    if(faixas.length && inicio<=ultimo)faixas.at(-1)[1]=Math.max(ultimo,fim)
    else faixas.push([inicio,fim])
    minutos += Math.max(0,fim-Math.max(ultimo,inicio))
    ultimo = Math.max(ultimo,fim)
  }
  return {...p,eventos,compromissos,atuais,proximos,faixas,minutos:Math.round(minutos)}
}

// Considera apenas dias encerrados e já alcançados pela última coleta válida.
// Conta cada compromisso uma vez por vínculo, mesmo quando atravessa a meia-noite.
function distribuicao(n){
  const ids=new Set(), inicios=Array(n).fill(0), tipos=Object.create(null)
  function registrar(eventos,data,i){
    for(const e of eventos){
      if(ids.has(e.id))continue
      ids.add(e.id)
      const tipo=e.tipo||'outro'
      tipos[tipo]=(tipos[tipo]||0)+1
      if(e.inicio.startsWith(data))inicios[i]++
    }
  }
  return {registrar,resultado:()=>({total:ids.size,inicios,tipos})}
}

export function mensal(p, mes, agora) {
  const limite = [agora,p.coleta||''].sort()[0].slice(0,10)
  const fim = new Date(Date.parse(mes+'-01') + 32*86400000)
  fim.setUTCDate(0)
  let minutos=0, sem=0, uteis=0, dias=0
  const serie=Array(fim.getUTCDate()).fill(null)
  const dist=distribuicao(serie.length)
  if (!p.erro) for(let n=1;n<=fim.getUTCDate();n++){
    const data=mes+'-'+String(n).padStart(2,'0')
    if(!emExercicio(p,data) || data>=limite) continue
    const r=resumo(p,data,agora)
    serie[n-1]=r.minutos
    dias++
    minutos+=r.minutos
    dist.registrar(r.compromissos,data,n-1)
    const semana=new Date(data).getUTCDay()
    if(semana===0||semana===6||r.eventos.some(e=>e.tipo==='afastamento'&&e.diaInteiro)) continue
    uteis++
    if(!r.compromissos.length) sem++
  }
  return {...p,minutos,sem,uteis,dias,serie,...dist.resultado()}
}

export const emExercicio = (p,dia) =>
  dia >= '2022-10-09' && dia >= p.inicio && (!p.fim || dia <= p.fim)

export function diaDoPerfil(p,dia) {
  if(emExercicio(p,dia)) return dia
  const mes=dia.slice(0,7)
  const evento=p.eventos.find(e=>e.id.startsWith('compromisso-') &&
    e.inicio.startsWith(mes) && emExercicio(p,e.inicio.slice(0,10)))
  return evento?.inicio.slice(0,10) || [p.inicio,mes+'-01','2022-10-09'].sort().at(-1)
}

export function csvMudancas(id,itens){
  const colunas=['autoridade_id','evento','observado_brasilia','acao','campos',
    'inicio_anterior','fim_anterior','dia_inteiro_anterior','inicio_atual','fim_atual','dia_inteiro_atual']
  const periodo=e=>e?[e.inicio,e.fim,e.diaInteiro]:['','','']
  const linhas=itens.map(m=>[id,m.evento,m.observado,m.acao,m.campos.join(', '),
    ...periodo(m.antes),...periodo(m.depois)])
  const celula=valor=>{
    const texto=String(valor??'').replace(/^([\s]*[=+@-])/,"'$1")
    return '"'+texto.replaceAll('"','""')+'"'
  }
  return '\uFEFF'+[colunas,...linhas].map(r=>r.map(celula).join(';')).join('\r\n')
}

// Sete dias completos anteriores à seleção. O vínculo e a cobertura são verificados dia a dia.
export async function semana(id,data,consultar,agora=brasilia()){
  const dias=[], dist=distribuicao(7)
  let mes, pessoa, minutos=0
  for(let n=7;n>0;n--){
    const dia=anterior(data,n)
    if(mes!==dia.slice(0,7)){
      mes=dia.slice(0,7)
      pessoa=(await consultar(mes))[id]
    }
    if(!pessoa || pessoa.erro || !Number.isFinite(Date.parse(pessoa.coleta)) || !emExercicio(pessoa,dia) ||
       dia>=agora.slice(0,10) || dia>=pessoa.coleta.slice(0,10)) return null
    const r=resumo(pessoa,dia,agora)
    minutos+=r.minutos
    dist.registrar(r.compromissos,dia,dias.length)
    dias.push({dia,minutos:r.minutos,total:r.compromissos.length})
  }
  return {dias,minutos,...dist.resultado()}
}

const diasSemana=['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado']
export const diaSemana=data=>diasSemana[new Date(data).getUTCDay()]

export const anterior=(data,n)=>new Date(Date.parse(data)-n*86400000).toISOString().slice(0,10)

export async function compararSemana(data,consultar,agora=brasilia()){
  const inicio=anterior(data,7), fim=anterior(data,1)
  if(inicio<'2022-10-09'||fim>=agora.slice(0,10))return null
  const meses=new Map()
  for(const chave of new Set([inicio.slice(0,7),fim.slice(0,7)])){
    meses.set(chave,await consultar(chave))
  }
  const pessoas=Object.values(meses.get(fim.slice(0,7))).filter(p=>emExercicio(p,fim))
  const itens=[]
  for(const p of pessoas){
    const r=await semana(p.id,data,m=>meses.get(m),agora)
    if(r)itens.push({id:p.id,nome:p.nome,orgao:p.orgao,sigla:p.sigla,minutos:r.minutos,
      dias:7,inicios:r.inicios,tipos:r.tipos,serie:r.dias.map(d=>d.minutos),total:r.total,perfil:r.dias.find(d=>d.total)?.dia||fim})
  }
  return {itens,inicio,fim,excluidas:pessoas.length-itens.length}
}

// O nome só desempata a ordem de exibição.
export function destaques(itens){
  const elegiveis=itens.filter(p=>p.sigla!=='BCB'&&!p.erro&&p.dias>0)
  const ordenados=elegiveis.filter(p=>p.minutos>0)
    .sort((a,b)=>b.minutos-a.minutos||a.nome.localeCompare(b.nome,'pt-BR'))
  const grupo=ordenados.slice(0,3)
  return {grupo,cobertas:elegiveis.length}
}

// Zero minutos pode significar que houve registros sem um intervalo calculável.
export function estadoSemHoras(total,eventos=[]){
  if(total)return 'Sem duração contabilizada'
  if(eventos.some(e=>e.tipo==='afastamento'))return 'Afastamento registrado'
  if(eventos.some(e=>e.tipo==='viagem'||e.tipo==='viagem-scdp'))return 'Viagem registrada'
  return 'Sem compromissos publicados'
}

// Geometria comum ao portal e à imagem compartilhada, em unidades de 240 × 24.
export const escala = itens => Math.max(1,...itens.map(p=>Math.max(0,...(p.serie||[]))))

export function tracos(p,maximo){
  const retas=[]
  if(p.faixas){
    if(!p.faixas.length)return retas
    retas.push([0,10,240,4,'#dfedeb'])
    for(const [a,b] of p.faixas)retas.push([a/6,8,Math.max(1,(b-a)/6),8,'#349a88'])
    if(p.marcaAgora!=null)retas.push([Math.min(238,p.marcaAgora/6),3,2,18,'#e9a523'])
  }else if(p.serie){
    const pico=Math.max(...p.serie), passo=240/p.serie.length
    p.serie.forEach((v,i)=>{
      if(v==null)return
      const altura=v?Math.max(3,24*v/maximo):2
      retas.push([i*passo+passo*.12,24-altura,passo*.76,altura,
        !v?'#d7e5e5':v===pico?'#268879':'#85bfb4'])
    })
  }
  return retas
}
