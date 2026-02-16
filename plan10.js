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

function pickHighValue() {
    // 3 sale más, 5 sale menos
    return weightedPick([3, 4, 5], [50, 35, 15]);
}

function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function buildCategoryBag(total) {
    const lowN = Math.round(total * 0.30);   // 54
    const highN = Math.round(total * 0.50);  // 90
    const anyN = total - lowN - highN;       // 36

    return shuffle([
        ...Array(lowN).fill('LOW'),
        ...Array(highN).fill('HIGH'),
        ...Array(anyN).fill('ANY'),
    ]);
}
function categoryToValue(cat) {
    if (cat === 'LOW') return pickRandom([1, 2]);
    if (cat === 'HIGH') return pickRandom([3, 4, 5]);
    // ANY pero "random alto" para no subir LOW total:
    return pickRandom([2, 3, 4, 5]);
}


const label = { 1: 'Nunca', 2: 'Casi nunca', 3: 'A veces', 4: 'Casi siempre', 5: 'Siempre' };

const totalDecisions = 10 * 18;
const bag = buildCategoryBag(totalDecisions);

const plan = [];
let idx = 0;

for (let send = 1; send <= 10; send++) {
    const cats = bag.slice(idx, idx + 18);
    idx += 18;
    const values = cats.map(categoryToValue);
    plan.push({ send, cats, values });
}

// ---- Reporte por envío ----
for (const p of plan) {
    const catLow = p.cats.filter(c => c === 'LOW').length;
    const catHigh = p.cats.filter(c => c === 'HIGH').length;
    const catAny = p.cats.filter(c => c === 'ANY').length;

    const valLow = p.values.filter(v => v <= 2).length;
    const valHigh = p.values.filter(v => v >= 3).length;

    console.log(`\nENVÍO ${p.send}`);
    console.log(`  valores: ${p.values.join(', ')}`);
    console.log(`  texto  : ${p.values.map(v => label[v]).join(' | ')}`);
    console.log(`  CATEGORÍAS -> LOW=${catLow} HIGH=${catHigh} ANY=${catAny} (sobre 18)`);
    console.log(`  VALORES    -> LOW(1-2)=${valLow}/18 HIGH(3-5)=${valHigh}/18`);
}

// ---- Resumen global ----
const allCats = plan.flatMap(p => p.cats);
const allVals = plan.flatMap(p => p.values);

const catLowAll = allCats.filter(c => c === 'LOW').length;
const catHighAll = allCats.filter(c => c === 'HIGH').length;
const catAnyAll = allCats.filter(c => c === 'ANY').length;

const valLowAll = allVals.filter(v => v <= 2).length;
const valHighAll = allVals.filter(v => v >= 3).length;

console.log(`\nResumen global (CATEGORÍAS):`);
console.log(`LOW=${catLowAll}/${allCats.length} (${(catLowAll / allCats.length * 100).toFixed(1)}%)`);
console.log(`HIGH=${catHighAll}/${allCats.length} (${(catHighAll / allCats.length * 100).toFixed(1)}%)`);
console.log(`ANY=${catAnyAll}/${allCats.length} (${(catAnyAll / allCats.length * 100).toFixed(1)}%)`);

console.log(`\nResumen global (VALORES):`);
console.log(`LOW(1-2)=${valLowAll}/${allVals.length} (${(valLowAll / allVals.length * 100).toFixed(1)}%)`);
console.log(`HIGH(3-5)=${valHighAll}/${allVals.length} (${(valHighAll / allVals.length * 100).toFixed(1)}%)`);
