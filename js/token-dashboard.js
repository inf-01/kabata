/**
 * Token Dashboard Logic
 */

// Plant Database
const PLANTS_DB = [
    // Estrato 1: Gigantes del Dosel (Tier Legendario)
    { id: 'p_almendro', name: 'Almendro de Montaña', tier: 't1', priceUSD: 5.00, priceCRC: 2500, desc: 'Protegido. Germinación lenta y regulada.', image: 'assets/plants/almendro.png' },
    { id: 'p_cortez', name: 'Cortez Amarillo', tier: 't1', priceUSD: 2.40, priceCRC: 1200, desc: 'Muy cotizado. Floración amarilla espectacular.', image: 'assets/plants/cortez.png' },
    { id: 'p_gavilan', name: 'Gavilán', tier: 't1', priceUSD: 2.00, priceCRC: 1000, desc: 'Abundante en Limón. Base maderable fuerte.', image: 'assets/plants/gavilan.png' },
    { id: 'p_pilon', name: 'Pilón', tier: 't1', priceUSD: 2.40, priceCRC: 1200, desc: 'Alto valor maderable y excelente sombra.', image: 'assets/plants/pilon.png' },
    { id: 'p_sura', name: 'Surá / Guayacán Blanco', tier: 't1', priceUSD: 2.20, priceCRC: 1100, desc: 'Crecimiento majestuoso del dosel superior.', image: 'assets/plants/sura.png' },
    
    // Estrato 2: Pioneras y Regeneradoras (Starter Pack)
    { id: 'p_guarumo', name: 'Guarumo', tier: 't2', priceUSD: 1.60, priceCRC: 800, desc: '"Maleza" noble. Rápido crecimiento que da sombra inicial.', image: 'assets/plants/guarumo.png' },
    { id: 'p_guaba', name: 'Guaba', tier: 't2', priceUSD: 1.60, priceCRC: 800, desc: 'Leguminosa que fija nitrógeno en el suelo rápidamente.', image: 'assets/plants/guaba.png' },
    { id: 'p_botarrama', name: 'Botarrama', tier: 't2', priceUSD: 1.80, priceCRC: 900, desc: 'Pionera resistente y adaptable.', image: 'assets/plants/botarrama.png' },
    { id: 'p_peinemico', name: 'Peine de Mico', tier: 't2', priceUSD: 1.60, priceCRC: 800, desc: 'Atrae fauna pequeña y acelera sucesión ecológica.', image: 'assets/plants/peinedemico.png' },
    { id: 'p_frutadorada', name: 'Fruta Dorada', tier: 't2', priceUSD: 2.00, priceCRC: 1000, desc: 'Alimento esencial para aves locales.', image: 'assets/plants/frutadorada.png' },

    // Estrato 3: Sotobosque y Palmas
    { id: 'p_cacao', name: 'Cacao (Mejorado)', tier: 't3', priceUSD: 4.00, priceCRC: 2000, desc: 'Clon del CATIE resistente a monilia. Fruto comercializable.', image: 'assets/plants/cacao.png' },
    { id: 'p_pejibaye', name: 'Pejibaye', tier: 't3', priceUSD: 3.00, priceCRC: 1500, desc: 'Palma agroforestal de gran valor nutricional.', image: 'assets/plants/pejibaye.png' },
    { id: 'p_palmacaminadora', name: 'Palma Caminadora', tier: 't3', priceUSD: 3.60, priceCRC: 1800, desc: 'Exótica. Se mueve buscando luz en el sotobosque.', image: 'assets/plants/palmacaminadora.png' },
    { id: 'p_mastate', name: 'Árbol de Leche / Mastate', tier: 't3', priceUSD: 2.40, priceCRC: 1200, desc: 'Produce savia espesa blanca, alto valor cultural.', image: 'assets/plants/mastate.png' },
    { id: 'p_sotacaballo', name: 'Sotacaballo', tier: 't3', priceUSD: 1.80, priceCRC: 900, desc: 'Protege las riberas de los ríos y humedales.', image: 'assets/plants/sotacaballo.png' }
];

// Starter Pack Definition
const STARTER_PACK = ['p_cortez', 'p_gavilan', 'p_cacao', 'p_guarumo', 'p_guaba'];

// State
let currentWallet = null;
let currentTokenId = null;
let currentGardenData = null;
let selectedPlantToBuy = null;

// Initialization
document.addEventListener('DOMContentLoaded', async () => {
    renderMarketplace('all');
    
    // Check wallet (Assuming it's handled by web3-core or localStorage for now)
    currentWallet = localStorage.getItem('playzent_wallet');
    
    if (!currentWallet) {
        document.getElementById('wallet-display').innerText = "Wallet No Conectada";
        showNoTokens();
        return;
    }

    document.getElementById('wallet-display').innerText = `${currentWallet.substring(0,6)}...${currentWallet.substring(38)}`;

    // Fake Token Fetching (In reality, query smart contract)
    // We assume the user has Token #99 and Token #100 for this simulation
    const userTokens = ['99', '100']; 
    
    if (userTokens.length === 0) {
        showNoTokens();
        return;
    }

    // Populate token selector
    const selector = document.getElementById('token-selector');
    selector.innerHTML = '';
    userTokens.forEach(tId => {
        const opt = document.createElement('option');
        opt.value = tId;
        opt.innerText = `Parcela Token #${tId}`;
        selector.appendChild(opt);
    });

    document.getElementById('dashboard-content').classList.remove('hidden');

    // Load initial token
    selector.addEventListener('change', (e) => loadTokenGarden(e.target.value));
    loadTokenGarden(userTokens[0]);
});

function showNoTokens() {
    document.getElementById('dashboard-content').classList.add('hidden');
    document.getElementById('no-tokens-msg').classList.remove('hidden');
}

// ------------------------------------------------------------------
// Supabase interactions & Logic
// ------------------------------------------------------------------
async function loadTokenGarden(tokenId) {
    currentTokenId = tokenId;
    
    // Attempt to load from Supabase
    if (window.playzentDB) {
        const { data, error } = await window.playzentDB
            .from('token_gardens')
            .select('*')
            .eq('token_id', tokenId)
            .single();

        if (error || !data) {
            // First time loading this token -> give Starter Pack
            console.log(`Inicializando Token #${tokenId} con Starter Pack...`);
            const starterPlants = STARTER_PACK.map(id => {
                const plantInfo = PLANTS_DB.find(p => p.id === id);
                return {
                    id: plantInfo.id,
                    name: plantInfo.name,
                    tier: plantInfo.tier,
                    date_planted: new Date().toISOString()
                };
            });

            currentGardenData = {
                token_id: tokenId,
                wallet_address: currentWallet,
                vitality: 50, // Starts at 50 with starter pack
                vitality_cap: 1000,
                plants: starterPlants,
                devices: [{ id: 'cam_base', type: 'camera', name: 'Cámara Bioma Base', active: true }]
            };

            // Save to DB
            await window.playzentDB.from('token_gardens').insert([currentGardenData]);
            
        } else {
            currentGardenData = data;
        }
    } else {
        // Fallback for UI testing if Supabase fails/not loaded
        currentGardenData = {
            token_id: tokenId,
            vitality: 50,
            vitality_cap: 1000,
            plants: STARTER_PACK.map(id => {
                const p = PLANTS_DB.find(x => x.id === id);
                return { id: p.id, name: p.name, tier: p.tier };
            }),
            devices: []
        };
    }

    renderGardenState();
}

function renderGardenState() {
    if (!currentGardenData) return;

    // 1. Vitality Bar
    const vit = currentGardenData.vitality;
    const cap = currentGardenData.vitality_cap;
    document.getElementById('vitality-current').innerText = vit;
    document.getElementById('vitality-cap').innerText = cap;
    
    const pct = Math.min((vit / cap) * 100, 100);
    document.getElementById('vitality-bar').style.width = `${pct}%`;

    // 2. Plants Inventory
    const invGrid = document.getElementById('inventory-grid');
    invGrid.innerHTML = '';
    const plants = currentGardenData.plants || [];
    
    document.getElementById('plant-count').innerText = `${plants.length}/50`;

    plants.forEach(p => {
        let borderColor = 'border-gray-700';
        let iconColor = 'text-gray-400';
        
        if(p.tier === 't1') { borderColor = 'border-[#d4a020]/40'; iconColor = 'text-[#d4a020]'; }
        if(p.tier === 't2') { borderColor = 'border-brandGreen/40'; iconColor = 'text-brandGreen'; }
        if(p.tier === 't3') { borderColor = 'border-[#5bbfa0]/40'; iconColor = 'text-[#5bbfa0]'; }

        invGrid.innerHTML += `
            <div class="bg-black border ${borderColor} rounded p-2 flex items-center gap-2 relative group overflow-hidden">
                <div class="absolute inset-0 bg-gradient-to-r from-transparent to-white/5 opacity-0 group-hover:opacity-100 transition"></div>
                <svg class="w-4 h-4 ${iconColor} shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"></path>
                </svg>
                <div class="truncate">
                    <p class="font-mono text-[0.6rem] text-white truncate">${p.name.toUpperCase()}</p>
                </div>
            </div>
        `;
    });
}

// ------------------------------------------------------------------
// Marketplace Logic
// ------------------------------------------------------------------
function renderMarketplace(filter) {
    const scrollContainer = document.getElementById('marketplace-scroll');
    if(!scrollContainer) return;
    scrollContainer.innerHTML = '';

    const filtered = filter === 'all' 
        ? PLANTS_DB 
        : PLANTS_DB.filter(p => p.tier === filter);

    filtered.forEach((p) => {
        let tierLabel = '';
        let tierColor = '';
        if(p.tier === 't1') { tierLabel = 'DOSEL'; tierColor = '#d4a020'; }
        if(p.tier === 't2') { tierLabel = 'PIONERA'; tierColor = '#8cc63f'; }
        if(p.tier === 't3') { tierLabel = 'SOTOBOSQUE'; tierColor = '#5bbfa0'; }

        scrollContainer.innerHTML += `
            <div class="operdeck-card">
                <div class="operdeck-img-wrap">
                    <img src="${p.image}" alt="${p.name}">
                    <div class="absolute top-3 right-3 z-10">
                        <span class="inline-block text-[0.55rem] font-mono px-2 py-1 rounded bg-black/60 backdrop-blur border" style="color: ${tierColor}; border-color: ${tierColor}40;">${tierLabel}</span>
                    </div>
                </div>
                <div class="operdeck-content">
                    <h3 class="font-bebas text-2xl text-white tracking-wide mb-1">${p.name}</h3>
                    <p class="font-sans text-xs text-gray-400 mb-4 h-12 overflow-hidden">${p.desc}</p>
                    
                    <div class="mt-auto pt-4 border-t border-gray-800 flex justify-between items-end">
                        <div>
                            <p class="font-mono text-lg text-brandLime font-bold">$${p.priceUSD.toFixed(2)} USD</p>
                            <p class="font-mono text-[0.65rem] text-gray-500">₡${p.priceCRC}</p>
                        </div>
                        <button class="px-4 py-2 bg-brandGreen/10 text-brandGreen hover:bg-brandGreen hover:text-blackDeep font-mono text-xs font-bold rounded transition-colors border border-brandGreen/30 hover:border-brandGreen" onclick="openFinanzasModal('${p.id}')">
                            COMPRAR
                        </button>
                    </div>
                </div>
            </div>
        `;
    });
}

window.filterMarket = renderMarketplace;

// Modal Logic
function openFinanzasModal(plantId) {
    selectedPlantToBuy = PLANTS_DB.find(p => p.id === plantId);
    if(!selectedPlantToBuy) return;

    document.getElementById('modal-plant-name').innerText = selectedPlantToBuy.name.toUpperCase();
    document.getElementById('modal-plant-price').innerText = `$${selectedPlantToBuy.priceUSD.toFixed(2)} USD`;
    document.getElementById('finanzas-modal').classList.remove('hidden');
}

function closeModal() {
    document.getElementById('finanzas-modal').classList.add('hidden');
    selectedPlantToBuy = null;
}
window.closeModal = closeModal;

// Simulación de Compra
document.getElementById('btn-confirm-buy').addEventListener('click', async () => {
    if(!selectedPlantToBuy || !currentGardenData) return;

    const btn = document.getElementById('btn-confirm-buy');
    btn.innerText = "PROCESANDO PAGO WEB3...";
    btn.disabled = true;

    // Simulate delay
    await new Promise(r => setTimeout(r, 1500));

    // Update state
    currentGardenData.plants.push({
        id: selectedPlantToBuy.id,
        name: selectedPlantToBuy.name,
        tier: selectedPlantToBuy.tier,
        date_planted: new Date().toISOString()
    });

    // Add vitality (different tiers add different amounts)
    let vitBoost = 10;
    if(selectedPlantToBuy.tier === 't1') vitBoost = 30;
    if(selectedPlantToBuy.tier === 't3') vitBoost = 20;
    
    currentGardenData.vitality = Math.min(currentGardenData.vitality + vitBoost, currentGardenData.vitality_cap);

    // Save to DB
    if(window.playzentDB) {
        await window.playzentDB
            .from('token_gardens')
            .update({ 
                plants: currentGardenData.plants,
                vitality: currentGardenData.vitality
            })
            .eq('token_id', currentTokenId);
    }

    // Refresh UI
    renderGardenState();
    
    btn.innerText = "¡SIEMBRA INICIADA!";
    btn.classList.add('bg-white', 'text-blackDeep');
    
    setTimeout(() => {
        closeModal();
        btn.innerText = "CONFIRMAR E INICIAR SIEMBRA";
        btn.classList.remove('bg-white', 'text-blackDeep');
        btn.disabled = false;
    }, 1500);
});
