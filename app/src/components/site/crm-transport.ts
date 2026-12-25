// Installed only inside the live CRM iframe on a server that provides the
// relay. Leave field validation, consent, request generation and UI to Bitrix.
export function crmTransport(id: number) {
  return `
    (() => {
      const request = window.fetch.bind(window)
      const submit = 'https://rpkreklama59.bitrix24.ru/bitrix/services/main/ajax.php?action=crm.site.form.fill'
      window.fetch = (url, options) => {
        if (url !== submit || options?.method !== 'POST' ||
            !(options.body instanceof FormData) || options.body.get('id') !== '${id}') {
          return request(url, options)
        }
        return request('/cms/crm/submit', {
          method: 'POST',
          body: options.body,
          headers: { 'X-R59-Form': '${id}' },
          credentials: 'omit',
          redirect: 'error',
          mode: 'same-origin',
          cache: 'no-store',
          signal: options.signal
        }).then(response => {
          if (!response.ok) throw new Error('CRM HTTP ' + response.status)
          return response
        })
      }
    })()
  `
}
