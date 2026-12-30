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
