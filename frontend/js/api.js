// apiFetch: gemeinsame fetch-Hilfe für alle Anfragen ans LadeSpot-Backend.
// Setzt Content-Type und (falls eingeloggt) Authorization. Macht aus
// Fehlern sprechende Fehlermeldungen (Error mit .status und .details).

function apiError(message, status, details) {
  const error = new Error(message);
  error.status = status;
  error.details = details;
  return error;
}

// options.auth === false: kein Token senden und 401 nicht als "Sitzung abgelaufen" werten
// (für Registrierung und Login)
async function apiFetch(path, options = {}) {
  const { auth = true, ...fetchOptions } = options;
  const headers = {
    'Content-Type': 'application/json',
    ...(fetchOptions.headers || {}),
  };

  const token = auth ? Auth.getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...fetchOptions, headers });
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

  // Token abgelaufen oder ungültig: Sitzung im Browser beenden
  if (response.status === 401 && auth && token) {
    Auth.clearSession();
    throw apiError('Sitzung abgelaufen, bitte erneut anmelden.', response.status, data?.details);
  }

  if (!response.ok) {
    throw apiError(data?.error || 'Anfrage fehlgeschlagen.', response.status, data?.details);
  }

  return data;
}
