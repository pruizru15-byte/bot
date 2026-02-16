const { chromium } = require('playwright');
const readline = require('readline');

const FORM_URL = 'https://forms.gle/RSTUzMgNRrdPTqL49';

// --- Helpers de plan10.js ---
function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

function weightedPick(items, weights) {
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < items.length; i++) {
        r -= weights[i];
        if (r <= 0) return items[i];
    }
    return items[items.length - 1];
}

function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function buildCategoryBag(total, pctLow, pctHigh) {
    // pctLow, pctHigh son enteros 0-100
    const valLow = pctLow / 100;
    const valHigh = pctHigh / 100;

    const lowN = Math.round(total * valLow);
    const highN = Math.round(total * valHigh);
    const anyN = total - lowN - highN;

    console.log(`Plan: Total=${total} Preguntas -> LOW=${lowN} HIGH=${highN} ANY=${anyN}`);

    return shuffle([
        ...Array(lowN).fill('LOW'),
        ...Array(highN).fill('HIGH'),
        ...Array(Math.max(0, anyN)).fill('ANY'),
    ]);
}

function categoryToValue(cat) {
    if (cat === 'LOW') return pickRandom([1, 2]);
    if (cat === 'HIGH') return pickRandom([3, 4, 5]);
    // ANY: random entre 2 y 5 (según plan10.js)
    return pickRandom([2, 3, 4, 5]);
}

const label = { 1: 'Nunca', 2: 'Casi nunca', 3: 'A veces', 4: 'Casi siempre', 5: 'Siempre' };

// --- Helpers de combinaciones.js para Siglas únicas ---
function makeSiglasPool1000() {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    const set = new Set();
    while (set.size < 1000) {
        const a = letters[Math.floor(Math.random() * letters.length)];
        const b = letters[Math.floor(Math.random() * letters.length)];
        const c = letters[Math.floor(Math.random() * letters.length)];
        set.add(`${a}.${b}.${c}.`);
    }
    return Array.from(set);
}

const siglasPool = makeSiglasPool1000();
let siglasIdx = 0;

function nextSiglaNoRepeat() {
    if (siglasIdx === 0) {
        // Baraja inicial
        for (let i = siglasPool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [siglasPool[i], siglasPool[j]] = [siglasPool[j], siglasPool[i]];
        }
    }
    const s = siglasPool[siglasIdx % siglasPool.length];
    siglasIdx++;
    return s;
}

// --- Interfaz de consola (ELIMINADA/REEMPLAZADA) ---
// const rl = readline.createInterface({ ... });

async function runSurvey(config, socket) {
    const { runs, pctLow, pctHigh } = config;

    // Función helper para loguear a consola y socket
    function log(step, msg, type = 'info') {
        const t = new Date().toLocaleTimeString();
        const logMsg = `[${t}] [${step}] ${msg}`;
        console.log(logMsg);
        if (socket) {
            socket.emit('log', { type, message: logMsg });
        }
    }

    const totalRuns = parseInt(runs, 10);
    const pLow = parseInt(pctLow, 10);
    const pHigh = parseInt(pctHigh, 10);

    // 1. Generar el Plan
    log('INIT', `Generando plan para ${totalRuns} envíos (LOW=${pLow}%, HIGH=${pHigh}%, REMAIN=ANY)...`, 'system');
    const totalDecisions = totalRuns * 18;
    const bag = buildCategoryBag(totalDecisions, pLow, pHigh);
    const plan = [];
    let idx = 0;

    for (let send = 1; send <= totalRuns; send++) {
        const cats = bag.slice(idx, idx + 18);
        idx += 18;
        const values = cats.map(categoryToValue);
        plan.push({ send, cats, values });
    }

    log('INIT', 'Plan generado. Iniciando navegador...', 'system');
    const browser = await chromium.launch({ headless: false });
    const page = await browser.newPage();

    try {
        // Loop principal: N envíos
        for (const p of plan) {
            log('LOOP', `--- INICIANDO ENVÍO ${p.send} de ${totalRuns} ---`, 'info');

            // Contar categorías de este envío
            const lowCount = p.cats.filter(c => c === 'LOW').length;
            const highCount = p.cats.filter(c => c === 'HIGH').length;
            const anyCount = p.cats.filter(c => c === 'ANY').length;

            // Emitir progreso
            socket.emit('progress-update', {
                sent: p.send,
                total: totalRuns,
                type: 'RUN_START',
                details: { low: lowCount, high: highCount, any: anyCount }
            });

            // Mapear valores (1-5) a textos
            const textAnswers = p.values.map(v => label[v]);
            // Dividir en 3 bloques de 6
            const block1Answers = textAnswers.slice(0, 6);
            const block2Answers = textAnswers.slice(6, 12);
            const block3Answers = textAnswers.slice(12, 18);

            log('OPEN', `Abriendo URL: ${FORM_URL}`);
            await page.goto(FORM_URL, { waitUntil: 'domcontentloaded' });

            // --- Helpers selectores ---
            const nextButton = page.getByRole('button', { name: /siguiente/i });

            // 1) Radio button: "SI"
            log('STEP1', 'Buscando radio "SI"...');
            const siRadio = page.locator('div[role="radio"][data-value="Sí"]');
            await siRadio.waitFor({ state: 'visible', timeout: 30000 });
            await siRadio.click();

            // 2) Nombre y Apellidos (siglas única)
            const sigla = nextSiglaNoRepeat();
            log('STEP2', `Rellenando siglas: ${sigla}`);
            const siglasInput = page.getByLabel(/Nombre y Apellidos/i);
            await siglasInput.fill(sigla);

            // 3) Fecha y Hora
            const d = new Date();
            const yyyy = d.getFullYear();
            const MM = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            const dateStr = `${yyyy}-${MM}-${dd}`;

            let hours = d.getHours();
            const minutes = String(d.getMinutes()).padStart(2, '0');
            const ampm = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12;
            hours = hours ? hours : 12;
            const strHours = String(hours).padStart(2, '0');

            log('STEP3', `F:${dateStr} H:${strHours}:${minutes} ${ampm} | Sigla: ${sigla}`);

            await page.locator('input[type="date"]').fill(dateStr);
            await page.locator('input[aria-label="Hora"]').fill(strHours);
            await page.locator('input[aria-label="Minuto"]').fill(minutes);

            const ampmDropdown = page.locator('div[aria-label="A. M. o P. M."]');
            if (await ampmDropdown.isVisible()) {
                await ampmDropdown.click();
                await page.locator(`div[role="option"][data-value="${ampm}"]`).click();
            }

            // Navegación
            await nextButton.click();
            await page.waitForTimeout(1000);
            await nextButton.click(); // Instrucciones
            await page.waitForTimeout(1000);

            // Función para responder bloque con respuestas predefinidas
            async function answerBlock(blockName, answers, isLast = false) {
                log('BLOCK', `Bloque: ${blockName}`);

                // Esperar radiogroups
                await page.waitForSelector('[role="radiogroup"]', { state: 'visible', timeout: 10000 });
                const groups = await page.locator('[role="radiogroup"]').all();

                for (let i = 0; i < answers.length; i++) {
                    const ans = answers[i];
                    if (!groups[i]) throw new Error(`Radiogroup ${i} no encontrado en ${blockName}`);
                    // Click opción
                    await groups[i].getByRole('radio', { name: new RegExp(`^${ans}$`, 'i') }).click();
                }

                if (!isLast) {
                    await nextButton.click();
                    await page.waitForTimeout(1500);
                } else {
                    log('NAV', 'Bloque final completado. Preparando envío...');
                }
            }

            // Ejecutar bloques
            await answerBlock('Dimensión 1', block1Answers);
            await answerBlock('Manipulación', block2Answers);
            await answerBlock('Ambigüedad', block3Answers, true);

            // Enviar
            log('SUBMIT', 'Enviando formulario...');
            await page.waitForTimeout(1000);

            // Selector robusto envío
            const submitBtn = page.locator('div[role="button"]:has-text("Enviar"), span:has-text("Enviar")').first();
            if (await submitBtn.isVisible()) {
                await submitBtn.click();
            } else {
                // Fallback
                await page.getByRole('button', { name: /enviar|submit/i }).click();
            }

            log('DONE', `Envío ${p.send} completado. Esperando confirmación...`, 'success');
            await page.waitForTimeout(3000); // Ver "Se ha registrado tu respuesta"
        }

        log('FINAL', `SE COMPLETARON LOS ${totalRuns} ENVÍOS EXITOSAMENTE.`, 'success');
    } catch (e) {
        log('ERROR', e.message, 'error');
        throw e;
    } finally {
        await browser.close();
    }
}

module.exports = { runSurvey };

