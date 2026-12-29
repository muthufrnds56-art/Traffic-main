'use strict';

// Real Bengaluru locations from dashboard/main.py
const LOCATIONS = [
  { name: 'Silk Board Junction', lat: 12.9172, lng: 77.6228, bias: 1.28 },
  { name: 'Hebbal Flyover', lat: 13.0334, lng: 77.5891, bias: 1.22 },
  { name: 'Tin Factory', lat: 12.9941, lng: 77.6612, bias: 1.24 },
  { name: 'Marathahalli Bridge', lat: 12.9556, lng: 77.7015, bias: 1.20 },
  { name: 'Majestic Bus Station', lat: 12.9767, lng: 77.5713, bias: 1.18 },
  { name: 'KR Puram Bridge', lat: 13.0012, lng: 77.6960, bias: 1.21 },
  { name: 'Manyata Tech Park', lat: 13.0456, lng: 77.6209, bias: 1.14 },
  { name: 'RMZ Ecospace', lat: 12.9255, lng: 77.6759, bias: 1.16 },
  { name: 'Bagmane Tech Park', lat: 12.9801, lng: 77.6649, bias: 1.08 },
  { name: 'Embassy GolfLinks', lat: 12.9476, lng: 77.6387, bias: 1.05 },
  { name: 'Phoenix Marketcity', lat: 12.9959, lng: 77.6963, bias: 1.06 },
  { name: 'Brigade Road', lat: 12.9749, lng: 77.6076, bias: 1.10 },
  { name: 'Commercial Street', lat: 12.9822, lng: 77.6083, bias: 1.04 },
  { name: 'UB City', lat: 12.9719, lng: 77.5961, bias: 0.96 },
  { name: 'Orion Mall', lat: 13.0110, lng: 77.5549, bias: 0.98 },
  { name: 'Yeshwantpur Railway Station', lat: 13.0237, lng: 77.5504, bias: 1.12 },
  { name: 'Vidhana Soudha', lat: 12.9797, lng: 77.5912, bias: 0.90 },
  { name: 'Cubbon Park', lat: 12.9763, lng: 77.5929, bias: 0.72 }
];

let currentHour = 9;
let simRunning = true;
let simTimer = null;
let sensorData = [];
let map, markerLayer, flowChart, barChart;

function hourFactor(h) {
  if (h >= 8 && h <= 10) return 0.92;
  if (h >= 17 && h <= 20) return 0.96;
  if (h >= 11 && h <= 16) return 0.62;
  if (h >= 21 && h <= 23) return 0.42;
  return 0.22;
}

function rushLabel(h) {
  if (h >= 8 && h <= 10) return 'Morning Rush';
  if (h >= 17 && h <= 20) return 'Evening Peak';
  if (h >= 11 && h <= 16) return 'Moderate Daytime';
  return 'Off-Peak / Night';
}

function levelOf(cong) {
  if (cong >= 75) return 'high';
  if (cong >= 45) return 'medium';
  return 'low';
}

function colorOf(level) {
  if (level === 'high') return '#ef4444';
  if (level === 'medium') return '#f59e0b';
  return '#10b981';
}

function generateReadings(h) {
  const base = hourFactor(h);
  return LOCATIONS.map(loc => {
    const noise = (Math.random() - 0.5) * 16;
    const congestion = Math.max(8, Math.min(98, Math.round(base * loc.bias * 76 + noise)));
    const speed = Math.max(7, Math.round(58 - congestion * 0.48 + (Math.random() - 0.5) * 4));
    const flow = Math.max(12, Math.round(congestion * 1.45 + 18 + (Math.random() - 0.5) * 12));
    return {
      ...loc,
      congestion,
      speed,
      flow,
      level: levelOf(congestion)
    };
  });
}

function haversineKm(a, b) {
  const R = 6371;
  const dLat = (b.lat - a.lat) * Math.PI / 180;
  const dLng = (b.lng - a.lng) * Math.PI / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function initMap() {
  map = L.map('map').setView([12.9716, 77.615], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);
  markerLayer = L.layerGroup().addTo(map);
}

function updateMap() {
  markerLayer.clearLayers();
  sensorData.forEach(d => {
    const c = colorOf(d.level);
    L.circleMarker([d.lat, d.lng], {
      radius: 8 + (d.congestion / 100) * 10,
      color: c,
      fillColor: c,
      fillOpacity: 0.65,
      weight: 2
    })
      .bindPopup(
        `<b>${d.name}</b><br>Congestion: <b>${d.congestion}%</b><br>Avg Speed: <b>${d.speed} km/h</b><br>Flow: <b>${d.flow} veh/min</b>`
      )
      .addTo(markerLayer);
  });
}

function initCharts() {
  const hours = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);
  const actual = hours.map((_, h) => Math.round(hourFactor(h) * 115 + (Math.random() - 0.5) * 12));
  const predicted = actual.map((v, h) => Math.round(v + (h >= currentHour ? 6 : 2) * (Math.random() - 0.4)));

  flowChart = new Chart(document.getElementById('flowChart'), {
    type: 'line',
    data: {
      labels: hours,
      datasets: [
        {
          label: 'Observed Flow (veh/min)',
          data: actual,
          borderColor: '#38bdf8',
          backgroundColor: 'rgba(56, 189, 248, 0.15)',
          fill: true,
          tension: 0.35
        },
        {
          label: 'ML Predicted Flow',
          data: predicted,
          borderColor: '#a78bfa',
          borderDash: [5, 5],
          tension: 0.35
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: '#cbd5e1' } } },
      scales: {
        x: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.1)' } },
        y: { ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.1)' } }
      }
    }
  });

  barChart = new Chart(document.getElementById('barChart'), {
    type: 'bar',
    data: {
      labels: [],
      datasets: [{ label: 'Congestion %', data: [], backgroundColor: [] }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { max: 100, ticks: { color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.1)' } },
        y: { ticks: { color: '#cbd5e1', font: { size: 11 } }, grid: { display: false } }
      }
    }
  });
}

function updateBarChart() {
  const sorted = [...sensorData].sort((a, b) => b.congestion - a.congestion);
  barChart.data.labels = sorted.map(d => d.name);
  barChart.data.datasets[0].data = sorted.map(d => d.congestion);
  barChart.data.datasets[0].backgroundColor = sorted.map(d => colorOf(d.level));
  barChart.update();
}

function renderAlerts() {
  const alerts = [...sensorData]
    .filter(d => d.congestion >= 55)
    .sort((a, b) => b.congestion - a.congestion);

  const html = alerts.length
    ? alerts
        .map(
          a => `
        <div class="alert-item ${a.level}">
          <div>
            <b>${a.name}</b>
            <div style="font-size:0.82rem;color:#cbd5e1;margin-top:2px;">
              Congestion ${a.congestion}% &bull; Avg speed ${a.speed} km/h &bull; ${a.flow} veh/min
            </div>
          </div>
          <span class="alert-badge">${a.level === 'high' ? 'HIGH' : 'MODERATE'}</span>
        </div>`
        )
        .join('')
    : '<div style="color:#6ee7b7;padding:12px;">All corridors flowing smoothly — no active congestion alerts.</div>';

  document.getElementById('overviewAlerts').innerHTML = html;
  document.getElementById('allAlerts').innerHTML = html;
}

function renderTable() {
  const rows = [...sensorData]
    .sort((a, b) => b.congestion - a.congestion)
    .map(
      d => `
      <tr>
        <td><b>${d.name}</b></td>
        <td style="color:#94a3b8">${d.lat.toFixed(4)}, ${d.lng.toFixed(4)}</td>
        <td>${d.congestion}%</td>
        <td>${d.speed} km/h</td>
        <td>${d.flow}</td>
        <td><span class="pill ${d.level}">${d.level.toUpperCase()}</span></td>
      </tr>`
    )
    .join('');
  document.getElementById('junctionTableBody').innerHTML = rows;
}

function updateKPIs() {
  const n = sensorData.length;
  const avgSpeed = Math.round(sensorData.reduce((s, d) => s + d.speed, 0) / n);
  const avgCong = Math.round(sensorData.reduce((s, d) => s + d.congestion, 0) / n);
  const totalFlow = sensorData.reduce((s, d) => s + d.flow, 0);
  const highAlerts = sensorData.filter(d => d.congestion >= 75).length;

  document.getElementById('kpiSensors').textContent = n;
  document.getElementById('kpiSpeed').textContent = `${avgSpeed} km/h`;
  document.getElementById('kpiCong').textContent = `${avgCong}%`;
  document.getElementById('kpiFlow').textContent = `${totalFlow}/min`;
  document.getElementById('kpiAlerts').textContent = highAlerts;
  document.getElementById('lastUpdated').textContent = `Updated ${new Date().toLocaleTimeString()}`;
}

function tick() {
  sensorData = generateReadings(currentHour);
  updateKPIs();
  updateMap();
  updateBarChart();
  renderAlerts();
  renderTable();
  calcRoutes();
}

function initRoutes() {
  const oSel = document.getElementById('originSel');
  const dSel = document.getElementById('destSel');
  LOCATIONS.forEach((loc, i) => {
    oSel.add(new Option(loc.name, i));
    dSel.add(new Option(loc.name, i));
  });
  oSel.value = 0; // Silk Board
  dSel.value = 6; // Manyata Tech Park
  document.getElementById('calcRouteBtn').addEventListener('click', calcRoutes);
}

function calcRoutes() {
  const oIdx = Number(document.getElementById('originSel').value || 0);
  const dIdx = Number(document.getElementById('destSel').value || 1);
  const container = document.getElementById('routeResults');
  if (oIdx === dIdx) {
    container.innerHTML = '<div class="route-card">Select two different junctions to compare routes.</div>';
    return;
  }
  const a = sensorData[oIdx];
  const b = sensorData[dIdx];
  const directKm = Math.max(1.2, haversineKm(a, b) * 1.25);
  const midCong = Math.round((a.congestion + b.congestion) / 2);

  const options = [
    {
      name: 'Fastest (AI Recommended)',
      dist: directKm * 1.12,
      cong: Math.max(12, midCong - 18),
      via: 'Outer bypass corridor avoiding peak bottleneck',
      best: true
    },
    {
      name: 'Shortest Direct Path',
      dist: directKm,
      cong: Math.min(96, midCong + 8),
      via: `Direct corridor: ${a.name} → ${b.name}`,
      best: false
    },
    {
      name: 'Low-Stress Scenic Route',
      dist: directKm * 1.26,
      cong: Math.max(10, midCong - 26),
      via: 'Via arterial park roads with fewer signals',
      best: false
    }
  ].map(o => {
    const speed = Math.max(10, 56 - o.cong * 0.44);
    const eta = Math.max(4, Math.round((o.dist / speed) * 60));
    return { ...o, speed: Math.round(speed), eta };
  });

  container.innerHTML = options
    .map(
      o => `
      <div class="route-card ${o.best ? 'best' : ''}">
        <h3>${o.best ? '✅ ' : ''}${o.name}</h3>
        <div class="route-meta">
          <div><b>ETA:</b> ${o.eta} min</div>
          <div><b>Distance:</b> ${o.dist.toFixed(1)} km</div>
          <div><b>Predicted Load:</b> ${o.cong}% (${o.speed} km/h avg)</div>
          <div><b>Path:</b> ${o.via}</div>
        </div>
      </div>`
    )
    .join('');
}

function initUI() {
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`sec-${btn.dataset.tab}`).classList.add('active');
      if (btn.dataset.tab === 'overview' && map) setTimeout(() => map.invalidateSize(), 120);
    });
  });

  const slider = document.getElementById('hourSlider');
  slider.addEventListener('input', () => {
    currentHour = Number(slider.value);
    document.getElementById('hourLabel').textContent = `${String(currentHour).padStart(2, '0')}:00`;
    document.getElementById('rushLabel').textContent = rushLabel(currentHour);
    tick();
  });

  document.getElementById('refreshBtn').addEventListener('click', tick);
  document.getElementById('toggleSimBtn').addEventListener('click', () => {
    simRunning = !simRunning;
    const btn = document.getElementById('toggleSimBtn');
    const pill = document.getElementById('livePill');
    const txt = document.getElementById('liveText');
    if (simRunning) {
      btn.innerHTML = '<i class="fa-solid fa-pause"></i> Pause';
      pill.classList.remove('paused');
      txt.textContent = 'LIVE';
      simTimer = setInterval(tick, 5000);
    } else {
      btn.innerHTML = '<i class="fa-solid fa-play"></i> Resume';
      pill.classList.add('paused');
      txt.textContent = 'PAUSED';
      clearInterval(simTimer);
    }
  });
}

initMap();
initCharts();
initRoutes();
initUI();
tick();
simTimer = setInterval(tick, 5000);
