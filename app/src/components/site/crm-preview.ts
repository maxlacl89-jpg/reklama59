// The preview has an opaque origin. Bundle the local font only when an editor opens it.
// Vite's standalone script build keeps validation local without allowing same-origin access.
import validationUrl from './crm-preview-validation.ts?worker&url'
export const validationScript = `<script ${import.meta.env.DEV ? 'type="module"' : ''} src="${validationUrl}"></script>`
export { default as font } from '@/fonts/Manrope.ttf?inline'
export { default as demoStyles } from './CrmConcept.css?inline'

export const demoTheme = `
  window.addEventListener('message', event => {
    if (event.source === parent && event.data?.type === 'r59-design') {
      document.body.classList.toggle('dark', event.data.dark === true)
    }
  })
`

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

  // Editors can test the fields. Keep the submit control explicitly disabled
  // even when the provider rebuilds the form after validation.
  function blockSubmission() {
    for (const button of document.querySelectorAll('button[type=submit], input[type=submit]')) {
      if (!button.disabled) button.disabled = true
    }
  }
  new MutationObserver(blockSubmission).observe(document.body, {
    subtree: true, childList: true, attributes: true, attributeFilter: ['disabled', 'type']
  })
  window.addEventListener('click', event => {
    if (event.target.closest?.('[type=submit]')) {
      event.preventDefault()
      event.stopImmediatePropagation()
    }
  }, true)
`
