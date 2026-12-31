/* Formular und Bestätigungsdialog für eigene Community-Säulen (Hinzufügen, Bearbeiten, Löschen).
   Das Modal #stationModal und #deleteModal stehen in index.html; hier steckt die Logik. */

import { escapeHtml } from './stationCards.js';

//gleiche Steckertypen wie im Backend (backend/src/validation/station.js)
const CONNECTOR_TYPES = [
  'AC Typ 2 Steckdose',
  'AC Typ 2 Fahrzeugkupplung',
  'DC Kupplung Combo',
  'CCS',
  'DC CHAdeMO',
  'AC Schuko',
];

const FAST_THRESHOLD_KW = 22; //über 22 kW gilt als Schnellladen

const stationModalEl = document.getElementById('stationModal');
const form = document.getElementById('stationForm');
const modalTitle = document.getElementById('stationModalTitle');
const alertEl = document.getElementById('stationAlert');
const submitButton = document.getElementById('stationSubmit');
const latInput = document.getElementById('stationLat');
const lonInput = document.getElementById('stationLon');
const cityEl = document.getElementById('stationCity');
const pickLocationButton = document.getElementById('stationPickLocation');
const operatorInput = document.getElementById('stationOperator');
const pointsInput = document.getElementById('stationPoints');
const connectorList = document.getElementById('connectorList');
const addConnectorButton = document.getElementById('addConnectorButton');
const chargingTypeEl = document.getElementById('stationChargingType');
const postCodeInput = document.getElementById('stationPostCode');
const placeInput = document.getElementById('stationPlace');
const privateSwitch = document.getElementById('stationPrivate');

const deleteModalEl = document.getElementById('deleteModal');
const deleteTextEl = document.getElementById('deleteStationText');
const deleteAlertEl = document.getElementById('deleteAlert');
const deleteConfirmButton = document.getElementById('deleteConfirmButton');

let options = {
  getNearestCity: () => null,   //(lat, lon) -> Stadt oder null
  onSaved: () => {},            //(station, isEdit)
  onDeleted: () => {},          //(station)
  requestLocation: () => {}     //(callback(lat, lon))
};

let editingStation = null;
let deletingStation = null;
let currentLocation = null;

//Toast anzeigen (Erfolgsmeldung oder Hinweis); Rückgabe zum späteren Ausblenden
export function showToast(message, type = 'success', { autohide = true, delay = 3500 } = {}) {
  const container = document.getElementById('toastContainer');
  if (!container || typeof bootstrap === 'undefined') {
    return { element: null, hide: () => {} };
  }

  const el = document.createElement('div');
  el.className = `toast align-items-center text-bg-${type} border-0`;
  el.setAttribute('role', type === 'danger' ? 'alert' : 'status');
  el.setAttribute('aria-live', type === 'danger' ? 'assertive' : 'polite');
  el.setAttribute('aria-atomic', 'true');
  el.innerHTML = `
    <div class="d-flex">
      <div class="toast-body"></div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Schließen"></button>
    </div>`;
  el.querySelector('.toast-body').textContent = message;
  container.appendChild(el);

  const toast = new bootstrap.Toast(el, { autohide, delay });
  el.addEventListener('hidden.bs.toast', () => el.remove());
  toast.show();
  return { element: el, hide: () => toast.hide() };
}

function hideFormAlert() {
  alertEl.className = 'alert d-none';
  alertEl.textContent = '';
}

function errorLines(err) {
  const lines = [err?.message || 'Anfrage fehlgeschlagen.'];
  if (Array.isArray(err?.details)) lines.push(...err.details);
  return lines;
}

function showFormAlert(err) {
  const lines = errorLines(err);
  alertEl.innerHTML = '';
  const title = document.createElement('div');
  title.textContent = lines[0];
  alertEl.appendChild(title);
  if (lines.length > 1) {
    const ul = document.createElement('ul');
    ul.className = 'mb-0 mt-1';
    lines.slice(1).forEach((line) => {
      const li = document.createElement('li');
      li.textContent = line;
      ul.appendChild(li);
    });
    alertEl.appendChild(ul);
  }
  alertEl.className = 'alert alert-danger';
}

//lat/lon und die automatisch zugeordnete Stadt anzeigen
function setLocation(lat, lon) {
  currentLocation = { lat, lon };
  latInput.value = Number(lat).toFixed(6);
  lonInput.value = Number(lon).toFixed(6);
  const nearest = options.getNearestCity(lat, lon);
  cityEl.textContent = nearest ? `Zugeordnet: ${nearest.name_de}` : 'Außerhalb der Städte';
}

//Live-Anzeige "Ladetyp: Normal-/Schnellladen" nach der 22-kW-Regel
function updateChargingType() {
  const powers = [...connectorList.querySelectorAll('.connector-power')]
    .map((input) => Number(input.value))
    .filter((value) => Number.isFinite(value) && value > 0);
  const fast = powers.some((power) => power > FAST_THRESHOLD_KW);
  chargingTypeEl.textContent = `Ladetyp: ${fast ? 'Schnellladen' : 'Normalladen'}`;
  chargingTypeEl.className = `small fw-semibold mb-3 ${fast ? 'text-success' : 'text-secondary'}`;
}

function createConnectorRow(connector = { type: CONNECTOR_TYPES[0], power_kw: '' }) {
  const row = document.createElement('div');
  row.className = 'row g-2 align-items-start connector-row';
  row.innerHTML = `
    <div class="col-6 col-sm-7">
      <select class="form-select connector-type" aria-label="Steckertyp" required>
        ${CONNECTOR_TYPES.map((type) => `<option value="${escapeHtml(type)}"${type === connector.type ? ' selected' : ''}>${escapeHtml(type)}</option>`).join('')}
      </select>
    </div>
    <div class="col-4 col-sm-3">
      <div class="input-group">
        <input type="number" class="form-control connector-power" aria-label="Leistung in kW" step="0.1" min="0.1" max="400" required value="${escapeHtml(connector.power_kw ?? '')}">
        <span class="input-group-text">kW</span>
      </div>
      <div class="invalid-feedback">0,1 bis 400 kW.</div>
    </div>
    <div class="col-2">
      <button type="button" class="btn btn-outline-danger btn-sm w-100 connector-remove" aria-label="Stecker entfernen" title="Stecker entfernen">×</button>
    </div>`;
  return row;
}

function resetConnectorRows(connectors) {
  connectorList.innerHTML = '';
  const list = Array.isArray(connectors) && connectors.length > 0
    ? connectors
    : [{ type: CONNECTOR_TYPES[0], power_kw: '' }];
  list.forEach((connector) => connectorList.appendChild(createConnectorRow(connector)));
  updateChargingType();
}

function clearValidation() {
  form.querySelectorAll('.is-valid, .is-invalid').forEach((el) => el.classList.remove('is-valid', 'is-invalid'));
  form.querySelectorAll('input, select').forEach((el) => el.setCustomValidity(''));
  connectorList.querySelectorAll('.invalid-feedback').forEach((el) => {
    el.textContent = '0,1 bis 400 kW.';
  });
}

//Bootstrap-Validierungsstile wie im Registrierungsformular
function markiere(input) {
  if (input.readOnly || input.type === 'checkbox') return;
  //optionale Felder: leer wieder neutral (grau), nicht grün oder rot
  if (!input.required && input.value.trim() === '') {
    input.classList.remove('is-valid', 'is-invalid');
    return;
  }
  const valid = input.checkValidity();
  input.classList.toggle('is-valid', valid);
  input.classList.toggle('is-invalid', !valid);
}

export function openCreateStation(lat, lon) {
  editingStation = null;
  form.reset();
  clearValidation();
  hideFormAlert();
  modalTitle.textContent = 'Ladesäule hinzufügen';
  submitButton.textContent = 'Hinzufügen';
  pickLocationButton.classList.add('d-none');
  setLocation(lat, lon);
  resetConnectorRows();
  bootstrap.Modal.getOrCreateInstance(stationModalEl).show();
}

export function openEditStation(station) {
  editingStation = station;
  form.reset();
  clearValidation();
  hideFormAlert();
  modalTitle.textContent = 'Ladesäule bearbeiten';
  submitButton.textContent = 'Speichern';
  pickLocationButton.classList.remove('d-none');
  operatorInput.value = station.operator || '';
  pointsInput.value = station.points ?? '';
  postCodeInput.value = station.post_code || '';
  placeInput.value = station.place || '';
  privateSwitch.checked = Boolean(station.is_private);
  setLocation(Number(station.lat), Number(station.lon));
  resetConnectorRows(station.connectors);
  bootstrap.Modal.getOrCreateInstance(stationModalEl).show();
}

export function openDeleteStation(station) {
  deletingStation = station;
  deleteAlertEl.className = 'alert alert-danger d-none';
  deleteAlertEl.textContent = '';
  deleteTextEl.textContent = `Möchten Sie die Ladesäule „${station.operator || 'Ladesäule'}“ wirklich löschen?`;
  deleteConfirmButton.disabled = false;
  bootstrap.Modal.getOrCreateInstance(deleteModalEl).show();
}

//einmalig nach dem Laden aufrufen
export function initStationForm(userOptions) {
  options = { ...options, ...userOptions };

  addConnectorButton.addEventListener('click', () => {
    connectorList.appendChild(createConnectorRow());
    updateChargingType();
  });

  connectorList.addEventListener('click', (e) => {
    const button = e.target.closest('.connector-remove');
    if (!button) return;
    const row = button.closest('.connector-row');

    //mindestens ein Stecker: Löschen verhindern und Custom Validity setzen
    if (connectorList.querySelectorAll('.connector-row').length <= 1) {
      const powerInput = row.querySelector('.connector-power');
      powerInput.setCustomValidity('Mindestens ein Stecker ist erforderlich.');
      powerInput.classList.remove('is-valid');
      powerInput.classList.add('is-invalid');
      row.querySelector('.invalid-feedback').textContent = 'Mindestens ein Stecker ist erforderlich.';
      return;
    }

    row.remove();
    updateChargingType();
  });

  form.addEventListener('input', (e) => {
    const input = e.target;
    if (!input.matches('input, select')) return;
    input.setCustomValidity('');
    if (input.classList.contains('connector-power')) {
      input.closest('.connector-row').querySelector('.invalid-feedback').textContent = '0,1 bis 400 kW.';
    }
    markiere(input);
    if (input.closest('#connectorList')) updateChargingType();
  });

  form.addEventListener('change', (e) => {
    const input = e.target;
    if (!input.matches('input, select')) return;
    markiere(input);
    if (input.closest('#connectorList')) updateChargingType();
  });

  //neuen Standort auf der Karte wählen (beim Bearbeiten): Modal kurz ausblenden, dann Klickmodus starten
  pickLocationButton.addEventListener('click', () => {
    const instance = bootstrap.Modal.getInstance(stationModalEl);
    const beginPick = () => options.requestLocation((lat, lon) => {
      setLocation(lat, lon);
      instance.show();
    });

    if (instance) {
      stationModalEl.addEventListener('hidden.bs.modal', beginPick, { once: true });
      instance.hide();
    } else {
      beginPick();
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideFormAlert();
    form.querySelectorAll('input, select').forEach(markiere);
    if (!form.checkValidity()) return;

    const rows = [...connectorList.querySelectorAll('.connector-row')];
    const connectors = rows.map((row) => ({
      type: row.querySelector('.connector-type').value,
      power_kw: Number(row.querySelector('.connector-power').value),
    }));
    const payload = {
      operator: operatorInput.value.trim(),
      points: Number(pointsInput.value),
      connectors,
      lat: currentLocation.lat,
      lon: currentLocation.lon,
      post_code: postCodeInput.value.trim() || null,
      place: placeInput.value.trim() || null,
      is_private: privateSwitch.checked,
    };

    submitButton.disabled = true;
    try {
      const isEdit = Boolean(editingStation);
      const station = isEdit
        ? await apiFetch(`/stations/${encodeURIComponent(editingStation.station_id)}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiFetch('/stations', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      bootstrap.Modal.getInstance(stationModalEl)?.hide();
      showToast(isEdit ? 'Ladesäule gespeichert.' : 'Ladesäule hinzugefügt.', 'success');
      options.onSaved(station, isEdit);
    } catch (err) {
      showFormAlert(err);
    } finally {
      submitButton.disabled = false;
    }
  });

  deleteConfirmButton.addEventListener('click', async () => {
    if (!deletingStation) return;
    deleteAlertEl.className = 'alert alert-danger d-none';
    deleteAlertEl.textContent = '';
    deleteConfirmButton.disabled = true;
    try {
      await apiFetch(`/stations/${encodeURIComponent(deletingStation.station_id)}`, { method: 'DELETE' });
      const station = deletingStation;
      deletingStation = null;
      bootstrap.Modal.getInstance(deleteModalEl)?.hide();
      showToast('Ladesäule gelöscht.', 'success');
      options.onDeleted(station);
    } catch (err) {
      deleteConfirmButton.disabled = false;
      deleteAlertEl.textContent = errorLines(err).join(' ');
      deleteAlertEl.className = 'alert alert-danger';
    }
  });
}
