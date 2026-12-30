import {brasilia,emExercicio,resumo,duracaoExtensa} from './agenda.mjs'

const dataBR=s=>s.split('-').reverse().join('/')
const curta=s=>dataBR(s).slice(0,5)
const tempo=m=>Math.floor(m/60)+'h'+String(m%60).padStart(2,'0')
const quantidade=n=>n+(n===1?' compromisso':' compromissos')
const titulo=e=>e.titulo.replace(/^(Reunião|Evento|Audiência)\s+-\s+/i,'').trim() || e.titulo || 'Compromisso'
const site='https://thiagoguardado.github.io/agendadogoverno/'
const link=(id,dia,semana=false)=>site+'?data='+dia+(semana?'&semana=1':'')+'#'+id

// Janela cronológica. Perto do fim do dia, completar com os itens anteriores.
export function recorte(compromissos,data,agora,story){
  const limite=story?6:3
  const hoje=agora.slice(0,10)
  const horario=e=>!e.diaInteiro && !duracaoExtensa(e)
  let inicio=0
  if(data<hoje) inicio=compromissos.length
  if(data===hoje){
    inicio=compromissos.findIndex(e=>horario(e) && e.inicio<=agora && agora<e.fim)
    if(inicio<0) inicio=compromissos.findIndex(e=>horario(e) && e.inicio>=agora)
    if(inicio<0) inicio=compromissos.length
  }
  const antes=Math.max(0,Math.min(inicio,compromissos.length-limite))
  const eventos=compromissos.slice(antes,antes+limite)
  return {eventos,antes,depois:compromissos.length-antes-eventos.length}
}

// Sete dias completos anteriores à seleção. O vínculo e a cobertura são verificados dia a dia.
export async function semana(id,data,consultar,agora=brasilia()){
  const dias=[], ids=new Set()
  let mes, pessoa, minutos=0
  for(let n=7;n>0;n--){
    const dia=new Date(Date.parse(data)-n*86400000).toISOString().slice(0,10)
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

async function imagem(src){
  const img=new Image()
  img.src=new URL(src,import.meta.url).href
  await img.decode()
  return img
}

function desenhar({p,data,periodo,dias,total,minutos,eventos,hora,destaque,story,antes,depois,gerado},marca,cidade){
  const canvas=document.createElement('canvas')
  canvas.width=1080
  canvas.height=story?1920:1350
  const c=canvas.getContext('2d')
  const azul='#103746', verde='#007965', menta='#43dfb0', ouro='#ffcc58', cinza='#496774'
  function caixa(x,y,w,h,cor,r=0){
    c.fillStyle=cor
    c.beginPath()
    if(r && c.roundRect)c.roundRect(x,y,w,h,r)
    else c.rect(x,y,w,h)
    c.fill()
  }
  function texto(s,x,y,tam,cor=azul,peso=700,fonte='DM',max=960){
    c.fillStyle=cor
    c.font=peso+' '+tam+'px '+fonte
    c.fillText(s,x,y,max)
  }
  function linhas(s,x,y,w,tam,max,cor=azul,peso=700,fonte='DM'){
    c.font=peso+' '+tam+'px '+fonte
    let linha='', i=0
    for(const palavra of s.trim().split(/\s+/)){
      const proxima=linha?linha+' '+palavra:palavra
      if(c.measureText(proxima).width>w && linha){
        if(i===max-1){linha+='…';break}
        texto(linha,x,y+i*tam*1.18,tam,cor,peso,fonte,w)
        linha=palavra
        i++
      }else linha=proxima
    }
    texto(linha,x,y+i*tam*1.18,tam,cor,peso,fonte,w)
  }

  caixa(0,0,1080,canvas.height,azul)
  const ampliar=story && !dias && !destaque && total>3
  if(story)c.translate(0,ampliar?100:185)
  c.drawImage(cidade,443,146,715,260)
  c.drawImage(marca,42,34,82,82)
  texto('Agenda do Governo',134,89,39,'white',800,'Jakarta')
  texto(dias?'7 DIAS':destaque?'EM DESTAQUE':'AGENDA DO DIA',688,84,28,menta,800,'DM',330)
  caixa(60,144,49,7,ouro,3)
  texto(periodo,128,158,34,ouro)
  linhas(p.nome,60,234,721,54,2,'white',800,'Jakarta')
  texto(p.sigla,62,354,33,menta,700,'DM',460)

  const extra=ampliar?335:story?190:0
  caixa(36,395,1008,670+extra,'#f8fbfb',36)
  texto(String(total),90,506,89,azul,800,'Jakarta',350)
  texto((total===1?'compromisso':'compromissos')+(destaque?' no dia':''),92,553,33,cinza,700,'DM',390)
  caixa(496,447,3,105,'#d6e5e6')
  texto(tempo(minutos),561,506,83,verde,800,'Jakarta',423)
  texto(destaque?'horas agendadas no dia':'horas agendadas',565,553,33,cinza,700,'DM',420)
  caixa(90,590,900,3,'#d6e5e6')
  if(dias){
    texto('Horas agendadas por dia',90,658,38,azul,800,'Jakarta')
    const max=Math.max(1,...dias.map(d=>d.minutos))
    dias.forEach(({dia,minutos},i)=>{
      const x=92+i*130
      const h=Math.round((199+extra)*minutos/max)
      const base=952+extra
      caixa(x,base-h-5,103,h+5,minutos?verde:'#c4d7da',12)
      texto(tempo(minutos),x,base-h-23,30,minutos?verde:cinza,750,'DM',110)
      texto(curta(dia),x+8,base+50,30,cinza)
    })
  }else if(destaque){
    texto('COMPROMISSO EM DESTAQUE',90,664,30,verde)
    texto(hora(eventos[0]),90,747,55,azul,800,'Jakarta',890)
    linhas(titulo(eventos[0]),90,823,892,story?55:45,story?6:4)
  }else{
    texto('Na agenda',90,655,37,azul,800,'Jakarta')
    if(antes){
      c.textAlign='right'
      texto('•••  '+antes+' antes',986,655,30,verde)
      c.textAlign='left'
    }
    if(!total) linhas('Sem compromissos publicados para esta data até a coleta.',90,760,855,46,3,cinza)
    const rodape=1065+extra
    const passo=Math.min(story?180:118,(rodape-687-(depois?53:15))/Math.max(1,eventos.length))
    const maxLinhas=Math.min(story?4:2,Math.floor((passo-12)/(35*1.18)))
    eventos.forEach((e,i)=>{
      const y=721+i*passo
      caixa(90,y-27,10,Math.min(64,passo-26),menta,5)
      texto(e.diaInteiro?'Dia inteiro':(e.inicio.slice(0,10)===data?e.inicio.slice(11,16):curta(e.inicio.slice(0,10))),117,y,33,verde,750,'DM',150)
      linhas(titulo(e),288,y,695,35,maxLinhas)
    })
    if(depois) texto(depois+' depois  •••',90,rodape-27,30,verde)
  }
  c.translate(0,extra)
  texto('Confira outras agendas em',60,1144,33,menta,650)
  texto('abre.ai/agendagov',60,1215,56,'white',800,'Jakarta')
  caixa(60,1250,960,2,'#335967')
  texto('Fonte: e-Agendas • CGU',60,1294,26,'#c0dbde',550)
  texto('Horas agendadas não medem jornada de trabalho.',60,1332,24,'#c0dbde',500)
  c.textAlign='right'
  texto('Gerado em '+dataBR(gerado.slice(0,10))+' às '+gerado.slice(11,16)+' · Brasília',1020,1294,24,'#c0dbde',500,'DM',560)
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error()),'image/png'))
}

export function abrir(p,data,consultar,hora,semanal){
  const dialog=document.createElement('dialog')
  dialog.className='cartoes'
  dialog.setAttribute('aria-labelledby','tituloCartao')
  dialog.innerHTML=`<div class="bar"><h2 id="tituloCartao">Compartilhar agenda</h2>
    <button class="fechar" aria-label="Fechar">×</button></div>
    <div class="opcoes">
      <select aria-label="Conteúdo do card" class="modo">
        <option value="dia">Agenda do dia</option><option value="semana">7 dias anteriores</option>
        <option value="destaque">Um compromisso</option>
      </select>
      <select aria-label="Formato da imagem" class="formato">
        <option value="feed">Feed · 4∶5</option><option value="story">Stories · 9∶16</option>
      </select>
    </div>
    <select class="escolha" aria-label="Escolha o compromisso" hidden></select>
    <p role="status"></p>
    <div class="resultado" hidden>
      <img alt="">
      <div class="dias" hidden></div>
      <button class="principal">Compartilhar</button>
      <a class="baixar" hidden>Baixar imagem</a>
    </div>`
  const el=s=>dialog.querySelector(s)
  const modo=el('.modo'), escolha=el('.escolha'), resultado=el('.resultado')
  const status=el('[role=status]'), enviar=el('button.principal'), baixar=el('.baixar')
  const dias=el('.dias')
  modo.value=semanal?'semana':'dia'
  modo.options[2].disabled=!p.compromissos.length
  p.compromissos.forEach((e,i)=>escolha.add(new Option(hora(e)+' · '+titulo(e),i)))
  document.body.append(dialog)
  dialog.showModal()
  let pedido=0, arquivo, periodoAnterior
  const recursos=Promise.all([imagem('marca.svg'),imagem('brasilia.svg'),
    document.fonts.load('800 54px Jakarta'),document.fonts.load('700 35px DM')])
  function limpar(){
    if(arquivo) URL.revokeObjectURL(arquivo)
    arquivo=null
  }
  dialog.onclose=()=>{pedido++;limpar();dialog.remove()}
  el('.fechar').onclick=()=>dialog.close()
  async function atualizar(){
    const token=++pedido
    limpar()
    resultado.hidden=true
    dialog.scrollTop=0
    const destaque=modo.value==='destaque', sete=modo.value==='semana', story=el('.formato').value==='story'
    escolha.hidden=!destaque
    status.textContent='Preparando imagem…'
    try{
      const [marca,cidade]=await recursos
      if(token!==pedido)return
      if(sete && !periodoAnterior) periodoAnterior=await semana(p.id,data,consultar)
      if(token!==pedido)return
      if(sete && !periodoAnterior){
        status.textContent='A semana precisa de sete dias encerrados com coleta válida e cobertura do mesmo titular. Escolha outra data ou use o card do dia.'
        return
      }
      const {dias:serie,total,minutos}=sete?periodoAnterior:{total:p.compromissos.length,minutos:p.minutos}
      const periodo=sete?dataBR(serie[0].dia)+' a '+dataBR(serie[6].dia):dataBR(data)
      const url=link(p.id,data,sete)
      const gerado=brasilia()
      const {eventos,antes,depois}=sete || destaque
        ? {eventos:sete?[]:[p.compromissos[escolha.selectedIndex]],antes:0,depois:0}
        : recorte(p.compromissos,data,gerado,story)
      const descricao=[p.nome+' · '+p.orgao,periodo+' · '+quantidade(total)+' · '+tempo(minutos)+' agendadas',
        ...(antes?['… '+quantidade(antes)+' antes']:[]),
        ...eventos.map(e=>hora(e)+' · '+titulo(e)),
        ...(depois?[quantidade(depois)+' depois …']:[]),
        ...(serie||[]).map(d=>curta(d.dia)+' · '+tempo(d.minutos)),
        'Fonte: e-Agendas da CGU. Horas agendadas não medem jornada de trabalho.'].join('\n')
      const legenda=descricao+'\nVeja a agenda completa em '+url
      const blob=await desenhar({p,data,periodo,dias:serie,total,minutos,eventos,hora,destaque,story,antes,depois,gerado},marca,cidade)
      if(token!==pedido)return
      arquivo=URL.createObjectURL(blob)
      el('img').alt=descricao
      el('img').src=arquivo
      baixar.download='agenda-'+p.id+'-'+data+'-'+modo.value+'-'+el('.formato').value+'.png'
      baixar.href=arquivo
      dias.hidden=!sete
      dias.replaceChildren()
      for(const d of serie||[]){
        const a=document.createElement('a')
        a.href=link(p.id,d.dia)
        a.textContent=curta(d.dia)
        dias.append(a)
      }
      function usarDownload(){
        enviar.hidden=true
        baixar.hidden=false
      }
      enviar.hidden=false
      baixar.hidden=true
      if(!navigator.share || !navigator.canShare || !window.File){
        usarDownload()
      }else{
        const files=[new File([blob],baixar.download,{type:'image/png'})]
        const dados={files,text:legenda}
        if(!navigator.canShare(dados)) delete dados.text
        if(!navigator.canShare(dados)) usarDownload()
        enviar.onclick=async()=>{
          try{await navigator.share(dados)}
          catch(e){
            if(e.name==='AbortError' || token!==pedido)return
            usarDownload()
            status.textContent='O aparelho não conseguiu compartilhar. Salve a imagem para enviar pelo aplicativo.'
          }
        }
      }
      status.textContent=''
      resultado.hidden=false
    }catch{
      if(token===pedido)status.textContent='Não foi possível criar a imagem. Confira a conexão e tente novamente.'
    }
  }
  dialog.onchange=atualizar
  atualizar()
}
