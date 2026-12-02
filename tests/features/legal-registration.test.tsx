import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { RegisterPage } from '../../src/auth/RegisterPage';
import { setLocale } from '../../src/shared/i18n/core';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('keeps form data and awaits fresh explicit consent when the server replaces the presented edition', async () => {
  setLocale('en');
  let chosen = 1;
  let submissions = 0;
  const version = (number: number) => ({
    id: '148d3770-f834-4328-aa8e-6b1856bbcab' + number,
    locale: 'ru',
    type: 'TERMS_OF_USE',
    contentHash: String(number).repeat(64),
    version: number + '.0',
  });
  vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
    if (input.endsWith('/api/legal/config')) return Response.json({ mode: 'ACCEPTANCE_REQUIRED' });
    if (input.includes('/api/legal/documents/')) return Response.json({ version: version(chosen) });
    if (input.endsWith('/api/auth/register')) {
      submissions++;
      const { id, locale, contentHash } = version(chosen);
      expect(JSON.parse(String(init?.body)).legalAcceptance).toEqual({ id, locale, contentHash });
      if (chosen === 1) {
        chosen++;
        return Response.json({ code: 'LEGAL_VERSION_CHANGED', error: 'Superseded' }, { status: 409 });
      }
      return Response.json({
        accessToken: 'synthetic', user: { id: 'synthetic', email: 'legal@example.invalid', name: 'Synthetic' },
      });
    }
    return Response.json(null, { status: 404 });
  }));

  const user = userEvent.setup();
  render(<MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
    <RegisterPage />
  </MemoryRouter>);
  const confirmation = await screen.findByRole('checkbox');
  const submit = screen.getByRole<HTMLButtonElement>('button', { name: /create account/i });
  const email = screen.getByLabelText<HTMLInputElement>('Email');
  expect((confirmation as HTMLInputElement).checked).toBe(false);
  expect(submit.disabled).toBe(true);
  await user.type(email, 'legal@example.invalid');
  await user.type(screen.getByLabelText(/password/i), 'a-synthetic-password');
  confirmation.focus();
  await user.keyboard('[Space]');
  await user.click(submit);
  expect(await screen.findByRole('alert')).toHaveTextContent('The terms have changed');
  expect(email.value).toBe('legal@example.invalid');
  expect((await screen.findByRole<HTMLInputElement>('checkbox')).checked).toBe(false);
  expect(submit.disabled).toBe(true);
  await user.click(screen.getByRole('checkbox'));
  await user.click(submit);
  await waitFor(() => expect(submissions).toBe(2));
});
