import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useIdentity } from '../lib/identity-context'
import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle, Eye, EyeOff, Landmark, ShieldCheck } from 'lucide-react'
import { changePasswordViaNetlify } from '../lib/password'

export const Route = createFileRoute('/reset-password')({
  component: ResetPasswordPage,
})

function ResetPasswordPage() {
  const { user, ready, logout } = useIdentity()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('error') === 'recovery') {
      setError('Tautan reset password tidak dapat diproses. Minta email reset baru.')
    }
  }, [])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!user) {
      setError('Sesi reset tidak tersedia. Silakan minta email reset password baru.')
      return
    }
    if (password.length < 8) {
      setError('Password baru minimal 8 karakter.')
      return
    }
    if (password !== confirmation) {
      setError('Konfirmasi password tidak sama.')
      return
    }

    setLoading(true)
    try {
      // Password is changed server-side by Netlify Identity, NOT Neon.
      // The password is never sent to Google Sheets.
      await changePasswordViaNetlify(password, 'PASSWORD_RESET')

      setPassword('')
      setConfirmation('')
      setSuccess('Password berhasil diubah. Anda akan diarahkan ke halaman login.')
      setTimeout(async () => {
        try { await logout() } catch {}
        navigate({ to: '/' })
      }, 1200)
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : 'Gagal mengubah password.')
    } finally {
      setLoading(false)
    }
  }

  if (!ready) {
    return <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#050914', color: '#5d7e98' }}>Memuat...</div>
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: 'linear-gradient(135deg, rgba(50,255,211,0.08), transparent 36%), #050914' }}>
      <div style={{ width: '100%', maxWidth: 460, background: 'linear-gradient(145deg, rgba(10,24,45,.96), rgba(5,13,28,.95))', border: '1px solid rgba(50,255,211,.24)', borderRadius: 18, padding: 36, boxShadow: '0 24px 80px rgba(0,0,0,.42)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28 }}>
          <Landmark size={28} color="#32ffd3" />
          <div>
            <div style={{ fontFamily: 'Rajdhani, Manrope, sans-serif', fontSize: '1.5rem', fontWeight: 700, color: '#e8fff9' }}>SIDIK<span style={{ color: '#32ffd3' }}>Bank</span></div>
            <div style={{ fontSize: '.72rem', color: '#5d7e98' }}>RESET PASSWORD</div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 22, color: '#94a3b8', fontSize: '.88rem' }}>
          <ShieldCheck size={18} color="#32ffd3" />
          Password diproses oleh Netlify Identity. Tidak disimpan di Neon atau Google Sheets.
        </div>

        {!user && (
          <div style={{ padding: 14, borderRadius: 10, background: 'rgba(239,83,80,.08)', border: '1px solid rgba(239,83,80,.25)', color: '#EF5350', fontSize: '.85rem', marginBottom: 18 }}>
            Sesi recovery tidak ditemukan. Kembali ke login dan minta email reset baru.
          </div>
        )}

        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ display: 'block', color: '#94a3b8', fontSize: '.84rem', marginBottom: 6 }}>Password Baru</label>
            <div style={{ position: 'relative' }}>
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} required autoComplete="new-password" style={{ paddingRight: 46 }} />
              <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#5d7e98', cursor: 'pointer' }}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div>
            <label style={{ display: 'block', color: '#94a3b8', fontSize: '.84rem', marginBottom: 6 }}>Konfirmasi Password Baru</label>
            <div style={{ position: 'relative' }}>
              <input type={showConfirmation ? 'text' : 'password'} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} minLength={8} required autoComplete="new-password" style={{ paddingRight: 46 }} />
              <button type="button" onClick={() => setShowConfirmation(!showConfirmation)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#5d7e98', cursor: 'pointer' }}>
                {showConfirmation ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error && <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 12, borderRadius: 8, background: 'rgba(239,83,80,.08)', border: '1px solid rgba(239,83,80,.25)', color: '#EF5350', fontSize: '.84rem' }}><AlertCircle size={15} />{error}</div>}
          {success && <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 12, borderRadius: 8, background: 'rgba(50,255,211,.08)', border: '1px solid rgba(50,255,211,.25)', color: '#32ffd3', fontSize: '.84rem' }}><CheckCircle size={15} />{success}</div>}

          <button className="btn-primary" type="submit" disabled={loading || !user}>{loading ? 'Mengubah password...' : 'Simpan Password Baru'}</button>
          <button type="button" className="btn-secondary" onClick={() => navigate({ to: '/' })}>Kembali ke Login</button>
        </form>
      </div>
    </div>
  )
}
