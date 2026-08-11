import { getUser, verifyRequestOrigin } from '@netlify/identity'

const JSON_HEADERS = { 'Content-Type': 'application/json' }

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS })
}

function getClientIp(req: Request) {
  return (
    req.headers.get('x-nf-client-connection-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('client-ip') ||
    ''
  )
}

async function logPasswordEvent(payload: Record<string, unknown>) {
  const url = String(process.env.GOOGLE_SCRIPT_URL || '').trim()
  if (!url) return

  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        event: 'PASSWORD',
        type: 'PASSWORD',
        ...payload,
      }),
    })
  } catch (error) {
    console.warn('[Password] Google Sheets audit failed:', error)
  }
}

export default async (req: Request) => {
  if (req.method !== 'POST') return json(405, { success: false, error: 'Method Not Allowed' })

  try {
    // Protect this password-changing endpoint against cross-site requests.
    verifyRequestOrigin(req)

    const user = await getUser()
    if (!user) {
      return json(401, { success: false, error: 'Sesi Netlify Identity tidak ditemukan.' })
    }

    const body = await req.json().catch(() => ({})) as Record<string, unknown>
    const password = typeof body.password === 'string' ? body.password : ''
    const action = body.action === 'PASSWORD_CHANGE' ? 'PASSWORD_CHANGE' : 'PASSWORD_RESET'

    if (password.length < 8) {
      return json(400, { success: false, error: 'Password baru minimal 8 karakter.' })
    }

    // IMPORTANT:
    // Update the currently authenticated Identity user directly.
    // This avoids the admin endpoint's UUID path validation during recovery.
    // The password is sent only to Netlify Identity and is NEVER logged.
    const identityUser = user as typeof user & {
      update?: (attributes: { password: string }) => Promise<unknown>
    }

    if (typeof identityUser.update !== 'function') {
      throw new Error('Netlify Identity tidak menyediakan operasi update user pada sesi ini.')
    }

    await identityUser.update({ password })

    await logPasswordEvent({
      reference: `${action === 'PASSWORD_RESET' ? 'PWD-RESET-' : 'PWD-CHANGE-'}${Date.now()}`,
      action,
      status: 'SUCCESS',
      userId: user.id,
      email: user.email || '',
      ipAddress: getClientIp(req),
      message: action === 'PASSWORD_RESET'
        ? 'Password reset berhasil melalui Netlify Identity.'
        : 'Password berhasil diubah melalui Netlify Identity.',
    })

    return json(200, {
      success: true,
      action,
      message: 'Password berhasil diubah melalui Netlify Identity.',
    })
  } catch (error) {
    const user = await getUser().catch(() => null)
    const bodyError = error instanceof Error ? error.message : String(error)

    await logPasswordEvent({
      reference: `PWD-FAILED-${Date.now()}`,
      action: 'PASSWORD_RESET',
      status: 'FAILED',
      userId: user?.id || '',
      email: user?.email || '',
      ipAddress: getClientIp(req),
      message: bodyError,
    })

    console.error('[Password] Netlify Identity update failed:', error)
    return json(400, {
      success: false,
      error: bodyError || 'Gagal mengubah password melalui Netlify Identity.',
    })
  }
}
