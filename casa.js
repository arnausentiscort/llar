// --- La casa dels dos (23/12/2026):
//   El llum: cadascú té una finestra. L'encens i l'altre la veu encesa quan obre la Llar, fins a mitjanit. No envia cap avís.
//   El terra: cada cosa que feu junts hi posa una rajola (un dia de viatge, un pla, una pregunta resposta, una sorpresa...).
//   L'any: les fotos de l'any passen soles, i al final es veu el terra que heu fet.
import {rajola} from './rajoles.js';

export function crearCasa(c) {
	const {estat, totes, tocar, ara, esc, icona, diaDe, deMes, PERSONES, urlFoto, horaDe, avisar} = c;
	const altre = () => PERSONES.find((p) => p !== estat.qui);
	const La = (q) => (q === 'Núria' ? 'La Núria' : `L’${q}`);
	const la = (q) => (q === 'Núria' ? 'la Núria' : `l’${q}`);
	const avui = () => diaDe(new Date());

	// ===== el llum =====
	const FRASES = ['Penso en tu', 'Ja soc a casa', 'Arribo tard', 'Porto el sopar', 'Et trobo a faltar'];
	const llumDe = (q) => {
		const o = estat.files[`llum-${q}`]?.o;
		return o && !o.apagat && !o.esborrat && diaDe(new Date(o.quan)) === avui() ? o : null;
	};
	// la casa petita de dalt: les dues finestres, enceses o apagades
	const casaPetita = () => {
		const [a, n] = PERSONES.map((q) => !!llumDe(q));
		return `<svg class="casa-petita" viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M4 14.500 16 4l12 10.500V27a1.500 1.500 0 0 1-1.500 1.500h-21A1.500 1.500 0 0 1 4 27Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><rect class="fin${a ? ' on' : ''}" x="8.500" y="15.500" width="6" height="8" rx="1"/><rect class="fin${n ? ' on' : ''}" x="17.500" y="15.500" width="6" height="8" rx="1"/></svg>`;
	};
	const textLlum = () => (llumDe(altre()) ? `${La(altre())} té el llum encès` : 'El llum de casa');
	function casaGran() {
		const h = new Date().getHours();
		const cel = h >= 7 && h < 17 ? ['#7fa3b3', '#d9dcd2'] : h >= 17 && h < 20 ? ['#3a4a66', '#d58a62'] : ['#141f2c', '#33475a'];
		const nit = h < 7 || h >= 17;
		const [a, n] = PERSONES.map((q) => !!llumDe(q));
		const finestra = (x, on, q) => `<g class="fg${on ? ' on' : ''}"><path class="raig" d="M${x + 4} 226H${x + 60}L${x + 84} 262H${x - 20}Z"/><rect x="${x - 5}" y="121" width="74" height="107" rx="3" fill="#cdbfa6"/><rect class="vidre" x="${x}" y="126" width="64" height="100" rx="2"/><path class="cort" d="M${x} 126H${x + 22}C${x + 20} 166 ${x + 10} 180 ${x} 192ZM${x + 64} 126H${x + 42}C${x + 44} 166 ${x + 54} 180 ${x + 64} 192Z"/><path d="M${x + 32} 126V226M${x} 162H${x + 64}" stroke="#5a463a" stroke-width="3" fill="none"/><path d="M${x - 8} 226H${x + 72}M${x - 6} 200H${x + 70}${[...Array(8)].map((_, i) => `M${x - 2 + i * 10} 200V226`).join('')}" stroke="#2b2320" stroke-width="2.200" fill="none"/><text x="${x + 32}" y="252" text-anchor="middle">${q}</text></g>`;
		return `<svg class="casa-gran" viewBox="0 0 390 300" preserveAspectRatio="xMidYMax slice" role="img" aria-label="La casa, amb la finestra de cadascú">
			<defs><linearGradient id="cel" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${cel[0]}"/><stop offset="1" stop-color="${cel[1]}"/></linearGradient><linearGradient id="raigc" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ffd98a" stop-opacity=".75"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></linearGradient><radialGradient id="vidrec" cx=".5" cy=".7" r=".9"><stop stop-color="#fff0c2"/><stop offset="1" stop-color="#f3b451"/></radialGradient></defs>
			<rect width="390" height="300" fill="url(#cel)"/>
			${nit ? [[30, 40], [74, 22], [118, 56], [292, 30], [340, 62], [364, 24], [214, 18], [20, 96], [372, 110]].map(([x, y], i) => `<circle class="estel" style="--i:${i}" cx="${x}" cy="${y}" r="${i % 3 ? 1.2 : 1.9}" fill="#fff"/>`).join('') : '<circle cx="318" cy="52" r="20" fill="#fff4d2"/>'}
			<path d="M0 262V176h34v-22h30v108ZM390 262V168h-28v-26h-36v120Z" fill="${nit ? '#1c2833' : '#93a5a6'}" opacity=".75"/>
			<path d="M62 100H328V262H62Z" fill="#e9dcc3"/><path d="M50 104 195 40 340 104Z" fill="#b04e34"/><path d="M50 98h290v10H50Z" fill="#8a3a28"/>
			${finestra(92, a, PERSONES[0])}${finestra(234, n, PERSONES[1])}
			<path d="M176 262V168a19 19 0 0 1 38 0v94Z" fill="#2b6a63"/><circle cx="207" cy="220" r="2.500" fill="#d79f45"/>
			<path d="M0 262H390V300H0Z" fill="${nit ? '#222b31' : '#a9a08f'}"/>
			${[...Array(13)].map((_, i) => `<svg x="${i * 30}" y="270" width="30" height="30">${rajola(i % 2 ? 'viatges' : 'plans', '', i % 2 ? 'hivern' : 'tardor').replace('class="rajola"', 'width="30" height="30"')}</svg>`).join('')}
		</svg>`;
	}
	function fullLlum() {
		const meu = llumDe(estat.qui), seu = llumDe(altre());
		return `${casaGran()}
		<h2>${seu ? `${La(altre())} ha encès el llum a les ${horaDe(new Date(seu.quan))}` : `${La(altre())} encara no l’ha encès avui`}</h2>
		${seu?.frase ? `<p class="llum-frase">«${esc(seu.frase)}»</p>` : ''}
		<button type="button" class="boto-gran${meu ? ' apaga' : ''}" data-llum="${meu ? 'apaga' : 'encen'}">${icona('llum', 20)} ${meu ? 'Apagar el meu' : 'Encendre el meu'}</button>
		<div class="llum-frases" role="group" aria-label="Amb una frase">${FRASES.map((f) => `<button type="button" data-llum-frase="${esc(f)}" aria-pressed="${meu?.frase === f}">${esc(f)}</button>`).join('')}</div>
		<p class="full-explica">${majus(la(altre()))} el veurà encès quan obri la Llar, fins a mitjanit. No li arriba cap avís.</p>`;
	}
	const majus = (s) => s.charAt(0).toUpperCase() + s.slice(1);

	// ===== el terra =====
	const entre = (a, b) => {
		const out = [];
		for (let d = new Date(`${a}T12:00`), n = 0; diaDe(d) <= b && n < 60; d.setDate(d.getDate() + 1), n++) out.push(diaDe(d));
		return out;
	};
	function rajoles() {
		const out = [];
		const posa = (dia, mena, nom, obre, paleta) => dia && dia <= avui() && out.push({dia, mena, nom, obre, paleta});
		for (const r of totes('record')) {
			const mena = ['viatges', 'projectes'].includes(r.espai) ? r.espai : 'plans';
			const dies = mena === 'viatges' && r.des && r.fins ? entre(r.des, r.fins) : [r.des ?? r.quan?.slice(0, 10)];
			dies.forEach((d, i) => posa(d, mena, dies.length > 1 ? `${r.titol}, dia ${i + 1}` : r.titol, `data-rec="${r.id}"`));
		}
		for (const p of totes('idea-pla')) if (p.fet && p.fetQuan) posa(diaDe(new Date(p.fetQuan)), 'fet', p.text, 'data-vista="plans"');
		const resp = new Map();
		for (const r of totes('resposta')) resp.set(r.setmana, [...(resp.get(r.setmana) ?? []), r]);
		for (const [s, rs] of resp) if (rs.length >= PERSONES.length) posa(s, 'pregunta', rs[0].pregunta ?? 'La pregunta de la setmana', 'data-vista="pregunta"', 'pregunta');
		// una sorpresa només hi surt quan ja s'ha obert: abans, ni el nom
		for (const s of totes('sobre')) if (estat.files[`obert-${s.id}`]?.o && !estat.files[`obert-${s.id}`].o.esborrat) posa(s.dia, 'sobre', s.titol, 'data-vista="sobre"', 'sobre');
		for (const a of totes('acord')) {
			const p = estat.files[a.pla]?.o;
			if (p && !p.esborrat) posa(p.fins ?? p.dia, 'fet', p.titol, `data-dia-cal="${p.dia}"`);
		}
		return out.sort((x, y) => x.dia.localeCompare(y.dia));
	}
	const anys = (rs) => [...new Set(rs.map((x) => x.dia.slice(0, 4)))].sort().reverse();
	const anyTriat = (as) => (as.includes(estat.anyTerra) ? estat.anyTerra : as[0]);
	const LLEGENDA = [['viatges', 'Un dia de viatge'], ['plans', 'Un pla'], ['projectes', 'Un projecte'], ['fet', 'Una idea feta'], ['pregunta', 'Una pregunta'], ['sobre', 'Una sorpresa']];
	const plural = (n, un, molts) => `${n} ${n === 1 ? un : molts}`;
	function vistaTerra() {
		const tot = rajoles();
		const as = anys(tot);
		const any = anyTriat(as);
		const rs = tot.filter((x) => x.dia.startsWith(any));
		if (!tot.length)
			return `<header class="titol"><h1>El terra de casa</h1><p>Cada cosa que feu junts hi posa una rajola. La primera, quan pengeu un record.</p></header>
			<div class="terra">${'<span class="falta"></span>'.repeat(24)}</div><button type="button" class="boto-gran" data-rec-nou>Penjar el primer record</button>`;
		const triada = rs[estat.rajSel] ?? null;
		const falten = (6 - (rs.length % 6)) % 6 + 6;
		const amb = totes('record').some((r) => r.fotos?.length && (r.des ?? '').startsWith(any));
		return `<header class="titol"><h1>El terra de casa</h1><p>${plural(rs.length, 'rajola', 'rajoles')} el ${any}. Cada cosa que feu junts n’hi posa una.</p></header>
		${as.length > 1 ? `<div class="segment">${as.map((a) => `<button type="button" data-any-terra="${a}" aria-pressed="${a === any}">${a}</button>`).join('')}</div>` : ''}
		<div class="terra">${rs.map((x, i) => `<button type="button" data-raj="${i}" style="--i:${i}" aria-pressed="${triada === x}" aria-label="${esc(x.nom)}, ${Number(x.dia.slice(8))} ${deMes(Number(x.dia.slice(5, 7)) - 1)}">${rajola(x.mena, x.dia, x.paleta)}</button>`).join('')}${'<span class="falta"></span>'.repeat(falten)}</div>
		${triada ? `<button type="button" class="terra-peu" ${triada.obre}><span class="terra-mostra">${rajola(triada.mena, triada.dia, triada.paleta)}</span><span><b>${esc(triada.nom)}</b><small>${Number(triada.dia.slice(8))} ${deMes(Number(triada.dia.slice(5, 7)) - 1)}</small></span>${icona('seguent', 18)}</button>` : '<p class="terra-ajuda">Toca una rajola per veure què hi vau fer.</p>'}
		${amb ? `<button type="button" class="boto-gran" data-any-mira="${any}">${icona('play', 18)} Mirar el vostre ${any}</button>` : ''}
		<ul class="terra-llegenda">${LLEGENDA.map(([m, nom]) => `<li>${rajola(m, avui(), ['pregunta', 'sobre'].includes(m) ? m : 'hivern')}${nom}</li>`).join('')}</ul>`;
	}
	// l'entrada al final del mural: les últimes rajoles, en una franja
	function peuTerra() {
		const rs = rajoles();
		if (rs.length < 3) return '';
		return `<button type="button" class="terra-franja" data-vista="terra"><span class="tf-tira">${rs.slice(-12).map((x) => rajola(x.mena, x.dia, x.paleta)).join('')}</span><span class="tf-text"><b>El terra de casa</b><small>${plural(rs.length, 'rajola', 'rajoles')}, una per cada cosa que heu fet junts</small></span>${icona('seguent', 20)}</button>`;
	}

	// ===== l'any, com una pel·lícula: va a sobre de tot i no depèn del que es pinti a sota =====
	async function obreAny(any) {
		const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const recs = totes('record').filter((r) => (r.des ?? '').startsWith(any) && r.fotos?.length).sort((a, b) => a.des.localeCompare(b.des));
		const escenes = recs.flatMap((r) => r.fotos.slice(0, r.fotos.length > 4 ? 3 : 1).map((f, i) => ({f, r, titol: !i})));
		if (!escenes.length) return;
		const rs = rajoles().filter((x) => x.dia.startsWith(any));
		const sopars = new Set(totes('apat').filter((a) => a.dia.startsWith(any) && a.dia <= avui() && (a.moment ?? 'sopar') === 'sopar' && a.estat !== 'proposta').map((a) => a.dia)).size;
		const fora = rs.filter((x) => x.mena === 'viatges').length;
		const el = document.createElement('div');
		el.className = 'any';
		el.setAttribute('role', 'dialog');
		el.setAttribute('aria-modal', 'true');
		el.setAttribute('aria-label', `El vostre ${any}`);
		el.innerHTML = `<div class="any-fotos"></div><div class="any-ratlles">${[...escenes, 0].map(() => '<i><b></b></i>').join('')}</div>
			<button type="button" class="any-x" aria-label="Tancar">${icona('tancar', 24)}</button>
			<div class="any-text" aria-live="polite"></div>
			<button type="button" class="any-costat e" aria-label="Enrere"></button><button type="button" class="any-costat d" aria-label="Endavant"></button>`;
		const abans = document.activeElement;
		document.body.append(el);
		document.body.classList.add('amb-full');
		el.querySelector('.any-x').focus();
		const DURA = 4200;
		let n = -1, t = null;
		const ratlles = [...el.querySelectorAll('.any-ratlles i')];
		const tanca = () => {
			clearTimeout(t);
			removeEventListener('keydown', tecla, true);
			el.classList.add('surt');
			setTimeout(() => el.remove(), quiet ? 0 : 260);
			if (!estat.full) document.body.classList.remove('amb-full');
			abans?.focus?.();
		};
		const tecla = (ev) => {
			if (ev.key === 'Escape') tanca();
			else if (ev.key === 'ArrowRight') va(n + 1);
			else if (ev.key === 'ArrowLeft') va(n - 1);
			else return;
			ev.stopPropagation();
		};
		async function va(k) {
			if (k > escenes.length) return tanca();
			n = Math.max(0, k);
			clearTimeout(t);
			ratlles.forEach((r, i) => (r.className = i < n ? 'fet' : i === n ? 'ara' : ''));
			const text = el.querySelector('.any-text');
			const caixa = el.querySelector('.any-fotos');
			if (n === escenes.length) {
				el.classList.add('final');
				const files = Math.max(18, Math.ceil(rs.length / 6) * 6);
				text.innerHTML = `<div class="any-terra">${[...Array(files)].map((_, i) => (rs[i] ? `<span style="--i:${i}">${rajola(rs[i].mena, rs[i].dia, rs[i].paleta)}</span>` : '<span class="falta"></span>')).join('')}</div><h2>El vostre ${any}</h2><p>${[plural(recs.length, 'record', 'records'), fora ? plural(fora, 'dia de viatge', 'dies de viatge') : '', sopars > 9 ? `${sopars} sopars a casa` : ''].filter(Boolean).join(', ')}.</p>`;
				return;
			}
			el.classList.remove('final');
			const {f, r, titol} = escenes[n];
			const jo = n;
			const u = await urlFoto(f.id, 'g').catch(() => null);
			if (jo !== n || !el.isConnected) return;
			const img = new Image();
			img.src = u ?? '';
			img.alt = '';
			img.className = `mou-${n % 3}`;
			await img.decode?.().catch(() => {});
			if (jo !== n) return;
			caixa.append(img);
			setTimeout(() => [...caixa.children].slice(0, -1).forEach((x) => x.remove()), 900);
			const d = new Date(`${r.des}T12:00`);
			const nou = `<h2>${esc(r.titol)}</h2><p>${esc([r.lloc, `${d.getDate()} ${deMes(d.getMonth())}`].filter(Boolean).join(', '))}</p>`;
			if (titol || !text.innerHTML || text.dataset.r !== r.id) text.innerHTML = nou;
			text.dataset.r = r.id;
			if (!quiet) t = setTimeout(() => va(n + 1), DURA);
			if (escenes[n + 1]) urlFoto(escenes[n + 1].f.id, 'g').catch(() => {});
		}
		addEventListener('keydown', tecla, true);
		el.addEventListener('click', (ev) => {
			ev.stopPropagation();
			if (ev.target.closest('.any-x')) tanca();
			else if (ev.target.closest('.e')) va(n - 1);
			else if (ev.target.closest('.d')) va(n + 1);
		});
		va(0);
	}

	function clic(d) {
		if (d.llumObre !== undefined) return (estat.full = {t: 'llum'}), true;
		if (d.llum || d.llumFrase) {
			const id = `llum-${estat.qui}`;
			const meu = llumDe(estat.qui);
			const apaga = d.llum === 'apaga' || (d.llumFrase && meu?.frase === d.llumFrase);
			tocar(id, {t: 'llum', qui: estat.qui, quan: ara(), frase: apaga ? null : (d.llumFrase ?? null), ...(apaga ? {apagat: true} : {})});
			if (!apaga) navigator.vibrate?.(12);
			return true;
		}
		if (d.raj !== undefined) return (estat.rajSel = estat.rajSel === Number(d.raj) ? null : Number(d.raj)), true;
		if (d.anyTerra) return (estat.anyTerra = d.anyTerra), (estat.rajSel = null), true;
		if (d.anyMira) return obreAny(d.anyMira), false;
		return false;
	}
	return {clic, fullLlum, casaPetita, textLlum, llumDe, vistaTerra, peuTerra, rajoles};
}
