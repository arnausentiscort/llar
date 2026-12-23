// --- El que feu junts (22/12/2026): tres jocs petits a Nosaltres, cadascun amb la seva rajola.
//   Sí o no: cartes amb plans (els que apunteu i uns quants de la casa). Si tots dos dieu que sí, es tria un vespre lliure.
//   El sobre: un prepara una sorpresa; l'altre rasca una pista cada dia i l'obre quan toca.
//   La pregunta: una cada setmana. La resposta de l'altre no es veu fins que no has respost.
// Cada vot i cada resposta és una fila de cada persona («vot-…-Arnau»): si toqueu alhora, cap no trepitja l'altra.
// Tot va xifrat amb el codi de casa; el que encara no pots veure només s'amaga a la pantalla (com les idees de regal secretes).

import {rajola, fonsRajola} from './rajoles.js';

export function crearJunts(c) {
	const {estat, totes, tocar, nouId, ara, esc, icona, avisar, pintar, guardat, diaDe, mouDia, titolDia, deMes, vespresLliures, obrirPla, desarPla, normal, PERSONES, JUNTS} = c;
	const altre = () => PERSONES.find((p) => p !== estat.qui);
	const la = (q) => (q === 'Núria' ? 'la Núria' : `l’${q}`);
	const La = (q) => (q === 'Núria' ? 'La Núria' : `L’${q}`);
	const de = (q) => (q === 'Núria' ? 'de la Núria' : `de l’${q}`);
	const avui = () => diaDe(new Date());
	const viu = (id) => {
		const o = estat.files[id]?.o;
		return o && !o.esborrat ? o : null;
	};

	// ===== 1 · Sí o no =====
	// cada mena de pla: el color de la carta i la rajola que la cobreix
	const CARTES = {menjar: ['#93402a', 'plans', 'tardor'], fora: ['#245a54', 'viatges', 'fora'], fer: ['#7c4a24', 'projectes', 'fer'], nit: ['#2c4159', 'pregunta', 'nit'], joc: ['#7c2f3e', 'projectes', 'sobre'], mar: ['#275878', 'fet', 'mar'], cor: ['#8a3344', 'sobre', 'sobre']};
	// l'ordre no es pot canviar (el vot es recorda pel número); les noves, al final
	const DE_CASA = [
		['Sopar a les fosques', 'A casa, només amb espelmes i sense mòbils', 'nit'],
		['Nit de jocs, i qui perd frega', 'Al millor de tres', 'joc'],
		['Curs de ceràmica', 'Un matí amb les mans brutes', 'fer'],
		['Dormir en un lloc on no heu dormit mai', 'A menys de dues hores de casa', 'fora'],
		['Sopar de tapes en tres bars', 'Una tapa a cada un, i canviar', 'menjar'],
		['Veure sortir el sol a la platja', 'Amb un termo i una manta', 'mar'],
		['Cuinar un plat d’un país a l’atzar', 'Gireu el globus i a cuinar', 'menjar'],
		['Pel·lícula triada per l’altre', 'Prohibit queixar-se fins al final', 'nit'],
		['Excursió amb entrepà', 'El cim, com més petit millor', 'fora'],
		['Fer-se un retrat l’un a l’altre', 'Cinc minuts i sense mirar el paper', 'fer'],
		['Un concert petit', 'D’algú que no conegueu cap dels dos', 'nit'],
		['Pizza feta a casa', 'Cadascú decora la meitat de l’altre', 'menjar'],
		['Tarda de recreatives', 'Qui guanya tria el sopar', 'joc'],
		['Un poble a l’atzar', 'Dit al mapa i cap allà', 'fora'],
		['Esmorzar llarg fora de casa', 'Sense pressa i sense plans després', 'menjar'],
		['Passeig de nit amb xocolata desfeta', 'Abric, bufanda i a caminar', 'nit'],
		['Repetir la primera cita', 'Tan igual com pugueu', 'cor'],
		['Mirar estrelles', 'Lluny dels fanals, amb una manta', 'nit'],
		['Escape room', 'A veure qui mana', 'joc'],
		['Un dia sense mòbils', 'Els dos, al calaix, fins al vespre', 'cor'],
		['Plantar alguna cosa i posar-li nom', 'I que no es mori', 'fer'],
		['Dia de banys calents', 'Aigua, vapor i cap conversa de feina', 'mar'],
		['Fer una llista de cançons vostra', 'Deu cadascú, i escoltar-la al cotxe', 'cor'],
		['Museu, però inventant les explicacions', 'Qui riu primer, convida', 'joc'],
	];
	const QUEDAR = 30 * 864e5; // un «ara no» torna a sortir al cap d'un mes
	const dibuixDe = (text) => {
		const t = normal(text);
		return /ramen|sopar|dinar|restaurant|menjar|vermut|esmorz|cuin|pizza|tapes/.test(t) ? 'menjar' : /platja|mar\b|banys|spa|piscina|vaixell/.test(t) ? 'mar' : /escapada|viatge|excursi|muntanya|poble|cap de setmana|aurores|vol\b/.test(t) ? 'fora' : /joc|escape|bitlles|karting/.test(t) ? 'joc' : /curs|taller|ceramica|pintar|fer /.test(t) ? 'fer' : /cine|concert|teatre|nit/.test(t) ? 'nit' : 'cor';
	};
	const carta = (ref) => {
		if (ref.startsWith('casa-')) {
			const x = DE_CASA[Number(ref.slice(5))];
			return x && {ref, titol: x[0], sub: x[1], dib: x[2]};
		}
		const p = viu(ref);
		return p && !p.fet ? {ref, titol: p.text, sub: p.qui === estat.qui ? 'Ho vas apuntar tu' : `Ho va apuntar ${la(p.qui)}`, dib: dibuixDe(p.text), qui: p.qui} : null;
	};
	const totesRefs = () => [...totes('idea-pla').filter((p) => !p.fet).sort((a, b) => (b.quan ?? '').localeCompare(a.quan ?? '')).map((p) => p.id), ...DE_CASA.map((_, i) => `casa-${i}`)];
	// qui apunta una idea ja ha dit que sí
	const vot = (ref, q) => viu(`vot-${ref}-${q}`) ?? (viu(ref)?.qui === q ? {si: true} : null);
	const quedada = (ref) => {
		const a = viu(`acord-${ref}`);
		return !!(a && viu(a.pla));
	};
	const pila = () =>
		totesRefs().filter((ref) => {
			if (quedada(ref) || !carta(ref)) return false;
			const v = vot(ref, estat.qui);
			return !v || (!v.si && Date.now() - new Date(v.quan) > QUEDAR);
		});
	const acords = () => totesRefs().filter((ref) => carta(ref) && !quedada(ref) && PERSONES.every((q) => vot(ref, q)?.si));
	const votar = (ref, si) => tocar(`vot-${ref}-${estat.qui}`, {t: 'vot', ref, qui: estat.qui, si, quan: ara()});
	const htmlCarta = (x, cl = '') => {
		const [color, mena, pal] = CARTES[x.dib];
		return `<div class="jc-carta ${cl}" data-ref="${x.ref}" style="--c:${color}"><span class="jc-raj" style='background-image:${fonsRajola(mena, '', pal)}'></span><span class="jc-segell si">Sí</span><span class="jc-segell no">Ara no</span><h2>${esc(x.titol)}</h2><p>${esc(x.sub)}</p></div>`;
	};
	const dues = () => `<div class="jc-dues">${PERSONES.map((p) => `<span class="p-${p === 'Núria' ? 'N' : 'A'}">${p[0]}</span>`).join('')}</div>`;

	function vistaSiono() {
		const match = estat.junMatch && acords().includes(estat.junMatch) ? carta(estat.junMatch) : null;
		if (match) {
			const ds = vespresLliures(3, true);
			return `<section class="jc-match"><span class="jc-match-raj" aria-hidden="true">${['tardor', 'sobre', 'estiu', 'siono', 'hivern', 'primavera', 'sobre', 'pregunta'].map((p, i) => `<i style="--i:${i}">${rajola(['plans', 'sobre', 'fet', 'viatges'][i % 4], '', p)}</i>`).join('')}</span>${dues()}<h1>Els dos heu dit que sí</h1><p>${esc(match.titol)}. ${ds.length ? 'Aquests vespres els teniu lliures tots dos:' : 'Quan us va bé?'}</p>
			<div class="jc-dies">${ds.map((d) => `<button type="button" data-jun-posa="${d}">${titolDia(d)}${icona('seguent', 18)}</button>`).join('')}<button type="button" data-jun-altre-dia>Un altre dia${icona('seguent', 18)}</button></div>
			<button type="button" class="jc-net" data-jun-despres>Ja ho decidirem</button></section>`;
		}
		const p = pila();
		const pendents = acords();
		const cartes = p.slice(0, 2).map(carta);
		return `<header class="titol"><h1>Us ve de gust?</h1></header>
		${cartes.length ? `<div class="jc-escena">${cartes[1] ? htmlCarta(cartes[1], 'sota') : ''}${htmlCarta(cartes[0], 'dalt')}</div>
		<div class="jc-dos"><button type="button" data-jun-vot="0" aria-label="Ara no">${icona('tancar', 28)}</button><button type="button" class="si" data-jun-vot="1" aria-label="Sí">${icona('cor', 30)}</button></div>
		<p class="jc-peu">${La(altre())} només ho sabrà si també diu que sí.</p>`
		: `<div class="buit"><span class="buit-raj">${rajola('siono', '', 'siono').repeat(3)}</span><b>Ja les has vist totes</b><p>Apunta un pla teu i li sortirà ${altre() === 'Núria' ? 'a la Núria' : `a l’${altre()}`}.</p></div>`}
		<div class="jc-llista">${pendents.map((ref) => `<button type="button" data-jun-match="${ref}"><span><b>${esc(carta(ref).titol)}</b><small>Els dos heu dit que sí. Falta el dia</small></span>${icona('seguent', 18)}</button>`).join('')}<button type="button" data-vista="plans"><span><b>Apuntar un pla vostre</b><small>Surt com una carta més</small></span>${icona('mes', 18)}</button></div>`;
	}
	const quedat = (ref, pla) => tocar(`acord-${ref}`, {t: 'acord', ref, pla, qui: estat.qui, quan: ara()});

	// --- arrossegar la carta amb el dit ---
	let dit = null, volant = false;
	const ocupat = () => !!dit || volant;
	const mou = (el, x) => {
		el.style.transform = `translateX(${x}px) rotate(${x / 18}deg)`;
		el.querySelector('.si').style.opacity = x / 90;
		el.querySelector('.no').style.opacity = -x / 90;
	};
	document.addEventListener('pointerdown', (ev) => {
		const el = ev.target.closest?.('.jc-carta.dalt');
		if (!el || volant || ev.button) return;
		dit = {el, x0: ev.clientX, x: 0, id: ev.pointerId};
		el.setPointerCapture?.(ev.pointerId);
		el.classList.add('mou');
	});
	document.addEventListener('pointermove', (ev) => {
		if (!dit || ev.pointerId !== dit.id) return;
		dit.x = ev.clientX - dit.x0;
		mou(dit.el, dit.x);
	});
	const deixa = (ev) => {
		if (!dit || ev.pointerId !== dit.id) return;
		const {el, x} = dit;
		dit = null;
		el.classList.remove('mou');
		if (ev.type === 'pointerup' && Math.abs(x) > 90) llencar(x > 0);
		else {
			mou(el, 0);
			setTimeout(pintar, 300); // per si mentrestant ha arribat res de l'altre
		}
	};
	document.addEventListener('pointerup', deixa);
	document.addEventListener('pointercancel', deixa);
	function llencar(si) {
		const el = document.querySelector('.jc-carta.dalt');
		if (!el || volant) return;
		volant = true;
		mou(el, si ? 520 : -520);
		const ref = el.dataset.ref;
		setTimeout(() => {
			volant = false;
			votar(ref, si);
			if (si && acords().includes(ref)) estat.junMatch = ref;
			pintar();
		}, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 240);
	}

	// ===== 2 · El sobre =====
	const sobres = () => totes('sobre').sort((a, b) => `${a.dia}${a.hora}`.localeCompare(`${b.dia}${b.hora}`));
	const obert = (s) => viu(`obert-${s.id}`);
	const esPotObrir = (s) => new Date(`${s.dia}T${s.hora}`) <= new Date();
	const diaPista = (s, i) => mouDia(s.dia, -(s.pistes.length - 1 - i)); // l'última, el mateix dia
	const perMi = () => sobres().filter((s) => s.de !== estat.qui);
	// el que toca ara: el primer per obrir i, si no n'hi ha cap, l'obert fa poc
	const elMeu = () => perMi().find((s) => !obert(s)) ?? perMi().filter((s) => obert(s) && s.dia >= mouDia(avui(), -3)).at(-1);
	const rascades = () => new Set(guardat.llegir('llar-rascades', []));
	const pistaNova = (s) => s.pistes.some((_, i) => diaPista(s, i) <= avui() && !rascades().has(`${s.id}-${i}`));
	const quanEs = (s) => `${titolDia(s.dia).toLowerCase()} a les ${s.hora}`;
	function alCalendari() {
		return sobres().map((s) => ({sobre: s.id, inici: new Date(`${s.dia}T${s.hora}`), nom: s.de !== estat.qui && obert(s) ? s.titol : s.de === estat.qui ? `Sorpresa per a ${la(altre())}` : `Sorpresa ${de(s.de)}`})).map((e) => ({...e, titol: e.nom}));
	}
	function vistaSobre() {
		const s = elMeu();
		const meus = sobres().filter((x) => x.de === estat.qui && x.dia >= mouDia(avui(), -7));
		let cos = `<header class="titol"><h1>El sobre</h1></header><div class="jc-sobre mostra" aria-hidden="true"><span class="s-cos"></span><span class="s-tapa"></span><span class="lacre">${estat.qui[0]}</span></div><p class="sec-text centre">Prepara un pla sense dir quin. ${La(altre())} només veurà el dia i les pistes que li deixis.</p>`;
		if (s) {
			const ob = !!obert(s);
			const pot = !ob && esPotObrir(s);
			cos = `<header class="titol"><h1>${La(s.de)} t’ha preparat una cosa</h1></header>
			<button type="button" class="jc-sobre${ob ? ' ob' : ''}${pot ? ' pot' : ''}" ${pot ? `data-jun-obre="${s.id}"` : 'disabled'} aria-label="${ob ? 'Sobre obert' : pot ? 'Obrir el sobre' : 'Sobre tancat'}"><span class="s-dins"></span>${ob ? `<span class="s-carta"><b>${esc(s.titol)}</b>${s.detall ? `<small>${esc(s.detall)}</small>` : ''}</span>` : ''}<span class="s-cos"></span><span class="s-tapa"></span><span class="lacre">${s.de[0]}</span></button>
			<h2 class="jc-quan">${ob ? 'Que vagi molt bé!' : pot ? 'Ja el pots obrir: toca’l' : `S’obre ${esc(quanEs(s))}`}</h2>
			${s.pistes.length ? `<div class="jc-pistes">${s.pistes.map((p, i) => { const d = diaPista(s, i); const k = `${s.id}-${i}`; return `<div class="jc-pista"><b>${titolDia(d < avui() ? avui() : d)}</b>${ob || d <= avui() ? `<div class="jc-rasca"><span>${esc(p)}</span>${ob || rascades().has(k) ? '' : `<canvas data-rasca="${k}" role="button" tabindex="0" aria-label="Rascar la pista"></canvas>`}</div>` : '<span class="tancada">Pista tancada</span>'}</div>`; }).join('')}</div>` : ''}
			${ob ? `<button type="button" class="boto-suau ample" data-jun-record="${s.id}">Guardar-ne el record</button>` : ''}`;
		}
		return `${cos}
		${meus.length ? `<h2 class="sub">Els que has preparat</h2><div class="jc-llista">${meus.map((x) => `<button type="button" data-jun-edita="${x.id}"><span><b>${esc(x.titol)}</b><small>${titolDia(x.dia)} a les ${x.hora}, ${obert(x) ? 'ja l’ha obert' : 'encara tancat'}</small></span>${icona('seguent', 18)}</button>`).join('')}</div>` : ''}
		<button type="button" class="${s ? 'boto-suau ample' : 'boto-gran'}" data-jun-prepara>Preparar-ne un per a ${la(altre())}</button>`;
	}
	function full(f) {
		return `<h2>${f.id ? 'Canviar la sorpresa' : `Una sorpresa per a ${la(altre())}`}</h2>
		<form class="ap" id="form-sobre">
			<label>Què fareu?<input name="titol" value="${esc(f.titol ?? '')}" placeholder="Sopar al port" autocomplete="off" required minlength="2"></label>
			<label>Un detall, si vols<input name="detall" value="${esc(f.detall ?? '')}" placeholder="Convido jo" autocomplete="off"></label>
			<div class="ap-dos"><label>Quin dia<input type="date" name="dia" value="${f.dia}" min="${avui()}" required></label><label>S’obre a les<input type="time" name="hora" value="${f.hora}" required></label></div>
			<fieldset><legend>Pistes, una cada dia (l’última, el mateix dia)</legend>${[0, 1, 2].map((i) => `<input name="pista" value="${esc(f.pistes?.[i] ?? '')}" aria-label="Pista ${i + 1}" placeholder="${['Porta l’abric gros', 'No sopis massa tard', 'Agafarem el tren'][i]}" autocomplete="off">`).join('')}</fieldset>
			<button type="submit" class="boto-gran">${f.id ? 'Desar' : 'Tancar el sobre'}</button>
			${f.id ? `<button type="button" class="ap-treu" data-jun-treu="${f.id}">Treure la sorpresa</button>` : ''}
		</form>`;
	}
	function preparaRasca(cv) {
		const r = cv.getBoundingClientRect();
		const g = cv.getContext('2d');
		const f = devicePixelRatio || 1;
		cv.width = r.width * f;
		cv.height = r.height * f;
		g.scale(f, f);
		// el que tapa la pista: ones fines de color ocre, com el revers d'una carta
		g.fillStyle = '#d79f45';
		g.fillRect(0, 0, r.width, r.height);
		g.strokeStyle = 'rgba(138, 51, 68, .28)';
		g.lineWidth = 2;
		for (let y = -10; y < r.height + 20; y += 11) {
			g.beginPath();
			for (let x = 0; x <= r.width; x += 4) g.lineTo(x, y + Math.sin(x / 9) * 4);
			g.stroke();
		}
		g.fillStyle = '#d79f45';
		g.fillRect(12, r.height / 2 - 13, 136, 26);
		g.fillStyle = '#3d2410';
		g.font = '600 16px system-ui, sans-serif';
		g.textBaseline = 'middle';
		g.fillText('Rasca amb el dit', 18, r.height / 2);
		g.globalCompositeOperation = 'destination-out';
		// es rasca de debò: una quadrícula de 12 × 3 diu quant se n'ha destapat, i passada la meitat cau la resta
		const rascat = new Set();
		let punt = null, fet = false;
		const fora = () => {
			if (fet) return;
			fet = true;
			guardat.posar('llar-rascades', [...rascades(), cv.dataset.rasca].slice(-60));
			cv.style.opacity = 0;
			cv.style.pointerEvents = 'none';
			navigator.vibrate?.(12);
		};
		g.lineWidth = 34;
		g.lineCap = 'round';
		const pinta = (ev) => {
			if (!punt || fet) return;
			const q = cv.getBoundingClientRect();
			const nou = [ev.clientX - q.left, ev.clientY - q.top];
			g.beginPath();
			g.moveTo(...punt);
			g.lineTo(nou[0] + 0.01, nou[1]);
			g.stroke();
			const passos = Math.ceil(Math.hypot(nou[0] - punt[0], nou[1] - punt[1]) / 12) || 1;
			for (let i = 0; i <= passos; i++) {
				const x = punt[0] + ((nou[0] - punt[0]) * i) / passos, y = punt[1] + ((nou[1] - punt[1]) * i) / passos;
				for (const dy of [-11, 0, 11]) {
					const cx = Math.floor((x / q.width) * 12), cy = Math.floor(((y + dy) / q.height) * 3);
					if (cx >= 0 && cx < 12 && cy >= 0 && cy < 3) rascat.add(cx * 3 + cy);
				}
			}
			punt = nou;
			if (rascat.size > 20) fora();
		};
		cv.addEventListener('pointerdown', (ev) => {
			const q = cv.getBoundingClientRect();
			punt = [ev.clientX - q.left, ev.clientY - q.top];
			try { cv.setPointerCapture(ev.pointerId); } catch { /* el dit ja no hi és */ }
			pinta(ev);
		});
		cv.addEventListener('pointermove', pinta);
		for (const x of ['pointerup', 'pointercancel']) cv.addEventListener(x, () => (punt = null));
		cv.addEventListener('keydown', (ev) => ['Enter', ' '].includes(ev.key) && (ev.preventDefault(), fora()));
	}

	// ===== 3 · La pregunta =====
	// l'ordre no es pot canviar (la setmana diu quina toca); les noves, al final
	const PREGUNTES = [
		'Si demà no hi hagués feina, què faríem?', 'Quin sopar nostre repetiries ara mateix?', 'Què faig que et fa riure i no ho sé?',
		'Quina cançó és nostra, encara que no ho haguem dit mai?', 'Què vas pensar el primer dia que em vas veure?', 'On ens veus d’aquí a cinc anys?',
		'Quina cosa petita t’ha agradat aquesta setmana?', 'Quin viatge faries demà amb una sola maleta?', 'En què som exactament iguals?',
		'Quina mania meva defensaries davant d’un jutge?', 'Què t’agradaria que féssim més sovint?', 'Si obríssim un negoci junts, de què seria?',
		'Quin ha estat el dia més absurd que hem viscut?', 'Quin plat meu salvaries i quin no?', 'Què has après de mi?',
		'Si tinguéssim un dia de vint-i-cinc hores, per a què seria l’hora de més?', 'Quina foto nostra posaries en un marc?', 'Què et fa sentir a casa?',
		'Quina aventura ens falta?', 'Qui dels dos sobreviuria més a una illa deserta, i per què?', 'Quin moment d’aquest any guardaries en un pot?',
		'Què diries de mi a algú que no em coneix?', 'Quina tradició ens hem d’inventar?', 'Quina pel·lícula seria la nostra història?',
		'Què t’hauria agradat que et preguntés aquesta setmana?', 'Quin superpoder em donaries?', 'De què estàs orgullós o orgullosa últimament?',
		'Quin lloc de Reus és el nostre?', 'Què faríem amb un any sabàtic?', 'Quina va ser la nostra millor improvisació?',
	];
	const dilluns = (d = avui()) => mouDia(d, -((new Date(`${d}T12:00`).getDay() + 6) % 7));
	const numSetmana = (s) => Math.round(new Date(`${s}T12:00Z`) / 6048e5);
	const pregunta = (s) => PREGUNTES[numSetmana(s) % PREGUNTES.length];
	const resposta = (s, q) => viu(`resp-${s}-${q}`);
	function vistaPregunta() {
		const s = dilluns();
		const meva = resposta(s, estat.qui), seva = resposta(s, altre());
		const cl = (q) => (q === 'Núria' ? 'p-N' : 'p-A');
		const velles = [...new Set(totes('resposta').map((r) => r.setmana))].filter((x) => x !== s && resposta(x, estat.qui) && resposta(x, altre())).sort().reverse();
		const gira = seva && meva && estat.junGira !== s;
		return `<section class="jc-preg"><span class="jc-preg-raj" aria-hidden="true" style='background-image:${fonsRajola('pregunta', '', 'pregunta')}'></span><h1>${esc(pregunta(s))}</h1>
			${meva ? `<div class="jc-resp ${cl(estat.qui)}"><b>${esc(estat.qui)}</b><span>${esc(meva.text)}</span></div>` : `<form id="form-pregunta"><textarea id="text-pregunta" name="text" rows="2" aria-label="La teva resposta" placeholder="La teva resposta" maxlength="400" required></textarea><button type="submit" class="boto-gran">Respondre</button></form>`}
			${meva && seva ? `<div class="jc-resp ${cl(altre())}${gira ? ' gira' : ''}"><b>${esc(altre())}</b><span>${esc(seva.text)}</span></div>` : `<div class="jc-resp tapada ${cl(altre())}"><b>${seva ? `${La(altre())} ja ha respost` : `${La(altre())} encara no ha respost`}</b><span>${meva ? 'Quan ho faci, la veuràs aquí.' : seva ? 'Respon tu i la veuràs.' : 'Comença tu.'}</span></div>`}
		</section>
		${velles.length ? `<h2 class="sub">Les d’abans</h2><div class="jc-velles">${velles.map((x) => `<details><summary>${esc(resposta(x, estat.qui).pregunta ?? pregunta(x))}</summary>${PERSONES.map((q) => `<p><b>${q}</b> ${esc(resposta(x, q).text)}</p>`).join('')}</details>`).join('')}</div>` : ''}`;
	}

	// ===== a Nosaltres: les novetats (a la franja de dalt, només si n'hi ha) i les tres rajoles dels jocs =====
	function estats() {
		const s = perMi().find((x) => !obert(x));
		const a = acords();
		const st = dilluns();
		const meva = resposta(st, estat.qui), seva = resposta(st, altre());
		const nova = meva && seva && guardat.llegir('llar-resp-vista', null) !== st;
		const n = pila().length;
		return {
			sobre: {nom: 'El sobre', nou: !!s && (esPotObrir(s) || pistaNova(s)), gran: s ? `${La(s.de)} t’ha preparat una cosa` : `Fes-li una sorpresa ${altre() === 'Núria' ? 'a la Núria' : `a l’${altre()}`}`, text: s ? (esPotObrir(s) ? 'Ja el pots obrir' : pistaNova(s) ? 'Tens una pista per rascar' : `S’obre ${quanEs(s)}`) : 'Un pla secret, amb pistes', curt: s ? (esPotObrir(s) ? 'Obre’l' : pistaNova(s) ? 'Una pista' : 'Tancat') : 'Fes-ne un', pes: s ? (esPotObrir(s) || pistaNova(s) ? 5 : 2) : 0},
			siono: {nom: 'Sí o no', nou: a.length > 0, gran: a.length ? 'Els dos heu dit que sí' : n ? 'Us ve de gust?' : 'Us ve de gust?', text: a.length ? `${carta(a[0]).titol}: trieu el dia` : n ? `${n} ${n === 1 ? 'carta' : 'cartes'} per mirar` : 'Ja les has vist totes', curt: a.length ? 'Trieu el dia' : n ? `${n} ${n === 1 ? 'carta' : 'cartes'}` : 'Tot vist', pes: a.length ? 4 : n ? 1 : 0},
			pregunta: {nom: 'La pregunta', nou: !!nova || (!!seva && !meva), gran: pregunta(st), text: nova ? `${La(altre())} ha respost: mira-ho` : meva && seva ? 'Heu respost tots dos' : meva ? `Falta ${la(altre())}` : seva ? `${La(altre())} ja ha respost` : 'La d’aquesta setmana', curt: nova ? 'Ha respost' : meva && seva ? 'Heu respost' : meva ? 'Resposta teva' : seva ? `Falta la teva` : 'Una de nova', pes: nova ? 4.5 : meva ? 0 : seva ? 3 : 1.5},
		};
	}
	const noves = () => Object.entries(estats()).filter(([, x]) => x.nou).sort((a, b) => b[1].pes - a[1].pes).map(([k, x]) => ({k, gran: x.gran, text: x.text}));
	const peces = () => `<section class="jocs" aria-label="Per fer junts">${Object.entries(estats()).map(([k, x]) => `<button type="button" data-vista="${k}"><span class="jocs-raj">${rajola(k, '', k)}${x.nou ? '<i class="punt"></i>' : ''}</span><b>${x.nom}</b><small>${esc(x.curt)}</small></button>`).join('')}</section>`;
	const portada = () => noves().map((x) => `<b>${esc(x.gran)}</b> ${esc(x.text)}`).join('') + peces();
	const teNovetat = () => Object.values(estats()).some((x) => x.nou);

	// ===== els tocs i els formularis =====
	function clic(d) {
		if (d.junVot !== undefined) return llencar(d.junVot === '1'), false;
		if (d.junMatch) return (estat.junMatch = d.junMatch), window.scrollTo(0, 0), true;
		if (d.junDespres !== undefined) return (estat.junMatch = null), true;
		if (d.junPosa || d.junAltreDia !== undefined) {
			const ref = estat.junMatch, x = ref && carta(ref);
			if (!x) return true;
			const pla = {id: null, ref, titol: x.titol, dia: d.junPosa ?? mouDia(avui(), 1), hora: d.junPosa ? '21:00' : null, qui: JUNTS, diaTocat: true, horaTocada: true};
			if (d.junAltreDia !== undefined) return obrirPla(pla), true;
			const fet = desarPla(pla);
			estat.junMatch = null;
			avisar('Apuntat. Toca’l per canviar l’hora', () => tocar(fet.id, {...fet.nou, esborrat: true}));
			return true;
		}
		if (d.junPrepara !== undefined) return (estat.full = {t: 'sobrenou', dia: vespresLliures(1, true)[0] ?? mouDia(avui(), 3), hora: '18:00'}), true;
		if (d.junEdita) return (estat.full = {t: 'sobrenou', ...viu(d.junEdita), t: 'sobrenou', id: d.junEdita}), true;
		if (d.junTreu) {
			const o = viu(d.junTreu);
			tocar(d.junTreu, {...o, esborrat: true});
			estat.full = null;
			avisar('Sorpresa treta', () => tocar(d.junTreu, {...o}));
			return true;
		}
		if (d.junObre) {
			tocar(`obert-${d.junObre}`, {t: 'sobre-obert', sobre: d.junObre, qui: estat.qui, quan: ara()});
			estat.junObrint = true;
			return true;
		}
		if (d.junRecord) return Object.assign(estat, {vista: 'records', full: {t: 'recnou', espai: 'plans', titol: viu(d.junRecord).titol}}), true;
		return false;
	}
	function form(f, dades) {
		if (f.id === 'form-pregunta') {
			const text = String(dades.get('text') ?? '').trim();
			if (!text) return true;
			const s = dilluns();
			f.reset();
			document.activeElement?.blur(); // que «pintar» no torni a posar el text a la casella
			tocar(`resp-${s}-${estat.qui}`, {t: 'resposta', setmana: s, pregunta: pregunta(s), text, qui: estat.qui, quan: ara()});
			return true;
		}
		if (f.id === 'form-sobre') {
			const t = (k) => String(dades.get(k) ?? '').trim();
			if (t('titol').length < 2) return true;
			const id = estat.full.id ?? nouId();
			const vell = viu(id) ?? {t: 'sobre', de: estat.qui, quan: ara()};
			tocar(id, {...vell, titol: t('titol'), detall: t('detall'), dia: t('dia'), hora: t('hora'), pistes: dades.getAll('pista').map((x) => String(x).trim()).filter(Boolean)});
			estat.full = null;
			avisar(`Sobre tancat fins ${titolDia(t('dia')).toLowerCase()} a les ${t('hora')}`);
			return true;
		}
		return false;
	}
	function despres() {
		document.querySelectorAll('canvas[data-rasca]').forEach(preparaRasca);
		if (estat.junObrint) {
			// s'acaba de tocar: es pinta tancat un instant i s'obre
			estat.junObrint = false;
			const el = document.querySelector('.jc-sobre');
			el?.classList.remove('ob');
			void el?.offsetWidth;
			el?.classList.add('ob');
		}
		if (estat.vista === 'pregunta') {
			const s = dilluns();
			if (resposta(s, estat.qui) && resposta(s, altre())) {
				estat.junGira = s;
				guardat.posar('llar-resp-vista', s);
			}
		}
	}
	return {vistaSiono, vistaSobre, vistaPregunta, noves, peces, portada, teNovetat, alCalendari, full, clic, form, despres, quedat, ocupat};
}
