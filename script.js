const apiKey = "319a9b0ce794e0fa78aa851f5f2ec7e1";

const input = document.getElementById('city');
const suggestionsEl = document.getElementById('suggestions');
const resultEl = document.getElementById('weather-result');
const searchBtn = document.getElementById('search-btn');

function debounce(fn, delay=300){
    let t;
    return (...args)=>{
        clearTimeout(t);
        t = setTimeout(()=>fn(...args), delay);
    }
}

function extractPincode(query){
    const digits = query.match(/\d{6}/);
    return digits ? digits[0] : null;
}

function isPincode(q){
    return /^\d{6}$/.test(q);
}

function normalizeLocationQuery(query){
    let normalized = query.trim();
    if(!normalized) return '';
    const pin = extractPincode(normalized);
    if(pin){
        return pin;
    }
    normalized = normalized.toLowerCase();
    normalized = normalized.replace(/\b(pin|pin code|pincode|post code|postcode|code)\b/g, '');
    normalized = normalized.replace(/\s+/g, ' ').trim();
    if(normalized && !normalized.includes('andhra')){
        normalized = `${normalized} Andhra Pradesh`;
    }
    return normalized;
}

async function fetchNominatim(query){
    const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=10&countrycodes=in&q=${encodeURIComponent(query)}`;
    try{
        const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
        const data = await res.json();
        return Array.isArray(data) ? data : [];
    }catch(err){
        return [];
    }
}

function isAP(result){
    if(!result || !result.address) return false;
    const state = result.address.state || '';
    return state.toLowerCase().includes('andhra');
}

async function fetchSuggestions(query){
    if(!query) return [];
    let search = normalizeLocationQuery(query);
    if(!search) return [];
    let data = await fetchNominatim(search);
    if(data.length === 0 && !isPincode(search)){
        // fallback: try without appending Andhra Pradesh
        data = await fetchNominatim(query.trim());
    }
    return data.filter(isAP).map(item => ({
        name: item.display_name,
        lat: item.lat,
        lon: item.lon
    }));
}

function renderSuggestions(list){
    suggestionsEl.innerHTML = '';
    if(!list || list.length===0) return;
    for(const item of list){
        const li = document.createElement('li');
        li.textContent = item.name;
        li.dataset.lat = item.lat;
        li.dataset.lon = item.lon;
        li.addEventListener('click', () => {
            input.value = item.name;
            suggestionsEl.innerHTML = '';
            fetchWeatherByCoords(item.lat, item.lon, item.name);
        });
        suggestionsEl.appendChild(li);
    }
}

const debouncedSuggest = debounce(async (e)=>{
    const q = e.target.value.trim();
    if(!q) { suggestionsEl.innerHTML=''; return; }
    const items = await fetchSuggestions(q);
    renderSuggestions(items);
}, 300);

input.addEventListener('input', debouncedSuggest);

async function fetchWeatherByCoords(lat, lon, displayName){
    resultEl.innerHTML = '<p>Loading...</p>';
    const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`;
    try{
        const res = await fetch(url);
        const data = await res.json();
        if(data && data.main){
            resultEl.innerHTML = `
                <h2>${displayName}</h2>
                <p>Temperature: ${data.main.temp} °C</p>
                <p>Weather: ${data.weather[0].description}</p>
                <p>Humidity: ${data.main.humidity}%</p>
                <p>Wind Speed: ${data.wind.speed} m/s</p>
            `;
        } else {
            resultEl.innerHTML = '<p>Weather data not found.</p>';
        }
    }catch(err){
        resultEl.innerHTML = '<p>Error fetching weather.</p>';
    }
}

// When user clicks Search, use the same Nominatim-based suggestions logic.
searchBtn.addEventListener('click', async ()=>{
    const q = input.value.trim();
    if(!q) return;
    const items = await fetchSuggestions(q);
    if(items && items.length>0){
        const first = items[0];
        fetchWeatherByCoords(first.lat, first.lon, first.name);
    } else {
        resultEl.innerHTML = '<p>No matching Andhra Pradesh location found.</p>';
    }
});

// Hide suggestions when clicking outside
document.addEventListener('click', (e)=>{
    if(!document.querySelector('.input-group').contains(e.target)){
        suggestionsEl.innerHTML='';
    }
});
