// --- Rajoles: les peces de terra hidràulic de la Llar (com les dels pisos vells de Reus). Cada mena de cosa que feu junts té el
// seu dibuix i cada estació els seus colors, així que el terra es pot llegir. Són SVG dibuixats aquí: no cal baixar res.
const T = {calc: '#efe8da', tinta: '#26343c', vi: '#8a3344', mangra: '#b04e34', ocre: '#d79f45', oliva: '#7c8a58', verd: '#2b6a63', blau: '#2f5b7c', cel: '#a9c3c9', rosa: '#cf8c93', groc: '#ecc877'};
// [fons, principal, segon, detall]
export const PALETES = {
	hivern: [T.calc, T.blau, T.cel, T.tinta],
	primavera: [T.calc, T.rosa, T.oliva, T.vi],
	estiu: [T.calc, T.ocre, T.verd, T.mangra],
	tardor: [T.calc, T.mangra, T.groc, T.vi],
	// els tres jocs i les persones
	siono: [T.mangra, T.groc, T.calc, T.vi],
	sobre: [T.vi, T.rosa, T.calc, T.ocre],
	pregunta: [T.verd, T.cel, T.calc, T.tinta],
	// les cartes de «Sí o no»
	fora: [T.verd, T.calc, T.ocre, T.cel],
	fer: ['#9a6231', T.groc, T.calc, T.mangra],
	nit: ['#2c4159', T.groc, T.cel, T.calc],
	mar: [T.blau, T.cel, T.calc, T.groc],
};
const estacio = (dia) => ['hivern', 'hivern', 'primavera', 'primavera', 'primavera', 'estiu', 'estiu', 'estiu', 'tardor', 'tardor', 'tardor', 'hivern'][Number(String(dia).slice(5, 7)) - 1] ?? 'hivern';

// cada dibuix omple un quadrat de 100 i encaixa amb ell mateix pels quatre costats
const gira = (d, extra = '') => [0, 90, 180, 270].map((g) => `<g transform="rotate(${g} 50 50)" ${extra}>${d}</g>`).join('');
const DIBUIXOS = {
	// quatre fulles que surten del centre (els plans)
	flor: ([, a, b, c]) => `${gira(`<path d="M50 50C50 22 28 0 0 0 0 28 22 50 50 50Z" fill="${a}"/><path d="M42 42C40 26 28 14 12 12 14 28 26 40 42 42Z" fill="${b}"/>`)}${gira(`<path d="M50 0 58 14 50 28 42 14Z" fill="${c}"/>`)}<circle cx="50" cy="50" r="7" fill="${c}"/>`,
	// l'estel de vuit puntes (els viatges)
	estel: ([, a, b, c]) => `${gira(`<path d="M0 0H30A30 30 0 0 1 0 30Z" fill="${b}"/><path d="M0 0H15A15 15 0 0 1 0 15Z" fill="${c}"/>`)}<path d="M50 6 61.500 22.300 81 19 77.700 38.500 94 50 77.700 61.500 81 81 61.500 77.700 50 94 38.500 77.700 19 81 22.300 61.500 6 50 22.300 38.500 19 19 38.500 22.300Z" fill="${a}"/><path d="M50 27 57 43 73 50 57 57 50 73 43 57 27 50 43 43Z" fill="${b}"/>`,
	// daus, un dins de l'altre (els projectes)
	daus: ([, a, b, c]) => `<path d="M50 0 100 50 50 100 0 50Z" fill="${a}"/><path d="M50 18 82 50 50 82 18 50Z" fill="${b}"/><path d="M50 33 67 50 50 67 33 50Z" fill="${c}"/>${gira(`<path d="M0 0H24L0 24Z" fill="${c}"/>`)}`,
	// cercles que es tanquen amb la rajola del costat (les preguntes)
	cercles: ([f, a, b, c]) => `${gira(`<path d="M0 0H50A50 50 0 0 1 0 50Z" fill="${a}"/><path d="M0 0H34A34 34 0 0 1 0 34Z" fill="${f}"/><path d="M0 0H18A18 18 0 0 1 0 18Z" fill="${b}"/>`)}<path d="M50 36C52 46 54 48 64 50 54 52 52 54 50 64 48 54 46 52 36 50 46 48 48 46 50 36Z" fill="${c}"/>`,
	// ones de cantó a cantó (els plans que heu fet)
	ones: ([, a, b, c]) => [0, 180].map((g) => `<g transform="rotate(${g} 50 50)"><path d="M0 0H62A62 62 0 0 1 0 62Z" fill="${a}"/><path d="M0 0H44A44 44 0 0 1 0 44Z" fill="${b}"/><path d="M0 0H25A25 25 0 0 1 0 25Z" fill="${c}"/></g>`).join(''),
	// un cor de quatre fulles, tancat com un sobre (les sorpreses)
	llac: ([, a, b, c]) => `<path d="M0 0H100L50 50ZM0 100H100L50 50Z" fill="${a}"/>${gira(`<path d="M50 50C42 34 30 32 30 20A10 10 0 0 1 50 16Z" fill="${b}"/><path d="M50 50C58 34 70 32 70 20A10 10 0 0 0 50 16Z" fill="${b}"/>`)}<circle cx="50" cy="50" r="9" fill="${c}"/>`,
};
const DE_MENA = {viatges: 'estel', plans: 'flor', projectes: 'daus', pregunta: 'cercles', fet: 'ones', sobre: 'llac', siono: 'flor'};

export function rajola(mena, dia, paleta) {
	const p = PALETES[paleta ?? estacio(dia)] ?? PALETES.hivern;
	return `<svg class="rajola" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="100" height="100" fill="${p[0]}"/>${DIBUIXOS[DE_MENA[mena] ?? 'flor'](p)}</svg>`;
}
// la mateixa rajola repetida, com a fons (per a una franja o una carta sencera)
export const fonsRajola = (mena, dia, paleta) => `url("data:image/svg+xml,${encodeURIComponent(rajola(mena, dia, paleta).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" '))}")`;
