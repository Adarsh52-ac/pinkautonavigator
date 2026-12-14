import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../context/I18nContext.jsx';
import { ToastProvider } from '../context/ToastContext.jsx';
import { AuthProvider } from '../context/AuthContext.jsx';
import App from '../App.jsx';

vi.mock('../services/api.js', () => ({
  api: {
    get: vi.fn().mockResolvedValue({ data: { data: { demoMode: true, serviceAreas: [] } } }),
    post: vi.fn().mockResolvedValue({ data: { data: {} } }),
  },
  getApiErrorMessage: (err, fallback) => fallback,
}));

function renderAt(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <I18nProvider>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </I18nProvider>
    </MemoryRouter>
  );
}

describe('PinkRide Goa Frontend', () => {
  it('renders the public landing page with PinkRide Goa branding and Goa locations', async () => {
    renderAt('/');
    expect(screen.getAllByText(/PinkRide Goa/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Safe Rides Across Goa, Driven by Empowered Women/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Panaji/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Demo Content — Sample Testimonials/i)).toBeInTheDocument();
  });

  it('renders login page and protects dashboard routes when unauthenticated', () => {
    renderAt('/login');
    expect(screen.getByText(/Sign in to PinkRide Goa/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated customer route access to login', () => {
    renderAt('/customer');
    expect(screen.getByText(/Sign in to PinkRide Goa/i)).toBeInTheDocument();
  });
});
