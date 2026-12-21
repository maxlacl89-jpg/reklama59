import { cms } from './site-cms'

interface GitJob {
  ticket: string | null
  ready: boolean
  pending: boolean
  success: boolean | null
  message: string | null
}

export async function gitJob(revision?: number): Promise<GitJob> {
  if (!cms) throw new Error('Войдите в локальную админку.')
  const { data, error } = await cms.rpc('local_git_admin', { send_revision: revision ?? null })
  if (error?.code === 'PT409') throw new Error(error.message)
  if (error) throw new Error('Git недоступен. Запустите START.cmd в папке клона.')
  return data as GitJob
}

export async function sendToGit(revision: number) {
  const started = await gitJob(revision)
  const deadline = Date.now() + 300000
  while (Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 1500))
    const result = await gitJob()
    if (result.ticket !== started.ticket) break
    if (result.pending) continue
    if (result.success && result.message) return result.message
    throw new Error(result.message || 'Проверьте состояние Git в папке проекта.')
  }
  throw new Error('Не удалось подтвердить отправку. Проверьте ветку site-admin.')
}
