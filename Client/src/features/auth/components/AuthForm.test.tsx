import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { describe, expect, it, vi } from 'vitest'
import { loginSchema, type LoginFields } from '../schemas/forms'
import { AuthForm } from './AuthForm'

function example(submit: (fields: LoginFields) => Promise<void>) {
  return render(<AuthForm<LoginFields> schema={loginSchema} defaults={{ email: '', password: '' }} submit={submit}
    action="Daxil ol" fields={[{ name: 'email', label: 'E-poçt' },
      { name: 'password', label: 'Parol', type: 'password', sensitive: true }]} />)
}

describe('AuthForm', () => {
  it('links validation errors with inputs and suppresses invalid submit', async () => {
    const submit = vi.fn(async () => undefined)
    example(submit)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Daxil ol' }))
    expect(await screen.findByText('E-poçt tələb olunur.')).toBeVisible()
    expect(screen.getByLabelText('E-poçt')).toHaveAccessibleDescription('E-poçt tələb olunur.')
    expect(submit).not.toHaveBeenCalled()
  })

  it('maps server errors and clears only the secret on failure', async () => {
    const headers = new AxiosHeaders()
    const response: AxiosResponse = { status: 400, statusText: 'Bad Request', headers,
      config: { headers }, data: { errors: { Email: ['Test-only server detail'] } } }
    const submit = vi.fn(async () => { throw new AxiosError('Test rejection', undefined, undefined, undefined, response) })
    const keyboard = userEvent.setup()
    example(submit)
    await keyboard.type(screen.getByLabelText('E-poçt'), 'member@example.test')
    await keyboard.type(screen.getByLabelText('Parol'), 'test-only-password')
    await keyboard.click(screen.getByRole('button', { name: 'Daxil ol' }))
    expect(await screen.findByRole('alert')).toBeVisible()
    expect(screen.getByLabelText('E-poçt')).toHaveValue('member@example.test')
    expect(screen.getByLabelText('E-poçt')).toHaveAccessibleDescription('Bu sahənin dəyərini yoxlayın.')
    expect(screen.getByLabelText('Parol')).toHaveValue('')
    expect(screen.queryByText('Test-only server detail')).not.toBeInTheDocument()
  })
})
