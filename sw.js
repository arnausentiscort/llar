// Perquè s'obri sense connexió (al súper sense cobertura): primer la xarxa i, si no n'hi ha, el que es va veure
// l'últim cop. Les crides a Supabase no passen per aquí (són d'un altre lloc).
const CAIXA = 'llar-v47';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(endrecar().then(() => self.clients.claim())));

// les caixes de les versions d'abans: el que tenien passa a la nova (per si la cobertura cau just ara) i s'esborren, que si
// no, sense connexió sortia la més vella. Només les d'aquesta app: les fotos i l'altra app no es toquen.
async function endrecar() {
	const num = (k) => Number(k.match(/^llar-v(\d+)$/)?.[1] ?? NaN);
	const velles = (await caches.keys()).filter((k) => k !== CAIXA && !Number.isNaN(num(k))).sort((a, b) => num(b) - num(a));
	const nova = await caches.open(CAIXA);
	for (const k of velles) {
		const vella = await caches.open(k);
		for (const q of await vella.keys()) if (!(await nova.match(q))) await nova.put(q, await vella.match(q));
		await caches.delete(k);
	}
}

self.addEventListener('fetch', (e) => {
	const url = new URL(e.request.url);
	if (e.request.method !== 'GET' || url.origin !== location.origin) return;
	e.respondWith(
		fetch(e.request, {cache: 'no-cache'})
			.then((r) => {
				if (r.ok) {
					const copia = r.clone();
					e.waitUntil(caches.open(CAIXA).then((c) => c.put(e.request, copia)).catch(() => {}));
				}
				return r;
			})
			.catch(async () => (await (await caches.open(CAIXA)).match(e.request)) ?? Response.error()),
	);
});
