// state.js — Premium UI + Smart itinerary day limiting

// ==================== GLOBALS ====================
let currentState  = null;
let selectedPlanCity = null;
let selectedDays  = 1;
const DAY_OPTIONS = [1, 2, 3, 5, 7];

// ==================== INIT ====================
document.addEventListener("DOMContentLoaded", () => {
  const params   = new URLSearchParams(window.location.search);
  const stateKey = params.get("state");

  if (!stateKey || !STATES[stateKey]) {
    document.body.innerHTML =
      '<div style="text-align:center;padding:100px 20px;font-family:sans-serif">' +
      '<h2>State not found</h2><br>' +
      '<a href="index.html" style="color:#1e90ff">← Back to India</a></div>';
    return;
  }
  currentState = STATES[stateKey];
  renderStatePage(currentState);
});

// ==================== RENDER STATE PAGE ====================
function renderStatePage(state) {
  document.title = state.name + " — Travel Guide";

  // Hero bg gradient using state colour
  document.getElementById("heroBg").style.background =
    "linear-gradient(150deg, " + state.color + " 0%, " + darken(state.color, 40) + " 100%)";
  document.getElementById("heroGlow").style.background =
    "radial-gradient(ellipse at 30% 50%, " + hexAlpha(state.color, 0.35) + " 0%, transparent 65%)";
  document.getElementById("heroFade").style.background =
    "linear-gradient(to top, #f7f3ec, transparent)";

  // Plan banner accent
  document.getElementById("planBanner").style.background =
    "linear-gradient(135deg, " + darken(state.color, 20) + ", " + state.color + ")";

  // Text content
  document.getElementById("stateName").textContent  = state.name;
  document.getElementById("stateTagline").textContent = state.tagline;
  document.getElementById("stateEmoji").textContent  = state.emoji;
  document.getElementById("modalStateName").textContent = state.name;

  const totalPlaces = state.cities.reduce((s, c) => s + c.places.length, 0);
  const featCount   = state.cities.filter(c => c.featured).length;

  document.getElementById("stateStats").innerHTML =
    heroPill("🏙️", state.cities.length + " destinations") +
    heroPill("📍", totalPlaces + "+ places") +
    (featCount ? heroPill("🔥", featCount + " featured cities") : "");

  // Featured cities
  const featured = state.cities.filter(c => c.featured);
  if (featured.length > 0) {
    document.getElementById("featuredSection").style.display = "block";
    document.getElementById("featuredCount").textContent = featured.length + " cities";
    const fg = document.getElementById("featuredCities");
    featured.forEach((city, i) => {
      const card = buildCityCard(city, state);
      card.style.animationDelay = (i * 0.1) + "s";
      fg.appendChild(card);
    });
  }

  // Places section
  document.getElementById("placesLabel").textContent = "All Famous Places in " + state.name;
  document.getElementById("placesCount").textContent = totalPlaces + " places";
  renderAllPlaces(state, "All");
  buildFilterBtns(state);

  // Modal city buttons
  buildModalCityBtns(state);
}

function heroPill(icon, text) {
  return '<span class="hero-pill"><span>' + icon + '</span>' + text + '</span>';
}

// ==================== COLOUR HELPERS ====================
function hexAlpha(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
}

function darken(hex, amt) {
  // positive amt = darken, negative = lighten
  let r = Math.min(255, Math.max(0, parseInt(hex.slice(1, 3), 16) - amt));
  let g = Math.min(255, Math.max(0, parseInt(hex.slice(3, 5), 16) - amt));
  let b = Math.min(255, Math.max(0, parseInt(hex.slice(5, 7), 16) - amt));
  return "#" + [r, g, b].map(v => v.toString(16).padStart(2, "0")).join("");
}

// ==================== PLACE RENDERING ====================
function renderAllPlaces(state, filterType) {
  const grid = document.getElementById("placesGrid");
  grid.innerHTML = "";

  const allPlaces = state.cities.flatMap(c =>
    c.places.map(p => ({ ...p, cityName: c.name }))
  );
  const filtered = filterType === "All"
    ? allPlaces
    : allPlaces.filter(p => p.type === filterType);

  const sorted = [...filtered].sort((a, b) => a.dist - b.dist);

  sorted.forEach((place, i) => {
    const card = document.createElement("div");
    card.className = "place-card";
    card.style.animationDelay = (i * 0.035) + "s";

    const nc = "#1a2a3a"; // single clean dark color for all numbers
    const tc = "type-" + (place.type || "default");
    const distText = place.dist === 0 ? "City Centre" : place.dist + " km away";
    const cityLabel = place.cityName ? "📍 " + place.cityName : "";

    card.innerHTML =
      '<div class="place-number" style="background:' + nc + '">' + (i + 1) + '</div>' +
      '<div class="place-info">' +
        '<h4>' + place.name + '</h4>' +
        '<div class="place-meta">' +
          '<div class="place-meta-row">' +
            '<span class="type-badge ' + tc + '">' + place.type + '</span>' +
            '<span class="place-detail">⏱ ' + place.time + '</span>' +
          '</div>' +
          '<div class="place-meta-row">' +
            '<span class="place-detail">📍 ' + distText + '</span>' +
            (cityLabel ? '<span class="place-detail" style="color:#b0bec5">' + cityLabel + '</span>' : '') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<button class="fav-btn" onclick="toggleFav(this)" title="Save place">♡</button>';

    grid.appendChild(card);
  });

  if (sorted.length === 0) {
    grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#aaa;padding:40px">No places found for this filter.</p>';
  }
}

function buildFilterBtns(state) {
  const allPlaces = state.cities.flatMap(c => c.places);
  const allTypes  = [...new Set(allPlaces.map(p => p.type))].sort();
  const pf = document.getElementById("placesFilter");
  pf.innerHTML = "";

  const allBtn = document.createElement("button");
  allBtn.className = "filter-btn active";
  allBtn.textContent = "All (" + allPlaces.length + ")";
  allBtn.onclick = function() { setFilter(this, "All", state); };
  pf.appendChild(allBtn);

  allTypes.forEach(type => {
    const count = allPlaces.filter(p => p.type === type).length;
    const btn   = document.createElement("button");
    btn.className = "filter-btn";
    btn.textContent = type + " (" + count + ")";
    btn.onclick = function() { setFilter(this, type, state); };
    pf.appendChild(btn);
  });
}

function setFilter(btn, type, state) {
  document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
  btn.classList.add("active");
  renderAllPlaces(state, type);
}

function toggleFav(btn) {
  btn.classList.toggle("active");
  btn.textContent = btn.classList.contains("active") ? "♥" : "♡";
}

// ==================== SEARCH ====================
function searchPlaces(query) {
  if (!currentState) return;
  if (!query.trim()) {
    renderAllPlaces(currentState, "All");
    document.querySelectorAll(".filter-btn").forEach((b, i) => {
      b.classList.toggle("active", i === 0);
    });
    return;
  }
  const q = query.toLowerCase();
  const allPlaces = currentState.cities.flatMap(c =>
    c.places.map(p => ({ ...p, cityName: c.name }))
  );
  const filtered = allPlaces.filter(p =>
    p.name.toLowerCase().includes(q) ||
    p.type.toLowerCase().includes(q) ||
    (p.cityName && p.cityName.toLowerCase().includes(q))
  );

  const grid = document.getElementById("placesGrid");
  grid.innerHTML = "";
  if (filtered.length === 0) {
    grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#aaa;padding:40px;font-family:\'DM Sans\',sans-serif">No results for &quot;' + query + '&quot;</p>';
    return;
  }
  const sorted = [...filtered].sort((a, b) => a.dist - b.dist);
  sorted.forEach((place, i) => {
    const card = document.createElement("div");
    card.className = "place-card";
    card.style.animationDelay = (i * 0.035) + "s";
    const tc = "type-" + (place.type || "default");
    const distText = place.dist === 0 ? "City Centre" : place.dist + " km away";
    const cityLabel = place.cityName ? place.cityName : "";
    card.innerHTML =
      '<div class="place-number">' + (i + 1) + '</div>' +
      '<div class="place-info">' +
        '<h4>' + place.name + '</h4>' +
        '<div class="place-meta">' +
          '<div class="place-meta-row">' +
            '<span class="type-badge ' + tc + '">' + place.type + '</span>' +
            '<span class="place-detail">⏱ ' + place.time + '</span>' +
          '</div>' +
          '<div class="place-meta-row">' +
            '<span class="place-detail">📍 ' + distText + '</span>' +
            (cityLabel ? '<span class="place-detail" style="color:#b0bec5">' + cityLabel + '</span>' : '') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<button class="fav-btn" onclick="toggleFav(this)" title="Save place">♡</button>';
    grid.appendChild(card);
  });
}

// ==================== CITY CARDS ====================
function buildCityCard(city, state) {
  const card = document.createElement("div");
  card.className = "city-card";

  const accent = document.createElement("div");
  accent.className = "city-card-accent";
  accent.style.background = "linear-gradient(90deg, " + state.color + ", " + darken(state.color, -20) + ")";
  card.appendChild(accent);

  const body = document.createElement("div");
  body.className = "city-card-body";

  const tags = city.places.slice(0, 3).map(p => {
    const tc = "type-" + p.type;
    const words = p.name.split(" ").slice(0, 3).join(" ");
    return '<span class="place-tag ' + tc + '">' + words + '</span>';
  }).join("") +
  (city.places.length > 3
    ? '<span class="place-tag" style="background:#f0f0f0;color:#888">+' + (city.places.length - 3) + ' more</span>'
    : "");

  body.innerHTML =
    '<span class="city-feat-badge">⭐ Featured City</span>' +
    '<h3>' + city.name + '</h3>' +
    '<p>' + city.desc + '</p>' +
    '<div class="city-place-tags">' + tags + '</div>' +
    '<div class="city-card-actions">' +
      '<button class="btn-view" onclick="openCityModal(\'' + city.id + '\')">👁 View Places</button>' +
      '<button class="btn-plan" onclick="openPlanModalForCity(\'' + city.id + '\')">🗺️ Plan Trip</button>' +
    '</div>';

  card.appendChild(body);
  return card;
}

// ==================== CITY PLACES MODAL ====================
function openCityModal(cityId) {
  const city = currentState.cities.find(c => c.id === cityId);
  if (!city) return;

  const modal = document.getElementById("cityPlacesModal");

  const sorted = [...city.places].sort((a, b) => a.dist - b.dist);

  const items = sorted.map((p, i) => {
    const tc = "type-" + p.type;
    const distText = p.dist === 0 ? "City Centre" : p.dist + " km";
    return '<div class="city-place-item">' +
      '<div class="place-number" style="width:38px;height:38px;font-size:14px;border-radius:10px">' + (i + 1) + '</div>' +
      '<div class="place-info">' +
        '<h4>' + p.name + '</h4>' +
        '<div class="place-meta"><div class="place-meta-row">' +
          '<span class="type-badge ' + tc + '">' + p.type + '</span>' +
          '<span class="place-detail">⏱ ' + p.time + '</span>' +
          '<span class="place-detail">📍 ' + distText + '</span>' +
        '</div></div>' +
      '</div></div>';
  }).join("");

  modal.innerHTML =
    '<div class="city-places-box">' +
      '<button class="city-modal-close" onclick="closeCityModal()">✕</button>' +
      '<div class="city-places-box-header">' +
        '<h2>' + city.name + '</h2>' +
        '<p class="city-modal-sub">' + city.desc + '</p>' +
      '</div>' +
      items +
      '<button class="city-plan-btn-modal" onclick="closeCityModal();openPlanModalForCity(\'' + city.id + '\')">' +
        '🗺️ Plan a Trip to ' + city.name + '</button>' +
    '</div>';

  modal.classList.add("open");
}

function closeCityModal() {
  document.getElementById("cityPlacesModal").classList.remove("open");
}

// ==================== PLAN MODAL ====================
function buildModalCityBtns(state) {
  const container = document.getElementById("modalCityBtns");
  container.innerHTML = "";
  state.cities.forEach(city => {
    const btn = document.createElement("button");
    btn.className = "modal-city-btn";
    const icon = city.featured ? "🔥 " : "📍 ";
    btn.innerHTML =
      '<span class="mcb-name">' + icon + city.name + '</span>' +
      '<span class="mcb-count">' + city.places.length + ' places to visit</span>';
    btn.onclick = function() {
      document.querySelectorAll(".modal-city-btn").forEach(b => b.classList.remove("selected"));
      btn.classList.add("selected");
      selectedPlanCity = city;
      document.getElementById("divider12").style.display = "block";
      document.getElementById("step2").style.display    = "block";
      document.getElementById("step3").style.display    = "none";
      buildDurationBtns(city);
    };
    container.appendChild(btn);
  });
}

// ---- KEY FIX: Smart duration buttons based on place count ----
function buildDurationBtns(city) {
  const count = city.places.length;

  // Max days = number of places (1 place per day is the minimum needed)
  // Cap at 7, and only show options that make sense
  const maxDays = Math.min(7, count);

  const validDays = DAY_OPTIONS.filter(d => d <= maxDays);
  if (validDays.length === 0) validDays.push(1);

  const container = document.getElementById("durationBtns");
  container.innerHTML = "";

  // Notice if user's state has few places
  const notice = document.getElementById("daysNotice");
  if (count < 3) {
    notice.textContent = "💡 " + city.name + " has " + count + " featured places — we've adjusted options accordingly.";
    notice.classList.add("visible");
  } else {
    notice.classList.remove("visible");
  }

  // Reset selection
  selectedDays = validDays[0];

  DAY_OPTIONS.forEach(d => {
    const btn = document.createElement("button");
    btn.className = "dur-btn" + (d > maxDays ? " disabled" : "") + (d === selectedDays ? " active" : "");
    btn.textContent = d === 1 ? "1 Day" : d + " Days";
    btn.dataset.days = d;
    if (d <= maxDays) {
      btn.onclick = function() {
        selectedDays = d;
        document.querySelectorAll(".dur-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
      };
    }
    container.appendChild(btn);
  });
}

function openPlanModal() {
  document.getElementById("planModal").classList.add("open");
  document.getElementById("step2").style.display    = "none";
  document.getElementById("step3").style.display    = "none";
  document.getElementById("divider12").style.display = "none";
  document.getElementById("daysNotice").classList.remove("visible");
  selectedPlanCity = null;
  selectedDays     = 1;
  document.querySelectorAll(".modal-city-btn").forEach(b => b.classList.remove("selected"));
}

function openPlanModalForCity(cityId) {
  openPlanModal();
  setTimeout(() => {
    const city = currentState.cities.find(c => c.id === cityId);
    if (!city) return;
    selectedPlanCity = city;
    document.querySelectorAll(".modal-city-btn").forEach(btn => {
      const name = btn.querySelector(".mcb-name").textContent.replace(/🔥 |📍 /, "");
      if (name === city.name) btn.classList.add("selected");
    });
    document.getElementById("divider12").style.display = "block";
    document.getElementById("step2").style.display    = "block";
    buildDurationBtns(city);
  }, 60);
}

function closePlanModal(event) {
  if (event.target === document.getElementById("planModal")) {
    document.getElementById("planModal").classList.remove("open");
  }
}
function closePlanModalDirect() {
  document.getElementById("planModal").classList.remove("open");
}

function backToStep2() {
  document.getElementById("step3").style.display = "none";
  document.getElementById("step2").style.display = "block";
}

// ==================== GENERATE ITINERARY ====================
function generateItinerary() {
  if (!selectedPlanCity) { alert("Please choose a destination first!"); return; }

  const city = selectedPlanCity;
  const days = selectedDays;

  // Sort all places by distance
  const sorted = [...city.places].sort((a, b) => a.dist - b.dist);

  // Smart split: never have a day with 0 places
  const actualDays  = Math.min(days, sorted.length);
  const perDay      = Math.ceil(sorted.length / actualDays);

  const dayPlans = [];
  for (let d = 0; d < actualDays; d++) {
    const chunk = sorted.slice(d * perDay, (d + 1) * perDay);
    if (chunk.length > 0) {
      const totalH = chunk.reduce((s, p) => s + parseFloat(p.time), 0);
      dayPlans.push({ day: d + 1, places: chunk, totalHours: Math.round(totalH * 10) / 10 });
    }
  }

  // Switch to results step
  document.getElementById("step2").style.display = "none";
  document.getElementById("step3").style.display = "block";

  // Result header
  document.getElementById("itinTitle").textContent =
    actualDays === 1 ? "1-Day Itinerary · " + city.name : actualDays + "-Day Itinerary · " + city.name;
  document.getElementById("itinSub").textContent = city.desc;

  // Summary stats
  const totalPlaces = dayPlans.reduce((s, d) => s + d.places.length, 0);
  const totalHours  = dayPlans.reduce((s, d) => s + d.totalHours, 0);
  document.getElementById("itinSummary").innerHTML =
    itinStat("📅", dayPlans.length, "Days") +
    itinStat("📍", totalPlaces, "Places") +
    itinStat("⏱", Math.round(totalHours) + "h", "Est. Time");

  // Day blocks
  const dayColors = ["#1a2a3a","#1a2a3a","#1a2a3a","#1a2a3a","#1a2a3a","#1a2a3a","#1a2a3a"];
  const container = document.getElementById("itinDays");
  container.innerHTML = "";

  dayPlans.forEach((dp, di) => {
    const color = dayColors[di % dayColors.length];
    const dayEl = document.createElement("div");
    dayEl.className = "itin-day";

    const stops = dp.places.map((place, pi) => {
      const tc       = "type-" + place.type;
      const distText = place.dist === 0 ? "City Centre" : place.dist + " km";
      const kmToNext = pi < dp.places.length - 1
        ? '<div class="stop-arrow">↓ <span style="font-weight:500;color:#94a3b8">' +
          Math.abs(dp.places[pi + 1].dist - place.dist) + ' km</span> to next stop</div>'
        : "";

      return '<div class="itin-stop">' +
        '<div class="itin-stop-box">' +
          '<div class="itin-stop-top">' +
            '<div><span class="stop-num">Stop ' + (pi + 1) + '</span>' +
              '<h5>' + place.name + '</h5></div>' +
            '<span class="stop-time-badge">⏱ ' + place.time + '</span>' +
          '</div>' +
          '<div class="stop-meta">' +
            '<span class="type-badge ' + tc + '">' + place.type + '</span>' +
            '<span>📍 ' + distText + '</span>' +
          '</div>' +
        '</div>' + kmToNext + '</div>';
    }).join("");

    dayEl.innerHTML =
      '<div class="itin-day-header">' +
        '<div class="day-badge" style="background:' + color + '">D' + dp.day + '</div>' +
        '<h5>Day ' + dp.day + '</h5>' +
        '<span class="day-hours">≈ ' + dp.totalHours + 'h</span>' +
      '</div>' +
      '<div class="itin-timeline">' + stops + '</div>';

    container.appendChild(dayEl);
  });
}

function itinStat(icon, val, label) {
  return '<div class="itin-stat">' +
    '<span class="is-icon">' + icon + '</span>' +
    '<span class="is-val">' + val  + '</span>' +
    '<span class="is-label">' + label + '</span>' +
    '</div>';
}