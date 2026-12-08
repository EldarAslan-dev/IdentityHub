import { useEffect, useRef, useState } from 'react'
import { Check, Clipboard, Fingerprint, ShieldCheck } from 'lucide-react'
import { Dialog } from '../../../components/ui/Dialog'
import { Button } from '../../../components/ui/Button'
import { ErrorState } from '../../../components/ui/ErrorState'
import { authApi } from '../api/authApi'
import { AuthForm } from './AuthForm'
import { PublicHeading } from './PublicHeading'
import { confirmSchema, disableSchema, setupSchema, type ConfirmFields, type DisableFields, type SetupFields } from '../schemas/forms'

type Stage = { type: 'password' } | { type: 'confirm'; secret: string; qr: string } | { type: 'codes'; codes: string[] }

export function MfaDialog({ enabled, onClose, onChanged }: { enabled: boolean; onClose: () => void; onChanged: () => void }) {
  const [stage, setStage] = useState<Stage>({ type: 'password' })
  const [busy, setBusy] = useState(false)
  const [copy, setCopy] = useState<'idle' | 'success' | 'failed'>('idle')
  const request = useRef<AbortController | undefined>(undefined)
  useEffect(() => () => { request.current?.abort() }, [])
  async function execute<T>(operation: (signal: AbortSignal) => Promise<T>) {
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    try { return await operation(controller.signal) } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return <Dialog title={enabled ? 'İki addımlı doğrulamanı söndür' : 'İki addımlı doğrulama (MFA)'}
    description={enabled ? 'Dəyişikliyi cari parol və authenticator kodu ilə təsdiqləyin.' : 'Hesabınıza giriş üçün əlavə doğrulama addımı.'}
    onClose={stage.type === 'codes' ? onChanged : onClose} busy={busy}>
    {enabled ? <AuthForm<DisableFields> schema={disableSchema} defaults={{ password: '', code: '' }} action="MFA-nı söndür"
      fields={[
        { name: 'password', label: 'Cari parol', type: 'password', autoComplete: 'current-password', sensitive: true },
        { name: 'code', label: 'Doğrulama kodu', inputMode: 'numeric', maxLength: 6, autoComplete: 'one-time-code', sensitive: true },
      ]}
      submit={async (values) => { await execute((signal) => authApi.disable(values, signal)); onChanged() }} />
    : stage.type === 'password' ? <AuthForm<SetupFields> schema={setupSchema} defaults={{ password: '' }} action="Quraşdırmaya davam et"
        fields={[{ name: 'password', label: 'Cari parol', type: 'password', autoComplete: 'current-password', sensitive: true }]}
        submit={async (values) => { await execute(async (signal) => {
          const result = await authApi.setup(values, signal)
          const { default: QRCode } = await import('qrcode')
          const qr = await QRCode.toDataURL(result.otpauthUri, { width: 200, margin: 2 })
          if (!signal.aborted) setStage({ type: 'confirm', secret: result.secret, qr })
        }) }} />
      : stage.type === 'confirm' ? <div className="mfa-setup">
        <p>Authenticator tətbiqinizdə QR kodu skan edin, sonra tətbiqin yaratdığı kodu daxil edin.</p>
        <img src={stage.qr} alt="Authenticator quraşdırma QR kodu" width="200" height="200" className="qr-code" />
        <details><summary>Quraşdırma açarını göstər</summary><code className="secret-value">{stage.secret}</code></details>
        <AuthForm<ConfirmFields> schema={confirmSchema} defaults={{ code: '' }} action="MFA-nı aktiv et"
          fields={[{ name: 'code', label: 'Doğrulama kodu', inputMode: 'numeric', maxLength: 6, autoComplete: 'one-time-code', sensitive: true }]}
          errors={{ 401: 'Doğrulama kodu qəbul edilmədi.' }}
          submit={async (values) => {
            const result = await execute((signal) => authApi.confirm(values, signal))
            setStage({ type: 'codes', codes: result.recoveryCodes })
          }} />
      </div> : <div className="mfa-recovery">
        <PublicHeading icon={ShieldCheck} title="Bərpa kodlarını saxlayın" description="Bu kodlar bir dəfə göstərilir. Bağladıqdan sonra yenidən daxil olacaqsınız." />
        <ul className="recovery-grid" aria-label="Birdəfəlik bərpa kodları">{stage.codes.map((code) => <li key={code}><code>{code}</code></li>)}</ul>
        {copy === 'failed' && <ErrorState message="Kodları kopyalamaq olmadı. Onları əl ilə saxlayın." />}
        {copy === 'success' && <p role="status" className="notice">Kodlar kopyalandı.</p>}
        <div className="dialog-actions">
          <Button variant="secondary" onClick={async () => {
            try { await navigator.clipboard.writeText(stage.codes.join('\n')); setCopy('success') } catch { setCopy('failed') }
          }}><Clipboard size={16} />Kopyala</Button>
          <Button onClick={onChanged}>{copy === 'success' ? <Check size={16} /> : <Fingerprint size={16} />}Saxladım və bağla</Button>
        </div>
      </div>}
  </Dialog>
}
