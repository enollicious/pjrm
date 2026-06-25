// PJRM Visualizer — Logik Aplikasi Utama
// Menyokong: Desktop (3-column) + Mobile (tabbed bottom nav)

// =====================================================
// State Global
// =====================================================
let rawData      = [];
let locations    = [];
let userLocation = null;
let map          = null;
let markersLayer = null;
let userMarker   = null;

// Mobile: tab aktif semasa (map | list | filter)
let activeTab = 'map';
const isMobile = () => window.innerWidth <= 768;

// Filter Tarikh
let dateMode = 'today'; // 'today', 'pick', 'all'
let customDate = ''; // YYYY-MM-DD

// =====================================================
// INIT
// =====================================================
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

async function initApp() {
    registerServiceWorker();
    initMap();
    setupMobileNav();
    setupEventListeners();
    await loadData();
    checkTomorrowEvents();
    
    // Default: tunjukkan peta dahulu pada mobile
    if (isMobile()) switchTab('map');
}

function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./service-worker.js')
            .then(reg => console.log('Service Worker didaftarkan', reg))
            .catch(err => console.error('Ralat Service Worker', err));
    }
}

// =====================================================
// 1. INISIALISASI PETA LEAFLET
// =====================================================
function initMap() {
    map = L.map('map', {
        zoomControl: false,
        // Elakkan peta "bergeser" apabila touch di mobile
        tap: false
    }).setView([4.2105, 101.9758], 6);

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        maxZoom: 20
    }).addTo(map);

    markersLayer = L.layerGroup().addTo(map);
}

// =====================================================
// 2. MOBILE BOTTOM NAVIGATION — TAB SWITCHING
// =====================================================
function setupMobileNav() {
    const navBtns = document.querySelectorAll('.mobile-nav-btn');
    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const target = btn.getAttribute('data-target');
            switchTab(target);
        });
    });

    // Butang "Lihat Senarai Lokasi" dalam panel filter (mobile)
    const btnShowResults = document.getElementById('btn-show-results');
    if (btnShowResults) {
        btnShowResults.addEventListener('click', () => switchTab('list'));
    }

    // Handle resize: ensure desktop layout stays correct
    window.addEventListener('resize', () => {
        if (!isMobile()) {
            // Pada desktop: paparkan semua panel
            document.querySelectorAll('.sidebar-panel, .map-panel, .list-panel').forEach(p => {
                p.classList.remove('panel-active');
            });
        } else {
            // Pada mobile: maintain tab aktif
            switchTab(activeTab);
        }
        // Invalidate map size when window resized
        setTimeout(() => { if (map) map.invalidateSize(); }, 150);
    });
}

/**
 * switchTab(tab)
 * Tukar paparan panel aktif dalam mod mudah alih.
 * Pada desktop, tiada tindakan yang dijalankan (semua panel dipapar).
 */
function switchTab(tab) {
    activeTab = tab;

    // Kemas kini 'active' state pada butang navigasi bawah
    document.querySelectorAll('.mobile-nav-btn').forEach(btn => {
        const isActive = btn.getAttribute('data-target') === tab;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });

    // Pada mobile: tunjuk panel yang dipilih, sembunyikan yang lain
    if (isMobile()) {
        const panels = {
            filter: document.getElementById('panel-filter'),
            map:    document.getElementById('panel-map'),
            list:   document.getElementById('panel-list')
        };

        Object.entries(panels).forEach(([name, el]) => {
            if (!el) return;
            el.classList.toggle('panel-active', name === tab);
        });

        // Refresh peta ketika tab peta diaktifkan
        if (tab === 'map') {
            setTimeout(() => { if (map) map.invalidateSize(); }, 100);
        }
    }
}

// =====================================================
// 3. MUATKAN DATA
// =====================================================
async function loadData() {
    const listContainer = document.getElementById('locations-list');
    try {
        if (!window.pjrmData || !window.pjrmData.list || !window.pjrmData.list.data) {
            throw new Error("Data tempatan (window.pjrmData) tidak ditemui. Pastikan fail data.js wujud.");
        }

        rawData = window.pjrmData.list.data || [];

        // Proses & bersihkan data
        locations = rawData.map(item => {
            const prog = item.program || {};
            return {
                id:           item.id,
                latitude:     parseFloat(prog.latitude),
                longitude:    parseFloat(prog.longitude),
                locationName: prog.location_name || 'LOKASI TANPA NAMA',
                state:        (prog.state_name || 'LAIN-LAIN').toUpperCase(),
                district:     prog.district_name || '',
                parlimen:     prog.parlimen_name || '',
                dun:          prog.dun_name || '',
                status:       item.status_label || 'Tamat',
                modelType:    prog.model_type_label || 'Premis',
                modelTypeCode: parseInt(prog.model_type) || 1,
                startDate:    item.start_date || '',
                endDate:      item.end_date || '',
                timeLabel:    item.start_time_end_time_label || 'Rujuk Kaunter',
                distance:     null,
                marker:       null
            };
        }).filter(loc => !isNaN(loc.latitude) && !isNaN(loc.longitude));

        document.getElementById('lbl-total-data').innerText = locations.length.toLocaleString();
        populateStatesDropdown();
        filterAndRender();

    } catch (err) {
        console.error("Ralat pemuatan data:", err);
        listContainer.innerHTML = `
            <div class="no-results">
                <i class="fa-solid fa-circle-exclamation" style="color:#EF4444;"></i>
                <p>Gagal membaca fail <code>data.js</code>.</p>
                <p style="font-size:11px;margin-top:4px;color:var(--text-muted);">${err.message}</p>
                <button onclick="location.reload()" class="btn-action-secondary" style="margin:12px auto 0;display:inline-flex;">
                    <i class="fa-solid fa-arrow-rotate-right"></i> Cuba Lagi
                </button>
            </div>`;
    }
}

// =====================================================
// 4. ISI DROPDOWN NEGERI
// =====================================================
function populateStatesDropdown() {
    const stateSelect = document.getElementById('sel-state');
    const states = [...new Set(locations.map(l => l.state))].sort();
    states.forEach(state => {
        if (!state) return;
        const opt = document.createElement('option');
        opt.value = state;
        opt.innerText = state;
        stateSelect.appendChild(opt);
    });
}

// =====================================================
// 5. EVENT LISTENERS
// =====================================================
function setupEventListeners() {
    document.getElementById('btn-get-location').addEventListener('click', getUserLocation);

    // Filter Tarikh
    document.querySelectorAll('.date-mode-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.date-mode-btn').forEach(b => b.classList.remove('active'));
            const targetBtn = e.currentTarget;
            targetBtn.classList.add('active');
            dateMode = targetBtn.getAttribute('data-mode');
            
            const customDateWrapper = document.getElementById('custom-date-wrapper');
            if (dateMode === 'pick') {
                customDateWrapper.classList.remove('hidden');
                if (!customDate) {
                    const today = new Date();
                    customDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
                    document.getElementById('inp-custom-date').value = customDate;
                }
            } else {
                customDateWrapper.classList.add('hidden');
            }
            filterAndRender();
        });
    });

    document.getElementById('inp-custom-date').addEventListener('change', (e) => {
        customDate = e.target.value;
        filterAndRender();
    });

    // Carian (debounced)
    let searchTimeout;
    document.getElementById('txt-search').addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(filterAndRender, 300);
    });

    document.getElementById('sel-state').addEventListener('change', filterAndRender);

    ['chk-status-ongoing','chk-status-upcoming','chk-status-ended',
     'chk-type-premis','chk-type-premium','chk-type-bergerak'].forEach(id => {
        document.getElementById(id).addEventListener('change', filterAndRender);
    });

    // Jarak slider
    const slider = document.getElementById('rng-distance');
    const sliderLbl = document.getElementById('lbl-distance-value');
    slider.addEventListener('input', e => {
        sliderLbl.innerText = e.target.value == 100 ? 'Semua' : `${e.target.value} km`;
        filterAndRender();
    });

    // Modal
    document.getElementById('btn-update-info').addEventListener('click', () => {
        document.getElementById('update-modal').classList.remove('hidden');
    });
    document.getElementById('btn-close-modal').addEventListener('click', () => {
        document.getElementById('update-modal').classList.add('hidden');
    });
    window.addEventListener('click', e => {
        const modal = document.getElementById('update-modal');
        if (e.target === modal) modal.classList.add('hidden');
    });
    document.getElementById('btn-copy-code').addEventListener('click', () => {
        navigator.clipboard.writeText("powershell -ExecutionPolicy Bypass -File update_data.ps1").then(() => {
            const btn = document.getElementById('btn-copy-code');
            btn.innerHTML = '<i class="fa-solid fa-check" style="color:#10B981;"></i>';
            setTimeout(() => { btn.innerHTML = '<i class="fa-regular fa-copy"></i>'; }, 2000);
        });
    });
}

// =====================================================
// 6. GEOLOKASI PENGGUNA
// =====================================================
function getUserLocation() {
    const locStatus = document.getElementById('loc-status');
    const btnLoc    = document.getElementById('btn-get-location');

    locStatus.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Mengesan kedudukan anda...';
    btnLoc.disabled = true;

    if (!navigator.geolocation) {
        locStatus.innerHTML = '<i class="fa-solid fa-triangle-exclamation" style="color:#EF4444;"></i> Geolokasi tidak disokong.';
        btnLoc.disabled = false;
        return;
    }

    navigator.geolocation.getCurrentPosition(
        pos => {
            const { latitude: lat, longitude: lng } = pos.coords;
            userLocation = { lat, lng };

            document.getElementById('val-lat').innerText = lat.toFixed(5);
            document.getElementById('val-lng').innerText = lng.toFixed(5);
            document.getElementById('loc-details').classList.remove('hidden');
            locStatus.innerHTML = '<i class="fa-solid fa-circle-check" style="color:#10B981;"></i> Lokasi berjaya dikesan!';

            // Aktifkan slider jarak
            document.getElementById('div-distance-filter').classList.remove('disabled');
            document.getElementById('rng-distance').disabled = false;
            document.getElementById('sort-info').innerText = "Isihan: Jarak (Terdekat Dahulu)";

            // Paparkan marker pengguna
            if (userMarker) map.removeLayer(userMarker);
            const userIcon = L.divIcon({ className: 'user-marker', iconSize: [14, 14], iconAnchor: [7, 7] });
            userMarker = L.marker([lat, lng], { icon: userIcon }).bindPopup("<b>Anda di sini!</b>").addTo(map);

            map.setView([lat, lng], 12);
            calculateAllDistances();
            filterAndRender();
            btnLoc.disabled = false;

            // Pada mobile: selepas kesan lokasi, tunjuk peta
            if (isMobile()) {
                setTimeout(() => {
                    switchTab('map');
                    map.invalidateSize();
                    map.setView([lat, lng], 12);
                }, 300);
            }
        },
        err => {
            let msg = "Akses lokasi ditolak oleh pengguna.";
            if (err.code === err.POSITION_UNAVAILABLE) msg = "Maklumat lokasi tidak tersedia.";
            if (err.code === err.TIMEOUT) msg = "Masa mengesan lokasi tamat.";
            locStatus.innerHTML = `<i class="fa-solid fa-triangle-exclamation" style="color:#EF4444;"></i> ${msg}`;
            btnLoc.disabled = false;
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
}

// =====================================================
// 7. FORMULA HAVERSINE (Pengiraan Jarak)
// =====================================================
function calculateAllDistances() {
    if (!userLocation) return;
    locations.forEach(loc => {
        loc.distance = haversine(userLocation.lat, userLocation.lng, loc.latitude, loc.longitude);
    });
}

function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = deg2rad(lat2 - lat1);
    const dLon = deg2rad(lon2 - lon1);
    const a = Math.sin(dLat/2)**2 +
              Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) * Math.sin(dLon/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function deg2rad(deg) { return deg * (Math.PI / 180); }

// =====================================================
// 8. PENAPISAN & RENDER
// =====================================================
function filterAndRender() {
    const searchVal     = document.getElementById('txt-search').value.toLowerCase().trim();
    const stateVal      = document.getElementById('sel-state').value;
    const showOngoing   = document.getElementById('chk-status-ongoing').checked;
    const showUpcoming  = document.getElementById('chk-status-upcoming').checked;
    const showEnded     = document.getElementById('chk-status-ended').checked;
    const showPremis    = document.getElementById('chk-type-premis').checked;
    const showPremium   = document.getElementById('chk-type-premium').checked;
    const showBergerak  = document.getElementById('chk-type-bergerak').checked;
    const distanceMax   = parseFloat(document.getElementById('rng-distance').value);

    let filtered = locations.filter(loc => {
        // Carian teks
        if (searchVal) {
            const q = [loc.locationName, loc.district, loc.parlimen, loc.dun, loc.state].join(' ').toLowerCase();
            if (!q.includes(searchVal)) return false;
        }
        // Negeri
        if (stateVal && loc.state !== stateVal) return false;
        // Status
        if (loc.status === 'Sedang Berlangsung' && !showOngoing)  return false;
        if (loc.status === 'Bakal Berlangsung'  && !showUpcoming) return false;
        if (loc.status === 'Tamat'              && !showEnded)    return false;
        if (!['Sedang Berlangsung','Bakal Berlangsung','Tamat'].includes(loc.status) && !showEnded) return false;
        // Jenis
        if (loc.modelType === 'Premis'   && !showPremis)   return false;
        if (loc.modelType === 'Premium'  && !showPremium)  return false;
        if (loc.modelType === 'Bergerak' && !showBergerak) return false;
        // Jarak
        if (userLocation && loc.distance !== null && distanceMax < 100) {
            if (loc.distance > distanceMax) return false;
        }
        // Tarikh
        if (dateMode !== 'all') {
            const startDate = parseKpdnDate(loc.startDate);
            const endDate = parseKpdnDate(loc.endDate);
            if (!startDate || !endDate) return false;
            
            let compareDate;
            if (dateMode === 'today') {
                compareDate = new Date(); // Hari ini
            } else if (dateMode === 'pick' && customDate) {
                compareDate = new Date(customDate);
            }
            
            if (compareDate) {
                compareDate.setHours(0,0,0,0);
                startDate.setHours(0,0,0,0);
                endDate.setHours(0,0,0,0);
                
                // Program mesti dalam julat tarikh mula dan tamat
                if (compareDate < startDate || compareDate > endDate) {
                    return false;
                }
            }
        }
        return true;
    });

    // Isihan
    if (userLocation) {
        filtered.sort((a, b) => a.distance - b.distance);
    } else {
        filtered.sort((a, b) => a.locationName.localeCompare(b.locationName));
    }

    renderMapMarkers(filtered);
    renderList(filtered);
    updateStatistics(filtered);

    // Kemas kini badge kiraan pada tab Senarai
    const badge = document.getElementById('nav-badge-list');
    if (badge) badge.innerText = filtered.length;
}

// =====================================================
// 9. RENDER MARKER PETA
// =====================================================
function renderMapMarkers(data) {
    markersLayer.clearLayers();

    function getColor(status) {
        if (status === 'Sedang Berlangsung') return '#10B981';
        if (status === 'Bakal Berlangsung')  return '#F59E0B';
        return '#6B7280';
    }

    function getIcon(type) {
        if (type === 'Bergerak') return '<i class="fa-solid fa-truck"></i>';
        if (type === 'Premium')  return '<i class="fa-solid fa-award"></i>';
        return '<i class="fa-solid fa-shop"></i>';
    }

    data.forEach(loc => {
        const color = getColor(loc.status);
        const iconHTML = `
            <div style="background:${color};color:#fff;width:26px;height:26px;border-radius:50% 50% 50% 0;
                transform:rotate(-45deg);display:flex;align-items:center;justify-content:center;
                border:2px solid rgba(255,255,255,0.9);box-shadow:0 2px 6px rgba(0,0,0,0.5);">
                <div style="transform:rotate(45deg);font-size:10px;">${getIcon(loc.modelType)}</div>
            </div>`;

        const customIcon = L.divIcon({
            html: iconHTML,
            iconSize: [26, 26],
            iconAnchor: [13, 26],
            popupAnchor: [0, -28],
            className: 'custom-map-pin'
        });

        const distStr = loc.distance !== null
            ? `<span class="distance-badge"><i class="fa-solid fa-road"></i> ${loc.distance.toFixed(1)} km</span>`
            : '';

        const popupHTML = `
            <div class="map-popup">
                <h4>${loc.locationName}</h4>
                <div class="map-popup-details">
                    <div><strong>Status:</strong> ${loc.status}</div>
                    <div><strong>Jenis:</strong> ${loc.modelType}</div>
                    <div><strong>Tarikh:</strong> ${loc.startDate} – ${loc.endDate}</div>
                    <div><strong>Masa:</strong> ${loc.timeLabel}</div>
                    <div><strong>Kawasan:</strong> ${loc.district}, ${loc.state}</div>
                </div>
                <div class="map-popup-bottom">
                    ${distStr}
                    <a href="https://www.google.com/maps/dir/?api=1&destination=${loc.latitude},${loc.longitude}"
                       target="_blank"
                       style="background:#34A853;color:#fff;padding:4px 8px;border-radius:4px;font-size:10px;
                              text-decoration:none;display:inline-flex;align-items:center;gap:4px;">
                        <i class="fa-solid fa-diamond-turn-right"></i> Panduan Arah
                    </a>
                </div>
            </div>`;

        const marker = L.marker([loc.latitude, loc.longitude], { icon: customIcon })
            .bindPopup(popupHTML);

        loc.marker = marker;
        markersLayer.addLayer(marker);
    });
}

// =====================================================
// 10. RENDER SENARAI LOKASI
// =====================================================
function renderList(data) {
    const listContainer = document.getElementById('locations-list');
    listContainer.innerHTML = '';

    if (data.length === 0) {
        listContainer.innerHTML = `
            <div class="no-results">
                <i class="fa-regular fa-folder-open"></i>
                <p>Tiada lokasi ditemui.</p>
                <p style="font-size:11px;margin-top:4px;color:var(--text-muted);">Cuba ubah tetapan penapis anda.</p>
            </div>`;
        return;
    }

    data.forEach(loc => {
        const card = document.createElement('div');
        card.className = 'location-card';

        let statusClass = 'ended';
        if (loc.status === 'Sedang Berlangsung') statusClass = 'ongoing';
        if (loc.status === 'Bakal Berlangsung')  statusClass = 'upcoming';

        let typeIcon  = 'fa-shop';
        let typeClass = 'premis';
        if (loc.modelType === 'Bergerak') { typeIcon = 'fa-truck';  typeClass = 'bergerak'; }
        if (loc.modelType === 'Premium')  { typeIcon = 'fa-award';  typeClass = 'premium'; }

        const distHTML = loc.distance !== null
            ? `<div class="distance-badge"><i class="fa-solid fa-road"></i> ${loc.distance.toFixed(1)} km</div>`
            : '<div></div>';

        card.innerHTML = `
            <div class="card-top">
                <div class="loc-title">${loc.locationName}</div>
                <span class="badge-status ${statusClass}">${loc.status}</span>
            </div>
            <div class="card-middle">
                <div class="loc-details-row">
                    <span class="badge-type ${typeClass}">
                        <i class="fa-solid ${typeIcon}"></i> ${loc.modelType}
                    </span>
                </div>
                <div class="loc-details-row">
                    <i class="fa-regular fa-calendar-days"></i>
                    <span>${loc.startDate} – ${loc.endDate}</span>
                </div>
                <div class="loc-details-row">
                    <i class="fa-regular fa-clock"></i>
                    <span>${loc.timeLabel}</span>
                </div>
                <div class="loc-details-row">
                    <i class="fa-solid fa-map-pin"></i>
                    <span>${loc.district}, ${loc.state}</span>
                </div>
            </div>
            <div class="card-bottom">
                ${distHTML}
                <div class="nav-buttons">
                    <button class="btn-icon btn-focus-map" title="Tunjukkan di Peta">
                        <i class="fa-solid fa-crosshairs"></i>
                    </button>
                    <a class="btn-icon nav-google"
                       href="https://www.google.com/maps/dir/?api=1&destination=${loc.latitude},${loc.longitude}"
                       target="_blank" title="Navigasi Google Maps">
                        <i class="fa-solid fa-location-arrow"></i>
                    </a>
                </div>
            </div>`;

        // Klik seluruh kad: fokus peta & pada mobile beralih ke tab peta
        card.addEventListener('click', e => {
            if (e.target.closest('.nav-google')) return;
            focusMarker(loc, card);
        });

        card.querySelector('.btn-focus-map').addEventListener('click', e => {
            e.stopPropagation();
            focusMarker(loc, card);
        });

        listContainer.appendChild(card);
    });
}

/**
 * focusMarker(loc, card)
 * Fokus peta ke marker lokasi dan, pada mobile, beralih ke tab peta.
 */
function focusMarker(loc, card) {
    // Highlight kad yang dipilih
    document.querySelectorAll('.location-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');

    // Pada mobile: beralih ke tab peta dahulu, kemudian buka popup
    if (isMobile()) {
        switchTab('map');
        setTimeout(() => {
            map.invalidateSize();
            map.setView([loc.latitude, loc.longitude], 15);
            if (loc.marker) loc.marker.openPopup();
        }, 180);
    } else {
        map.setView([loc.latitude, loc.longitude], 15);
        if (loc.marker) loc.marker.openPopup();
    }
}

// =====================================================
// 11. KEMAS KINI STATISTIK
// =====================================================
function updateStatistics(data) {
    document.getElementById('stat-total').innerText   = data.length;
    document.getElementById('stat-ongoing').innerText = data.filter(l => l.status === 'Sedang Berlangsung').length;
}

// =====================================================
// 12. HELPER & NOTIFIKASI
// =====================================================

// Parse tarikh KPDN "DD/MM/YYYY" atau "DD/MM/YYYY HH:mm" ke objek Date
function parseKpdnDate(dateStr) {
    if (!dateStr) return null;
    try {
        const parts = dateStr.split(' ')[0].split('/');
        if (parts.length === 3) {
            return new Date(parts[2], parts[1] - 1, parts[0]);
        }
    } catch (e) {
        return null;
    }
    return null;
}

// Semak program esok hari dan hantar notifikasi
function checkTomorrowEvents() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0,0,0,0);

    let tomorrowCount = 0;
    
    locations.forEach(loc => {
        const startDate = parseKpdnDate(loc.startDate);
        const endDate = parseKpdnDate(loc.endDate);
        if (startDate && endDate) {
            startDate.setHours(0,0,0,0);
            endDate.setHours(0,0,0,0);
            if (tomorrow >= startDate && tomorrow <= endDate) {
                tomorrowCount++;
            }
        }
    });

    if (tomorrowCount > 0) {
        const msg = `Terdapat ${tomorrowCount} lokasi Jualan Rahmah berhampiran yang akan berlangsung esok hari. Sedia untuk berbelanja!`;
        
        // Paparkan dalam In-App Toast
        showToast('Jualan Rahmah Esok!', msg);

        // Web Notification API (Untuk Android PWA & Desktop)
        if ('Notification' in window) {
            if (Notification.permission === 'granted') {
                new Notification('PJRM Visualizer', {
                    body: msg,
                    icon: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"%3E%3Cpath fill="%233B82F6" d="M256 0C114.6 0 0 114.6 0 256s114.6 256 256 256s256-114.6 256-256S397.4 0 256 0zM256 128a80 80 0 1 1 0 160 80 80 0 1 1 0-160zM128 384c0-44.2 71.6-80 128-80s128 35.8 128 80v16c0 17.7-14.3 32-32 32H160c-17.7 0-32-14.3-32-32v-16z"/%3E%3C/svg%3E'
                });
            } else if (Notification.permission !== 'denied') {
                Notification.requestPermission().then(permission => {
                    if (permission === 'granted') {
                        new Notification('PJRM Visualizer', { body: msg });
                    }
                });
            }
        }
    }
}

// Paparkan Toast In-App
function showToast(title, message) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
        <i class="fa-solid fa-bell toast-icon"></i>
        <div class="toast-content">
            <h4>${title}</h4>
            <p>${message}</p>
        </div>
        <button class="toast-close"><i class="fa-solid fa-xmark"></i></button>
    `;

    toast.querySelector('.toast-close').addEventListener('click', () => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    });

    container.appendChild(toast);
    
    // Auto buang selepas 10 saat
    setTimeout(() => {
        if (toast.parentNode) {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }
    }, 10000);
}
