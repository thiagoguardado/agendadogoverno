// Somente na origem pública, sem instrumentação de busca ou eventos.
const portal = new URL(document.currentScript.dataset.origem + '/')
if (location.origin === portal.origin && location.pathname.startsWith(portal.pathname) &&
    !navigator.globalPrivacyControl && navigator.doNotTrack !== '1') {
  const script = document.createElement('script')
  script.type = 'module'
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js'
  script.dataset.cfBeacon = JSON.stringify({token:document.currentScript.dataset.token,spa:false})
  script.referrerPolicy = 'no-referrer'
  document.head.appendChild(script)
}
