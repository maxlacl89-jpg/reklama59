// The preview has an opaque origin. Bundle the local font only when an editor opens it.
export { default as font } from '@/fonts/Manrope.ttf?inline'

export const policy = `<meta http-equiv="Content-Security-Policy"
  content="connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; font-src data:">`

// Bitrix reads cookies and browser storage during startup. This sandbox has
// neither, so provide empty per-frame storage that dies with the preview.
export const script = `
  Object.defineProperty(document, 'cookie', { get: () => '', set: () => {} })
  for (const name of ['localStorage', 'sessionStorage']) {
    const entries = new Map()
    Object.defineProperty(window, name, { value: {
      get length() { return entries.size },
      key: i => [...entries.keys()][i] ?? null,
      getItem: key => entries.get(key) ?? null,
      setItem: (key, value) => entries.set(key, String(value)),
      removeItem: key => entries.delete(key),
      clear: () => entries.clear()
    } })
  }

  window.addEventListener('submit', event => {
    event.preventDefault()
    event.stopImmediatePropagation()
  }, true)

  // Only a size or a load failure crosses the sandbox boundary.
  function reportPreview() {
    const failed = document.body.hasAttribute('data-failed')
    if (!failed && !document.querySelector('.b24-form-control, .b24-form-state')) return
    const height = Math.ceil(document.body.getBoundingClientRect().height)
    parent.postMessage({ type: 'r59-crm-preview', height, failed }, '*')
  }
  new ResizeObserver(reportPreview).observe(document.body)
  new MutationObserver(reportPreview).observe(document.body, { attributes: true, attributeFilter: ['data-failed'] })
  window.addEventListener('load', reportPreview)
`
