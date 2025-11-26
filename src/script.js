// Language Toggle - Supports ES, EN, PT with Dropdown
let currentLang = 'es';
const languages = ['es', 'en', 'pt'];
const langData = {
    'es': { flag: '🇪🇸', code: 'ES', name: 'Español' },
    'en': { flag: '🇺🇸', code: 'EN', name: 'English' },
    'pt': { flag: '🇧🇷', code: 'PT', name: 'Português' }
};

const langToggle = document.getElementById('lang-toggle');
const langDropdown = document.getElementById('lang-dropdown');
const languageSelector = document.querySelector('.language-selector');
const langOptions = document.querySelectorAll('.lang-option');

// Toggle dropdown
if (langToggle) {
    langToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        languageSelector.classList.toggle('active');
    });
}

// Close dropdown when clicking outside
document.addEventListener('click', (e) => {
    if (!languageSelector.contains(e.target)) {
        languageSelector.classList.remove('active');
    }
});

// Handle language selection
langOptions.forEach(option => {
    option.addEventListener('click', () => {
        const selectedLang = option.getAttribute('data-lang');
        changeLanguage(selectedLang);
        languageSelector.classList.remove('active');
    });
});

function changeLanguage(lang) {
    currentLang = lang;
    const langInfo = langData[lang];
    
    // Update button
    const flagSpan = langToggle.querySelector('.lang-flag');
    const codeSpan = langToggle.querySelector('.lang-code');
    
    if (flagSpan) flagSpan.textContent = langInfo.flag;
    if (codeSpan) codeSpan.textContent = langInfo.code;
    
    // Update active option
    langOptions.forEach(opt => {
        opt.classList.remove('active');
        if (opt.getAttribute('data-lang') === lang) {
            opt.classList.add('active');
        }
    });
    
    updateLanguage();
    document.documentElement.lang = lang;
}

function updateLanguage() {
    // Update all elements with language attributes
    const elements = document.querySelectorAll('[data-es][data-en][data-pt]');
    elements.forEach(element => {
        const text = element.getAttribute(`data-${currentLang}`);
        if (text) {
            element.textContent = text;
        }
    });
    
    // Update placeholders
    const originInput = document.getElementById('origin-input');
    if (originInput) {
        const placeholders = {
            'es': 'Ej: Aeropuerto de Santiago',
            'en': 'Ex: Santiago Airport',
            'pt': 'Ex: Aeroporto de Santiago'
        };
        originInput.placeholder = placeholders[currentLang] || placeholders['es'];
    }

    const destinationInput = document.getElementById('destination-input');
    if (destinationInput) {
        const placeholders = {
            'es': 'Ej: Valparaíso, Viña del Mar',
            'en': 'Ex: Valparaíso, Viña del Mar',
            'pt': 'Ex: Valparaíso, Viña del Mar'
        };
        destinationInput.placeholder = placeholders[currentLang] || placeholders['es'];
    }
}

// Google Maps Integration using Microservice
const GOOGLE_MAPS_API_KEY = 'AIzaSyBH7tiKRSqqZ43cSs20mZqkmYacJOO3rgY';
let map = null;
let directionsRenderer = null;
let originAutocomplete = null;
let destinationAutocomplete = null;
let mapsServiceReady = false;
let selectingPoint = null; // 'origin' | 'destination' | null
let mapClickListener = null;
let originMarker = null;
let destinationMarker = null;

// Wait for GoogleMapsService to be available
function waitForGoogleMapsService() {
    return new Promise((resolve) => {
        if (typeof GoogleMapsService !== 'undefined') {
            resolve();
            return;
        }
        
        let attempts = 0;
        const checkInterval = setInterval(() => {
            attempts++;
            if (typeof GoogleMapsService !== 'undefined') {
                clearInterval(checkInterval);
                resolve();
            } else if (attempts > 50) {
                clearInterval(checkInterval);
                console.error('GoogleMapsService no está disponible después de 5 segundos');
                resolve();
            }
        }, 100);
    });
}

// Initialize Google Maps when everything is ready
async function initializeGoogleMaps() {
    try {
        await waitForGoogleMapsService();
        
        if (typeof GoogleMapsService === 'undefined') {
            console.error('GoogleMapsService no está disponible');
            return;
        }

        GoogleMapsService.initialize({
            apiKey: GOOGLE_MAPS_API_KEY,
            language: 'es',
            region: 'CL'
        });

        await GoogleMapsService.loadGoogleMapsScript(GOOGLE_MAPS_API_KEY, 'es', 'CL');
        await new Promise(resolve => setTimeout(resolve, 500));
        
        initMap();
        initAutocomplete();
        mapsServiceReady = true;
        
        console.log('[Google Maps] Inicializado correctamente');
    } catch (error) {
        console.error('Error inicializando Google Maps:', error);
    }
}

// Initialize map
function initMap() {
    const mapContainer = document.getElementById('map');
    if (!mapContainer || !window.google || !window.google.maps) {
        console.error('Contenedor del mapa o Google Maps no disponible');
        return;
    }

    try {
        map = new google.maps.Map(mapContainer, {
            center: { lat: -33.4489, lng: -70.6693 },
            zoom: 10,
            mapTypeControl: true,
            streetViewControl: false,
            fullscreenControl: true
        });

        directionsRenderer = new google.maps.DirectionsRenderer({
            map: map,
            suppressMarkers: true,
            polylineOptions: {
                strokeColor: '#3b82f6',
                strokeWeight: 5,
                strokeOpacity: 0.8
            }
        });

        // Map tabs functionality
        const mapTabs = document.querySelectorAll('.map-tab');
        mapTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const tabType = tab.getAttribute('data-tab');
                mapTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                
                if (map) {
                    if (tabType === 'satellite') {
                        map.setMapTypeId(google.maps.MapTypeId.SATELLITE);
                    } else {
                        map.setMapTypeId(google.maps.MapTypeId.ROADMAP);
                    }
                }
            });
        });

        console.log('[Google Maps] Mapa inicializado correctamente');
    } catch (error) {
        console.error('Error creando el mapa:', error);
    }
}

// Initialize autocomplete
function initAutocomplete() {
    if (!window.google || !window.google.maps || !window.google.maps.places) {
        console.error('Google Maps Places API no está disponible');
        return;
    }

    try {
        const originInput = document.getElementById('origin-input');
        if (originInput) {
            originAutocomplete = new google.maps.places.Autocomplete(originInput, {
                types: ['geocode', 'establishment'],
                componentRestrictions: { country: 'cl' }
            });
            
            originAutocomplete.addListener('place_changed', () => {
                const place = originAutocomplete.getPlace();
                if (place.geometry) {
                    updateOriginMarker(place.geometry.location);
                }
            });
        }

        const destinationInput = document.getElementById('destination-input');
        if (destinationInput) {
            destinationAutocomplete = new google.maps.places.Autocomplete(destinationInput, {
                types: ['geocode', 'establishment'],
                componentRestrictions: { country: 'cl' }
            });
            
            destinationAutocomplete.addListener('place_changed', () => {
                const place = destinationAutocomplete.getPlace();
                if (place.geometry) {
                    updateDestinationMarker(place.geometry.location);
                }
            });
        }
        
        console.log('[Google Maps] Autocompletado inicializado');
    } catch (error) {
        console.error('Error inicializando autocompletado:', error);
    }
}

// Update markers
function updateOriginMarker(location) {
    if (!map) return;
    
    if (!originMarker) {
        originMarker = new google.maps.Marker({
            map: map,
            position: location,
            draggable: true,
            label: 'A',
            title: 'Origen',
            icon: {
                path: google.maps.SymbolPath.CIRCLE,
                scale: 8,
                fillColor: '#10b981',
                fillOpacity: 1,
                strokeColor: '#ffffff',
                strokeWeight: 2
            }
        });
    } else {
        originMarker.setPosition(location);
    }
}

function updateDestinationMarker(location) {
    if (!map) return;
    
    if (!destinationMarker) {
        destinationMarker = new google.maps.Marker({
            map: map,
            position: location,
            draggable: true,
            label: 'B',
            title: 'Destino',
            icon: {
                path: google.maps.SymbolPath.CIRCLE,
                scale: 8,
                fillColor: '#ef4444',
                fillOpacity: 1,
                strokeColor: '#ffffff',
                strokeWeight: 2
            }
        });
    } else {
        destinationMarker.setPosition(location);
    }
}

// Set minimum date to today
const travelDateInput = document.getElementById('travel-date');
if (travelDateInput) {
    const today = new Date().toISOString().split('T')[0];
    travelDateInput.setAttribute('min', today);
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        initializeGoogleMaps();
        setTimeout(initializeGPSButton, 1500);
    });
} else {
    setTimeout(initializeGoogleMaps, 100);
    setTimeout(initializeGPSButton, 2000);
}

// GPS Button Initialization - Wait for DOM and Google Maps to be ready
function initializeGPSButton() {
    const gpsOriginBtn = document.getElementById('gps-origin-btn');
    
    if (!gpsOriginBtn) {
        console.log('[GPS] Button not found, retrying in 500ms...');
        setTimeout(initializeGPSButton, 500);
        return;
    }
    
    // Check if Google Maps is ready
    if (!mapsServiceReady || !window.google || !window.google.maps) {
        console.log('[GPS] Google Maps not ready, retrying in 500ms...');
        setTimeout(initializeGPSButton, 500);
        return;
    }
    
    // Remove any existing event listeners by cloning the button
    const newBtn = gpsOriginBtn.cloneNode(true);
    gpsOriginBtn.parentNode.replaceChild(newBtn, gpsOriginBtn);
    
    // Add click event listener
    newBtn.addEventListener('click', function() {
        handleGPSLocationRequest(newBtn);
    });
    
    console.log('[GPS] Button initialized successfully');
}

// GPS Location Request Handler - This will trigger browser permission dialog
function handleGPSLocationRequest(gpsBtn) {
    console.log('[GPS] Button clicked - Requesting location permission...');
    
    // Check if geolocation is available
    if (!navigator.geolocation) {
        alert('La geolocalización no está disponible en tu navegador. Por favor usa un navegador moderno.');
        return;
    }

    // Check if Google Maps is loaded
    if (!window.google || !window.google.maps) {
        alert('Google Maps aún no está cargado. Por favor espera unos segundos y recarga la página.');
        return;
    }

    if (!mapsServiceReady) {
        alert('Google Maps aún no está listo. Por favor espera unos segundos.');
        return;
    }

    // Show loading state
    const originalText = gpsBtn.textContent;
    gpsBtn.disabled = true;
    gpsBtn.textContent = 'Obteniendo ubicación...';

    // Request location - This will trigger browser permission dialog
    // If user clicks "Allow", the success callback will be called
    // If user clicks "Block", the error callback will be called
    navigator.geolocation.getCurrentPosition(
        // Success callback - User granted permission and location was obtained
        function(position) {
            console.log('[GPS] ✅ Location permission granted!');
            console.log('[GPS] Coordinates:', position.coords.latitude, position.coords.longitude);
            
            try {
                const location = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                };
                
                // Create LatLng object for Google Maps
                const latLng = new google.maps.LatLng(location.lat, location.lng);
                
                // Geocode the location to get address
                const geocoder = new google.maps.Geocoder();
                geocoder.geocode({ location: latLng }, function(results, status) {
                    gpsBtn.disabled = false;
                    gpsBtn.textContent = originalText;
                    
                    if (status === 'OK' && results && results[0]) {
                        const originInput = document.getElementById('origin-input');
                        if (originInput) {
                            // Set the address in the input field
                            originInput.value = results[0].formatted_address;
                            console.log('[GPS] ✅ Address set:', results[0].formatted_address);
                            
                            // Update marker on map
                            if (typeof updateOriginMarker === 'function') {
                                updateOriginMarker(latLng);
                            }
                            
                            // Center and zoom map on location
                            if (map) {
                                map.setCenter(latLng);
                                map.setZoom(15);
                                console.log('[GPS] ✅ Map centered on location');
                            }
                            
                            // Trigger input event to auto-calculate route if destination exists
                            const event = new Event('input', { bubbles: true });
                            originInput.dispatchEvent(event);
                            
                            console.log('[GPS] ✅ Success! Location set successfully');
                        }
                    } else {
                        console.error('[GPS] ❌ Geocode error:', status);
                        alert('No se pudo obtener la dirección de tu ubicación. Intenta nuevamente.');
                    }
                });
            } catch (error) {
                console.error('[GPS] ❌ Error processing location:', error);
                gpsBtn.disabled = false;
                gpsBtn.textContent = originalText;
                alert('Error al procesar tu ubicación: ' + error.message);
            }
        },
        // Error callback - User denied permission or location unavailable
        function(error) {
            console.error('[GPS] ❌ Geolocation error:', error);
            gpsBtn.disabled = false;
            gpsBtn.textContent = originalText;
            
            let errorMessage = 'Error al obtener tu ubicación.';
            switch(error.code) {
                case error.PERMISSION_DENIED:
                    errorMessage = 'Permiso de ubicación denegado. Por favor habilita la geolocalización en la configuración de tu navegador y vuelve a intentar.';
                    break;
                case error.POSITION_UNAVAILABLE:
                    errorMessage = 'Información de ubicación no disponible. Verifica que tu dispositivo tenga GPS activado.';
                    break;
                case error.TIMEOUT:
                    errorMessage = 'Tiempo de espera agotado al obtener la ubicación. Intenta nuevamente.';
                    break;
                default:
                    errorMessage = 'Error desconocido al obtener la ubicación.';
            }
            alert(errorMessage);
        },
        // Options
        {
            enableHighAccuracy: true,  // Use GPS if available
            timeout: 15000,            // 15 seconds timeout
            maximumAge: 0              // Don't use cached location
        }
    );
}

// Select point on map functionality
const selectOriginBtn = document.getElementById('select-origin-btn');
const selectDestinationBtn = document.getElementById('select-destination-btn');
const mapInstruction = document.getElementById('map-instruction');

if (selectOriginBtn) {
    selectOriginBtn.addEventListener('click', () => {
        selectingPoint = 'origin';
        mapInstruction.style.display = 'block';
        mapInstruction.querySelector('p').textContent = '👆 Haz clic en cualquier punto del mapa para establecer el origen';
        
        if (mapClickListener) {
            google.maps.event.removeListener(mapClickListener);
        }
        
        mapClickListener = map.addListener('click', (e) => {
            if (e.latLng) {
                const geocoder = new google.maps.Geocoder();
                geocoder.geocode({ location: e.latLng }, (results, status) => {
                    if (status === 'OK' && results && results[0]) {
                        const originInput = document.getElementById('origin-input');
                        if (originInput) {
                            originInput.value = results[0].formatted_address;
                            updateOriginMarker(e.latLng);
                        }
                        selectingPoint = null;
                        mapInstruction.style.display = 'none';
                        google.maps.event.removeListener(mapClickListener);
                    }
                });
            }
        });
    });
}

if (selectDestinationBtn) {
    selectDestinationBtn.addEventListener('click', () => {
        selectingPoint = 'destination';
        mapInstruction.style.display = 'block';
        mapInstruction.querySelector('p').textContent = '👆 Haz clic en cualquier punto del mapa para establecer el destino';
        
        if (mapClickListener) {
            google.maps.event.removeListener(mapClickListener);
        }
        
        mapClickListener = map.addListener('click', (e) => {
            if (e.latLng) {
                const geocoder = new google.maps.Geocoder();
                geocoder.geocode({ location: e.latLng }, (results, status) => {
                    if (status === 'OK' && results && results[0]) {
                        const destinationInput = document.getElementById('destination-input');
                        if (destinationInput) {
                            destinationInput.value = results[0].formatted_address;
                            updateDestinationMarker(e.latLng);
                        }
                        selectingPoint = null;
                        mapInstruction.style.display = 'none';
                        google.maps.event.removeListener(mapClickListener);
                    }
                });
            }
        });
    });
}

// Fare Calculator with Google Maps
const calculateBtn = document.getElementById('calculate-btn');
const originInput = document.getElementById('origin-input');
const destinationInput = document.getElementById('destination-input');
const serviceTypeSelect = document.getElementById('service-type');
const passengersInput = document.getElementById('passengers');
const fareResult = document.getElementById('fare-result');
const routeInfo = document.getElementById('route-info');
const routeDistance = document.getElementById('route-distance');
const routeDuration = document.getElementById('route-duration');
const priceResult = document.getElementById('price-result');

// Price per km by service type
const pricePerKm = {
    aeropuerto: 800,
    hotel: 750,
    turistico: 850,
    evento: 900,
    tour: 850
};

if (calculateBtn) {
    calculateBtn.addEventListener('click', async () => {
        const origin = originInput?.value.trim();
        const destination = destinationInput?.value.trim();
        const serviceType = serviceTypeSelect?.value || 'aeropuerto';
        const passengers = parseInt(passengersInput?.value) || 1;

        if (!origin || !destination) {
            const messages = {
                'es': 'Por favor ingresa origen y destino',
                'en': 'Please enter origin and destination',
                'pt': 'Por favor, digite origem e destino'
            };
            alert(messages[currentLang] || messages['es']);
            return;
        }

        if (!mapsServiceReady || !GoogleMapsService || !window.google || !window.google.maps) {
            const messages = {
                'es': 'Google Maps aún no está cargado. Por favor espera unos segundos y recarga la página.',
                'en': 'Google Maps is still loading. Please wait a few seconds and reload the page.',
                'pt': 'Google Maps ainda está carregando. Por favor, aguarde alguns segundos e recarregue a página.'
            };
            alert(messages[currentLang] || messages['es']);
            return;
        }

        try {
            calculateBtn.disabled = true;
            const btnTexts = {
                'es': 'Calculando...',
                'en': 'Calculating...',
                'pt': 'Calculando...'
            };
            calculateBtn.textContent = btnTexts[currentLang] || btnTexts['es'];

            // Calculate route using microservice
            const routeInfoData = await GoogleMapsService.calculateRoute({
                origin: origin,
                destination: destination,
                travelMode: 'DRIVING'
            });

            calculateBtn.disabled = false;
            const btnTextsDone = {
                'es': 'Calcular Precio',
                'en': 'Calculate Price',
                'pt': 'Calcular Preço'
            };
            calculateBtn.textContent = btnTextsDone[currentLang] || btnTextsDone['es'];

            if (routeInfoData && routeInfoData.route) {
                // Display route on map
                if (directionsRenderer && routeInfoData.route) {
                    directionsRenderer.setDirections(routeInfoData.route);
                    if (routeInfoData.route.routes && routeInfoData.route.routes[0] && routeInfoData.route.routes[0].bounds) {
                        map.fitBounds(routeInfoData.route.routes[0].bounds);
                    }
                }

                // Update route info
                routeDistance.textContent = routeInfoData.distanceText;
                routeDuration.textContent = routeInfoData.durationText;
                routeInfo.style.display = 'block';

                // Calculate fare based on service type and passengers
                const kmPrice = pricePerKm[serviceType] || 800;
                let total = kmPrice * routeInfoData.distance;
                
                // Adjust for passengers (if more than 4 passengers, small increase)
                if (passengers > 4) {
                    total = total * 1.1; // 10% additional for 5-7 passengers
                }
                
                // Minimum price per service
                const minPrice = 25000;
                total = Math.max(total, minPrice);
                
                fareResult.textContent = `$${Math.round(total).toLocaleString('es-CL')}`;
                priceResult.style.display = 'block';
                
                fareResult.style.animation = 'none';
                setTimeout(() => {
                    fareResult.style.animation = 'pulse 0.5s ease';
                }, 10);
            } else {
                const messages = {
                    'es': 'Error al calcular la ruta. Verifica las direcciones e intenta nuevamente.',
                    'en': 'Error calculating route. Please verify addresses and try again.',
                    'pt': 'Erro ao calcular a rota. Verifique os endereços e tente novamente.'
                };
                alert(messages[currentLang] || messages['es']);
                fareResult.textContent = '$0';
                routeInfo.style.display = 'none';
                priceResult.style.display = 'none';
            }

        } catch (error) {
            console.error('[Calculator] Error:', error);
            calculateBtn.disabled = false;
            const btnTexts = {
                'es': 'Calcular Precio',
                'en': 'Calculate Price',
                'pt': 'Calcular Preço'
            };
            calculateBtn.textContent = btnTexts[currentLang] || btnTexts['es'];
            
            const messages = {
                'es': 'Error al calcular la ruta. Verifica las direcciones e intenta nuevamente.',
                'en': 'Error calculating route. Please verify addresses and try again.',
                'pt': 'Erro ao calcular a rota. Verifique os endereços e tente novamente.'
            };
            alert(messages[currentLang] || messages['es']);
        }
    });
}

// Auto-calculate route when origin and destination change (with debounce)
let routeCalculationTimeout = null;
if (originInput && destinationInput) {
    const calculateRouteAuto = () => {
        clearTimeout(routeCalculationTimeout);
        routeCalculationTimeout = setTimeout(async () => {
            const origin = originInput.value.trim();
            const destination = destinationInput.value.trim();
            
            if (origin.length >= 5 && destination.length >= 5 && mapsServiceReady && GoogleMapsService) {
                try {
                    const routeInfoData = await GoogleMapsService.calculateRoute({
                        origin: origin,
                        destination: destination,
                        travelMode: 'DRIVING'
                    });
                    
                    if (routeInfoData && routeInfoData.route && directionsRenderer) {
                        directionsRenderer.setDirections(routeInfoData.route);
                        if (routeInfoData.route.routes && routeInfoData.route.routes[0] && routeInfoData.route.routes[0].bounds) {
                            map.fitBounds(routeInfoData.route.routes[0].bounds);
                        }
                    }
                } catch (error) {
                    // Silently fail for auto-calculation
                }
            }
        }, 800);
    };
    
    originInput.addEventListener('input', calculateRouteAuto);
    destinationInput.addEventListener('input', calculateRouteAuto);
}

// Smooth Scrolling
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});

// Navbar scroll effect
let lastScroll = 0;
const navbar = document.querySelector('.navbar');

if (navbar) {
    window.addEventListener('scroll', () => {
        const currentScroll = window.pageYOffset;
        
        if (currentScroll > 100) {
            navbar.style.boxShadow = '0 2px 20px rgba(0,0,0,0.2)';
            navbar.style.backdropFilter = 'blur(10px)';
        } else {
            navbar.style.boxShadow = '0 2px 10px rgba(0,0,0,0.1)';
            navbar.style.backdropFilter = 'blur(10px)';
        }
        
        lastScroll = currentScroll;
    });
}

// Intersection Observer for scroll animations
const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
};

const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0)';
        }
    });
}, observerOptions);

// Observe sections
document.querySelectorAll('section').forEach(section => {
    section.style.opacity = '0';
    section.style.transform = 'translateY(30px)';
    section.style.transition = 'opacity 0.8s ease, transform 0.8s ease';
    observer.observe(section);
});

// Initialize language on page load
updateLanguage();

// Add pulse animation for result value
const style = document.createElement('style');
style.textContent = `
    @keyframes pulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.1); }
    }
`;
document.head.appendChild(style);

