import { cms } from './site-cms'

interface GitJob {
  ticket: string | null
  ready: boolean
  pending: boolean
  success: boolean | null
  message: string | null
  action: 'pull' | 'push'
  applied: boolean
}

export async function gitJob(revision?: number, action: 'pull' | 'push' = 'push'): Promise<GitJob> {
  if (!cms) throw new Error('Войдите в локальную админку.')
  const { data, error } = await cms.rpc('local_git_admin', action === 'pull'
    ? { pull_revision: revision } : { send_revision: revision ?? null })
  if (error?.code === 'PT409') throw new Error(error.message)
  if (error) throw new Error('Git недоступен. Запустите START.cmd в папке клона.')
  return data as GitJob
}

export async function runGit(action: 'pull' | 'push', revision: number) {
  const started = await gitJob(revision, action)
  const deadline = Date.now() + 720000
  let failures = 0
  while (Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 1500))
    // Docker can briefly replace the web container while applying new code.
    const result = await gitJob().catch(() => null)
    if (!result) {
      if (++failures > 35) break
      continue
    }
    failures = 0
    if (result.ticket !== started.ticket || result.action !== action) break
    if (result.pending) continue
    if (result.success && result.message) return { message: result.message, applied: result.applied }
    throw new Error(result.message || 'Проверьте состояние Git в папке проекта.')
  }
  throw new Error('Не удалось подтвердить результат. Проверьте ветку site-admin.')
}
