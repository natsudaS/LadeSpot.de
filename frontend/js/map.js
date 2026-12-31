//JavaScript-Code, um die Map-Darstellung und damit verknüpfte Funktionen zu ermöglichen

//nötige Imports
import {CircleMarker, DefaultIcon, LayerGroup, LeafletMap, Marker, TileLayer} from 'leaflet';
import {escapeHtml, initStationCards, refreshFavoriteHearts, showCityPrompt, showCityStations, showNoSource, showStationList, stationBadges} from './stationCards.js';
import {initStationChart, updateStationChart} from './stationChart.js';
import {initStationForm, openCreateStation, openDeleteStation, openEditStation, showToast} from './stationForm.js';
  

  //Map-Initialisierung
    //Start in der Deutschland-Übersicht; zuletzt genutzte Ansicht oder Heimatstadt nach Login (siehe applyStartView)
    const map = new LeafletMap('map').setView([51.1657, 10.4515], 6); //Deutschland
    //const map = new LeafletMap('map').setView([53.6288, 11.4148], 8); //Schwerin (Testing)
    new TileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> | Ladesäulen: <a href="https://www.bundesnetzagentur.de/">Bundesnetzagentur</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.de">CC BY 4.0</a>' }).addTo(map);
      
    const cityLayer = new LayerGroup().addTo(map);
    const stationsLayer = new LayerGroup();
    const communityLayer = new LayerGroup().addTo(map); //Community-Säulen (immer sichtbar, auch ohne Stadt)
  
    const defaultIcon = new DefaultIcon(); //normal
    const favoriteIcon = new DefaultIcon({color: 'crimson'}); //Favoriten
      
  //Arbeitsspeicher
    let citiesData = [];

    const cityStationLoads = new Map();

    //Favoriten liegen in der DB (GET /favorites); Map: station_id -> vollständige Säule + source + city_slug
    const favoritesMap = new Map();

    function sourceOf(station) {
      return station?.source === 'community' ? 'community' : 'bnetza';
    }

    function showFavoriteError(err, fallback) {
      showToast(err?.message || fallback, 'danger');
    }
    const stationMarkersMap = new Map();
    const stationDataById = new Map();

    //Community-Säulen: Cache der Backend-Antworten und IDs der Marker je Gruppe
    const communityCache = new Map();
    const cityCommunityIds = new Set();   //Community-Säulen der gewählten Stadt
    const citylessCommunityIds = new Set(); //Community-Säulen ohne Stadt ("Außerhalb der Städte")
    let cityCommunitySync = 0;

    function favoritesChanged() {
      renderFavoritesList();
      refreshFavoriteHearts();

      if (filters.favoritesOnly) {
        applyMarkerFilter();
        refreshCards();
      }
    }

    //Favoriten nach dem Login aus der DB laden und Säulendaten dazu auflösen
    async function loadFavoritesFromDb() {
      let list;
      try {
        list = await apiFetch('/favorites');
      } catch (err) {
        console.error('Fehler beim Laden der Favoriten:', err);
        return;
      }
      if (!Array.isArray(list)) return;

      const entries = [];
      const bnetzaByCity = new Map();

      for (const fav of list) {
        if (fav.source === 'community') {
          //Community: vollständige Säule über die eigene API holen
          try {
            const station = await apiFetch(`/stations/${encodeURIComponent(fav.station_id)}`);
            entries.push([fav.station_id, { ...station, city_slug: station.city_slug ?? fav.city_slug, source: 'community' }]);
            addStationMarker(station, 'community', station.city_slug ?? null);
          } catch (err) {
            console.warn('Favorit nicht mehr verfügbar:', fav.station_id, err?.status);
          }
        } else {
          //BNetzA: Säule in der Stadt des Favoriten suchen (die Säulenliste lädt auch die Marker)
          if (!fav.city_slug) continue;
          if (!bnetzaByCity.has(fav.city_slug)) bnetzaByCity.set(fav.city_slug, []);
          bnetzaByCity.get(fav.city_slug).push(fav);
        }
      }

      for (const [city_slug, favs] of bnetzaByCity) {
        try {
          const stations = await loadCityStations(city_slug);
          for (const fav of favs) {
            const station = stations.find((s) => s.station_id === fav.station_id);
            if (station) {
              entries.push([fav.station_id, { ...station, city_slug, source: 'bnetza' }]);
            }
          }
        } catch (err) {
          console.error(`Fehler beim Laden der Favoriten-Säulen für ${city_slug}:`, err);
        }
      }

      if (entries.length === 0) return;
      entries.forEach(([stationId, data]) => {
        favoritesMap.set(stationId, data);
        stationMarkersMap.get(stationId)?.setIcon(favoriteIcon);
      });
      favoritesChanged();
      applyMarkerFilter();
      refreshCards();
    }

    async function removeFavorite(stationId) {
      const entry = favoritesMap.get(stationId);
      if (!entry) return;

      //sofort ändern; bei Fehler zurücknehmen
      favoritesMap.delete(stationId);
      stationMarkersMap.get(stationId)?.setIcon(defaultIcon);
      favoritesChanged();

      try {
        await apiFetch(`/favorites/${sourceOf(entry)}/${encodeURIComponent(stationId)}`, { method: 'DELETE' });
      } catch (err) {
        favoritesMap.set(stationId, entry);
        stationMarkersMap.get(stationId)?.setIcon(favoriteIcon);
        favoritesChanged();
        showFavoriteError(err, 'Favorit konnte nicht entfernt werden.');
      }
    }

    async function toggleFavorite(station, city_slug, source = sourceOf(station)) {
      const stationId = station.station_id;
      if (favoritesMap.has(stationId)) return removeFavorite(stationId);

      const { distanceKm, ...stationData } = station; //Entfernung wird nicht gespeichert
      const entry = { ...stationData, source, city_slug: city_slug ?? station.city_slug ?? null };

      //sofort ändern; bei Fehler zurücknehmen
      favoritesMap.set(stationId, entry);
      stationMarkersMap.get(stationId)?.setIcon(favoriteIcon);
      favoritesChanged();

      try {
        await apiFetch('/favorites', {
          method: 'POST',
          body: JSON.stringify({ source, station_id: stationId, city_slug: entry.city_slug }),
        });
      } catch (err) {
        favoritesMap.delete(stationId);
        stationMarkersMap.get(stationId)?.setIcon(defaultIcon);
        favoritesChanged();
        showFavoriteError(err, 'Favorit konnte nicht gespeichert werden.');
      }
    }

  //Filter für Karte und Kacheln
    const filters = {
      fastOnly: false,      //Schalter "Nur Schnelllader"
      favoritesOnly: false, //Schalter "Nur Favoriten" (nur eingeloggt)
      showBNetzA: true,     //Schalter "BNetzA anzeigen"
      showCommunity: true,  //Schalter "Community anzeigen"
      mineOnly: false,      //Schalter "Nur meine Säulen" (nur eingeloggt)
      userPosition: null  //{lat, lon}, solange "In meiner Nähe" aktiv ist
    };
    let selectedCity = null;

    function isFastCharger(station) {
      return station.charging_type === 'Schnellladeeinrichtung';
    }

    //Luftlinie zwischen zwei Punkten in km (Haversine-Formel)
    function distanceKm(a, b) {
      const toRad = (deg) => deg * Math.PI / 180;
      const dLat = toRad(b.lat - a.lat);
      const dLon = toRad(b.lon - a.lon);
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
      return 6371 * 2 * Math.asin(Math.sqrt(h));
    }

  //Städte laden
    async function getCitiesData() { 
      if (Array.isArray(citiesData) && citiesData.length > 0) { return citiesData; } 
      
      try {
        const cachedCities = sessionStorage.getItem('citiesData'); 
        if (cachedCities) { 
          const parsed = JSON.parse(cachedCities);
          if (Array.isArray(parsed)) {
            citiesData = parsed;
            console.log('Städte aus sessionStorage geladen'); 
            return citiesData;
          }
        }
      } catch (e) { 
        console.error('Fehler beim Lesen aus sessionStorage:', e); 
      }  
      
      try { 
        const response = await fetch('https://infranode.dev/api/v1/cities'); 

        if (!response.ok) {
          throw new Error(`HTTP-Fehler! Status: ${response.status}`);
        }

        const responseData = await response.json(); 
        citiesData = Array.isArray(responseData?.data) ? responseData.data : [];

        if (citiesData.length > 0) {
          try {
            sessionStorage.setItem('citiesData', JSON.stringify(citiesData));
            console.log('Städte frisch von der API geladen und im sessionStorage gespeichert'); 
          } catch (storageError) {
            console.warn('Konnte nicht im sessionStorage speichern:', storageError);
          }
        }
      } catch (error) { 
        console.error('Fehler beim Laden der Städte-Daten:', error); 
        citiesData = [];
      }
      return citiesData; 
    }

  //Städtemarker anzeigen(Zoomstufe 6-10)
    async function loadCityMarkers() { 
      console.log("loadCityMarkers() called")
      
      try { 
        const cities = await getCitiesData();

        cities.forEach(city => {  
          if (city.geo && city.geo.lat && city.geo.lon) { 
            const cityMarker = new Marker([city.geo.lat, city.geo.lon]); 
            cityMarker.bindPopup(`<b>${city.name_de}</b><br />Klicke zum Heranzoomen`);

            cityMarker.on('pointerover', function () { this.openPopup(); });
            cityMarker.on('pointerout', function () { this.closePopup(); });

            cityMarker.on('click', () => selectCity(city));

            cityLayer.addLayer(cityMarker);
          }
        });

        fillCitySelect(cities);
        applyStartView(cities);
        //Beim Kartenstart: Community-Säulen ohne Stadt (city=none) und ggf. die der Startstadt laden
        syncCommunityMarkers();
      } catch (error) {
        console.error('Fehler beim Laden der Städte-Marker:', error);
      }

      if (Auth.isLoggedIn()) {
        loadFavoritesFromDb();
        renderSidebar();
      }
    }

      //Stadt-Auswahl-Dropdown über der Karte
    const citySelect = document.getElementById("citySelect");
    const OUTSIDE_CITY = { slug: 'none', name_de: 'Außerhalb der Städte', geo: null };

    function fillCitySelect(cities) {
      if (cities.length === 0) {
        citySelect.innerHTML = '<option value="">Städte konnten nicht geladen werden</option>';
        return;
      }

      //erster Eintrag als Platzhalter für die Deutschland-Übersicht (nicht selbst auswählbar)
      citySelect.innerHTML = '<option value="" disabled>– Stadt wählen –</option>';
      cities
        .slice()
        .sort((a, b) => a.name_de.localeCompare(b.name_de, "de"))
        .forEach((city) => citySelect.add(new Option(city.name_de, city.slug)));
      //eigener Eintrag für Community-Säulen ohne Stadt (Backend-Filter city=none)
      citySelect.add(new Option(OUTSIDE_CITY.name_de, OUTSIDE_CITY.slug));

      citySelect.disabled = false;
      syncCitySelect();
      refreshCards(); //Start in der Übersicht: noch keine Stadt -> Hinweis statt Kacheln
    }

    //Startansicht der Karte:
    //- direkt nach dem Login (Weiterleitung): Heimatstadt des Users, sonst zuletzt genutzte Ansicht
    //- sonst (Navigation/Reload): zuletzt genutzte Ansicht, sonst Deutschland-Übersicht
    const MAP_VIEW_KEY = 'mapView';

    function applyStartView(cities) {
      const afterLogin = sessionStorage.getItem('zoomToHomeCity') === '1';
      sessionStorage.removeItem('zoomToHomeCity');

      if (afterLogin) {
        const homeCitySlug = Auth.isLoggedIn() ? Auth.getUser()?.home_city : null;
        const homeCity = homeCitySlug
          ? cities.find((city) => city.slug === homeCitySlug && city.geo?.lat && city.geo?.lon)
          : null;
        if (homeCity) {
          zoomToCity(homeCity, 10);
          return;
        }
      }

      try {
        const saved = JSON.parse(sessionStorage.getItem(MAP_VIEW_KEY));
        if (saved && Number.isFinite(saved.lat) && Number.isFinite(saved.lng) && Number.isFinite(saved.zoom)) {
          map.setView([saved.lat, saved.lng], saved.zoom);
        }
      } catch (err) {
        console.error('Fehler beim Lesen der Kartenansicht:', err);
      }
    }

    //bei jedem Ende einer Kartenbewegung die aktuelle Ansicht merken
    function saveMapView() {
      const center = map.getCenter();
      sessionStorage.setItem(MAP_VIEW_KEY, JSON.stringify({
        lat: center.lat,
        lng: center.lng,
        zoom: map.getZoom()
      }));
    }

    map.on('moveend', saveMapView);

    //Dropdown zeigt die gewählte Stadt, ohne Stadt (Übersicht) den Platzhalter
    function syncCitySelect() {
      citySelect.value = selectedCity ? selectedCity.slug : "";
    }

    //Stadt setzen, wenn sie sich durch Zoomen/Verschieben der Karte ändert (Kacheln nur bei Wechsel neu laden)
    function setSelectedCity(city) {
      if (city === selectedCity) return;
      selectedCity = city;
      syncCitySelect();
      loadCityCommunity(city?.slug ?? null);
      refreshCards();
    }

    //Stadt, deren Mittelpunkt im mittleren Bereich der Karte liegt (30 % der Höhe/Breite um die Kartenmitte).
    //Liegen mehrere dort, bleibt die bisherige Stadt; sonst gewinnt die der Mitte nächstgelegene.
    function cityInMapCenter(bounds) {
      const center = map.getCenter();
      const ne = bounds.getNorthEast();
      const sw = bounds.getSouthWest();
      const halfLat = (ne.lat - sw.lat) * 0.15;
      const halfLng = (ne.lng - sw.lng) * 0.15;

      const candidates = citiesData.filter((city) =>
        city.geo?.lat && city.geo?.lon &&
        Math.abs(city.geo.lat - center.lat) <= halfLat &&
        Math.abs(city.geo.lon - center.lng) <= halfLng
      );

      if (candidates.includes(selectedCity)) return selectedCity;
      return nearestCityOf(candidates, { lat: center.lat, lon: center.lng });
    }

    function nearestCityOf(cities, point) {
      let nearest = null;
      let nearestDistance = Infinity;
      cities.forEach((city) => {
        const d = distanceKm(point, city.geo);
        if (d < nearestDistance) {
          nearestDistance = d;
          nearest = city;
        }
      });
      return nearest;
    }

    //beim Zoomen/Verschieben (ab Zoomstufe 10): Kacheln folgen der Karte.
    //Die bisherige Stadt bleibt, bis eine andere Stadt in die Kartenmitte rückt.
    function followMapCity(bounds) {
      const central = cityInMapCenter(bounds);
      if (central) {
        setSelectedCity(central);
        return;
      }

      //aus der Übersicht hineingezoomt, aber keine Stadt genau in der Mitte:
      //die der Mitte nächstgelegene Stadt im Kartenausschnitt nehmen
      if (!selectedCity) {
        const center = map.getCenter();
        const inView = citiesData.filter((city) => city.geo?.lat && city.geo?.lon && bounds.contains([city.geo.lat, city.geo.lon]));
        const nearest = nearestCityOf(inView, { lat: center.lat, lon: center.lng });
        if (nearest) setSelectedCity(nearest);
      }
    }

    citySelect.addEventListener("change", () => {
      const city = citySelect.value === OUTSIDE_CITY.slug
        ? OUTSIDE_CITY
        : citiesData.find((c) => c.slug === citySelect.value);
      if (city) selectCity(city);
    });

    //Stadt wählen (Dropdown oder Städtemarker): "In meiner Nähe" beenden, Karte hinzoomen, Kacheln laden
    function selectCity(city) {
      stopNearby();
      selectedCity = city;
      citySelect.value = city.slug;
      if (city.geo?.lat && city.geo?.lon) {
        map.setView([city.geo.lat, city.geo.lon], 10);
      }
      loadCityCommunity(city.slug);
      refreshCards();
    }

    //wie "Stadt wählen", aber ohne "In meiner Nähe" zu beenden (für die Startansicht)
    function zoomToCity(city, zoom) {
      selectedCity = city;
      citySelect.value = city.slug;
      map.setView([city.geo.lat, city.geo.lon], zoom);
      refreshCards();
    }

    //Kacheln passend zu Stadt und Filtern anzeigen:
    //ohne Filter serverseitig paginiert, mit Filter die komplette Liste im Browser filtern/sortieren
    function refreshCards(forceChart = false) {
      //Favoritenliste hängt auch an Stadt und Schnelllader-Filter
      if (Auth.isLoggedIn()) {
        renderFavoritesList();
      }

      //beide Quellschalter aus: Hinweis "Keine Datenquelle gewählt" (Karte, Kacheln, Chart)
      const anySource = filters.showBNetzA || filters.showCommunity;
      const sourcesKey = `${filters.showBNetzA}|${filters.showCommunity}|${filters.mineOnly}`;

      //Diagramm: Zahlen der gewählten Stadt, Schnellladen hervorheben, wenn der Filter aktiv ist
      updateStationChart(selectedCity, filters.fastOnly, anySource, sourcesKey, forceChart);

      if (!anySource) {
        showNoSource();
        return;
      }

      if (!selectedCity) {
        //Übersicht: mit "Nur Favoriten" alle Favoriten aus allen Städten zeigen, sonst Hinweis "Stadt wählen"
        if (filters.favoritesOnly) {
          showAllFavorites();
        } else {
          showCityPrompt();
        }
        return;
      }
      const city = selectedCity;
      const { fastOnly, favoritesOnly, userPosition, showBNetzA, showCommunity, mineOnly } = filters;

      //nur BNetzA ohne weitere clientseitige Filter: serverseitige Paginierung über InfraNode bleibt
      if (!fastOnly && !favoritesOnly && !userPosition && !mineOnly && showBNetzA && !showCommunity && city.slug !== OUTSIDE_CITY.slug) {
        showCityStations(city);
        return;
      }

      const what = mineOnly
        ? (fastOnly ? 'Eigene Schnelllader' : 'Eigene Säulen')
        : favoritesOnly
          ? (fastOnly ? 'Schnelllader-Favoriten' : 'Favoriten')
          : (fastOnly ? 'Schnelllader' : 'Ladesäulen');
      const title = userPosition
        ? `${what} in Ihrer Nähe (${city.name_de})`
        : city.slug === OUTSIDE_CITY.slug
          ? `${what} außerhalb der Städte`
          : `${what} in ${city.name_de}`;

      showStationList(city, { title, label: what }, async () => {
        const loads = [];
        //BNetzA: kann nicht filtern -> Schnelllader im Browser filtern ("Nur meine Säulen" gilt nur für Community);
        //BNetzA hat keine stadtlosen Säulen
        if (showBNetzA && !mineOnly && city.slug !== OUTSIDE_CITY.slug) {
          loads.push(loadCityStations(city.slug).then((list) => (fastOnly ? list.filter(isFastCharger) : list)));
        }
        //Community: Filter (Stadt, Schnelllader, nur meine) erledigt das Backend
        if (showCommunity) {
          loads.push(fetchCommunityStations(city.slug));
        }
        const results = await Promise.allSettled(loads);
        if (results.length > 0 && results.every((r) => r.status === 'rejected')) {
          throw results[0].reason;
        }
        let list = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));

        if (favoritesOnly) {
          list = list.filter((s) => favoritesMap.has(s.station_id));
        }
        if (userPosition) {
          //Kopien mit Entfernung anlegen (Originale werden auch von Markern und Favoriten genutzt)
          list = list
            .filter((s) => s.lat && s.lon)
            .map((s) => ({ ...s, distanceKm: distanceKm(userPosition, s) }))
            .sort((a, b) => a.distanceKm - b.distanceKm);
        }
        return list;
      });
    }

    //alle gespeicherten Favoriten als Kacheln (ohne gewählte Stadt), nach Ort sortiert
    function showAllFavorites() {
      const what = filters.fastOnly ? 'Schnelllader-Favoriten' : 'Favoriten';
      showStationList(null, { title: `Alle ${what}`, label: what }, async () =>
        [...favoritesMap.values()]
          .filter((s) => !filters.fastOnly || isFastCharger(s))
          .sort((a, b) => String(a.place ?? '').localeCompare(String(b.place ?? ''), 'de'))
      );
    }

    //Stadt einer Säule bestimmen (für Favoriten-Kacheln ohne gewählte Stadt)
    function cityForStation(station) {
      return citiesData.find((c) => c.slug === station.city_slug) ?? null;
    }

    //gehört die Säule zur Stadt? ("Außerhalb der Städte": Säulen ohne Stadt)
    function favoriteInCity(station, city) {
      if (!station || !city) return false;
      if (city.slug === OUTSIDE_CITY.slug) return !station.city_slug;
      return station.city_slug === city.slug;
    }

  //Schalter "Nur Schnelllader": Marker auf der Karte und Kacheln filtern
    const fastOnlySwitch = document.getElementById("fastOnlySwitch");

    function markerMatchesFilter(stationId) {
      const station = stationDataById.get(stationId);
      const isCommunity = station?.source === 'community';
      if (isCommunity) {
        if (!filters.showCommunity) return false;
      } else if (!filters.showBNetzA || filters.mineOnly) {
        //"Nur meine Säulen" gilt nur für Community-Säulen, BNetzA-Säulen sind nie eigene
        return false;
      }
      return (!filters.fastOnly || (station && isFastCharger(station))) &&
             (!filters.favoritesOnly || favoritesMap.has(stationId));
    }

    //alle geladenen Marker an die aktuellen Filter anpassen
    function applyMarkerFilter() {
      stationMarkersMap.forEach((marker, stationId) => {
        const station = stationDataById.get(stationId);
        const layer = station?.source === 'community' ? communityLayer : stationsLayer;
        if (markerMatchesFilter(stationId)) {
          layer.addLayer(marker);
        } else {
          layer.removeLayer(marker);
        }
      });
    }

    fastOnlySwitch.addEventListener("change", () => {
      filters.fastOnly = fastOnlySwitch.checked;
      applyMarkerFilter();
      refreshCards(); //aktualisiert auch Favoritenliste und Diagramm
      syncCommunityMarkers(); //Community-Filter (charging_type) hängt am Schnelllader-Schalter
    });

  //Schalter "BNetzA anzeigen" und "Community anzeigen": wirken auf Karte, Kacheln und Chart
    const bnetzaSwitch = document.getElementById("bnetzaSwitch");
    const communitySwitch = document.getElementById("communitySwitch");

    bnetzaSwitch.addEventListener("change", () => {
      filters.showBNetzA = bnetzaSwitch.checked;
      applyMarkerFilter();
      refreshCards();
    });

    communitySwitch.addEventListener("change", () => {
      filters.showCommunity = communitySwitch.checked;
      if (filters.showCommunity) {
        syncCommunityMarkers();
      }
      applyMarkerFilter();
      refreshCards();
    });

    //Diagramm: Klick auf "Schnellladen" schaltet den Schalter um (als hätte man ihn selbst geklickt)
    initStationChart({
      loadStations: loadStatsStations,
      onFastSliceClick: () => {
        fastOnlySwitch.checked = !fastOnlySwitch.checked;
        fastOnlySwitch.dispatchEvent(new Event("change"));
      }
    });

  //Schalter "Nur Favoriten": nur eingeloggt sichtbar, filtert Marker und Kacheln
    const favoritesOnlySwitch = document.getElementById("favoritesOnlySwitch");
    const mineOnlySwitch = document.getElementById("mineOnlySwitch");

    if (Auth.isLoggedIn()) {
      document.getElementById("favoritesOnlyWrapper").classList.remove("d-none");
      document.getElementById("mineOnlyWrapper").classList.remove("d-none");
    }

    favoritesOnlySwitch.addEventListener("change", () => {
      filters.favoritesOnly = favoritesOnlySwitch.checked;
      applyMarkerFilter();
      refreshCards();
    });

  //Schalter "Nur meine Säulen": nur eingeloggt sichtbar, Backend-Filter mine=true für Community-Säulen
    mineOnlySwitch.addEventListener("change", () => {
      filters.mineOnly = mineOnlySwitch.checked;
      applyMarkerFilter();
      refreshCards();
      syncCommunityMarkers();
    });

  //"Ladesäulen in meiner Nähe": Standort per Geolocation-API des Browsers, nächste Stadt suchen,
  //Säulen nach Entfernung sortiert als Kacheln zeigen
    const nearbyButton = document.getElementById("nearbyButton");
    const nearbyButtonText = document.getElementById("nearbyButtonText");
    const nearbyMessage = document.getElementById("nearbyMessage");
    let userMarker = null;

    function showNearbyMessage(text, isError) {
      nearbyMessage.textContent = text;
      nearbyMessage.classList.toggle("text-danger", isError);
      nearbyMessage.classList.toggle("text-muted", !isError);
      nearbyMessage.classList.remove("d-none");
    }

    function setNearbyButton(state) { //"idle" | "loading" | "active"
      nearbyButton.disabled = state === "loading";
      nearbyButton.classList.toggle("active", state === "active");
      nearbyButton.setAttribute("aria-pressed", String(state === "active"));
      nearbyButtonText.textContent = {
        idle: "Ladesäulen in meiner Nähe",
        loading: "Standort wird ermittelt …",
        active: "Nähe-Suche beenden"
      }[state];
    }

    function stopNearby() {
      filters.userPosition = null;
      if (userMarker) {
        userMarker.remove();
        userMarker = null;
      }
      setNearbyButton("idle");
      nearbyMessage.classList.add("d-none");
    }

    nearbyButton.addEventListener("click", () => {
      //zweiter Klick: Nähe-Suche beenden und wieder die normale Stadtliste zeigen
      if (filters.userPosition) {
        stopNearby();
        refreshCards();
        return;
      }

      if (!("geolocation" in navigator)) {
        showNearbyMessage("Ihr Browser unterstützt keine Standortabfrage.", true);
        return;
      }

      nearbyMessage.classList.add("d-none");
      setNearbyButton("loading");

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const position = { lat: pos.coords.latitude, lon: pos.coords.longitude };

          //nächstgelegene der 84 Städte bestimmen
          const citiesWithGeo = citiesData.filter((city) => city.geo?.lat && city.geo?.lon);
          const nearestCity = nearestCityOf(citiesWithGeo, position);
          const nearestDistance = nearestCity ? distanceKm(position, nearestCity.geo) : Infinity;

          if (!nearestCity) {
            setNearbyButton("idle");
            showNearbyMessage("Die Städteliste konnte nicht geladen werden. Bitte laden Sie die Seite neu.", true);
            return;
          }

          filters.userPosition = position;
          selectedCity = nearestCity;
          citySelect.value = nearestCity.slug;
          loadCityCommunity(nearestCity.slug);
          setNearbyButton("active");

          //eigenen Standort als blauen Punkt markieren und dorthin zoomen
          userMarker = new CircleMarker([position.lat, position.lon], {
            radius: 8, color: "#fff", weight: 2, fillColor: "#0d6efd", fillOpacity: 1
          }).bindTooltip("Sie sind hier").addTo(map);
          map.setView([position.lat, position.lon], 13);

          if (nearestDistance > 30) {
            showNearbyMessage(`Keine der 84 Städte liegt in Ihrer Nähe. Angezeigt wird die nächstgelegene: ${nearestCity.name_de} (ca. ${Math.round(nearestDistance)} km entfernt).`, false);
          }

          refreshCards();
        },
        (error) => {
          setNearbyButton("idle");
          const messages = {
            1: "Der Standortzugriff wurde verweigert. Erlauben Sie ihn in den Browser-Einstellungen, um Ladesäulen in Ihrer Nähe zu sehen.",
            2: "Ihr Standort konnte nicht ermittelt werden.",
            3: "Die Standortabfrage hat zu lange gedauert. Bitte versuchen Sie es erneut."
          };
          showNearbyMessage(messages[error.code] || "Ihr Standort konnte nicht ermittelt werden.", true);
        },
        { timeout: 10000, maximumAge: 300000 }
      );
    });

    //Kachel angeklickt: zur Säule zoomen und ihren Marker hervorheben
    async function showStationOnMap(station, city) {
      if (!station?.lat || !station?.lon) return;

      document.getElementById("map").scrollIntoView({ behavior: "smooth", block: "center" });
      map.setView([station.lat, station.lon], 16);

      //Community-Marker sind bereits geladen (Stadt oder "Außerhalb der Städte")
      if (station.source === 'community') {
        stationMarkersMap.get(station.station_id)?.openTooltip();
        return;
      }

      //Marker der Stadt laden (falls noch nicht geschehen) und Säulen-Ebene sofort zeigen.
      //Bei "Alle Favoriten" gibt es keine gewählte Stadt -> aus der Säule ableiten
      city ??= cityForStation(station);
      if (!city) return;
      try {
        await loadCityStations(city.slug);
      } catch {
        return; //Fehler wurde schon in fetchCityStations protokolliert
      }
      if (map.hasLayer(cityLayer)) map.removeLayer(cityLayer);
      if (!map.hasLayer(stationsLayer)) map.addLayer(stationsLayer);

      stationMarkersMap.get(station.station_id)?.openTooltip();
    }

    initStationCards(showStationOnMap, {
      enabled: Auth.isLoggedIn(), //Herz auf den Kacheln nur eingeloggt
      isFavorite: (stationId) => favoritesMap.has(stationId),
      toggle: (station, city) => toggleFavorite(station, city?.slug ?? station.city_slug), //bei "Alle Favoriten" ist city null
      actions: {
        canManage: (station) => Auth.isLoggedIn() && station.source === 'community' && station.is_own,
        edit: (station) => openEditStation(station),
        remove: (station) => openDeleteStation(station)
      }
    });

  //eigene Community-Säulen anlegen, bearbeiten und löschen (js/stationForm.js)
    //nächste Stadt per vorhandener Distanzfunktion, höchstens 25 km entfernt
    function findNearestCity(lat, lon) {
      const point = { lat, lon };
      let nearest = null;
      let nearestDistance = Infinity;
      citiesData.forEach((city) => {
        if (!city?.geo?.lat || !city?.geo?.lon) return;
        const d = distanceKm(point, city.geo);
        if (d < nearestDistance) {
          nearestDistance = d;
          nearest = city;
        }
      });
      return nearestDistance <= 25 ? nearest : null;
    }

    let locationPick = null; //{ callback, hint }

    function stopLocationPick() {
      if (!locationPick) return;
      map.getContainer().style.cursor = '';
      document.removeEventListener('keydown', onPickKeydown);
      map.off('click', onMapClickForLocation);
      locationPick.hint.hide();
      locationPick = null;
      addStationButton.classList.remove('active');
      addStationButton.setAttribute('aria-pressed', 'false');
      addStationButton.textContent = '+ Ladesäule hinzufügen';
    }

    function onPickKeydown(event) {
      if (event.key === 'Escape') stopLocationPick();
    }

    function onMapClickForLocation(event) {
      const callback = locationPick.callback;
      const { lat, lng } = event.latlng;
      stopLocationPick();
      callback(lat, lng);
    }

    function startLocationPick(callback) {
      stopLocationPick();
      locationPick = {
        callback,
        hint: showToast('Klicke auf die Karte, um den Standort zu wählen', 'primary', { autohide: false })
      };
      map.getContainer().style.cursor = 'crosshair';
      map.on('click', onMapClickForLocation);
      document.addEventListener('keydown', onPickKeydown);
      addStationButton.classList.add('active');
      addStationButton.setAttribute('aria-pressed', 'true');
      addStationButton.textContent = 'Standort wählen … (Esc bricht ab)';
    }

    const addStationButton = document.getElementById('addStationButton');
    if (Auth.isLoggedIn()) {
      addStationButton.classList.remove('d-none');
      addStationButton.addEventListener('click', () => {
        if (locationPick) {
          stopLocationPick();
          return;
        }
        startLocationPick((lat, lon) => openCreateStation(lat, lon));
      });
    }

    //nach Anlegen/Ändern/Löschen: Cache leeren, Marker/Kacheln/Chart neu laden
    function reloadCommunityAfterChange() {
      clearCommunityCache();
      syncCommunityMarkers();
      refreshCards(true);
    }

    initStationForm({
      getNearestCity: findNearestCity,
      requestLocation: (callback) => startLocationPick(callback),
      onSaved: (station) => {
        if (favoritesMap.has(station.station_id)) {
          const old = favoritesMap.get(station.station_id);
          favoritesMap.set(station.station_id, { ...station, source: 'community', city_slug: station.city_slug ?? old.city_slug });
          favoritesChanged();
        }
        reloadCommunityAfterChange();
      },
      onDeleted: (station) => {
        if (favoritesMap.delete(station.station_id)) favoritesChanged();
        reloadCommunityAfterChange();
      }
    });

  //Community-Säulen vom eigenen Backend
    //Filter (Stadt, Schnelllader, nur meine) erledigt das Backend; Antworten werden im Cache gehalten
    function fetchCommunityStations(city_slug, { useFastFilter = true } = {}) {
      const key = `${city_slug}|${useFastFilter && filters.fastOnly}|${filters.mineOnly}`;
      if (communityCache.has(key)) return communityCache.get(key);

      const params = new URLSearchParams({ city: city_slug });
      if (useFastFilter && filters.fastOnly) params.set('charging_type', 'Schnellladeeinrichtung');
      if (filters.mineOnly && Auth.isLoggedIn()) params.set('mine', 'true');

      const load = apiFetch(`/stations?${params}`)
        .then((list) => (Array.isArray(list) ? list : []))
        .catch((error) => {
          communityCache.delete(key); //bei Fehler später erneut versuchen
          throw error;
        });
      communityCache.set(key, load);
      return load;
    }

    //nach Anlegen/Ändern/Löschen einer Community-Säule den Cache leeren
    function clearCommunityCache() {
      communityCache.clear();
    }

    //alle Säulen einer Stadt für das Diagramm (je nach Quellschaltern)
    async function loadStatsStations(city_slug) {
      const loads = [];
      //BNetzA hat keine stadtlosen Säulen ("Außerhalb der Städte" = city=none)
      if (filters.showBNetzA && !filters.mineOnly && city_slug !== OUTSIDE_CITY.slug) loads.push(loadCityStations(city_slug));
      if (filters.showCommunity) loads.push(fetchCommunityStations(city_slug, { useFastFilter: false }));
      const results = await Promise.allSettled(loads);
      return results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
    }

    function removeStationMarkers(ids) {
      ids.forEach((stationId) => {
        const marker = stationMarkersMap.get(stationId);
        const data = stationDataById.get(stationId);
        if (marker) {
          (data?.source === 'community' ? communityLayer : stationsLayer).removeLayer(marker);
        }
        stationMarkersMap.delete(stationId);
        stationDataById.delete(stationId);
      });
      ids.clear();
    }

    function addCommunityMarkers(stations, ids) {
      stations.forEach((station) => {
        const marker = addStationMarker(station, 'community', station.city_slug ?? null);
        if (marker) ids.add(station.station_id);
      });
    }

    //Community-Säulen der gewählten Stadt (null = Deutschland-Übersicht)
    async function loadCityCommunity(city_slug) {
      const sync = ++cityCommunitySync;
      removeStationMarkers(cityCommunityIds);
      if (!filters.showCommunity || !city_slug || city_slug === 'none') return;

      let stations;
      try {
        stations = await fetchCommunityStations(city_slug);
      } catch (error) {
        console.error(`Fehler beim Laden der Community-Säulen für ${city_slug}:`, error);
        return;
      }
      if (sync !== cityCommunitySync || !filters.showCommunity) return; //inzwischen andere Stadt/Filter
      addCommunityMarkers(stations, cityCommunityIds);
    }

    //Community-Säulen ohne Stadt (city=none): bleiben auch in der Übersicht auf der Karte
    async function loadCitylessCommunity() {
      if (!filters.showCommunity) return;
      let stations;
      try {
        stations = await fetchCommunityStations('none');
      } catch (error) {
        console.error('Fehler beim Laden der Community-Säulen ohne Stadt:', error);
        return;
      }
      if (!filters.showCommunity) return;
      removeStationMarkers(citylessCommunityIds);
      addCommunityMarkers(stations, citylessCommunityIds);
    }

    //Marker der Community-Quelle für die aktuelle Stadt und "Außerhalb der Städte" aktualisieren
    function syncCommunityMarkers() {
      loadCityCommunity(selectedCity?.slug ?? null);
      loadCitylessCommunity();
    }

  //Ladesäulenmarker (Zoomstufe > 9)
    //gibt ein Promise mit allen Säulen der Stadt zurück, damit man auf das Laden warten kann
    //(z.B. beim Klick auf eine Kachel oder für die gefilterten Kacheln)
    function loadCityStations(city_slug) {
      if (!cityStationLoads.has(city_slug)) {
        const load = fetchCityStations(city_slug).catch((error) => {
          cityStationLoads.delete(city_slug); //bei Fehler später erneut versuchen dürfen
          throw error;
        });
        cityStationLoads.set(city_slug, load);
      }
      return cityStationLoads.get(city_slug);
    }

    //Popup für eigene Community-Säulen: Favorit, Bearbeiten und Löschen
    function createOwnStationPopup(station, city_slug) {
      const container = document.createElement('div');
      container.innerHTML = `
        <div class="fw-semibold mb-2">${escapeHtml(station.operator || 'Ladesäule')}</div>
        <div class="mb-2">${stationBadges(station)}</div>
        <div class="d-flex flex-wrap gap-2">
          <button type="button" class="btn btn-outline-danger btn-sm" data-fav>♥ Favorit</button>
          <button type="button" class="btn btn-outline-secondary btn-sm" data-edit>Bearbeiten</button>
          <button type="button" class="btn btn-outline-danger btn-sm" data-delete>Löschen</button>
        </div>`;
      const favButton = container.querySelector('[data-fav]');
      const updateFavButton = () => {
        const isFav = favoritesMap.has(station.station_id);
        favButton.textContent = isFav ? '♥ Favorit entfernen' : '♥ Favorit';
        favButton.classList.toggle('btn-danger', isFav);
        favButton.classList.toggle('btn-outline-danger', !isFav);
      };
      updateFavButton();
      favButton.addEventListener('click', () => {
        toggleFavorite(station, city_slug, 'community');
        updateFavButton();
      });
      container.querySelector('[data-edit]').addEventListener('click', () => {
        map.closePopup();
        openEditStation(station);
      });
      container.querySelector('[data-delete]').addEventListener('click', () => {
        map.closePopup();
        openDeleteStation(station);
      });
      return container;
    }

    //Marker für eine Ladesäule anlegen (source: 'bnetza' oder 'community')
    function addStationMarker(station, source, city_slug) {
      const stationId = station.station_id;
      if (!stationId || !station.lat || !station.lon || stationMarkersMap.has(stationId)) return null;

      const isFav = favoritesMap.has(stationId);
      const stationMarker = new Marker([station.lat, station.lon], { icon: isFav ? favoriteIcon : defaultIcon });

      stationMarkersMap.set(stationId, stationMarker);
      stationDataById.set(stationId, { ...station, source });

      stationMarker.bindTooltip(`<b>${escapeHtml(station.operator || 'Ladesäule')}, ID:${escapeHtml(station.station_id || 'Unknown')}</b><br />${escapeHtml(station.charging_type || '')}`);

      stationMarker.on('pointerover', function () { this.openTooltip(); });
      stationMarker.on('pointerout', function () { this.closeTooltip(); });

      if (source === 'community' && station.is_own && Auth.isLoggedIn()) {
        //eigene Community-Säule: Popup mit Favorit/Bearbeiten/Löschen
        stationMarker.bindPopup(() => createOwnStationPopup(station, city_slug));
        stationMarker.on('click', function () { this.openPopup(); });
      } else {
        stationMarker.on('click', () => {
          if (Auth.isLoggedIn()) {
            toggleFavorite(station, city_slug, source); //war Favorit -> entfernen, sonst hinzufügen
          } else {
            stationMarker.bindPopup('Melde Dich an, um Favoriten zu speichern: <a href="login.html">Zum Login</a>');
          }
        });
      }

      //nur anzeigen, wenn die Säule zu den aktiven Filtern passt
      if (markerMatchesFilter(stationId)) {
        (source === 'community' ? communityLayer : stationsLayer).addLayer(stationMarker);
      }
      return stationMarker;
    }

    async function fetchCityStations(city_slug) {
      console.log("fetchCityStations called", city_slug);

      try {
        const responseCharging = await fetch(`https://infranode.dev/api/v1/cities/${city_slug}/charging`);

        if (!responseCharging.ok) {
          throw new Error(`HTTP-Fehler! Status: ${responseCharging.status}`);
        }

        const responseDataCharging = await responseCharging.json(); 
        const chargingStations = responseDataCharging.data.payload.stations; 

        chargingStations.forEach(station => { 
          if (station.lat && station.lon) { 
            addStationMarker(station, 'bnetza', city_slug);
          }
        });

        return chargingStations;
      } catch (err) {
        console.error(`Fehler beim Laden der Säulen für ${city_slug}:`, err);
        throw err; //an Aufrufer weitergeben (z.B. Kacheln zeigen dann "Erneut versuchen")
      }
    }

  //Favoriten-SideBar (Markup steht in index.html, hier nur einblenden und befüllen)
    function renderSidebar() {
      console.log("renderSidebar() called");

      //Sidebar-Spalte (ab "lg") und Herz-Button (darunter) einblenden
      document.getElementById("favoritesCol").classList.remove("d-none");
      document.getElementById("favoritesFab").classList.remove("d-none");

      //renderSidebar läuft nur einmal pro Seitenaufruf -> Listener wird nur einmal registriert
      document.getElementById("btn-delete").addEventListener('click', async () => {
        const backup = new Map(favoritesMap);
        favoritesMap.clear();
        stationMarkersMap.forEach((marker) => marker.setIcon(defaultIcon));
        favoritesChanged();

        try {
          await apiFetch('/favorites', { method: 'DELETE' });
        } catch (err) {
          backup.forEach((entry, stationId) => {
            favoritesMap.set(stationId, entry);
            stationMarkersMap.get(stationId)?.setIcon(favoriteIcon);
          });
          favoritesChanged();
          showFavoriteError(err, 'Favoriten konnten nicht gelöscht werden.');
        }
      });

      //Schalter "Nur Favoriten in …"
      document.getElementById("favCityOnlySwitch").addEventListener('change', renderFavoritesList);

      renderFavoritesList();

      //Karte ist durch die Sidebar schmaler geworden -> Leaflet die neue Größe mitteilen
      setTimeout(() => map.invalidateSize(), 0);
    }

    //Favoritenliste
    function renderFavoritesList(){
      console.log("renderFavoritesList() called")

      const clearAllBtn = document.getElementById("btn-delete");
      const ul = document.getElementById("fav-list");

      ul.innerHTML = "";
      clearAllBtn.classList.add("d-none");

      //Schalter "Nur Favoriten in …": nur nutzbar, wenn eine Stadt gewählt ist
      const citySwitch = document.getElementById("favCityOnlySwitch");
      citySwitch.disabled = !selectedCity;
      document.getElementById("favCityOnlyLabel").textContent = selectedCity
        ? `Nur Favoriten in ${selectedCity.name_de}`
        : "Nur Favoriten der gewählten Stadt";
      const cityOnly = citySwitch.checked && selectedCity;

      //Filter "Nur Schnelllader" und "Nur Favoriten in …" (gespeichert bleiben trotzdem alle)
      const visibleFavorites = [...favoritesMap].filter(([, station]) =>
        (!filters.fastOnly || isFastCharger(station)) &&
        (!cityOnly || favoriteInCity(station, selectedCity))
      );
      const hiddenCount = favoritesMap.size - visibleFavorites.length;

      document.getElementById("favoritesCount").textContent = visibleFavorites.length; //Zahl am Herz-Button

      const addNote = (text) => {
        const note = document.createElement('p');
        note.className = "text-muted small mb-0";
        note.textContent = text;
        ul.appendChild(note);
      };

      if (favoritesMap.size === 0){
        addNote("Noch keine Favoriten gespeichert. Tippen Sie auf das Herz einer Ladesäule.");
        return;
      }

      if (hiddenCount > 0) {
        addNote(visibleFavorites.length === 0
          ? "Keine Favoriten passen zu den aktiven Filtern."
          : `${hiddenCount} ${hiddenCount === 1 ? "Favorit" : "Favoriten"} durch Filter ausgeblendet.`);
      }

      visibleFavorites.forEach(([stationId, station]) => {
        //kleine Kachel im Stil der Ladesäulen-Kacheln: Titel (stretched-link -> ganze Kachel klickbar),
        //Badges, Adresse und das Löschen-Kreuz (z-2: liegt über dem stretched-link)
        const item = document.createElement('div');
        item.className = "card shadow-sm";
        item.innerHTML = `
          <div class="card-body p-2 d-flex align-items-start gap-2">
            <div class="flex-grow-1 small">
              <button type="button" class="btn btn-link stretched-link p-0 text-start text-reset text-decoration-none fw-semibold small" data-show title="Auf der Karte zeigen">
                ${escapeHtml(station.operator || 'Ladesäule')}
              </button>
              <div class="my-1">${stationBadges(station)}</div>
              <div class="text-muted">${escapeHtml([station.post_code, station.place].filter(Boolean).join(' '))}</div>
            </div>
            <button type="button" class="btn-close fav-delete position-relative z-2 flex-shrink-0" aria-label="Favorit entfernen" title="Favorit entfernen"></button>
          </div>`;

        const showBtn = item.querySelector("[data-show]");
        const deleteBtn = item.querySelector(".fav-delete");

        showBtn.addEventListener('click', () => {
          //mobil: ausgeklappte Seitenleiste schließen, damit die Karte sichtbar ist
          bootstrap.Offcanvas.getInstance(document.getElementById("favorites"))?.hide();

          if (station.lat && station.lon) {
            map.setView([station.lat, station.lon], 14);
            const marker = stationMarkersMap.get(stationId);
            if (marker) { marker.openTooltip(); }
          }
        });

        //kleines × entfernt nur diesen einen Favoriten
        deleteBtn.addEventListener('click', () => removeFavorite(stationId));

        ul.appendChild(item);
      });

      clearAllBtn.textContent = `Alle Einträge löschen (${favoritesMap.size})`;
      clearAllBtn.classList.remove("d-none");
    }

    //delay für weniger häufige API-Calls
    function debounce(func, delay) { 
      let timeoutId; 
      return function (...args) { 
        clearTimeout(timeoutId); 
        timeoutId = setTimeout(() => func.apply(this, args), delay); 
      }; 
    }

    map.on('moveend', debounce(() => {
      const currentZoom = map.getZoom();
      const bounds = map.getBounds();

      if (currentZoom < 10) {
        if (!map.hasLayer(cityLayer)) map.addLayer(cityLayer);
        if (map.hasLayer(stationsLayer)) map.removeLayer(stationsLayer);

        //Übersicht: keine Stadt gewählt (außer "In meiner Nähe" ist aktiv, das hängt am Standort)
        if (!filters.userPosition) setSelectedCity(null);
      } else {
        //Kacheln folgen der Karte (außer bei "In meiner Nähe")
        if (!filters.userPosition) followMapCity(bounds);

        if (map.hasLayer(cityLayer)) map.removeLayer(cityLayer); 
        if (!map.hasLayer(stationsLayer)) map.addLayer(stationsLayer);
          
        citiesData.forEach(city => { 
          if (city?.geo?.lat && city?.geo?.lon) { 
            if (bounds.contains([city.geo.lat, city.geo.lon])) {
              loadCityStations(city.slug).catch(() => {}); 
            }
          } 
        }); 
      } 
    }, 300));

    loadCityMarkers();