/* Almantec · Apartado Diversificación
   Una lista de ideas de negocio. Dentro de cada idea, un esquema con cinco ramas que se va planeando, un agente
   experto en ese negocio y cinco agentes a su cargo, uno por rama (los encargos y las llamadas están en agentes.js).
   Todo se guarda como el resto de la app, registro a registro en el mismo archivo cifrado:
     ideas/<id>              lo que se escribe a mano de cada idea
     pasos/<id>              cada paso del esquema (propuesta: 1 = lo propone el equipo y aún no se ha aceptado)
     equipos/<idea>          el experto, las cinco tareas, su decisión y cómo va el trabajo
     informes/<idea>.<rama>  el informe de cada agente, con sus fuentes
     charlas/<idea>          las preguntas al experto
     consumo/<mes>.<disp.>   lo gastado en la API de Claude
     ajustes/ia              la clave de la API, la calidad y el tope. No sale nunca en las copias de seguridad. */
(() => {
'use strict';
const A = window.Agentes;
const { RAMAS, RK, FASES, FK, VEREDICTOS, CALIDADES } = A;

window.Ideas = app => {
  const { S, Sync, CFG, $, $$, esc, ICON, toast, openLayer, closeLayer, confirmBox, coverNum, render, rebuild, uuid, todayISO, fmtDate, fmtDateTime,
    textField, moneyField, segHtml, parseMoney, fgErr, formMeta, submitForm, savedToast, openCalForm, validDate, eurN } = app;

  const IA_KEY = 'ajustes/ia', COL = ['ideas', 'pasos', 'equipos', 'informes', 'charlas'];
  const ESTADOS = { idea: ['Por pensar', 't-n'], estudio: ['En estudio', 't-b'], marcha: ['En marcha', 't-g'], pausa: ['Aparcada', 't-o'] };
  const ORDEN = { marcha: 0, estudio: 1, idea: 2, pausa: 3 };
  Object.assign(S, { idea: [], paso: [], equipos: {}, informes: {}, charlas: {}, consumo: [], ia: null });
  const F = S.divF = { idea: null, modo: 'mapa' };
  try { if (localStorage.getItem('almantec-cn-esquema') === 'fases') F.modo = 'fases'; } catch { /* nada */ }
  const DEV = (() => { try { const k = 'almantec-cn.dispositivo'; let v = localStorage.getItem(k); if (!v) localStorage.setItem(k, v = uuid().slice(0, 8)); return v; } catch { return uuid().slice(0, 8); } })();

  /* ---------- Datos ---------- */
  function reune(docs) {
    const r = { idea: [], paso: [], equipos: {}, informes: {}, charlas: {}, consumo: [], ia: null };
    for (const [k, v] of Object.entries(docs)) {
      if (v.x || !v.d) continue;
      if (k === IA_KEY) { r.ia = { clave: String(v.d.clave || ''), calidad: CALIDADES[v.d.calidad] ? v.d.calidad : 'max', tope: Number(v.d.tope) || 0 }; continue; }
      const i = k.indexOf('/'), col = k.slice(0, i), id = k.slice(i + 1), d = { ...v.d, id, _t: v.t };
      if (col === 'ideas') r.idea.push(d);
      else if (col === 'pasos') r.paso.push(d);
      else if (col === 'consumo') r.consumo.push(d);
      else if (col === 'equipos' || col === 'informes' || col === 'charlas') r[col][id] = d;
    }
    const nota = i => r.equipos[i.id]?.sintesis?.nota ?? -1;
    r.idea.sort((a, b) => (ORDEN[a.estado] ?? 2) - (ORDEN[b.estado] ?? 2) || nota(b) - nota(a) || (a.creado_en < b.creado_en ? -1 : 1));
    r.paso.sort((a, b) => (a.orden || 0) - (b.orden || 0) || a._t - b._t);
    Object.assign(S, r);
    if (F.idea && !r.idea.some(i => i.id === F.idea)) F.idea = null; // la han borrado desde otro sitio
  }
  const ideaDe = id => S.idea.find(i => i.id === id);
  const pasosDe = id => S.paso.filter(p => p.idea === id);
  const firmes = id => pasosDe(id).filter(p => !p.propuesta);
  const propuestos = id => pasosDe(id).filter(p => p.propuesta);
  const informesDe = id => Object.fromEntries(RK.map(k => [k, S.informes[`${id}.${k}`]]).filter(([, v]) => v));
  const expertoEn = n => n ? `Experto en ${/^.[a-záéíóúüñ]/.test(n) ? n[0].toLowerCase() + n.slice(1) : n}` : 'Experto en este negocio';
  const equipoDe = id => {
    const e = S.equipos[id];
    return { ...(e || {}), experto: e?.experto || expertoEn(ideaDe(id)?.nombre), tareas: Object.fromEntries(RK.map(k => [k, { titulo: RAMAS[k].titulo, tarea: RAMAS[k].tarea, ...(e?.tareas?.[k] || {}) }])) };
  };
  const limpio = ({ id, _t, ...d }) => d;
  // Guardar sin esperar a GitHub: se ve al momento y sube solo (el estado de arriba avisa).
  const pon = (col, id, d) => { Sync.write(col, id, d); rebuild(); };

  const fmt0 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0, useGrouping: 'always' });
  const rango = (a, b, u = ' €') => !b ? 'Nada' : a === b ? `${fmt0.format(b)}${u}` : `${fmt0.format(a)} a ${fmt0.format(b)}${u}`;
  const usd = n => `${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
  const mes = () => todayISO().slice(0, 7);
  const gastoMes = () => S.consumo.filter(c => c.id.startsWith(mes())).reduce((a, c) => a + (Number(c.usd) || 0), 0);
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

  /* ---------- El equipo trabajando ---------- */
  const vivos = new Map(); // idea → lo que está haciendo ahora cada agente en esta pestaña
  const muestra = () => { try { return Promise.resolve(window.claude?.use?.('sample')).catch(() => null); } catch { return Promise.resolve(null); } }; // solo en la vista previa
  if (CFG.muestra) muestra(); // se pide ya para que esté listo al tocar el botón
  async function motor() {
    if (CFG.muestra) { const s = await muestra(); return s ? o => A.pedirMuestra(s, o) : null; }
    const ia = S.ia;
    return ia?.clave ? o => A.pedirApi({ clave: ia.clave, calidad: ia.calidad, base: CFG.claude }, o) : null;
  }
  // En qué punto está el equipo de una idea: nuevo, vivo (aquí), otro (otro dispositivo), amedias o listo.
  function punto(id) {
    if (vivos.has(id)) return 'vivo';
    const e = S.equipos[id];
    if (!e?.estado) return 'nuevo';
    if (e.estado === 'listo') return 'listo';
    const ult = Math.max(e._t, ...Object.values(informesDe(id)).map(i => i._t));
    return e.estado === 'trabajando' && e.dispositivo !== DEV && Date.now() - ult < 600000 ? 'otro' : 'amedias';
  }
  function apunta(coste) {
    if (!coste) return;
    const id = `${mes()}.${DEV}`, a = S.consumo.find(c => c.id === id);
    pon('consumo', id, { usd: Math.round(((a?.usd || 0) + coste) * 10000) / 10000, llamadas: (a?.llamadas || 0) + 1 });
  }
  async function cabe(estimado) {
    const ia = S.ia;
    if (CFG.muestra || !ia?.tope || gastoMes() + estimado <= ia.tope) return true;
    return confirmBox({ title: 'Puedes pasar tu tope del mes', body: `<p style="margin:0">Este mes llevas <b>${usd(gastoMes())}</b> y tu tope es <b>${usd(ia.tope)}</b>. Esto puede costar hasta ${usd(estimado)} más.</p>`, ok: 'Seguir igualmente' });
  }
  let luz = null; // que el móvil no se apague a mitad
  const despierto = async () => { try { if (vivos.size && !luz) { luz = await navigator.wakeLock?.request('screen'); luz?.addEventListener('release', () => { luz = null; }); } else if (!vivos.size) { await luz?.release(); luz = null; } } catch { /* no todos los navegadores pueden */ } };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') despierto(); });
  window.addEventListener('beforeunload', e => { if (vivos.size) { e.preventDefault(); e.returnValue = ''; } });

  /** op: seguir (donde se quedó), solo (una rama, con indicación) o final (solo la decisión del experto). */
  async function trabajar(id, op = {}) {
    if (vivos.has(id) || !ideaDe(id)) return;
    const pedir = await motor();
    if (!pedir) { abreComo(id); return; }
    const q = CALIDADES[S.ia?.calidad] || CALIDADES.max;
    if (!await cabe(op.solo ? q.tope / 4 : op.final ? q.tope / 8 : q.tope) || vivos.has(id)) return;
    const run = { ctl: new AbortController(), ag: {}, lider: '', hechos: 0, total: 1, coste: 0 };
    vivos.set(id, run); despierto();
    const parcial = op.seguir || op.solo || op.final;
    const ronda = parcial && S.equipos[id]?.ronda || uuid();
    const guarda = extra => { if (!ideaDe(id)) throw Object.assign(new Error(), { claro: true, tipo: 'parado' }); const e = equipoDe(id); pon('equipos', id, { ...limpio(e), dispositivo: DEV, ...extra }); };
    const llama = async o => { try { const r = await pedir({ ...o, senal: run.ctl.signal }); run.coste += r.coste; apunta(r.coste); return r; } catch (e) { if (e.coste) { run.coste += e.coste; apunta(e.coste); } throw e; } };
    const lider = t => { run.lider = t; pinta(id); };
    try {
      guarda({ estado: 'trabajando', ronda, error: null, inicio: new Date().toISOString(), calidad: CFG.muestra ? 'muestra' : S.ia.calidad });
      const falta = () => RK.filter(k => S.informes[`${id}.${k}`]?.ronda !== ronda);
      let cola = op.final ? [] : op.solo ? [op.solo] : falta();
      const reparte = !op.solo && !op.final && S.equipos[id].repartido !== ronda;
      run.total = cola.length + (reparte ? 1 : 0) + (op.solo ? 0 : 1);
      RK.forEach(k => { if (cola.includes(k)) run.ag[k] = { t: reparte ? 'Esperando su tarea' : 'Empezando', on: false }; });
      render();
      if (reparte) {
        lider('Repartiendo el trabajo entre los cinco');
        const e = equipoDe(id), fijas = Object.fromEntries(RK.filter(k => e.tareas[k].fijada).map(k => [k, e.tareas[k].tarea]));
        const r = await llama(A.encargoReparto(ideaDe(id), pasosDe(id), fijas));
        guarda({ ...A.limpiaReparto(r.datos, fijas), repartido: ronda });
        run.hechos++; render();
      }
      if (cola.length) {
        lider(cola.length === 1 ? 'Un agente está investigando' : 'Los cinco están investigando');
        const errores = [];
        await Promise.all(cola.map(async k => {
          const ag = run.ag[k]; Object.assign(ag, { t: 'Investigando', on: true }); pinta(id);
          const antes = op.solo ? S.informes[`${id}.${k}`]?.texto || '' : '';
          try {
            const r = await llama({ ...A.encargoAgente(ideaDe(id), pasosDe(id), equipoDe(id), k, { indicacion: op.indicacion, anterior: antes }),
              alBuscar: b => { ag.n = (ag.n || 0) + 1; ag.t = `Buscando «${b.slice(0, 60)}»`; pinta(id); }, alEscribir: () => { if (ag.t !== 'Escribiendo el informe') { ag.t = 'Escribiendo el informe'; pinta(id); } } });
            const texto = A.limpiaInforme(r.texto);
            if (!ideaDe(id)) return;
            pon('informes', `${id}.${k}`, { idea: id, rama: k, ronda, texto, fuentes: r.fuentes, hecho_en: new Date().toISOString(), ...(op.indicacion ? { indicacion: op.indicacion } : {}) });
            delete run.ag[k]; run.hechos++; render();
          } catch (e) { errores.push(e); Object.assign(ag, { t: e.tipo === 'parado' ? 'Parado' : 'No ha podido terminar', on: false, mal: 1 }); pinta(id); }
        }));
        if (errores.length) throw errores.find(e => e.tipo !== 'parado') || errores[0];
      }
      if (op.solo) guarda({ estado: S.equipos[id].sintesis ? 'listo' : 'amedias', vieja: S.equipos[id].sintesis ? 1 : null });
      else {
        lider('El experto lo está juntando todo');
        const r = await llama(A.encargoFinal(ideaDe(id), pasosDe(id), equipoDe(id), informesDe(id)));
        const fin = A.limpiaFinal(r.datos);
        if (!fin) throw Object.assign(new Error('La decisión del experto ha llegado incompleta. Dale a continuar.'), { claro: true });
        guardaFinal(id, fin, guarda, { coste: Math.round(((parcial ? S.equipos[id].coste || 0 : 0) + run.coste) * 10000) / 10000 });
      }
      vivos.delete(id); despierto(); render();
      toast(op.solo ? 'Informe nuevo. Ábrelo en su agente.' : `El equipo ha terminado con «${ideaDe(id).nombre}»`, 'ok', 6000);
    } catch (e) {
      vivos.delete(id); despierto();
      if (ideaDe(id)) {
        const ya = S.equipos[id]?.sintesis && (op.solo || op.final);
        try { guarda({ estado: ya ? 'listo' : 'amedias', error: e.tipo === 'parado' ? null : (e.claro ? e.message : 'Algo ha fallado. Dale a continuar.') }); } catch { /* borrada a mitad */ }
        if (e.tipo !== 'parado') toast(e.claro ? e.message : 'Algo ha fallado con los agentes. Dale a continuar.', 'err', 8000);
      }
      if (!e.claro) console.error(e);
      render();
    }
  }
  // La decisión del experto se guarda en el equipo y sus pasos van al esquema como propuestas.
  function guardaFinal(id, fin, guarda, extra = {}) {
    const { pasos, ...sintesis } = fin;
    guarda({ estado: 'listo', sintesis, vieja: null, error: null, fin: new Date().toISOString(), ...extra });
    propuestos(id).forEach(p => Sync.write('pasos', p.id, null));
    const base = Math.max(0, ...firmes(id).map(p => p.orden || 0)), ahora = new Date().toISOString();
    pasos.forEach((p, i) => Sync.write('pasos', uuid(), { idea: id, rama: p.rama, fase: p.fase, texto: p.texto, coste: p.coste || null, orden: base + i + 1, hecho: 0, propuesta: 1, creado_en: ahora, actualizado_en: ahora }));
    const i = ideaDe(id);
    if (i.estado === 'idea') Sync.write('ideas', id, { ...limpio(i), estado: 'estudio', actualizado_en: ahora });
    rebuild();
  }
  const parar = id => vivos.get(id)?.ctl.abort();

  // Mientras trabajan solo cambian unas frases: no se repinta la pantalla entera.
  function pinta(id) {
    const run = vivos.get(id);
    if (!run || S.tab !== 'div' || F.idea !== id) return;
    const l = $('[data-lider]'); if (l) l.textContent = run.lider;
    const b = $('.jf-p'); if (b) b.style.setProperty('--w', `${Math.max(4, Math.round(run.hechos / run.total * 100))}%`);
    for (const [k, a] of Object.entries(run.ag)) {
      const el = $(`[data-vivo="${k}"]`); if (!el) continue;
      el.textContent = a.t; el.closest('.rama').classList.toggle('on', !!a.on);
    }
  }

  /* ---------- Portada ---------- */
  const pill = k => { const [l, c] = ESTADOS[k] || ESTADOS.idea; return `<span class="pill ${c}">${l}</span>`; };
  const anillo = (n, cls = '') => `<span class="nota ${cls}" role="img" aria-label="Nota del experto: ${n} de 10"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43"/><circle class="v" cx="50" cy="50" r="43" pathLength="10" stroke-dasharray="${n} 10" transform="rotate(-90 50 50)"/></svg><b>${n}</b></span>`;

  function escenaLista() {
    const con = S.idea.filter(i => S.equipos[i.id]?.sintesis && i.estado !== 'pausa').map(i => ({ i, s: S.equipos[i.id].sintesis })).sort((a, b) => b.s.nota - a.s.nota).slice(0, 5);
    if (con.length < 2) return `<ol class="pipe como" aria-label="Cómo funciona">${[['Apunta la idea', 'Con lo que ya sabes de ella'], ['Un experto reparte', 'Es un agente de IA especialista en ese negocio'], ['Cinco investigan', 'Cada uno con su tarea, a la vez'], ['Tú decides', 'Aceptas los pasos y los vais tachando']]
      .map(([t, s], i) => `<li class="pp" style="--c:color-mix(in oklab,var(--tab) ${100 - i * 14}%,#fff)"><span class="pp-n">${i + 1}</span><span class="pp-l">${t}</span><span class="pp-s">${s}</span></li>`).join('')}</ol>`;
    return `<div class="rank"><h2>Cuál merece más la pena</h2><ol>${con.map(({ i, s }, n) => `<li><button type="button" class="rn" data-iv="abrir" data-id="${esc(i.id)}" style="--v:${VEREDICTOS[s.veredicto][1]};--w:${Math.max(6, s.nota * 10)}%;--i:${n}">
      <span class="rn-p">${n + 1}</span><span class="rn-n">${esc(i.nombre)}</span><span class="rn-b"><i></i><em>${s.nota}<small> de 10</small></em></span>
      <span class="rn-d"><b>${VEREDICTOS[s.veredicto][0]}</b><span>Empezar: ${rango(s.inversion_min, s.inversion_max)}</span><span>Al mes: ${rango(s.mes_min, s.mes_max)}</span></span></button></li>`).join('')}</ol></div>`;
  }
  // La banda de «qué toca»: el primer paso pendiente del esquema; si aún no hay pasos, lo que diga el experto.
  function toca(i, s) {
    const p = firmes(i.id), sig = [...p].sort((a, b) => FK.indexOf(a.fase) - FK.indexOf(b.fase) || (a.orden || 0) - (b.orden || 0)).find(x => !x.hecho), t = sig?.texto || (p.length ? '' : s?.siguiente_paso);
    if (!t) return p.length ? '<div class="vd-s"><p><span>Esquema completo</span><b>Todos los pasos están hechos</b></p></div>' : '';
    return `<div class="vd-s"><p><span>${sig ? `Ahora toca · ${RAMAS[sig.rama]?.n || ''}` : 'Lo primero, esta semana'}</span><b>${esc(t)}</b></p><span class="vd-b">${sig ? `<button type="button" class="btn sm" data-iv="hecho" data-id="${esc(sig.id)}">${ICON.check}Hecho</button>` : ''}<button type="button" class="btn sm" data-iv="diario" data-t="${esc(t)}">${ICON.cal}Al Diario</button></span></div>`;
  }
  function escenaIdea(i) {
    const s = S.equipos[i.id]?.sintesis;
    const arriba = `<div class="dv-top"><button type="button" class="btn sm" data-iv="volver">${ICON.left}<span class="dv-g">Todas las ideas</span><span class="dv-p">Ideas</span></button><span class="dv-e">${pill(i.estado)}</span><button type="button" class="btn sm" data-iv="editar">${ICON.edit}<span>Editar<span class="dv-g"> la idea</span></span></button></div>`;
    const datos = [i.presupuesto && `Para empezar: ${eurN(i.presupuesto).replace(/,00/, '')}`, i.tiempo && `Tiempo: ${i.tiempo}`].filter(Boolean);
    const desc = `<div class="dv-d">${i.descripcion ? `<p>${esc(i.descripcion)}</p>` : ''}${datos.length ? `<p class="dv-x">${datos.map(d => `<span>${esc(d)}</span>`).join('')}</p>` : ''}</div>`;
    if (!s) return arriba + desc + (firmes(i.id).length ? `<div class="vd solo">${toca(i)}</div>` : '');
    const [v, c] = VEREDICTOS[s.veredicto];
    return arriba + desc + `<section class="vd" style="--v:${c}" aria-label="Decisión del experto">
      <div class="vd-n">${anillo(s.nota)}<span><b>${v}</b>Nota del experto</span></div>
      <div class="vd-t"><h2>${esc(s.titular)}</h2><p>${esc(s.porque)}</p></div>
      <dl class="vd-d"><div><dt>Para empezar</dt><dd>${rango(s.inversion_min, s.inversion_max)}</dd></div><div><dt>Al mes, cuando funcione</dt><dd class="g">${rango(s.mes_min, s.mes_max)}</dd></div><div><dt>Primer dinero</dt><dd class="t">${esc(s.plazo || 'Sin calcular')}</dd></div></dl>
      ${toca(i, s)}
    </section>`;
  }

  /* ---------- Lista de ideas ---------- */
  const mini = id => `<span class="mini" aria-hidden="true">${RK.map(k => { const p = firmes(id).filter(x => x.rama === k).sort((a, b) => (b.hecho ? 1 : 0) - (a.hecho ? 1 : 0)); return `<span style="--c:${RAMAS[k].color}">${p.slice(0, 6).map(x => `<i class="${x.hecho ? 'on' : ''}"></i>`).join('') || '<i class="no"></i>'}<em>${RAMAS[k].corto}</em></span>`; }).join('')}</span>`;
  function tarjeta(i) {
    const s = S.equipos[i.id]?.sintesis, p = firmes(i.id), h = p.filter(x => x.hecho).length, pr = propuestos(i.id).length, st = punto(i.id);
    const sig = [...p].sort((a, b) => FK.indexOf(a.fase) - FK.indexOf(b.fase) || (a.orden || 0) - (b.orden || 0)).find(x => !x.hecho);
    const pie = st === 'vivo' || st === 'otro' ? '<b class="c-t">El equipo está trabajando</b>' : st === 'amedias' ? '<b class="c-o">El equipo se quedó a medias</b>' : sig ? `<b>Ahora toca:</b> ${esc(sig.texto)}` : pr ? `<b>${plural(pr, 'paso propuesto', 'pasos propuestos')}</b> por revisar` : p.length ? '<b>Todo hecho</b>' : s ? 'Sin pasos en el esquema' : 'Sin estudiar todavía';
    return `<button type="button" class="idc${st === 'vivo' ? ' on' : ''}" data-iv="abrir" data-id="${esc(i.id)}" style="--v:${s ? VEREDICTOS[s.veredicto][1] : 'var(--line-2)'}">
      <span class="idc-h">${pill(i.estado)}${s ? `<span class="idc-v">${VEREDICTOS[s.veredicto][0]}</span>` : ''}</span>
      <span class="idc-c"><b class="idc-n">${esc(i.nombre)}</b>${s ? anillo(s.nota, 'peq') : ''}</span>
      <span class="idc-d">${esc(s?.titular || i.descripcion || 'Sin descripción')}</span>
      ${mini(i.id)}
      <span class="idc-p">${p.length ? `<span class="idc-k">${h} de ${plural(p.length, 'paso', 'pasos')}</span>` : ''}<span>${pie}</span></span></button>`;
  }
  const listaHtml = () => `
    <div class="sec-h"><div><h2>Tus ideas</h2><p>Abre una para ver su esquema y a su equipo.</p></div><div class="row"><button type="button" class="btn" data-iv="ajustes">${ICON.ia}Agentes de IA</button><button type="button" class="btn primary" data-iv="nueva">${ICON.plus}Nueva idea</button></div></div>
    ${S.idea.length ? `<div class="ideas">${S.idea.map(tarjeta).join('')}<button type="button" class="idc nueva" data-iv="nueva"><span>${ICON.plus}</span><b>Nueva idea</b><small>Cuéntala en dos frases y el equipo hace el resto</small></button></div>`
      : `<section class="panel empty"><h3>Apunta la primera idea</h3><p>Otra forma de ganar dinero además de la tienda: vender algo nuevo, dar un servicio, alquilar. Con el nombre y dos frases basta para empezar.</p><button type="button" class="btn primary" data-iv="nueva">${ICON.plus}Nueva idea</button></section>`}`;

  /* ---------- El esquema ---------- */
  function nodo(p, rama) {
    const extra = [rama ? FASES[p.fase] : RAMAS[p.rama]?.n, p.coste ? rango(p.coste, p.coste) : '', p.fecha ? fmtDate(p.fecha).slice(0, 5) : ''].filter(Boolean).join(' · ');
    const c = `style="--c:${RAMAS[p.rama]?.color || 'var(--tab)'}"`;
    if (p.propuesta) return `<div class="nd prop" ${c}><button type="button" class="nd-t" data-iv="paso" data-id="${esc(p.id)}">${esc(p.texto)}<small>${esc(extra)}</small></button><span class="nd-pr"><button type="button" class="si" data-iv="acepta" data-id="${esc(p.id)}">Añadir</button><button type="button" data-iv="quita" data-id="${esc(p.id)}">Quitar</button></span></div>`;
    return `<div class="nd${p.hecho ? ' hecho' : ''}" ${c}><button type="button" class="nd-k" data-iv="hecho" data-id="${esc(p.id)}" aria-pressed="${!!p.hecho}" aria-label="${p.hecho ? 'Marcar como pendiente' : 'Marcar como hecho'}: ${esc(p.texto)}">${ICON.check}</button><button type="button" class="nd-t" data-iv="paso" data-id="${esc(p.id)}">${esc(p.texto)}<small>${esc(extra)}</small></button></div>`;
  }
  const orden = l => [...l.filter(p => !p.propuesta && !p.hecho), ...l.filter(p => p.propuesta), ...l.filter(p => !p.propuesta && p.hecho)];
  const alta = (campo, attrs, label) => `<form class="nd-add" data-iv-form="paso" ${attrs}><input class="field" data-campo="${campo}" name="texto" maxlength="160" autocomplete="off" placeholder="Añadir un paso" aria-label="${esc(label)}"><button type="submit" aria-label="Añadir">${ICON.plus}</button></form>`;

  function jefeHtml(id, eq, st) {
    const run = vivos.get(id), hay = Object.keys(informesDe(id)).length;
    const quien = { nuevo: 'Reparte el trabajo entre los cinco, junta lo que encuentran y te dice si merece la pena.', vivo: run?.lider || 'Empezando', otro: 'El equipo está trabajando desde otro dispositivo. Aquí irán apareciendo los informes.', amedias: eq.error || `El equipo se quedó a medias: ${hay} de 5 informes.`,
      listo: eq.vieja ? 'Hay un informe nuevo que el experto no ha tenido en cuenta todavía.' : eq.error || `Trabajo terminado${eq.fin ? ` el ${fmtDateTime(eq.fin).replace(',', ' a las')}` : ''}${eq.coste ? `. Ha costado ${usd(eq.coste)}` : ''}.` }[st];
    const b = (iv, l, k = '', ic = '') => `<button type="button" class="btn ${k}" data-iv="${iv}">${ic}${l}</button>`;
    const bot = { nuevo: b('trabajar', 'Poner al equipo a trabajar', 'primary', ICON.play), vivo: b('parar', 'Parar'), otro: '', amedias: b('seguir', 'Continuar', 'primary', ICON.play) + b('trabajar', 'Empezar de cero'), listo: (eq.vieja ? b('final', 'Que lo tenga en cuenta', 'primary', ICON.play) : '') + b('trabajar', 'Volver a investigar', '', ICON.redo) }[st];
    return `<div class="jefe${st === 'vivo' ? ' on' : ''}${st === 'amedias' ? ' mal' : ''}"><span class="jf-i">${ICON.ia}</span><div class="jf-t"><span>Agente experto</span><b>${esc(eq.experto)}</b><p ${st === 'vivo' ? 'data-lider aria-live="polite"' : ''}>${esc(quien)}</p></div>
      <div class="jf-a">${bot}<button type="button" class="icon-btn" data-iv="ajustes" aria-label="Ajustes de los agentes">${ICON.gear}</button></div>${st === 'vivo' ? `<i class="jf-p" style="--w:${Math.max(4, Math.round(run.hechos / run.total * 100))}%"></i>` : ''}</div>`;
  }
  function ramaHtml(id, k, n, eq) {
    const run = vivos.get(id), a = run?.ag[k], inf = S.informes[`${id}.${k}`], t = eq.tareas[k], l = pasosDe(id).filter(p => p.rama === k);
    const est = a ? a.t : inf ? `Informe listo${inf.fuentes?.length ? ` · ${plural(inf.fuentes.length, 'fuente', 'fuentes')}` : ''}` : 'Sin empezar';
    return `<section class="rama${a?.on ? ' on' : ''}" style="--c:${RAMAS[k].color};--i:${n}" aria-label="${RAMAS[k].n}">
      <button type="button" class="ag" data-iv="agente" data-r="${k}"><span class="ag-l">Agente ${n + 1} · ${RAMAS[k].n}</span><b class="ag-t">${esc(t.titulo)}</b><span class="ag-q">${esc(t.tarea)}</span><span class="ag-e${a?.mal ? ' mal' : inf && !a ? ' ok' : ''}"><i></i><span data-vivo="${k}">${esc(est)}</span></span></button>
      <div class="nds">${orden(l).map(p => nodo(p, true)).join('')}${alta(`m-${k}`, `data-r="${k}"`, `Añadir un paso a ${RAMAS[k].n}`)}</div></section>`;
  }
  function esquemaHtml(i) {
    const id = i.id, eq = equipoDe(id), st = punto(id), pr = propuestos(id).length, ps = pasosDe(id);
    const coste = firmes(id).reduce((a, p) => a + (Number(p.coste) || 0), 0);
    const cab = `<div class="sec-h"><div><h2>El esquema</h2><p>${F.modo === 'mapa' ? 'Cada agente lleva una rama. Toca un agente para leer su informe o cambiarle la tarea.' : 'Los mismos pasos, por orden: qué va antes y qué va después.'}${coste ? ` Los pasos suman ${rango(coste, coste)}.` : ''}</p></div>
      <div class="seg-switch big">${[['mapa', 'Por agentes'], ['fases', 'Por fases']].map(([k, l]) => `<button type="button" data-iv="modo" data-v="${k}" aria-pressed="${F.modo === k}">${l}</button>`).join('')}</div></div>`;
    const barra = pr ? `<div class="prop-b"><p><b>${plural(pr, 'paso propuesto', 'pasos propuestos')} por el equipo.</b> Añade los que te convenzan; los demás, fuera.</p><div class="row"><button type="button" class="btn sm primary" data-iv="aceptatodo">Añadir todos</button><button type="button" class="btn sm" data-iv="quitatodo">Quitar todos</button></div></div>` : '';
    if (F.modo === 'fases') return `${cab}${barra}<div class="fases">${FK.map((f, n) => { const l = ps.filter(p => (FASES[p.fase] ? p.fase : 'preparar') === f), ok = l.filter(p => !p.propuesta); return `<section class="fase" style="--i:${n};--fc:color-mix(in oklab,var(--tab) ${100 - n * 14}%,#fff)"><h3 class="pp" style="--c:var(--fc)"><span class="pp-l">${FASES[f]}</span><span class="pp-s">${ok.length ? `${ok.filter(p => p.hecho).length} de ${ok.length} hechos` : 'Sin pasos'}</span></h3><div class="nds">${orden(l).map(p => nodo(p, false)).join('')}${alta(`f-${f}`, `data-f="${f}"`, `Añadir un paso a ${FASES[f]}`)}</div></section>`; }).join('')}</div>`;
    return `${cab}${barra}<div class="arbol${st === 'vivo' ? ' on' : ''}">${jefeHtml(id, eq, st)}<div class="ramas">${RK.map((k, n) => ramaHtml(id, k, n, eq)).join('')}</div></div>`;
  }

  /* ---------- Debajo: preguntar al experto y riesgos ---------- */
  const linea = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  // De texto con títulos y guiones a HTML. Primero se escapa todo: de aquí nunca sale una etiqueta que venga de fuera.
  function informeHtml(t) {
    let h = '', ul = false;
    const cierra = () => { if (ul) { h += '</ul>'; ul = false; } };
    for (const raw of String(t || '').split('\n')) {
      const l = raw.trim(); if (!l) continue;
      const res = l.match(/^\**RESUMEN\**:?\**\s*(.*)$/i), tit = l.match(/^#{1,4}\s+(.*)$/), li = l.match(/^(?:[-*•]|\d+[.)])\s+(.*)$/);
      if (res) { cierra(); if (res[1]) h += `<p class="inf-r">${linea(res[1])}</p>`; }
      else if (tit) { cierra(); h += `<h4>${linea(tit[1])}</h4>`; }
      else if (li) { if (!ul) { h += '<ul>'; ul = true; } h += `<li>${linea(li[1])}</li>`; }
      else { cierra(); h += `<p>${linea(l)}</p>`; }
    }
    cierra(); return h;
  }
  const preguntando = new Map();
  function abajoHtml(i) {
    const s = S.equipos[i.id]?.sintesis, ch = S.charlas[i.id]?.mensajes || [], ya = preguntando.get(i.id);
    const ej = ['¿Por dónde empiezo si solo puedo poner 300 €?', '¿Cómo lo anuncio a los clientes que ya vienen?', '¿Qué haría que esto saliera mal?'];
    return `<div class="dv-ab"><section class="panel chart dv-ch"><div class="chart-h"><h3>Pregúntale al experto</h3><span>Conoce la idea, el esquema y los cinco informes</span></div>
        ${ch.length || ya ? `<div class="ch-l" tabindex="0" role="log" aria-label="Conversación con el experto">${ch.map(m => `<p class="ch-q">${esc(m.q)}</p><div class="ch-a">${informeHtml(m.a)}</div>`).join('')}${ya ? `<p class="ch-q">${esc(ya.q)}</p><div class="ch-a pensando">Pensando<i></i><i></i><i></i></div>` : ''}</div>` : `<div class="chips ch-e">${ej.map(t => `<button type="button" class="chip" data-iv="ejemplo" data-t="${esc(t)}">${t}</button>`).join('')}</div>`}
        <form class="ch-f" data-iv-form="pregunta"><input class="field" data-campo="charla" name="q" maxlength="500" autocomplete="off" placeholder="Escribe tu pregunta" aria-label="Tu pregunta al experto"><button class="btn primary" type="submit" ${ya ? 'disabled' : ''}>Preguntar</button></form></section>
      ${s?.riesgos?.length ? `<section class="panel chart dv-ri"><div class="chart-h"><h3>Qué puede salir mal</h3></div><ol>${s.riesgos.map(r => `<li><b>${esc(r.riesgo)}</b>${r.salida ? `<span>${esc(r.salida)}</span>` : ''}</li>`).join('')}</ol></section>`
        : `<section class="panel chart dv-ri"><div class="chart-h"><h3>Lo que ya sabes</h3></div><p class="dv-no">${i.notas ? esc(i.notas) : 'Cuanto más cuentes de la idea, mejor trabaja el equipo: si ya tienes máquina, sitio, proveedor o clientes que lo piden.'}</p><div><button type="button" class="btn sm" data-iv="editar">${ICON.edit}${i.notas ? 'Cambiarlo' : 'Contarlo'}</button></div></section>`}</div>`;
  }
  async function pregunta(id, q) {
    if (preguntando.has(id)) return false;
    const enc = () => A.encargoCharla(ideaDe(id), firmes(id), equipoDe(id), informesDe(id), S.charlas[id]?.mensajes || [], q);
    const pedir = await motor();
    if (!pedir) { // sin clave: la pregunta con todo el contexto, para pegarla en Claude
      const e = enc();
      if (await copia(`${e.sistema}\n\nPregunta: ${q}`)) { toast('Pregunta copiada con todo lo que sabe el experto. Pégala en Claude.', 'ok', 6000); abreClaude(); }
      return true;
    }
    if (!await cabe((CALIDADES[S.ia?.calidad] || CALIDADES.max).tope / 10)) return false;
    preguntando.set(id, { q }); render(); bajaCharla();
    try {
      const r = await pedir(enc());
      apunta(r.coste);
      if (ideaDe(id)) pon('charlas', id, { mensajes: [...(S.charlas[id]?.mensajes || []), { q, a: A.limpiaInforme(r.texto).slice(0, 2500), t: Date.now() }].slice(-12) });
    } catch (e) { apunta(e.coste); toast(e.claro ? e.message : 'No ha podido contestar. Prueba otra vez.', 'err'); const c = $('[data-campo="charla"]'); if (c && !c.value) c.value = q; }
    preguntando.delete(id); render(); bajaCharla();
    return true;
  }
  const bajaCharla = () => { const l = $('.ch-l'); if (l) l.scrollTop = l.scrollHeight; };

  /* ---------- Ventanas ---------- */
  const cabeza = (t, sub = '') => `<div class="modal-h"><h2>${t}${sub ? `<small>${sub}</small>` : ''}</h2><button class="icon-btn sm" type="button" data-close aria-label="Cerrar">${ICON.x}</button></div>`;
  const claveOk = c => /^sk-ant-[\w-]{20,}$/.test(c);

  function formIdea(rec) {
    const r = rec || { estado: 'idea' }, newId = uuid();
    const m = openLayer(`${cabeza(rec ? 'Editar la idea' : 'Nueva idea')}
      <form class="modal-b" novalidate><div class="form-alert"></div>
        ${textField('nombre', 'Nombre', r.nombre, { ph: 'Fundas personalizadas, reparar consolas…' })}
        <div class="fg"><label for="f-descripcion">En qué consiste</label><textarea class="field" id="f-descripcion" name="descripcion" rows="3" maxlength="1200" placeholder="Cuéntalo como se lo contarías a un amigo: qué vendes, a quién y cómo.">${esc(r.descripcion || '')}</textarea><span class="err"></span></div>
        <div class="grid2">${moneyField('presupuesto', 'Dinero para empezar', r.presupuesto, { opt: true })}${textField('tiempo', 'Tiempo que le podéis dedicar', r.tiempo, { opt: true, ph: 'Dos tardes a la semana' })}</div>
        <div class="fg"><label for="f-notas">Lo que ya sabes o tienes <span class="opt">(opcional)</span></label><textarea class="field" id="f-notas" name="notas" rows="2" maxlength="1200" placeholder="Un proveedor, una máquina, clientes que lo han pedido…">${esc(r.notas || '')}</textarea></div>
        <div class="fg"><span class="lbl">Cómo está</span>${segHtml('estado', ESTADOS, r.estado, ['', 'b', 'g', 'o'])}</div>
      </form>
      <div class="modal-f"><span class="meta">${formMeta(rec)}</span>${rec ? `<button class="btn ghost" type="button" data-del>${ICON.del}Eliminar</button>` : ''}<button class="btn" data-close type="button">Cancelar</button><button class="btn primary" type="button" data-save>${ICON.check}${rec ? 'Guardar cambios' : 'Guardar idea'}</button></div>`);
    const form = m.querySelector('form'), val = n => form.elements[n].value.trim();
    const guarda = () => {
      let mal = false; const err = (n, t) => { fgErr(form, n, t); if (t) mal = true; };
      const p = parseMoney(val('presupuesto'));
      const v = { nombre: val('nombre').slice(0, 60), descripcion: val('descripcion'), presupuesto: p, tiempo: val('tiempo').slice(0, 120) || null, notas: val('notas') || null, estado: form.elements.estado.value || 'idea' };
      err('nombre', v.nombre ? '' : 'Ponle un nombre'); err('descripcion', v.descripcion ? '' : 'Cuenta en una frase en qué consiste');
      err('presupuesto', p !== null && isNaN(p) ? 'Importe no válido (ej.: 1.500)' : '');
      if (mal) { form.querySelector('.fg.bad .field')?.focus(); return; }
      submitForm({ kind: 'idea', form, rec, newId, values: v, after: rec ? null : () => abre(newId),
        dupCheck: x => S.idea.some(o => o.nombre.toLowerCase() === x.nombre.toLowerCase()) ? `Ya tienes una idea que se llama <b>${esc(x.nombre)}</b>.` : '' });
    };
    m.querySelector('[data-save]').addEventListener('click', guarda);
    form.addEventListener('submit', e => { e.preventDefault(); guarda(); });
    m.querySelector('[data-del]')?.addEventListener('click', () => { closeLayer(); borraIdea(rec); });
  }
  async function borraIdea(i) {
    const p = pasosDe(i.id).length, n = Object.keys(informesDe(i.id)).length;
    if (!await confirmBox({ title: 'Eliminar la idea', body: `<p style="margin:0">Vas a eliminar <b>${esc(i.nombre)}</b>${p || n ? `, con ${[p && plural(p, 'paso', 'pasos'), n && plural(n, 'informe', 'informes')].filter(Boolean).join(' y ')}` : ''}. Se borra para todos los dispositivos.</p><div class="alert o">${ICON.info}<p>No se puede deshacer. Si dudas, déjala en «Aparcada» o descarga antes una copia (menú Datos).</p></div>`, ok: 'Eliminar', danger: true })) return;
    parar(i.id);
    for (const k of Object.keys(Sync.docs)) { const [c, r] = [k.slice(0, k.indexOf('/')), k.slice(k.indexOf('/') + 1)]; if (!Sync.docs[k].x && (COL.includes(c) && (r === i.id || r.startsWith(i.id + '.')) || c === 'pasos' && Sync.docs[k].d?.idea === i.id)) Sync.write(c, r, null); }
    F.idea = null; S.mounted = null; rebuild(); render();
    savedToast(await Sync.flush(), 'Idea eliminada');
  }

  function formPaso(id) {
    const r = S.paso.find(p => p.id === id); if (!r) return;
    const m = openLayer(`${cabeza(r.propuesta ? 'Paso propuesto por el equipo' : 'Paso del esquema')}
      <form class="modal-b" novalidate><div class="form-alert"></div>
        <div class="fg"><label for="f-texto">Qué hay que hacer</label><textarea class="field" id="f-texto" name="texto" rows="2" maxlength="160">${esc(r.texto)}</textarea><span class="err"></span></div>
        <div class="fg"><span class="lbl">Rama</span>${segHtml('rama', Object.fromEntries(RK.map(k => [k, [RAMAS[k].n]])), r.rama, RK.map(k => 'r-' + k))}</div>
        <div class="fg"><span class="lbl">Fase</span>${segHtml('fase', Object.fromEntries(FK.map(k => [k, [FASES[k]]])), r.fase, [])}</div>
        <div class="grid2">${moneyField('coste', 'Cuánto cuesta', r.coste, { opt: true })}${textField('fecha', 'Para cuándo (opcional)', r.fecha, { type: 'date' })}</div>
        <div class="fg"><label for="f-notas">Notas <span class="opt">(opcional)</span></label><textarea class="field" id="f-notas" name="notas" rows="2" maxlength="1000">${esc(r.notas || '')}</textarea></div>
      </form>
      <div class="modal-f"><button class="btn ghost" type="button" data-del>${ICON.del}${r.propuesta ? 'Quitar' : 'Eliminar'}</button><button class="btn" type="button" data-diario>${ICON.cal}Al Diario</button><button class="btn primary" type="button" data-save>${ICON.check}${r.propuesta ? 'Añadir al esquema' : 'Guardar'}</button></div>`);
    const form = m.querySelector('form'), val = n => form.elements[n].value.trim();
    const lee = () => {
      const c = parseMoney(val('coste')), f = val('fecha');
      fgErr(form, 'texto', val('texto') ? '' : 'Escribe qué hay que hacer'); fgErr(form, 'coste', c !== null && isNaN(c) ? 'Importe no válido' : ''); fgErr(form, 'fecha', f && !validDate(f) ? 'Fecha no válida' : '');
      if (form.querySelector('.fg.bad')) { form.querySelector('.fg.bad .field')?.focus(); return null; }
      return { texto: val('texto'), rama: form.elements.rama.value || r.rama, fase: form.elements.fase.value || r.fase, coste: c || null, fecha: f || null, notas: val('notas') || null, propuesta: 0 };
    };
    const guarda = async () => { const v = lee(); if (v) submitForm({ kind: 'paso', form, rec: r, values: v }); };
    m.querySelector('[data-save]').addEventListener('click', guarda);
    form.addEventListener('submit', e => { e.preventDefault(); guarda(); });
    m.querySelector('[data-del]').addEventListener('click', () => { closeLayer(); borraPasos([r]); });
    m.querySelector('[data-diario]').addEventListener('click', () => { const v = lee(); if (!v) return; closeLayer(); alDiario(v.texto, v.fecha, ideaDe(r.idea)?.nombre); });
  }
  const alDiario = (t, fecha, idea) => openCalForm(null, { clase: 'otro', tipo: null, fecha: fecha || todayISO(), tarea: t, notas: idea ? `Idea: ${idea}` : null });

  function abreAgente(id, k) {
    const eq = equipoDe(id), t = eq.tareas[k], inf = S.informes[`${id}.${k}`], ocupado = vivos.has(id);
    const m = openLayer(`${cabeza(esc(t.titulo), `Agente ${RK.indexOf(k) + 1} de 5 · ${RAMAS[k].n}`)}
      <div class="modal-b ag-m"><div class="form-alert"></div>
        <div class="fg"><label for="ag-tarea">Su tarea</label><textarea class="field" id="ag-tarea" rows="3" maxlength="400" ${ocupado ? 'disabled' : ''}>${esc(t.tarea)}</textarea><span class="hint">Cámbiala si quieres que mire otra cosa. La que escribas tú se respeta la próxima vez que trabaje el equipo.</span></div>
        <div id="agGuarda" hidden><button type="button" class="btn sm primary" data-tarea>Guardar la tarea</button></div>
        ${inf ? `<article class="inf">${informeHtml(inf.texto)}</article>
          ${inf.fuentes?.length ? `<div class="inf-f"><h4>De dónde lo saca</h4><ul>${inf.fuentes.map(f => { const u = A.urlOk(f.u); return u ? `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer nofollow">${esc(f.t || u)}</a><small>${esc(new URL(u).hostname.replace(/^www\./, ''))}</small></li>` : ''; }).join('')}</ul></div>` : ''}
          <p class="hint inf-p">Informe del ${esc(fmtDateTime(inf.hecho_en))}, escrito por una IA. Comprueba los datos importantes en sus fuentes antes de gastar dinero o firmar nada.</p>`
        : `<div class="inf-0"><p>Todavía no ha trabajado. Cuando pongas al equipo en marcha, aquí verás lo que encuentre y de dónde lo saca.</p></div>`}
        ${inf && !ocupado ? `<div class="fsec"><h3>Mandarle algo más</h3><div class="fg"><label for="ag-mas">Qué quieres que mire o corrija</label><textarea class="field" id="ag-mas" rows="2" maxlength="600" placeholder="Busca también proveedores en Albacete y Valencia"></textarea><span class="err"></span></div><div><button type="button" class="btn primary" data-repite>${ICON.redo}Que lo repita con esto</button></div></div>` : ''}
      </div>`, { cls: 'agente' });
    m.style.setProperty('--c', RAMAS[k].color);
    const ta = m.querySelector('#ag-tarea'), g = m.querySelector('#agGuarda');
    ta.addEventListener('input', () => { g.hidden = ta.value.trim() === t.tarea || !ta.value.trim(); });
    m.querySelector('[data-tarea]').addEventListener('click', () => {
      const e = equipoDe(id);
      pon('equipos', id, { ...limpio(e), tareas: { ...e.tareas, [k]: { ...e.tareas[k], tarea: ta.value.trim().slice(0, 400), fijada: 1 } } });
      closeLayer(); render(); toast('Tarea guardada');
    });
    m.querySelector('[data-repite]')?.addEventListener('click', () => {
      const x = m.querySelector('#ag-mas'), v = x.value.trim();
      if (!v) { x.closest('.fg').classList.add('bad'); x.closest('.fg').querySelector('.err').textContent = 'Escribe qué quieres que mire'; x.focus(); return; }
      closeLayer(); trabajar(id, { solo: k, indicacion: v });
    });
  }

  /* --- Cómo trabajan: con clave o sin clave --- */
  const abreClaude = () => window.open('https://claude.ai/new', '_blank', 'noopener');
  async function copia(t) {
    try { await navigator.clipboard.writeText(t); return true; } catch { /* sin permiso: a la antigua */ }
    const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; (layerBox() || document.body).append(a); a.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* nada */ } a.remove();
    if (!ok) toast('El navegador no deja copiar. Selecciona el texto a mano.', 'err');
    return ok;
  }
  const layerBox = () => $$('.scrim .modal').at(-1);
  function abreComo(id) {
    const m = openLayer(`${cabeza('Cómo quieres que trabajen')}
      <div class="modal-b"><div class="como2">
        <button type="button" data-a="clave"><b>Solos, desde aquí</b><span>Los cinco trabajan a la vez y los ves avanzar en el esquema. Se paga lo que gastan en la API de Claude: ${CALIDADES.max.idea} por idea con la mejor calidad, o ${CALIDADES.eco.idea} con la económica.</span><em>Poner mi clave</em></button>
        <button type="button" data-a="manual"><b>Gratis, con tu Claude</b><span>Copias un encargo, lo pegas en tu Claude y traes la respuesta. Un mismo Claude hace de experto y de los cinco agentes, uno detrás de otro.</span><em>Copiar el encargo</em></button>
      </div></div>`, { cls: 'narrow' });
    m.addEventListener('click', e => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; closeLayer(); a === 'clave' ? abreAjustes(id) : abreManual(id); });
  }
  function abreManual(id) {
    const i = ideaDe(id);
    const m = openLayer(`${cabeza('Con tu Claude, sin clave')}
      <div class="modal-b"><ol class="man">
        <li><b>Copia el encargo</b><span>Lleva la idea, lo que ya hay en el esquema y las cinco tareas.</span><button type="button" class="btn primary" data-copia>Copiar y abrir Claude</button></li>
        <li><b>Pégalo en Claude y espera</b><span>Activa la búsqueda en internet si la tienes apagada. Tarda unos minutos.</span></li>
        <li><b>Trae la respuesta</b><span>Copia el bloque entero que te da y pégalo aquí.</span><div class="fg"><textarea class="field" id="man-r" rows="4" spellcheck="false" aria-label="Respuesta de Claude" placeholder="{ &quot;experto&quot;: …"></textarea><span class="err"></span></div></li>
      </ol></div>
      <div class="modal-f"><button class="btn" data-close type="button">Cancelar</button><button class="btn primary" type="button" data-carga>${ICON.check}Ponerlo en el esquema</button></div>`, { cls: 'narrow' });
    m.querySelector('[data-copia]').addEventListener('click', async e => { const b = e.currentTarget; if (await copia(A.encargoManual(i, pasosDe(id), equipoDe(id)))) { b.textContent = 'Copiado. Pégalo en Claude'; abreClaude(); } });
    m.querySelector('[data-carga]').addEventListener('click', async () => {
      const x = m.querySelector('#man-r'), r = A.leerManual(x.value), fg = x.closest('.fg');
      fg.classList.toggle('bad', !!r.error); fg.querySelector('.err').textContent = r.error || '';
      if (r.error) { x.focus(); return; }
      if (!ideaDe(id)) { closeLayer(); toast('Esa idea ya no existe.', 'err'); return; }
      const ronda = uuid(), ahora = new Date().toISOString();
      for (const [k, v] of Object.entries(r.informes)) Sync.write('informes', `${id}.${k}`, { idea: id, rama: k, ronda, ...v, hecho_en: ahora });
      guardaFinal(id, r.sintesis, extra => { const e = equipoDe(id); Sync.write('equipos', id, { ...limpio(e), experto: r.experto, tareas: Object.fromEntries(RK.map(k => [k, e.tareas[k].fijada ? e.tareas[k] : r.tareas[k]])), ronda, repartido: ronda, calidad: 'manual', coste: null, ...extra }); rebuild(); });
      closeLayer(); render(); savedToast(await Sync.flush(), 'Informes y pasos cargados');
    });
  }
  function abreAjustes(id) {
    const ia = S.ia || { clave: '', calidad: 'max', tope: 10 }, hay = !!ia.clave;
    if (CFG.muestra) {
      openLayer(`${cabeza('Agentes de IA')}<div class="modal-b"><p style="margin:0">En esta vista previa los agentes trabajan con tu propia cuenta de Claude, sin clave ni coste aparte. La primera vez te pide permiso.</p><p style="margin:0">En tu web se elige aquí: <b>solos</b>, con una clave de la API de Claude que se guarda cifrada (${CALIDADES.max.idea} por idea con la mejor calidad, o ${CALIDADES.eco.idea} con la económica), o <b>gratis</b>, copiando el encargo en tu Claude y pegando la respuesta.</p></div><div class="modal-f">${id ? '<button class="btn" type="button" data-man>Ver la opción gratis</button>' : ''}<button class="btn primary" type="button" data-close>Entendido</button></div>`, { cls: 'narrow' })
        .querySelector('[data-man]')?.addEventListener('click', () => { closeLayer(); abreManual(id); });
      return;
    }
    const m = openLayer(`${cabeza('Agentes de IA')}
      <form class="modal-b" novalidate>
        ${hay ? `<div class="kv ia-g"><span>Gastado este mes</span><b>${usd(gastoMes())}</b></div>` : '<p style="margin:0;color:var(--fg-2)">Para que los agentes trabajen solos hace falta una clave de la API de Claude. Es una cuenta aparte de tu Claude normal y se paga por uso.</p>'}
        <div class="fg"><label for="ia-clave">Clave de la API de Claude</label><input class="field" style="font-family:var(--f-mono)" id="ia-clave" type="password" autocomplete="off" spellcheck="false" placeholder="${hay ? 'Guardada. Escribe otra solo para cambiarla' : 'sk-ant-…'}"><span class="hint">Se guarda cifrada con tus datos y sirve en todos tus dispositivos. Quien tenga la clave de acceso del negocio puede usarla. No sale en las copias de seguridad.</span><span class="err"></span></div>
        <details class="fsec" ${hay ? '' : 'open'}><summary style="cursor:pointer">Cómo conseguir la clave (5 minutos)</summary><ol class="ia-p">
          <li>Entra en <a href="https://platform.claude.com/" target="_blank" rel="noopener">platform.claude.com</a> y crea tu cuenta.</li>
          <li>Pon saldo en <a href="https://platform.claude.com/spending/billing" target="_blank" rel="noopener">Billing</a>. El mínimo son 5 $. Deja apagada la recarga automática y nunca gastarás más de lo que pongas. Si tu plan de Claude es Max, Ultra o Team, lleva saldo mensual incluido: actívalo en claude.ai, en Ajustes y Facturación.</li>
          <li>Crea la clave en <a href="https://platform.claude.com/keys/api-keys" target="_blank" rel="noopener">API keys</a>, con el botón Create key (si te ofrece otras formas de conectar, elige Somewhere else). Cópiala entonces, porque solo se ve una vez, y pégala aquí. No se la mandes a nadie, tampoco por chat.</li></ol></details>
        <div class="fg"><span class="lbl">Calidad</span><div class="mo" role="radiogroup" aria-label="Calidad">${Object.entries(CALIDADES).map(([k, c]) => `<label><input type="radio" name="calidad" value="${k}" ${ia.calidad === k ? 'checked' : ''}><span><b>${c.n}</b><small>${c.d}</small></span><b class="mo-v muted">${c.idea}</b></label>`).join('')}</div><span class="hint">Es un cálculo por idea completa. El gasto de verdad sale al terminar.</span></div>
        <div class="fg"><label for="ia-tope">Avisarme si voy a pasar de esto al mes</label><div class="money-in"><input class="field" id="ia-tope" inputmode="decimal" autocomplete="off" value="${esc(String(ia.tope || '').replace('.', ','))}"><span>$</span></div><span class="err"></span></div>
        <div class="form-alert"></div>
      </form>
      <div class="modal-f">${hay ? '<button class="btn ghost" type="button" data-quita>Quitar la clave</button>' : id ? '<button class="btn ghost" type="button" data-man>Mejor gratis, con mi Claude</button>' : ''}<button class="btn primary" type="button" data-save>${ICON.check}Guardar</button></div>`, { cls: 'narrow' });
    const err = (sel, t) => { const g = m.querySelector(sel).closest('.fg'); g.classList.toggle('bad', !!t); g.querySelector('.err').textContent = t || ''; };
    m.querySelector('[data-man]')?.addEventListener('click', () => { closeLayer(); abreManual(id); });
    m.querySelector('[data-quita]')?.addEventListener('click', async () => {
      closeLayer(); pon('ajustes', 'ia', { calidad: ia.calidad, tope: ia.tope, clave: '', actualizado_en: new Date().toISOString() }); render();
      savedToast(await Sync.flush(), 'Clave quitada'); 
    });
    const guarda = async () => {
      const nueva = m.querySelector('#ia-clave').value.trim(), clave = nueva || ia.clave, tope = parseMoney(m.querySelector('#ia-tope').value), calidad = m.querySelector('[name="calidad"]:checked').value;
      err('#ia-clave', !clave ? 'Pega la clave' : nueva && !claveOk(nueva) ? 'La clave empieza por sk-ant- y es más larga. Cópiala entera.' : ''); err('#ia-tope', tope !== null && isNaN(tope) ? 'Cantidad no válida' : '');
      if (m.querySelector('.fg.bad')) return;
      const b = m.querySelector('[data-save]'), al = m.querySelector('.form-alert'), h = b.innerHTML;
      b.disabled = true; b.innerHTML = '<span class="spin"></span> Comprobando…'; al.innerHTML = '';
      const mal = await A.compruebaClave(clave, calidad, CFG.claude);
      if (mal) { b.disabled = false; b.innerHTML = h; al.innerHTML = `<div class="alert r">${ICON.info}<p>${esc(mal)}</p></div>`; return; }
      closeLayer(); pon('ajustes', 'ia', { clave, calidad, tope: tope || 0, actualizado_en: new Date().toISOString() }); render();
      savedToast(await Sync.flush(), hay ? 'Ajustes guardados' : 'Clave comprobada, guardada');
    };
    m.querySelector('[data-save]').addEventListener('click', guarda);
    m.querySelector('form').addEventListener('submit', e => { e.preventDefault(); guarda(); });
  }

  /* ---------- Acciones ---------- */
  function abre(id) { if (!ideaDe(id)) return; if (F.idea !== id) { try { history.pushState({ idea: id }, ''); } catch { /* en un marco puede no dejar */ } } F.idea = id; if (S.tab === 'div') S.mounted = null; render(); window.scrollTo({ top: 0 }); }
  function vuelve() { if (!F.idea) return; F.idea = null; if (S.tab === 'div') S.mounted = null; render(); window.scrollTo({ top: 0 }); }
  window.addEventListener('popstate', () => { if (S.ready && F.idea) vuelve(); });
  const ponPaso = (p, cambios) => Sync.write('pasos', p.id, { ...limpio(p), ...cambios, actualizado_en: new Date().toISOString() });
  function borraPasos(l) { l.forEach(p => Sync.write('pasos', p.id, null)); rebuild(); render(); }

  function accion(e) {
    const b = e.target.closest('[data-iv]'); if (!b) return;
    const { iv, id: pid, r, v, t } = b.dataset, id = F.idea, p = pid && S.paso.find(x => x.id === pid);
    ({
      nueva: () => formIdea(), abrir: () => abre(pid), volver: vuelve, editar: () => formIdea(ideaDe(id)), ajustes: () => abreAjustes(id),
      modo: () => { F.modo = v; try { localStorage.setItem('almantec-cn-esquema', v); } catch { /* nada */ } render(); },
      trabajar: async () => { if (punto(id) === 'nuevo' || await confirmBox({ title: 'Volver a investigar desde cero', body: '<p style="margin:0">El experto reparte otra vez y los cinco hacen informes nuevos, teniendo en cuenta lo que ya hay en el esquema. Los pasos que has añadido se quedan; los propuestos sin añadir se cambian por otros.</p>', ok: 'Volver a investigar' })) trabajar(id); },
      seguir: () => trabajar(id, { seguir: true }), final: () => trabajar(id, { final: true }), parar: () => parar(id), agente: () => abreAgente(id, r),
      paso: () => formPaso(pid), hecho: () => { if (p) { ponPaso(p, { hecho: p.hecho ? 0 : 1 }); rebuild(); render(); } },
      acepta: () => { if (p) { ponPaso(p, { propuesta: 0 }); rebuild(); render(); } }, quita: () => { if (p) borraPasos([p]); },
      aceptatodo: () => { const l = propuestos(id); l.forEach(x => ponPaso(x, { propuesta: 0 })); rebuild(); render(); toast(plural(l.length, 'paso añadido', 'pasos añadidos') + ' al esquema'); },
      quitatodo: () => borraPasos(propuestos(id)),
      diario: () => alDiario(t, null, ideaDe(id)?.nombre), ejemplo: () => { const c = $('[data-campo="charla"]'); if (c) { c.value = t; c.focus(); } },
    })[iv]?.();
  }
  async function envia(e) {
    const f = e.target.closest('[data-iv-form]'); if (!f) return;
    e.preventDefault();
    const inp = f.querySelector('input'), t = inp.value.trim(), id = F.idea; if (!t || !id) return;
    if (f.dataset.ivForm === 'pregunta') { const q = t; inp.value = ''; if (!await pregunta(id, q)) { const c = $('[data-campo="charla"]'); if (c && !c.value) c.value = q; } return; }
    inp.value = '';
    const ahora = new Date().toISOString(), l = firmes(id);
    pon('pasos', uuid(), { idea: id, rama: f.dataset.r || 'marcha', fase: f.dataset.f || l.filter(p => p.rama === f.dataset.r).at(-1)?.fase || 'validar', texto: t.slice(0, 160), orden: Math.max(0, ...pasosDe(id).map(p => p.orden || 0)) + 1, hecho: 0, creado_en: ahora, actualizado_en: ahora });
    render();
  }

  /* ---------- Vista ---------- */
  // Cambia el contenido solo si es distinto, y no pierde lo que se esté escribiendo.
  function pinHtml(el, html) {
    if (el._h === html) return;
    const act = document.activeElement?.dataset?.campo, sel = act ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
    const vals = $$('[data-campo]', el).filter(i => i.value).map(i => [i.dataset.campo, i.value]), y = $('.ch-l', el)?.scrollTop;
    el.innerHTML = html; el._h = html;
    vals.forEach(([k, v]) => { const i = $(`[data-campo="${k}"]`, el); if (i) i.value = v; });
    if (y) $('.ch-l', el).scrollTop = y;
    const i = act && $(`[data-campo="${act}"]`, el); if (i) { i.focus({ preventScroll: true }); try { i.setSelectionRange(...sel); } catch { /* nada */ } }
  }
  const view = {
    title: () => ideaDe(F.idea)?.nombre || 'Diversificación',
    cover: () => {
      document.documentElement.toggleAttribute('data-detalle', !!F.idea);
      if (F.idea) { const p = firmes(F.idea), h = p.filter(x => x.hecho).length; return p.length ? coverNum(String(h), `de ${plural(p.length, 'paso hecho', 'pasos hechos')}`, p.find(x => !x.hecho) ? '' : 'Esquema completo', h) : ''; }
      const n = S.idea.filter(i => i.estado !== 'pausa').length, m = S.idea.filter(i => i.estado === 'marcha').length;
      return coverNum(String(n), n === 1 ? 'idea' : 'ideas', m ? `${m} en marcha` : n ? 'Ninguna en marcha todavía' : 'Apunta la primera', n);
    },
    scene: () => F.idea ? escenaIdea(ideaDe(F.idea)) : escenaLista(),
    shell: () => '<div id="dvA" class="dvc"></div><div id="dvB" class="dvc"></div>',
    bind(root) { root.addEventListener('click', accion); root.addEventListener('submit', envia); },
    update(root) {
      const i = ideaDe(F.idea);
      pinHtml($('#dvA', root), i ? esquemaHtml(i) : listaHtml()); pinHtml($('#dvB', root), i ? abajoHtml(i) : '');
      if (i) pinta(i.id);
    },
  };
  $('header.top').addEventListener('click', accion);

  /* ---------- Copias de seguridad ---------- */
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const exporta = () => Object.fromEntries(COL.map(c => [c, Object.entries(Sync.docs).filter(([k, v]) => k.startsWith(c + '/') && !v.x && v.d).map(([k, v]) => ({ id: k.slice(c.length + 1), ...v.d }))]));
  // Devuelve [[col, id, datos]] con lo que se puede restaurar, o null si la copia es de antes de Diversificación.
  function revisa(o, errs) {
    if (!o || typeof o !== 'object') return null;
    const l = [], ids = new Set(), S0 = (v, n) => v == null || typeof v === 'string' && v.length <= n;
    for (const c of COL) for (const x of Array.isArray(o[c]) ? o[c] : []) {
      const { id, _t, ...d } = x || {}, [a, k] = String(id || '').split('.');
      const ok = UUID.test(a) && (c === 'ideas' ? typeof d.nombre === 'string' && d.nombre.trim() && S0(d.nombre, 200) && S0(d.descripcion, 5000) && (d.estado in ESTADOS)
        : c === 'pasos' ? UUID.test(d.idea || '') && typeof d.texto === 'string' && d.texto.trim() && S0(d.texto, 1000) && RAMAS[d.rama] && FASES[d.fase]
        : c === 'informes' ? RAMAS[k] && S0(d.texto, 20000) : ids.has(a));
      if (!ok) { errs.push(c === 'ideas' ? `La idea «${String(d.nombre || 'sin nombre').slice(0, 40)}» tiene datos incompletos.` : c === 'pasos' ? `El paso «${String(d.texto || 'sin texto').slice(0, 40)}» tiene datos incompletos.` : 'Un informe o equipo de Diversificación tiene datos incompletos.'); continue; }
      if (c === 'ideas') ids.add(id);
      if (c === 'equipos') { const s = d.sintesis && A.limpiaFinal(d.sintesis), t = A.limpiaReparto({ experto: d.experto, equipo: d.tareas }); if (s) delete s.pasos; Object.assign(d, { sintesis: s || null, experto: t.experto, tareas: Object.fromEntries(RK.map(r => [r, { ...t.tareas[r], ...(d.tareas?.[r]?.fijada ? { fijada: 1 } : {}) }])), estado: d.estado === 'listo' && s ? 'listo' : d.estado ? 'amedias' : null }); }
      if (c === 'informes') d.fuentes = A.limpiaFuentes(d.fuentes);
      if (c === 'charlas') d.mensajes = (Array.isArray(d.mensajes) ? d.mensajes : []).filter(m => typeof m?.q === 'string' && typeof m?.a === 'string').slice(-12);
      l.push([c, id, d]);
    }
    return l;
  }
  const igual = (a, b) => { const n = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]])); return n(a) === n(b); };
  /** Lo que cambiaría. quitar = también lo que hay ahora y no está en la copia. */
  function compara(l) {
    const cur = k => { const v = Sync.docs[k]; return v && !v.x ? v.d : null; }, keep = new Set(l.map(([c, id]) => c + '/' + id));
    const nueva = l.filter(([c, id, d]) => { const x = cur(c + '/' + id); return !x || !igual(x, d); });
    const sobra = Object.entries(Sync.docs).filter(([k, v]) => !v.x && COL.includes(k.split('/')[0]) && !keep.has(k)).map(([k]) => [k.slice(0, k.indexOf('/')), k.slice(k.indexOf('/') + 1)]);
    const n = (x, c) => x.filter(y => y[0] === c).length;
    return { nueva, sobra, ideas: n(l, 'ideas'), sobranIdeas: n(sobra, 'ideas'), cambianIdeas: new Set(nueva.map(([c, id, d]) => c === 'pasos' ? d.idea : id.split('.')[0])).size };
  }

  return { view, reune, exporta, revisa, compara, abreAjustes: () => abreAjustes(F.idea), nueva: () => formIdea(), vivos, trabajar };
};
})();
