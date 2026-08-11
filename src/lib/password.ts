export type PasswordAction = 'PASSWORD_RESET' | 'PASSWORD_CHANGE'

export async function changePasswordViaNetlify(password: string, action: PasswordAction) {
  const response = await fetch('/.netlify/functions/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, action }),
  })

  const text = await response.text()
  let result: Record<string, unknown> = {}
  try {
    result = JSON.parse(text)
  } catch {
    result = { raw: text }
  }

  if (!response.ok || result.success === false) {
    throw new Error(String(result.error ?? result.message ?? 'Gagal mengubah password melalui Netlify Identity.'))
  }

  return result
}
