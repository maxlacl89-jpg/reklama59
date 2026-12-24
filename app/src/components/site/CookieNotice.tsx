import { useEffect, useState } from 'react'
import './CookieNotice.css'

export const privacyUrl = 'https://rpkreklama59.ru/soglashenie-na-obrabotku-personalnykh-dannykh/'
const consentKey = 'r59.cookie-consent.v1'

function accepted() {
  try { return window.localStorage.getItem(consentKey) === 'yes' }
  catch { return false }
}

export function CookieNotice() {
  const [dismissed, dismiss] = useState(accepted)
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === consentKey || event.key === null) dismiss(accepted())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  if (dismissed) return null
  return <aside className="cookie-notice" aria-label="Файлы cookie и персональные данные">
    <p>Продолжая использовать этот сайт и нажимая кнопку «Принимаю», вы даете согласие на обработку файлов cookie и соглашаетесь на обработку персональных данных.</p>
    <div>
      <a href={privacyUrl} target="_blank" rel="noopener noreferrer">Ознакомиться с политикой конфиденциальности</a>
      <button type="button" onClick={() => {
        try { window.localStorage.setItem(consentKey, 'yes') }
        catch { /* Storage may be disabled. Keep the notice closed for this visit. */ }
        dismiss(true)
      }}>Принимаю</button>
    </div>
  </aside>
}
