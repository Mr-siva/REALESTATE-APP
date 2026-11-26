import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Property, PublicProperty } from '@srinivasa/shared';
import { PropertyCard } from '../components/PropertyCard';
import { MapEmbed } from '../components/MapEmbed';

const { requestOtp, verifyOtp } = vi.hoisted(() => ({ requestOtp: vi.fn(), verifyOtp: vi.fn() }));
vi.mock('../lib/api', () => ({ api: { auth: { requestOtp, verifyOtp } } }));
import { OtpLogin } from '../components/OtpLogin';

const pub: PublicProperty = {
  id: 'p1',
  slug: 'srinivasa-seaface',
  title: 'Srinivasa Seaface',
  type: 'APARTMENT',
  status: 'READY_TO_MOVE',
  location: 'Worli',
  priceMinLakh: 1250,
  priceMaxLakh: 1800,
  sizeMinSqft: 3400,
  sizeMaxSqft: 4800,
  reraNumber: 'P51800045210',
  coverImage: null,
  featured: true,
};

describe('PropertyCard', () => {
  it('shows limited info, the RERA number and a login prompt to anonymous visitors', () => {
    render(<PropertyCard property={pub} locked />, { wrapper: MemoryRouter });
    expect(screen.getByRole('heading', { name: 'Srinivasa Seaface' })).toBeInTheDocument();
    expect(screen.getByText('₹12.5 Cr – ₹18 Cr')).toBeInTheDocument();
    expect(screen.getByText(/MahaRERA: P51800045210/)).toBeInTheDocument();
    const cta = screen.getByRole('link', { name: /login to view full details/i });
    expect(cta).toHaveAttribute('href', '/login?next=%2Fproperties%2Fsrinivasa-seaface');
  });

  it('shows BHK, the dossier link and a shortlist toggle to logged-in users', async () => {
    const full = { ...pub, bhk: 4, shortlisted: false } as Property;
    const onToggle = vi.fn();
    render(<PropertyCard property={full} onToggleShortlist={onToggle} />, { wrapper: MemoryRouter });
    expect(screen.getByText(/4 BHK/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view dossier/i })).toHaveAttribute('href', '/properties/srinivasa-seaface');
    await userEvent.click(screen.getByRole('button', { name: /add to shortlist/i }));
    expect(onToggle).toHaveBeenCalledWith(full);
  });
});

describe('MapEmbed', () => {
  it('falls back to a placeholder with a Google Maps link when no API key is set', () => {
    render(<MapEmbed lat={19.07} lng={72.87} query="BKC, Mumbai" title="map" />);
    expect(screen.getByTestId('map-placeholder')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /open in google maps/i })).toHaveAttribute('href', expect.stringContaining('19.07%2C72.87'));
  });
});

describe('OtpLogin', () => {
  beforeEach(() => {
    requestOtp.mockReset();
    verifyOtp.mockReset();
  });

  it('signs up a new phone user only after privacy consent', async () => {
    const user = userEvent.setup();
    requestOtp.mockResolvedValue({ sent: true, isNewUser: true, expiresInSeconds: 300, devCode: '123456' });
    verifyOtp.mockResolvedValue({ user: { id: 'u1', name: 'Asha', role: 'USER' } });
    const onSuccess = vi.fn();
    render(<OtpLogin onSuccess={onSuccess} />, { wrapper: MemoryRouter });

    await user.type(screen.getByLabelText('Mobile Number'), '98765 43210');
    await user.click(screen.getByRole('button', { name: /send otp/i }));
    expect(requestOtp).toHaveBeenCalledWith({ channel: 'phone', target: '9876543210' });
    expect(await screen.findByText(/your code is/i)).toHaveTextContent('123456');

    await user.type(screen.getByLabelText('One-Time Password'), '123456');
    await user.type(screen.getByLabelText('Full Name'), 'Asha Rao');
    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/accept the privacy policy/i);
    expect(verifyOtp).not.toHaveBeenCalled();

    await user.click(screen.getByLabelText(/privacy policy/i));
    await user.click(screen.getByLabelText(/whatsapp/i));
    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(verifyOtp).toHaveBeenCalledWith({
      channel: 'phone',
      target: '9876543210',
      code: '123456',
      name: 'Asha Rao',
      city: undefined,
      consentPrivacy: true,
      consentWhatsapp: true,
    });
    expect(onSuccess).toHaveBeenCalled();
  });

  it('logs in an existing email user without sign-up fields and shows API errors', async () => {
    const user = userEvent.setup();
    requestOtp.mockResolvedValue({ sent: true, isNewUser: false, expiresInSeconds: 300 });
    verifyOtp.mockRejectedValueOnce(new Error('Incorrect code'));
    render(<OtpLogin onSuccess={vi.fn()} />, { wrapper: MemoryRouter });
    await user.click(screen.getByRole('tab', { name: 'Email' }));
    await user.type(screen.getByLabelText('Email Address'), 'asha@example.com');
    await user.click(screen.getByRole('button', { name: /send otp/i }));
    await user.type(await screen.findByLabelText('One-Time Password'), '000000');
    expect(screen.queryByLabelText('Full Name')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /verify & sign in/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect code');
  });

  it('admin mode refuses unknown staff emails', async () => {
    const user = userEvent.setup();
    requestOtp.mockResolvedValue({ sent: true, isNewUser: true, expiresInSeconds: 300 });
    render(<OtpLogin adminMode onSuccess={vi.fn()} />, { wrapper: MemoryRouter });
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Staff Email'), 'stranger@example.com');
    await user.click(screen.getByRole('button', { name: /send otp/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/no staff account/i);
  });
});

describe('safeNext (post-login redirect)', () => {
  it('allows in-app paths and blocks open redirects', async () => {
    const { safeNext } = await import('../pages/public/Login');
    expect(safeNext('/properties/x?y=1')).toBe('/properties/x?y=1');
    expect(safeNext(null)).toBe('/portal');
    expect(safeNext('https://evil.com')).toBe('/portal');
    expect(safeNext('//evil.com')).toBe('/portal');
    expect(safeNext(String.raw`/\evil.com`)).toBe('/portal');
    expect(safeNext('/x\nhttps://evil.com')).toBe('/portal');
    expect(safeNext('/%0d%0aevil')).toBe('/%0d%0aevil'); // percent-encoded stays a harmless in-app path
  });
});
