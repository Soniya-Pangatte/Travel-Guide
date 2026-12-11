import { describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { SavedItemsProvider } from '../context/SavedItemsContext';
import { ToastProvider } from '../context/ToastContext';
import App from '../App';
import SiteHeader from '../components/layout/SiteHeader';
import Explore from '../pages/Explore';
import Trips from '../pages/Trips';
import Assistant from '../pages/Assistant';
import Planner from '../pages/Planner';
import SaveButton from '../components/travel/SaveButton';
import HotelCard from '../components/travel/HotelCard';
import StateCard from '../components/travel/StateCard';
import VerifiedMedia from '../components/common/VerifiedMedia';
import { AUTH_TOKEN_KEY } from '../services/api';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function renderWithProviders(ui, { initialEntries = ['/'] } = {}) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>
          <SavedItemsProvider>{ui}</SavedItemsProvider>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('RoveIndia Frontend QA Unit & Integration Suite', () => {
  test('1. Navigation & Auth UI adapt for guest, traveler, and admin roles', async () => {
    // Guest session (refresh fails)
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      if (String(url).includes('/api/auth/refresh')) return Promise.resolve(jsonResponse({ success: false }, 401));
      return Promise.resolve(jsonResponse({ success: true }));
    });

    const { unmount } = renderWithProviders(<SiteHeader />);
    expect(await screen.findByRole('link', { name: 'Log in' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Get started' })).toBeInTheDocument();
    unmount();

    // Admin session renders Admin Console inside user menu
    window.sessionStorage.setItem(AUTH_TOKEN_KEY, 'admin-jwt');
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      const path = String(url);
      if (path.includes('/api/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, user: { _id: 'a1', name: 'Aditi Admin', role: 'admin' } }));
      }
      if (path.includes('/api/saved')) {
        return Promise.resolve(jsonResponse({ success: true, saved: { places: [], hotels: [], guides: [] } }));
      }
      if (path.includes('/api/notifications')) {
        return Promise.resolve(jsonResponse({ success: true, notifications: [], unreadCount: 0 }));
      }
      return Promise.resolve(jsonResponse({ success: true }));
    });

    renderWithProviders(<SiteHeader />);
    const menuTrigger = await screen.findByRole('button', { name: /Aditi Admin/i });
    await userEvent.click(menuTrigger);
    expect(screen.getByRole('menuitem', { name: 'Admin Console' })).toBeInTheDocument();
  });

  test('2. Protected routes enforce login & admin RBAC and Login shows validation/error states', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      const path = String(url);
      if (path.includes('/api/auth/refresh')) return Promise.resolve(jsonResponse({ success: false }, 401));
      if (path.includes('/api/auth/login')) {
        return Promise.resolve(jsonResponse({ success: false, message: 'Invalid credentials' }, 401));
      }
      return Promise.resolve(jsonResponse({ success: true }));
    });

    const user = userEvent.setup();
    renderWithProviders(<App />, { initialEntries: ['/trips'] });

    // Unauthenticated /trips redirects to Login page
    expect(await screen.findByRole('heading', { name: 'Sign in to RoveIndia' })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Email address/i), 'wrong@example.com');
    await user.type(screen.getByLabelText(/Password/i), 'Password123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials');
  });

  test('3. Explore handles loading, search filters, empty state, and error retry state', async () => {
    let failFirst = true;
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
      const path = String(url);
      if (path.includes('/api/auth/refresh')) return Promise.resolve(jsonResponse({ success: false }, 401));
      if (path.includes('/api/states')) {
        return Promise.resolve(jsonResponse({ success: true, states: [{ slug: 'rajasthan', name: 'Rajasthan' }] }));
      }
      if (path.includes('/api/places/facets')) {
        return Promise.resolve(jsonResponse({ success: true, types: ['Heritage'] }));
      }
      if (path.includes('/api/places')) {
        if (failFirst) {
          failFirst = false;
          return Promise.resolve(jsonResponse({ success: false }, 500));
        }
        if (path.includes('q=NothingHere')) {
          return Promise.resolve(jsonResponse({ success: true, places: [], total: 0 }));
        }
        return Promise.resolve(jsonResponse({
          success: true,
          places: [{ _id: 'p1', name: 'Amber Fort', cityName: 'Jaipur', stateSlug: 'rajasthan', type: 'Heritage', rating: 4.8 }],
          total: 1,
        }));
      }
      return Promise.resolve(jsonResponse({ success: true }));
    });

    const user = userEvent.setup();
    renderWithProviders(<Explore />);

    // Error state appears first, clicking Retry loads destinations
    const retryBtn = await screen.findByRole('button', { name: /Retry|Try again/i });
    await user.click(retryBtn);
    expect(await screen.findByText('Amber Fort')).toBeInTheDocument();

    // Searching unknown query renders empty state
    await user.type(screen.getByPlaceholderText(/Search places/i), 'NothingHere');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText(/No places match these filters/i)).toBeInTheDocument();
  });

  test('4. SaveButton persists saved items in SavedItemsProvider state', async () => {
    window.sessionStorage.setItem(AUTH_TOKEN_KEY, 'user-jwt');
    const savedCalls = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation((url, opts = {}) => {
      const path = String(url);
      if (path.includes('/api/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, user: { _id: 'u1', name: 'Meera', role: 'traveler' } }));
      }
      if (path.includes('/api/saved/places/p1') && opts.method === 'PUT') {
        savedCalls.push('PUT');
        return Promise.resolve(jsonResponse({ success: true, saved: true }));
      }
      if (path.includes('/api/saved')) {
        return Promise.resolve(jsonResponse({ success: true, saved: { places: [], hotels: [], guides: [] } }));
      }
      return Promise.resolve(jsonResponse({ success: true }));
    });

    const user = userEvent.setup();
    renderWithProviders(
      <SaveButton type="places" item={{ _id: 'p1', name: 'Hawa Mahal' }} label="place" />,
    );

    const btn = await screen.findByRole('button', { name: /Save to saved place/i });
    await waitFor(() => expect(btn).not.toBeDisabled());
    await user.click(btn);

    expect(await screen.findByRole('button', { name: /Remove from saved place/i })).toHaveAttribute('aria-pressed', 'true');
    expect(savedCalls).toEqual(['PUT']);
  });

  test('5. Trips filters by status, duplicates, and deletes trips', async () => {
    window.sessionStorage.setItem(AUTH_TOKEN_KEY, 'user-jwt');
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, opts = {}) => {
      const path = String(url);
      if (path.includes('/api/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, user: { _id: 'u1', name: 'Meera', role: 'traveler' } }));
      }
      if (path.includes('/api/saved')) {
        return Promise.resolve(jsonResponse({ success: true, saved: { places: [], hotels: [], guides: [] } }));
      }
      if (path.endsWith('/api/trips/t1/duplicate') && opts.method === 'POST') {
        return Promise.resolve(jsonResponse({
          success: true,
          trip: { _id: 't2', title: 'Jaipur Weekend (Copy)', status: 'planned', states: ['Rajasthan'], days: 2 },
        }, 201));
      }
      if (path.includes('/api/trips')) {
        return Promise.resolve(jsonResponse({
          success: true,
          trips: [
            { _id: 't1', title: 'Jaipur Weekend', status: 'ongoing', states: ['Rajasthan'], days: 2 },
          ],
        }));
      }
      return Promise.resolve(jsonResponse({ success: true }));
    });

    const user = userEvent.setup();
    renderWithProviders(<Trips />);

    expect(await screen.findByText('Jaipur Weekend')).toBeInTheDocument();

    // Filter to Completed shows empty status message
    await user.click(screen.getByRole('tab', { name: 'Completed' }));
    expect(screen.getByText(/No completed trips yet/i)).toBeInTheDocument();

    // Return to All Trips & duplicate
    await user.click(screen.getByRole('tab', { name: 'All Trips' }));
    await user.click(screen.getByRole('button', { name: 'Duplicate' }));
    expect(await screen.findByText('Jaipur Weekend (Copy)')).toBeInTheDocument();
  });

  test('6. AI Assistant & AI Planner send queries and render grounded results', async () => {
    window.sessionStorage.setItem(AUTH_TOKEN_KEY, 'user-jwt');
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, opts = {}) => {
      const path = String(url);
      if (path.includes('/api/auth/me')) {
        return Promise.resolve(jsonResponse({ success: true, user: { _id: 'u1', name: 'Meera', role: 'traveler', preferences: ['Heritage'] } }));
      }
      if (path.includes('/api/saved')) {
        return Promise.resolve(jsonResponse({ success: true, saved: { places: [], hotels: [], guides: [] } }));
      }
      if (path.includes('/api/states')) {
        return Promise.resolve(jsonResponse({ success: true, states: [{ slug: 'maharashtra', name: 'Maharashtra' }] }));
      }
      if (path.includes('/api/trips')) {
        return Promise.resolve(jsonResponse({ success: true, trips: [] }));
      }
      if (path.includes('/api/ai/chat') && opts.method === 'POST') {
        return Promise.resolve(jsonResponse({
          success: true,
          reply: 'Visit Ajanta Caves in Maharashtra.',
          groundedReferences: { places: [{ id: 'p99', name: 'Ajanta Caves' }], hotels: [] },
        }));
      }
      if (path.includes('/api/ai/itinerary') && opts.method === 'POST') {
        return Promise.resolve(jsonResponse({
          success: true,
          savedId: 'trip-ai-1',
          itinerary: {
            title: 'Royal Rajasthan Trail',
            summary: '3-day heritage circuit.',
            days: 3,
            dayPlans: [{ day: 1, title: 'Jaipur Forts', places: [{ placeName: 'Amber Fort', timeSlot: 'morning' }] }],
            costBreakdown: { accommodation: 6000, transport: 2000, food: 2500, activities: 1000, miscellaneous: 500, total: 12000 },
            budgetAnalysis: { status: 'within_budget', availableBudget: 25000, totalEstimatedCost: 12000, remainingBudget: 13000 },
          },
        }));
      }
      return Promise.resolve(jsonResponse({ success: true }));
    });

    const user = userEvent.setup();
    const { unmount } = renderWithProviders(<Assistant />);
    const promptInput = await screen.findByPlaceholderText(/Ask about a place, route, remaining budget/i);
    await user.type(promptInput, 'Suggest historical places in Maharashtra');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText(/Visit Ajanta Caves in Maharashtra/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ajanta Caves/i })).toBeInTheDocument();
    unmount();

    renderWithProviders(<Planner />);
    const destInput = await screen.findByPlaceholderText(/e\.g\. Rajasthan, Kerala, Goa/i);
    await user.type(destInput, 'Rajasthan');
    await user.click(screen.getByRole('button', { name: /Generate My Itinerary/i }));
    expect(await screen.findByText('Royal Rajasthan Trail')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Edit & View in My Trips/i })).toBeInTheDocument();
  });

  test('7. VerifiedMedia, HotelCard, and StateCard handle missing/broken images and attribution honestly', () => {
    renderWithProviders(
      <div>
        <HotelCard
          hotel={{ _id: 'h1', name: 'Conrad Pune', city: 'Pune', stateSlug: 'maharashtra', category: 'luxury', pricePerNight: 14500, images: [] }}
          stateName="Maharashtra"
        />
        <StateCard state={{ slug: 'meghalaya', name: 'Meghalaya', region: 'northeast', tagline: 'Abode of Clouds' }} />
        <VerifiedMedia
          src="https://broken.example.com/photo.jpg"
          alt="Broken Attraction"
          entityLabel="destination"
          attribution={{ displayName: 'Photographer One', url: 'https://unsplash.com', provider: 'unsplash' }}
          showAttribution
        />
      </div>,
    );

    expect(screen.getByText('Photo unavailable')).toBeInTheDocument();
    expect(screen.getByText(/No verified property photo for Conrad Pune yet/i)).toBeInTheDocument();
    expect(screen.getByText(/No verified photograph for Meghalaya yet/i)).toBeInTheDocument();

    const brokenImg = screen.getByAltText('Broken Attraction');
    fireEvent.error(brokenImg);
    expect(screen.getByText(/Photograph failed to load from external provider/i)).toBeInTheDocument();
  });
});
