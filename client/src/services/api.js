export const AUTH_TOKEN_KEY = 'roveindia_access_token';
const API_BASE = import.meta.env.VITE_API_URL || '';

let refreshPromise = null;

function buildUrl(path) {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE}${path}`;
}

export function resolveMediaUrl(path) {
  return buildUrl(path || '');
}

export async function refreshAuthSession() {
  if (!refreshPromise) {
    refreshPromise = fetch(buildUrl('/api/auth/refresh'), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success || !data.tokens?.access) {
          throw new Error(data?.message || 'Session expired');
        }
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem(AUTH_TOKEN_KEY, data.tokens.access);
        }
        return data;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

async function request(path, options = {}, hasRetried = false) {
  const { auth = true, ...fetchOptions } = options;
  const headers = new Headers(fetchOptions.headers || {});
  if (fetchOptions.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (auth && typeof window !== 'undefined') {
    const token = window.sessionStorage.getItem(AUTH_TOKEN_KEY);
    if (token) headers.set('Authorization', `Bearer ${token}`);
  }

  let response;
  try {
    response = await fetch(buildUrl(path), {
      credentials: 'include',
      ...fetchOptions,
      headers,
    });
  } catch {
    throw new Error('Unable to reach the travel service. Check your connection and try again.');
  }

  const isAuthAction = path.startsWith('/api/auth/login')
    || path.startsWith('/api/auth/register')
    || path.startsWith('/api/auth/refresh')
    || path.startsWith('/api/auth/logout');

  if (response.status === 401 && auth && !hasRetried && !isAuthAction) {
    try {
      await refreshAuthSession();
      return request(path, options, true);
    } catch {
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
      }
    }
  }

  const data = await response.json().catch(() => null);
  if (!response.ok || data?.success === false) {
    const validationMessage = data?.errors?.map((error) => error.msg).filter(Boolean).join('. ');
    const fallbackMessage = data === null && response.status >= 500
      ? 'Unable to reach the travel service right now. Please try again in a moment.'
      : `Request failed (${response.status})`;
    throw new Error(data?.message || validationMessage || fallbackMessage);
  }

  return data;
}

function toQuery(params) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim()) {
      query.set(key, String(value).trim());
    }
  });
  return query.size ? `?${query}` : '';
}

export function getHealth() {
  return request('/health', { auth: false });
}

export function getStates(params = {}) {
  return request(`/api/states${toQuery(params)}`);
}

export function getState(slug) {
  return request(`/api/states/${encodeURIComponent(slug)}`);
}

export function getPlaceFacets() {
  return request('/api/places/facets');
}

export function getPlaces(params = {}) {
  return request(`/api/places${toQuery(params)}`);
}

export function getPlace(id) {
  return request(`/api/places/${encodeURIComponent(id)}`);
}

export function getPlacePhotos(id, params = {}) {
  return request(`/api/places/${encodeURIComponent(id)}/photos${toQuery(params)}`);
}

export function searchDestinations(params = {}) {
  return request(`/api/destinations/search${toQuery(params)}`);
}

export function getDestinationPhotos(id, params = {}) {
  return request(`/api/destinations/${encodeURIComponent(id)}/photos${toQuery(params)}`);
}

export function getProviderStatus() {
  return request('/api/destinations/providers/status', { auth: false });
}

export function getNearbyPlaces(params = {}) {
  return request(`/api/places/nearby${toQuery(params)}`);
}

export function getHotelFacets() {
  return request('/api/hotels/facets');
}

export function getHotels(params = {}) {
  return request(`/api/hotels${toQuery(params)}`);
}

export function getNearbyHotels(params = {}) {
  return request(`/api/hotels/nearby${toQuery(params)}`);
}

export function getHotel(id) {
  return request(`/api/hotels/${encodeURIComponent(id)}`);
}

export function getHotelPhotos(id, params = {}) {
  return request(`/api/hotels/${encodeURIComponent(id)}/photos${toQuery(params)}`);
}

export function getHotelAvailability(id, params = {}) {
  return request(`/api/hotels/${encodeURIComponent(id)}/availability${toQuery(params)}`);
}

export function planRoute(waypoints, profile = 'driving') {
  return request('/api/routes/plan', {
    method: 'POST',
    auth: false,
    body: JSON.stringify({ waypoints, profile }),
  });
}

export function getGuideFacets() {
  return request('/api/guides/facets');
}

export function getGuides(params = {}) {
  return request(`/api/guides${toQuery(params)}`);
}

export function getGuide(id) {
  return request(`/api/guides/${encodeURIComponent(id)}`);
}

export function registerUser({ name, email, password }) {
  return request('/api/auth/register', {
    method: 'POST',
    auth: false,
    body: JSON.stringify({ name, email, password }),
  });
}

export function loginUser({ email, password }) {
  return request('/api/auth/login', {
    method: 'POST',
    auth: false,
    body: JSON.stringify({ email, password }),
  });
}

export function logoutUser() {
  return request('/api/auth/logout', {
    method: 'POST',
    auth: false,
  });
}

export function getCurrentUser() {
  return request('/api/auth/me');
}

export function updateUserProfile(updates) {
  return request('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export function getWeather(city) {
  return request(`/api/weather${toQuery({ city })}`);
}

export function generateItinerary(params) {
  return request('/api/ai/itinerary', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function regenerateItineraryDay(params) {
  return request('/api/ai/regenerate-day', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function estimateBudget(params) {
  return request('/api/ai/budget', {
    method: 'POST',
    auth: false,
    body: JSON.stringify(params),
  });
}

export function getTrips() {
  return request('/api/trips');
}

export function createTrip(payload) {
  return request('/api/trips', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getTrip(id) {
  return request(`/api/trips/${encodeURIComponent(id)}`);
}

export function updateTrip(id, updates) {
  return request(`/api/trips/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export function duplicateTrip(id) {
  return request(`/api/trips/${encodeURIComponent(id)}/duplicate`, {
    method: 'POST',
  });
}

export function shareTrip(id, isPublic = true) {
  return request(`/api/trips/${encodeURIComponent(id)}/share`, {
    method: 'POST',
    body: JSON.stringify({ isPublic }),
  });
}

export function revokeTripShare(id) {
  return request(`/api/trips/${encodeURIComponent(id)}/share`, {
    method: 'DELETE',
  });
}

export function getSharedTrip(slug) {
  return request(`/api/trips/shared/${encodeURIComponent(slug)}`, { auth: false });
}

export function deleteTrip(id) {
  return request(`/api/trips/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getReviews(params = {}) {
  return request(`/api/reviews${toQuery(params)}`);
}

export function createReview(payload) {
  return request('/api/reviews', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateReview(id, payload) {
  return request(`/api/reviews/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function moderateReview(id, payload) {
  return request(`/api/reviews/${encodeURIComponent(id)}/moderate`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteReview(id) {
  return request(`/api/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function reportReview(id, reason) {
  return request(`/api/reviews/${encodeURIComponent(id)}/report`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

export function getMyGuideProfile() {
  return request('/api/guides/me');
}

export function registerGuideProfile(payload) {
  return request('/api/guides/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateMyGuideProfile(payload) {
  return request('/api/guides/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function getAdminOverview() {
  return request('/api/admin/overview');
}

export function getAdminUsers(params = {}) {
  return request(`/api/admin/users${toQuery(params)}`);
}

export function updateAdminUserRole(id, role) {
  return request(`/api/admin/users/${encodeURIComponent(id)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export function getAdminPlaces(params = {}) {
  return request(`/api/admin/places${toQuery(params)}`);
}

export function createAdminPlace(payload) {
  return request('/api/admin/places', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAdminPlace(id, payload) {
  return request(`/api/admin/places/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteAdminPlace(id) {
  return request(`/api/admin/places/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getAdminHotels(params = {}) {
  return request(`/api/admin/hotels${toQuery(params)}`);
}

export function createAdminHotel(payload) {
  return request('/api/admin/hotels', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateAdminHotel(id, payload) {
  return request(`/api/admin/hotels/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteAdminHotel(id) {
  return request(`/api/admin/hotels/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getAdminGuides(params = {}) {
  return request(`/api/admin/guides${toQuery(params)}`);
}

export function updateAdminGuide(id, payload) {
  return request(`/api/admin/guides/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function getAdminReviews(params = {}) {
  return request(`/api/admin/reviews${toQuery(params)}`);
}

export function resolveAdminReview(id, payload) {
  return request(`/api/admin/reviews/${encodeURIComponent(id)}/resolve`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deleteAdminReview(id) {
  return request(`/api/admin/reviews/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getAdminAuditLogs(params = {}) {
  return request(`/api/admin/audit-logs${toQuery(params)}`);
}

export function getPhotos(params = {}) {
  return request(`/api/uploads/photos${toQuery(params)}`, { auth: false });
}

export function uploadPhoto({ targetType = 'Place', targetId, caption = '', file }) {
  return request(`/api/uploads/photo${toQuery({ targetType, targetId, caption })}`, {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  });
}

export function deletePhoto(id) {
  return request(`/api/uploads/photos/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function getNotifications() {
  return request('/api/notifications');
}

export function markNotificationRead(id) {
  return request(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
}

export function markAllNotificationsRead() {
  return request('/api/notifications/read-all', { method: 'PATCH' });
}

export function deleteNotification(id) {
  return request(`/api/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function sendAssistantMessage(messages, context = {}) {
  return request('/api/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ messages, context }),
  });
}

export function getSavedItems() {
  return request('/api/saved');
}

export function saveItem(type, id) {
  return request(`/api/saved/${encodeURIComponent(type)}/${encodeURIComponent(id)}`, { method: 'PUT' });
}

export function unsaveItem(type, id) {
  return request(`/api/saved/${encodeURIComponent(type)}/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
