// Quan tots dos mòbils han canviat la mateixa cosa abans de saber res l'un de l'altre: ajuntar-ho sense perdre res.
// `base` és com era abans que hi toqués ningú; `meu` i `seu`, com ha quedat a cada mòbil. El que només ha canviat un, es queda
// amb el canvi; el que han canviat tots dos (l'hora d'un pla), mana l'últim; de les llistes (fotos, respostes) hi van totes.
// Les proves són a proves/prova_dos_mobils.mjs.
const esObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
export const igual = (a, b) => {
	if (a === b) return true;
	if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => igual(x, b[i]));
	if (!esObj(a) || !esObj(b)) return false;
	const k = new Set([...Object.keys(a), ...Object.keys(b)]);
	return [...k].every((x) => igual(a[x], b[x]));
};
// què fa que un element d'una llista sigui "el mateix": l'id (fotos) o qui i quan (respostes); un text, el text mateix
const clau = (x) => (typeof x === 'string' ? x : esObj(x) ? (x.id ?? (x.qui && x.quan ? `${x.qui}|${x.quan}` : JSON.stringify(x))) : null);

function llistes(base, meu, seu, meuDarrer) {
	const [b, m, s] = [base ?? [], meu, seu].map((l) => new Map(l.map((x) => [clau(x), x])));
	// amb números (coordenades) o coses repetides no se sap què és què: mana l'últim
	if ([b, m, s].some((x) => x.has(null)) || m.size !== meu.length || s.size !== seu.length) return meuDarrer ? meu : seu;
	const fora = [];
	for (const k of new Set([...s.keys(), ...m.keys()])) {
		if (b.has(k) && !(m.has(k) && s.has(k))) continue; // un dels dos l'ha tret
		fora.push(m.has(k) && s.has(k) ? valor(b.get(k), m.get(k), s.get(k), meuDarrer) : (s.get(k) ?? m.get(k)));
	}
	return fora;
}
function valor(b, m, s, meuDarrer) {
	if (igual(m, s) || igual(s, b)) return m;
	if (igual(m, b)) return s;
	if (Array.isArray(m) && Array.isArray(s)) return llistes(Array.isArray(b) ? b : [], m, s, meuDarrer);
	if (esObj(m) && esObj(s)) return camps(esObj(b) ? b : {}, m, s, meuDarrer);
	return meuDarrer ? m : s;
}
function camps(b, m, s, meuDarrer) {
	const fora = {};
	for (const k of new Set([...Object.keys(s), ...Object.keys(m)])) {
		const v = valor(b[k], m[k], s[k], meuDarrer);
		if (v !== undefined) fora[k] = v;
	}
	return fora;
}
export function barrejar(base, meu, seu, meuDarrer) {
	const darrer = meuDarrer ? meu : seu;
	// sense saber com era abans (o si un l'ha esborrat i l'altre l'ha canviat), mana l'últim sencer
	if (base === undefined || (!!meu.esborrat !== !!seu.esborrat && !igual(meu, base) && !igual(seu, base))) return darrer;
	const fora = camps(base ?? {}, meu, seu, meuDarrer);
	// un dia i el seu final van junts: si barrejats no lliguen, els de l'últim
	if (fora.fins && ((fora.dia && fora.fins < fora.dia) || (fora.des && fora.fins < fora.des))) for (const k of ['dia', 'des', 'fins']) if (k in darrer) fora[k] = darrer[k];
	// racions de la nevera: si cadascú se n'ha menjat una, en falten dues
	if (base && [base, meu, seu].every((x) => typeof x.racions === 'number') && meu.racions !== base.racions && seu.racions !== base.racions) {
		fora.racions = Math.max(0, meu.racions + seu.racions - base.racions);
		fora.acabat = fora.racions <= 0;
	}
	return fora;
}
