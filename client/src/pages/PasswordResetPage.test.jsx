import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import PasswordResetPage from './PasswordResetPage.jsx'

const { requestPasswordReset, resetPassword } = vi.hoisted(() => ({
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
}))

vi.mock('../api/authService.js', () => ({
  requestPasswordReset,
  resetPassword,
}))

describe('PasswordResetPage', () => {
  afterEach(cleanup)

  beforeEach(() => {
    requestPasswordReset.mockReset()
    resetPassword.mockReset()
  })

  it('requests a reset and shows a local link only when API returns a dev token', async () => {
    requestPasswordReset.mockResolvedValue({ resetToken: 'a'.repeat(64) })
    render(
      <MemoryRouter>
        <PasswordResetPage mode="request" />
      </MemoryRouter>
    )

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'user@example.test' } })
    fireEvent.click(screen.getByRole('button', { name: 'Отправить ссылку' }))

    await screen.findByRole('status')
    expect(requestPasswordReset).toHaveBeenCalledWith('user@example.test')
    expect(screen.getByRole('link', { name: /локальный режим/ }).getAttribute('href')).toBe(
      `/reset-password?token=${'a'.repeat(64)}`
    )
  })

  it('rejects mismatched passwords without sending the reset request', async () => {
    render(
      <MemoryRouter initialEntries={['/reset-password?token=abc']}>
        <PasswordResetPage mode="reset" />
      </MemoryRouter>
    )

    fireEvent.change(screen.getByLabelText('Новый пароль'), { target: { value: 'Password1!' } })
    fireEvent.change(screen.getByLabelText('Повторите пароль'), { target: { value: 'Different1!' } })
    fireEvent.click(screen.getByRole('button', { name: 'Сохранить новый пароль' }))

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Пароли не совпадают.'))
    expect(resetPassword).not.toHaveBeenCalled()
  })
})
