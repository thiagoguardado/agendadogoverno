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
  let minutos = 0, ultimo = 0
  for (const e of intervalos) {
    const fim = Math.min(1440,minuto(e.fim))
    minutos += Math.max(0,fim-Math.max(ultimo,minuto(e.inicio)))
    ultimo = Math.max(ultimo,fim)
  }
  return {...p,eventos,compromissos,atuais,proximos,minutos:Math.round(minutos)}
}

// Considera apenas dias encerrados e já alcançados pela última coleta válida.
export function mensal(p, mes, agora) {
  const limite = [agora,p.coleta||''].sort()[0].slice(0,10)
  const fim = new Date(Date.parse(mes+'-01') + 32*86400000)
  fim.setUTCDate(0)
  let minutos=0, sem=0, uteis=0, dias=0
  const ids=new Set()
  if (!p.erro) for(let n=1;n<=fim.getUTCDate();n++){
    const data=mes+'-'+String(n).padStart(2,'0')
    if(!emExercicio(p,data) || data>=limite) continue
    const r=resumo(p,data,agora)
    dias++
    minutos+=r.minutos
    r.compromissos.forEach(e=>ids.add(e.id))
    const semana=new Date(data).getUTCDay()
    if(semana===0||semana===6||r.eventos.some(e=>e.tipo==='afastamento'&&e.diaInteiro)) continue
    uteis++
    if(!r.compromissos.length) sem++
  }
  return {...p,minutos,sem,uteis,dias,total:ids.size}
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
  const dias=[], ids=new Set()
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
    r.compromissos.forEach(e=>ids.add(e.id))
    dias.push({dia,minutos:r.minutos,total:r.compromissos.length})
  }
  return {dias,minutos,total:ids.size}
}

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
      dias:7,total:r.total,perfil:r.dias.find(d=>d.total)?.dia||fim})
  }
  return {itens,inicio,fim,excluidas:pessoas.length-itens.length}
}

// Empates têm o mesmo comprimento de barra. O nome só ordena a exibição.
export function destaques(itens){
  const elegiveis=itens.filter(p=>p.sigla!=='BCB'&&!p.erro&&p.dias>0)
  const ordenados=elegiveis.filter(p=>p.minutos>0)
    .sort((a,b)=>b.minutos-a.minutos||a.nome.localeCompare(b.nome,'pt-BR'))
  const grupo=ordenados.slice(0,3)
  const empate=ordenados.slice(3).filter(p=>p.minutos===grupo.at(-1).minutos).length
  return {grupo,empate,cobertas:elegiveis.length}
}

// Zero minutos pode significar que houve registros sem um intervalo calculável.
export function estadoSemHoras(total,eventos=[]){
  if(total)return 'Sem duração contabilizada'
  if(eventos.some(e=>e.tipo==='afastamento'))return 'Afastamento registrado'
  if(eventos.some(e=>e.tipo==='viagem'||e.tipo==='viagem-scdp'))return 'Viagem registrada'
  return 'Sem compromissos publicados'
}
