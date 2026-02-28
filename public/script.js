// State
let allDistrictsLayer;
let currentDistrict = null;

// DOM Elements
const panel = document.getElementById('side-panel');
const closeBtn = document.getElementById('close-panel');
const districtTitle = document.getElementById('district-title');
const loader = document.getElementById('loader');
const newsContainer = document.getElementById('news-container');

// Map Initialization
// Centered roughly on Karnataka
const map = L.map('map', {
    zoomControl: false // Custom placement later if needed
}).setView([15.3173, 75.7139], 7);

// Add custom zoom control
L.control.zoom({
    position: 'bottomright'
}).addTo(map);

// Maps Base Layers
// Use CartoDB Positron for a clean, modern look (supports dark mode natively via css inversion if needed, or CartoDB Dark Matter)
const isDarkMode = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;

const lightMap = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 20
});

const darkMap = L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 20
});

if (isDarkMode) {
    darkMap.addTo(map);
} else {
    lightMap.addTo(map);
}

// Watch for system theme changes
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', e => {
    if (e.matches) {
        map.removeLayer(lightMap);
        darkMap.addTo(map);
    } else {
        map.removeLayer(darkMap);
        lightMap.addTo(map);
    }
});

// Styles for GeoJSON Features
const defaultStyle = {
    color: 'var(--accent)',
    weight: 1,
    opacity: 0.6,
    fillColor: 'var(--accent)',
    fillOpacity: 0.1,
    className: 'district-polygon'
};

const hoverStyle = {
    color: 'var(--accent)',
    weight: 2,
    opacity: 1,
    fillColor: 'var(--accent)',
    fillOpacity: 0.3
};

const selectedStyle = {
    color: '#8b5cf6',
    weight: 3,
    opacity: 1,
    fillColor: '#8b5cf6',
    fillOpacity: 0.4
};

// Tooltip logic
function onEachFeature(feature, layer) {
    // Some GeoJSON datasets use KGISDist_1 or district name properties
    // We try multiple common keys to find the district name
    const districtName = feature.properties.KGISDist_1 || feature.properties.district || feature.properties.NAME_2 || feature.properties.dtname || 'Unknown District';

    layer.bindTooltip(districtName, {
        sticky: true,
        className: 'custom-tooltip'
    });

    layer.on({
        mouseover: (e) => {
            const l = e.target;
            if (currentDistrict !== l) {
                l.setStyle(hoverStyle);
                l.bringToFront();
            }
        },
        mouseout: (e) => {
            const l = e.target;
            if (currentDistrict !== l) {
                l.setStyle(defaultStyle);
            }
        },
        click: (e) => {
            handleDistrictClick(e.target, districtName);
        }
    });
}

// Handle District Clicks
async function handleDistrictClick(layer, name) {
    // Reset previous selection
    if (currentDistrict) {
        currentDistrict.setStyle(defaultStyle);
    }

    currentDistrict = layer;
    currentDistrict.setStyle(selectedStyle);
    currentDistrict.bringToFront();

    // Map fly to feature
    map.flyToBounds(layer.getBounds(), {
        padding: [50, 50],
        duration: 0.8
    });

    // Update Side Panel
    panel.classList.add('open');
    districtTitle.textContent = `${name} Investments`;

    // UI state loading
    newsContainer.innerHTML = '';
    loader.classList.remove('hidden');

    try {
        // Fetch news from serverless API proxy
        const res = await fetch(`/api/news?district=${encodeURIComponent(name)}`);

        if (!res.ok) throw new Error('Failed to fetch data');

        const data = await res.json();

        loader.classList.add('hidden');
        renderNews(data.articles, name);
    } catch (err) {
        console.error(err);
        loader.classList.add('hidden');
        newsContainer.innerHTML = `
            <div class="error-msg">
                Unable to load news for ${name} right now. Please try again later.
            </div>
        `;
    }
}

// Render News
function renderNews(articles, districtName) {
    if (!articles || articles.length === 0) {
        newsContainer.innerHTML = `
            <div class="empty-state">
                <p>No major recent investments found for ${districtName}.</p>
            </div>
        `;
        return;
    }

    const html = articles.map(article => {
        const date = new Date(article.pubDate).toLocaleDateString('en-IN', {
            year: 'numeric', month: 'short', day: 'numeric'
        });

        return `
            <a href="${article.link}" target="_blank" rel="noopener noreferrer" class="article-card">
                <div class="article-source">${article.source}</div>
                <h3 class="article-title">${article.title}</h3>
                <div class="article-meta">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M12 22C17.5228 22 22 17.5228 22 12C22 6.47715 17.5228 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M12 6V12L16 14" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                    ${date}
                </div>
            </a>
        `;
    }).join('');

    newsContainer.innerHTML = html;
}

// Panel close button
closeBtn.addEventListener('click', () => {
    panel.classList.remove('open');
    if (currentDistrict) {
        currentDistrict.setStyle(defaultStyle);
        currentDistrict = null;
    }
    // Fly back to map view slightly zoomed out
    if (allDistrictsLayer) {
        map.flyToBounds(allDistrictsLayer.getBounds(), {
            padding: [20, 20],
            duration: 0.8
        });
    }
});

// Load GeoJSON Data
async function initMap() {
    try {
        // Fetching Karnataka District GeoJSON from CivicTech India Datasets
        const res = await fetch('https://raw.githubusercontent.com/civictech-India/INDIA-GEO-JSON-Datasets/main/Karnataka_District_Boundary.json');
        const geoData = await res.json();

        allDistrictsLayer = L.geoJSON(geoData, {
            style: defaultStyle,
            onEachFeature: onEachFeature
        }).addTo(map);

        // Adjust bounds to fit Karnataka optimally
        map.fitBounds(allDistrictsLayer.getBounds(), {
            padding: [20, 20]
        });
    } catch (err) {
        console.error('Error loading map data:', err);
    }
}

// Add some custom CSS dynamically for the Leaflet tooltips to match our theme
const styleSheet = document.createElement("style");
styleSheet.innerText = `
  .custom-tooltip {
    background: var(--panel-bg);
    border: 1px solid var(--panel-border);
    color: var(--text-main);
    border-radius: 8px;
    font-family: 'Inter', sans-serif;
    font-weight: 600;
    box-shadow: var(--shadow-sm);
    padding: 4px 8px;
    backdrop-filter: blur(8px);
  }
  .leaflet-tooltip-left.custom-tooltip::before { border-left-color: var(--panel-bg); }
  .leaflet-tooltip-right.custom-tooltip::before { border-right-color: var(--panel-bg); }
  .district-polygon { transition: fill-opacity 0.2s, fill-color 0.2s, stroke-width 0.2s; cursor: pointer; }
`;
document.head.appendChild(styleSheet);

// Start
initMap();
