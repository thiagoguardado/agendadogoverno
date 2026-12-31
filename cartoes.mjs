import {avatar} from './retratos.mjs'
import {brasilia,semana,duracaoExtensa} from './agenda.mjs'

export {semana}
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

async function imagem(src){
  const img=new Image()
  img.src=new URL(src,import.meta.url).href
  await img.decode()
  return img
}

function desenhar({comparacao,p,data,periodo,dias,total,minutos,eventos,hora,destaque,story,antes,depois,gerado},marca,rosto){
  const canvas=document.createElement('canvas')
  canvas.width=1080
  canvas.height=story?1920:1350
  const c=canvas.getContext('2d')
  const azul='#103746', verde='#007965', cinza='#496774'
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

  const extra=story?320:0
  caixa(0,0,1080,canvas.height,'#f7faf9')
  if(story)c.translate(0,112)
  c.drawImage(marca,52,32,66,66)
  texto('Agenda do Governo',135,78,34,azul,800,'Jakarta')
  c.textAlign='right'
  texto(periodo,1016,78,32,verde,700,'DM',500)
  c.textAlign='left'

  if(comparacao){
    const {registros,nota,base}=comparacao
    texto('Mais horas agendadas',60,198,68,azul,800,'Jakarta')
    texto(base+' · Cobertura parcial',60,259,34,cinza,600)
    const passo=(754+extra)/registros.length
    registros.forEach((r,i)=>{
      const y=304+passo*i, centro=y+passo/2
      caixa(60,y,960,3,'#d6e5e6')
      const tam=story?192:158
      c.drawImage(rosto[i],54,centro-tam/2,tam,tam)
      const x=story?268:235
      linhas(r.nome,x,centro-(story?88:60),1016-x,story?48:40,2,azul,800,'Jakarta')
      texto(r.sigla+' · '+r.detalhe,x,centro+19,32,cinza,600,'DM',1016-x)
      texto(tempo(r.minutos),x,centro+(story?108:87),story?58:50,verde,800,'Jakarta',242)
      caixa(x+264,centro+(story?78:61),750-x,18,'#d6e5e6',9)
      caixa(x+264,centro+(story?78:61),(750-x)*r.minutos/registros[0].minutos,18,verde,9)
    })
    if(nota)texto(nota,60,1090+extra,29,cinza)
    texto('Horas em compromissos públicos não medem jornada de trabalho.',60,1144+extra,30,azul,650)
  }else{
    // Nome e órgão em destaque. Reduzir a fonte antes de abreviar um nome longo.
    function identificar(s,y,tam,cor,peso,fonte,max){
      const largura=646
      for(;tam>24;tam--){
        c.font=peso+' '+tam+'px '+fonte
        let n=1, linha=''
        for(const palavra of s.split(/\s+/)){
          const nova=linha?linha+' '+palavra:palavra
          if(c.measureText(nova).width>largura && linha){n++;linha=palavra}
          else linha=nova
        }
        if(n<=max)break
      }
      linhas(s,60,y,largura,tam,max,cor,peso,fonte)
    }
    if(rosto)c.drawImage(rosto,724,123,314,314)
    else{
      c.textAlign='center'
      texto(p.sigla,874,299,54,azul,800,'Jakarta',240)
      c.textAlign='left'
    }
    identificar(p.nome,211,61,azul,800,'Jakarta',2)
    identificar(p.orgao,353,36,verde,600,'DM',3)
    caixa(60,461,960,3,'#d6e5e6')

    if(dias){
      texto(tempo(minutos),58,607,108,azul,800,'Jakarta')
      texto('horas agendadas em 7 dias',62,676,44,verde)
      texto(quantidade(total),62,741,37,cinza,550)
      const max=Math.max(1,...dias.map(d=>d.minutos))
      dias.forEach(({dia,minutos},i)=>{
        const x=63+i*139
        const h=Math.round((235+extra)*minutos/max)
        const base=1082+extra
        caixa(x,base-h-5,110,h+5,minutos?verde:'#c4d7da',12)
        texto(tempo(minutos),x,base-h-23,31,minutos?verde:cinza,750,'DM',113)
        texto(curta(dia),x+9,base+54,32,cinza)
      })
    }else if(destaque){
      texto(hora(eventos[0]),60,596,60,verde,800,'Jakarta',955)
      linhas(titulo(eventos[0]),60,698,953,story?61:52,story?10:8)
    }else{
      texto(quantidade(total),60,545,40,azul,800,'Jakarta')
      if(antes){
        c.textAlign='right'
        texto('•••  '+antes+' antes',1010,545,31,verde)
        c.textAlign='left'
      }
      if(!total) linhas('Sem compromissos publicados para esta data até a coleta.',60,703,930,49,3,cinza)
      const fim=1160+extra
      const passo=Math.min(220,(fim-582-(depois?55:0))/Math.max(1,eventos.length))
      const tam=eventos.length<=2?47:38
      const maxLinhas=Math.floor((passo-22)/(tam*1.18))
      eventos.forEach((e,i)=>{
        const y=624+i*passo
        texto(e.diaInteiro?'Dia inteiro':(e.inicio.slice(0,10)===data?e.inicio.slice(11,16):curta(e.inicio.slice(0,10))),60,y,38,verde,800,'DM',153)
        linhas(titulo(e),245,y,771,tam,maxLinhas)
      })
      if(depois) texto(depois+' depois  •••',60,fim-14,31,verde)
    }
  }
  c.translate(0,extra)
  caixa(60,1180,960,3,'#d6e5e6')
  texto('abre.ai/agendagov',60,1256,43,verde,800,'Jakarta')
  texto('Fonte: e-Agendas • CGU',60,1310,25,cinza,500)
  c.textAlign='right'
  texto('Projeto independente',1020,1253,28,cinza,650)
  texto('Gerado em '+dataBR(gerado.slice(0,10))+' às '+gerado.slice(11,16)+' · Brasília',1020,1310,24,cinza,500,'DM',560)
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error()),'image/png'))
}

export function abrirDestaques(comparacao){
  abrir(null,comparacao.data,null,null,false,comparacao)
}

export function abrir(p,data,consultar,hora,semanal,comparacao){
  const comparar=Boolean(comparacao)
  const dialog=document.createElement('dialog')
  dialog.className='cartoes'
  dialog.setAttribute('aria-labelledby','tituloCartao')
  dialog.innerHTML=`<div class="bar"><h2 id="tituloCartao">${comparar?'Compartilhar destaques':'Compartilhar agenda'}</h2>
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
  if(comparar){
    modo.hidden=true
    el('.opcoes').style.gridTemplateColumns='1fr'
  }else{
    modo.value=semanal?'semana':'dia'
    modo.options[2].disabled=!p.compromissos.length
    p.compromissos.forEach((e,i)=>escolha.add(new Option(hora(e)+' · '+titulo(e),i)))
  }
  document.body.append(dialog)
  dialog.showModal()
  let pedido=0, arquivo, periodoAnterior
  const retrato=r=>imagem('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(avatar(r.id,r.sigla)))
  const recursos=Promise.all([imagem('marca.svg'),
    comparar?Promise.all(comparacao.registros.map(retrato)):retrato(p).catch(()=>null),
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
      const [marca,rosto]=await recursos
      if(token!==pedido)return
      const formato=el('.formato').value
      let arte
      if(comparar){
        const {periodo,registros,base,nota,rota}=comparacao
        const descricao=['Mais horas agendadas · '+periodo,base+' · Cobertura parcial',
          ...registros.map(r=>r.nome+' · '+r.sigla+' · '+tempo(r.minutos)+' · '+r.detalhe),
          nota+'Horas em compromissos públicos não medem jornada de trabalho.',
          'Projeto independente · Fonte: e-Agendas da CGU.'].join('\n')
        const legenda=descricao+'\nVeja a comparação em '+site+'?data='+data+rota
        const blob=await desenhar({comparacao,periodo,story,gerado:brasilia()},marca,rosto)
        arte={blob,descricao,legenda,nome:'destaques-'+rota.slice(1)+'-'+data}
      }else{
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
          'Projeto independente · Fonte: e-Agendas da CGU. Horas agendadas não medem jornada de trabalho.'].join('\n')
        const legenda=descricao+'\nVeja a agenda completa em '+url
        const blob=await desenhar({p,data,periodo,dias:serie,total,minutos,eventos,hora,destaque,story,antes,depois,gerado},marca,rosto)
        arte={blob,descricao,legenda,serie,nome:'agenda-'+p.id+'-'+data+'-'+modo.value}
      }
      const {blob,descricao,legenda,serie,nome}=arte
      if(token!==pedido)return
      arquivo=URL.createObjectURL(blob)
      el('img').alt=descricao
      el('img').src=arquivo
      baixar.download=nome+'-'+formato+'.png'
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
