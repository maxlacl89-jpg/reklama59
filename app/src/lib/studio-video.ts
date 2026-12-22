export const videoHint = 'MP4 или WebM до 25 МБ. Для большинства устройств подойдёт MP4 с кодеком H.264.'
export const videoAccept = 'video/mp4,video/webm'

export function studioVideoError(file: File) {
  if (!['video/mp4', 'video/webm'].includes(file.type)) return 'Выберите видео в формате MP4 или WebM.'
  if (!file.size) return 'Видеофайл пуст.'
  if (file.size > 25 * 1024 * 1024) return 'Видео больше 25 МБ. Выберите более короткий ролик или сожмите файл.'
  return ''
}

// Verify the browser can decode a frame before uploading. Only a new standalone
// card needs a still image. The original video always goes to storage unchanged.
export async function readStudioVideo(file: File, makePoster: boolean) {
  const error = studioVideoError(file)
  if (error) throw new Error(error)
  const video = document.createElement('video')
  const url = URL.createObjectURL(file)
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  try {
    await new Promise<void>((resolve, reject) => {
      const fail = () => reject(new Error('Не удалось прочитать видео. Попробуйте MP4 с кодеком H.264 или WebM с VP9.'))
      const timer = window.setTimeout(fail, 15000)
      video.onerror = () => { clearTimeout(timer); fail() }
      video.onloadeddata = () => {
        clearTimeout(timer)
        if (video.videoWidth && video.videoHeight && video.duration > 0) resolve()
        else fail()
      }
      video.src = url
    })
    if (!makePoster) return
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1600 / Math.max(video.videoWidth, video.videoHeight))
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Не удалось создать обложку.')
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error('Не удалось создать обложку.')), 'image/webp', .88))
  } finally {
    video.onloadeddata = video.onerror = null
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}
