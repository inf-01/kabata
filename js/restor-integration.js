/**
 * Restor Integration Script
 * Fetches the real-time Restor data from our JSON endpoint and populates the dashboard UI.
 */

document.addEventListener('DOMContentLoaded', () => {
    fetchRestorData();
});

let cachedSpeciesData = [];
let totalSpecies = 0;

async function fetchRestorData() {
    try {
        // Fetch real data. This can be swapped with the actual Restor API URL when available.
        const response = await fetch('data/restor_data.json');
        if (!response.ok) throw new Error('Error al cargar los datos de Restor');
        
        const data = await response.json();
        
        // --- 1. Populate Especies Observadas ---
        const imagesContainer = document.getElementById('restor-observed-images');
        const countBtn = document.getElementById('restor-observed-count');
        
        if (imagesContainer && data.observed) {
            imagesContainer.innerHTML = '';
            data.observed.images.forEach(imgUrl => {
                const imgEl = document.createElement('img');
                imgEl.src = imgUrl;
                imgEl.alt = "Especie observada";
                // Styling classes designed to match the current cyber/eco theme
                imgEl.className = "w-full aspect-square object-cover rounded-md border border-white/5 opacity-70 hover:opacity-100 hover:border-[#8cc63f] hover:scale-105 transition-all duration-300 cursor-pointer shadow-md";
                imagesContainer.appendChild(imgEl);
            });
        }
        
        if (countBtn && data.observed) {
            countBtn.innerText = `Ver ${data.observed.total_species} especies observadas`;
            cachedSpeciesData = data.observed.species_list || [];
            totalSpecies = data.observed.total_species;
        }

        // --- 2. Populate Especies Potenciales ---
        if (data.potential) {
            const plantsEl = document.getElementById('restor-pot-plants');
            const amphibiansEl = document.getElementById('restor-pot-amphibians');
            const mammalsEl = document.getElementById('restor-pot-mammals');
            const birdsEl = document.getElementById('restor-pot-birds');

            // Optional: Animate the numbers counting up for a premium feel
            animateValue(plantsEl, 0, data.potential.plants, 1500);
            animateValue(amphibiansEl, 0, data.potential.amphibians, 1000);
            animateValue(mammalsEl, 0, data.potential.mammals, 1000);
            animateValue(birdsEl, 0, data.potential.birds, 1500);
        }

        // --- 3. Populate Características ecológicas ---
        if (data.ecological) {
            const treeCoverEl = document.getElementById('restor-eco-treecover');
            const biomassEl = document.getElementById('restor-eco-biomass');
            const elevationEl = document.getElementById('restor-eco-elevation');
            const precipEl = document.getElementById('restor-eco-precip');
            const ecoregionEl = document.getElementById('restor-eco-ecoregion');

            if (treeCoverEl) treeCoverEl.innerText = data.ecological.tree_cover || '--';
            if (biomassEl) biomassEl.innerText = data.ecological.biomass_carbon || '--';
            if (elevationEl) elevationEl.innerText = data.ecological.elevation || '--';
            if (precipEl) precipEl.innerText = data.ecological.precipitation || '--';
            if (ecoregionEl) ecoregionEl.innerText = data.ecological.ecoregion || '--';
        }

    } catch (error) {
        console.error('Error fetching Restor data:', error);
        const countBtn = document.getElementById('restor-observed-count');
        if (countBtn) countBtn.innerText = "Datos no disponibles";
    }
}

/**
 * Utility to animate counting numbers for a better UX
 */
function animateValue(obj, start, end, duration) {
    if (!obj) return;
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        // Easing out cubic
        const easeProgress = 1 - Math.pow(1 - progress, 3);
        obj.innerHTML = Math.floor(easeProgress * (end - start) + start);
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            obj.innerHTML = end;
        }
    };
    window.requestAnimationFrame(step);
}

/**
 * Modal logic for Restor Species List
 */
window.openRestorModal = function() {
    const modal = document.getElementById('restor-modal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        document.body.style.overflow = 'hidden'; // prevent bg scroll
        renderSpeciesList();
    }
}

window.closeRestorModal = function() {
    const modal = document.getElementById('restor-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
        document.body.style.overflow = '';
    }
}

function renderSpeciesList() {
    const listContainer = document.getElementById('restor-modal-list');
    const subtitle = document.getElementById('restor-modal-subtitle');
    
    if (!listContainer) return;
    
    if (subtitle) {
        subtitle.innerText = `Mostrando ${cachedSpeciesData.length} de ${totalSpecies} especies registradas`;
    }

    listContainer.innerHTML = '';
    
    cachedSpeciesData.forEach(species => {
        const item = document.createElement('div');
        item.className = "flex items-center gap-4 p-3 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 transition-colors";
        
        item.innerHTML = `
            <img src="${species.image}" alt="${species.common_name}" class="w-12 h-12 object-cover rounded shadow">
            <div class="flex-1">
                <div class="flex items-center justify-between">
                    <h4 class="text-sm font-bold text-white font-sans">${species.common_name}</h4>
                    <span class="text-[0.6rem] font-mono px-2 py-0.5 rounded bg-brandGreen/20 text-brandLime border border-brandGreen/30">${species.category}</span>
                </div>
                <p class="text-xs text-gray-400 font-sans italic">${species.name}</p>
            </div>
        `;
        listContainer.appendChild(item);
    });
}
