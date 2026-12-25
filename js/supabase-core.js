// Configuración de Supabase
const SUPABASE_URL = 'https://llkaqeltmvczrjzqscpq.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_FywX776A1g2zLCb04YOdaw_6-QO89Y9';

// Inicializar el cliente (asumiendo que supabase-js está cargado desde un CDN)
const supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

window.playzentDB = supabase;

console.log("🟢 Supabase DB inicializada.");

// Función para guardar el puntaje al terminar la partida
async function saveScoreToDB(wallet, score, isValid = false) {
    if (!wallet) return;
    
    try {
        // 1. Asegurarse que el usuario existe en la tabla users
        const { data: user, error: userError } = await supabase
            .from('users')
            .upsert({ 
                wallet_address: wallet,
                last_login: new Date().toISOString()
            }, { onConflict: 'wallet_address' });

        if (userError) throw userError;

        // 2. Guardar en el historial de partidas
        const { error: historyError } = await supabase
            .from('games_history')
            .insert({
                wallet_address: wallet,
                score: score,
                is_valid: isValid
            });

        if (historyError) throw historyError;

        console.log(`✅ Puntaje (${score}) guardado en Supabase para ${wallet}`);

    } catch (error) {
        console.error("❌ Error guardando puntaje en Supabase:", error.message);
    }
}

window.saveScoreToDB = saveScoreToDB;
