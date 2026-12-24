// La Llar: la llista de la compra de l'Arnau i la Núria, els menús i el receptari. JS pla, sense llibreries.
// Cada cosa (un producte, una recepta, un àpat) és una fila xifrada amb el codi de casa (PBKDF2 + AES-GCM): es desa
// primer al mòbil i, si hi ha Supabase (config.js), s'hi puja i se'n baixa el que ha posat l'altre. Sense connexió,
// tot es queda al mòbil i s'envia quan torna.
import {SUPABASE} from './config.js';
import {barrejar} from './barreja.js';
import {crearRecords} from './records.js';
import {crearJunts} from './junts.js';
import {crearCasa} from './casa.js';
import {icona, dibuix} from './icones.js';
import {rajola, fonsRajola} from './rajoles.js';

const PERSONES = ['Arnau', 'Núria'];
const ITERACIONS = 150000;
const CADA = 12000; // cada quant es mira si l'altre ha canviat res (amb la pantalla oberta)

// --- guardar al mòbil (pot fallar en navegació privada: llavors funciona, però no ho recorda) ---
const guardat = {
	llegir(k, d) {
		try {
			const v = localStorage.getItem(k);
			return v == null ? d : JSON.parse(v);
		} catch {
			return d;
		}
	},
	posar(k, v) {
		try {
			localStorage.setItem(k, JSON.stringify(v));
		} catch {}
	},
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
// les franges d'un pla sense hora ("pel matí")
const FRANGES = {mati: 'pel matí', tarda: 'a la tarda', nit: 'a la nit'};
const nouId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const ara = () => new Date().toISOString();
const normal = (s) =>
	String(s ?? '')
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
const majuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// --- els tipus de producte, en l'ordre d'un súper. Les paraules, en català i en castellà ---
const CATEGORIES = [
	['fruita', 'Fruita i verdura', '🥬', 'fruita, fruta, poma, manzana, pera, platan, platano, banana, taronja, naranja, mandarina, llimona, limon, maduixa, fresa, raim, uva, kiwi, pinya, pina, melo, melon, sindria, sandia, preseg, melocoton, enciam, lechuga, tomaquet, tomate, ceba, cebolla, all, ajo, pastanaga, zanahoria, patata, carbassa, calabaza, carbasso, calabacin, alberginia, berenjena, pebrot, pimiento, cogombre, pepino, espinac, espinaca, broquil, brocoli, coliflor, col, mongeta tendra, judia verde, porro, puerro, bolet, champinon, xampinyo, alvocat, aguacate, api, apio, julivert, perejil, alfabrega, albahaca, rucula, canonges, verdura, amanida, ensalada, gingebre, jengibre'],
	['carn', 'Carn i peix', '🥩', 'carn, carne, pollastre, pollo, pit de pollastre, pechuga, cuixa, muslo, vedella, ternera, porc, cerdo, xai, cordero, conill, conejo, hamburguesa, salsitxa, salchicha, botifarra, butifarra, carn picada, carne picada, llom, lomo, costella, costilla, peix, pescado, salmo, salmon, lluc, merluza, bacalla, bacalao, gamba, gambas, llagosti, langostino, calamar, sepia, musclo, mejillon, rap, rape, dorada, llobarro, lubina'],
	['lactics', 'Làctics i ous', '🥛', 'llet, leche, iogurt, yogur, formatge, queso, formatge ratllat, queso rallado, mantega, mantequilla, nata, ous, huevos, ou, huevo, mato, kefir'],
	['embotit', 'Embotit', '🥓', 'pernil, jamon, fuet, llonganissa, salchichon, xorico, chorizo, gall dindi, pavo, bacon, baco, mortadel·la, mortadela, embotit, embutido'],
	['forn', 'Forn', '🥖', 'pa, pan, barra de pa, baguette, pa de motlle, pan de molde, croissant, brioix, bolleria, magdalena, magdalenes, torrades, tostadas'],
	['rebost', 'Rebost', '🥫', 'arros, arroz, pasta, macarrons, macarrones, espaguetis, fideus, fideos, llenties, lentejas, cigrons, garbanzos, mongetes, alubias, farina, harina, sucre, azucar, sal, oli, aceite, vinagre, tomaquet fregit, tomate frito, tonyina en conserva, tonyina, atun, conserva, cafe, cacau, cola cao, xocolata, chocolate, cereals, cereales, muesli, galeta, galetes, galletas, mel, miel, melmelada, mermelada, especies, especias, pebre, pimienta, pebre vermell, pimenton, brou, caldo, fruits secs, frutos secos, nous, nueces, ametlles, almendras, salsa, ketchup, maionesa, mayonesa, mostassa, mostaza, patates xips, patatas fritas, olives, aceitunas'],
	['begudes', 'Begudes', '🧃', 'aigua, agua, cervesa, cerveza, vi, vino, suc, zumo, refresc, refresco, coca-cola, fanta, aquarius'],
	['congelats', 'Congelats', '🧊', 'congelat, congelados, congelado, gelat, helado, pizza, croquetes, croquetas'],
	['neteja', 'Neteja i casa', '🧽', 'paper de cuina, papel de cocina, paper higienic, papel higienico, detergent, detergente, suavitzant, suavizante, lleixiu, lejia, fregall, estropajo, bosses, bolsas, bosses d escombraries, bolsas de basura, rentaplats, lavavajillas, sabo de plats, tovalloletes, toallitas, paper d alumini, papel de aluminio, paper film, esponja, netejador, limpiador'],
	['higiene', 'Higiene', '🧴', 'xampu, champu, gel de dutxa, gel de ducha, gel, pasta de dents, pasta de dientes, raspall de dents, cepillo, desodorant, desodorante, compreses, compresas, tampons, tampones, crema solar, maquinetes, cuchillas, cotonets, bastoncillos'],
	['altres', 'Altres', '🛒', ''],
];
const PARAULES = CATEGORIES.map(([id, , , p]) => [id, p.split(',').map(normal).filter((x) => x.length > 1)]);
function categoria(nom) {
	const n = ` ${normal(nom).replace(/['’]/g, ' ')} `;
	// guanya la paraula més llarga que hi surti sencera ("tomate frito" és rebost, "tomate" és fruita)
	let millor = ['altres', 0];
	for (const [id, ps] of PARAULES) for (const p of ps) if (p.length > millor[1] && new RegExp(`[ ]${p}(s|es)?[ ]`).test(n)) millor = [id, p.length];
	return millor[0];
}

// --- els productes de sempre, amb la seva icona (per afegir-los d'un toc) ---
// [tipus, [nom, icona, altres maneres de dir-ho (castellà, singular...)]]
const PRODUCTES = [
	['fruita', [['Plàtans', '🍌', 'platan, platano, banana'], ['Pomes', '🍎', 'poma, manzana'], ['Taronges', '🍊', 'taronja, naranja'], ['Mandarines', '🍊', 'mandarina'], ['Llimones', '🍋', 'llimona, limon'], ['Maduixes', '🍓', 'maduixa, fresa'], ['Raïm', '🍇', 'uva'], ['Préssecs', '🍑', 'preseg, melocoton'], ['Síndria', '🍉', 'sandia'], ['Meló', '🍈', 'melo, melon'], ['Tomàquets', '🍅', 'tomaquet, tomate'], ['Enciam', '🥬', 'lechuga'], ['Espinacs', '🥬', 'espinac, espinacas'], ['Cebes', '🧅', 'ceba, cebolla'], ['Alls', '🧄', 'all, ajo, gra d all, dent d all'], ['Patates', '🥔', 'patata'], ['Pastanagues', '🥕', 'pastanaga, zanahoria'], ['Pebrots', '🫑', 'pebrot, pimiento, pebrot vermell, pebrot verd'], ['Cogombre', '🥒', 'pepino'], ['Carbassó', '🥒', 'carbasso, calabacin'], ['Carbassa', '🎃', 'calabaza'], ['Porros', '🥬', 'porro, puerro'], ['Bròquil', '🥦', 'brocoli'], ['Coliflor', '🥦', ''], ['Alvocat', '🥑', 'aguacate'], ['Bolets', '🍄', 'bolet, champinon, champinones, xampinyons'], ['Blat de moro', '🌽', 'maiz'], ['Albergínia', '🍆', 'alberginies, berenjena']]],
	['carn', [['Pollastre', '🍗', 'pollo, pit de pollastre, pechuga, cuixes de pollastre'], ['Carn picada', '🥩', 'carne picada'], ['Bistecs', '🥩', 'bistec, filet, filete'], ['Llom', '🥩', 'lomo, llom de porc'], ['Hamburgueses', '🍔', 'hamburguesa'], ['Steak tartar', '🥩', 'steak tartar marinat, tartar'], ['Salsitxes', '🌭', 'salsitxa, salchicha'], ['Botifarra', '🌭', 'botifarres, butifarra'], ['Salmó', '🐟', 'salmon'], ['Lluç', '🐟', 'lluc, merluza'], ['Bacallà', '🐟', 'bacalla, bacalao'], ['Gambes', '🦐', 'gamba, gambas, llagostins'], ['Calamars', '🦑', 'calamar, sepia']]],
	['lactics', [['Llet', '🥛', 'leche'], ['Ous', '🥚', 'ou, huevo, huevos'], ['Iogurts', '🍦', 'iogurt, yogur, yogures'], ['Formatge', '🧀', 'queso'], ['Formatge ratllat', '🧀', 'queso rallado, parmesa, parmesano'], ['Mozzarella', '🧀', 'mozarella'], ['Burrata', '🧀', 'burrates'], ['Grana padano', '🧀', 'parmigiano reggiano, parmigiano, grana padano o parmigiano reggiano'], ['Mantega', '🧈', 'mantequilla'], ['Nata', '🥛', 'nata per cuinar'], ['Beixamel', '🥛', 'bechamel']]],
	['embotit', [['Pernil salat', '🍖', 'pernil, jamon, jamon serrano'], ['Pernil dolç', '🍖', 'jamon york, jamon cocido'], ['Fuet', '🥓', 'llonganissa, salchichon'], ['Xoriço', '🌭', 'xorico, chorizo'], ['Gall dindi', '🦃', 'pavo'], ['Bacon', '🥓', 'baco, beicon'], ['Pernilet', '🍖', 'daus de pernil, taquitos de jamon, pernil a daus']]],
	['forn', [['Pa', '🥖', 'pan, barra de pa'], ['Pa de motlle', '🍞', 'pan de molde'], ['Pa d’hamburguesa', '🍔', 'pa d hamburguesa, pan de hamburguesa'], ['Tortites', '🌮', 'tortites de blat, tortillas de trigo, wraps'], ['Croissants', '🥐', 'croissant'], ['Magdalenes', '🧁', 'magdalena'], ['Torrades', '🍞', 'tostadas']]],
	['rebost', [['Arròs', '🍚', 'arroz'], ['Pasta', '🍝', ''], ['Macarrons', '🍝', 'macarrones'], ['Espaguetis', '🍝', 'spaghetti'], ['Fideus', '🍜', 'fideos'], ['Plaques de lasanya', '🍝', 'lasanya, lasaña'], ['Oli', '🫒', 'aceite, oli d oliva'], ['Tomàquet fregit', '🥫', 'tomate frito'], ['Tomàquet triturat', '🥫', 'tomate triturado'], ['Tonyina', '🐟', 'atun, tonyina en conserva'], ['Llenties', '🫘', 'llentia, lentejas'], ['Cigrons', '🫘', 'garbanzos'], ['Mongetes', '🫘', 'mongeta, alubias, judias, fesols'], ['Brou', '🍲', 'caldo, brou de pollastre'], ['Pesto', '🌿', ''], ['Sal', '🧂', ''], ['Pebre', '🧂', 'pebre negre, pimienta'], ['Pebre vermell', '🌶️', 'pimenton, paprika'], ['Orenga', '🌿', 'oregano'], ['Julivert', '🌿', 'perejil'], ['Curri', '🍛', 'curry'], ['Comí', '🌿', 'comino'], ['Vinagre', '🍶', ''], ['Farina', '🌾', 'harina'], ['Sucre', '🍬', 'azucar'], ['Cafè', '☕', 'cafe'], ['Cereals', '🥣', 'cereales, muesli'], ['Galetes', '🍪', 'galleta, galletas'], ['Xocolata', '🍫', 'chocolate, cacau, cola cao'], ['Mel', '🍯', 'miel'], ['Olives', '🫒', 'aceitunas'], ['Patates xips', '🥔', 'patatas fritas']]],
	['begudes', [['Aigua', '💧', 'agua'], ['Cervesa', '🍺', 'cerveza'], ['Vi', '🍷', 'vino'], ['Suc', '🧃', 'zumo'], ['Refrescos', '🥤', 'refresc, coca-cola, fanta']]],
	['congelats', [['Pizza', '🍕', ''], ['Gelat', '🍨', 'helado'], ['Croquetes', '🧆', 'croquetas'], ['Gyozas', '🥟', 'gyoza, gioses, empanadillas japonesas'], ['Verdura congelada', '🧊', 'congelats']]],
	['neteja', [['Paper de cuina', '🧻', 'papel de cocina'], ['Paper higiènic', '🧻', 'papel higienico'], ['Detergent', '🫧', 'detergente, suavitzant'], ['Rentaplats', '🍽️', 'lavavajillas, sabo de plats'], ['Bosses d’escombraries', '🗑️', 'bolsas de basura'], ['Esponges', '🧽', 'fregall, estropajo, esponja'], ['Lleixiu', '🧪', 'lejia, netejador']]],
	['higiene', [['Xampú', '🧴', 'champu'], ['Gel de dutxa', '🧼', 'gel de ducha, sabo'], ['Pasta de dents', '🪥', 'pasta de dientes, raspall de dents'], ['Desodorant', '🧴', 'desodorante']]],
];
// cada manera de dir un producte → la seva icona
const ICONA_DE = [];
for (const [, ps] of PRODUCTES)
	for (const [nom, ic, alt] of ps)
		for (const p of [nom, ...alt.split(',')].map((x) => normal(x).replace(/['’]/g, ' ')).filter(Boolean)) ICONA_DE.push([p, ic]);
ICONA_DE.sort((a, b) => b[0].length - a[0].length);
const EMOJI_CAT = Object.fromEntries(CATEGORIES.map(([id, , e]) => [id, e]));
function iconaDe(nom, cat) {
	const n = ` ${normal(nom).replace(/['’]/g, ' ')} `;
	for (const [p, ic] of ICONA_DE) if (new RegExp(`[ ]${p}(s|es)?[ ]`).test(n)) return ic;
	return EMOJI_CAT[cat ?? categoria(nom)] ?? '🛒';
}
// a la pantalla, la icona de línia del producte (l'emoji només s'envia pel WhatsApp)
const dib = (nom, cat, mida = 20) => dibuix(iconaDe(nom, cat), mida);
const CAT_DE = {};
for (const [cat, ps] of PRODUCTES) for (const [nom, , alt] of ps) for (const p of [nom, ...alt.split(',')].map(normal).filter(Boolean)) CAT_DE[p] = cat;
// el mateix producte dit de maneres diferents ("Ceba" i "Cebes", "leche" i "Llet") compta com un de sol
const NOM_DE = {};
for (const [, ps] of PRODUCTES) for (const [nom, , alt] of ps) for (const p of [nom, ...alt.split(',')].map(normal).filter(Boolean)) NOM_DE[p] ??= normal(nom);
const canon = (nom) => NOM_DE[normal(nom)] ?? normal(nom);
// el nom bonic de cada producte ("ou" → "Ous"); si no és al catàleg, tal com s'ha escrit
const BONIC_DE = {};
for (const [, ps] of PRODUCTES) for (const [nom, , alt] of ps) for (const p of [nom, ...alt.split(',')].map(normal).filter(Boolean)) BONIC_DE[p] ??= nom;
// (també en plural o singular: "carbassons" → "Carbassó", "pebrot" → "Pebrots")
const formesDe = (n) => [n, n.replace(/ons$/, 'o'), n.replace(/es$/, ''), n.replace(/s$/, ''), n.replace(/ns$/, 'n')];
const nomProducte = (t) => formesDe(normal(t)).map((x) => BONIC_DE[x]).find(Boolean) ?? majuscula(String(t).trim());
const catDe = (nom) => CAT_DE[normal(nom)] ?? categoria(nom);

// un missatge de WhatsApp ("llet, ous i pa") o una llista: una cosa per tros
function trossos(text) {
	return String(text ?? '')
		.split(/\r?\n/)
		.map((l) =>
			l
				.replace(/\[[^\]]*\]/g, ' ') // [12/11 10:32]
				.replace(/^\d{1,2}[/:.]\d{1,2}.{0,20}? - [^:]{1,30}:\s*/, '')
				.replace(/^\s*[A-ZÀ-Úa-zà-ú][\wÀ-ú ]{0,20}:\s+/, '') // "Núria: "
				.replace(/\d{1,2}:\d{2}/g, ' '),
		)
		.join(',')
		.split(/,|;|\s+i\s+|\s+y\s+|\s+\+\s+/)
		.map((t) =>
			t
				.replace(/^[\s\-*•·]+/, '')
				// el que es diu abans de la cosa: "compra llet", "falta una mica de pa", "hay que comprar huevos"
				.replace(/^(?:(?:hi ha que|hay que|cal|has de|pots|puedes|podries|recorda(?:'t)? de|acuerdate de)\s+)?(?:compra(?:r|'m)?|agafa(?:r)?|porta(?:r)?|pilla(?:r)?|coge(?:r)?|trae(?:r)?|falta(?:n|en)?|necessitem|necesitamos|ens falta|nos falta)\s+/i, '')
				.replace(/^(?:una mica de|un poco de|algo de|unes|uns|una|un|unas|unos|el|la|les|els|los|las|de|d')\s*/i, '')
				.replace(/[.!?\s]+$/, '')
				.trim(),
		)
		.flatMap(partirDictat)
		.filter((t) => t.length > 1)
		.map(majuscula);
}
// el que es dicta arriba sense comes ("llet ous pa de motlle tomàquets"): si totes les paraules són productes coneguts
// (amb la quantitat davant, "dos litres de llet"), es parteix en un tros per producte; si no, es deixa com està
const PARAULES_NUM = new Set(['un', 'una', 'uno', 'dos', 'dues', 'tres', 'quatre', 'cuatro', 'cinc', 'cinco', 'sis', 'seis', 'mig', 'mitja', 'medio', 'media', 'de', 'd', 'del', 'kg', 'quilo', 'quilos', 'kilo', 'kilos', 'litre', 'litres', 'litro', 'litros', 'paquet', 'paquets', 'paquete', 'pot', 'pots', 'bossa', 'bosses', 'llauna', 'llaunes', 'grams', 'gramos', 'g']);
const FARCIT = /^(?:i|y|també|tambe|també)$/;
function partirDictat(tros) {
	const w = tros.split(/\s+/).filter((x) => !FARCIT.test(normal(x)));
	if (w.length < 2) return [w.join(' ')];
	const conegut = (s) => !!BONIC_DE[normal(s)] || formesDe(normal(s)).some((x) => BONIC_DE[x]);
	const sortida = [];
	let i = 0;
	while (i < w.length) {
		let j = i;
		while (j < w.length && (PARAULES_NUM.has(normal(w[j]).replace(/['’]/g, '')) || /^\d+([.,]\d+)?$/.test(w[j]))) j++;
		let fi = 0;
		for (let k = Math.min(w.length, j + 4); k > j; k--) if (conegut(w.slice(j, k).join(' '))) { fi = k; break; }
		if (!fi) return [tros]; // hi ha alguna cosa que no coneixem: millor no partir-ho malament
		sortida.push(w.slice(i, fi).join(' '));
		i = fi;
	}
	return sortida.length > 1 ? sortida : [tros];
}

// --- els ingredients de les receptes: cada un és un producte amb quantitat i unitat, no un text ---
// Tres menes: el que es gasta sencer (3 ous), el que se'n fa una part però es pot comptar (1 paquet de pasta, 200 g de
// bacon) i el del rebost, que no es compta i no va a la llista (sal, pebre, oli). Les quantitats són per a tots dos.
const UNITATS = {u: ['unitat', 'unitats'], g: ['g', 'g'], ml: ['ml', 'ml'], paquet: ['paquet', 'paquets'], pot: ['pot', 'pots'], llauna: ['llauna', 'llaunes'], bossa: ['bossa', 'bosses']};
const UNITAT_DE = {
	g: ['g', 1], gr: ['g', 1], grs: ['g', 1], gram: ['g', 1], grams: ['g', 1], gramos: ['g', 1], kg: ['g', 1000], quilo: ['g', 1000], quilos: ['g', 1000], kilo: ['g', 1000], kilos: ['g', 1000],
	ml: ['ml', 1], cl: ['ml', 10], l: ['ml', 1000], litre: ['ml', 1000], litres: ['ml', 1000], litro: ['ml', 1000], litros: ['ml', 1000], brik: ['ml', 1000],
	paquet: ['paquet', 1], paquets: ['paquet', 1], paquete: ['paquet', 1], paquetes: ['paquet', 1], pot: ['pot', 1], pots: ['pot', 1], bote: ['pot', 1], botes: ['pot', 1],
	llauna: ['llauna', 1], llaunes: ['llauna', 1], lata: ['llauna', 1], latas: ['llauna', 1], bossa: ['bossa', 1], bosses: ['bossa', 1], bolsa: ['bossa', 1], bolsas: ['bossa', 1],
	u: ['u', 1], unitat: ['u', 1], unitats: ['u', 1], unidad: ['u', 1], unidades: ['u', 1],
};
const NUMERO_DE = {un: 1, una: 1, uno: 1, dos: 2, dues: 2, tres: 3, quatre: 4, cuatro: 4, cinc: 5, cinco: 5, sis: 6, seis: 6, mig: 0.5, mitja: 0.5, mitjà: 0.5, medio: 0.5, media: 0.5, '½': 0.5, '¼': 0.25};
// el que hi ha sempre a casa: no va a la llista sol (si s'acaba, s'apunta a mà)
const DEL_REBOST = new Set(
	'sal, sal grossa, olives, aceitunas, pebre, pebre negre, pebre vermell, pimienta, pimenton, oli, oli d oliva, aceite, vinagre, sucre, azucar, farina, harina, orenga, oregano, comi, comino, curri, curry, canyella, nou moscada, llorer, laurel, julivert, perejil, alfabrega, albahaca, herbes, herbes provençals, especies, espècies per a fajites, all en pols, mostassa, salsa de soja, soja, ketchup, maionesa, mayonesa, llevat, aigua, agua, alls, all, ajo, formatge ratllat, brou en pastilla, pastilla de brou, romani, farigola, tomillo, colorant, safra'
		.split(',')
		.map((x) => normal(x)),
);
const esDelRebost = (nom) => DEL_REBOST.has(normal(nom)) || DEL_REBOST.has(canon(nom));
const numero = (s) => {
	const t = normal(s);
	if (t in NUMERO_DE) return NUMERO_DE[t];
	if (/^\d+\/\d+$/.test(t)) return Number(t.split('/')[0]) / Number(t.split('/')[1]);
	const n = Number(t.replace(',', '.'));
	return Number.isFinite(n) && n > 0 ? n : null;
};
// "3 ous", "200 g de bacon", "1 paquet de pasta", "mitja ceba", "Ous x3", "pebre" → {nom, q, u, rebost}
function llegirIngredient(text) {
	let t = String(text ?? '').replace(/^[\s\-*•·]+/, '').replace(/[.\s]+$/, '').trim();
	let q = null;
	let u = 'u';
	let rebost = /\b(al gust|una mica|un pessic|un raig|del rebost)\b/i.test(t);
	t = t.replace(/\s*\(?\b(al gust|una mica( de| d')?|un pessic( de| d')?|un raig( de| d')?|del rebost)\b\)?\s*/gi, ' ').trim();
	const davant = t.match(/^(\d+(?:[.,]\d+)?|\d+\/\d+|½|¼|un|una|uno|dos|dues|tres|quatre|cuatro|cinc|cinco|sis|seis|mig|mitja|mitjà|medio|media)\s*([a-zà-ü]+)?\.?\s+(?:de\s+|d['’]\s*)?(.+)$/i)
		?? t.match(/^(\d+(?:[.,]\d+)?)\s*([a-z]+)\.?\s*(?:de\s+|d['’]\s*)?(.+)$/i);
	const darrere = t.match(/^(.+?)\s*[x×]?\s*(\d+(?:[.,]\d+)?)\s*([a-z]+)?$/i);
	if (davant && numero(davant[1]) != null) {
		const unitat = davant[2] && UNITAT_DE[normal(davant[2])];
		q = numero(davant[1]);
		if (unitat) [u, q] = [unitat[0], q * unitat[1]];
		t = unitat ? davant[3] : t.replace(/^\S+\s*/, ''); // sense unitat: tot el que va darrere del número
	} else if (darrere && numero(darrere[2]) != null && (!darrere[3] || UNITAT_DE[normal(darrere[3])])) {
		const unitat = darrere[3] && UNITAT_DE[normal(darrere[3])];
		q = numero(darrere[2]);
		if (unitat) [u, q] = [unitat[0], q * unitat[1]];
		t = darrere[1];
	}
	const nom = nomProducte(t.replace(/^(de|d['’])\s*/i, '').trim());
	if (q == null && !rebost) rebost = esDelRebost(nom);
	return {nom, q: q == null ? null : Math.round(q * 100) / 100, u, rebost};
}
// les receptes velles tenien els ingredients en text: es llegeixen igual
const ingredient = (x) => (typeof x === 'string' ? llegirIngredient(x) : {u: 'u', q: null, rebost: false, ...x});
const ingredientsDe = (r) => (r?.ingredients ?? []).map(ingredient).filter((i) => i.nom);
const xifra = (n) => (n === 0.5 ? '½' : n === 0.25 ? '¼' : n.toLocaleString('ca-ES', {maximumFractionDigits: 2}));
// 3 → "×3", 1500 g → "1,5 kg", 2 paquets...
function quantitat(q, u) {
	if (q == null) return '';
	if (u === 'u') return `×${xifra(q)}`;
	if (u === 'g') return q >= 1000 ? `${xifra(q / 1000)} kg` : `${xifra(q)} g`;
	if (u === 'ml') return q >= 1000 ? `${xifra(q / 1000)} l` : `${xifra(q)} ml`;
	return `${xifra(q)} ${UNITATS[u]?.[q > 1 ? 1 : 0] ?? u}`;
}
const quantitats = (quant) => Object.entries(quant ?? {}).filter(([, q]) => q > 0).map(([u, q]) => quantitat(q, u)).join(' + ');
// "Ous ×3", "Bacon 150 g", "Espaguetis 1 paquet"
const textIngredient = (i) => (i.q == null ? i.nom : `${i.nom} ${quantitat(i.q, i.u)}`);

// --- el xifrat: la clau surt del codi de casa (el mateix als dos mòbils) ---
const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));
const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const normCodi = (c) => String(c ?? '').trim().toUpperCase().replace(/\s+/g, ' ');
async function prepararCasa(codi) {
	const c = normCodi(codi);
	const enc = new TextEncoder();
	const casa = hex(await crypto.subtle.digest('SHA-256', enc.encode(`llar-casa:${c}`))).slice(0, 32);
	const sal = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(`llar-sal:${c}`))).slice(0, 16);
	const base = await crypto.subtle.importKey('raw', enc.encode(c), 'PBKDF2', false, ['deriveKey']);
	const clau = await crypto.subtle.deriveKey({name: 'PBKDF2', salt: sal, iterations: ITERACIONS, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
	return {casa, clau};
}
async function xifrar(obj) {
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const x = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, estat.clau, new TextEncoder().encode(JSON.stringify(obj)));
	return `${b64(iv)}.${b64(x)}`;
}
async function desxifrar(s, clau = estat.clau) {
	const [iv, x] = s.split('.');
	return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: deB64(iv)}, clau, deB64(x))));
}

// --- l'estat: les files (id → {o: l'objecte, a: quan es va tocar}), el que falta pujar i qui ets ---
const estat = {
	codi: guardat.llegir('llar-codi', null),
	qui: guardat.llegir('llar-qui', null),
	files: guardat.llegir('llar-files', {}),
	cua: new Set(guardat.llegir('llar-cua', [])),
	bases: guardat.llegir('llar-bases', {}), // com era al núvol cada cosa de la cua abans de tocar-la aquí (null: no hi era)
	vista: 'inici',
	clau: null,
	casa: null,
	xarxa: SUPABASE.url ? 'mirant' : 'local', // mirant · al-dia · sense · local
	error: null,
	full: null, // el full de baix obert: {t: 'plat', dia} · {t: 'recepta', id} · {t: 'perfil'}
	editant: false, // la llista en mode de treure coses
	ultim: null, // l'última cosa tatxada (fa l'animació)
	mesCal: 0, // el mes que es mira al calendari (0 = aquest, -1 = l'anterior...)
	cal: guardat.llegir('llar-cal', {}), // els esdeveniments de cada calendari (id → {quan, events, error}), per obrir-la sense xarxa
	perRegals: null, // de qui són els regals que es miren (si no, els teus)
	secreta: true, // les idees per a l'altre, d'entrada, que no les vegi
};
const desar = () => {
	guardat.posar('llar-files', estat.files);
	guardat.posar('llar-cua', [...estat.cua]);
	guardat.posar('llar-bases', estat.bases);
};
const totes = (t) => Object.entries(estat.files).filter(([, f]) => f.o.t === t && !f.o.esborrat).map(([id, f]) => ({id, ...f.o}));
function segell(meva, altra, mes = 0) {
	return new Date(Math.max(Date.parse(meva), altra ? Date.parse(altra) + mes : 0)).toISOString();
}
function tocar(id, o) {
	const abans = estat.files[id];
	if (!estat.cua.has(id)) (estat.bases ??= {})[id] = abans ? abans.o : null;
	// la marca sempre va endavant, encara que el rellotge d'aquest mòbil vagi endarrerit
	estat.files[id] = {o, a: segell(ara(), abans?.a, abans ? 1 : 0)};
	estat.cua.add(id);
	desar();
	pujarAviat();
}

// --- Supabase: una taula "llar" (id, casa, dades, actualitzat). Abans de pujar el que falta es mira
// si l'altre mòbil també ho ha canviat (i s'ajunta); després es baixa tot. El que no és a la cua és com diu el núvol ---
const capcals = () => ({apikey: SUPABASE.clau, Authorization: `Bearer ${SUPABASE.clau}`, 'Content-Type': 'application/json'});
let temporitzador = null;
const pujarAviat = () => {
	clearTimeout(temporitzador);
	temporitzador = setTimeout(sincronitzar, 400);
};
let sincronitzant = false;
// Supabase dona 1000 files com a molt cada vegada: es demanen per pàgines
async function baixar(filtre = '') {
	const fora = [];
	for (let de = 0; ; de += 1000) {
		const r = await fetch(`${SUPABASE.url}/rest/v1/llar?casa=eq.${estat.casa}&select=id,dades,actualitzat${filtre}&order=id&limit=1000&offset=${de}`, {headers: capcals()});
		if (!r.ok) throw new Error(`Supabase ${r.status}`);
		const files = await r.json();
		fora.push(...files);
		if (files.length < 1000) return fora;
	}
}
// el que espera per pujar i l'altre mòbil ha canviat mentrestant: s'ajunta amb el d'aquí
async function ajuntar(ids) {
	let canvis = false;
	for (let i = 0; i < ids.length; i += 40) {
		const quins = ids.slice(i, i + 40).map((id) => `"${id.replace(/[\\"]/g, '\\$&')}"`);
		for (const f of await baixar(`&id=in.(${encodeURIComponent(quins.join(','))})`)) {
			if (!estat.cua.has(f.id)) continue;
			let seu;
			try {
				seu = await desxifrar(f.dades);
			} catch {
				continue; // una fila d'un altre codi: no és nostra
			}
			const meva = estat.files[f.id];
			const o = barrejar(estat.bases?.[f.id], meva.o, seu, Date.parse(meva.a) >= Date.parse(f.actualitzat));
			if (JSON.stringify(o) !== JSON.stringify(meva.o)) canvis = true;
			estat.files[f.id] = {o, a: segell(meva.a, f.actualitzat, 1)};
			(estat.bases ??= {})[f.id] = seu;
		}
	}
	return canvis;
}
async function sincronitzar() {
	if (!SUPABASE.url || !estat.clau || sincronitzant) return;
	sincronitzant = true;
	try {
		const pujar = [...estat.cua].filter((id) => estat.files[id]);
		let canvis = false;
		if (pujar.length) {
			canvis = await ajuntar(pujar);
			const enviades = pujar.map((id) => estat.files[id]);
			const files = await Promise.all(pujar.map(async (id) => ({id, casa: estat.casa, dades: await xifrar(estat.files[id].o), actualitzat: estat.files[id].a})));
			const r = await fetch(`${SUPABASE.url}/rest/v1/llar`, {method: 'POST', headers: {...capcals(), Prefer: 'resolution=merge-duplicates,return=minimal'}, body: JSON.stringify(files)});
			if (!r.ok) throw new Error(`Supabase ${r.status}`);
			// si mentre pujava s'ha tornat a tocar (marcar i desfer de pressa), la nova encara s'ha d'enviar
			pujar.forEach((id, i) => {
				if (estat.files[id] === enviades[i]) {
					estat.cua.delete(id);
					delete estat.bases?.[id];
				} else (estat.bases ??= {})[id] = enviades[i].o;
			});
		}
		for (const f of await baixar()) {
			const meva = estat.files[f.id];
			if (estat.cua.has(f.id) || (meva && Date.parse(meva.a) === Date.parse(f.actualitzat))) continue;
			try {
				const o = await desxifrar(f.dades);
				if (estat.cua.has(f.id)) continue; // l'acaben de tocar aquí mentre arribava: a la pròxima volta s'ajunta
				estat.files[f.id] = {o, a: f.actualitzat};
				canvis = true;
			} catch {} // una fila d'un altre codi: no és nostra
		}
		desar();
		const abans = estat.xarxa;
		estat.xarxa = 'al-dia';
		if (canvis || pujar.length || abans !== 'al-dia') pintar(); // el "per enviar" de dalt també canvia
	} catch {
		const abans = estat.xarxa;
		estat.xarxa = 'sense';
		if (abans !== 'sense') pintar();
	} finally {
		sincronitzant = false;
		if (estat.xarxa === 'al-dia' && [...estat.cua].some((id) => estat.files[id])) pujarAviat(); // el que ha quedat per enviar
	}
}
setInterval(() => document.visibilityState === 'visible' && sincronitzar(), CADA);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && sincronitzar());
window.addEventListener('online', sincronitzar);

// --- el receptari per començar (Reshi n'omple uns quants; els ids fixos fan que no es repeteixin) ---
// Les quantitats són per a dos; la pasta, un paquet per àpat (com feu vosaltres). El que és del rebost no va a la llista.
const RECEPTES = [
	['bocata-tartar', 'Bocata de steak tartar', '200 g de steak tartar marinat, 1 burrata, 1 pot de salsa de tòfona, 1 bossa de patates fregides, 1 pa'],
	['llenties', 'Llenties estofades', '1 pot de llenties, 1 ceba, 2 pastanagues, 1 patata, 100 g de xoriço, all, pebre vermell, oli, sal'],
	['macarrons', 'Macarrons a la bolonyesa', '1 paquet de macarrons, 300 g de carn picada, 1 ceba, 1 pot de tomàquet fregit, formatge ratllat, oli, sal'],
	['truita', 'Truita de patates', '5 ous, 4 patates, 1 ceba, oli, sal'],
	['pollastre', 'Pollastre al forn amb patates', '4 cuixes de pollastre, 4 patates, 1 ceba, 1 llimona, all, herbes, oli, sal'],
	['amanida', 'Amanida completa', '1 enciam, 2 tomàquets, 1 cogombre, 2 llaunes de tonyina, 2 ous, olives, oli, vinagre, sal'],
	['crema', 'Crema de carbassa', '800 g de carbassa, 1 ceba, 1 pastanaga, 1 patata, 200 ml de nata, oli, sal'],
	['arros', 'Arròs a la cubana', '200 g d’arròs, 1 pot de tomàquet fregit, 2 ous, 2 plàtans, oli, sal'],
	['salmo', 'Salmó amb verdures al forn', '2 salmó, 1 carbassó, 1 pebrot, 1 ceba, oli, sal, pebre'],
	['carbonara', 'Espaguetis a la carbonara', '1 paquet d’espaguetis, 3 ous, 150 g de bacon, formatge ratllat, pebre, sal'],
	['tonyina', 'Espaguetis amb tonyina i tomàquet', '1 paquet d’espaguetis, 2 llaunes de tonyina, 1 pot de tomàquet fregit, orenga, sal'],
	['pesto', 'Pasta al pesto', '1 paquet de pasta, 1 pot de pesto, formatge ratllat, sal'],
	['lasanya', 'Lasanya de carn', '1 paquet de plaques de lasanya, 400 g de carn picada, 1 ceba, 1 pot de tomàquet fregit, 500 ml de beixamel, 100 g de formatge ratllat, oli, sal'],
	['fajites', 'Fajites de pollastre', '400 g de pollastre, 1 paquet de tortites, 2 pebrots, 1 ceba, espècies per a fajites, oli'],
	['quesadilles', 'Quesadilles de pernil i formatge', '1 paquet de tortites, 150 g de formatge, 100 g de pernil dolç'],
	['curri', 'Pollastre al curri amb arròs', '400 g de pollastre, 200 ml de nata, 1 ceba, 200 g d’arròs, curri, oli, sal'],
	['arros-pollastre', 'Arròs amb pollastre i verdures', '200 g d’arròs, 300 g de pollastre, 1 pebrot, 1 ceba, 1 tomàquet, 1 l de brou, oli, sal'],
	['hamburgueses', 'Hamburgueses', '2 hamburgueses, 1 paquet de pa d’hamburguesa, 1 tomàquet, 1 enciam, 4 llesques de formatge, ketchup'],
	['bistec', 'Bistec amb amanida', '2 bistecs, 1 enciam, 2 tomàquets, oli, sal'],
	['llom', 'Llom amb patates', '400 g de llom, 3 patates, oli, sal, all'],
	['lluc', 'Lluç al forn amb patates', '2 lluç, 3 patates, 1 ceba, oli, sal, julivert'],
	['ous-estrellats', 'Ous estrellats amb patates i pernil', '4 ous, 4 patates, 100 g de pernil salat, oli, sal'],
	['cigrons', 'Cigrons amb espinacs', '1 pot de cigrons, 1 bossa d’espinacs, all, pebre vermell, comí, oli, sal'],
	['botifarra', 'Botifarra amb mongetes', '2 botifarres, 1 pot de mongetes, all, julivert, oli, sal'],
	['sopa', 'Sopa de fideus', '100 g de fideus, 1 l de brou, sal'],
	['crema-verdures', 'Crema de verdures', '2 carbassons, 1 porro, 1 patata, 1 ceba, oli, sal'],
	['gaspatxo', 'Gaspatxo', '1 kg de tomàquets, 1 cogombre, 1 pebrot, all, oli, vinagre, sal'],
	['pizza', 'Pizza', '1 pizza'],
	['croquetes', 'Croquetes amb amanida', '1 paquet de croquetes, 1 enciam, 2 tomàquets, oli, sal'],
	['salsitxes', 'Salsitxes amb patates', '6 salsitxes, 3 patates, oli, sal'],
	['wok', 'Wok de verdures amb pollastre', '300 g de pollastre, 1 pebrot, 1 carbassó, 1 pastanaga, 1 ceba, 1 paquet de fideus, salsa de soja, oli'],
];
// les receptes de mostra (amb ids fixos: si dos mòbils les posen alhora, són les mateixes). Les que ja hi eren en text
// i ningú ha tocat, es passen a ingredients amb quantitat. Les que s'hagin esborrat no tornen.
function sembrarReceptes() {
	// només amb el que hi ha al núvol a la mà: si no, tornarien les que algú ha esborrat
	if (SUPABASE.url && estat.xarxa !== 'al-dia') return;
	// el que es va posar al carro fa més de 4 hores ja està comprat, encara que ningú toqués «Ja ho hem comprat»
	// (el 18/11/2026 la cistella era plena de coses comprades feia dies). Sense data (de les d'abans): també
	const vell = Date.now() - 4 * 3600e3;
	for (const c of alCarro()) if (!c.fetQuan || Date.parse(c.fetQuan) < vell) tocar(c.id, {...c, arxivat: true, arxivatSol: true});
	if (!guardat.llegir('llar-sembrat-3', false)) sembrarRecepta();
	// el 14/11/2026 l'Arnau va demanar deixar només el bocata de steak tartar i la carbonara: la resta, esborrades (es poden
	// recuperar, no es perden). Un sol cop per mòbil; les que es creen o es toquen després (porten "creada") no es toquen
	if (!guardat.llegir('llar-neteja-receptes-1', false)) {
		for (const r of totes('recepta')) if (r.id !== 'r-bocata-tartar' && !/carbonara/.test(normal(r.nom)) && !r.creada) tocar(r.id, {...estat.files[r.id].o, esborrat: true});
		guardat.posar('llar-neteja-receptes-1', true);
	}
	// (el que l'Arnau va demanar apuntar el novembre ja és al núvol, xifrat: aquí no hi va res vostre, que aquest fitxer és públic)
	// les coses que eren a «Altres» i ara ja tenen el seu tipus (burrata, gyozas, pernilet...) es posen on toca
	for (const c of totes('cosa')) if (c.cat === 'altres' && !c.arxivat && catDe(c.nom) !== 'altres') tocar(c.id, {...estat.files[c.id].o, cat: catDe(c.nom)});
}
function sembrarRecepta() {
	for (const [id, nom, ing] of RECEPTES) {
		const ja = estat.files[`r-${id}`]?.o;
		const ingredients = ing.split(', ').map(llegirIngredient);
		if (!ja) tocar(`r-${id}`, {t: 'recepta', nom, ingredients, qui: 'Reshi'});
		else if (!ja.esborrat && ja.qui === 'Reshi' && ja.ingredients?.every((x) => typeof x === 'string')) tocar(`r-${id}`, {...ja, nom, ingredients});
	}
	guardat.posar('llar-sembrat-3', true);
}

// --- el logo: la mateixa icona de l'app (la casa amb la porta encesa i la ratlleta daurada de la família, fer_icones) ---
const logo = (mida) =>
	`<svg class="logo-marca" width="${mida}" height="${mida}" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="lg-fons" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#3a2219"/><stop offset="1" stop-color="#1a0f0b"/></linearGradient><linearGradient id="lg-te" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e57a4c"/><stop offset="1" stop-color="#b44a24"/></linearGradient><linearGradient id="lg-pa" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#efe4cf"/><stop offset=".5" stop-color="#fdf8ee"/><stop offset="1" stop-color="#e3d5b8"/></linearGradient><radialGradient id="lg-ll"><stop offset="0" stop-color="#ffe6a8"/><stop offset="1" stop-color="#eda23a"/></radialGradient></defs><rect width="120" height="120" rx="27" fill="url(#lg-fons)"/><g transform="translate(60 56) scale(.95) translate(-60 -59)"><path d="M30 60 60 32 90 60v30a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6z" fill="url(#lg-pa)"/><path d="M60 22 100 58a5 5 0 0 1-7 7L60 35 27 65a5 5 0 0 1-7-7z" fill="url(#lg-te)"/><path d="M52 96V80a8 8 0 0 1 16 0v16z" fill="url(#lg-ll)"/></g><rect x="46" y="104" width="28" height="3" rx="1.5" fill="#e0b25a"/></svg>`;
// cada persona amb la seva rodoneta de color
const av = (q, gran) => `<span class="av av-${normal(q) || 'ningu'}${gran ? ' gran' : ''}" title="${esc(q)}">${esc(String(q ?? '?').charAt(0))}</span>`;

// --- la llista ---
const pendents = () => totes('cosa').filter((c) => !c.fet && !c.arxivat);
const alCarro = () => totes('cosa').filter((c) => c.fet && !c.arxivat);
// posa coses a la llista: [{nom, q, u}]. Si ja hi són, se'n suma la quantitat. `font` és l'àpat del menú que les
// demana (així, si es treu el plat, es resten); sense font, és que s'han apuntat a mà.
function posarALlista(items, font) {
	const nous = [];
	let sumats = 0;
	for (const it of items) {
		const ja = pendents().find((c) => canon(c.nom) === canon(it.nom));
		const posa = it.q != null ? [{u: it.u, q: it.q}] : [];
		if (ja) {
			const o = estat.files[ja.id].o;
			if (!posa.length && !font) continue; // ja hi és i no porta quantitat: res a fer
			const quant = {...(o.quant ?? {})};
			for (const x of posa) quant[x.u] = (quant[x.u] ?? 0) + x.q;
			const fonts = font ? {...(o.fonts ?? {}), [font]: [...(o.fonts?.[font] ?? []), ...posa]} : o.fonts;
			tocar(ja.id, {...o, quant, fonts, manual: o.manual || !font});
			if (posa.length) sumats++;
		} else {
			const id = nouId();
			const nom = nomProducte(it.nom);
			tocar(id, {t: 'cosa', nom, cat: catDe(nom), qui: estat.qui, quan: ara(), fet: false, quant: Object.fromEntries(posa.map((x) => [x.u, x.q])), ...(font ? {fonts: {[font]: posa}} : {manual: true})});
			nous.push(id);
		}
	}
	return {nous, sumats};
}
// a mà ("6 ous", "Llet"): sense rebost, que si s'apunta és que s'ha acabat
const afegir = (noms) => posarALlista(noms.map((n) => ({...llegirIngredient(n), rebost: false}))).nous;
// treure un plat del menú: es resta el que havia posat, i el que només hi era per ell, fora
function treureDeLlista(font) {
	for (const c of pendents()) {
		const o = estat.files[c.id].o;
		const posat = o.fonts?.[font];
		if (!posat) continue;
		const fonts = {...o.fonts};
		delete fonts[font];
		const quant = {...(o.quant ?? {})};
		for (const x of posat) {
			quant[x.u] = Math.round(((quant[x.u] ?? 0) - x.q) * 100) / 100;
			if (quant[x.u] <= 0) delete quant[x.u];
		}
		tocar(c.id, !Object.keys(fonts).length && !o.manual ? {...o, fonts, esborrat: true} : {...o, fonts, quant});
	}
}
// els ingredients d'un plat que van a la llista (els del rebost, no)
const perComprar = (r) => ingredientsDe(r).filter((i) => !i.rebost);
const delRebost = (r) => ingredientsDe(r).filter((i) => i.rebost);
// tot el que heu comprat mai, amb quantes vegades (per a "Sovint" i per suggerir mentre s'escriu)
function historial() {
	const compte = {};
	for (const c of totes('cosa')) {
		const k = normal(c.nom);
		compte[k] = {nom: c.nom, n: (compte[k]?.n ?? 0) + 1};
	}
	const hiSon = new Set(pendents().map((c) => normal(c.nom)));
	return Object.entries(compte)
		.filter(([k]) => !hiSon.has(k))
		.sort((a, b) => b[1].n - a[1].n)
		.map(([k, x]) => ({k, ...x}));
}
const sovint = () => historial().filter((x) => x.n >= 2).slice(0, 10).map((x) => x.nom);
function suggeriments(text) {
	const t = normal(text);
	if (t.length < 2 || /[,\n]/.test(text)) return [];
	return historial()
		.filter((x) => x.k.includes(t) && x.k !== t)
		.sort((a, b) => b.k.startsWith(t) - a.k.startsWith(t))
		.slice(0, 5)
		.map((x) => x.nom);
}
const grupsDe = (coses) =>
	CATEGORIES.map(([id, nom, emoji]) => ({id, nom, emoji, coses: coses.filter((c) => (c.cat ?? 'altres') === id).sort((a, b) => a.nom.localeCompare(b.nom, 'ca'))})).filter((g) => g.coses.length);

// la llista en text, per enviar-la per WhatsApp
function textLlista() {
	return `🛒 Llista de la compra\n${grupsDe(pendents())
		.map((g) => `\n${g.emoji} ${g.nom}\n${g.coses.map((c) => `• ${c.nom}${quantitats(c.quant) ? ` (${quantitats(c.quant)})` : ''}`).join('\n')}`)
		.join('\n')}`;
}
async function compartir() {
	return enviar(`${textLlista()}\n\n${URL_LLAR}#vista=llista`);
}
async function enviar(text) {
	try {
		if (navigator.share) return await navigator.share({text});
	} catch (e) {
		if (e.name === 'AbortError') return;
	}
	try {
		await navigator.clipboard.writeText(text);
		avisar('Copiat: enganxa-ho al WhatsApp');
	} catch {
		location.href = `https://wa.me/?text=${encodeURIComponent(text)}`;
	}
}

// a l'iPhone, si s'obre des de Safari: com posar-la a la pantalla d'inici
const esIphone = /iPhone|iPad|iPod/.test(navigator.userAgent);
const instal·lada = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
const avisInstal·lar = () =>
	esIphone && !instal·lada && !guardat.llegir('llar-no-installar', false)
		? `<aside class="installar"><div class="installar-icona">${logo(44)}</div><div><b>Posa-la a la pantalla d’inici</b><p>Toca ${icona('compartir', 14)} a baix i després <b>Afegir a la pantalla d’inici</b> <span>(Añadir a pantalla de inicio)</span>.</p></div><button type="button" data-no-installar aria-label="Tancar">${icona('tancar', 16)}</button></aside>`
		: '';

// "D'un toc": el que compreu sovint i, darrere, els productes de sempre que ara no són a la llista
const DE_SEMPRE = ['Llet', 'Ous', 'Pa', 'Plàtans', 'Tomàquets', 'Pollastre', 'Iogurts', 'Formatge', 'Pomes', 'Patates', 'Cebes', 'Pasta', 'Arròs', 'Aigua', 'Paper higiènic', 'Pernil'];
function rapid() {
	const hiSon = new Set(pendents().map((c) => canon(c.nom)));
	const vist = new Set();
	return [...historial().map((x) => x.nom), ...DE_SEMPRE]
		.filter((n) => {
			const k = canon(n);
			if (hiSon.has(k) || vist.has(k)) return false;
			vist.add(k);
			return true;
		})
		.slice(0, 14);
}
const fitxaRapid = (nom, posat) => {
	const cat = catDe(nom);
	return `<button type="button" class="fitxa${posat ? ' posat' : ''}" ${posat === undefined ? 'data-rapid' : `aria-pressed="${posat}" data-rapid-full`}="${esc(nom)}">${posat ? icona('fet', 18) : dib(nom, cat, 18)}${esc(nom)}</button>`;
};
// el full amb tots els productes, per tipus: tocar-ne un el posa a la llista (o el treu, si ja hi és)
function fullRapid() {
	const hiSon = new Set(pendents().map((c) => canon(c.nom)));
	return `<h2>Què falta?</h2><p class="full-explica">Toca el que s’hagi acabat. Si ja hi és, el treu.</p>
	${PRODUCTES.map(([cat, ps]) => `<section class="rapid-cat"><h3>${CATEGORIES.find((c) => c[0] === cat)[1]}</h3><div class="fitxes">${ps.map(([nom]) => fitxaRapid(nom, hiSon.has(canon(nom)))).join('')}</div></section>`).join('')}`;
}
// per a quins plats és una cosa (els àpats del menú que l'han posada)
const platsDe = (c) => [...new Set(Object.keys(c.fonts ?? {}).map((id) => estat.files[id]?.o).filter((a) => a && !a.esborrat).map((a) => a.nom))];
function filaCosa(c) {
	const plats = platsDe(c).join(', ') || c.plat;
	const q = quantitats(c.quant);
	return `<li class="fila-treu"><span class="ic">${dib(c.nom, c.cat)}</span><span class="nom">${esc(c.nom)}${plats ? `<small>${esc(plats)}</small>` : ''}</span>${q ? `<b class="quant">${esc(q)}</b>` : ''}<button type="button" class="rodo" data-treure="${c.id}" aria-label="Treure ${esc(c.nom)}">${icona('paperera', 18)}</button></li>`;
}
// el que els plats d'aquesta setmana fan servir del rebost: per mirar que n'hi hagi (un toc i va a la llista)
function rebostSetmana() {
	const ds = new Set(dies().map((d) => d.dia));
	const hiSon = new Set(pendents().map((c) => canon(c.nom)));
	const noms = new Map();
	for (const a of totes('apat')) {
		if (!ds.has(a.dia) || !a.recepta) continue;
		for (const i of delRebost(estat.files[a.recepta]?.o)) if (!hiSon.has(canon(i.nom))) noms.set(canon(i.nom), i.nom);
	}
	return [...noms.values()];
}
// la setmana a dalt de Menjar, petita, i el que queda a la nevera
function blocSetmana() {
	const nev = nevera();
	return `<section class="sec"><div class="sec-cap"><h2>El menú</h2><button type="button" class="enllac" data-vista="menu">Tota la setmana</button></div>
	${graellaMenu(dies())}
	${nev.length ? `<button type="button" class="ms-nevera" data-vista="menu">${icona('tupper', 18)}<span>A la nevera: ${nev.map((x) => `${esc(x.nom)}${x.racions > 1 ? ` ×${xifra(x.racions)}` : ''}`).join(', ')}</span></button>` : ''}</section>`;
}
// la llista de la compra en bombolles: tocar-ne una la posa al carro
function xipCosa(c) {
	const per = platsDe(c).join(', ') || c.plat;
	const q = quantitats(c.quant);
	return `<button type="button" class="xip-cosa" data-fet="${c.id}"${per ? ` title="Per a: ${esc(per)}"` : ''}>${dib(c.nom, c.cat, 18)}${esc(c.nom)}${q ? `<b>${esc(q)}</b>` : ''}</button>`;
}
// la casella d'apuntar, amb el micro (Menjar i el mode súper)
const formAfegir = (text) => `<form class="afegir" id="form-afegir">
		<textarea id="text-afegir" name="text" rows="1" aria-label="Què falta" placeholder="${text}" enterkeyhint="done" autocomplete="off" autocorrect="on"></textarea>
		<button type="button" class="boto-mic${estat.escoltant ? ' actiu' : ''}" data-mic aria-label="${estat.escoltant ? 'Parar' : 'Dictar'}">${icona('mic', 22)}</button>
		<button type="submit" aria-label="Afegir">${icona('mes', 22)}</button>
	</form>
	<div class="suggeriments" id="suggeriments" hidden></div>`;
function vistaLlista() {
	const p = pendents();
	const carro = alCarro();
	const grups = grupsDe(p);
	const total = p.length + carro.length;
	const rebost = estat.editant ? [] : rebostSetmana();
	const ordres = p.length ? `<span class="sec-botons">${estat.editant ? '' : `<button type="button" class="rodo" data-compartir aria-label="Enviar la llista">${icona('compartir', 19)}</button>`}<button type="button" class="${estat.editant ? 'enllac' : 'rodo'}" data-editar aria-label="${estat.editant ? 'Fet' : 'Treure coses de la llista'}">${estat.editant ? 'Fet' : icona('editar', 19)}</button></span>` : '';
	return `${avisInstal·lar()}
	${formAfegir('Pa, un pla, un regal…')}
	<div class="llista-a"><section class="sec compra"><div class="sec-cap"><h2>${p.length ? `Falten ${p.length} ${p.length === 1 ? 'cosa' : 'coses'}` : carro.length ? 'Ja ho teniu tot' : 'La compra'}</h2>${ordres}</div>
	${estat.editant ? grups.map((g) => `<div class="compra-grup"><h3>${g.nom}</h3><ul class="files">${g.coses.map(filaCosa).join('')}</ul></div>`).join('') : grups.map((g) => `<div class="compra-grup"><h3>${g.nom}</h3><div class="fitxes">${g.coses.map(xipCosa).join('')}</div></div>`).join('')}
	${!total ? `<div class="buit petit"><span class="buit-raj">${rajola('plans', '', 'primavera').repeat(3)}</span><p>No falta res. Tria què menjareu i els ingredients vindran sols.</p></div>` : ''}
	${p.length && !estat.editant ? `<button type="button" class="boto-gran" data-vista="super">${icona('carro', 20)} Anar a comprar</button>` : ''}
	${carro.length && !estat.editant ? `<details class="carro"${p.length ? '' : ' open'}><summary>${carro.length} al carro${icona('baix', 18)}</summary><div class="fitxes">${carro.map((c) => `<button type="button" class="fitxa posat${c.id === estat.ultim ? ' nou' : ''}" data-desfer="${c.id}" aria-label="${esc(c.nom)}: tornar a la llista">${icona('fet', 18)}${esc(c.nom)}</button>`).join('')}</div></details>
	<button type="button" class="${p.length ? 'boto-suau ample' : 'boto-gran'}" data-buidar>${icona('fet', 18)} Ja ho hem comprat</button>` : ''}
	</section></div>
	${estat.editant ? '' : `<div class="llista-b">${blocSetmana()}
	${rebost.length ? `<section class="sec"><h2>Mireu que tingueu</h2><p class="sec-text">Els plats de la setmana ho demanen. Si s’ha acabat, toca-ho.</p><div class="fitxes">${rebost.map((n) => fitxaRapid(n)).join('')}</div></section>` : ''}
	<section class="sec"><h2>D’un toc</h2><div class="fitxes">${rapid().map((n) => fitxaRapid(n)).join('')}<button type="button" class="fitxa tots" data-rapid-tot>${icona('mes', 18)}Tots</button></div></section>
	<section class="sec"><button type="button" class="fila-gran" data-vista="receptes"><span class="ic">${icona('recepta', 22)}</span><span class="fila-text"><b>Receptes</b><small>${totes('recepta').length} plats vostres</small></span>${icona('seguent', 18)}</button></section></div>`}`;
}

// --- el mode súper: només la llista, gran, per anar-la tatxant amb una mà. La pantalla no s'apaga ---
function vistaSuper() {
	const p = pendents();
	const carro = alCarro();
	const total = p.length + carro.length;
	const fila = (c) => {
		const plats = platsDe(c).join(', ') || c.plat;
		const q = quantitats(c.quant);
		return `<li><button type="button" class="sup-fila${c.fet ? ' fet' : ''}${c.id === estat.ultim ? ' nou' : ''}" ${c.fet ? 'data-desfer' : 'data-fet'}="${c.id}" aria-pressed="${!!c.fet}"><span class="check">${icona('fet', 18)}</span><span class="nom">${esc(c.nom)}${plats && !c.fet ? `<small>Per a ${esc(plats.toLowerCase())}</small>` : ''}</span>${q ? `<b>${esc(q)}</b>` : ''}</button></li>`;
	};
	const grups = grupsDe([...p, ...carro]).map((g) => ({...g, falten: g.coses.filter((c) => !c.fet).length}));
	const obert = grups.filter((g) => g.falten).map((g) => `<section class="sup-grup"><h2>${g.nom}</h2><ul>${[...g.coses].sort((a, b) => !!a.fet - !!b.fet).map(fila).join('')}</ul></section>`).join('');
	const fets = grups.filter((g) => !g.falten).map((g) => `<details class="sup-tancat"><summary>${icona('fet', 18)}<span>${g.nom}</span><small>${g.coses.length}</small></summary><ul>${g.coses.map(fila).join('')}</ul></details>`).join('');
	return `<header class="sup-cap"><button type="button" class="rodo" data-vista="llista" aria-label="Sortir del mode súper">${icona('tancar', 22)}</button><h1>${p.length ? `Falten ${p.length}` : total ? 'Ja ho teniu tot' : 'No falta res'}</h1><span>${carro.length ? `${carro.length} de ${total}` : ''}</span><i style="--fet:${total ? carro.length / total : 1}"></i></header>
	${!p.length ? `<div class="sup-final"><span>${rajola('fet', '', 'estiu').repeat(3)}</span><p>${total ? 'Cap a casa.' : 'La llista és buida.'}</p></div>` : ''}
	${obert}${fets}
	${formAfegir('T’has deixat alguna cosa?')}
	${carro.length ? `<button type="button" class="${p.length ? 'boto-suau ample' : 'boto-gran'}" data-buidar>${p.length ? `Acabar i deixar ${p.length === 1 ? 'el que falta' : `els ${p.length} que falten`} per a un altre dia` : 'Ja ho hem comprat'}</button>` : ''}`;
}
let despert = null;
async function pantallaEncesa(si) {
	if (!si) return despert?.release?.(), (despert = null);
	if (despert || !navigator.wakeLock || document.hidden) return;
	despert = {};
	try {
		despert = await navigator.wakeLock.request('screen');
		despert.addEventListener('release', () => (despert = null));
		if (estat.vista !== 'super') pantallaEncesa(false);
	} catch {
		despert = null;
	}
}
document.addEventListener('visibilitychange', () => pantallaEncesa(estat.vista === 'super' && !document.hidden));

// --- el menú: els propers set dies; cada plat posa els seus ingredients a la llista ---
const NOMS_DIES = ['Diumenge', 'Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte'];
const MESOS = ['gen', 'febr', 'març', 'abr', 'maig', 'juny', 'jul', 'ag', 'set', 'oct', 'nov', 'des'];
const diaDe = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function dies() {
	return [...Array(7)].map((_, i) => {
		const d = new Date();
		d.setDate(d.getDate() + i);
		return {dia: diaDe(d), nom: i === 0 ? 'Avui' : i === 1 ? 'Demà' : NOMS_DIES[d.getDay()], num: d.getDate(), mes: MESOS[d.getMonth()], avui: i === 0};
	});
}
const nomDia = (dia) => dies().find((d) => d.dia === dia)?.nom ?? dia;
// --- el menú (v2): cada dia, dinar i sopar; cada plat diu per a qui és i si se'n fan tuppers; i la nevera ---
// Un àpat: {t: 'apat', dia, moment: 'dinar'|'sopar', tipus: 'recepta'|'tupper'|'fet', recepta?, nom, per: [qui...], tuppers}
// La nevera: {t: 'nevera', nom, racions, des: dia (a partir de quan hi és), origen?: l'àpat que l'ha fet}
const MOMENTS = [['dinar', icona('sol', 15), 'Dinar'], ['sopar', icona('lluna', 15), 'Sopar']];
const momentDe = (a) => a.moment ?? 'sopar'; // els d'abans no en tenien
const perDe = (a) => (Array.isArray(a.per) && a.per.length ? a.per : PERSONES);
const nevera = () => totes('nevera').filter((n) => !n.acabat && n.racions > 0).sort((a, b) => (a.des ?? '').localeCompare(b.des ?? ''));
const demaDe = (dia) => diaDe(new Date(new Date(`${dia}T12:00`).getTime() + 864e5));
// el moment que toca per defecte: avui, abans de les 16 h, el dinar; si no, el sopar
const momentPerDefecte = (dia) => (dia === diaDe(new Date()) && new Date().getHours() < 16 ? 'dinar' : 'sopar');
// qui menja a casa aquell àpat, segons els calendaris (si algú té un pla a l'hora de dinar o de sopar, no hi és)
function perPerDefecte(dia, moment) {
	const fora = foraDeCasa(totsEvents(), dia)
		.filter((x) => x.apat === moment)
		.map((x) => x.qui);
	const hi = PERSONES.filter((p) => !fora.includes(p));
	return hi.length ? hi : [...PERSONES];
}
// les receptes per quan fa pal cuinar: les marcades com a ràpides (i, si no n'hi ha cap de marcada, unes quantes de les de mostra)
const RAPIDES_DE_MOSTRA = ['r-pizza', 'r-croquetes', 'r-quesadilles', 'r-pesto', 'r-ous-estrellats', 'r-salsitxes', 'r-sopa', 'r-tonyina', 'r-hamburgueses', 'r-bistec'];
const esRapida = (r) => r.rapida ?? RAPIDES_DE_MOSTRA.includes(r.id);
// les quantitats de les receptes són per a dos: per a una persona, la meitat; amb tuppers, més
function escalar(items, f) {
	if (f === 1) return items;
	return items.map((i) => {
		if (i.q == null) return i;
		const q = i.q * f;
		return {...i, q: i.u === 'g' || i.u === 'ml' ? Math.max(10, Math.round(q / 10) * 10) : i.u === 'u' ? Math.ceil(q * 2) / 2 : Math.ceil(q)};
	});
}
const ICONA_TIPUS = {recepta: icona('recepta', 16), tupper: icona('tupper', 16), fet: icona('carro', 16)};
function filaApat(a) {
	const per = perDe(a);
	const quins = per.length === PERSONES.length ? '' : per.map((q) => av(q)).join('');
	const proposta = a.estat === 'proposta';
	return `<div class="plat${proposta ? ' proposta' : ''}"><span class="plat-tipus">${ICONA_TIPUS[a.tipus ?? (a.recepta ? 'recepta' : 'fet')]}</span><span class="plat-nom">${esc(a.nom)}${proposta ? '<small class="proposta-xip">Proposta</small>' : ''}${a.tuppers ? `<small>${a.tuppers} ${a.tuppers === 1 ? 'tupper' : 'tuppers'} per a després</small>` : ''}</span>${quins ? `<span class="plat-per" title="Només per a ${per.join(' i ')}">${quins}</span>` : ''}${proposta ? `<button type="button" class="accepta-pla" data-accepta-apat="${a.id}">Acceptar</button>` : ''}<button type="button" data-treure-apat="${a.id}" aria-label="Treure ${esc(a.nom)}">${icona('tancar', 15)}</button></div>`;
}
// --- dictar a la llista: el reconeixement de veu del mateix navegador (gratis, sense enviar res a ningú més que al
// servei de veu del sistema). El que es diu s'escriu a la caixa i s'afegeix sol, i "i" fa de coma ("llet, ous i pa")
const ESCOLTA = window.SpeechRecognition || window.webkitSpeechRecognition;
let escolta = null;
// si el navegador no deixa dictar (l'app instal·lada a l'iPhone, sobretot), el micro del teclat fa el mateix
function dictarAmbTeclat(motiu) {
	const t = document.getElementById('text-afegir');
	t?.focus();
	avisar(motiu ?? 'Toca el micro del teclat i digues el que falta');
}
function escoltar(idioma = 'ca-ES') {
	if (!ESCOLTA) return dictarAmbTeclat();
	if (escolta) {
		escolta.stop();
		return;
	}
	const r = new ESCOLTA();
	escolta = r;
	r.lang = idioma;
	r.interimResults = true;
	r.continuous = true; // deixa fer pauses entre cosa i cosa; s'atura sol després d'un silenci
	r.maxAlternatives = 1;
	let text = '';
	let silenci = null;
	let error = null;
	const calla = () => {
		clearTimeout(silenci);
		silenci = setTimeout(() => r.stop(), text ? 2200 : 7000);
	};
	// si el navegador no torna mai (passa en alguns mòbils), es tanca igualment i es passa al teclat
	const tope = setTimeout(() => {
		if (escolta !== r || text) return; // si ja s'ha sentit alguna cosa, el navegador va bé
		r.onend = null;
		try { r.abort(); } catch {}
		escolta = null;
		estat.escoltant = false;
		pintar();
		const t = document.getElementById('text-afegir');
		if (text.trim() && t) {
			t.value = text.replace(/\s+(i|y)\s+/gi, ', ').trim();
			document.getElementById('form-afegir')?.requestSubmit();
		} else dictarAmbTeclat();
	}, 10000);
	r.onresult = (e) => {
		text = [...e.results].map((x) => x[0].transcript.trim()).join(', ');
		const t = document.getElementById('text-afegir');
		if (t) t.value = text;
		calla();
	};
	r.onerror = (e) => (error = e.error);
	r.onend = () => {
		clearTimeout(silenci);
		clearTimeout(tope);
		escolta = null;
		estat.escoltant = false;
		pintar();
		if (error === 'language-not-supported' && idioma !== 'es-ES') return escoltar('es-ES');
		if (error === 'not-allowed') return dictarAmbTeclat('Cal deixar fer servir el micro. Mentrestant, fes servir el del teclat');
		if (['service-not-allowed', 'network', 'audio-capture'].includes(error)) return dictarAmbTeclat();
		const t = document.getElementById('text-afegir');
		const net = text.replace(/\s+(i|y)\s+/gi, ', ').trim();
		if (!net) return avisar(error === 'no-speech' ? 'No t’he sentit. Torna-ho a provar' : 'No he entès res');
		if (t) {
			t.value = net;
			document.getElementById('form-afegir')?.requestSubmit();
		}
	};
	estat.escoltant = true;
	pintar();
	try {
		r.start();
		calla();
	} catch {
		escolta = null;
		estat.escoltant = false;
		pintar();
		dictarAmbTeclat();
	}
}

// --- l'inici: el dia d'avui en una targeta, tres maneres d'apuntar, i Menjar i Casa amb el que hi ha a dins ---
const salutacio = () => {
	const h = new Date().getHours();
	return h < 6 ? 'Bona nit' : h < 14 ? 'Bon dia' : h < 21 ? 'Bona tarda' : 'Bona nit';
};
// --- els dos mons de la Llar: Nosaltres (records, calendari, regals, plans a fer) i Menjar (llista, menú, receptes, nevera).
// A baix només hi ha aquests dos botons; cada pantalla de dins porta una fletxa per tornar a la seva portada.
// (reforma del 30/11/2026) A baix hi ha quatre pestanyes: Avui, Compra, Calendari i Més. El que és dins de Més torna a Més.
// (09/12/2026) Nosaltres, Organitzar, Menjar i Més: el que és dins d'una pestanya torna a la seva portada
const MON_DE = {super: 'llista', terra: 'inici', calendari: 'organitzar', regals: 'organitzar', plans: 'organitzar', menu: 'llista', receptes: 'llista', drecera: 'mes', siono: 'inici', sobre: 'inici', pregunta: 'inici'};
const NOM_MON = {inici: 'Nosaltres', organitzar: 'Organitzar', llista: 'Menjar', mes: 'Més'};
const URL_LLAR = 'https://arnausentiscort.github.io/llar/';
const dataLlarga = () => {
	const ara = new Date();
	return `${NOMS_DIES[ara.getDay()]} ${ara.getDate()} ${deMes(ara.getMonth())}`;
};
// --- (09/12/2026) la Llar en quatre pestanyes: Nosaltres (records), Organitzar (calendari, regals, plans), Menjar i Més ---
// Les coses importants que vénen: aniversaris i dates especials a 3 setmanes, i plans dels dos a una setmana.
// Si no n'hi ha cap, Nosaltres és només el mural.
const ESPECIAL = /aniversari|cumple|natalici|sant |nadal|cap d.any|reis|san valent/i;
function importants() {
	const ara = new Date();
	const fins = (n) => new Date(ara.getFullYear(), ara.getMonth(), ara.getDate() + n);
	const vist = new Set();
	const out = [];
	for (const e of totsEvents()) {
		if (e.tipus === 'info' || e.fi < ara) continue;
		const titol = e.nom || e.titol || '';
		const esp = ESPECIAL.test(titol);
		if (!(esp && e.inici < fins(21)) && !(e.qui === JUNTS && !e.festa && e.inici < fins(7))) continue;
		const k = `${normal(titol)}|${diaDe(e.inici)}`;
		if (vist.has(k)) continue;
		vist.add(k);
		out.push({e, titol, esp});
	}
	return out.sort((a, b) => a.e.inici - b.e.inici).slice(0, 3);
}
function quanEs(d) {
	const avui = new Date();
	const n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(avui.getFullYear(), avui.getMonth(), avui.getDate())) / 864e5);
	return n <= 0 ? 'Avui' : n === 1 ? 'Demà' : n < 7 ? NOMS_DIES[d.getDay()] : `${d.getDate()} ${MESOS[d.getMonth()]}`;
}
const PETITA = (n) => (n <= 0 ? 'Avui' : n === 1 ? 'Demà' : `Falten ${n} dies`);
const diesFins = (d) => Math.round((iniciDia(diaDe(d)) - iniciDia(diaDe(new Date()))) / 864e5);
// a sota de la foto, només si hi ha res que valgui la pena: una novetat dels jocs o una data que s'acosta
function franjaImportant() {
	const altre = PERSONES.find((p) => p !== estat.qui);
	const jocs = JUNT.noves().slice(0, 1); // la que més val la pena: les altres ja es veuen a les rajoles dels jocs
	const dates = importants().filter((x) => !(x.e.sobre && jocs.some((j) => j.k === 'sobre')));
	const fila = ({e, titol, esp}) => {
		const n = diesFins(e.inici);
		const idees = esp && normal(titol).includes(normal(altre)) ? regalsDe(altre).length : 0;
		const detall = [n < 7 || !esp ? '' : PETITA(n), esp && n < 7 ? PETITA(n) : '', !esp && !e.totDia ? `a les ${horaDe(e.inici)}` : '', idees ? `${idees} ${idees === 1 ? 'idea' : 'idees'} de regal` : ''].filter(Boolean).join(', ');
		return `<button type="button" class="ve-fila" ${e.sobre ? 'data-vista="sobre"' : `data-dia-cal="${diaDe(e.inici)}"`}><span class="ve-data"><small>${DIES_CURTS[e.inici.getDay()]}</small><b>${e.inici.getDate()}</b></span><span class="fila-text"><b>${esc(titol)}</b>${detall ? `<small>${esc(detall)}</small>` : ''}</span>${icona('seguent', 18)}</button>`;
	};
	const tot = [...jocs.map((x) => `<button type="button" class="ve-fila" data-vista="${x.k}"><span class="ve-raj">${rajola(x.k, '', x.k)}</span><span class="fila-text"><b>${esc(x.gran)}</b><small>${esc(x.text)}</small></span>${icona('seguent', 18)}</button>`), ...dates.map(fila)].slice(0, 3);
	return tot.length ? `<section class="ve" aria-label="El que ve">${tot.join('')}</section>` : '';
}
function vistaNosaltres() {
	return REC.vista({ve: franjaImportant(), jocs: JUNT.peces(), terra: CASA.peuTerra()});
}
// la propera ocasió per regalar: Reis o l'aniversari, si surt al calendari
function ocasio(q) {
	const a = new Date();
	const c = [{nom: 'per Reis', es: 'és Reis', d: new Date(a.getFullYear() + (a.getMonth() || a.getDate() > 6 ? 1 : 0), 0, 6)}];
	if (q !== JUNTS) {
		const re = new RegExp(`(aniversari|cumple)\\w*( de la| del| de l| de)? ${normal(q)}`);
		for (const e of totsEvents()) if (e.fi > a && re.test(normal(e.nom ?? e.titol).replace(/['’]/g, ' '))) c.push({nom: q === estat.qui ? 'pel teu aniversari' : 'pel seu aniversari', es: q === estat.qui ? 'fas anys' : 'fa anys', d: e.inici});
	}
	const x = c.sort((p, r) => p.d - r.d)[0];
	const n = diesFins(x.d);
	return n > 60 ? '' : n > 1 ? `Falten ${n} dies ${x.nom}` : `${n ? 'Demà' : 'Avui'} ${x.es}`;
}
function vistaOrganitzar() {
	const evs = totsEvents();
	const ds = dies();
	const esPla = (e) => e.tipus !== 'info' && !e.festa;
	const setmana = ds
		.map((d) => {
			const ps = delDia(evs, d.dia).filter(esPla);
			return `<button type="button" class="org-dia${d.avui ? ' avui' : ''}" data-dia-cal="${d.dia}" aria-label="${esc(d.nom)} ${d.num}: ${ps.length ? `${ps.length} ${ps.length === 1 ? 'pla' : 'plans'}` : 'res'}"><small>${DIES_CURTS[new Date(`${d.dia}T12:00`).getDay()]}</small><b>${d.num}</b><span>${ps.slice(0, 3).map((e) => `<i class="p-${persCal(e)}"></i>`).join('')}</span></button>`;
		})
		.join('');
	// el que ve, dia per dia; el que dura uns quants dies surt un sol cop
	const vistos = new Set();
	let n = 0;
	const agenda = ds
		.map((d) => {
			const seus = delDia(evs, d.dia).filter((e) => esPla(e) && !vistos.has(claudEv(e)) && n < 7 && (vistos.add(claudEv(e)), ++n));
			return seus.length ? `<div class="ag-dia"><h3>${d.nom}</h3>${seus.map((e) => filaCal(e, d.dia)).join('')}</div>` : '';
		})
		.join('');
	const altre = PERSONES.find((p) => p !== estat.qui);
	const filaRegals = (p) => {
		const ll = regalsDe(p);
		const comprats = p === altre ? ll.filter((g) => g.comprat).length : 0;
		const nom = p === estat.qui ? 'El que vols tu' : p === JUNTS ? 'Per a casa' : `Per a ${articleDe(p)}${p}`;
		const detall = !ll.length ? 'Cap idea encara' : comprats ? `${comprats} de ${ll.length} ja tenen qui els compri` : `${ll.length} ${ll.length === 1 ? 'idea' : 'idees'}`;
		return `<button type="button" class="fila-gran" data-vista="regals" data-per="${p}">${avatar(p)}<span class="fila-text"><b>${esc(nom)}</b><small>${esc(detall)}</small></span>${icona('seguent', 18)}</button>`;
	};
	const plans = totes('idea-pla').filter((p) => !p.fet).sort((a, b) => (b.quan ?? '').localeCompare(a.quan ?? ''));
	const quan = ocasio(altre);
	return `<section class="sec">
		<div class="org-setmana">${setmana}</div>
		${agenda || '<p class="sec-text">Cap pla aquesta setmana. Potser toca fer-ne un.</p>'}
		<div class="dos-botons"><button type="button" class="boto-suau" data-apunta="">${icona('mes', 18)} Apuntar</button><button type="button" class="boto-suau" data-vista="calendari">${icona('menu', 18)} Tot el mes</button></div>
		${calendaris().length ? '' : `<button type="button" class="enllac" data-perfil>Connecta el Google Calendar de cadascú</button>`}
	</section>
	<section class="sec">
		<div class="sec-cap"><h2>Regals</h2>${quan ? `<span class="sec-nota">${esc(quan)}</span>` : ''}</div>
		${[altre, estat.qui, JUNTS].map(filaRegals).join('')}
	</section>
	<section class="sec">
		<div class="sec-cap"><h2>Per fer algun dia</h2><button type="button" class="enllac" data-vista="plans">${plans.length ? 'Tots' : 'Apuntar-ne un'}</button></div>
		${plans.length ? `<ul class="algun-dia">${plans.slice(0, 4).map((p) => `<li><button type="button" data-vista="plans"><i class="p-${persCal({qui: p.qui})}"></i>${esc(p.text)}</button></li>`).join('')}</ul>` : '<p class="sec-text">Una escapada, un restaurant, una excursió.</p>'}
		<button type="button" class="ve-fila" data-vista="siono"><span class="ve-raj">${rajola('siono', '', 'siono')}</span><span class="fila-text"><b>Us ve de gust?</b><small>Trieu-ne un amb «Sí o no»</small></span>${icona('seguent', 18)}</button>
	</section>`;
}
const avatar = (q) => (q === JUNTS ? `<span class="av av-junts">${icona('casa', 16)}</span>` : av(q));
function vistaPlans() {
	const ps = totes('idea-pla');
	const per = ps.filter((p) => !p.fet).sort((a, b) => (b.quan ?? '').localeCompare(a.quan ?? ''));
	const fets = ps.filter((p) => p.fet).sort((a, b) => (b.fetQuan ?? '').localeCompare(a.fetQuan ?? ''));
	const fila = (p) => `<li class="pla-fila${p.fet ? ' fet' : ''}"><button type="button" class="check" data-pla-fet="${p.id}" aria-pressed="${!!p.fet}" aria-label="${esc(p.text)}: ${p.fet ? 'encara no' : 'fet'}">${icona('fet', 16)}</button><span class="fila-text"><b>${esc(p.text)}</b><small>${p.qui === estat.qui ? 'Idea teva' : `Idea ${p.qui === 'Núria' ? 'de la Núria' : `de l’${esc(p.qui)}`}`}</small></span>${p.fet ? `<button type="button" class="boto-suau" data-pla-record="${p.id}">${icona('camera', 18)} Fotos</button>` : `<button type="button" class="rodo" data-pla-treure="${p.id}" aria-label="Treure ${esc(p.text)}">${icona('tancar', 18)}</button>`}</li>`;
	return `<header class="titol"><h1>Per fer algun dia</h1><p>Quan ho feu, marqueu-ho i pengeu-ne les fotos.</p></header>
	<form class="afegir" id="form-pla"><textarea id="text-pla" name="text" rows="1" aria-label="Un pla" placeholder="El ramen de Gràcia, veure aurores…" enterkeyhint="done" autocomplete="off"></textarea><button type="submit" aria-label="Afegir">${icona('mes', 22)}</button></form>
	${per.length ? `<ul class="files">${per.map(fila).join('')}</ul>` : '<p class="sec-text">Encara no n’hi ha cap. Apunteu el primer.</p>'}
	${fets.length ? `<h2 class="sub">Fets</h2><ul class="files">${fets.map(fila).join('')}</ul>` : ''}`;
}


// de què és un plat (carn, peix, pasta...), mirant el nom i els ingredients de la recepta: només per orientar-se
const TIPUS_PLAT = [
	['peix', 'Peix', /salm[oo]|tonyina|bacall|lluc|llu[cc]|gambes|calamar|sipia|sepia|musclo|peix|anxov|sardin|rap\b/],
	['carn', 'Carn', /bistec|filet|entrecot|pollastre|vedella|porc|xai|conill|carn|hamburgues|mandonguill|pernil|botifarr|llom|gall dindi|salsitx|chorizo|bacon|cansalada/],
	['pasta', 'Pasta', /pasta|macarron|espaguet|tallarin|fideu|lasany|canelons|gnocchi|ravioli|pizza/],
	['arros', 'Arròs', /arr[oo]s|paella|risotto/],
	['llegums', 'Llegums', /llenti|cigron|monget|fesol|pesol|pesol|hummus|soja/],
	['ous', 'Ous', /truita|\bous?\b|ou ferrat|remenat/],
	['verdura', 'Verdura', /amanida|crema|verdur|carbass|broquil|broquil|espinac|patata|carbasso|alberg|sopa|bledes|porro|tomaquet/],
];
function tipusPlat(a) {
	const r = a.recepta && estat.files[a.recepta]?.o;
	const text = normal(`${a.nom} ${r ? ingredientsDe(r).map((i) => i.nom).join(' ') : ''}`);
	const nomSol = normal(a.nom);
	// primer el nom, i mana el que surt abans ("arròs amb pollastre" és arròs; "lasanya de carn", pasta); si no diu res, els ingredients
	const delNom = TIPUS_PLAT.map((x) => [x, nomSol.search(x[2])]).filter(([, i]) => i >= 0).sort((p, q) => p[1] - q[1])[0];
	return delNom?.[0] ?? TIPUS_PLAT.find(([, , re]) => re.test(text)) ?? null;
}
const DIES_CURTS = ['dg', 'dl', 'dt', 'dc', 'dj', 'dv', 'ds'];
// qui menja què en un àpat: per a cada persona, els seus plats o on és si menja fora
function quiMenja(seus, fora) {
	return PERSONES.map((p) => {
		const f = fora.find((x) => x.qui === p);
		return {qui: p, fora: f ? (f.e.partit ? `Partit, ${horaDe(f.e.inici)}` : f.e.nom ?? f.e.titol) : null, plats: f ? [] : seus.filter((a) => perDe(a).includes(p))};
	});
}
// un emoji per plat i per lloc: la setmana s'entén d'un cop d'ull
const EMOJI_TIPUS = {peix: '🐟', carn: '🥩', pasta: '🍝', arros: '🍚', llegums: '🫘', ous: '🍳', verdura: '🥦'};
function emojiPlat(a) {
	const n = normal(a.nom);
	if (/gyoza|dumpling|empanad/.test(n)) return '🥟';
	if (/pizza/.test(n)) return '🍕';
	if (/hamburgues/.test(n)) return '🍔';
	if (/sopa|caldo|brou/.test(n)) return '🍲';
	if (/amanida/.test(n)) return '🥗';
	return EMOJI_TIPUS[tipusPlat(a)?.[0]] ?? '🍽️';
}
// el menú de la setmana: dia, dinar i sopar. El petit (Menjar) és una graella; el sencer, dia per dia amb tot el nom
function apatsDe(d, m, apats, evs) {
	const seus = apats.filter((a) => a.dia === d.dia && momentDe(a) === m);
	const fora = foraDeCasa(evs, d.dia).filter((x) => x.apat === m);
	const linies = quiMenja(seus, fora);
	const igual = !fora.length && linies.every((l) => l.plats.map((a) => a.id).join() === linies[0].plats.map((a) => a.id).join());
	return {seus, fora, linies, igual, ningu: fora.length === PERSONES.length};
}
const obreApat = (d, m, x) => (x.seus.length || x.ningu ? `data-apat-veu="${d.dia}" data-moment="${m}"` : `data-obrir-dia="${d.dia}" data-moment="${m}"`);
const nomPlats = (ps) => ps.map((a) => a.nom).join(', ');
const diuApat = (d, m, x) => `${d.nom}, ${m}: ${x.igual ? nomPlats(x.seus) || 'triar' : x.linies.map((l) => `${l.qui}, ${l.fora ?? (nomPlats(l.plats) || 'res')}`).join('. ')}`;
function graellaMenu(ds) {
	const apats = totes('apat');
	const evs = totsEvents();
	const cela = (d, m) => {
		const x = apatsDe(d, m, apats, evs);
		const cos = !x.seus.length && !x.fora.length ? icona('mes', 18)
			: x.igual ? esc(nomPlats(x.seus))
			: x.ningu ? `<em>${esc([...new Set(x.linies.map((l) => l.fora))].join(', '))}</em>`
			: x.linies.map((l) => `<span class="mc-p"><i class="p-${persCal({qui: l.qui})}">${l.qui[0]}</i>${l.fora ? `<em>${esc(l.fora)}</em>` : esc(nomPlats(l.plats)) || '<em>res</em>'}</span>`).join('');
		return `<button type="button" class="mc${x.seus.length || x.fora.length ? '' : ' mc-buit'}" ${obreApat(d, m, x)} aria-label="${esc(diuApat(d, m, x))}">${cos}</button>`;
	};
	return `<div class="menu"><div class="menu-cap"><span></span><span>Dinar</span><span>Sopar</span></div>${ds
		.map((d) => `<div class="md${d.avui ? ' avui' : ''}"><div class="md-dia"><small>${DIES_CURTS[new Date(`${d.dia}T12:00`).getDay()]}</small><b>${d.num}</b></div>${cela(d, 'dinar')}${cela(d, 'sopar')}</div>`)
		.join('')}</div>`;
}
function vistaMenu() {
	const ds = dies();
	const apats = totes('apat');
	const evs = totsEvents();
	const n = apats.filter((a) => ds.some((d) => d.dia === a.dia)).length;
	const nev = nevera();
	const plat = (a) => `<span class="mn-plat">${dibuix(emojiPlat(a), 20)}<span>${esc(a.nom)}${a.tipus === 'tupper' ? '<small>De la nevera</small>' : a.estat === 'proposta' ? '<small>Proposta</small>' : ''}</span></span>`;
	const fila = (d, m, ic) => {
		const x = apatsDe(d, m, apats, evs);
		const tupper = !x.seus.length && !x.ningu && nev.find((t) => (t.des ?? '') <= d.dia);
		const cos = !x.seus.length && !x.fora.length ? `<span class="mn-buit">Triar ${m === 'dinar' ? 'el dinar' : 'el sopar'}</span>`
			: x.igual ? `${x.seus.map(plat).join('')}${perDe(x.seus[0]).length === 1 ? `<small>Només ${esc(perDe(x.seus[0])[0])}</small>` : ''}`
			: x.linies.every((l) => l.fora && l.fora === x.linies[0].fora) ? `<span class="mn-p"><span class="av av-junts"></span><em>${esc(x.linies[0].fora)}</em></span>`
			: x.linies.map((l) => `<span class="mn-p">${av(l.qui)}${l.fora ? `<em>${esc(l.fora)}</em>` : l.plats.length ? esc(nomPlats(l.plats)) : '<em>Encara res</em>'}</span>`).join('');
		return `<div class="mn-fila"><button type="button" ${obreApat(d, m, x)} aria-label="${esc(diuApat(d, m, x))}"><span class="mn-ic">${icona(ic, 18)}</span><span class="mn-cos">${cos}</span></button>${tupper ? `<button type="button" class="mn-tupper" data-de-nevera="${tupper.id}" data-dia="${d.dia}" data-moment="${m}">${icona('tupper', 16)} ${esc(tupper.nom)}?</button>` : ''}</div>`;
	};
	return `<header class="titol"><h1>El menú</h1></header>
	${n ? `<button type="button" class="enllac sota-titol" data-enviar="menu">${icona('xat', 18)} Enviar-lo per WhatsApp</button>` : ''}
	<div class="mn-dies">${ds.map((d) => `<section class="mn-dia${d.avui ? ' avui' : ''}"><h2>${d.nom} <small>${d.num}</small></h2>${fila(d, 'dinar', 'sol')}${fila(d, 'sopar', 'lluna')}</section>`).join('')}</div>
	<section class="sec nevera">
		<h2>A la nevera</h2>
		${nev.length ? `<div class="fitxes">${nev.map((x) => `<button type="button" class="fitxa" data-nevera="${x.id}">${icona('tupper', 18)}${esc(x.nom)}<b>×${xifra(x.racions)}</b></button>`).join('')}</div>` : '<p class="sec-text">Buida. Apunta-hi els tuppers i sortiran quan trieu què menjar.</p>'}
		<form id="form-nevera" class="afegir"><input name="text" id="text-nevera" aria-label="Què hi ha a la nevera" placeholder="2 tuppers de llenties" autocomplete="off" enterkeyhint="done"><button type="submit" aria-label="Afegir a la nevera">${icona('mes', 22)}</button></form>
	</section>`;
}
// un àpat del menú: el que hi ha, treure'l, acceptar una proposta o posar-hi un altre plat
function fullApat({dia, moment}) {
	const x = apatsDe({dia}, moment, totes('apat'), totsEvents());
	return `<h2>${moment === 'dinar' ? 'Dinar' : 'Sopar'}, ${titolDia(dia).toLowerCase()}</h2>
	${x.seus.map(filaApat).join('')}
	${x.fora.map((f) => `<p class="fora-fila">${av(f.qui)}<span>${esc(f.e.nom ?? f.e.titol)}<small>${f.qui === estat.qui ? 'No hi ets' : 'No hi és'}, surt al calendari</small></span></p>`).join('')}
	<div class="dos-botons"><button type="button" class="boto-suau" data-obrir-dia="${dia}" data-moment="${moment}">${icona('mes', 18)} ${x.seus.length ? 'Un altre plat' : 'Triar un plat'}</button><button type="button" class="boto-suau" data-dia-cal="${dia}">${icona('menu', 18)} El dia</button></div>`;
}
// triar què es menja: per a qui, quants tuppers, i d'on surt (la nevera, una cosa ràpida, una recepta o un plat fet)
function fullPlat(full) {
	const {dia, moment} = full;
	const per = full.per;
	const rs = receptesOrdenades();
	const rapides = rs.filter(esRapida);
	const nev = nevera();
	const racions = per.length + (full.tuppers ?? 0);
	const d = new Date(`${dia}T12:00`);
	const quan = dia === diaDe(new Date()) ? 'avui' : dia === demaDe(diaDe(new Date())) ? 'demà' : `${NOMS_DIES[d.getDay()].toLowerCase()} ${d.getDate()}`;
	const fila = (r) =>
		`<li data-nom="${esc(normal(`${r.nom} ${ingredientsDe(r).map((i) => i.nom).join(' ')}`))}"><button type="button" data-apat="${r.id}"><b>${esc(r.nom)}</b><small>${esc(resumIngredients(r))}</small></button></li>`;
	return `<h2>Què menjareu ${quan}?</h2>
	<div class="plat-opcions">
		<div class="segment">${MOMENTS.map(([m, ic, nom]) => `<button type="button" data-plat-moment="${m}" aria-pressed="${m === moment}">${ic} ${nom}</button>`).join('')}</div>
		<div class="plat-per-tria"><span>Per a</span>${PERSONES.map((p) => `<button type="button" class="persona-xip${per.includes(p) ? ' actiu' : ''}" data-plat-per="${p}" aria-pressed="${per.includes(p)}">${av(p)} ${p}</button>`).join('')}</div>
		<div class="plat-tuppers"><span>Tuppers per a després</span><div class="ing-q-grup"><button type="button" class="ing-pas" data-plat-tupper="-1" aria-label="Menys">−</button><b>${full.tuppers ?? 0}</b><button type="button" class="ing-pas" data-plat-tupper="1" aria-label="Més">+</button></div></div>
		<p class="plat-racions">${racions} ${racions === 1 ? 'ració' : 'racions'}: les receptes són per a dos, així que els ingredients ${racions === 2 ? 'van tal qual' : racions < 2 ? 'van a la meitat' : `es multipliquen per ${xifra(racions / 2)}`}.${full.tuppers ? ' Els tuppers aniran sols a la nevera.' : ''}</p>
	</div>
	${nev.length ? `<h3 class="plat-sub">De la nevera</h3><ul class="triar">${nev.map((x) => `<li><button type="button" data-de-nevera="${x.id}"><b>${icona('tupper', 14)} ${esc(x.nom)}</b><small>${x.racions === 1 ? '1 ració' : `${xifra(x.racions)} racions`}</small></button></li>`).join('')}</ul>` : ''}
	${rapides.length ? `<h3 class="plat-sub">Si fa pal cuinar</h3><ul class="triar">${rapides.map(fila).join('')}</ul>` : ''}
	<h3 class="plat-sub">Les receptes</h3>
	<label class="cerca">${icona('cerca', 17)}<input type="search" id="cerca-plat" placeholder="Cercar un plat" autocomplete="off"></label>
	<ul class="triar receptes-triar">${rs.filter((r) => !esRapida(r)).map(fila).join('')}</ul>
	<h3 class="plat-sub">Una altra cosa</h3>
	<form id="form-plat-lliure" class="plat-lliure">
		<input name="nom" placeholder="Un plat fet, sopar fora, pizza del súper…" autocomplete="off" required>
		<button type="submit" aria-label="Afegir">${icona('mes', 18)}</button>
	</form>
	<label class="comprar-tambe"><input type="checkbox" name="comprar" form="form-plat-lliure"> Posar-lo també a la llista de la compra</label>`;
}
// la nevera, una cosa: quantes racions queden, menjar-la un dia o dir que s'ha acabat
function fullNevera(id) {
	const x = estat.files[id]?.o;
	if (!x) return '<h2>Ja no hi és</h2>';
	const avui = diaDe(new Date());
	const dema = demaDe(avui);
	const opcions = [[avui, 'dinar', 'Avui dinar'], [avui, 'sopar', 'Avui sopar'], [dema, 'dinar', 'Demà dinar'], [dema, 'sopar', 'Demà sopar']].filter(([d, m]) => !(d === avui && m === 'dinar' && new Date().getHours() >= 16));
	return `<h2>${icona('tupper', 20)} ${esc(x.nom)}</h2>
	<div class="plat-tuppers"><span>Racions</span><div class="ing-q-grup"><button type="button" class="ing-pas" data-nevera-pas="-1" data-id="${id}" aria-label="Menys">−</button><b>${xifra(x.racions)}</b><button type="button" class="ing-pas" data-nevera-pas="1" data-id="${id}" aria-label="Més">+</button></div></div>
	<h3 class="plat-sub">Menjar-ne</h3>
	<div class="nevera-quan">${opcions.map(([d, m, nom]) => `<button type="button" class="boto-suau" data-de-nevera="${id}" data-dia="${d}" data-moment="${m}">${nom}</button>`).join('')}</div>
	<button type="button" class="boto-perill" data-nevera-acabat="${id}">${icona('paperera', 16)} Ja s’ha acabat</button>`;
}
// "2 tuppers de llenties", "mig pollastre", "pizza" → {nom, racions}
function llegirNevera(text) {
	const m = text.trim().match(/^(\d+(?:[.,]\d+)?|un|una|dos|dues|tres|quatre|mig|mitja)\s+(?:(?:tuppers?|racions?|plats?)\s+)?(?:(?:de|d['’])\s*)?(.+)$/i);
	const nombres = {un: 1, una: 1, dos: 2, dues: 2, tres: 3, quatre: 4, mig: 1, mitja: 1};
	if (!m) return {nom: majuscula(text.trim()), racions: 1};
	return {nom: majuscula(m[2].trim()), racions: Number(nombres[m[1].toLowerCase()] ?? m[1].replace(',', '.')) || 1};
}

// --- el receptari ---
const receptesOrdenades = () => totes('recepta').sort((a, b) => a.nom.localeCompare(b.nom, 'ca'));
// "3 ous · 1 paquet de pasta · bacon +2"
const resumIngredients = (r) => {
	const i = perComprar(r);
	return i.slice(0, 3).map(textIngredient).join(' · ') + (i.length > 3 ? ` +${i.length - 3}` : '') || 'Tot del rebost';
};
// quan el vau menjar per última vegada, en paraules ("fa 3 setmanes")
function ultimCop(id) {
	const avui = diaDe(new Date());
	const d = totes('apat').filter((a) => a.recepta === id && a.dia <= avui).map((a) => a.dia).sort().at(-1);
	if (!d) return '';
	const n = -diesFins(new Date(`${d}T12:00`));
	return n === 0 ? 'avui' : n === 1 ? 'ahir' : n < 14 ? `fa ${n} dies` : n < 60 ? `fa ${Math.round(n / 7)} setmanes` : `fa ${Math.round(n / 30)} mesos`;
}
function vistaReceptes() {
	const rs = receptesOrdenades();
	return `<header class="titol"><h1>Receptes</h1></header>
	<div class="eines-receptes">
		<label class="cerca">${icona('cerca', 20)}<input type="search" id="cerca-receptes" aria-label="Cercar una recepta" placeholder="Plat o ingredient" autocomplete="off"></label>
		<button type="button" class="boto-suau" data-recepta="">${icona('mes', 18)} Nova</button>
	</div>
	<ul class="files receptes">${rs
		.map((r) => {
			const quan = ultimCop(r.id);
			return `<li data-nom="${esc(normal(`${r.nom} ${ingredientsDe(r).map((i) => i.nom).join(' ')}`))}"><button type="button" class="recepta" data-recepta="${r.id}"><span class="ic">${dibuix(emojiPlat({nom: r.nom, recepta: r.id}), 24)}</span><span class="fila-text"><b>${esc(r.nom)}</b><small>${esc(resumIngredients(r))}</small></span>${quan ? `<span class="recepta-quan">${quan}</span>` : ''}</button></li>`;
		})
		.join('')}</ul>
	${rs.length ? '' : '<p class="sec-text">Encara no n’hi ha cap. Comenceu per la que feu cada setmana.</p>'}
	<p class="buit-cerca" hidden>Cap recepta amb aquest nom.</p>`;
}

// --- els regals: la llista de cadascú, com la de la compra però del que li faria il·lusió ---
// Cadascú apunta el que vol (ho veuen tots dos) i també pot apuntar idees secretes per a l'altre (només les veu qui les
// apunta). Quan algú diu "el compro jo", l'altre no ho veu a la seva llista: és sorpresa, i així no en compreu dos.
// (Va tot xifrat amb el mateix codi de casa: amagat vol dir que l'app no ho ensenya, no que l'altre no ho pugui desxifrar.)
// a més de la llista de cadascú, hi ha la dels dos ("Junts"): el que us faria il·lusió a casa; no és sorpresa per a ningú
const JUNTS = 'Junts';
const perRegals = () => ([...PERSONES, JUNTS].includes(estat.perRegals) ? estat.perRegals : estat.qui);
const articleDe = (q) => (q === 'Núria' ? 'la ' : /^[AEIOU]/.test(q) ? 'l’' : 'el ');
// una icona per a cada tipus de regal (si no n'hi ha cap, el paquet)
const ICONES_REGAL = [
	['sabates, sabatilles, bambes, zapatillas, zapatos, runners', '👟'], ['pala, padel, raqueta, tennis', '🎾'], ['classes, clases, curs, curso', '🎓'],
	['mobles, muebles, cadira, silla, taula, mesa, sofa, estanteria, lampara, llum', '🛋️'], ['funda, carcassa, tablet, ipad, mobil, movil', '📱'],
	['gorro, gorra, barret, bufanda', '🧢'], ['caixa d eines, caja de herramientas, eines, herramientas', '🧰'], ['echo, alexa, altaveu, altavoz, homepod', '🔊'],
	['nanoleaf, bombeta, bombilla, led', '💡'], ['cascos, auriculars, auriculares, headphones, airpods', '🎧'], ['colonia, perfum, perfume', '🌸'],
	['secador, planxa, plancha, rizador', '💨'], ['ulleres de busseig, ulleres de bucejar, ulleres de buceja, gafas de buceo, aletes, aletas, snorkel, busseig, bucejar, buceo', '🤿'],
	['ulleres de sol, gafas de sol, ulleres, gafas', '🕶️'], ['serum, kerastase, crema, xampu, champu, mascarilla', '🧴'], ['pinta, peine, raspall, cepillo', '🪮'],
	['contorno, contorn, make up, maquillatge, maquillaje, eyeliner, polvos, pols, pintallavis, labial, rimel, bronceadores, matizantes', '💄'],
	['llencols, llencol, sabanas, sabana, llit, cama, matalas, colchon, nordic, edredon', '🛏️'], ['llibre, llibres, libro, libros', '📚'], ['gopro, camera, camara', '📷'], ['dron, drone', '🚁'], ['bolso, bossa, bolsa, motxilla, mochila, gortari', '👜'],
	['joc, juego, cartes, cartas, puzzle', '🃏'], ['gym, gimnas, gimnasio, velcro, turmelleres, tobilleras, peses, pesas', '🏋️'], ['rellotge, reloj, smartwatch', '⌚'],
	['samarreta, camiseta, jersei, jersey, jaqueta, chaqueta, abric, abrigo, pantalons, pantalones, vestit, vestido, roba, ropa', '👕'], ['viatge, viaje, escapada, hotel', '✈️'],
	['sopar, cena, restaurant, restaurante', '🍽️'], ['entrades, entradas, concert, concierto', '🎟️'], ['joia, joya, collaret, collar, arracades, pendientes, anell, anillo, polsera, pulsera', '💍'],
	['planta, flors, flores', '🪴'], ['consola, play, playstation, switch, xbox, videojoc, videojuego', '🎮'],
]
	.flatMap(([ps, ic]) => ps.split(',').map((x) => [normal(x).replace(/['’·]/g, ' '), ic]))
	.sort((a, b) => b[0].length - a[0].length);
function iconaRegal(nom) {
	const n = ` ${normal(nom).replace(/['’·!?.,:()/]/g, ' ')} `;
	for (const [p, ic] of ICONES_REGAL) if (new RegExp(`[ ]${p}(s|es)?[ ]`).test(n)) return ic;
	return '🎁';
}
// el que es veu de cada llista: la teva, sense les idees secretes de l'altre; la de l'altre, amb les teves
const regalsDe = (per) =>
	totes('regal')
		.filter((g) => g.per === per && !g.donat && (!g.secret || g.qui === estat.qui))
		.sort((a, b) => (a.quan ?? '').localeCompare(b.quan ?? ''));
// una línia → {nom, nota}: "Echo Dot: que sigui Matter" i "Caixa d'eines (les eines ja les tinc)" porten nota
function llegirRegal(linia) {
	let l = linia.replace(/^[\s\-*•·]+/, '').trim();
	let nota = '';
	const dosPunts = l.indexOf(':');
	const parentesi = l.indexOf(' (');
	const coma = l.indexOf(', ');
	const barra = l.indexOf('|');
	if (barra > 1) [l, nota] = [l.slice(0, barra), l.slice(barra + 1)];
	else if (dosPunts > 1 && dosPunts < 45) [l, nota] = [l.slice(0, dosPunts), l.slice(dosPunts + 1)];
	else if (parentesi > 1) [l, nota] = [l.slice(0, parentesi), l.slice(parentesi + 2).replace(/\)[\s.]*$/, '')];
	else if (l.length > 45 && coma > 8) [l, nota] = [l.slice(0, coma), l.slice(coma + 2)];
	return {nom: majuscula(l.replace(/!{2,}/g, '!').replace(/[\s.!¡]+$/, '').trim()), nota: nota.replace(/^[\s.]+|[\s.]+$/g, '').trim()};
}
// el que s'escriu o s'enganxa: una cosa per línia. Si hi ha "Arnau:" o "Núria:", el que ve a sota va a la llista de cadascú
function trossosRegals(text, per) {
	const fora = [];
	let qui = per;
	let demanat = false; // sota un "Núria:" és el que ella ha demanat, no una idea secreta
	let buida = true; // si la línia d'abans era buida
	for (const linia of String(text ?? '').split(/\r?\n/)) {
		const l = linia.trim();
		const ambBuida = buida;
		buida = !l;
		if (!l) continue;
		// el capçal de cada llista: "Arnau:", "Núria:" (o mig nom, si s'ha copiat tallat: "au:")
		const capcal = l.match(/^([a-zà-ü]{2,8})\s*:\s*$/i) ?? l.match(/^(arnau|n[uú]ria)\s*$/i);
		const de = capcal && PERSONES.find((p) => normal(p) === normal(capcal[1]) || normal(p).endsWith(normal(capcal[1])) || normal(p).startsWith(normal(capcal[1])));
		if (de) {
			qui = de;
			demanat = true;
			continue;
		}
		// una línia que comença amb parèntesi completa la d'abans ("llibres!" i a sota quins)
		if (/^[(…]/.test(l) && fora.length) {
			const ant = fora[fora.length - 1];
			ant.nota = [ant.nota, l.replace(/^\(/, '').replace(/[)\s.…]+$/, '').trim()].filter(Boolean).join(' · ');
			continue;
		}
		const g = llegirRegal(l);
		// una marca sola en majúscules ("KERASTASE") i just a sota el producte: és un regal sol
		const ant = fora[fora.length - 1];
		if (!ambBuida && ant && !ant.nota && /^[A-ZÀ-Ü0-9'’ -]{3,20}$/.test(ant.cru) && !/^[A-ZÀ-Ü0-9'’ -]+$/.test(g.nom)) {
			ant.nom = `${majuscula(ant.nom.toLowerCase())} ${g.nom}`;
			ant.nota = g.nota;
			ant.cru = l;
			continue;
		}
		if (g.nom.length > 1) fora.push({...g, per: qui, demanat, cru: l});
	}
	return fora;
}
function afegirRegals(llista, secreta) {
	// la idea secreta que té l'altre no compta: dir «Ja hi era» la descobriria
	const hiSon = new Set(totes('regal').filter((g) => !g.donat && !(g.secret && g.qui !== estat.qui)).map((g) => `${g.per}|${normal(g.nom)}`));
	let n = 0;
	for (const g of llista) {
		const k = `${g.per}|${normal(g.nom)}`;
		// "COLONIA!" quan ja hi ha "Colonia buena": és la mateixa (dit amb més ganes)
		if (hiSon.has(k) || [...hiSon].some((x) => x.startsWith(`${k} `))) continue;
		hiSon.add(k);
		// a la llista de l'altre és una idea secreta si el botó ho diu; el que ve d'un "Núria:" enganxat ho ha demanat ella
		const secret = g.per !== estat.qui && g.per !== JUNTS && secreta && !g.demanat;
		tocar(nouId(), {t: 'regal', per: g.per, nom: g.nom, nota: g.nota, enllac: '', secret, qui: estat.qui, quan: ara(), comprat: null, donat: false});
		n++;
	}
	return n;
}
function filaRegal(g) {
	const meu = g.per === estat.qui;
	const marques = [
		g.nota ? `<small class="nota">${esc(g.nota)}</small>` : '',
		g.secret ? `<small class="secret">${icona('secret', 15)} ${majuscula(articleDe(g.per))}${esc(g.per)} no la veu</small>` : '',
		!g.secret && g.qui !== g.per && g.qui !== estat.qui ? `<small>L’ha apuntat ${articleDe(g.qui)}${esc(g.qui)}</small>` : '',
	].join('');
	const enllac = g.enllac ? `<a class="regal-enllac" href="${esc(g.enllac)}" target="_blank" rel="noopener" aria-label="Obrir l’enllaç">${icona('enllac', 16)}</a>` : '';
	const compra = meu
		? ''
		: g.comprat
			? g.comprat.qui === estat.qui
				? `<button type="button" class="regal-compro fet" data-no-compro="${g.id}">${icona('fet', 14)} El compres tu</button>`
				: `<span class="regal-compro altre">${av(g.comprat.qui)} El compra ${articleDe(g.comprat.qui)}${esc(g.comprat.qui)}</span>`
			: `<button type="button" class="regal-compro" data-compro="${g.id}">El compro jo</button>`;
	return `<li class="regal${g.comprat && !meu ? ' comprat' : ''}"><button type="button" class="regal-cos" data-regal="${g.id}"><span class="ic">${dibuix(iconaRegal(g.nom), 24)}</span><span class="regal-text"><b>${esc(g.nom)}</b>${marques}</span></button>${enllac}${compra}</li>`;
}
function vistaRegals() {
	const per = perRegals();
	const meu = per === estat.qui;
	const llista = regalsDe(per);
	const comprats = llista.filter((g) => g.comprat).length;
	const junts = per === JUNTS;
	const aqui = junts ? 'els dos' : `${articleDe(per)}${per}`;
	return `<header class="titol"><h1>Regals</h1></header>
	<div class="segment per-qui">${PERSONES.map((p) => `<button type="button" data-per="${p}" aria-pressed="${p === per}">${av(p)}${p === estat.qui ? 'Els meus' : p}</button>`).join('')}<button type="button" data-per="${JUNTS}" aria-pressed="${junts}">${avatar(JUNTS)}Dels dos</button></div>
	<form class="afegir" id="form-regal">
		<textarea id="text-regal" name="text" rows="1" placeholder="${meu ? 'Què t’agradaria?' : junts ? 'Una idea per a casa' : `Una idea per a ${aqui}`}" enterkeyhint="done" autocomplete="off" autocorrect="on"></textarea>
		<button type="submit" aria-label="Afegir">${icona('mes', 22)}</button>
	</form>
	${meu || junts ? '' : `<button type="button" class="secreta${estat.secreta ? ' actiu' : ''}" data-secreta aria-pressed="${estat.secreta}"><span class="check">${icona('fet', 16)}</span>Que ${aqui} no ho vegi</button>`}
	<p class="sec-text">${junts ? 'Ho veieu tots dos. Qui el compra, que ho marqui.' : meu ? `Quan ${articleDe(PERSONES.find((p) => p !== estat.qui))}${PERSONES.find((p) => p !== estat.qui)} te’n compri un, tu no ho veuràs.` : `Marca el que li compres: ${aqui} no ho veurà.`}</p>
	${
		llista.length
			? `${!meu && comprats ? `<h2 class="sub">${comprats} de ${llista.length} ja tenen qui els compri</h2>` : ''}<ul class="regals">${llista.map(filaRegal).join('')}</ul>`
			: `<div class="buit"><span class="buit-raj">${rajola('sobre', '', 'sobre').repeat(3)}</span><b>${meu ? 'Encara no hi ha res' : junts ? 'Encara no hi ha res per a casa' : `${majuscula(aqui)} encara no hi ha posat res`}</b><p>${meu ? 'Apunta a dalt el que t’agradaria: unes sabates, un llibre, una escapada…' : junts ? 'Apunta-hi el que us faria il·lusió als dos: uns llençols, una estanteria…' : 'Apunta-hi idees: només les veuràs tu.'}</p><button type="button" class="enllac" data-perfil>Els teniu apuntats amb un altre codi?</button></div>`
	}
	<p class="pista">Per enganxar-ne uns quants, posa’n un a cada línia. Amb «Arnau:» i «Núria:» a sobre, cada part va a la seva llista.</p>`;
}
function fullRegal(id) {
	const g = estat.files[id]?.o;
	if (!g) return '<h2>Aquest regal ja no hi és</h2>';
	const meu = g.per === estat.qui;
	return `<h2>${meu ? 'El teu regal' : g.per === JUNTS ? 'Regal dels dos' : `Per a ${articleDe(g.per)}${esc(g.per)}`}</h2>
	<form id="form-regal-edit" class="form-recepta" data-id="${id}">
		<label>Què<input name="nom" value="${esc(g.nom)}" required autocomplete="off"></label>
		<label>Detalls (talla, color, model…)<textarea name="nota" rows="3" placeholder="Opcional">${esc(g.nota ?? '')}</textarea></label>
		<label>Enllaç<input name="enllac" type="url" inputmode="url" value="${esc(g.enllac ?? '')}" placeholder="https://… (opcional)" autocomplete="off"></label>
		<button type="submit" class="boto-gran">Desar</button>
	</form>
	<div class="full-botons">${
		!meu && g.comprat?.qui === estat.qui ? `<button type="button" class="boto-suau" data-donat="${id}">${icona('regal', 16)} Ja l’hi he donat</button>` : '<span></span>'
	}<button type="button" class="boto-perill" data-esborrar-regal="${id}">${icona('paperera', 16)} Esborrar</button></div>`;
}

// --- el calendari: els Google Calendar de tots dos, llegits amb l'enllaç secret (.ics) ---
// Cada un enganxa el seu enllaç al perfil (es desa xifrat, com tot). Google no deixa que una web el llegeixi directament,
// així que passa per la funció "calendari" del Supabase (supabase-calendari.ts), que el va a buscar i el torna.
// Hi ha dues menes de calendari: els plans de cadascú i els "d'informació" (qui és a Reus), que es veuen com a franges.
// el nom que Supabase va posar a la funció del pont quan es va crear (supabase-calendari.ts)
const FUNCIO_CALENDARI = 'swift-processor';
const calendaris = () => totes('calendari');
const DIES_SETMANA = ['dl', 'dt', 'dc', 'dj', 'dv', 'ds', 'dg'];
const MESOS_LLARGS = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];
const deMes = (m) => (/^[aeiou]/.test(MESOS_LLARGS[m]) ? `d’${MESOS_LLARGS[m]}` : `de ${MESOS_LLARGS[m]}`);
const desfer = (s) => s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
// "20261206" (tot el dia), "20261206T210000Z" (UTC) o amb TZID (hora d'aquí)
function dataIcs(v) {
	const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/);
	if (!m) return null;
	const [, a, me, d, h = '0', mi = '0', s = '0', z] = m;
	return z ? new Date(Date.UTC(+a, +me - 1, +d, +h, +mi, +s)) : new Date(+a, +me - 1, +d, +h, +mi, +s);
}
function llegirIcs(text) {
	const evs = [];
	let e = null;
	for (const l of text.replace(/\r/g, '').replace(/\n[ \t]/g, '').split('\n')) {
		if (l === 'BEGIN:VEVENT') e = {};
		else if (l === 'END:VEVENT') {
			if (e?.inici && e.estat !== 'CANCELLED') evs.push(e);
			e = null;
		} else if (e) {
			const i = l.indexOf(':');
			if (i < 0) continue;
			const [nom, ...params] = l.slice(0, i).split(';');
			const val = l.slice(i + 1);
			if (nom === 'SUMMARY') e.titol = desfer(val);
			else if (nom === 'LOCATION') e.lloc = desfer(val);
			else if (nom === 'DTSTART') [e.inici, e.totDia] = [dataIcs(val), params.includes('VALUE=DATE') || /^\d{8}$/.test(val)];
			else if (nom === 'DTEND') e.fi = dataIcs(val);
			else if (nom === 'RRULE') e.regla = Object.fromEntries(val.split(';').map((x) => x.split('=')));
			else if (nom === 'EXDATE') (e.excepte ??= []).push(...val.split(',').map((v) => dataIcs(v)?.getTime()));
			else if (nom === 'RECURRENCE-ID') e.recId = dataIcs(val)?.getTime();
			else if (nom === 'UID') e.uid = val;
			else if (nom === 'STATUS') e.estat = val;
		}
	}
	return evs;
}
// els que es repeteixen (cada setmana, cada any...), desplegats entre dues dates
const DIES_ICS = {MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 0};
const mouDies = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, d.getHours(), d.getMinutes(), d.getSeconds()); // per calendari: un dia pot tenir 23 o 25 hores
function desplegar(evs, des, fins) {
	const fora = [];
	const canviats = new Set(evs.filter((e) => e.recId).map((e) => `${e.uid}|${e.recId}`));
	for (const e of evs) {
		const dura = (e.fi ?? e.inici).getTime() - e.inici.getTime() || 36e5;
		const nDies = e.totDia ? Math.max(1, Math.round(((e.fi ?? e.inici) - e.inici) / 864e5)) : 0;
		const posa = (ini) => {
			const fi = e.totDia ? mouDies(ini, nDies) : new Date(ini.getTime() + dura);
			if (fi > des && ini < fins && !e.excepte?.includes(ini.getTime()) && !(e.regla && canviats.has(`${e.uid}|${ini.getTime()}`)))
				fora.push({titol: e.titol ?? '(sense títol)', lloc: e.lloc ?? '', totDia: e.totDia, inici: ini, fi});
		};
		if (!e.regla) {
			posa(e.inici);
			continue;
		}
		const r = e.regla;
		const cada = Math.max(1, Number(r.INTERVAL ?? 1));
		const maxim = Number(r.COUNT ?? 1e9);
		let final = r.UNTIL ? dataIcs(r.UNTIL) : fins;
		if (r.UNTIL && !r.UNTIL.includes('T')) final = new Date(mouDies(final, 1) - 1); // fins a un dia: aquell dia hi entra
		if (!final || final > fins) final = fins;
		const i0 = e.inici;
		const dia = (a, m, d) => new Date(a, m, d, i0.getHours(), i0.getMinutes(), i0.getSeconds());
		const llista = (x) => (x ? x.split(',') : null);
		const perDia = llista(r.BYDAY)?.map((d) => ({dia: DIES_ICS[d.slice(-2)], quin: parseInt(d, 10) || 0})); // «1MO»: el primer dilluns; «-1FR»: l'últim divendres
		// els dies d'un mes que toquen (els que no existeixen, com el 31 d'abril, no hi són)
		const delMes = (a, m) => {
			const ultim = new Date(a, m + 1, 0).getDate();
			let ds;
			if (r.BYMONTHDAY) ds = llista(r.BYMONTHDAY).map((x) => (Number(x) < 0 ? ultim + 1 + Number(x) : Number(x)));
			else if (perDia)
				ds = perDia.flatMap(({dia: w, quin}) => {
					const tots = Array.from({length: ultim}, (_, x) => x + 1).filter((x) => new Date(a, m, x).getDay() === w);
					return quin ? [tots.at(quin > 0 ? quin - 1 : quin)].filter(Boolean) : tots;
				});
			else ds = [i0.getDate()];
			ds = [...new Set(ds)].filter((x) => x >= 1 && x <= ultim).sort((x, y) => x - y);
			if (r.BYSETPOS) ds = llista(r.BYSETPOS).map((x) => ds.at(Number(x) > 0 ? Number(x) - 1 : Number(x))).filter(Boolean);
			return ds.map((x) => dia(a, m, x));
		};
		const [a0, m0, d0] = [i0.getFullYear(), i0.getMonth(), i0.getDate()];
		// cada volta és un dia, una setmana, un mes o un any: quan comença i quins dies hi toquen
		const volta = {
			DAILY: (k) => [dia(a0, m0, d0 + k * cada), (d) => (!perDia || perDia.some((x) => x.dia === d.getDay()) ? [d] : [])],
			WEEKLY: (k) => [dia(a0, m0, d0 - ((i0.getDay() + 6) % 7) + 7 * k * cada), (dl) => (perDia ?? [{dia: i0.getDay()}]).map((x) => (x.dia + 6) % 7).sort((x, y) => x - y).map((x) => mouDies(dl, x))],
			MONTHLY: (k) => [new Date(a0, m0 + k * cada, 1), (d) => delMes(d.getFullYear(), d.getMonth())],
			YEARLY: (k) => [new Date(a0 + k * cada, 0, 1), (d) => (llista(r.BYMONTH)?.map((x) => Number(x) - 1) ?? [m0]).flatMap((m) => delMes(d.getFullYear(), m))],
		}[r.FREQ];
		if (!volta) {
			posa(i0);
			continue;
		}
		let n = 0;
		for (let k = 0; k < 40000 && n < maxim; k++) {
			const [comenca, quins] = volta(k);
			if (new Date(comenca).setHours(0, 0, 0, 0) > final) break;
			for (const x of quins(comenca)) {
				if (x < i0 || x > final || n >= maxim) continue;
				n++;
				posa(x);
			}
		}
	}
	return fora;
}
// va a buscar els calendaris (com a molt cada 10 minuts, si no es força) i ho desa per obrir-la sense xarxa
let carregantCal = false;
async function carregarCalendaris(forca) {
	if (carregantCal || !SUPABASE.url || !estat.clau) return;
	const cals = calendaris().filter((c) => forca || !estat.cal[c.id] || Date.now() - estat.cal[c.id].quan > 10 * 60e3);
	if (!cals.length) return;
	carregantCal = true;
	const des = new Date();
	des.setMonth(des.getMonth() - 2);
	const fins = new Date();
	fins.setMonth(fins.getMonth() + 7);
	await Promise.all(
		cals.map(async (c) => {
			try {
				const r = await fetch(`${SUPABASE.url}/functions/v1/${FUNCIO_CALENDARI}`, {method: 'POST', headers: capcals(), body: JSON.stringify({url: c.url})});
				if (!r.ok) throw new Error(r.status === 404 ? 'Falta el pont al Supabase' : `Google ha dit ${r.status}`);
				const events = desplegar(llegirIcs(await r.text()), des, fins).map((e) => ({...e, inici: e.inici.toISOString(), fi: e.fi.toISOString()}));
				estat.cal[c.id] = {quan: Date.now(), events};
			} catch (e) {
				estat.cal[c.id] = {...(estat.cal[c.id] ?? {events: []}), quan: Date.now(), error: String(e.message ?? e)};
			}
		}),
	);
	guardat.posar('llar-cal', estat.cal);
	carregantCal = false;
	pintar();
	// si mentrestant se n'ha afegit un altre, també
	if (calendaris().some((c) => !estat.cal[c.id])) carregarCalendaris();
}
// tots els esdeveniments, amb de qui són i de quina mena: [{titol, inici: Date, fi: Date, totDia, qui, tipus, color, partit}]
// cada persona d'"A Reus" amb un color diferent de les altres (per ordre alfabètic; la família, sempre en rosa)
const PALETA_INFO = ['#3d8bd9', '#43a047', '#e8833a', '#8c68d6', '#1fa9b8', '#d99a2b', '#7a5c3e', '#5b6abf'];
// el color de cada cosa al calendari: neutre, daurat si hi aneu tots dos, i el del Real i el del Barça
const COLOR_REAL = '#b8323f', COLOR_BARCA = '#3b6fd1';
// els títols de Google sovint porten un emoji davant («⚽ Real Tiesada»): a la pantalla, sense
const senseEmoji = (t) => t.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim() || t;
function totsEvents() {
	const fora = [];
	const noms = [...new Set(calendaris().filter((c) => c.tipus === 'info').flatMap((c) => (estat.cal[c.id]?.events ?? []).map((e) => e.titol.replace(/ a Reus$/i, ''))))]
		.filter((n) => !/🏠/.test(n))
		.sort((a, b) => a.localeCompare(b, 'ca'));
	const colorDeNom = (titol) => (/🏠/.test(titol) ? '#d9628f' : PALETA_INFO[Math.max(0, noms.indexOf(titol.replace(/ a Reus$/i, ''))) % PALETA_INFO.length]);
	for (const c of calendaris()) {
		for (const e of estat.cal[c.id]?.events ?? []) {
			const partit = /⚽|real tiesada/i.test(e.titol);
			const barca = /barça|barca|fcb/i.test(e.titol);
			const nom = senseEmoji(e.titol.replace(/ a Reus$/i, ''));
			fora.push({...e, inici: new Date(e.inici), fi: new Date(e.fi), qui: c.qui, tipus: c.tipus, partit, nom,
				barca, color: c.tipus === 'info' ? colorDeNom(e.titol) : partit ? COLOR_REAL : barca ? COLOR_BARCA : 'var(--tinta-2)'});
		}
	}
	// la nostra agenda: el que s'apunta a la Llar (ho veuen tots dos al moment, sense passar per Google)
	for (const p of totes('pla')) {
		const pers = p.persones ?? [p.qui];
		const qui = pers.length > 1 ? JUNTS : pers[0];
		const titol = `${p.titol}${FRANGES[p.franja] ? ` · ${FRANGES[p.franja]}` : ''}${pers.length === 1 && pers[0] !== estat.qui ? ` · ${pers[0]}` : ''}`;
		const inici = new Date(`${p.dia}T${p.hora ?? '00:00'}:00`);
		const fi = p.hora ? new Date(inici) : fiDia(p.fins ?? p.dia); // "fins": plans de diversos dies // amb hora: només l'inici (no sabem quan s'acaba)
		fora.push({titol, nom: p.titol, inici, fi, totDia: !p.hora, qui, tipus: 'plans', partit: false, pla: p.id, franja: p.hora ? null : p.franja, lloc: p.lloc, festa: !!p.festa, estat: p.estat === 'proposta' ? 'proposta' : 'fix', persones: pers, apat: APATS.some(([a]) => a === p.apat) ? p.apat : null,
			color: qui === JUNTS ? 'var(--accent)' : /barça|barca/i.test(p.titol) ? COLOR_BARCA : /real tiesada/i.test(p.titol) ? COLOR_REAL : 'var(--tinta-2)'});
	}
	for (const s of JUNT.alCalendari()) fora.push({...s, fi: s.inici, totDia: false, qui: JUNTS, tipus: 'plans', partit: false, estat: 'fix', persones: PERSONES, color: 'var(--accent)'});
	// el mateix pla als dos calendaris (o a la Llar i a Google) és un de sol, i dels dos si el teniu tots dos
	const vistos = new Map();
	return fora.sort((a, b) => a.inici - b.inici || !!b.pla - !!a.pla).filter((e) => {
		if (e.tipus === 'info' || e.festa) return true;
		const k = claudEv(e);
		const ja = vistos.get(k);
		if (!ja) return vistos.set(k, e);
		if (ja.qui !== e.qui) Object.assign(ja, {qui: JUNTS, persones: PERSONES, color: ja.partit || ja.barca ? ja.color : 'var(--accent)'});
		return false;
	});
}
const iniciDia = (dia) => new Date(`${dia}T00:00:00`);
// un pla sense hora que és un àpat fora («Oficina», per dinar) diu «Dinar» en lloc de «Tot el dia»
const etiquetaHora = (e, totDia = 'Tot el dia') => (e.totDia ? (e.apat ? majuscula(e.apat) : totDia) : horaDe(e.inici));
const fiDia = (dia) => new Date(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)) - 1, Number(dia.slice(8, 10)) + 1);
const delDia = (evs, dia) => evs.filter((e) => e.inici < fiDia(dia) && e.fi > iniciDia(dia));
const horaDe = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
// qui no menja a casa: algú amb un pla (amb hora) que agafa l'hora de dinar o de sopar
const APATS = [['dinar', 13.5, 15.5], ['sopar', 20.5, 22.5]];
// «sopar de Nadal», «dinar Marc»: si el títol diu l'àpat, és fora a aquell àpat encara que l'hora (16:00) no hi caigui
const apatDelTitol = (x) => (x.festa || /\bcasa\b/i.test(x.titol) ? null : /\b(sopar|cena)\b/i.test(x.titol) ? 'sopar' : /\b(dinar|comida|almuerzo)\b/i.test(x.titol) ? 'dinar' : null);
function foraDeCasa(evs, dia) {
	const fora = [];
	for (const [apat, h0, h1] of APATS) {
		const a = iniciDia(dia), b = iniciDia(dia);
		a.setHours(0, h0 * 60);
		b.setHours(0, h1 * 60);
		for (const q of PERSONES) {
			// un pla marcat com a àpat fora («Oficina» per dinar) o qualsevol pla amb hora que agafa l'hora de menjar
			const hiVa = (x) => (x.persones ?? [x.qui]).includes(q) || x.qui === q || x.qui === JUNTS;
			const e = evs.find((x) => x.tipus !== 'info' && x.estat !== 'proposta' && hiVa(x) && ((x.apat ?? apatDelTitol(x)) ? (x.apat ?? apatDelTitol(x)) === apat && diaDe(x.inici) === dia : !x.totDia && x.inici < b && x.fi > a));
			if (e) fora.push({apat, qui: q, e});
		}
	}
	return fora;
}
// "🍽 Sopar: l'Arnau no hi és (⚽ 21:10)"
function notaApats(evs, dia) {
	const fora = foraDeCasa(evs, dia);
	return APATS.map(([apat]) => {
		const f = fora.filter((x) => x.apat === apat);
		if (!f.length) return '';
		const qui = f.length === PERSONES.length ? 'no sou cap a casa' : `${articleDe(f[0].qui)}${f[0].qui} no hi és`;
		return `<p class="nota-apat">${icona('plat', 14)} <b>${majuscula(apat)}:</b> ${esc(qui)} <small>(${f.map((x) => `${x.e.partit ? 'partit, ' : ''}${x.e.totDia ? esc(x.e.nom ?? x.e.titol) : horaDe(x.e.inici)}`).join(', ')})</small></p>`;
	}).join('');
}
// els festius oficials de Catalunya i els locals de Reus (cada any sols; Pasqua es calcula)
function festiusOficials(any) {
	const a = any % 19, b = Math.floor(any / 100), c = any % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
	const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
	const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
	const pasqua = new Date(any, mes - 1, dia);
	const mou = (n) => diaDe(new Date(pasqua.getFullYear(), pasqua.getMonth(), pasqua.getDate() + n));
	const fix = {'01-01': 'Cap d’Any', '01-06': 'Reis', '05-01': 'Festa del Treball', '06-24': 'Sant Joan', '06-29': 'Sant Pere (Reus)', '08-15': 'L’Assumpció', '09-11': 'La Diada', '09-25': 'La Misericòrdia (Reus)', '10-12': 'El Pilar', '11-01': 'Tots Sants', '12-06': 'La Constitució', '12-08': 'La Immaculada', '12-25': 'Nadal', '12-26': 'Sant Esteve'};
	return {...Object.fromEntries(Object.entries(fix).map(([md, nom]) => [`${any}-${md}`, nom])), [mou(-2)]: 'Divendres Sant', [mou(1)]: 'Dilluns de Pasqua'};
}
// qui fa festa un dia: ["Festiu: Nadal"] o ["Arnau", "Núria"]
function festaDe(evs, dia) {
	const oficial = festiusOficials(Number(dia.slice(0, 4)))[dia];
	const qui = [...new Set(delDia(evs, dia).filter((e) => e.festa).flatMap((e) => e.persones ?? []))];
	return [...(oficial ? [`Festiu: ${oficial}`] : []), ...qui];
}
// qui hi va, en paraules: " · tots dos", " · la Núria"
const quiVa = (e) => (e.tipus === 'info' || !e.qui ? '' : e.qui === JUNTS ? ' · tots dos' : ` · ${articleDe(e.qui)}${e.qui}`);
// --- el calendari (22/12/2026): el mes petit a dalt i, a sota, el que ve a partir del dia que es toca. Cada persona té el seu
// color (la ratlla mig i mig és dels dos). «Lliures» ensenya els vespres que no teniu res cap dels dos.
const persCal = (e) => (e.qui === JUNTS ? 'J' : e.qui === 'Núria' ? 'N' : 'A');
const nomPers = (q) => (q === JUNTS ? 'Tots dos' : q);
const claudEv = (e) => `${normal(e.nom ?? e.titol)}|${e.inici.toISOString()}`;
const senseFestes = (evs) => evs.filter((e) => e.tipus !== 'info' && !e.festa);
// el que s'acaba un altre dia (un viatge): l'últim dia que hi és
const ultimDia = (e) => diaDe(new Date(Math.max(e.inici, e.fi - 1)));
// un vespre és lliure si res dels dos no toca les 19-23 h. Els aniversaris i el que és només de dia no compten
function vespreLliure(evs, dia) {
	const a = new Date(`${dia}T19:00`), b = new Date(`${dia}T23:00`);
	return !delDia(evs, dia).some((e) => {
		if (e.tipus === 'info' || e.festa) return false;
		if (e.totDia) return !(ESPECIAL.test(e.nom ?? e.titol) || e.apat === 'dinar' || ['mati', 'tarda'].includes(e.franja));
		const fi = e.fi - e.inici > 0 ? e.fi : new Date(e.inici.getTime() + 2 * 36e5); // sense hora de final: unes dues hores
		return e.inici < b && fi > a;
	});
}
function vespresLliures(n, nomesFinde) {
	const evs = totsEvents();
	const out = [];
	for (let i = 1; out.length < n && i < 60; i++) {
		const d = mouDia(diaDe(new Date()), i);
		if ((!nomesFinde || [5, 6].includes(new Date(`${d}T12:00`).getDay())) && vespreLliure(evs, d)) out.push(d);
	}
	return out;
}
const mouDia = (dia, n) => {
	const d = new Date(`${dia}T12:00`);
	d.setDate(d.getDate() + n);
	return diaDe(d);
};
function titolDia(dia) {
	const avui = diaDe(new Date());
	const d = new Date(`${dia}T12:00`);
	const data = `${NOMS_DIES[d.getDay()]} ${d.getDate()}${d.getMonth() !== new Date().getMonth() ? ` ${deMes(d.getMonth())}` : ''}`;
	return dia === avui ? 'Avui' : dia === mouDia(avui, 1) ? 'Demà' : data;
}
function anarAlDia(dia) {
	const ara = new Date();
	Object.assign(estat, {diaSel: dia, mesCal: (Number(dia.slice(0, 4)) - ara.getFullYear()) * 12 + Number(dia.slice(5, 7)) - 1 - ara.getMonth()});
}
function filaCal(e, dia) {
	const llarg = ultimDia(e) !== diaDe(e.inici);
	const fi = new Date(`${ultimDia(e)}T12:00`);
	const sub = [nomPers(e.qui), e.lloc, llarg ? `fins al ${fi.getDate()} ${deMes(fi.getMonth())}` : ''].filter(Boolean).join(' · ');
	const quan = e.totDia ? (e.apat ? majuscula(e.apat) : e.franja === 'nit' ? 'Nit' : e.franja === 'mati' ? 'Matí' : e.franja === 'tarda' ? 'Tarda' : 'Tot el dia') : diaDe(e.inici) < dia ? 'Segueix' : horaDe(e.inici);
	const obre = e.sobre ? 'data-vista="sobre"' : e.pla ? `data-pla-obre="${e.pla}"` : `data-ev-veu="${esc(claudEv(e))}"`;
	return `<div class="cl-fila"><button type="button" class="cl-ev p-${persCal(e)}${estat.plaNou && estat.plaNou === e.pla ? ' nou' : ''}" ${obre}><time>${quan}</time><i></i><span><b>${esc(e.nom ?? e.titol)}</b><small>${esc(sub)}</small>${e.estat === 'proposta' ? '<small class="proposta-xip">Proposta, encara no és un pla</small>' : ''}</span></button>${e.estat === 'proposta' && e.pla ? `<button type="button" class="accepta-pla" data-accepta-pla="${e.pla}">Acceptar</button>` : ''}</div>`;
}
function vistaCalendari() {
	const evs = totsEvents();
	const ara = new Date();
	const avui = diaDe(ara);
	const primer = new Date(ara.getFullYear(), ara.getMonth() + estat.mesCal, 1, 12);
	const mes = diaDe(primer).slice(0, 7);
	const sel = estat.diaSel?.slice(0, 7) === mes ? estat.diaSel : avui.slice(0, 7) === mes ? avui : diaDe(primer);
	const filtre = estat.calFiltre ?? 'T';
	const plans = senseFestes(evs).filter((e) => ['T', 'L'].includes(filtre) || [filtre, 'J'].includes(persCal(e)));
	const info = evs.filter((e) => e.tipus === 'info');
	const buits = (primer.getDay() + 6) % 7;
	const files = Math.ceil((buits + new Date(primer.getFullYear(), primer.getMonth() + 1, 0).getDate()) / 7);
	const ini = mouDia(diaDe(primer), -buits);
	const cel = (_, i) => {
		const d = mouDia(ini, i);
		const dt = new Date(`${d}T12:00`);
		const seus = delDia(plans, d);
		const lliure = filtre === 'L' && d >= avui && vespreLliure(evs, d);
		const rec = filtre === 'T' && d <= avui && REC.delDia(d);
		const cl = [rec && 'amb-foto', d.slice(0, 7) !== mes && 'fora', d < avui && 'passat', d === avui && 'avui', d === sel && 'sel', lliure && 'lliure', festaDe(evs, d).length && 'festa'].filter(Boolean).join(' ');
		return `<button type="button" class="cl-dia ${cl}" data-sel-dia="${d}" aria-pressed="${d === sel}" aria-label="${NOMS_DIES[dt.getDay()]} ${dt.getDate()} ${deMes(dt.getMonth())}${filtre === 'L' ? (lliure ? ', vespre lliure' : '') : `, ${seus.length ? `${seus.length} ${seus.length === 1 ? 'pla' : 'plans'}` : 'res'}${rec ? `, ${esc(rec.r.titol)}` : ''}`}">${rec ? REC.foto(rec.f, 'p') : ''}<b>${dt.getDate()}</b><span>${filtre === 'L' ? '' : seus.slice(0, 3).map((e) => `<i class="p-${persCal(e)}"></i>`).join('')}</span></button>`;
	};
	const boto = (k, nom) => `<button type="button" data-cal-filtre="${k}" aria-pressed="${filtre === k}">${'AN'.includes(k) ? `<i class="p-${k}"></i>` : ''}${nom}</button>`;
	// sota el mes: el dia triat (encara que estigui buit) i els dies següents que tenen alguna cosa
	let sota = '';
	if (filtre === 'L') {
		const ds = [...Array(35)].map((_, i) => mouDia(sel < avui ? avui : sel, i)).filter((d) => vespreLliure(evs, d));
		sota = `<h2 class="cl-cap">Vespres lliures dels dos</h2>${ds.map((d) => `<button type="button" class="cl-lliure" data-apunta="${d}">${titolDia(d)}${icona('mes', 18)}</button>`).join('') || '<p class="buit-petit">Cap en cinc setmanes. Potser toca treure’n algun!</p>'}`;
	} else {
		for (let i = 0; i < 62; i++) {
			const d = mouDia(sel, i);
			const seus = delDia(plans, d).filter((e) => !i || diaDe(e.inici) === d);
			if (i && !seus.length) continue;
			const festa = festaDe(evs, d).map((x) => (x.startsWith('Festiu') ? x.replace('Festiu: ', '') : `${majuscula(articleDe(x))}${x} fa festa`)).join(' · ');
			const aReus = delDia(info, d).map((e) => e.nom.replace(/🏠/g, '').trim());
			const record = !i && d <= avui && REC.delDia(d);
			const plats = i ? [] : totes('apat').filter((a) => a.dia === d);
			const menu = plats.length ? blocMenuDia(evs, d, plats) : '';
			sota += `<section class="cl-bloc"><h2 class="cl-cap${d === avui ? ' ara' : ''}">${titolDia(d)}${festa ? `<small>${esc(festa)}</small>` : ''}</h2>
				${record ? `<button type="button" class="cl-rec" data-rec="${record.r.id}">${REC.foto(record.f, 'p')}<span class="fila-text"><b>${esc(record.r.titol)}</b><small>${esc(record.r.lloc ?? 'Un record vostre')}</small></span>${icona('seguent', 18)}</button>` : ''}
				${seus.map((e) => filaCal(e, d)).join('')}
				${i ? '' : `<button type="button" class="cl-lliure" data-apunta="${d}">${seus.length || d < avui ? 'Apuntar-hi alguna cosa' : 'Lliure. Hi apuntem alguna cosa?'}${icona('mes', 18)}</button>`}
				${aReus.length && !i ? `<p class="cl-reus">${icona('pin', 15)}<span>A Reus: ${esc(aReus.join(', '))}</span></p>` : ''}${menu}
				${!i && seus.length ? `<button type="button" class="enllac cl-envia" data-enviar="dia:${d}">${icona('xat', 15)} Enviar el dia per WhatsApp</button>` : ''}</section>`;
		}
	}
	const errors = calendaris().filter((c) => estat.cal[c.id]?.error);
	const falten = PERSONES.filter((p) => !calendaris().some((c) => c.qui === p && c.tipus !== 'info'));
	return `<div class="cl"><section class="cl-mes">
		<header class="cl-titol"><h1>${majuscula(MESOS_LLARGS[primer.getMonth()])}${primer.getFullYear() !== ara.getFullYear() ? ` <small>${primer.getFullYear()}</small>` : ''}</h1>${estat.mesCal || sel !== avui ? '<button type="button" class="cl-avui" data-cal-avui>Avui</button>' : ''}<button type="button" class="cl-rodo" data-mes-cal="-1" aria-label="Mes anterior">${icona('seguent', 20)}</button><button type="button" class="cl-rodo" data-mes-cal="1" aria-label="Mes següent">${icona('seguent', 20)}</button><button type="button" class="cl-rodo ple" data-apunta="${sel < avui ? avui : sel}" aria-label="Apuntar">${icona('mes', 22)}</button></header>
		<div class="cl-filtre" role="group" aria-label="Què es veu">${boto('T', 'Tot')}${boto('A', 'Arnau')}${boto('N', 'Núria')}${boto('L', 'Lliures')}</div>
		<div class="cl-graella">${DIES_SETMANA.map((d) => `<small>${d}</small>`).join('')}${[...Array(files * 7)].map(cel).join('')}</div>
	</section>
	<div class="cl-agenda">${sota}
		${errors.length ? `<p class="error-cal">${icona('sense', 14)} ${errors.map((c) => `${esc(c.nom)}: ${esc(estat.cal[c.id].error)}`).join(' · ')}</p>` : ''}
		${falten.length ? `<button type="button" class="enllac cl-envia" data-perfil>${falten.includes(estat.qui) ? 'Connecta el teu Google Calendar' : `Falta el Google Calendar ${falten[0] === 'Núria' ? 'de la Núria' : `de l’${falten[0]}`}`}</button>` : ''}
	</div></div>`;
}
// el menú d'un dia: «Dinar — Arnau: Macarrons · Núria: Oficina» (o un sol plat si és per als dos)
function blocMenuDia(evs, dia, plats) {
	const files = MOMENTS.map(([m, ic, nom]) => {
		const linies = quiMenja(plats.filter((a) => momentDe(a) === m), foraDeCasa(evs, dia).filter((x) => x.apat === m));
		if (!linies.some((l) => l.fora || l.plats.length)) return '';
		const igual = !linies.some((l) => l.fora) && linies.every((l) => l.plats.map((a) => a.id).join() === linies[0].plats.map((a) => a.id).join());
		const que = igual ? esc(linies[0].plats.map((a) => a.nom).join(', ')) : linies.map((l) => `<span class="dm-p"><i>${esc(l.qui)}</i>${esc(l.fora ?? (l.plats.map((a) => a.nom).join(', ') || '—'))}</span>`).join('');
		return `<li><span class="dm-moment">${ic}${nom}</span><span class="dm-que">${que}</span></li>`;
	}).join('');
	return files ? `<div class="dia-bloc"><h3>Menú</h3><ul class="dm-llista">${files}</ul></div>` : notaApats(evs, dia);
}
// un pla que ve del Google Calendar: es mira aquí i es canvia allà
function fullEvent(clau) {
	const e = totsEvents().find((x) => x.tipus !== 'info' && claudEv(x) === clau);
	if (!e) return '<h2>Ja no hi és</h2>';
	return `<h2>${esc(e.nom ?? e.titol)}</h2>
	<p class="full-explica">${[titolDia(diaDe(e.inici)), e.totDia ? 'tot el dia' : `${horaDe(e.inici)}${e.fi - e.inici > 0 ? `–${horaDe(e.fi)}` : ''}`, nomPers(e.qui), e.lloc].filter(Boolean).map(esc).join(' · ')}</p>
	<p class="full-explica">Ve del Google Calendar: per canviar-lo, obre’l allà.</p>`;
}
// apuntar o canviar un pla: s'escriu com es diria i el dia i l'hora es posen sols (i es poden tocar)
const obrirPla = (e) => {
	estat.full = {t: 'apunta', id: null, ref: null, dia: diaDe(new Date()), hora: null, qui: JUNTS, titol: '', ...e};
	if (!estat.full.id && !estat.full.titol) setTimeout(() => document.getElementById('text-apunta')?.focus(), 250);
};
function editarPla(id) {
	const p = estat.files[id]?.o;
	if (!p || p.esborrat) return;
	const pers = p.persones ?? [p.qui];
	obrirPla({id, titol: p.titol, dia: p.dia, hora: p.hora ?? null, qui: pers.length > 1 ? JUNTS : pers[0]});
}
const xipsPla = (f) => `<div class="ap-xips" id="ap-xips">
		<label class="ap-xip"><span>${titolDia(f.dia)}</span><input type="date" data-ap="dia" value="${f.dia}" aria-label="Dia"></label>
		<label class="ap-xip"><span>${f.hora ?? 'Posar hora'}</span><input type="time" data-ap="hora" value="${f.hora ?? ''}" aria-label="Hora"></label>
		${f.hora ? '<button type="button" class="ap-xip" data-ap-tot-dia>Sense hora</button>' : ''}
	</div>`;
function fullApunta(f) {
	return `<h2>${f.id ? 'Canviar el pla' : 'Què hi apuntem?'}</h2>
	<form class="ap" id="form-apunta">
		<input name="text" id="text-apunta" value="${esc(f.titol)}" aria-label="El pla" placeholder="Sopar amb la Marina dissabte 21h" autocomplete="off" enterkeyhint="done">
		${xipsPla(f)}
		<div class="cl-filtre ap-qui" role="group" aria-label="Qui hi va">${[JUNTS, ...PERSONES].map((q) => `<button type="button" data-ap-qui="${q}" aria-pressed="${f.qui === q}"><i class="p-${persCal({qui: q})}"></i>${nomPers(q)}</button>`).join('')}</div>
		${f.id ? '' : '<label class="tambe-google"><input type="checkbox" name="google"> També al meu Google Calendar</label>'}
		<button type="submit" class="boto-gran">${f.id ? 'Desar' : 'Apuntar'}</button>
		${f.id ? `<button type="button" class="ap-treu" data-treure-pla="${f.id}">Treure del calendari</button>` : ''}
	</form>`;
}
// mentre s'escriu «dissabte 21h», el dia i l'hora de sota canvien (si no s'han tocat a mà)
function escriurePla(text) {
	const f = estat.full;
	f.titol = text;
	if (f.id || f.ref) return;
	const a = llegirApunt(text);
	if (a.diaDit && !f.diaTocat) f.dia = a.dia;
	if (a.hora && !f.horaTocada) f.hora = a.hora;
	document.getElementById('ap-xips').outerHTML = xipsPla(f);
}
document.addEventListener('input', (ev) => ev.target.id === 'text-apunta' && estat.full?.t === 'apunta' && escriurePla(ev.target.value));
document.addEventListener('change', (ev) => {
	const camp = ev.target.dataset?.ap;
	if (!camp || estat.full?.t !== 'apunta') return;
	if (camp === 'dia' && !ev.target.value) return;
	estat.full[camp] = ev.target.value || null;
	estat.full[camp === 'dia' ? 'diaTocat' : 'horaTocada'] = true;
	document.getElementById('ap-xips').outerHTML = xipsPla(estat.full);
});
// a l'ordinador, tocar el dia o l'hora obre el calendari petit del navegador
document.addEventListener('click', (ev) => {
	if (ev.target.matches?.('input[data-ap], .ap-xip input')) try { ev.target.showPicker?.(); } catch {}
});
function desarPla(f, google) {
	const a = f.id || f.ref ? {titol: f.titol.trim()} : llegirApunt(f.titol);
	if (a.titol.length < 2) return null;
	const persones = f.qui === JUNTS ? PERSONES : [f.qui];
	const vell = f.id ? estat.files[f.id].o : {t: 'pla', qui: estat.qui, quan: ara()};
	const nou = {...vell, titol: majuscula(a.titol), dia: f.dia, hora: f.hora ?? null, persones};
	if (nou.hora) delete nou.franja; // l'hora exacta mana sobre «a la nit»
	if (vell.fins && vell.dia !== f.dia) nou.fins = mouDia(vell.fins, Math.round((new Date(`${f.dia}T12:00`) - new Date(`${vell.dia}T12:00`)) / 864e5));
	const id = f.id ?? nouId();
	tocar(id, nou);
	if (f.ref) JUNT.quedat(f.ref, id);
	if (google) window.open(enllacGoogle(nou), '_blank', 'noopener');
	estat.plaNou = id;
	estat.full = null;
	estat.vista = 'calendari';
	if ((estat.calFiltre ?? 'T') !== 'T') estat.calFiltre = 'T';
	anarAlDia(f.dia);
	estat.amunt = true;
	return {id, vell: f.id ? vell : null, nou};
}
// "sopar amb la Marina dissabte 21h" → {titol, dia, hora}. Entén avui, demà, demà passat, els dies de la setmana i 6/12
function llegirApunt(text, diaFix) {
	let t = ` ${text.trim()} `;
	let dia = diaFix ?? null;
	let hora = null;
	const avui = new Date();
	const treu = (re) => {
		const m = t.match(re);
		if (m) t = t.replace(m[0], ' ');
		return m;
	};
	let m;
	if ((m = treu(/\s(?:a les |a las )?(\d{1,2})(?::|\.|h)(\d{2})?h?\s/i))) hora = `${m[1].padStart(2, '0')}:${m[2] ?? '00'}`;
	else if ((m = treu(/\s(?:a les|a las) (\d{1,2})(?=\s)/i)) && +m[1] < 24) hora = `${m[1].padStart(2, '0')}:00`;
	if (!dia) {
		if (treu(/\sdem[aà] passat\s|\spasado mañana\s/i)) dia = diaDe(new Date(avui.getFullYear(), avui.getMonth(), avui.getDate() + 2));
		else if (treu(/\sdem[aà]\s|\smañana\s/i)) dia = diaDe(new Date(avui.getFullYear(), avui.getMonth(), avui.getDate() + 1));
		else if (treu(/\savui\s|\shoy\s/i)) dia = diaDe(avui);
		else if ((m = treu(/\s(?:el |dia )?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s/i))) {
			let any = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : avui.getFullYear();
			if (!m[3] && new Date(any, +m[2] - 1, +m[1]) < new Date(avui.getFullYear(), avui.getMonth(), avui.getDate())) any++;
			dia = diaDe(new Date(any, +m[2] - 1, +m[1]));
		} else {
			const noms = [['diumenge', 'domingo'], ['dilluns', 'lunes'], ['dimarts', 'martes'], ['dimecres', 'miércoles', 'miercoles'], ['dijous', 'jueves'], ['divendres', 'viernes'], ['dissabte', 'sábado', 'sabado']];
			for (const [n, ps] of noms.entries()) {
				if (treu(new RegExp(`\\s(?:aquest |este |el )?(?:${ps.join('|')})\\s`, 'i'))) {
					const x = new Date(avui);
					x.setDate(avui.getDate() + ((n - avui.getDay() + 7) % 7 || 7));
					dia = diaDe(x);
					break;
				}
			}
		}
	}
	const titol = majuscula(t.replace(/\s+/g, ' ').trim());
	return {titol, dia: dia ?? diaDe(avui), hora, diaDit: !!dia};
}
// l'enllaç de Google per crear l'esdeveniment ja omplert (un toc a "Desar" i ja hi és)
function enllacGoogle({titol, dia, hora}) {
	const d = dia.replace(/-/g, '');
	let dates;
	if (hora) {
		const [h, m] = hora.split(':').map(Number);
		const fi = new Date(`${dia}T${hora}:00`);
		fi.setHours(h + 1, m);
		dates = `${d}T${hora.replace(':', '')}00/${diaDe(fi).replace(/-/g, '')}T${horaDe(fi).replace(':', '')}00`;
	} else dates = `${d}/${diaDe(new Date(new Date(`${dia}T12:00`).getTime() + 864e5)).replace(/-/g, '')}`;
	return `https://calendar.google.com/calendar/render?${new URLSearchParams({action: 'TEMPLATE', text: titol, dates, ctz: 'Europe/Madrid'})}`;
}
// al perfil: els calendaris de cadascú (l'enllaç secret de Google)
function seccioCalendaris() {
	const meus = calendaris().filter((c) => c.qui === estat.qui);
	const altres = calendaris().filter((c) => c.qui !== estat.qui);
	return `<div class="cals">
		<b>Calendaris</b>
		${[...meus, ...altres].map((c) => `<div class="cal-fila"><span class="cal-tipus">${c.tipus === 'info' ? icona('pin', 18) : icona('menu', 18)}</span><span><b>${esc(c.nom)}</b><small>${c.qui === estat.qui ? 'teu' : `de ${articleDe(c.qui)}${esc(c.qui)}`}${estat.cal[c.id]?.error ? ` · ${esc(estat.cal[c.id].error)}` : estat.cal[c.id] ? ` · ${estat.cal[c.id].events.length} coses` : ''}</small></span>${c.qui === estat.qui ? `<button type="button" class="cal-treure" data-treure-cal="${c.id}" aria-label="Treure ${esc(c.nom)}">${icona('tancar', 15)}</button>` : ''}</div>`).join('')}
		<form id="form-cal" class="form-cal">
			<input name="url" required autocomplete="off" inputmode="url" placeholder="Enllaç secret iCal del teu Google Calendar">
			<div><input name="nom" required autocomplete="off" placeholder="Nom (p. ex. El meu, A Reus)"><select name="tipus"><option value="plans">Plans</option><option value="info">Informació (qui és a Reus…)</option></select></div>
			<button type="submit" class="boto-suau">Afegir el calendari</button>
			<small>A Google Calendar (al web): Configuració → el teu calendari → «Integrar el calendari» → «Adreça secreta en format iCal».</small>
		</form>
	</div>`;
}

// --- els fulls de baix ---
// la recepta oberta s'edita en un esborrany (estat.full.esb), que no es perd si arriba un canvi de l'altre mòbil
const esborranyDe = (id) => {
	const r = id ? estat.files[id]?.o : null;
	return {nom: r?.nom ?? '', ing: ingredientsDe(r), rapida: r ? esRapida({...r, id}) : false};
};
// --- afegir ingredients amb ajuda: suggeriments mentre s'escriu, la quantitat de sempre ja posada, i el rebost d'un toc ---
// La quantitat habitual de cada producte per a dos (si encara no l'heu fet servir mai en cap recepta)
const HABITUAL = {
	pasta: [1, 'paquet'], macarrons: [1, 'paquet'], espaguetis: [1, 'paquet'], fideus: [100, 'g'], 'plaques de lasanya': [1, 'paquet'], arros: [200, 'g'],
	'carn picada': [300, 'g'], pollastre: [400, 'g'], bistecs: [2, 'u'], llom: [400, 'g'], hamburgueses: [2, 'u'], salsitxes: [6, 'u'], botifarra: [2, 'u'],
	salmo: [2, 'u'], lluc: [2, 'u'], bacalla: [300, 'g'], gambes: [250, 'g'], calamars: [300, 'g'], bacon: [150, 'g'], 'pernil dolc': [100, 'g'],
	'pernil salat': [100, 'g'], xorico: [100, 'g'], fuet: [1, 'u'], formatge: [100, 'g'], mozzarella: [1, 'u'], nata: [200, 'ml'], llet: [500, 'ml'],
	beixamel: [500, 'ml'], ous: [2, 'u'], mantega: [50, 'g'], iogurts: [2, 'u'], 'tomaquet fregit': [1, 'pot'], 'tomaquet triturat': [1, 'pot'],
	tonyina: [2, 'llauna'], llenties: [1, 'pot'], cigrons: [1, 'pot'], mongetes: [1, 'pot'], brou: [1000, 'ml'], pesto: [1, 'pot'], tortites: [1, 'paquet'],
	'pa d’hamburguesa': [1, 'paquet'], pa: [1, 'u'], croquetes: [1, 'paquet'], pizza: [1, 'u'], espinacs: [1, 'bossa'], enciam: [1, 'u'], tomaquets: [2, 'u'],
	cebes: [1, 'u'], patates: [3, 'u'], pastanagues: [2, 'u'], pebrots: [1, 'u'], carbasso: [1, 'u'], carbassa: [800, 'g'], porros: [1, 'u'], bolets: [200, 'g'],
	alberginia: [1, 'u'], cogombre: [1, 'u'], llimones: [1, 'u'], platans: [2, 'u'], alvocat: [1, 'u'], 'blat de moro': [1, 'llauna'],
};
// el que es té sempre a casa, per afegir-ho a la recepta d'un toc
const REBOST_RAPID = ['Sal', 'Oli', 'Pebre', 'Alls', 'Pebre vermell', 'Orenga', 'Formatge ratllat', 'Julivert', 'Vinagre', 'Comí', 'Curri', 'Sucre', 'Farina'];
// quantes receptes fan servir cada producte, i com (per ordenar els suggeriments i saber la quantitat de sempre)
function usosIngredients() {
	const usos = new Map();
	for (const r of totes('recepta'))
		for (const i of ingredientsDe(r)) {
			const k = canon(i.nom);
			const x = usos.get(k) ?? {n: 0, quant: {}};
			x.n++;
			if (i.q != null && !i.rebost) x.quant[`${i.q}|${i.u}`] = (x.quant[`${i.q}|${i.u}`] ?? 0) + 1;
			usos.set(k, x);
		}
	return usos;
}
// la quantitat que se sol posar d'un producte: la que més heu fet servir vosaltres; si no, la de sempre
function habitual(nom, usos = usosIngredients()) {
	const q = Object.entries(usos.get(canon(nom))?.quant ?? {}).sort((a, b) => b[1] - a[1])[0];
	if (q) {
		const [n, u] = q[0].split('|');
		return {q: Number(n), u};
	}
	const h = HABITUAL[canon(nom)];
	return h ? {q: h[0], u: h[1]} : null;
}
// tots els productes que es poden suggerir: els de les vostres receptes, els del catàleg, els del rebost i els de la llista
function catalegIngredients() {
	const vist = new Map();
	const posa = (nom) => {
		const k = canon(nom);
		if (nom && !vist.has(k)) vist.set(k, nomProducte(nom));
	};
	for (const r of totes('recepta')) for (const i of ingredientsDe(r)) posa(i.nom);
	for (const [, ps] of PRODUCTES) for (const [nom] of ps) posa(nom);
	for (const n of REBOST_RAPID) posa(n);
	for (const c of totes('cosa')) posa(c.nom);
	return [...vist.values()];
}
// un ingredient a punt d'afegir: si s'ha escrit la quantitat, aquella; si no, la de sempre (i si és de rebost, sense)
function completar(nom, llegit, usos) {
	const rebost = llegit?.q == null && (llegit?.rebost || esDelRebost(nom));
	const h = rebost || llegit?.q != null ? null : habitual(nom, usos);
	return {nom: nomProducte(nom), q: llegit?.q ?? h?.q ?? null, u: llegit?.q != null ? llegit.u : (h?.u ?? 'u'), rebost, escrit: llegit?.q != null};
}
// el que surt sota la casella mentre s'escriu ("ceb" → Cebes ×1, "3 ou" → Ous ×3)
function suggerimentsIng(text) {
	if (!text.trim() || /[,;\n]/.test(text)) return [];
	const llegit = llegirIngredient(text);
	const t = normal(llegit.nom);
	if (t.length < 2) return [];
	const usos = usosIngredients();
	const trobats = catalegIngredients()
		.map((nom) => ({nom, n: normal(nom)}))
		.filter((x) => x.n.includes(t) || formesDe(t).some((f) => f.length > 1 && x.n.startsWith(f)))
		.sort((a, b) => (canon(b.nom) === canon(llegit.nom)) - (canon(a.nom) === canon(llegit.nom)) || b.n.startsWith(t) - a.n.startsWith(t) || (usos.get(canon(b.nom))?.n ?? 0) - (usos.get(canon(a.nom))?.n ?? 0) || a.nom.length - b.nom.length)
		.slice(0, 5)
		.map((x) => completar(x.nom, llegit, usos));
	// si el que s'ha escrit no és cap dels de la llista, també es pot afegir tal qual
	if (!trobats.some((x) => normal(x.nom).startsWith(t))) trobats.push({...completar(llegit.nom, llegit, usos), nou: true});
	return trobats;
}
const textQuantitat = (i) => (i.rebost ? 'del rebost' : i.q != null ? quantitat(i.q, i.u) : 'sense quantitat');
// posa un ingredient a la recepta; si ja hi era, no el repeteix (si s'ha escrit una quantitat nova, la canvia)
function posaIngredient(nou) {
	const esb = estat.full.esb;
	const i = esb.ing.findIndex((x) => canon(x.nom) === canon(nou.nom));
	if (i < 0) {
		esb.ing.push({nom: nou.nom, q: nou.q, u: nou.u, rebost: nou.rebost});
		estat.full.flash = esb.ing.length - 1;
		return;
	}
	if (nou.escrit) Object.assign(esb.ing[i], {q: nou.q, u: nou.u, rebost: false});
	estat.full.flash = i;
	avisar(nou.escrit ? `${esb.ing[i].nom}: ara ${textQuantitat(esb.ing[i])}` : `${esb.ing[i].nom} ja hi és`);
}
// el pas dels botons − i + segons la unitat (d'1 en 1, de 50 g en 50 g...)
const PAS = {u: 1, g: 50, ml: 50, paquet: 1, pot: 1, llauna: 1, bossa: 1};
function filaIngredient(i, n) {
	const unitats = Object.entries(UNITATS)
		.map(([u, [, molts]]) => `<option value="${u}"${i.u === u ? ' selected' : ''}>${u === 'u' ? 'unitats' : u === 'g' || u === 'ml' ? u : molts}</option>`)
		.join('');
	return `<div class="ing${estat.full?.flash === n ? ' flash' : ''}">
		<span class="ic">${dib(i.nom)}</span>
		<input class="ing-nom" id="ing-nom-${n}" data-camp="nom" data-i="${n}" value="${esc(i.nom)}" aria-label="Ingredient" autocomplete="off">
		<button type="button" class="ing-treure" data-ing-treure="${n}" aria-label="Treure ${esc(i.nom)}">${icona('tancar', 15)}</button>
		<div class="ing-fila2">
		<div class="ing-q-grup">
			<button type="button" class="ing-pas" data-ing-pas="${n}" data-sentit="-1" aria-label="Menys">−</button>
			<input class="ing-q" id="ing-q-${n}" data-camp="q" data-i="${n}" type="number" inputmode="decimal" step="any" min="0" placeholder="—" value="${i.q ?? ''}" aria-label="Quantitat">
			<button type="button" class="ing-pas" data-ing-pas="${n}" data-sentit="1" aria-label="Més">+</button>
		</div>
		<select class="ing-u" id="ing-u-${n}" data-camp="u" data-i="${n}" aria-label="Unitat">${unitats}</select>
		<button type="button" class="ing-tipus" data-ing-rebost="${n}" title="Passar-lo al rebost: el teniu sempre i no va a la llista" aria-label="Passar ${esc(i.nom)} al rebost"><span>${icona('casa', 15)}</span></button>
		</div>
	</div>`;
}
function fullRecepta(id) {
	const r = id ? estat.files[id]?.o : null;
	const esb = (estat.full.esb ??= esborranyDe(id));
	const compra = esb.ing.map((i, n) => [i, n]).filter(([i]) => !i.rebost);
	const rebost = esb.ing.map((i, n) => [i, n]).filter(([i]) => i.rebost);
	const jaHi = new Set(esb.ing.map((i) => canon(i.nom)));
	const rapids = REBOST_RAPID.filter((n) => !jaHi.has(canon(n))).slice(0, 8);
	const html = `<h2>${r ? 'La recepta' : 'Una recepta nova'}</h2>
	<form id="form-recepta" class="form-recepta" data-id="${id ?? ''}">
		<label>Nom del plat<input id="rec-nom" name="nom" value="${esc(esb.nom)}" placeholder="Espaguetis a la carbonara" required autocomplete="off"></label>
		<button type="button" class="rapida-tria${esb.rapida ? ' actiu' : ''}" data-rapida aria-pressed="${!!esb.rapida}">${icona('llamp', 14)} ${esb.rapida ? 'És ràpida: surt a «Si fa pal cuinar»' : 'Marcar com a ràpida'}</button>
		<div class="ings">
			<div class="ings-cap"><b>Ingredients</b><small>per a vosaltres dos</small></div>
			<div class="ing-nou">
				<textarea id="ing-nou" rows="1" placeholder="200 g de bacon, ous…" autocomplete="off" autocorrect="off" enterkeyhint="enter"></textarea>
				<button type="button" data-ing-afegir aria-label="Afegir l’ingredient">${icona('mes', 18)}</button>
			</div>
			<div class="ing-sug" id="ing-sug" hidden></div>
			<p class="pista">Escriu i tria’l de la llista: ja hi posa la quantitat de sempre, que pots canviar amb − i +. També pots enganxar-ne uns quants, separats per comes o en línies.</p>
			${compra.length ? `<h3 class="ings-sub">Per comprar <small>${compra.length}</small></h3>${compra.map(([i, n]) => filaIngredient(i, n)).join('')}` : ''}
			<h3 class="ings-sub">Del rebost <small>no va a la llista</small></h3>
			<div class="rebost-xips">
				${rebost.map(([i, n]) => `<span class="ing-xip${estat.full.flash === n ? ' flash' : ''}">${esc(i.nom)}<button type="button" data-ing-rebost="${n}" title="Passar-lo a «per comprar»" aria-label="Passar ${esc(i.nom)} a per comprar">${icona('carro', 16)}</button><button type="button" data-ing-treure="${n}" aria-label="Treure ${esc(i.nom)}">${icona('tancar', 13)}</button></span>`).join('')}
				${rapids.map((n) => `<button type="button" class="ing-rapid" data-ing-rapid="${esc(n)}">${icona('mes', 12)} ${esc(n)}</button>`).join('')}
			</div>
		</div>
		<button type="submit" class="boto-gran">${r ? 'Desar els canvis' : 'Desar la recepta'}</button>
	</form>
	${
		r
			? `<div class="full-botons"><button type="button" class="boto-suau" data-a-llista="${id}">${icona('llista', 16)} Ingredients a la llista</button><button type="button" class="boto-perill" data-esborrar-recepta="${id}">${icona('paperera', 16)} Esborrar</button></div>`
			: ''
	}`;
	estat.full.flash = null; // l'últim afegit brilla un cop
	return html;
}
const ESTAT_XARXA = {
	'al-dia': 'Tot desat i compartit',
	mirant: 'Connectant…',
	sense: 'Sense connexió: es desa al mòbil i s’enviarà sol',
	local: 'Només en aquest mòbil',
};
function fullPerfil() {
	return `<div class="perfil">${av(estat.qui, true)}<h2>Hola, ${esc(estat.qui)}</h2><p class="xarxa-text ${estat.xarxa}"><i></i>${ESTAT_XARXA[estat.xarxa]}</p></div>
	<div class="codi"><span>El codi de casa</span><b>${esc(estat.codi)}</b><small>És el mateix als dos mòbils. Amb ell es xifra tot: ningú més ho pot llegir.</small></div>
	<form id="form-portar" class="portar">
		<b>Portar coses d’una altra casa</b>
		<small>Si heu apuntat regals o receptes amb un altre codi, escriu-lo aquí i es copiaran a aquesta casa.</small>
		<div><input name="codi" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="L’altre codi"><button type="submit" class="boto-suau">Portar</button></div>
	</form>
	${seccioCalendaris()}
	<button type="button" class="boto-suau ample" data-sortir>Canviar de persona o de codi</button>`;
}
// els regals i les receptes d'una altra casa (un altre codi), copiats a aquesta. No s'hi esborra res.
async function portarDe(codi) {
	if (normCodi(codi) === estat.codi) return 'Aquest ja és el codi d’aquesta casa';
	const altra = await prepararCasa(codi);
	const r = await fetch(`${SUPABASE.url}/rest/v1/llar?casa=eq.${altra.casa}&select=id,dades`, {headers: capcals()});
	if (!r.ok) throw new Error(`Supabase ${r.status}`);
	const files = await r.json();
	const hiSon = new Set(Object.values(estat.files).filter((f) => !f.o.esborrat).map((f) => `${f.o.t}|${f.o.per ?? ''}|${normal(f.o.nom ?? '')}`));
	let regals = 0;
	let receptes = 0;
	for (const f of files) {
		let o;
		try {
			o = await desxifrar(f.dades, altra.clau);
		} catch {
			continue;
		}
		if (o.esborrat || o.donat || !['regal', 'recepta'].includes(o.t)) continue;
		const k = `${o.t}|${o.per ?? ''}|${normal(o.nom ?? '')}`;
		if (hiSon.has(k)) continue;
		hiSon.add(k);
		tocar(nouId(), o);
		if (o.t === 'regal') regals++;
		else receptes++;
	}
	if (!files.length) return 'Amb aquest codi no hi ha res';
	if (!regals && !receptes) return 'Ja ho teníeu tot aquí';
	return [regals && `${regals} ${regals === 1 ? 'regal' : 'regals'}`, receptes && `${receptes} ${receptes === 1 ? 'recepta' : 'receptes'}`].filter(Boolean).join(' i ') + ' portats';
}

// --- la primera vegada: el codi de casa i qui ets ---
function vistaEntrar() {
	return `<main class="entrar">
		<div class="entrar-raj" aria-hidden="true">${['tardor', 'hivern', 'estiu', 'primavera'].flatMap((p, i) => ['plans', 'viatges', 'fet', 'projectes', 'pregunta', 'sobre'].map((m, k) => rajola(m, '', ['tardor', 'hivern', 'estiu', 'primavera'][(i + k) % 4]))).join('')}</div>
		<div class="entrar-cos">
		${logo(76)}
		<h1>Llar</h1>
		<form id="form-entrar">
			<label>El codi de casa<input name="codi" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Per exemple: TORTILLA CONDIS 47" value="${esc(estat.codi ?? '')}"></label>
			<p class="sec-text">El mateix als dos mòbils. Guardeu-lo bé: és la clau de casa.</p>
			<fieldset><legend>Qui ets?</legend><div class="persones">${PERSONES.map((p) => `<label class="persona"><input type="radio" name="qui" value="${p}" required ${estat.qui === p ? 'checked' : ''}><span>${av(p, true)}${p}</span></label>`).join('')}</div></fieldset>
			<button type="submit" class="boto-gran">Entrar</button>
			${estat.error ? `<p class="error" role="alert">${esc(estat.error)}</p>` : ''}
		</form></div>
	</main>`;
}

// --- la reforma (30/11/2026, escrit amb Gemini i revisat): la portada Avui, la pestanya Més, la drecera del WhatsApp, la benvinguda
// i els textos que s'envien pel WhatsApp ---
// --- l'aspecte: clar (com va triar l'Arnau), fosc o el que digui el mòbil. Es recorda a cada mòbil ---
const TEMES = [['clar', 'Clar'], ['fosc', 'Fosc'], ['auto', 'Automàtic']];
const nitMobil = matchMedia('(prefers-color-scheme: dark)');
const temaTriat = () => guardat.llegir('llar-tema', 'clar');
function posaTema() {
	const fosc = temaTriat() === 'fosc' || (temaTriat() === 'auto' && nitMobil.matches);
	document.documentElement.dataset.tema = fosc ? 'fosc' : 'clar';
	document.querySelector('meta[name=theme-color]')?.setAttribute('content', fosc ? '#1c2327' : '#f4f2ed');
}
nitMobil.addEventListener?.('change', posaTema);

function vistaMes() {
	const fila = (attr, ic, nom, detall) => `<button type="button" class="fila-gran" ${attr}>${ic}<span class="fila-text"><b>${nom}</b><small>${esc(detall)}</small></span>${icona('seguent', 18)}</button>`;
	const ic = (n) => `<span class="ic">${icona(n, 22)}</span>`;
	const n = CASA.rajoles().length;
	return `<section class="sec">${fila('data-perfil', av(estat.qui, true), esc(estat.qui), 'El codi de casa i els calendaris')}</section>
	<section class="sec"><h2>La casa</h2>
		${fila('data-llum-obre', `<span class="ic">${CASA.casaPetita()}</span>`, 'El llum', CASA.textLlum())}
		${fila('data-vista="terra"', `<span class="ve-raj">${rajola('viatges', '', 'hivern')}</span>`, 'El terra', n ? `${n} ${n === 1 ? 'rajola' : 'rajoles'} de coses fetes junts` : 'Encara per posar')}
	</section>
	<section class="sec"><h2>Aspecte</h2><div class="segment" role="group" aria-label="Aspecte">${TEMES.map(([k, nom]) => `<button type="button" data-tema-tria="${k}" aria-pressed="${temaTriat() === k}">${nom}</button>`).join('')}</div></section>
	<section class="sec"><h2>Ajuda</h2>
		${fila('data-vista="drecera"', ic('xat'), 'Apuntar des del WhatsApp', 'Es prepara un cop, en cinc minuts')}
		${fila('data-benvinguda-veu', ic('casa'), 'Què hi ha a la Llar', 'Una volta per la casa')}
	</section>`;
}

function vistaDrecera() {
  const base = `${esc(URL_LLAR)}#afegir=`;
  return `
    <header class="titol">
      <h1>Apuntar des del WhatsApp</h1>
      <p>Mantens premut un missatge, Compartir → Llar, i s'apunta sol.</p>
    </header>
    <ol class="passos">
      <li>Obre l'app <strong>Dreceres</strong> i toca <strong>+</strong>. Posa-li de nom <strong>Llar</strong>.</li>
      <li>Toca la <strong>i</strong> (o el nom a dalt) i activa <strong>Mostrar al full de compartir</strong>. A «Tipus», deixa només <strong>Text</strong>.</li>
      <li>Afegeix l'acció <strong>Codificar URL</strong> (ha d'agafar l'«Entrada de la drecera»).</li>
      <li>
        Afegeix l'acció <strong>Text</strong> i escriu-hi aquesta adreça, i just al final la variable <strong>Text codificat</strong>:
        <button type="button" class="pas-copiar" data-copiar="${base}">
          <code>${base}</code>
          <span>${icona('copiar', 16)} Copiar</span>
        </button>
      </li>
      <li>Afegeix l'acció <strong>Obrir URL</strong> (agafa el «Text»).</li>
      <li>Un últim pas: la drecera obre la Llar al <strong>Safari</strong>, no a la icona; obre ${esc(URL_LLAR)} al Safari un cop i posa-hi el codi de casa.</li>
    </ol>
    <p class="sec-text">Prova-ho: al WhatsApp, mantén premut un missatge com “falta llet i ous” → Compartir → Llar.</p>
    <button type="button" class="boto-gran" data-vista="inici">Fet</button>`;
}

function fullBenvinguda() {
	const fila = (mena, pal, nom, text) => `<li><span class="ve-raj">${rajola(mena, '', pal)}</span><span><b>${nom}</b>${text}</span></li>`;
	return `<h2>Benvinguts a casa</h2>
	<ul class="benvinguda">
		${fila('viatges', 'hivern', 'Nosaltres', 'Les vostres fotos i tres jocs per fer junts.')}
		${fila('plans', 'primavera', 'Organitzar', 'La setmana, els regals i els plans.')}
		${fila('fet', 'estiu', 'Menjar', 'La compra, el menú i les receptes. Al súper, toqueu «Anar a comprar».')}
		${fila('sobre', 'sobre', 'El llum', 'La caseta de dalt. Encén-lo i l’altre el veurà encès.')}
		${esIphone && !instal·lada ? fila('projectes', 'tardor', 'A la pantalla d’inici', 'Compartir i després Afegir a la pantalla d’inici.') : ''}
	</ul>
	<button type="button" class="boto-gran" data-benvinguda-fet>Entrar</button>`;
}

function textMenuSetmana() {
  const apats = totes('apat');
  const linies = [];
  for (const d of dies()) {
    const del = apats.filter(a => a.dia === d.dia);
    const dinars = del.filter(a => momentDe(a) === 'dinar').map(a => a.nom);
    const sopars = del.filter(a => momentDe(a) === 'sopar').map(a => a.nom);
    const parts = [];
    if (dinars.length) parts.push(`dinar ${dinars.join(', ')}`);
    if (sopars.length) parts.push(`sopar ${sopars.join(', ')}`);
    if (parts.length) linies.push(`*${d.nom}*: ${parts.join(' · ')}`);
  }
  if (!linies.length) return '';
  return `🍽️ Menú de la setmana\n${linies.join('\n')}`;
}

function textDia(dia) {
  const [any, mes, num] = dia.split('-').map(Number);
  const data = new Date(any, mes - 1, num);
  const cap = `${NOMS_DIES[data.getDay()]} ${num} ${deMes(mes - 1)}`;
  const plans = delDia(totsEvents(), dia).filter(e => e.tipus !== 'info' && !e.festa);
  if (!plans.length) return `📅 ${cap}: res apuntat`;
  const linies = plans.map(e => {
    const hora = etiquetaHora(e);
    const qui = e.qui === JUNTS ? 'tots dos' : e.qui;
    const sufix = qui ? ` (${qui})` : '';
    return `• ${hora} ${e.nom || e.titol}${sufix}`;
  });
  return `📅 ${cap}\n${linies.join('\n')}`;
}

// --- pintar: tota la pantalla de cop. «mostra» fa el mateix amb un pas suau quan es canvia de lloc o s'obre un record ---
const VISTES = {inici: vistaNosaltres, nosaltres: vistaNosaltres, records: vistaNosaltres, organitzar: vistaOrganitzar, menjar: vistaLlista, llista: vistaLlista, mes: vistaMes, drecera: vistaDrecera, plans: vistaPlans, menu: vistaMenu, receptes: vistaReceptes, regals: vistaRegals, calendari: vistaCalendari, super: vistaSuper, terra: () => CASA.vistaTerra(), siono: () => JUNT.vistaSiono(), sobre: () => JUNT.vistaSobre(), pregunta: () => JUNT.vistaPregunta()};
const FULLS = {benvinguda: fullBenvinguda, rec: (f) => REC.full(f), recnou: (f) => REC.full(f), recfoto: (f) => REC.full(f), espainou: (f) => REC.full(f), plat: fullPlat, apat: fullApat, nevera: (f) => fullNevera(f.id), recepta: (f) => fullRecepta(f.id), perfil: fullPerfil, rapid: fullRapid, regal: (f) => fullRegal(f.id), ev: (f) => fullEvent(f.clau), sobrenou: (f) => JUNT.full(f), apunta: fullApunta, llum: () => CASA.fullLlum()};
// els noms d'abans (enllaços i dreceres ja desats) porten a les pestanyes d'ara
const vistaDe = (v) => ({nosaltres: 'inici', records: 'inici', menjar: 'llista'}[v] ?? (VISTES[v] ? v : 'inici'));
const PESTANYES = [['inici', 'cor', 'Nosaltres'], ['organitzar', 'menu', 'Organitzar'], ['llista', 'plat', 'Menjar'], ['mes', 'punts', 'Més']];
const quiet = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const mon = (v) => MON_DE[v] ?? ({nosaltres: 'inici', records: 'inici', menjar: 'llista'}[v] ?? v);
let pintat = {vista: null, full: null}; // el que hi ha ara a la pantalla
const alçades = {}; // on s'havia quedat cada pestanya, per tornar-hi
function pintar() {
	const app = document.getElementById('app');
	if (!estat.clau) {
		app.innerHTML = vistaEntrar();
		document.body.className = '';
		pintat = {vista: null, full: null};
		return;
	}
	if (JUNT.ocupat()) return; // té una carta agafada amb el dit: es pinta quan la deixa anar
	// que el teclat i el que s'estava escrivint no es perdin quan arriba un canvi de l'altre
	const actiu = document.activeElement;
	const escrivint = actiu?.id && actiu.matches('input, textarea') ? {id: actiu.id, valor: actiu.value, nom: actiu.name, form: actiu.form?.id} : null;
	estat.vista = vistaDe(estat.vista);
	const n = pendents().length;
	const perEnviar = estat.cua.size && estat.xarxa !== 'local' ? estat.cua.size : 0;
	const full = estat.full;
	const vista = estat.vista;
	const m = mon(vista);
	const pare = MON_DE[vista];
	const nova = vista !== pintat.vista;
	const y = nova ? (MON_DE[pintat.vista] === vista ? (alçades[vista] ?? 0) : 0) : estat.amunt ? 0 : scrollY;
	if (nova && pintat.vista) alçades[pintat.vista] = scrollY;
	// si el full ja era obert, que no torni a pujar ni perdi on era; si es tanca, el vell baixa sol
	const abans = app.querySelector('.full');
	const seguit = full && abans?.dataset.t === full.t;
	const scrollFull = abans?.scrollTop ?? 0;
	const vells = abans && !full && !quiet() && !['rec', 'recfoto'].includes(abans.dataset.t) ? [app.querySelector('.vel'), abans] : [];
	const cap = m === vista ? (vista === 'inici' || m === 'inici' ? `<p class="cap-hola">${salutacio()}, ${esc(estat.qui)}</p>` : `<h1>${NOM_MON[m]}</h1>`) : `<button type="button" class="tornar" data-vista="${pare}">${icona('enrere', 22)}${NOM_MON[pare]}</button>`;
	const xarxa = perEnviar ? `${perEnviar} per enviar` : estat.xarxa === 'sense' ? 'Sense connexió' : '';
	app.innerHTML = `
	<div class="casa" ${full ? 'inert' : ''}>
	${vista === 'super' ? '' : `<header class="cap">${cap}<span class="cap-dreta">${xarxa ? `<button type="button" class="estat-xarxa" data-perfil title="${ESTAT_XARXA[estat.xarxa]}">${icona(estat.xarxa === 'sense' ? 'sense' : 'nuvol', 16)}${xarxa}</button>` : ''}<button type="button" class="cap-casa" data-llum-obre aria-label="${esc(CASA.textLlum())}">${CASA.casaPetita()}</button><button type="button" class="cap-qui" data-perfil aria-label="El teu perfil">${av(estat.qui)}</button></span></header>`}
	<main class="pantalla">${VISTES[vista]()}</main>
	${vista === 'super' ? '' : `<nav class="pestanyes" aria-label="Seccions"><div class="marca">${logo(34)}<b>Llar</b></div>${PESTANYES.map(([v, ic, nom]) => `<button type="button" class="pest" data-vista="${v}"${m === v ? ' aria-current="page"' : ''}>${icona(ic, 24)}<span>${nom}</span>${v === 'llista' && n ? `<i aria-label="${n} per comprar">${n}</i>` : v === 'inici' && JUNT.teNovetat() ? '<i class="punt" aria-label="Hi ha una cosa per a tu"></i>' : ''}</button>`).join('')}</nav>`}
	</div>
	${full ? `<div class="vel${seguit ? ' quiet' : ''}"></div><section class="full${seguit ? ' quiet' : ''}" data-t="${full.t}" role="dialog" aria-modal="true" tabindex="-1"><div class="full-nansa"></div><button type="button" class="full-tancar" data-tancar-full aria-label="Tancar">${icona('tancar', 20)}</button>${FULLS[full.t](full)}</section>` : ''}`;
	for (const v of vells) {
		const alt = v.scrollTop;
		v.classList.add('surt');
		v.setAttribute('inert', '');
		document.body.append(v);
		v.scrollTop = alt;
		setTimeout(() => v.remove(), 280);
	}
	document.body.dataset.vista = vista;
	document.body.classList.toggle('amb-full', !!full);
	document.body.classList.toggle('foto-dalt', m === 'inici' && vista === m || ['nosaltres', 'records'].includes(vista));
	if (nova || estat.amunt) scrollTo({top: y, behavior: 'instant'});
	estat.amunt = false;
	const el = app.querySelector('.full');
	if (seguit) el.scrollTop = scrollFull;
	else if (el) {
		const h = el.querySelector('h2');
		if (h) h.id ||= 'titol-full', el.setAttribute('aria-labelledby', h.id);
		if (!escrivint || !el.querySelector(`#${CSS.escape(escrivint.id)}`)) el.focus({preventScroll: true});
	} else if (pintat.full && pintat.des) app.querySelector(pintat.des)?.focus({preventScroll: true});
	if (escrivint) {
		const on = document.getElementById(escrivint.id) ?? (escrivint.form && document.querySelector(`#${escrivint.form} [name="${escrivint.nom}"]`));
		if (on) {
			on.value = escrivint.valor;
			on.focus({preventScroll: true});
			filtrar(on);
		}
	}
	pintat = {vista, full: full ? {...full} : null, des: full ? (pintat.full ? pintat.des : estat.des) : null};
	estat.ultim = null;
	estat.plaNou = null;
	pantallaEncesa(vista === 'super');
	REC.despres();
	JUNT.despres();
}
// la foto que es toca creix fins a ser la portada del record, i en tancar-lo hi torna
const aLaVista = (el) => {
	const r = el?.getBoundingClientRect();
	return r && r.bottom > 0 && r.top < innerHeight && r.width ? el : null;
};
const fotoDelMur = (id) => aLaVista([...document.querySelectorAll(`.casa [data-rec="${id}"] img`)].find((x) => aLaVista(x)));
function mostra(boto) {
	const era = pintat.full?.t === 'rec' ? pintat.full.id : null;
	const es = estat.full?.t === 'rec' ? estat.full.id : null;
	const vista = vistaDe(estat.vista);
	const deRecord = era !== es && pintat.full?.t !== 'recfoto' && estat.full?.t !== 'recfoto';
	if (!estat.clau || !pintat.vista || !document.startViewTransition || quiet() || JUNT.ocupat() || (!deRecord && vista === pintat.vista)) return pintar();
	const fons = (v) => (MON_DE[v] ? 1 : 0);
	document.documentElement.dataset.pas = deRecord ? 'record' : fons(vista) > fons(pintat.vista) ? 'endins' : fons(vista) < fons(pintat.vista) ? 'enfora' : 'costat';
	const d = es ? (aLaVista(boto?.querySelector('img')) ?? fotoDelMur(es)) : null;
	if (d) d.style.viewTransitionName = 'foto';
	let a = null;
	const t = document.startViewTransition(() => {
		pintar();
		if (era && !es) (a = fotoDelMur(era)) && (a.style.viewTransitionName = 'foto');
	});
	t.ready.catch(() => {});
	t.updateCallbackDone.catch(() => {});
	t.finished.catch(() => {}).finally(() => {
		if (a) a.style.viewTransitionName = '';
		delete document.documentElement.dataset.pas;
	});
}
// tancar el que hi ha obert: de la foto gran es torna al seu record
function tancaFull() {
	estat.full = estat.full?.t === 'recfoto' && estat.full.torna ? {t: 'rec', id: estat.full.torna} : null;
	mostra();
}
// els fulls també es tanquen estirant-los cap avall per la nansa
let estira = null;
document.addEventListener('pointerdown', (ev) => {
	const n = ev.target.closest?.('.full-nansa');
	if (!n || ev.button) return;
	estira = {el: n.parentElement, y0: ev.clientY, y: 0, t: performance.now()};
	n.setPointerCapture?.(ev.pointerId);
	estira.el.classList.add('estira');
});
document.addEventListener('pointermove', (ev) => {
	if (!estira) return;
	estira.y = Math.max(0, ev.clientY - estira.y0);
	estira.el.style.setProperty('--y', `${estira.y}px`);
});
for (const x of ['pointerup', 'pointercancel']) document.addEventListener(x, () => {
	if (!estira) return;
	const {el, y, t} = estira;
	estira = null;
	el.classList.remove('estira');
	if (y > 110 || (y > 30 && y / (performance.now() - t) > 0.6)) tancaFull();
	else el.style.setProperty('--y', '0px');
});

// --- el que es toca ---
// Records (records.js): el mur, el mapa dels viatges i el diari de cada record
const REC = crearRecords({estat, totes, tocar, nouId, ara, esc, icona, avisar, pintar: () => pintar(), av, SUPABASE, capcals, NOMS_DIES, deMes, majuscula, diaDe});
// El que feu junts (junts.js): les cartes de «Sí o no», els sobres sorpresa i la pregunta de la setmana
const JUNT = crearJunts({estat, totes, tocar, nouId, ara, esc, icona, avisar, pintar: () => pintar(), av, guardat, diaDe, mouDia, titolDia, deMes, vespresLliures, obrirPla, desarPla, normal, PERSONES, JUNTS});
// La casa dels dos (casa.js): el llum, el terra i la pel·lícula de l'any
const CASA = crearCasa({estat, totes, tocar, ara, esc, icona, diaDe, deMes, PERSONES, urlFoto: REC.urlFoto, horaDe, avisar});

document.addEventListener('click', (ev) => {
	if (ev.target.closest('.vel')) return tancaFull();
	const b = ev.target.closest('button');
	if (!b) return;
	const d = b.dataset;
	const f = (id) => estat.files[id]?.o;
	// d'on ve, per tornar-hi el focus quan es tanqui el full
	if (b.closest('.casa')) {
		const [k, v] = Object.entries(d)[0] ?? [];
		estat.des = k ? `[data-${k.replace(/[A-Z]/g, (x) => `-${x.toLowerCase()}`)}="${CSS.escape(v)}"]` : null;
	}
	if (d.anarRec) {
		estat.vista = 'records';
		estat.recEspai = d.anarRec;
		return mostra();
	}
	if (d.plaFet) {
		const p = f(d.plaFet);
		tocar(d.plaFet, {...p, fet: !p.fet, fetQuan: p.fet ? null : ara()});
		if (!p.fet) avisar('Fet! Toca «Fotos» per penjar-ne el record');
		return pintar();
	}
	if (d.plaTreure) {
		const id = d.plaTreure;
		tocar(id, {...f(id), esborrat: true});
		avisar(`«${f(id).text}» fora`, () => tocar(id, {...f(id), esborrat: false}));
		return pintar();
	}
	if (d.plaRecord) {
		const p = f(d.plaRecord);
		estat.vista = 'records';
		estat.full = {t: 'recnou', espai: 'plans', titol: p.text};
		return mostra();
	}
	if (REC.clic(d) || JUNT.clic(d) || CASA.clic(d)) return mostra(b);
	if (d.anyMira) return;
	if (d.mic !== undefined) {
		if (!document.getElementById('text-afegir')) {
			estat.vista = 'llista';
			pintar();
		}
		escoltar();
		return;
	}
	if (d.vista) {
		if (estat.vista === d.vista && !estat.full) return scrollTo({top: 0, behavior: quiet() ? 'instant' : 'smooth'});
		Object.assign(estat, {vista: d.vista, editant: false, full: null, junMatch: null});
		if (d.per) estat.perRegals = d.per;
		if (['calendari', 'menu', 'inici', 'nosaltres', 'organitzar'].includes(d.vista)) carregarCalendaris();
		if (d.focus) requestAnimationFrame(() => document.getElementById(d.focus)?.focus());
	} else if (d.fet) {
		tocar(d.fet, {...f(d.fet), fet: true, fetQuan: ara(), perQui: estat.qui});
		estat.ultim = d.fet;
		if (estat.vista === 'super') navigator.vibrate?.(10);
	} else if (d.desfer) tocar(d.desfer, {...f(d.desfer), fet: false});
	else if (d.buidar !== undefined) {
		const ids = alCarro().map((c) => c.id);
		for (const id of ids) tocar(id, {...f(id), arxivat: true});
		if (estat.vista === 'super') estat.vista = 'llista';
		avisar(`${ids.length} ${ids.length === 1 ? 'cosa comprada' : 'coses comprades'}`, () => ids.forEach((id) => tocar(id, {...f(id), arxivat: false})));
	} else if (d.treure) {
		const id = d.treure;
		tocar(id, {...f(id), esborrat: true});
		avisar(`«${f(id).nom}» fora de la llista`, () => tocar(id, {...f(id), esborrat: false}));
		if (!pendents().length) estat.editant = false;
	} else if (d.sovint || d.suggeriment) {
		afegir([d.sovint || d.suggeriment]);
		if (d.suggeriment) {
			const t = document.querySelector('#form-afegir textarea');
			if (t) t.value = '';
		}
	} else if (d.rapid) {
		const [id] = afegir([d.rapid]);
		if (id) avisar(`${d.rapid}, a la llista`, () => tocar(id, {...f(id), esborrat: true}));
	} else if (d.rapidFull) {
		const ja = pendents().find((c) => canon(c.nom) === canon(d.rapidFull));
		if (ja) tocar(ja.id, {...f(ja.id), esborrat: true});
		else afegir([d.rapidFull]);
	} else if (d.rapidTot !== undefined) estat.full = {t: 'rapid'};
	else if (d.editar !== undefined) estat.editant = !estat.editant;
	else if (d.compartir !== undefined) return compartir();
	else if (d.enviar) {
		const [que, dia] = d.enviar.split(':');
		const text = que === 'llista' ? textLlista() : que === 'menu' ? textMenuSetmana() : textDia(dia);
		if (!text) return avisar('No hi ha res per enviar');
		return enviar(`${text}\n\n${URL_LLAR}#${que === 'dia' ? `dia=${dia}` : `vista=${que}`}`);
	} else if (d.copiar) {
		navigator.clipboard?.writeText(d.copiar).then(() => avisar('Copiat'), () => avisar('No s’ha pogut copiar'));
		return;
	} else if (d.benvingudaFet !== undefined) {
		guardat.posar('llar-benvinguda-2', true);
		estat.full = null;
	} else if (d.benvingudaVeu !== undefined) estat.full = {t: 'benvinguda'};
	else if (d.temaTria) {
		guardat.posar('llar-tema', d.temaTria);
		posaTema();
	}
	else if (d.apatVeu) estat.full = {t: 'apat', dia: d.apatVeu, moment: d.moment};
	else if (d.noInstallar !== undefined) guardat.posar('llar-no-installar', true);
	else if (d.obrirDia) {
		const m = d.moment || momentPerDefecte(d.obrirDia);
		estat.full = {t: 'plat', dia: d.obrirDia, moment: m, per: perPerDefecte(d.obrirDia, m), tuppers: 0};
	} else if (d.platMoment) Object.assign(estat.full, {moment: d.platMoment, per: perPerDefecte(estat.full.dia, d.platMoment)});
	else if (d.platPer) {
		const per = estat.full.per.includes(d.platPer) ? estat.full.per.filter((q) => q !== d.platPer) : [...estat.full.per, d.platPer];
		if (per.length) estat.full.per = PERSONES.filter((q) => per.includes(q));
	} else if (d.platTupper) estat.full.tuppers = Math.max(0, Math.min(6, (estat.full.tuppers ?? 0) + Number(d.platTupper)));
	else if (d.nevera) estat.full = {t: 'nevera', id: d.nevera};
	else if (d.neveraPas) {
		const x = f(d.id);
		const racions = Math.max(0, x.racions + Number(d.neveraPas));
		tocar(d.id, {...x, racions, acabat: racions <= 0});
		if (!racions) estat.full = null;
	} else if (d.neveraAcabat) {
		const id = d.neveraAcabat;
		tocar(id, {...f(id), acabat: true});
		estat.full = null;
		avisar(`${f(id).nom}: fora de la nevera`, () => tocar(id, {...f(id), acabat: false}));
	} else if (d.deNevera) {
		// menjar-se un tupper: surt de la nevera (tantes racions com persones) i va al menú
		const id = d.deNevera;
		const x = f(id);
		const enPlat = estat.full?.t === 'plat';
		const dia = d.dia || estat.full?.dia || diaDe(new Date());
		const moment = d.moment || estat.full?.moment || momentPerDefecte(dia);
		const per = enPlat ? estat.full.per : perPerDefecte(dia, moment);
		const menja = Math.min(per.length, x.racions);
		tocar(id, {...x, racions: x.racions - menja, acabat: x.racions - menja <= 0});
		const apat = nouId();
		tocar(apat, {t: 'apat', dia, moment, tipus: 'tupper', nevera: id, consumides: menja, nom: x.nom, per, qui: estat.qui});
		estat.full = null;
		const dd = new Date(`${dia}T12:00`);
		avisar(`${x.nom}: ${moment === 'dinar' ? 'dinar' : 'sopar'} ${dia === diaDe(new Date()) ? 'd’avui' : `del ${NOMS_DIES[dd.getDay()].toLowerCase()}`}`, () => {
			tocar(apat, {...f(apat), esborrat: true});
			tocar(id, {...f(id), racions: f(id).racions + menja, acabat: false});
		});
	}
	else if (d.apat) {
		// el plat al menú, i el que cal comprar a la llista (sumat al que ja hi havia)
		// per a qui és, quants tuppers se'n fan i, per tant, quantes racions (les receptes són per a dos)
		const r = f(d.apat);
		const full = estat.full;
		const apat = nouId();
		const tuppers = full.tuppers ?? 0;
		const racions = full.per.length + tuppers;
		tocar(apat, {t: 'apat', dia: full.dia, moment: full.moment, tipus: 'recepta', recepta: d.apat, nom: r.nom, per: full.per, tuppers, qui: estat.qui});
		const {nous, sumats} = posarALlista(escalar(perComprar(r), racions / 2), apat);
		// els tuppers que en sobraran van sols a la nevera, a partir de l'endemà
		const neveraId = tuppers ? nouId() : null;
		if (neveraId) tocar(neveraId, {t: 'nevera', nom: r.nom, racions: tuppers, des: demaDe(full.dia), origen: apat, qui: estat.qui, quan: ara()});
		const n = nous.length + sumats;
		const rebost = delRebost(r).map((i) => i.nom.toLowerCase());
		estat.full = null;
		avisar(`${r.nom}: ${n ? `${n} ${n === 1 ? 'cosa' : 'coses'} a la llista` : 'no cal comprar res'}${tuppers ? ` · ${tuppers} a la nevera` : ''}${rebost.length ? ` · mireu que tingueu ${rebost.slice(0, 2).join(', ')}` : ''}`, () => {
			treureDeLlista(apat);
			tocar(apat, {...f(apat), esborrat: true});
			if (neveraId) tocar(neveraId, {...f(neveraId), esborrat: true});
		});
	} else if (d.acceptaApat) {
		const id = d.acceptaApat;
		tocar(id, {...f(id), estat: 'fix'});
		avisar(`«${f(id).nom}» ja és al menú`, () => tocar(id, {...f(id), estat: 'proposta'}));
	} else if (d.treureApat) {
		// treure el plat del menú també treu de la llista el que havia posat
		const id = d.treureApat;
		const a = f(id);
		tocar(id, {...a, esborrat: true});
		if (estat.full?.t === 'apat') estat.full = null;
		treureDeLlista(id);
		// si era un tupper, torna a la nevera; si n'havia de fer, aquests fora
		if (a.tipus === 'tupper' && f(a.nevera)) tocar(a.nevera, {...f(a.nevera), racions: f(a.nevera).racions + (a.consumides ?? 1), acabat: false});
		const fets = totes('nevera').filter((x) => x.origen === id);
		for (const x of fets) tocar(x.id, {...f(x.id), esborrat: true});
		avisar(`«${a.nom}» fora del menú${a.recepta ? ' i de la llista' : ''}`, () => {
			tocar(id, {...f(id), esborrat: false});
			const r = a.recepta && f(a.recepta);
			if (r) posarALlista(escalar(perComprar(r), (perDe(a).length + (a.tuppers ?? 0)) / 2), id);
			if (a.tipus === 'tupper' && f(a.nevera)) tocar(a.nevera, {...f(a.nevera), racions: Math.max(0, f(a.nevera).racions - (a.consumides ?? 1)), acabat: f(a.nevera).racions - (a.consumides ?? 1) <= 0});
			for (const x of fets) tocar(x.id, {...f(x.id), esborrat: false});
		});
	} else if (d.recepta !== undefined) estat.full = {t: 'recepta', id: d.recepta || null};
	else if (d.rapida !== undefined) estat.full.esb.rapida = !estat.full.esb.rapida;
	else if (d.ingAfegir !== undefined) afegirIngredients();
	else if (d.ingSug !== undefined) {
		const s = estat.full.sugg?.[Number(d.ingSug)];
		if (s) posaIngredient(s);
		const caixa = document.getElementById('ing-nou');
		if (caixa) caixa.value = '';
		estat.full.sugg = [];
	} else if (d.ingRapid) posaIngredient({nom: d.ingRapid, q: null, u: 'u', rebost: true});
	else if (d.ingTreure !== undefined) {
		const [fora] = estat.full.esb.ing.splice(Number(d.ingTreure), 1);
		avisar(`${fora.nom} fora de la recepta`, () => {
			estat.full?.esb?.ing.push(fora);
			pintar();
		});
	} else if (d.ingRebost !== undefined) {
		// passar del rebost a "per comprar" (amb la quantitat de sempre) o al revés
		const i = estat.full.esb.ing[Number(d.ingRebost)];
		i.rebost = !i.rebost;
		if (!i.rebost && i.q == null) Object.assign(i, habitual(i.nom) ?? {q: 1, u: 'u'});
		estat.full.flash = Number(d.ingRebost);
	} else if (d.ingPas !== undefined) {
		// − i +: d'1 en 1 (o de mig en mig per sota d'1), de 50 g en 50 g...
		const i = estat.full.esb.ing[Number(d.ingPas)];
		const pas = i.u === 'u' && (i.q ?? 1) <= 1 && d.sentit === '-1' ? 0.5 : (PAS[i.u] ?? 1);
		const q = Math.round(((i.q ?? 0) + pas * Number(d.sentit)) * 100) / 100;
		i.q = q > 0 ? q : null;
	} else if (d.aLlista) {
		const r = f(d.aLlista);
		const {nous, sumats} = posarALlista(perComprar(r));
		const n = nous.length + sumats;
		estat.full = null;
		avisar(n ? `${n} ${n === 1 ? 'cosa' : 'coses'} a la llista` : 'Ja hi són tots');
	} else if (d.esborrarRecepta) {
		const id = d.esborrarRecepta;
		tocar(id, {...f(id), esborrat: true});
		estat.full = null;
		avisar(`«${f(id).nom}» esborrada`, () => tocar(id, {...f(id), esborrat: false}));
	} else if (d.selDia) {
		anarAlDia(d.selDia);
	}
	else if (d.diaCal) {
		anarAlDia(d.diaCal);
		Object.assign(estat, {vista: 'calendari', calFiltre: 'T', full: null, amunt: true});
	} else if (d.calAvui !== undefined) anarAlDia(diaDe(new Date()));
	else if (d.calFiltre) estat.calFiltre = d.calFiltre;
	else if (d.plaObre) editarPla(d.plaObre);
	else if (d.evVeu) estat.full = {t: 'ev', clau: d.evVeu};
	else if (d.apQui || d.apTotDia !== undefined) {
		if (d.apQui) estat.full.qui = d.apQui;
		else Object.assign(estat.full, {hora: null, horaTocada: true});
	}
	else if (d.apunta !== undefined) {
		obrirPla({dia: d.apunta || diaDe(new Date()), diaTocat: false});
	}
	else if (d.mesCal) {
		estat.mesCal += Number(d.mesCal);
		estat.diaSel = null;
	}
	else if (d.acceptaPla) {
		const id = d.acceptaPla;
		tocar(id, {...f(id), estat: 'fix'});
		avisar(`«${f(id).titol}» ja és un pla`, () => tocar(id, {...f(id), estat: 'proposta'}));
	} else if (d.treurePla) {
		const id = d.treurePla;
		tocar(id, {...f(id), esborrat: true});
		estat.full = null;
		avisar(`«${f(id).titol}» fora del calendari`, () => tocar(id, {...f(id), esborrat: false}));
	} else if (d.treureCal) {
		const id = d.treureCal;
		tocar(id, {...f(id), esborrat: true});
		delete estat.cal[id];
		avisar(`Calendari «${f(id).nom}» tret`, () => tocar(id, {...f(id), esborrat: false}));
	} else if (d.per) estat.perRegals = d.per;
	else if (d.secreta !== undefined) estat.secreta = !estat.secreta;
	else if (d.compro) {
		const id = d.compro;
		tocar(id, {...f(id), comprat: {qui: estat.qui, quan: ara()}});
		avisar(`${f(id).nom}: el compres tu`, () => tocar(id, {...f(id), comprat: null}));
	} else if (d.noCompro) tocar(d.noCompro, {...f(d.noCompro), comprat: null});
	else if (d.regal) estat.full = {t: 'regal', id: d.regal};
	else if (d.donat) {
		const id = d.donat;
		tocar(id, {...f(id), donat: true, donatQuan: ara()});
		estat.full = null;
		avisar('Regal fet!', () => tocar(id, {...f(id), donat: false}));
	} else if (d.esborrarRegal) {
		const id = d.esborrarRegal;
		tocar(id, {...f(id), esborrat: true});
		estat.full = null;
		avisar(`«${f(id).nom}» esborrat`, () => tocar(id, {...f(id), esborrat: false}));
	} else if (d.perfil !== undefined) estat.full = {t: 'perfil'};
	else if (d.tancarFull !== undefined) return tancaFull();
	else if (d.desferAvis !== undefined) {
		desferAvis?.();
		desferAvis = null;
		amagarAvis();
	} else if (d.sortir !== undefined) {
		estat.clau = null;
		estat.full = null;
	} else return;
	mostra(b);
});

document.addEventListener('submit', async (ev) => {
	ev.preventDefault();
	const form = ev.target;
	const dades = new FormData(form);
	if (await REC.form(form, dades)) return;
	if (JUNT.form(form, dades)) return pintar();
	if (form.id === 'form-pla') {
		const text = String(dades.get('text') ?? '').trim();
		if (!text) return;
		tocar(nouId(), {t: 'idea-pla', text: majuscula(text), qui: estat.qui, quan: ara(), fet: false});
		form.reset();
		pintar();
		return;
	}
	if (form.id === 'form-afegir' && calIA(String(dades.get('text') ?? ''))) {
		const text = String(dades.get('text')).trim();
		const caixa = form.querySelector('textarea');
		caixa.value = '';
		form.classList.add('pensant');
		avisar('Entenent-ho…');
		entendre(text)
			.then(aplicarIA)
			.catch(() => {
				// sense IA (sense xarxa o Google ple): es fa com sempre, una cosa per tros
				const {nous} = posarALlista(trossos(text).map((n) => ({...llegirIngredient(n), rebost: false})));
				pintar();
				avisar(nous.length ? `${nous.length} a la llista (sense IA)` : 'No ho he pogut entendre');
			})
			.finally(() => document.getElementById('form-afegir')?.classList.remove('pensant'));
		return;
	}
	if (form.id === 'form-afegir') {
		const noms = trossos(dades.get('text'));
		if (!noms.length) return;
		const {nous, sumats} = posarALlista(noms.map((n) => ({...llegirIngredient(n), rebost: false})));
		const n = nous.length;
		form.querySelector('textarea').value = '';
		pintar();
		document.querySelector('#form-afegir textarea')?.focus();
		avisar(!n && !sumats ? 'Ja hi era' : !n ? 'Quantitat sumada' : n > 1 ? `${n} coses afegides` : `${estat.files[nous[0]].o.nom} afegit`);
	} else if (form.id === 'form-recepta') {
		afegirIngredients(); // el que hi hagués escrit a la casella de baix, també
		const esb = estat.full.esb;
		const nom = majuscula(String(dades.get('nom') ?? esb.nom).trim());
		const ingredients = esb.ing.filter((i) => i.nom.trim()).map((i) => ({nom: nomProducte(i.nom), q: i.rebost ? null : i.q, u: i.u, rebost: !!i.rebost}));
		if (!nom) return;
		if (!ingredients.length) return avisar('Posa-hi algun ingredient');
		const id = form.dataset.id || nouId();
		tocar(id, {...(estat.files[id]?.o ?? {qui: estat.qui}), t: 'recepta', nom, ingredients, rapida: !!esb.rapida, creada: estat.files[id]?.o?.creada ?? ara()});
		estat.full = null;
		pintar();
		avisar(form.dataset.id ? 'Recepta desada' : 'Recepta nova desada');
	} else if (form.id === 'form-plat-lliure') {
		// un plat fet (comprat, de fora...): al menú, i si cal, a la llista
		const nom = majuscula(String(dades.get('nom')).trim());
		if (!nom) return;
		const full = estat.full;
		tocar(nouId(), {t: 'apat', dia: full.dia, moment: full.moment, tipus: 'fet', recepta: null, nom, per: full.per, qui: estat.qui});
		if (dades.get('comprar')) afegir([nom]);
		estat.full = null;
		pintar();
		avisar(`${nom} al menú${dades.get('comprar') ? ' i a la llista' : ''}`);
	} else if (form.id === 'form-nevera') {
		// el que hi ha a la nevera ("2 tuppers de llenties")
		const text = String(dades.get('text') ?? '').trim();
		if (!text) return;
		const x = llegirNevera(text);
		tocar(nouId(), {t: 'nevera', nom: x.nom, racions: x.racions, des: diaDe(new Date()), qui: estat.qui, quan: ara()});
		form.querySelector('input').value = '';
		pintar();
		avisar(`${x.nom} a la nevera`);
	} else if (form.id === 'form-regal') {
		const llista = trossosRegals(dades.get('text'), perRegals());
		if (!llista.length) return;
		const n = afegirRegals(llista, estat.secreta);
		const quins = [...new Set(llista.map((g) => g.per))];
		if (quins.length === 1) estat.perRegals = quins[0];
		form.querySelector('textarea').value = '';
		pintar();
		avisar(!n ? 'Ja hi era' : n > 1 ? `${n} regals apuntats${quins.length > 1 ? ' a les dues llistes' : ''}` : `${llista[0].nom}: apuntat`);
	} else if (form.id === 'form-regal-edit') {
		const id = form.dataset.id;
		const enllac = String(dades.get('enllac') ?? '').trim();
		tocar(id, {...estat.files[id].o, nom: majuscula(String(dades.get('nom')).trim()), nota: String(dades.get('nota') ?? '').trim(), enllac: /^https?:\/\//.test(enllac) ? enllac : ''});
		estat.full = null;
		pintar();
		avisar('Desat');
	} else if (form.id === 'form-entrar') {
		await entrar(dades.get('codi'), dades.get('qui'));
	} else if (form.id === 'form-cal') {
		// un calendari nou: l'enllaç secret .ics de Google
		const url = String(dades.get('url') ?? '').trim();
		if (!/^https:\/\/calendar\.google\.com\/calendar\/ical\/.+\.ics$/.test(url)) return avisar('Ha de ser l’adreça secreta iCal de Google (acaba en .ics)');
		const id = nouId();
		tocar(id, {t: 'calendari', qui: estat.qui, nom: majuscula(String(dades.get('nom')).trim()), tipus: dades.get('tipus') === 'info' ? 'info' : 'plans', url});
		pintar();
		avisar('Calendari afegit');
		carregarCalendaris(true);
	} else if (form.id === 'form-apunta') {
		const fet = estat.full && desarPla({...estat.full, titol: String(dades.get('text') ?? '')}, dades.get('google'));
		if (!fet) return form.querySelector('input').focus();
		pintar();
		avisar(`${fet.nou.titol} · ${titolDia(fet.nou.dia).toLowerCase()}${fet.nou.hora ? ` a les ${fet.nou.hora}` : ''}`, () => tocar(fet.id, fet.vell ?? {...fet.nou, esborrat: true}));
	} else if (form.id === 'form-portar') {
		const boto = form.querySelector('button');
		boto.disabled = true;
		boto.textContent = 'Portant…';
		try {
			const text = await portarDe(dades.get('codi'));
			estat.full = null;
			pintar();
			avisar(text);
		} catch {
			boto.disabled = false;
			boto.textContent = 'Portar';
			avisar('Sense connexió: torna-ho a provar');
		}
	}
});
// a la casella d'afegir, Intro afegeix (Maj+Intro fa una línia nova, per enganxar llistes)
document.addEventListener('keydown', (ev) => {
	if (ev.key === 'Enter' && !ev.shiftKey && ev.target.matches('#form-afegir textarea, #form-regal textarea')) {
		ev.preventDefault();
		ev.target.form.requestSubmit();
	}
	// a la recepta, Intro a la casella d'ingredients l'afegeix (i a les altres no envia el formulari)
	if (ev.key === 'Enter' && !ev.shiftKey && ev.target.id === 'ing-nou') {
		ev.preventDefault();
		afegirIngredients();
		pintar();
	} else if (ev.key === 'Enter' && ev.target.matches('#form-recepta input')) ev.preventDefault();
	if (ev.key === 'Escape' && estat.full) tancaFull();
});
// el que hi ha escrit a la casella d'ingredients (un o uns quants: "3 ous, 1 paquet de pasta, pebre") → files
function afegirIngredients() {
	const caixa = document.getElementById('ing-nou');
	const text = caixa?.value ?? '';
	if (!estat.full?.esb || !text.trim()) return;
	if (/[,;\n]/.test(text.trim())) {
		// uns quants de cop (enganxats d'una recepta): cada un amb la seva quantitat o la de sempre
		const usos = usosIngredients();
		for (const tros of text.split(/\r?\n|,|;/).map((x) => x.replace(/^[\s\-*•·]+/, '').trim()).filter((x) => x.length > 1)) {
			const l = llegirIngredient(tros);
			posaIngredient(completar(l.nom, l, usos));
		}
	} else {
		// un de sol: el primer suggeriment (el que surt a dalt de tot)
		const l = llegirIngredient(text);
		posaIngredient(suggerimentsIng(text)[0] ?? completar(l.nom, l));
	}
	caixa.value = '';
	estat.full.sugg = [];
}
// mentre s'escriu: suggeriments a la llista, cerques als fulls i l'esborrany de la recepta (sense tornar a pintar tot)
function filtrar(el) {
	if (el.dataset?.camp && estat.full?.esb) {
		const i = estat.full.esb.ing[Number(el.dataset.i)];
		if (!i) return;
		if (el.dataset.camp === 'q') i.q = el.value === '' ? null : Number(el.value);
		else i[el.dataset.camp] = el.value;
	} else if (el.id === 'rec-nom' && estat.full?.esb) estat.full.esb.nom = el.value;
	else if (el.id === 'ing-nou' && estat.full?.esb) {
		const s = (estat.full.sugg = suggerimentsIng(el.value));
		const caixa = document.getElementById('ing-sug');
		caixa.hidden = !s.length;
		caixa.innerHTML = s
			.map((x, k) => `<button type="button" class="sug-ing${x.nou ? ' nou' : ''}" data-ing-sug="${k}"><span class="ic">${dib(x.nom)}</span><b>${x.nou ? `«${esc(x.nom)}»` : esc(x.nom)}</b><small>${textQuantitat(x)}</small></button>`)
			.join('');
	}
	else if (el.matches('#form-afegir textarea')) {
		const caixa = document.getElementById('suggeriments');
		const s = suggeriments(el.value);
		caixa.hidden = !s.length;
		caixa.innerHTML = s.map((n) => `<button type="button" data-suggeriment="${esc(n)}">${icona('mes', 13)}${esc(n)}</button>`).join('');
	} else if (el.id === 'cerca-plat' || el.id === 'cerca-receptes') {
		const t = normal(el.value);
		let algun = false;
		for (const li of document.querySelectorAll(el.id === 'cerca-plat' ? '.triar li' : '.receptes li')) {
			li.hidden = t && !li.dataset.nom.includes(t);
			algun ||= !li.hidden;
		}
		const buit = document.querySelector('.buit-cerca');
		if (buit) buit.hidden = algun;
	}
}
document.addEventListener('input', (ev) => filtrar(ev.target));
document.addEventListener('pointerdown', (ev) => {
	if (ev.target.closest('[data-ing-sug], [data-ing-afegir], [data-ing-rapid]') && document.activeElement?.id === 'ing-nou') ev.preventDefault();
});
document.addEventListener('change', (ev) => ev.target.matches('select[data-camp]') && filtrar(ev.target));
// si al nom d'un ingredient s'hi escriu la quantitat ("4 ous"), en sortir es posa al seu lloc
document.addEventListener('focusout', (ev) => {
	if (!ev.target.matches?.('.ing-nom') || !estat.full?.esb) return;
	const i = estat.full.esb.ing[Number(ev.target.dataset.i)];
	if (!i || !i.nom.trim()) return;
	// si s'hi ha escrit amb quantitat ("4 ous"), es reparteix
	const llegit = llegirIngredient(i.nom);
	if (llegit.q != null) Object.assign(i, {nom: llegit.nom, q: llegit.q, u: llegit.u});
});

// --- l'avís de baix (amb "Desfer" quan es pot) ---
let avisT = null;
let desferAvis = null;
function amagarAvis() {
	document.getElementById('avis')?.classList.remove('veure');
}
function avisar(text, desfer) {
	let a = document.getElementById('avis');
	if (!a) {
		a = document.createElement('div');
		a.id = 'avis';
		a.setAttribute('role', 'status');
		document.body.append(a);
	}
	desferAvis = desfer ?? null;
	a.innerHTML = `<span>${esc(text)}</span>${desfer ? '<button type="button" data-desfer-avis>Desfer</button>' : ''}`;
	a.classList.add('veure');
	clearTimeout(avisT);
	avisT = setTimeout(() => {
		amagarAvis();
		desferAvis = null;
	}, desfer ? 5000 : 2400);
}

// --- entendre amb IA: el que es dicta o s'enganxa va a la funció de Supabase (Gemini, gratis), que ho reparteix en
// compra, plans, regals i menú. Només hi va el text d'aquell missatge; la resta de la Llar segueix xifrada.
const FUNCIO_IA = 'quick-task';
// una llista curta de productes ("llet", "ous i pa") no cal enviar-la enlloc: es fa aquí, al moment
const calIA = (text) => SUPABASE.url && navigator.onLine && (text.trim().split(/\s+/).length > 4 || /\d|demà|dema|mañana|dissabte|diumenge|dilluns|dimarts|dimecres|dijous|divendres|sabado|domingo|lunes|martes|miercoles|jueves|viernes|regal|sopar|dinar|cena|comida|cumple|aniversari/i.test(text));
async function entendre(text) {
	const avui = new Date();
	const r = await fetch(`${SUPABASE.url}/functions/v1/${FUNCIO_IA}`, {
		method: 'POST',
		headers: capcals(),
		body: JSON.stringify({text, avui: `${diaDe(avui)} (${NOMS_DIES[avui.getDay()].toLowerCase()})`, qui: estat.qui}),
		signal: AbortSignal.timeout(35000), // si no, es fa sense IA
	});
	const d = await r.json();
	if (!r.ok || d.error) throw new Error(d.error ?? 'error');
	return d;
}
function aplicarIA(d) {
	const ids = [];
	const parts = [];
	if (d.llista?.length) {
		const {nous, sumats} = posarALlista(d.llista.map((x) => ({nom: nomProducte(x.nom), q: x.q ?? null, u: UNITATS[x.u] ? x.u : 'u', rebost: false})));
		ids.push(...nous);
		if (nous.length || sumats) parts.push(`${nous.length + (sumats || 0)} a la llista`);
	}
	const dataBona = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? '');
	for (const pl of d.plans ?? []) {
		if (!dataBona(pl.data)) continue;
		const id = nouId();
		const persones = PERSONES.filter((q) => (pl.persones ?? []).some((x) => normal(x) === normal(q)));
		const hora = /^\d{2}:\d{2}$/.test(pl.hora ?? '') ? pl.hora : null;
		const apat = pl.apat === 'dinar' || pl.apat === 'sopar' ? pl.apat : null; // menja fora: el menú ho mostra en aquell àpat
		tocar(id, {t: 'pla', titol: majuscula(pl.titol) + (pl.lloc && !normal(pl.titol).includes(normal(pl.lloc).replace(/^(a|al|a la|en|el|la) /, '')) ? ` ${/^(a|al|en|des de|per) /i.test(pl.lloc) ? pl.lloc : `a ${pl.lloc}`}` : ''), dia: pl.data, hora, franja: hora || apat ? null : FRANGES[pl.franja] ? pl.franja : null, apat, persones: persones.length ? persones : [estat.qui], qui: estat.qui, quan: ara()});
		ids.push(id);
	}
	if (d.plans?.length) {
		const p0 = d.plans[0];
		const qui = (p0.persones ?? []).length > 1 ? 'tots dos' : normal(p0.persones?.[0] ?? '') === normal(estat.qui) ? 'tu' : p0.persones?.[0];
		parts.push(d.plans.length === 1 ? `${majuscula(p0.titol)}${FRANGES[p0.franja] ? ` ${FRANGES[p0.franja]}` : ''}${qui ? ` (${qui})` : ''} al calendari` : `${d.plans.length} plans`);
	}
	for (const g of d.regals ?? []) {
		const per = PERSONES.find((q) => normal(q) === normal(g.per ?? '')) ?? JUNTS;
		const id = nouId();
		tocar(id, {t: 'regal', per, nom: majuscula(g.nom), nota: '', enllac: '', secret: per !== estat.qui && per !== JUNTS, qui: estat.qui, quan: ara(), comprat: null, donat: false});
		ids.push(id);
	}
	if (d.regals?.length) parts.push(d.regals.length === 1 ? 'un regal' : `${d.regals.length} regals`);
	// la nevera: els tuppers que ja tenen (si ja hi és, no es repeteix)
	const neveraNova = [];
	for (const n of d.nevera ?? []) {
		const nom = majuscula(String(n.nom ?? '').trim());
		if (!nom || nevera().some((x) => normal(x.nom) === normal(nom))) continue;
		const id = nouId();
		tocar(id, {t: 'nevera', nom, racions: Math.max(1, Math.min(20, Math.round(Number(n.racions) || 1))), des: diaDe(new Date()), qui: estat.qui, quan: ara()});
		ids.push(id);
		neveraNova.push(id);
	}
	if (neveraNova.length) parts.push(`${neveraNova.length} a la nevera`);
	// el menú: cada plat per a qui se'l menja; si és d'un tupper, en surt una ració per persona (com quan es tria a mà)
	const gastat = []; // [id de la nevera, racions] per poder-ho desfer
	const menuOrdre = [...(d.menu ?? [])].sort((a, b) => `${a.data}${a.apat === 'dinar' ? 0 : 1}`.localeCompare(`${b.data}${b.apat === 'dinar' ? 0 : 1}`));
	for (const m of menuOrdre) {
		if (!dataBona(m.data)) continue;
		const moment = m.apat === 'dinar' ? 'dinar' : 'sopar';
		const perIA = PERSONES.filter((q) => (m.per ?? []).some((x) => normal(x) === normal(q)));
		const per = perIA.length ? perIA : perPerDefecte(m.data, moment);
		const id = nouId();
		const tup = m.tupper && nevera().find((x) => normal(x.nom) === normal(m.plat) || normal(x.nom).includes(normal(m.plat)) || normal(m.plat).includes(normal(x.nom)));
		if (tup) {
			const menja = Math.min(per.length, tup.racions);
			tocar(tup.id, {...estat.files[tup.id].o, racions: tup.racions - menja, acabat: tup.racions - menja <= 0});
			if (!neveraNova.includes(tup.id)) gastat.push([tup.id, menja]);
			tocar(id, {t: 'apat', dia: m.data, moment, tipus: 'tupper', nevera: tup.id, consumides: menja, nom: tup.nom, per, qui: estat.qui});
		} else {
			const rec = totes('recepta').find((x) => !x.esborrat && normal(x.nom) === normal(m.plat));
			tocar(id, {t: 'apat', dia: m.data, moment, tipus: rec ? 'recepta' : 'fet', recepta: rec?.id ?? null, nom: rec?.nom ?? majuscula(m.plat), per, qui: estat.qui});
		}
		ids.push(id);
	}
	if (d.menu?.length) {
		const m0 = d.menu[0];
		const per0 = PERSONES.filter((q) => (m0.per ?? []).some((x) => normal(x) === normal(q)));
		parts.push(d.menu.length === 1 ? `${majuscula(m0.plat)}${per0.length === 1 ? ` (${per0[0] === estat.qui ? 'tu' : per0[0]})` : ''} al menú` : `${d.menu.length} plats al menú`);
	}
	pintar();
	const desfer = ids.length ? () => {
		ids.forEach((id) => estat.files[id] && tocar(id, {...estat.files[id].o, esborrat: true}));
		for (const [nid, n] of gastat) if (estat.files[nid]) tocar(nid, {...estat.files[nid].o, racions: estat.files[nid].o.racions + n, acabat: false});
	} : null;
	avisar(parts.length ? parts.join(' · ') : d.dubte || 'No hi he trobat res per apuntar', desfer);
}

async function entrar(codi, qui) {
	if (!normCodi(codi) || !qui) return;
	// un altre codi és una altra casa: el que hi havia al mòbil no hi té res a veure
	if (estat.codi && normCodi(estat.codi) !== normCodi(codi)) {
		estat.files = {};
		estat.cua = new Set();
		estat.bases = {};
		guardat.posar('llar-sembrat', false);
		desar();
	}
	const c = await prepararCasa(codi);
	Object.assign(estat, c, {codi: normCodi(codi), qui, error: null});
	guardat.posar('llar-codi', estat.codi);
	guardat.posar('llar-qui', qui);
	pintar();
	await sincronitzar();
	sembrarReceptes();
	carregarCalendaris();
	if (!guardat.llegir('llar-benvinguda-2', false) && !location.hash) estat.full = {t: 'benvinguda'};
	pintar();
	obrirEnllac();
}
// el que arriba per l'adreça: «#afegir=falta llet» (la drecera del WhatsApp), «#vista=llista» o «#dia=2026-12-03» (els enllaços
// que s'envien pel WhatsApp). Es fa un cop i l'adreça torna a quedar neta
function obrirEnllac() {
	if (!estat.clau || !location.hash) return;
	const p = new URLSearchParams(location.hash.slice(1));
	history.replaceState(null, '', location.pathname + location.search);
	const text = (p.get('afegir') ?? '').trim();
	if (text) {
		estat.vista = 'inici';
		estat.full = null;
		pintar();
		avisar('Entenent-ho…');
		const senseIA = () => {
			const {nous} = posarALlista(trossos(text).map((n) => ({...llegirIngredient(n), rebost: false})));
			pintar();
			avisar(nous.length ? `${nous.length} a la llista` : 'No ho he pogut entendre');
		};
		if (SUPABASE.url && navigator.onLine) entendre(text).then(aplicarIA).catch(senseIA);
		else senseIA();
		return;
	}
	const dia = p.get('dia');
	if (/^\d{4}-\d{2}-\d{2}$/.test(dia ?? '')) Object.assign(estat, {vista: 'calendari', diaSel: dia, full: null, mesCal: Number(dia.slice(0, 4)) * 12 + Number(dia.slice(5, 7)) - 1 - (new Date().getFullYear() * 12 + new Date().getMonth())});
	else if (['llista', 'super', 'menu', 'calendari', 'receptes', 'regals', 'plans', 'mes', 'drecera', 'organitzar', 'terra', 'siono', 'sobre', 'pregunta'].includes(p.get('vista'))) Object.assign(estat, {vista: p.get('vista'), full: null});
	pintar();
}
addEventListener('hashchange', obrirEnllac);

posaTema();
if (SUPABASE.url && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
if (estat.codi && estat.qui) entrar(estat.codi, estat.qui);
else pintar();
