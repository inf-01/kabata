// Web3 Core Logic para PlayZent ReFi (con Ethers.js)

const PLAYZENT_CONTRACT_ADDRESS = "0xb098b017a2267bb60e6a0b39eff431bec7a5d9a2";
const USDC_AMOY_ADDRESS = "0x41e94eb019c0762f9bfcf9fb1e58725bfb0e7582";

const playzentABI = [
    "function buyGameTokens(uint256 amount) external",
    "function gameTokens(address) view returns (uint256)",
    "function currentThreshold() view returns (uint256)"
];

const usdcABI = [
    "function approve(address spender, uint256 amount) external returns (bool)",
    "function allowance(address owner, address spender) view returns (uint256)",
    "function balanceOf(address account) view returns (uint256)"
];

let userWallet = null;
let provider = null;
let signer = null;
let playzentContract = null;
let usdcContract = null;

async function connectWallet() {
    if (typeof window.ethereum !== 'undefined') {
        try {
            await switchToPolygon();
            
            provider = new ethers.providers.Web3Provider(window.ethereum);
            await provider.send("eth_requestAccounts", []);
            signer = provider.getSigner();
            userWallet = await signer.getAddress();
            
            playzentContract = new ethers.Contract(PLAYZENT_CONTRACT_ADDRESS, playzentABI, signer);
            usdcContract = new ethers.Contract(USDC_AMOY_ADDRESS, usdcABI, signer);
            
            // Actualizar la UI
            const btnsConnect = document.querySelectorAll('.btn-connect-wallet, #btn-connect-wallet');
            btnsConnect.forEach(btnConnect => {
                btnConnect.innerHTML = `🟢 ${userWallet.substring(0,6)}...${userWallet.substring(userWallet.length - 4)}`;
                btnConnect.style.borderColor = '#8cc63f';
                btnConnect.style.color = '#8cc63f';
            });

            localStorage.setItem('playzent_wallet', userWallet);
            console.log("Wallet conectada:", userWallet);
            
            await updateTokenBalance();

        } catch (error) {
            console.error("Error conectando wallet:", error);
            alert("Error conectando: " + error.message + "\\n\\nPor favor abre la extensión de MetaMask y asegúrate de no tener solicitudes pendientes.");
        }
    } else {
        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
        if (isMobile) {
            // Deep link a la app de MetaMask
            const dappUrl = window.location.host + window.location.pathname;
            window.location.href = `https://metamask.app.link/dapp/${dappUrl}`;
        } else {
            alert("¡MetaMask no detectado! Por favor instala la extensión de MetaMask para jugar y ganar recompensas.");
        }
    }
}

async function switchToPolygon() {
    try {
        await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: '0x13882' }], // 80002 Amoy
        });
    } catch (switchError) {
        if (switchError.code === 4902) {
            await window.ethereum.request({
                method: 'wallet_addEthereumChain',
                params: [{
                    chainId: '0x13882',
                    chainName: 'Polygon Amoy Testnet',
                    nativeCurrency: { name: 'MATIC', symbol: 'MATIC', decimals: 18 },
                    rpcUrls: ['https://rpc-amoy.polygon.technology/'],
                    blockExplorerUrls: ['https://amoy.polygonscan.com/']
                }]
            });
        }
    }
}

async function updateTokenBalance() {
    if (!playzentContract || !userWallet) return;
    try {
        const balance = await playzentContract.gameTokens(userWallet);
        const tokens = balance.toNumber();
        window.playzentTokens = tokens; // Expose globally for the game
        window.playzentWallet = userWallet;
        
        // Actualizar UI del boton de jugar/comprar en el index
        const btnsMission = document.querySelectorAll('.btn-mission, #btn-mission');
        const btnsBuy = document.querySelectorAll('.btn-buy-tokens, #btn-buy-tokens');
        
        if (tokens > 0) {
            btnsBuy.forEach(btn => btn.classList.add('hidden'));
            btnsMission.forEach(btn => {
                btn.classList.remove('hidden');
                btn.innerHTML = `INICIAR MISIÓN (${tokens} FICHAS)`;
            });
            document.querySelectorAll('.btn-dashboard').forEach(btn => btn.classList.remove('hidden'));
        } else {
            btnsMission.forEach(btn => btn.classList.add('hidden'));
            btnsBuy.forEach(btn => btn.classList.remove('hidden'));
        }
        
        // Actualizar HUD del juego si existe
        const hudTokenBalance = document.getElementById('hud-token-balance');
        if (hudTokenBalance) {
            hudTokenBalance.innerText = tokens;
        }
    } catch (error) {
        console.error("Error leyendo balance de fichas:", error);
    }
}

async function buyTokensUI() {
    if (!signer) {
        alert("Primero conecta tu billetera.");
        return;
    }
    
    try {
        const btnsBuy = document.querySelectorAll('.btn-buy-tokens, #btn-buy-tokens');
        btnsBuy.forEach(btn => {
            btn.innerHTML = "⏳ APROBANDO USDC...";
            btn.disabled = true;
        });

        // 1. Aprobar 2 USDC (con 6 decimales)
        const costStr = "2000000"; // 2 * 10^6
        
        // Check allowance first
        const allowance = await usdcContract.allowance(userWallet, PLAYZENT_CONTRACT_ADDRESS);
        if (allowance.lt(ethers.BigNumber.from(costStr))) {
            const approveTx = await usdcContract.approve(PLAYZENT_CONTRACT_ADDRESS, costStr);
            await approveTx.wait();
        }

        btnsBuy.forEach(btn => {
            btn.innerHTML = "⏳ COMPRANDO...";
        });

        // 2. Comprar Fichas
        const tx = await playzentContract.buyGameTokens(20);
        await tx.wait();

        alert("¡Compra exitosa! Tienes 20 fichas para jugar.");
        await updateTokenBalance();

    } catch (error) {
        console.error("Error comprando:", error);
        alert("Error exacto: " + (error.message || error) + "\\n\\nCausa probable: Saldo MATIC insuficiente para el gas, o rechazaste la transacción.");
        const btnsBuy = document.querySelectorAll('.btn-buy-tokens, #btn-buy-tokens');
        btnsBuy.forEach(btn => {
            btn.innerHTML = "COMPRAR 20 FICHAS (2 USDC)";
            btn.disabled = false;
        });
    }
}

window.addEventListener('DOMContentLoaded', () => {
    const savedWallet = localStorage.getItem('playzent_wallet');
    if (savedWallet && typeof window.ethereum !== 'undefined') {
        connectWallet(); // Auto-conectar
    } else {
        const connectBtns = document.querySelectorAll('.btn-connect-wallet, #btn-connect-wallet');
        connectBtns.forEach(btn => btn.addEventListener('click', connectWallet));
    }
});

// Funcion invocada al terminar el juego (Game Over) para validar puntaje
async function validateAndSubmitScore(score, actionLog) {
    if (!userWallet) {
        console.warn("No hay wallet conectada. El puntaje no se subirá.");
        return;
    }

    console.log("Guardando puntaje en Supabase...");
    if (typeof window.saveScoreToDB === 'function') {
        // En una app real, aqui llamarias a un backend seguro.
        // Por ahora lo guardamos directo a Supabase.
        await window.saveScoreToDB(userWallet, score, true);
        alert(`¡Puntaje de ${score} guardado en el Leaderboard Global!`);
    }
}

window.validateAndSubmitScore = validateAndSubmitScore;
window.buyTokensUI = buyTokensUI;
