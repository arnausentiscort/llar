// --- Records: el que heu fet junts (viatges, plans, projectes), amb les fotos. És el que era "Ratis", però dins de la Llar
// perquè la Núria no hagi d'entrar enlloc més. Tres peces: el mur (cadascú penja i l'altre respon), el mapa dels viatges
// i el diari de cada record (les fotos dia per dia, com polaroids).
//
// Les fotos: es redueixen al mòbil (una gran de 1600 px i una petita de 480 px), es xifren amb la clau de casa i es pugen a
// l'espai "llar-fotos" de Supabase (supabase.sql, bloc de Records). Supabase només hi veu soroll. El record (títol, dates,
// lloc, la llista de fotos, reaccions i respostes) és una fila més de la Llar, xifrada com totes.

import {rajola} from './rajoles.js';

export function crearRecords(c) {
	const {estat, totes, tocar, nouId, ara, esc, icona, avisar, pintar, av, SUPABASE, capcals, NOMS_DIES, deMes, majuscula, diaDe} = c;

	const ESPAIS = [
		['viatges', 'Viatges'],
		['plans', 'Plans'],
		['projectes', 'Projectes'],
	];
	const REACCIONS = [
		['encanta', 'Ens va encantar', 'cor'],
		['repetir', 'Repetir', 'repetir'],
		['riure', 'Quin riure', 'riure'],
	];
	const MESOS = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];
	const espais = () => [...ESPAIS, ...totes('espai').map((e) => [e.id, e.nom])];
	const nomEspai = (id) => espais().find(([k]) => k === id)?.[1] ?? 'Records';
	const records = () => totes('record').sort((a, b) => (b.des ?? '').localeCompare(a.des ?? '') || (b.quan ?? '').localeCompare(a.quan ?? ''));
	const mesAny = (d) => (d ? `${MESOS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : '');
	const dies = (r) => (r.des && r.fins ? Math.round((new Date(`${r.fins}T12:00`) - new Date(`${r.des}T12:00`)) / 864e5) + 1 : 1);

	// ===== les fotos: llegir la data i el lloc (EXIF), reduir, xifrar, pujar, i després baixar i desxifrar =====
	function exif(buf) {
		const v = new DataView(buf);
		if (v.getUint16(0) !== 0xffd8) return {};
		let o = 2;
		while (o < v.byteLength - 4) {
			const marca = v.getUint16(o);
			const mida = v.getUint16(o + 2);
			if (marca === 0xffe1 && v.getUint32(o + 4) === 0x45786966) return llegirTiff(v, o + 10);
			if ((marca & 0xff00) !== 0xff00) break;
			o += 2 + mida;
		}
		return {};
	}
	function llegirTiff(v, t) {
		const le = v.getUint16(t) === 0x4949;
		const u16 = (p) => v.getUint16(p, le);
		const u32 = (p) => v.getUint32(p, le);
		const ifd = (p) => {
			const n = u16(p);
			const tags = {};
			for (let i = 0; i < n; i++) {
				const e = p + 2 + i * 12;
				tags[u16(e)] = {tipus: u16(e + 2), n: u32(e + 4), val: e + 8};
			}
			return tags;
		};
		const text = (tag) => {
			const p = tag.n > 4 ? t + u32(tag.val) : tag.val;
			let s = '';
			for (let i = 0; i < tag.n - 1; i++) s += String.fromCharCode(v.getUint8(p + i));
			return s;
		};
		const racionals = (tag) => {
			const p = t + u32(tag.val);
			return [0, 1, 2].map((i) => u32(p + i * 8) / (u32(p + i * 8 + 4) || 1));
		};
		try {
			const zero = ifd(t + u32(t + 4));
			const r = {};
			const ex = zero[0x8769] && ifd(t + u32(zero[0x8769].val));
			const quan = ex?.[0x9003] ?? zero[0x0132];
			if (quan) r.data = text(quan).slice(0, 10).replace(/:/g, '-');
			const gps = zero[0x8825] && ifd(t + u32(zero[0x8825].val));
			if (gps?.[2] && gps?.[4]) {
				const g = (x) => x[0] + x[1] / 60 + x[2] / 3600;
				r.lat = g(racionals(gps[2])) * (text(gps[1]) === 'S' ? -1 : 1);
				r.lng = g(racionals(gps[4])) * (text(gps[3]) === 'W' ? -1 : 1);
			}
			return r;
		} catch {
			return {};
		}
	}
	async function reduir(fitxer, costat) {
		const img = await createImageBitmap(fitxer, {imageOrientation: 'from-image'});
		const f = Math.min(1, costat / Math.max(img.width, img.height));
		const cv = document.createElement('canvas');
		cv.width = Math.round(img.width * f);
		cv.height = Math.round(img.height * f);
		cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
		const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', costat > 1000 ? 0.82 : 0.75));
		return {blob, w: cv.width, h: cv.height};
	}
	const camiFoto = (id, mida) => `${estat.casa}/${id}-${mida}`;
	// sense núvol (la còpia de prova): les fotos es queden en aquest navegador
	const LOCAL = 'llar-fotos-local';
	async function pujar(id, mida, blob) {
		if (!SUPABASE.url) return void (await (await caches.open(LOCAL)).put(`/${id}-${mida}`, new Response(blob)));
		const iv = crypto.getRandomValues(new Uint8Array(12));
		const xif = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, estat.clau, await blob.arrayBuffer());
		const cos = new Blob([iv, xif]);
		const r = await fetch(`${SUPABASE.url}/storage/v1/object/llar-fotos/${camiFoto(id, mida)}`, {
			method: 'POST',
			headers: {apikey: SUPABASE.clau, Authorization: `Bearer ${SUPABASE.clau}`, 'Content-Type': 'application/octet-stream'},
			body: cos,
		});
		if (!r.ok) throw new Error(r.status === 400 || r.status === 404 ? 'Falta crear l’espai de fotos a Supabase' : `No s’ha pogut pujar (${r.status})`);
	}
	// les fotos ja desxifrades, per no tornar-les a baixar; i les xifrades, a la memòria cau del mòbil (sense xarxa també)
	const vistes = new Map();
	const llestes = new Map(); // les que ja tenen adreça: es pinten de cop, sense tornar a aparèixer a poc a poc
	async function urlFoto(id, mida) {
		const k = `${id}-${mida}`;
		if (llestes.has(k)) return llestes.get(k);
		if (vistes.has(k)) return vistes.get(k);
		const prom = (async () => {
			if (!SUPABASE.url) {
				const r = await (await caches.open(LOCAL)).match(`/${id}-${mida}`);
				if (!r) throw new Error('sense foto');
				return URL.createObjectURL(await r.blob());
			}
			const cami = `${SUPABASE.url}/storage/v1/object/authenticated/llar-fotos/${camiFoto(id, mida)}`;
			const cau = await caches.open('llar-fotos-v1').catch(() => null);
			let r = await cau?.match(cami);
			if (!r) {
				r = await fetch(cami, {headers: {apikey: SUPABASE.clau, Authorization: `Bearer ${SUPABASE.clau}`}});
				if (!r.ok) throw new Error('sense foto');
				await cau?.put(cami, r.clone());
			}
			const buf = new Uint8Array(await r.arrayBuffer());
			const clar = await crypto.subtle.decrypt({name: 'AES-GCM', iv: buf.slice(0, 12)}, estat.clau, buf.slice(12));
			return URL.createObjectURL(new Blob([clar], {type: 'image/jpeg'}));
		})();
		vistes.set(k, prom);
		prom.then((u) => llestes.set(k, u), () => vistes.delete(k));
		return prom;
	}
	// una foto: si ja és a punt, amb l'adreça posada; si només hi ha la petita, la petita mentre arriba la gran
	const foto = (f, mida = 'p', extra = '') => {
		if (!f) return '<span class="rec-img rec-img-buida"></span>';
		const u = llestes.get(`${f.id}-${mida}`);
		const petita = !u && mida === 'g' ? llestes.get(`${f.id}-p`) : null;
		return `<img class="rec-img${u || petita ? ' carregada' : ''}" ${u ? `src="${u}"` : petita ? `src="${petita}" data-pendent` : ''} data-foto="${f.id}" data-mida="${mida}" alt="" decoding="${u ? 'sync' : 'async'}"${f.w ? ` width="${f.w}" height="${f.h}"` : ''} ${extra}>`;
	};
	const girada = (f) => (f?.w && f?.h ? f.h > f.w * 1.05 : false); // vertical?

	// ===== les vistes =====
	// les tres reaccions, amb icona; el color diu qui l'ha posada. Al diari porten el nom al costat
	const reaccions = (r, ambNom) =>
		`<div class="rec-reac${ambNom ? ' amb-nom' : ''}" role="group" aria-label="Què us va semblar">${REACCIONS.map(([k, nom, ic]) => {
			const qui = Object.entries(r.reaccions ?? {}).filter(([, x]) => x === k).map(([q]) => q);
			const cl = qui.length > 1 ? 'p-J' : qui[0] === 'Núria' ? 'p-N' : qui.length ? 'p-A' : '';
			return `<button type="button"${cl ? ` class="${cl}"` : ''} aria-pressed="${qui.includes(estat.qui)}" data-rec-reac="${r.id}" data-k="${k}" aria-label="${nom}${qui.length ? ` (${qui.join(' i ')})` : ''}">${icona(ic, 21)}${ambNom ? `<span>${nom}</span>` : ''}</button>`;
		}).join('')}</div>`;
	const menaDe = (r) => (['viatges', 'projectes'].includes(r.espai) ? r.espai : 'plans');
	const peca = (r) => `<span class="mur-raj">${rajola(menaDe(r), r.des ?? '')}</span>`;
	const onQuan = (r) => [r.lloc, mesAny(r.des)].filter(Boolean).map(esc).join(', ');
	// com es posen les fotos d'un record al terra: sempre omplen files senceres de quatre rajoles
	function mosaic(r, n) {
		const fs = r.fotos ?? [];
		const t = peca(r);
		const f = (i, cl, mida = 'p') => `<span class="${cl}">${foto(fs[i], mida)}</span>`;
		if (!fs.length) return `<span class="m-buit">${t.repeat(4)}</span>`;
		if (fs.length === 1) return `${f(0, 'm33', 'g')}${t}${t}${t}`;
		if (fs.length === 2) {
			if (girada(fs[0]) && girada(fs[1])) return f(0, 'm23', 'g') + f(1, 'm23', 'g');
			if (!girada(fs[0]) && n % 2 === 0) return `${f(0, 'm43', 'g')}${t}${f(1, 'm21')}${t}`;
			return n % 2 ? `${f(0, 'm33', 'g')}${f(1, 'm11')}${t}${t}` : `${t}${f(0, 'm33 dreta', 'g')}${f(1, 'm11')}${t}`;
		}
		if (fs.length === 3) return `${f(0, 'm33', 'g')}${f(1, 'm11')}${f(2, 'm11')}${t}`;
		if (fs.length === 4) return `${f(0, girada(fs[0]) ? 'm44' : 'm43', 'g')}${f(1, 'm11')}${t}${f(2, 'm11')}${f(3, 'm11')}`;
		const mes = fs.length - 5;
		return `${f(0, girada(fs[0]) ? 'm44' : 'm43', 'g')}${f(1, 'm22', 'g')}${f(2, 'm11')}${t}${f(3, 'm11')}<span class="m11">${foto(fs[4])}${mes ? `<em>+${mes}</em>` : ''}</span>`;
	}
	const post = (r, n) => {
		const ult = (r.respostes ?? []).at(-1);
		return `<article class="mur-peca">
			<button type="button" class="mur-fotos" data-rec="${r.id}" aria-label="Obrir «${esc(r.titol)}»">${mosaic(r, n)}</button>
			<div class="mur-peu">
				<button type="button" class="mur-titol" data-rec="${r.id}"><b>${esc(r.titol)}</b><small>${onQuan(r)}</small></button>
				${reaccions(r)}
				${r.nota ? `<p>${esc(r.nota)}</p>` : ''}
				${ult ? `<button type="button" class="mur-resp" data-rec="${r.id}">${av(ult.qui)}<span>${esc(ult.text)}</span>${r.respostes.length > 1 ? `<small>i ${r.respostes.length - 1} més</small>` : ''}</button>` : ''}
			</div>
		</article>`;
	};
	function faUnAny(rs) {
		const avui = new Date();
		return rs.find((r) => {
			if (!r.des || !r.fotos?.length) return false;
			const d = new Date(`${r.des}T12:00`);
			const anys = avui.getFullYear() - d.getFullYear();
			if (anys < 1) return false;
			const mateix = new Date(avui.getFullYear(), d.getMonth(), d.getDate());
			return Math.abs(mateix - avui) < 7 * 864e5;
		});
	}
	// la foto que us rep: el que fa anys aquests dies i, si no, cada dia un record diferent
	const numDia = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
	function rebuda(rs) {
		const amb = rs.filter((r) => r.fotos?.length);
		const fa = faUnAny(amb);
		const r = fa ?? amb[numDia() % (amb.length || 1)];
		if (!r) return null;
		const f = fa ? r.fotos[r.portada ?? 0] ?? r.fotos[0] : r.fotos[numDia() % r.fotos.length];
		const anys = new Date().getFullYear() - Number(r.des?.slice(0, 4));
		return {r, f, quan: fa ? (anys === 1 ? 'Ara fa un any' : `Ara fa ${anys} anys`) : onQuan(r)};
	}
	function vista({ve = '', jocs = '', terra = ''} = {}) {
		const espai = estat.recEspai ?? 'tot';
		const rs = records();
		const meus = espai === 'tot' ? rs : rs.filter((r) => r.espai === espai);
		const x = rebuda(rs);
		const xips = [['tot', 'Tot'], ...espais()].map(([k, nom]) => `<button type="button" aria-pressed="${k === espai}" data-rec-espai="${k}">${esc(nom)}</button>`).join('');
		let cos = '';
		if (espai === 'viatges' && meus.length) {
			const llocs = new Set(meus.map((r) => r.lloc).filter(Boolean));
			const fora = meus.reduce((t, r) => t + dies(r), 0);
			cos = `<section class="rec-mon">${meus.some((r) => r.lat != null) ? '<div id="rec-mapa" class="rec-mapa"></div>' : ''}
				<p>${meus.length} ${meus.length === 1 ? 'viatge' : 'viatges'}, ${llocs.size} ${llocs.size === 1 ? 'lloc' : 'llocs'} i ${fora} ${fora === 1 ? 'dia' : 'dies'} fora de casa</p></section>`;
		}
		const cap = x
			? `<section class="heroi"><button type="button" class="heroi-foto" data-rec="${x.r.id}" aria-label="Obrir «${esc(x.r.titol)}»">${foto(x.f, 'g')}</button>
				<div class="heroi-text"><h1>${esc(x.r.titol)}</h1><p>${x.quan}</p></div><button type="button" class="heroi-mes" data-rec-nou aria-label="Nou record">${icona('mes', 24)}</button></section>`
			: `<section class="heroi buit"><span class="heroi-raj">${['tardor', 'estiu', 'hivern', 'primavera'].flatMap((p, i) => [rajola(['plans', 'viatges', 'projectes', 'fet'][i], '', p), rajola(['viatges', 'plans', 'fet', 'pregunta'][i], '', p), rajola(['fet', 'pregunta', 'plans', 'viatges'][i], '', p)]).join('')}</span>
				<div class="heroi-text"><h1>El vostre racó</h1><p>Trieu fotos del mòbil i la data i el lloc surten sols.</p><button type="button" class="boto-gran" data-rec-nou>${icona('mes', 20)} El primer record</button><button type="button" class="enllac" data-rec-ratis>Portar les fotos de Ratis</button></div></section>`;
		return `${cap}${ve}${jocs}
		${rs.length ? `<div class="mur-espais" role="group" aria-label="Quins records">${xips}<button type="button" data-rec-espai-nou aria-label="Un espai nou">${icona('mes', 18)}</button></div>` : ''}
		${cos}
		<div class="mur">${ample.matches ? [0, 1].map((c) => `<div>${meus.filter((_, i) => i % 2 === c).map(post).join('')}</div>`).join('') : meus.map(post).join('')}</div>
		${rs.length && !meus.length ? `<div class="buit"><b>Encara no hi ha res aquí</b><p>Pengeu-hi unes fotos i s’omplirà.</p><button type="button" class="boto-suau" data-rec-nou>${icona('mes', 18)} Nou record</button></div>` : ''}
		${espai === 'tot' ? terra : ''}`;
	}

	const ample = matchMedia('(min-width: 700px)');
	ample.addEventListener?.('change', () => pintar());

	// el diari d'un record: portada, i les fotos dia per dia com polaroids
	function diari(r) {
		const fs = r.fotos ?? [];
		const perDia = new Map();
		const portada = fs[r.portada ?? 0];
		const sola = (f) => fs.filter((x) => (x.data ?? '') === (f.data ?? '')).length === 1;
		for (const f of fs) {
			if (f === portada && (fs.length === 1 || !sola(f))) continue; // ja és a dalt de tot, en gran
			const k = f.data ?? r.des ?? '';
			if (!perDia.has(k)) perDia.set(k, []);
			perDia.get(k).push(f);
		}
		const dies = [...perDia.entries()].sort((a, b) => a[0].localeCompare(b[0]));
		const meu = r.qui === estat.qui;
		const quan = r.fins && r.fins !== r.des ? `${Number(r.des.slice(8))} ${r.des.slice(0, 7) === r.fins.slice(0, 7) ? '' : deMes(Number(r.des.slice(5, 7)) - 1)} al ${Number(r.fins.slice(8))} ${deMes(Number(r.fins.slice(5, 7)) - 1)} de ${r.fins.slice(0, 4)}` : r.des ? `${Number(r.des.slice(8))} ${deMes(Number(r.des.slice(5, 7)) - 1)} de ${r.des.slice(0, 4)}` : '';
		// les fotos d'un dia: les horitzontals, senceres d'ample; les verticals, de dues en dues
		const fila = (llista) => {
			const out = [];
			for (let i = 0; i < llista.length; i++) {
				const f = llista[i], g = llista[i + 1];
				const parella = g && girada(f) === girada(g) && (girada(f) || i % 3 === 1);
				out.push(`<div class="di-fila${parella ? ' dos' : ''}">${(parella ? [f, g] : [f]).map((x) => `<button type="button" data-rec-veure="${x.id}" data-de="${r.id}" aria-label="Veure la foto en gran">${foto(x, 'g')}</button>`).join('')}</div>`);
				if (parella) i++;
			}
			return out.join('');
		};
		return `<div class="rec-diari">
			<div class="rec-hero">${portada ? `<button type="button" data-rec-veure="${portada.id}" data-de="${r.id}" aria-label="Veure la portada en gran">${foto(portada, 'g')}</button>` : `<span class="di-raj">${peca(r).repeat(12)}</span>`}<div><h2>${esc(r.titol)}</h2><p>${[r.lloc, quan.trim()].filter(Boolean).map(esc).join(', ')}</p></div></div>
			${r.nota ? `<p class="rec-nota">${esc(r.nota)}</p>` : ''}
			${dies
				.map(([d, llista], n) => {
					const dt = d ? new Date(`${d}T12:00`) : null;
					return `<section class="rec-dia">${dies.length > 1 ? `<h3><span>${peca(r)}</span><b>Dia ${n + 1}</b>${dt ? `<small>${NOMS_DIES[dt.getDay()].toLowerCase()} ${dt.getDate()}</small>` : ''}</h3>` : ''}${fila(llista)}</section>`;
				})
				.join('')}
			<div class="di-peu">${reaccions(r, true)}
			<div class="rec-respostes">${(r.respostes ?? []).map((x) => `<div class="rec-resp ${x.qui === estat.qui ? 'meva' : ''} p-${x.qui === 'Núria' ? 'N' : 'A'}">${av(x.qui)}<span>${esc(x.text)}</span></div>`).join('')}</div>
			<form class="apunta" id="form-rec-resp" data-id="${r.id}"><input name="text" id="text-rec-resp" aria-label="Digues alguna cosa" placeholder="Digues alguna cosa…" autocomplete="off" enterkeyhint="send"><button type="submit" aria-label="Enviar">${icona('enviar', 20)}</button></form>
			<div class="full-botons"><label class="boto-suau rec-afegir-fotos">${icona('camera', 18)} Més fotos<input type="file" accept="image/*" multiple class="invisible" data-rec-mes-fotos="${r.id}"></label>${meu ? `<button type="button" class="boto-perill" data-rec-esborrar="${r.id}">${icona('paperera', 18)} Esborrar</button>` : ''}</div></div>
		</div>`;
	}

	// un record nou: les fotos primer (d'elles en surt la data i el lloc), i la resta, si es vol
	function nou(full) {
		const fs = full.fotos ?? [];
		const dates = fs.map((f) => f.data).filter(Boolean).sort();
		const suggerit = full.lloc || '';
		return `<h2>Nou record</h2>
		<label class="rec-tria">${fs.length ? `<span class="rec-tria-fotos">${fs.slice(0, 8).map((f) => `<img src="${f.vista}" alt="">`).join('')}${fs.length > 8 ? `<em>+${fs.length - 8}</em>` : ''}</span>` : `${icona('camera', 30)}<b>Tria les fotos</b><small>Totes les que vulguis de cop</small>`}<input type="file" id="rec-fotos" accept="image/*" multiple class="invisible" aria-label="Tria les fotos"></label>
		${dates.length ? `<p class="rec-auto">${icona('menu', 14)} ${dates[0] === dates.at(-1) ? `${Number(dates[0].slice(8))} ${deMes(Number(dates[0].slice(5, 7)) - 1)} ${dates[0].slice(0, 4)}` : `del ${Number(dates[0].slice(8))} ${deMes(Number(dates[0].slice(5, 7)) - 1)} al ${Number(dates.at(-1).slice(8))} ${deMes(Number(dates.at(-1).slice(5, 7)) - 1)}`}${fs.some((f) => f.lat) ? ' · amb el lloc de les fotos' : ''}</p>` : ''}
		<form id="form-rec-nou" class="rec-form">
			<div class="segment rec-segment">${espais().map(([k, nom]) => `<button type="button" data-rec-nou-espai="${k}" aria-pressed="${(full.espai ?? 'plans') === k}">${esc(nom)}</button>`).join('')}</div>
			<input name="titol" id="rn-titol" aria-label="Títol" placeholder="${suggerit ? esc(suggerit) : 'Títol: Còrdova, sopar a la Barceloneta…'}" autocomplete="off" value="${esc(full.titol ?? '')}">
			<input name="lloc" id="rn-lloc" aria-label="On" placeholder="On? (per posar-ho al mapa)" autocomplete="off" value="${esc(full.lloc ?? '')}">
			<textarea name="nota" id="rn-nota" aria-label="Una frase" rows="2" placeholder="Una frase, si vols (opcional)">${esc(full.nota ?? '')}</textarea>
			<button type="submit" class="boto-gran">${full.pujant ? `Pujant ${full.pujant}…` : 'Desar'}</button>
		</form>`;
	}
	function full(f) {
		if (f.t === 'rec') {
			const r = estat.files[f.id]?.o;
			return r && !r.esborrat ? diari({id: f.id, ...r}) : '<h2>Ja no hi és</h2>';
		}
		if (f.t === 'recnou') return nou(f);
		if (f.t === 'espainou') return `<h2>Un espai nou</h2><p class="full-explica">Per ajuntar records d’una mateixa cosa.</p><form id="form-espai" class="rec-form"><input name="nom" id="text-espai" aria-label="Nom de l’espai" placeholder="Concerts, El pis, Forky…" autocomplete="off" required enterkeyhint="done"><button type="submit" class="boto-gran">Crear l’espai</button></form>`;
		if (f.t === 'recfoto') {
			// totes les del record, una al costat de l'altra: es passen amb el dit
			const fs = estat.files[f.torna]?.o.fotos ?? [{id: f.foto}];
			return `<div class="rec-gran" id="rec-gran" tabindex="0" aria-label="Fotos, llisca per passar-les">${fs.map((x) => `<figure data-id="${x.id}">${foto(x, 'g')}</figure>`).join('')}</div>${fs.length > 1 ? `<p class="rec-gran-num">${fs.findIndex((x) => x.id === f.foto) + 1} de ${fs.length}</p>` : ''}`;
		}
		return '';
	}

	// ===== després de pintar: les fotos i el mapa =====
	// només es baixen les que estan a prop de veure's: amb molts records, obrir la Llar no les demana totes
	const aProp = globalThis.IntersectionObserver ? new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && (aProp.unobserve(e.target), posaFoto(e.target))), {rootMargin: '900px'}) : null;
	function posaFoto(img) {
		urlFoto(img.dataset.foto, img.dataset.mida)
			.then((u) => {
				img.src = u;
				delete img.dataset.pendent;
				img.classList.add('carregada');
			})
			.catch(() => img.dataset.pendent === undefined && img.classList.add('sense'));
	}
	function despres() {
		for (const img of document.querySelectorAll('img[data-foto]:not([src]), img[data-foto][data-pendent]')) {
			if (img.dataset.vist) continue;
			img.dataset.vist = 1;
			if (aProp) aProp.observe(img);
			else posaFoto(img);
		}
		const m = document.getElementById('rec-mapa');
		if (m && !m.dataset.fet) {
			m.dataset.fet = '1';
			mapa(m);
		}
		// el visor: comença per la que s'ha tocat i va dient quina és
		const g = document.getElementById('rec-gran');
		if (g && !g.dataset.fet) {
			g.dataset.fet = '1';
			const figs = [...g.children];
			g.scrollLeft = Math.max(0, figs.findIndex((x) => x.dataset.id === estat.full?.foto)) * g.clientWidth;
			g.addEventListener('scroll', () => {
				const i = Math.round(g.scrollLeft / g.clientWidth);
				if (estat.full?.t === 'recfoto' && figs[i]) estat.full.foto = figs[i].dataset.id;
				const p = document.querySelector('.rec-gran-num');
				if (p) p.textContent = `${i + 1} de ${figs.length}`;
			}, {passive: true});
			g.focus({preventScroll: true});
		}
	}
	let leaflet = null;
	const carregarLeaflet = () =>
		(leaflet ??= new Promise((ok, ko) => {
			const css = document.createElement('link');
			css.rel = 'stylesheet';
			css.href = 'vendor/leaflet.css';
			document.head.append(css);
			const s = document.createElement('script');
			s.src = 'vendor/leaflet.js';
			s.onload = () => ok(window.L);
			s.onerror = ko;
			document.head.append(s);
		}));
	async function mapa(el) {
		const L = await carregarLeaflet().catch(() => null);
		if (!L || !el.isConnected) return;
		const rs = records().filter((r) => r.espai === 'viatges' && r.lat != null).sort((a, b) => (a.des ?? '').localeCompare(b.des ?? ''));
		const m = L.map(el, {zoomControl: false, attributionControl: false}).setView([41.4, 2.1], 4);
		L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 12}).addTo(m);
		if (rs.length > 1) L.polyline(rs.map((r) => [r.lat, r.lng]), {color: '#b04e34', weight: 2.5, dashArray: '2 7', opacity: 0.9}).addTo(m);
		for (const r of rs) {
			const f = r.fotos?.[r.portada ?? 0];
			const mk = L.marker([r.lat, r.lng], {icon: L.divIcon({className: '', html: `<button type="button" class="rec-pin" data-rec="${r.id}" aria-label="${esc(r.titol)}">${foto(f, 'p')}</button>`, iconSize: [56, 56], iconAnchor: [28, 28]})}).addTo(m);
			mk.on('add', despres);
		}
		if (rs.length) m.fitBounds(rs.map((r) => [r.lat, r.lng]), {padding: [70, 70], maxZoom: 6});
		despres();
	}

	// ===== accions =====
	async function llegirFitxers(fitxers) {
		const out = [];
		for (const f of fitxers) {
			const cap = await f.slice(0, 256 * 1024).arrayBuffer();
			const e = exif(cap);
			out.push({fitxer: f, vista: URL.createObjectURL(f), data: e.data && /^\d{4}-\d\d-\d\d$/.test(e.data) ? e.data : null, lat: e.lat ?? null, lng: e.lng ?? null});
		}
		return out;
	}
	async function pujarFotos(llista, quin) {
		const fotos = [];
		let n = 0;
		for (const f of llista) {
			n++;
			if (quin) quin(`${n}/${llista.length}`);
			const id = nouId();
			const g = await reduir(f.fitxer, 1600);
			const p = await reduir(f.fitxer, 480);
			await pujar(id, 'g', g.blob);
			await pujar(id, 'p', p.blob);
			for (const [m, x] of [['g', g], ['p', p]]) llestes.set(`${id}-${m}`, URL.createObjectURL(x.blob)); // ja són aquí: no cal tornar-les a baixar
			fotos.push({id, w: g.w, h: g.h, data: f.data, lat: f.lat, lng: f.lng});
		}
		return fotos;
	}
	async function onEs(lloc) {
		// el nom d'un lloc (no les vostres coordenades) → on és al mapa, amb OpenStreetMap
		try {
			const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=ca&q=${encodeURIComponent(lloc)}`);
			const [x] = await r.json();
			return x ? {lat: Number(x.lat), lng: Number(x.lon)} : null;
		} catch {
			return null;
		}
	}
	const mitjana = (fs) => {
		const amb = fs.filter((f) => f.lat != null);
		return amb.length ? {lat: amb.reduce((t, f) => t + f.lat, 0) / amb.length, lng: amb.reduce((t, f) => t + f.lng, 0) / amb.length} : null;
	};

	document.addEventListener('change', async (ev) => {
		const el = ev.target;
		if (el.id === 'rec-fotos' && estat.full?.t === 'recnou') {
			const form = document.getElementById('form-rec-nou');
			if (form) for (const k of ['titol', 'lloc', 'nota']) estat.full[k] = form.elements[k].value;
			estat.full.fotos = [...(estat.full.fotos ?? []), ...(await llegirFitxers([...el.files]))];
			pintar();
		} else if (el.dataset.recMesFotos) {
			const id = el.dataset.recMesFotos;
			const llista = await llegirFitxers([...el.files]);
			try {
				avisar(`Pujant ${llista.length} fotos…`);
				const noves = await pujarFotos(llista);
				const r = estat.files[id].o;
				tocar(id, {...r, fotos: [...(r.fotos ?? []), ...noves]});
				pintar();
				avisar(`${noves.length} fotos més`);
			} catch (e) {
				avisar(String(e.message ?? e));
			}
		}
	});

	function clic(d) {
		if (d.recEspai !== undefined) return (estat.recEspai = d.recEspai), true;
		if (d.recNou !== undefined) return (estat.full = {t: 'recnou', espai: estat.recEspai && estat.recEspai !== 'tot' ? estat.recEspai : 'plans'}), true;
		if (d.recNouEspai) {
			const form = document.getElementById('form-rec-nou');
			if (form) for (const k of ['titol', 'lloc', 'nota']) estat.full[k] = form.elements[k].value;
			estat.full.espai = d.recNouEspai;
			return true;
		}
		if (d.rec) return (estat.full = {t: 'rec', id: d.rec}), true;
		if (d.recVeure) return (estat.full = {t: 'recfoto', foto: d.recVeure, torna: d.de ?? estat.full?.id}), true;
		if (d.recReac) {
			const r = estat.files[d.recReac].o;
			const reac = {...(r.reaccions ?? {})};
			if (reac[estat.qui] === d.k) delete reac[estat.qui];
			else reac[estat.qui] = d.k;
			tocar(d.recReac, {...r, reaccions: reac});
			return true;
		}
		if (d.recEsborrar) {
			const id = d.recEsborrar;
			tocar(id, {...estat.files[id].o, esborrat: true});
			estat.full = null;
			avisar(`«${estat.files[id].o.titol}» esborrat`, () => tocar(id, {...estat.files[id].o, esborrat: false}));
			return true;
		}
		if (d.recEspaiNou !== undefined) {
			estat.full = {t: 'espainou'};
			return true;
		}
		if (d.recRatis !== undefined) {
			portarRatis();
			return true;
		}
		return false;
	}

	async function form(f, dades) {
		if (f.id === 'form-espai') {
			const nom = String(dades.get('nom') ?? '').trim();
			if (!nom) return true;
			const id = nouId();
			tocar(id, {t: 'espai', nom: majuscula(nom), qui: estat.qui, quan: ara()});
			Object.assign(estat, {full: null, recEspai: id});
			pintar();
			return true;
		}
		if (f.id === 'form-rec-resp') {
			const text = String(dades.get('text') ?? '').trim();
			if (!text) return true;
			const r = estat.files[f.dataset.id].o;
			f.reset();
			tocar(f.dataset.id, {...r, respostes: [...(r.respostes ?? []), {qui: estat.qui, text, quan: ara()}]});
			pintar();
			return true;
		}
		if (f.id !== 'form-rec-nou') return false;
		const full = estat.full;
		const fs = full.fotos ?? [];
		const lloc = String(dades.get('lloc') ?? '').trim();
		const titol = String(dades.get('titol') ?? '').trim() || lloc || (fs[0]?.data ? `${majuscula(mesAny(fs[0].data))}` : '');
		if (!titol && !fs.length) return avisar('Tria alguna foto o posa-hi un títol'), true;
		if (full.pujant) return true;
		full.titol = titol;
		full.lloc = lloc;
		full.nota = String(dades.get('nota') ?? '').trim();
		try {
			full.pujant = `0/${fs.length}`;
			pintar();
			const fotos = await pujarFotos(fs, (x) => {
				full.pujant = x;
				const b = document.querySelector('#form-rec-nou [type=submit]');
				if (b) b.textContent = `Pujant ${x}…`;
			});
			const dates = fotos.map((x) => x.data).filter(Boolean).sort();
			const on = mitjana(fotos) ?? (lloc ? await onEs(lloc) : null);
			const id = nouId();
			tocar(id, {t: 'record', espai: full.espai ?? 'plans', titol, lloc: lloc || null, nota: full.nota || null, des: dates[0] ?? diaDe(new Date()), fins: dates.at(-1) ?? null, lat: on?.lat ?? null, lng: on?.lng ?? null, fotos, portada: 0, qui: estat.qui, quan: ara()});
			for (const x of fs) URL.revokeObjectURL(x.vista);
			estat.full = {t: 'rec', id}; // s'obre acabat de penjar: és el moment de mirar-lo
			estat.recEspai = 'tot';
			pintar();
			avisar('Penjat. Ja és al terra de casa');
		} catch (e) {
			full.pujant = null;
			pintar();
			avisar(String(e.message ?? e));
		}
		return true;
	}

	// les fotos que ja hi havia a Ratis (la web d'abril), per no començar de zero
	const RATIS = [
		['torre.JPG', 'Torredembarra', 'Torredembarra', 'viatges', 'El port de Torredembarra, la nostra platja.'],
		['cordoba.jpg', 'Còrdova', 'Còrdova', 'viatges', 'Escapada al sud, perduts pels carrers de Còrdova.'],
		['padelsurf.jpg', 'Pàdel surf a Eivissa', 'Eivissa', 'viatges', 'Estiu pur.'],
		['gorrita.jpg', 'Les nostres cares', 'Barcelona', 'plans', 'Molt juntetes.'],
		['forky.jpg', 'Fent el tonto amb el Forky', 'Barcelona', 'plans', 'A l’ascensor.'],
	];
	async function portarRatis() {
		if (estat.portantRatis) return;
		estat.portantRatis = true;
		avisar('Portant les fotos de Ratis…');
		try {
			for (const [fitxer, titol, lloc, espai, nota] of RATIS) {
				const r = await fetch(`https://arnausentiscort.github.io/Ratis/photos/${fitxer}`);
				if (!r.ok) continue;
				const blob = await r.blob();
				const [f] = await llegirFitxers([new File([blob], fitxer, {type: 'image/jpeg'})]);
				const fotos = await pujarFotos([f]);
				const on = mitjana(fotos) ?? (await onEs(lloc));
				tocar(nouId(), {t: 'record', espai, titol, lloc, nota, des: f.data ?? null, fins: null, lat: on?.lat ?? null, lng: on?.lng ?? null, fotos, portada: 0, qui: 'Arnau', quan: ara()});
				pintar();
			}
			avisar('Les fotos de Ratis ja són aquí');
		} catch (e) {
			avisar(String(e.message ?? e));
		}
		estat.portantRatis = false;
	}

	// per al calendari: la foto d'un dia que vau passar junts (la d'aquell dia o, si no en té, la portada)
	function delDia(dia) {
		for (const r of records()) {
			if (!r.fotos?.length || !r.des || dia < r.des || dia > (r.fins ?? r.des)) continue;
			return {r, f: r.fotos.find((f) => f.data === dia) ?? r.fotos[r.portada ?? 0] ?? r.fotos[0]};
		}
		return null;
	}
	return {vista, full, clic, form, despres, delDia, foto, urlFoto, ultim: () => records()[0]};
}
