function makeSiglasPool1000() {
    const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
    const set = new Set();

    while (set.size < 1000) {
        const a = letters[Math.floor(Math.random() * letters.length)];
        const b = letters[Math.floor(Math.random() * letters.length)];
        const c = letters[Math.floor(Math.random() * letters.length)];
        set.add(`${a}.${b}.${c}.`); // formato: A.B.C.
    }

    return Array.from(set);
}

const siglasPool = makeSiglasPool1000();
let siglasIdx = 0;

function nextSiglaNoRepeat() {
    // Baraja una vez al inicio para que salgan “mezcladas”
    if (siglasIdx === 0) {
        for (let i = siglasPool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [siglasPool[i], siglasPool[j]] = [siglasPool[j], siglasPool[i]];
        }
    }
    const s = siglasPool[siglasIdx % siglasPool.length];
    siglasIdx++;
    return s;
}
