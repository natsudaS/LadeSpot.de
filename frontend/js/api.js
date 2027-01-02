// Zentrale fetch-Hilfe für alle Anfragen.
// - relative Pfade gehen an das LadeSpot-Backend (API_BASE_URL)
// - absolute URLs (z. B. Städte-API) werden unverändert verwendet
// - Content-Type nur bei tatsächlichem Body (vermeidet CORS-Preflight bei GET)
// - einheitliches Fehlermanagement inkl. 401/5xx/Netzwerkfehler

function apiError(message, status = 0, details = []) {
  const error = new Error(message);
  error.status = status;
  error.details = details;
  return error;
}

function resolveApiUrl(path) {
  return /^https?:\/\//i.test(path) ? path : `${API_BASE_URL}${path}`;
}

async function apiFetch(path, options = {}) {
  const { auth = true, ...fetchOptions } = options;
  const headers = { ...(fetchOptions.headers || {}) };

  const hasBody = fetchOptions.body !== undefined && fetchOptions.body !== null;
  if (hasBody && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const token = auth ? Auth.getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(resolveApiUrl(path), { ...fetchOptions, headers });
  } catch (err) {
    throw apiError('Server nicht erreichbar. Bitte später erneut versuchen.', 0);
  }

  if (response.status === 204) return null;

  let data = null;
  let isJson = true;
  try {
    data = await response.json();
  } catch (err) {
    isJson = false;
  }

  if (!isJson || response.status >= 500) {
    throw apiError('Unerwartete Antwort vom Server.', response.status);
  }

  if (response.status === 401 && auth && token) {
    Auth.clearSession();
    throw apiError('Sitzung abgelaufen, bitte erneut anmelden.', response.status, data?.details);
  }

  if (!response.ok) {
    throw apiError(data?.error || 'Anfrage fehlgeschlagen.', response.status, data?.details);
  }

  return data;
}

// Städte zentral laden (mit sessionStorage-Cache)
async function fetchCities({ force = false } = {}) {
  if (!force) {
    try {
      const cached = JSON.parse(sessionStorage.getItem('citiesData') || 'null');
      if (Array.isArray(cached) && cached.length > 0) return cached;
    } catch (_) {
      // Cache ignorieren
    }
  }

  const url =
    typeof CITIES_API_URL !== 'undefined'
      ? CITIES_API_URL
      : 'https://infranode.dev/api/v1/cities';

  const data = await apiFetch(url, { auth: false });
  const cities = Array.isArray(data?.data) ? data.data : [];
  if (cities.length === 0) {
    throw apiError('Städte konnten nicht geladen werden (leere Antwort).', 0);
  }

  sessionStorage.setItem('citiesData', JSON.stringify(cities));
  return cities;
}