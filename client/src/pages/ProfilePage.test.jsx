import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import ProfilePage from './ProfilePage.jsx'

const { getProfile, listMemes, useAuth } = vi.hoisted(() => ({
  getProfile: vi.fn(),
  listMemes: vi.fn(),
  useAuth: vi.fn(),
}))

vi.mock('../api/userService.js', () => ({
  getProfile,
  updateProfile: vi.fn(),
}))

vi.mock('../api/memeService.js', () => ({
  listMemes,
}))

vi.mock('../hooks/useAuth.js', () => ({
  default: useAuth,
}))

vi.mock('../components/MemeCard.jsx', () => ({
  default: () => null,
}))

describe('ProfilePage', () => {
  afterEach(cleanup)

  it('shows profile and available meme count when the API omits stats', async () => {
    useAuth.mockReturnValue({
      user: {
        id: 8,
        username: 'testuser',
        email: 'test@example.test',
        role: 'user',
      },
      refreshUser: vi.fn(),
      logout: vi.fn(),
    })
    getProfile.mockResolvedValue({
      user: {
        id: 8,
        username: 'testuser',
        email: 'test@example.test',
        role: 'user',
      },
    })
    listMemes.mockResolvedValue({
      memes: [],
      pagination: { page: 1, limit: 3, total: 2, pages: 1 },
    })

    render(
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    )

    expect(await screen.findByText('@testuser')).toBeTruthy()
    expect(screen.getByText('Опубликовано: 2 мемов')).toBeTruthy()
    expect(screen.getByText('Получено лайков: —')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('Обновите backend')
  })
})
