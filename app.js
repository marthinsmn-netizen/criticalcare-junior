// --- CONFIGURACIÓN & DATOS ---
const pathologies = [
    { value: '', label: 'Seleccionar Patología...' },
    { value: 'normal', label: 'Pulmón Sano / Post-op', tips: ['VT: 6-8 ml/kg', 'PEEP: 3-5 cmH2O', 'Evitar atelectasias'] },
    { value: 'ards', label: 'SDRA / PARDS', tips: ['VT: 4-6 ml/kg', 'PEEP Alta (Tablas PEEP/FiO2)', 'Permissive Hypercapnia', 'Limitar Pplat < 28-30'] },
    { value: 'obstructive', label: 'Obstructivo (Asma/Bronquiolitis)', tips: ['VT: 6-8 ml/kg', 'TI corto / TE prolongado', 'Vigilar Auto-PEEP', 'FR baja'] },
    { value: 'neuromuscular', label: 'Neuromuscular', tips: ['Soporte total o asistido', 'Vigilar fuerza tusígena', 'VT suficiente para confort'] }
];

// Estado Global
let state = {
    mode: 'ped', // 'ped' o 'neo'
    weight: 0,
    age: 0
};

// --- INICIALIZACIÓN ---
document.addEventListener('DOMContentLoaded', () => {
    initPathologies();
    setupListeners();
});

function initPathologies() {
    const select = document.getElementById('pathology-select');
    pathologies.forEach(p => {
        const option = document.createElement('option');
        option.value = p.value;
        option.textContent = p.label;
        select.appendChild(option);
    });
}

function setupListeners() {
    // Inputs Principales
    document.getElementById('weight').addEventListener('input', (e) => {
        state.weight = parseFloat(e.target.value) || 0;
        calculateAll();
    });

    document.getElementById('age').addEventListener('input', (e) => {
        state.age = parseFloat(e.target.value) || 0;
        calculateAll();
    });

    // Ventilación - Patología
    document.getElementById('pathology-select').addEventListener('change', updatePathologyTips);

    // Mecánica Ventilatoria
    const mechInputs = ['mech-pplat', 'mech-peep', 'mech-pip', 'mech-vt'];
    mechInputs.forEach(id => {
        document.getElementById(id).addEventListener('input', calcMechanics);
    });

    // Índice de Oxigenación
    const oiInputs = ['oi-map', 'oi-fio2', 'oi-pao2'];
    oiInputs.forEach(id => {
        document.getElementById(id).addEventListener('input', calcOI);
    });
}

// --- LÓGICA DE NEGOCIO ---

window.setMode = function(mode) {
    state.mode = mode;
    
    // UI Update
    const btnPed = document.getElementById('mode-ped');
    const btnNeo = document.getElementById('mode-neo');
    const ageGroup = document.getElementById('age-group');

    if (mode === 'ped') {
        btnPed.classList.add('bg-purple-600', 'text-white');
        btnPed.classList.remove('bg-slate-700', 'text-slate-400');
        btnNeo.classList.remove('bg-purple-600', 'text-white');
        btnNeo.classList.add('bg-slate-700', 'text-slate-400');
        ageGroup.style.display = 'block';
    } else {
        btnNeo.classList.add('bg-purple-600', 'text-white');
        btnNeo.classList.remove('bg-slate-700', 'text-slate-400');
        btnPed.classList.remove('bg-purple-600', 'text-white');
        btnPed.classList.add('bg-slate-700', 'text-slate-400');
        ageGroup.style.display = 'none';
    }
    calculateAll();
}

function calculateAll() {
    calcMeds();
    calcSurfactant();
    calcAirway();
    calcVentGoals();
}

// 2. Cálculos de Medicación (PALS)
function calcMeds() {
    const w = state.weight;
    if (w <= 0) {
        setText('dose-epi', '--');
        setText('dose-shock', '--');
        return;
    }
    
    // Adrenalina 1:10000 (0.01 mg/kg) -> 0.1 ml/kg
    const epiVol = (w * 0.1).toFixed(2); 
    // Choque (2 J/kg)
    const shock = Math.round(w * 2);

    setText('dose-epi', epiVol);
    setText('dose-shock', shock);
}

// 3. Surfactante (NUEVO)
function calcSurfactant() {
    const w = state.weight;
    const elLoad = document.getElementById('surf-load');
    const elMaint = document.getElementById('surf-maint');

    if (w <= 0) {
        if(elLoad) elLoad.textContent = '--';
        if(elMaint) elMaint.textContent = '--';
        return;
    }

    // Poractant Alfa (80mg/ml)
    // Carga: 200mg/kg -> 2.5 ml/kg
    const volLoad = (w * 2.5).toFixed(1);
    // Mantenimiento: 100mg/kg -> 1.25 ml/kg
    const volMaint = (w * 1.25).toFixed(1);

    if(elLoad) elLoad.textContent = volLoad;
    if(elMaint) elMaint.textContent = volMaint;
}

// 4. Vía Aérea
function calcAirway() {
    const w = state.weight;
    const age = state.age;
    
    let idUncuffed = '--';
    let idCuffed = '--';
    let depth = '--';

    if (state.mode === 'ped' && age > 0) {
        idUncuffed = (age / 4) + 4;
        idCuffed = (age / 4) + 3.5;
        depth = (idUncuffed * 3).toFixed(1);

    } else if (state.mode === 'neo' && w > 0) {
        if (w < 1) { idUncuffed = '2.5'; idCuffed = 'N/A'; }
        else if (w >= 1 && w <= 2) { idUncuffed = '3.0'; idCuffed = 'N/A'; }
        else { idUncuffed = '3.5'; idCuffed = '3.0'; } // >2kg
        depth = (w + 6).toFixed(1);
    }

    setText('tube-uncuffed', typeof idUncuffed === 'number' ? idUncuffed.toFixed(1) : idUncuffed);
    setText('tube-cuffed', typeof idCuffed === 'number' ? idCuffed.toFixed(1) : idCuffed);
    setText('tube-depth', depth);
}

// 5. Metas Ventilación
function calcVentGoals() {
    const w = state.weight;
    if (w <= 0) {
        setText('vt-4', '--');
        setText('vt-6', '--');
        setText('vt-8', '--');
        return;
    }
    setText('vt-4', Math.round(w * 4) + ' ml');
    setText('vt-6', Math.round(w * 6) + ' ml');
    setText('vt-8', Math.round(w * 8) + ' ml');
}

function updatePathologyTips() {
    const val = document.getElementById('pathology-select').value;
    const container = document.getElementById('pathology-tips');
    const list = document.getElementById('tips-list');
    list.innerHTML = '';
    
    if (!val) {
        container.classList.add('hidden');
        return;
    }
    const path = pathologies.find(p => p.value === val);
    if (path && path.tips) {
        container.classList.remove('hidden');
        path.tips.forEach(tip => {
            const li = document.createElement('li');
            li.textContent = tip;
            list.appendChild(li);
        });
    }
}

// 6. Mecánica
function calcMechanics() {
    const pplat = parseFloat(document.getElementById('mech-pplat').value);
    const peep = parseFloat(document.getElementById('mech-peep').value);
    const vt = parseFloat(document.getElementById('mech-vt').value);

    if (!isNaN(pplat) && !isNaN(peep)) {
        const dp = pplat - peep;
        setText('res-dp', dp + ' cmH2O');
        
        if (!isNaN(vt) && dp > 0) {
            const cstat = (vt / dp).toFixed(1);
            setText('res-cstat', cstat + ' ml/cmH2O');
        } else {
            setText('res-cstat', '--');
        }
    } else {
        setText('res-dp', '--');
        setText('res-cstat', '--');
    }
}

// 7. Índice de Oxigenación
function calcOI() {
    const map = parseFloat(document.getElementById('oi-map').value);
    const fio2 = parseFloat(document.getElementById('oi-fio2').value);
    const pao2 = parseFloat(document.getElementById('oi-pao2').value);
    
    const resultDiv = document.getElementById('oi-result');
    const alertDiv = document.getElementById('oi-alert');

    if (!isNaN(map) && !isNaN(fio2) && !isNaN(pao2) && pao2 > 0) {
        const io = (map * fio2 * 100) / pao2;
        resultDiv.textContent = io.toFixed(1);

        if (io < 4) {
            alertDiv.textContent = "Sin criterio PARDS";
            alertDiv.className = "text-xs font-bold text-green-400";
        } else if (io >= 4 && io < 8) {
            alertDiv.textContent = "PARDS Leve";
            alertDiv.className = "text-xs font-bold text-yellow-400";
        } else if (io >= 8 && io < 16) {
            alertDiv.textContent = "PARDS Moderado";
            alertDiv.className = "text-xs font-bold text-orange-400";
        } else {
            alertDiv.textContent = "PARDS Severo";
            alertDiv.className = "text-xs font-bold text-red-500 animate-pulse";
        }
    } else {
        resultDiv.textContent = "--";
        alertDiv.textContent = "Esperando datos...";
        alertDiv.className = "text-xs font-bold text-slate-500";
    }
}

// 8. GENERADOR DE REPORTE (SMART HANDOVER)
window.generateReport = function() {
    if (state.weight === 0) {
        showToast("⚠️ Ingrese datos del paciente primero");
        return;
    }

    const today = new Date();
    const time = today.getHours() + ":" + String(today.getMinutes()).padStart(2, '0');
    
    // Recolectar datos
    const tubeStr = document.getElementById('tube-uncuffed').textContent;
    const depthStr = document.getElementById('tube-depth').textContent;
    const epiStr = document.getElementById('dose-epi').textContent;
    const dpStr = document.getElementById('res-dp').textContent;
    const cstatStr = document.getElementById('res-cstat').textContent;
    const ioStr = document.getElementById('oi-result').textContent;
    const ioAlert = document.getElementById('oi-alert').textContent;
    const surfLoad = document.getElementById('surf-load').textContent;

    let report = `📋 *CriticalCare Report* (${time})\n`;
    report += `👤 *Pte:* ${state.weight}kg | ${state.mode === 'ped' ? 'Pediatría' : 'Neo'}\n`;
    if(state.mode === 'ped' && state.age > 0) report += `🎂 *Edad:* ${state.age} años\n`;
    report += `-----------------------------\n`;
    
    // Vía Aérea
    report += `🌬 *Vía Aérea:*\n`;
    report += `• TET ID: #${tubeStr} (s/b)\n`;
    report += `• Profundidad: ${depthStr} cm\n`;

    // Drogas / Surfactante
    report += `💊 *Drogas & Meds:*\n`;
    report += `• Adrenalina (PALS): ${epiStr} ml\n`;
    if(state.weight > 0) {
        report += `• Surfactante (Carga): ${surfLoad} ml\n`;
    }

    // Mecánica (Solo si hay datos)
    if (dpStr !== '--') {
        report += `📊 *Mecánica Vent:*\n`;
        report += `• Driving Press: ${dpStr}\n`;
        report += `• C. Estática: ${cstatStr}\n`;
    }

    // IO (Solo si hay datos)
    if (ioStr !== '--') {
        report += `📉 *Oxigenación:*\n`;
        report += `• IO: ${ioStr} (${ioAlert})\n`;
    }

    // Copiar al clipboard
    navigator.clipboard.writeText(report).then(() => {
        showToast("📋 Reporte copiado al portapapeles");
    }).catch(err => {
        showToast("❌ Error al copiar");
        console.error('Error copying text: ', err);
    });
}

// Utility: Toast Function
function showToast(message) {
    const x = document.getElementById("toast");
    x.textContent = message;
    x.className = "show";
    setTimeout(function(){ x.className = x.className.replace("show", ""); }, 3000);
}

// Utility: Set Text
function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
}