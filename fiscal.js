/* Almantec · Apartado Fiscal y Hacienda
   Qué hay que presentar, cuándo, qué falta por meter y cuánto conviene apartar. Las fechas, los modelos y las cuentas
   están en impuestos.js; aquí solo hay pantallas y formularios.
   Todo se guarda como el resto de la app, registro a registro en el mismo archivo cifrado:
     facturas/<id>          facturas de gasto, y ventas que no salen en Reparaciones ni en Móviles
     presentaciones/<id>    cada modelo ya presentado, p. ej. 2026-4T-303: fecha, resultado e importe
     movfis/<móvil>         a quién se le compró cada móvil (el móvil en sí no se toca)
     repasos/<trimestre>    lo que se marca a mano en «Qué falta por meter»
     ajustes/fiscal         cómo está dada de alta la tienda */
(() => {
'use strict';
const I = window.Impuestos;
const { MODELOS, CAT, TIPO, cents } = I;

window.Fiscal = app => {
  const { S, Sync, $, $$, esc, ICON, toast, openLayer, closeLayer, confirmBox, coverNum, render, rebuild, uuid, todayISO, fmtDate, textField, moneyField, segHtml, parseMoney,
    fgErr, formMeta, submitForm, savedToast, openCalForm, validDate, eur, csvNum, saveCsv, download, showTab, derived, big, emptyBox, stamp } = app;

  const COL = ['facturas', 'presentaciones', 'movfis', 'repasos'], KEY = 'ajustes/fiscal';
  const RES = { pagar: ['A pagar', 't-o'], compensar: ['A compensar', 't-b'], devolver: ['Me lo devuelven', 't-g'], cero: ['Salió cero', 't-n'], notoca: ['No me tocaba', 't-n'] };
  const ORIGEN = { particular: ['A un particular', 't-n'], proveedor: ['A un proveedor, con IVA', 't-n'], rebu: ['A una tienda, como usado', 't-n'] };
  const VISTAS = [['ahora', 'Lo que toca'], ['facturas', 'Facturas y gastos'], ['calendario', 'Calendario'], ['modelos', 'Qué meter en cada modelo'], ['guia', 'Guía y dudas']];
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], DIA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const F = S.fisF = { v: 'ahora', q: null, y: null, cat: '', todos: false };
  let H = {}, perfil = { ...I.PERFIL }, guardado = false, desde = todayISO();
  Object.assign(S, { fac: [], fiscal: null });

  const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`, may = s => s[0].toUpperCase() + s.slice(1);
  const partes = s => s.split('-').map(Number), corta = s => { const [, m, d] = partes(s); return `${d} de ${MES[m - 1]}`; };
  const larga = s => { const [y, m, d] = partes(s); return `${DIA[new Date(y, m - 1, d).getDay()]}, ${d} de ${MES[m - 1]} de ${y}`; };
  const lista = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l.at(-1) : l[0] || '';
  const pon = (c, id, d) => { Sync.write(c, id, d); rebuild(); };
  const deQ = q => ({ ej: +q.slice(0, 4), t: +q[5] }), aQ = ({ ej, t }) => `${ej}-${t}T`, mueveQ = (q, n) => { const { ej, t } = deQ(q), k = ej * 4 + t - 1 + n; return `${Math.floor(k / 4)}-${k % 4 + 1}T`; };

  /* ---------- Datos ---------- */
  const SN = v => v === 1 || v === 0 ? v : null, uno = (v, l, x) => l.includes(v) ? v : x;
  const limpiaPerfil = d => ({ forma: uno(d?.forma, ['autonomo', 'sociedad'], 'autonomo'), irpf: uno(d?.irpf, ['directa', 'modulos', 'nose'], 'nose'), nuevos: uno(d?.nuevos, ['recargo', 'general', 'nose'], 'nose'), local: SN(d?.local), gente: SN(d?.gente), ue: SN(d?.ue), isp: SN(d?.isp), gestoria: SN(d?.gestoria), anual: d?.anual === 1 ? 1 : 0 });
  function reune(docs) {
    H = { hechos: {}, origen: {}, marcas: {} }; const fac = []; let p = null;
    for (const [k, v] of Object.entries(docs)) {
      if (v.x || !v.d) continue;
      const i = k.indexOf('/'), c = k.slice(0, i), id = k.slice(i + 1);
      if (c === 'facturas') fac.push({ ...v.d, id, _t: v.t }); else if (c === 'presentaciones') H.hechos[id] = v.d; else if (c === 'movfis') H.origen[id] = v.d.origen; else if (c === 'repasos') H.marcas[id] = v.d; else if (k === KEY) p = v.d;
    }
    S.fac = fac.sort((a, b) => a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : (a.creado_en || '') < (b.creado_en || '') ? 1 : -1);
    guardado = !!p; perfil = limpiaPerfil(p); desde = p && validDate(p.desde) ? p.desde : todayISO(); S.fiscal = p ? { ...perfil, desde } : null;
    H.pistas = I.pistas(S.fac, perfil); H.cal = {}; H.tri = {};
  }
  const delAño = y => H.cal[y] ??= I.plazos(perfil, y, H.pistas), est = x => x.tipo === 'cargo' ? x.fecha < todayISO() ? 'cargado' : 'futuro' : I.estado(x, H.hechos, todayISO(), desde);
  const deVarios = (a, b) => { const l = []; for (let y = a; y <= b; y++) l.push(...delAño(y)); return l; };
  const falta = x => ['urge', 'abierto', 'futuro'].includes(est(x));
  function tri(q) { const ops = derived().ops; if (H.ops !== ops) { H.ops = ops; H.tri = {}; } return H.tri[q] ??= I.trimestre({ ops, facturas: S.fac, origen: H.origen, perfil, hechos: H.hechos, ...deQ(q) }); }
  const repaso = q => I.repaso({ reps: S.rep, movs: S.mov, ops: derived().ops, facturas: S.fac, origen: H.origen, perfil, marcas: H.marcas[q] || {}, hoy: todayISO(), eur, ...deQ(q) });
  /** La próxima fecha con algo que toca seguro, lo que va ese día, lo que hay antes por si acaso y lo que se ha pasado. */
  function proximo() {
    const y = +todayISO().slice(0, 4), l = deVarios(y - 1, y + 1), sig = l.find(x => x.tipo === 'si' && falta(x)), f = sig?.fecha;
    const f2 = l.find(x => x.fecha > f && x.tipo === 'si' && falta(x))?.fecha;
    return { fecha: f, luego: f2 ? l.filter(x => x.fecha === f2 && x.tipo !== 'opcion') : [], fecha2: f2, dia: l.filter(x => x.fecha === f && x.tipo !== 'opcion'), antes: l.filter(x => falta(x) && (x.tipo === 'quiza' && x.fecha < f || x.tipo === 'opcion' && x.fecha <= f)), tarde: l.filter(x => est(x) === 'tarde') };
  }
  // El trimestre que toca preparar: el de la próxima fecha, o el que está en marcha.
  const trimestreActual = () => { const x = proximo().dia.find(d => /T$/.test(d.per)); return x ? `${x.ej}-${x.per}` : aQ(I.triDe(todayISO())); };
  const q = () => F.q || trimestreActual(), año = () => F.y || +(proximo().fecha || todayISO()).slice(0, 4);
  /** Lo que saldría en un modelo según lo apuntado, en céntimos, o null si no se puede saber. */
  function importe(x) {
    if (!/T$/.test(x.per) || I.rango(x.ej, +x.per[0])[0] > todayISO()) return null; // trimestre sin empezar: nada que calcular
    const t = tri(`${x.ej}-${x.per}`);
    return { 303: t.iva?.resultado, 130: t.irpf?.resultado, 111: t.r111.cuota || null, 115: t.r115.cuota || null, 309: t.r309.cuota || null }[x.k] ?? null;
  }
  const aprox = c => c == null ? '' : c < 0 ? `${eur(-c)} a tu favor` : eur(c);

  /* ---------- Portada: los próximos doce meses ---------- */
  const LABEL = { hecho: 'Presentado', notoca: 'No tocaba', antes: 'Antes de usar esto', tarde: 'Se ha pasado', pasado: 'Ya pasó', urge: 'Quedan pocos días', abierto: 'Ya se puede', futuro: 'Más adelante', cargado: 'Ya cobrado' };
  const CLASE = { hecho: 't-g', notoca: 't-n', antes: 't-n', tarde: 't-r', pasado: 't-n', urge: 't-o', abierto: 't-f', futuro: 't-n', cargado: 't-g' };
  const porDia = l => { const m = new Map(); l.forEach(x => m.set(x.fecha, [...(m.get(x.fecha) || []), x])); return [...m]; };
  const claseDia = l => { const e = l.map(est); return e.includes('tarde') ? 'tarde' : l.every((x, i) => ['hecho', 'notoca', 'cargado'].includes(e[i])) ? 'hecho' : !l.some(x => x.tipo === 'si' || x.tipo === 'cargo') ? 'quiza' : e.includes('urge') ? 'urge' : 'toca'; };
  function escena() {
    const hoy = todayISO(), [y, m] = partes(hoy), todo = porDia(deVarios(y, y + 1)), sig = proximo().fecha;
    const cel = Array.from({ length: 12 }, (_, i) => { const k = y * 12 + m - 1 + i, ms = `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`; return [ms, todo.filter(([f]) => f.startsWith(ms) && f >= hoy)]; });
    return `<ol class="fm" aria-label="Fechas de los próximos doce meses">${cel.map(([ms, l], i) => `<li class="${l.length ? '' : 'nada'}" style="--i:${i}"><span class="fm-m">${may(MES[+ms.slice(5) - 1].slice(0, 3))}${i === 0 || ms.endsWith('-01') ? `<small>${ms.slice(0, 4)}</small>` : ''}</span>${l.map(([f, x]) => `<button type="button" class="fm-d ${claseDia(x)}${f === sig ? ' sig' : ''}" data-fv="dia" data-d="${f}" aria-label="${esc(larga(f))}: ${esc(lista(x.map(z => z.num)))}"><b>${+f.slice(8)}</b><span>${[...new Set(x.map(z => z.num))].map(n => `<i>${esc(n)}</i>`).join('')}</span></button>`).join('')}</li>`).join('')}</ol>
      <p class="fm-l"><span><i class="toca"></i>Toca</span>${todo.some(([f, x]) => f >= hoy && claseDia(x) === 'urge') ? '<span><i class="urge"></i>Quedan pocos días</span>' : ''}<span><i class="quiza"></i>Solo si se da el caso</span><span><i class="hecho"></i>Presentado</span><span><i class="tarde"></i>Se ha pasado</span></p>`;
  }

  /* ---------- Lo que toca ---------- */
  const numEl = x => `<span class="fs-num${/^\d+$/.test(x.num) ? '' : ' txt'}">${esc(x.num)}</span>`;
  const deQue = x => x.per === 'O' ? 'Voluntario' : /P$/.test(x.per) ? `${x.per[0]}.º pago de ${x.ej}` : may(I.nombrePeriodo(x.ej, x.per));
  function botones(x, grande) {
    const e = est(x), h = H.hechos[x.id];
    if (x.tipo === 'cargo') return `<span class="pill ${CLASE[e]}">${e === 'cargado' ? 'Ya cobrado' : 'Se cobra solo'}</span>`;
    if (h) return `<button type="button" class="pill ${RES[h.resultado]?.[1] === 't-n' ? 't-n' : 't-g'} fs-h" data-fv="presenta" data-id="${esc(x.id)}">${h.resultado === 'notoca' ? 'No tocaba' : `${ICON.check}Presentado${cents(h.importe) ? ` · ${eur(cents(h.importe))}` : ''}`}</button>`;
    return `${x.tipo === 'quiza' && !['antes', 'pasado'].includes(e) ? `<button type="button" class="btn sm ghost" data-fv="notoca" data-id="${esc(x.id)}">No me toca</button>` : ''}<button type="button" class="btn sm${grande ? ' primary' : ''}" data-fv="presenta" data-id="${esc(x.id)}">${ICON.check}${x.tipo === 'opcion' ? 'Ya lo he hecho' : 'Marcar presentado'}</button>`;
  }
  function filaModelo(x, grande) {
    const c = importe(x), h = H.hechos[x.id];
    return `<li class="fs-mo ${x.tipo} e-${est(x)}">${numEl(x)}<button type="button" class="fs-mt" data-fv="modelo" data-k="${esc(x.k)}" data-q="${/T$/.test(x.per) ? `${x.ej}-${x.per}` : ''}"><b>${esc(MODELOS[x.k].n)}</b><small>${esc(x.porque || deQue(x))}</small></button>${!h && c != null ? `<span class="fs-est"><small>${c < 0 ? 'A tu favor' : 'Saldría'}</small><b>${eur(Math.abs(c))}</b></span>` : ''}<span class="fs-mb">${botones(x, grande)}</span></li>`;
  }
  function faltaHtml(k) {
    const l = repaso(k), n = l.filter(x => x.ok).length, { ej, t } = deQ(k), mal = l.filter(x => !x.ok), bien = l.filter(x => x.ok);
    const fila = x => `<li class="fs-f ${x.ok ? 'ok' : ''}">${x.a === 'marca' ? `<button type="button" class="fs-ck" data-fv="marca" data-k="${x.k.slice(2)}" data-q="${k}" aria-pressed="${x.ok}" aria-label="${esc(x.t)}">${ICON.check}</button>` : `<span class="fs-ck" aria-hidden="true">${ICON.check}</span>`}<div><b>${esc(x.t)}</b><small>${esc(x.d)}</small></div>${x.a && x.a !== 'marca' ? `<button type="button" class="btn sm" data-fv="ir" data-a="${esc(x.a)}" data-q="${k}">${x.a.startsWith('f:') ? 'Añadir' : x.a === 'moviles' ? 'Clasificar' : 'Verlas'}</button>` : ''}</li>`;
    return `<section class="fs-falta"><div class="fs-fh"><div><h2>Qué falta por meter</h2><p>${may(I.nombrePeriodo(ej, t + 'T'))}</p></div><b class="fs-nd">${n}<small>de ${l.length}</small></b></div>
      <div class="fs-pb" role="img" aria-label="${n} de ${l.length} puntos listos">${l.map((x, i) => `<i class="${i < n ? 'on' : ''}" style="--i:${i}"></i>`).join('')}</div>
      <ul>${[...mal, ...bien].map(fila).join('')}</ul></section>`;
  }
  function ahoraHtml() {
    const { fecha, dia, antes, tarde, luego, fecha2 } = proximo(), k = trimestreActual();
    if (!fecha) return `<section class="fs-prox">${emptyBox('Todo presentado', 'No queda nada pendiente en los próximos meses.')}</section>`;
    const x0 = dia[0], ab = dia.map(x => x.abre).sort()[0], hoy = todayISO(), bancos = [...new Set(dia.map(x => x.banco).filter(Boolean))];
    return `${tarde.length ? `<section class="fs-tarde">${ICON.info}<div><h2>${tarde.length === 1 ? 'Hay un modelo que se ha pasado de fecha' : `Hay ${tarde.length} modelos que se han pasado de fecha`}</h2><p>Si ya lo presentaste, márcalo. Si no, preséntalo cuanto antes: si lo haces antes de que Hacienda te avise, el recargo es del 1 %, más otro 1 % por cada mes completo de retraso.</p><ul>${tarde.map(x => filaModelo(x)).join('')}</ul></div></section>` : ''}
      <div class="fs-2"><section class="fs-prox"><p class="fs-k">${ab > hoy ? `Se puede presentar desde el ${corta(ab)}` : 'Ya se puede presentar'}</p><h2>${esc(may(larga(fecha)))}</h2>
        <p class="fs-pi">Es el último día.${bancos.length ? ` Si quieres que te lo cobren en el banco, hazlo antes: hasta el ${lista(bancos.map(corta))}.` : ''}${x0.previsto ? ' Fecha prevista: Hacienda aún no ha publicado ese calendario.' : ''}</p>
        <ul class="fs-mos">${dia.map(x => filaModelo(x, true)).join('')}</ul>
        <div class="fs-pa"><button type="button" class="btn" data-fv="diario" data-d="${fecha}">${ICON.cal}Apuntarlo en el Diario</button><button type="button" class="btn" data-fv="ics">${ICON.clock}Avisos para el móvil</button></div>
        ${antes.length ? `<div class="fs-an"><h3>Antes de ese día, solo si te toca</h3><ul>${antes.map(x => `<li><button type="button" class="fs-mt" data-fv="dia" data-d="${x.fecha}"><b>${esc(corta(x.fecha))} · ${esc(x.num)}, ${esc(MODELOS[x.k].n.toLowerCase())}</b><small>${esc(x.porque)}</small></button>${x.tipo === 'quiza' ? `<button type="button" class="btn sm ghost" data-fv="notoca" data-id="${esc(x.id)}">No me toca</button>` : ''}</li>`).join('')}</ul></div>` : ''}
        ${luego.length ? `<div class="fs-an"><h3>Y después, el ${esc(larga(fecha2).replace(/ de \d+$/, ''))}</h3><ul class="fs-mos">${luego.map(x => filaModelo(x)).join('')}</ul></div>` : ''}
      </section>${faltaHtml(k)}</div>
      ${cuentasHtml(q())}`;
  }

  /* ---------- Cuentas del trimestre ---------- */
  function pasoQ(k) { const tope = aQ(I.triDe(todayISO())); return `<div class="fs-q" role="group" aria-label="Trimestre"><button type="button" class="icon-btn sm" data-fv="q" data-n="-1" aria-label="Trimestre anterior">${ICON.left}</button><b>${esc(may(I.nombrePeriodo(deQ(k).ej, k.slice(5))))}</b><button type="button" class="icon-btn sm" data-fv="q" data-n="1" aria-label="Trimestre siguiente" ${k >= tope && k >= trimestreActual() ? 'disabled' : ''}>${ICON.right}</button></div>`; }
  const linea = (t, s, v, c = '') => `<div class="rb ${c}"><span>${t}${s ? `<small>${s}</small>` : ''}</span><b>${v}</b></div>`;
  function cuentasHtml(k) {
    const t = tri(k), c = t.c, { ej } = deQ(k), ventas = c.rep.total + c.usado.total + c.general.total + c.recargo.total + c.duda.total + c.otros.total + c.otrosRec.total;
    const iva = Math.max(0, t.iva?.resultado || 0) + c.r309.cuota, ren = t.irpf?.resultado || 0, ret = c.alquiler.cuota + c.profes.cuota, av = [];
    if (t.modulos) return `<section class="fs-cu"><div class="fs-cuh"><div><h2>Cuánto apartar</h2></div></div><p class="fs-p">En módulos no se paga por lo que vendes, sino por el personal, la luz contratada y los metros del local. Con lo que hay en la app no se puede calcular: pídele a tu gestoría la cuota de cada trimestre y apúntala aquí al presentar cada modelo.</p></section>`;
    if (c.duda.n) av.push(perfil.nuevos === 'nose' && c.duda.ids.some(i => H.origen[i]) ? ['Hay móviles comprados a proveedores y falta saber si vas por recargo de equivalencia. Su IVA no está en esta cuenta.', 'perfil', 'Decirlo'] : [`${c.duda.n === 1 ? '1 móvil vendido' : c.duda.n + ' móviles vendidos'} sin decir a quién se ${c.duda.n === 1 ? 'lo' : 'los'} compraste. Su IVA no está en esta cuenta, así que la cifra real será más alta.`, 'moviles', 'Clasificar']);
    if (!c.nFac) av.push(['No hay ninguna factura de gasto apuntada en este trimestre. Con ellas pagarás menos.', 'nueva', 'Añadir']);
    if (t.irpf?.corto) av.push([`La app tiene datos desde el ${corta(t.irpf.corto)}. El adelanto de la Renta se cuenta desde enero, así que aquí solo está calculado con este trimestre.`]);
    if (perfil.irpf === 'nose' && perfil.forma === 'autonomo') av.push(['La cuenta de la Renta supone que estás en estimación directa. Si estás en módulos, no vale.', 'perfil', 'Decirlo']);
    const seg = [['iva', 'IVA', iva], ['ren', 'Renta', ren], ['ret', 'Retenciones', ret]].filter(x => x[2] > 0), tuyo = Math.max(0, ventas - iva - ren - ret);
    return `<section class="fs-cu"><div class="fs-cuh"><div><h2>Cuánto apartar</h2><p>Estimación con lo que hay apuntado, contando que los precios que pones llevan el IVA dentro. La cifra buena es la de tu gestoría.</p></div>${pasoQ(k)}</div>
      <div class="fs-ap"><b class="fs-g">${big(eur(t.aparta))}</b><p>para Hacienda, de los <b>${eur(ventas)}</b> que han entrado en el trimestre</p></div>
      ${ventas ? `<div class="fs-bar" role="img" aria-label="${esc(seg.map(x => `${x[1]} ${eur(x[2])}`).join(', '))}">${seg.map(([a, , v]) => `<i class="b-${a}" style="flex:${v}"></i>`).join('')}<i class="b-tu" style="flex:${tuyo}"></i></div><p class="fs-ley">${seg.map(([a, n, v]) => `<span><i class="b-${a}"></i>${n} <b>${eur(v)}</b></span>`).join('')}<span><i class="b-tu"></i>El resto, gastos incluidos <b>${eur(tuyo)}</b></span></p>` : ''}
      <div class="fs-3"><div class="fs-re"><h3>${'IVA'}<small>modelo 303</small></h3>
        ${linea('Reparaciones', `21 % incluido en ${eur(c.rep.total)}`, eur(c.rep.cuota))}
        ${c.usado.n ? linea('Móviles usados', `solo sobre lo que ganas: ${eur(c.usado.base + c.usado.cuota)}`, eur(c.usado.cuota)) : ''}
        ${c.general.n ? linea('Móviles nuevos', `21 % incluido en ${eur(c.general.total)}`, eur(c.general.cuota)) : ''}
        ${c.recargo.n || c.otrosRec.n ? linea('Ventas en recargo', `${eur(c.recargo.total + c.otrosRec.total)}. El IVA ya lo pagaste al proveedor`, eur(0)) : ''}
        ${c.otros.n ? linea('Otras ventas', `base ${eur(c.otros.base)}`, eur(c.otros.cuota)) : ''}
        ${linea('IVA de tus facturas', c.prorrata < 100 ? `de los gastos comunes se resta el ${c.prorrata} %` : `${pl(c.nFac, 'factura', 'facturas')}`, `− ${eur(c.ded)}`, 'menos')}
        ${t.iva.usa ? linea('A tu favor del trimestre anterior', '', `− ${eur(t.iva.usa)}`, 'menos') : ''}
        ${linea(t.iva.resultado < 0 ? 'A tu favor' : 'Sale a pagar', '', eur(Math.abs(t.iva.resultado)), 'tot')}</div>
      ${t.irpf ? `<div class="fs-re ren"><h3>Adelanto de la Renta<small>modelo 130</small></h3>
        ${linea('Ingresos', 'sin IVA', eur(t.irpf.ing))}
        ${linea('Gastos', 'piezas, móviles, facturas y cuota', `− ${eur(t.irpf.gas)}`, 'menos')}
        ${linea('Gastos sin factura', `un ${ej === 2026 ? 10 : 5} % que Hacienda deja restar`, `− ${eur(t.irpf.dificil)}`, 'menos')}
        ${linea('Lo que ganas', '', eur(t.irpf.neto))}
        ${linea(`El ${t.irpf.pc} %`, '', eur(t.irpf.cuota))}
        ${deQ(k).t > 1 && !t.irpf.corto ? linea('Ya adelantado este año', 'en los 130 anteriores', `− ${eur(t.irpf.antes)}`, 'menos') : ''}
        ${linea('Sale a pagar', '', eur(t.irpf.resultado), 'tot')}</div>` : ''}
      ${ret || c.r309.cuota ? `<div class="fs-re ret"><h3>Lo que retienes a otros<small>modelos 111 y 115</small></h3>
        ${c.alquiler.n ? linea('Alquiler', `base ${eur(c.alquiler.base)}`, eur(c.alquiler.cuota)) : ''}${c.profes.n ? linea('Profesionales y nóminas', `base ${eur(c.profes.base)}`, eur(c.profes.cuota)) : ''}${c.r309.n ? linea('Compras sin IVA en recargo', 'modelo 309', eur(c.r309.cuota)) : ''}
        ${linea('Sale a pagar', '', eur(ret + c.r309.cuota), 'tot')}</div>` : ''}</div>
      ${av.map(([x, a, b]) => `<div class="fs-av">${ICON.info}<p>${esc(x)}</p>${a ? `<button type="button" class="btn sm" data-fv="ir" data-a="${a}" data-q="${k}">${b}</button>` : ''}</div>`).join('')}</section>`;
  }

  /* ---------- Facturas y gastos ---------- */
  const totalF = f => cents(f.base) + cents(f.cuota) + cents(f.recargo), nomCat = f => f.clase === 'ingreso' ? 'Otra venta' : (CAT[f.categoria] || CAT.otros).n;
  function movilesHtml(k) {
    const r = I.rango(deQ(k).ej, deQ(k).t), vend = S.mov.filter(m => m.estado === 'vendido' && m.fecha_venta >= r[0] && m.fecha_venta <= r[1]), stock = S.mov.filter(m => m.estado !== 'vendido');
    const l = [...vend, ...(F.todos ? stock : [])].sort((a, b) => !!H.origen[a.id] - !!H.origen[b.id]); if (!vend.length && !stock.length) return '';
    const sin = vend.filter(m => !H.origen[m.id]).length;
    return `<section class="fs-mv" id="fsMov"><div class="fs-cuh"><div><h2>¿A quién le compraste cada móvil?</h2><p>De eso depende el IVA. Si fue a un particular, solo pagas por lo que ganas con él.</p></div><b class="fs-nd">${vend.length - sin}<small>de ${vend.length}</small></b></div>
      ${l.length ? `<ul>${l.map(m => `<li class="${H.origen[m.id] ? 'ok' : ''}"><div><b>${esc(m.marca)} ${esc(m.modelo)}</b><small>${m.estado === 'vendido' ? `Vendido el ${corta(m.fecha_venta)} · ` : 'En la tienda · '}te costó ${eur(cents(m.precio_compra))}</small></div><div class="fs-or" role="group" aria-label="A quién se lo compraste">${Object.entries(ORIGEN).map(([o, [n]]) => `<button type="button" data-fv="origen" data-id="${esc(m.id)}" data-o="${o}" aria-pressed="${H.origen[m.id] === o}">${esc(n)}</button>`).join('')}</div></li>`).join('')}</ul>` : '<p class="fs-p">En este trimestre no se ha vendido ningún móvil.</p>'}
      ${stock.length ? `<button type="button" class="btn sm" data-fv="todos">${F.todos ? 'Ver solo los vendidos' : `Ver también los ${stock.length} que tienes en la tienda`}</button>` : ''}</section>`;
  }
  function facturasHtml() {
    const k = q(), r = I.rango(deQ(k).ej, deQ(k).t), l = S.fac.filter(f => f.fecha >= r[0] && f.fecha <= r[1]), g = l.filter(f => f.clase !== 'ingreso'), c = tri(k).c;
    const cats = Object.entries(c.gastos).sort((a, b) => b[1].total - a[1].total), top = cats[0]?.[1].total || 1, sum = g.reduce((s, f) => s + totalF(f), 0), v = F.cat ? l.filter(f => F.cat === 'ingreso' ? f.clase === 'ingreso' : f.clase !== 'ingreso' && f.categoria === F.cat) : l;
    return `<section class="fs-cu"><div class="fs-cuh"><div><h2>Facturas y gastos</h2><p>Todo lo que paga la tienda: proveedores, alquiler, luz, cuota, gestoría…</p></div>${pasoQ(k)}</div>
      <div class="fs-ba"><button type="button" class="btn primary" data-fv="nueva">${ICON.plus}Apuntar factura o gasto</button><button type="button" class="btn" data-fv="venta">${ICON.plus}Otra venta</button>${l.length || c.rep.n || c.usado.n ? `<button type="button" class="btn" data-fv="csv">${ICON.down}Todo el trimestre para la gestoría</button>` : ''}</div>
      ${cats.length ? `<div class="fs-ca">${cats.map(([a, x], i) => `<button type="button" data-fv="cat" data-c="${a}" aria-pressed="${F.cat === a}" style="--w:${Math.max(2, x.total / top * 100).toFixed(1)}%;--i:${i}"><span>${esc(CAT[a].n)}<small>${x.n}</small></span><i></i><b>${eur(x.total)}</b></button>`).join('')}</div>` : ''}
      ${v.length ? `<div class="table-wrap cardify"><table class="fs-t"><thead><tr><th>Fecha</th><th>Proveedor</th><th>Qué es</th><th class="r">Base</th><th class="r">IVA</th><th class="r">Total</th><th class="r"><span class="sr">Acciones</span></th></tr></thead><tbody>${v.map(f => `<tr class="click" data-fv="edita" data-id="${esc(f.id)}"><td class="date" data-label="Fecha">${fmtDate(f.fecha)}</td><td class="c-main"><span class="nm">${esc(f.proveedor || f.concepto || nomCat(f))}</span><span class="sub2">${esc([f.numero && 'N.º ' + f.numero, f.proveedor && f.concepto].filter(Boolean).join(' · '))}</span></td><td class="c-wide" data-label="Qué es"><span class="pill ${f.clase === 'ingreso' ? 't-g' : 't-n'}">${esc(nomCat(f))}</span></td><td class="r" data-label="Base"><span class="amt">${eur(cents(f.base))}</span></td><td class="r" data-label="IVA"><span class="amt${cents(f.cuota) ? '' : ' zero'}">${eur(cents(f.cuota) + cents(f.recargo))}</span></td><td class="r" data-label="Total"><span class="amt">${f.clase === 'ingreso' ? '+ ' : ''}${eur(totalF(f) - cents(f.retencion))}</span></td><td class="c-acts"><div class="acts"><button type="button" class="btn sm ghost" data-fv="repite" data-id="${esc(f.id)}" title="Apuntar otra igual con la fecha del mes siguiente">${ICON.redo}Repetir</button><button type="button" class="icon-btn sm" data-fv="edita" data-id="${esc(f.id)}" aria-label="Editar">${ICON.edit}</button><button type="button" class="icon-btn sm del" data-fv="borra" data-id="${esc(f.id)}" aria-label="Eliminar">${ICON.del}</button></div></td></tr>`).join('')}</tbody></table></div><p class="fs-sum">${pl(g.length, 'gasto', 'gastos')} por <b>${eur(sum)}</b>. IVA que te restas: <b>${eur(c.deducible)}</b></p>`
      : F.cat ? '<p class="fs-p">Nada de ese tipo en este trimestre.</p>' : emptyBox('Ninguna factura en este trimestre', 'Empieza por las de piezas y la cuota de autónomos. Con «Repetir» las que son iguales cada mes se apuntan en un momento.')}</section>
      ${movilesHtml(k)}`;
  }

  /* ---------- Calendario ---------- */
  function calendarioHtml() {
    const y = año(), l = porDia(delAño(y)), min = Math.min(2026, +todayISO().slice(0, 4)), hoy = todayISO(), previsto = y > I.AÑO_OFICIAL;
    return `<section class="fs-cu"><div class="fs-cuh"><div><h2>Todo lo que hay que presentar en ${y}</h2><p>${previsto ? 'Fechas previstas: Hacienda aún no ha publicado el calendario de ese año.' : 'Fechas del calendario oficial de Hacienda. La fecha grande es siempre el último día.'}</p></div><div class="fs-q" role="group" aria-label="Año"><button type="button" class="icon-btn sm" data-fv="y" data-n="-1" aria-label="Año anterior" ${y <= min ? 'disabled' : ''}>${ICON.left}</button><b>${y}</b><button type="button" class="icon-btn sm" data-fv="y" data-n="1" aria-label="Año siguiente" ${y >= +hoy.slice(0, 4) + 2 ? 'disabled' : ''}>${ICON.right}</button></div></div>
      <div class="fs-ba"><button type="button" class="btn" data-fv="ics">${ICON.clock}Avisos para el móvil</button></div>
      <ol class="fs-ca2">${l.map(([f, x]) => { const n = I.dias(hoy, f), b = x.find(z => z.banco)?.banco; return `<li id="d-${f}" class="fs-di ${claseDia(x)}"><div class="fs-fe"><b>${+f.slice(8)}</b><span>${may(MES[+f.slice(5, 7) - 1])}<small>${n === 0 ? 'Hoy' : n > 0 && n < 60 ? `en ${pl(n, 'día', 'días')}` : may(DIA[new Date(f + 'T12:00').getDay()])}</small></span></div><div><ul>${x.map(z => filaModelo(z)).join('')}</ul>${b && n >= 0 ? `<p class="fs-bk">Para que te lo cobren en el banco: hasta el ${corta(b)}</p>` : ''}</div></li>`; }).join('')}</ol></section>`;
  }

  /* ---------- Qué meter en cada modelo ---------- */
  const cas = (n, t, v, c = '') => `<div class="cs ${c}"><i>${n}</i><span>${t}</span><b>${v}</b></div>`;
  function casillas(k, qq) {
    const t = tri(qq), c = t.c, { ej, t: tn } = deQ(qq), e = x => eur(x);
    if (k === '303' && t.iva) { const comp = t.iva; return [cas('07', 'Base al 21 %', e(c.b21)), cas('09', 'IVA de esa base', e(c.c21)), c.ue.n ? cas('10 · 11', 'Compras en la UE: base e IVA', `${e(c.ue.base)} · ${e(c.ue.cuota)}`) : '', c.isp.n ? cas('12 · 13', 'Compras con inversión: base e IVA', `${e(c.isp.base)} · ${e(c.isp.cuota)}`) : '', cas('27', 'Total IVA cobrado', e(c.devengado), 'su'), cas('28 · 29', 'Facturas de gasto: base e IVA', `${e(c.dedBase + c.isp.base)} · ${e(c.ded + (c.isp.ded || 0))}`), c.ue.n ? cas('36 · 37', 'Compras en la UE: base e IVA', `${e(c.ue.base)} · ${e(c.ue.ded || 0)}`) : '', cas('45', 'Total que te restas', e(c.deducible), 'su'), comp.compensar ? cas('110 · 78', 'A tu favor de antes, y lo que usas', `${e(comp.compensar)} · ${e(comp.usa)}`) : '', cas('71', 'Resultado', e(comp.resultado), 'to')].join(''); }
    if (k === '130' && t.irpf) { const r = t.irpf; return [cas('01', `Ingresos ${r.corto ? 'del trimestre' : 'desde el 1 de enero'}`, e(r.ing)), cas('02', `Gastos, con el ${ej === 2026 ? 10 : 5} % sin factura`, e(r.gastos)), cas('03', 'Rendimiento', e(r.neto), 'su'), cas('04', `El ${r.pc} %`, e(r.cuota)), tn > 1 && !r.corto ? cas('05', 'Pagado en los 130 anteriores del año', e(r.antes)) : '', cas('19', 'Resultado', e(r.resultado), 'to')].join(''); }
    if (k === '115') return c.alquiler.n ? cas('', 'Base del alquiler', e(c.alquiler.base)) + cas('', 'Retención a ingresar', e(c.alquiler.cuota), 'to') : '';
    if (k === '111') return c.profes.n ? cas('', 'Base de las facturas y nóminas', e(c.profes.base)) + cas('', 'Retención a ingresar', e(c.profes.cuota), 'to') : '';
    if (k === '309') return c.r309.n ? cas('', 'Base de las compras sin IVA', e(c.r309.base)) + cas('', 'IVA y recargo a ingresar', e(c.r309.cuota), 'to') : '';
    if (k === '349') { const m = {}; S.fac.filter(f => f.tipo === 'ue' && f.clase !== 'ingreso' && aQ(I.triDe(f.fecha)) === qq).forEach(f => { m[f.proveedor] = (m[f.proveedor] || 0) + cents(f.base); }); return Object.entries(m).map(([n, v]) => cas('', esc(n), e(v))).join(''); }
    if (['347', '390', '100'].includes(k)) {
      if (k === '347') { const l = I.terceros(S.fac, ej), si = l.filter(x => x.pasa); return si.map(x => cas('', `${esc(x.nombre)}${x.nif ? '' : '<small>Falta su NIF</small>'}`, e(x.total))).join('') || (l[0] ? cas('', `Con quien más llevas: ${esc(l[0].nombre)}`, e(l[0].total)) : ''); }
      const a = [1, 2, 3, 4].map(n => tri(`${ej}-${n}T`)), s = f => a.reduce((x, y) => x + (f(y) || 0), 0);
      if (k === '390' && t.iva) return cas('', `IVA cobrado en ${ej}`, e(s(x => x.c.devengado))) + cas('', 'IVA de tus facturas', e(s(x => x.c.deducible))) + cas('', 'Diferencia', e(s(x => x.iva.regimen)), 'to');
      if (k === '100' && t.irpf) return cas('', `Ingresos de ${ej}, sin IVA`, e(s(x => x.c.ing))) + cas('', 'Gastos', e(s(x => x.c.gas))) + cas('', 'Diferencia', e(s(x => x.c.ing - x.c.gas)), 'to');
    }
    return '';
  }
  function modelosHtml() {
    const y = +(proximo().fecha || todayISO()).slice(0, 4), l = delAño(y).filter(x => x.tipo !== 'cargo'), ks = [...new Set(l.map(x => x.k))], ord = ['303', '130', '131', '111', '115', '349', '309', '390', '180', '190', '347', '100', '102'], k = q();
    ks.sort((a, b) => (ord.indexOf(a) + 1 || 99) - (ord.indexOf(b) + 1 || 99));
    const no = [['111', 'empleados o profesionales con retención'], ['115', 'alquiler con retención'], ['349', 'compras en la Unión Europea'], ['309', 'móviles comprados sin IVA estando en recargo']].filter(([n]) => !ks.includes(n));
    return `<section class="fs-cu lim"><div class="fs-cuh"><div><h2>Qué hay que meter en cada modelo</h2><p>Con tus cifras ya puestas. Son orientativas: compáralas con las de la gestoría antes de presentar.</p></div>${pasoQ(k)}</div></section>
      <div class="fs-md">${ks.map(m => { const M = MODELOS[m], x = l.filter(z => z.k === m), c = casillas(m, k), T = x[0]; return `<article class="fs-mc" id="m-${m}"><header>${numEl(T)}<div><h3>${esc(M.n)}</h3>${T.tipo !== 'si' ? `<small>${esc(T.porque)}</small>` : ''}</div></header><p>${esc(M.que)}</p>
        <h4>Qué tienes que tener metido</h4><ul>${M.mete.map(z => `<li>${esc(z)}</li>`).join('')}</ul>
        ${c ? `<h4>${['347', '390', '100'].includes(m) ? `Lo que hay apuntado de ${deQ(k).ej}` : `${['303', '130'].includes(m) ? 'Casillas' : 'Lo que hay apuntado'} del ${esc(I.nombrePeriodo(deQ(k).ej, k.slice(5)))}`}</h4><div class="css">${c}</div>` : ''}
        <h4>Cuándo</h4><p class="fs-cd">${x.map(z => `<button type="button" class="chip e-${est(z)}" data-fv="dia" data-d="${z.fecha}">${esc(corta(z.fecha))}</button>`).join('')}</p>
        ${M.cod ? `<a class="btn sm" href="${I.tramite(M.cod)}" target="_blank" rel="noopener">Abrirlo en la web de Hacienda${ICON.right}</a>` : ''}</article>`; }).join('')}</div>
      ${no.length ? `<section class="fs-no"><h3>Modelos que no te salen</h3><p>Has dicho que no tienes ${lista(no.map(([n, t]) => `${esc(t)} (${n})`))}. Si algún día cambia, <button type="button" class="lnk" data-fv="perfil">dilo aquí</button> y aparecerán.</p></section>` : ''}`;
  }

  /* ---------- Guía ---------- */
  function preguntas() {
    const p = perfil, l = [];
    if (p.forma === 'autonomo') l.push('¿Estoy en estimación directa simplificada o en módulos? ¿Me sigue conviniendo en 2027?');
    l.push('Al vender móviles nuevos, fundas y cargadores, ¿estoy en recargo de equivalencia? ¿Lo saben mis proveedores?', 'Los móviles usados que compro a particulares, ¿los declaro como bienes usados, con IVA solo sobre lo que gano? ¿Y si antes de venderlos les cambio la pantalla o la batería?', '¿Tengo que pagar el Impuesto de Transmisiones cuando le compro un móvil a un particular en Castilla-La Mancha?', '¿Me conviene declararme revendedor en el modelo 036 para comprar móviles nuevos sin IVA?');
    if (p.forma === 'autonomo') l.push('¿Me interesa el IVA anual nuevo? Se pide en marzo de 2027.', 'Con las reglas de 2027, ¿puedo dejar de presentar el modelo 130, o pagarlo al 19 %?');
    l.push('Si parte de lo que vendo va por recargo, ¿qué parte del IVA de la luz, el alquiler y la gestoría me puedo restar?', '¿Las facturas y tiques que doy ahora valen? ¿Qué programa necesito para Verifactu?');
    return l;
  }
  function guiaHtml() {
    const li = l => l.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('');
    return `<div class="fs-gu"><section class="fs-cu"><h2>Lo que hay que tener siempre</h2><ul class="fs-li">${li([
        ['Factura o tique de cada venta', 'Con número seguido, fecha, tu NIF y el IVA. En ventas al público el tique vale hasta 3.000 €; si el cliente pide factura completa, hay que dársela.'],
        ['Factura de cada gasto a tu nombre', 'Un tique sin tu NIF no sirve para restar el IVA. Pide siempre factura, también en gasolineras y ferreterías.'],
        ['Contrato de cada móvil que compras a un particular', 'Nombre, DNI, IMEI, precio, fecha y firma. Sin ese papel no puedes pagar IVA solo por lo que ganas.'],
        ['Registro de los móviles usados', 'Un libro aparte con cada compra y cada venta. En la factura pon «régimen especial de los bienes usados», sin separar el IVA.'],
        ['Libros de ventas, de gastos y de bienes de inversión', 'Con el botón «Todo el trimestre para la gestoría» sale un archivo con todas las líneas.'],
        ['Los justificantes de lo presentado', 'Guárdalo todo al menos cuatro años, que es lo que Hacienda puede mirar hacia atrás.']])}</ul></section>
      <section class="fs-cu"><h2>Novedades de 2027</h2><ul class="fs-li">${li([
        ['El modelo 130 baja al 19 %', 'Para quien factura menos de 250.000 € al año. El que se presenta en enero, del 4.º trimestre de 2026, todavía va al 20 %.'],
        ['Hay quien deja de presentar el 130', 'Si en tu última Renta facturaste menos de 85.000 € y te devolvieron todo lo que habías adelantado.'],
        ['IVA una sola vez al año', 'Voluntario, para quien no pasa de 85.000 €. Una declaración en enero y tres recibos en abril, julio y octubre. Para 2027 se pide en marzo.'],
        ['Los gastos sin factura vuelven al 5 %', 'En 2026 se podía restar un 10 %, con un máximo de 3.000 €. En 2027 es un 5 %, con un máximo de 2.000 €.'],
        ['Verifactu se retrasa al 6 de octubre de 2028', 'Muchas webs siguen diciendo julio de 2027. La fecha buena está en la nota de Hacienda.'],
        ['Factura electrónica entre empresas', 'Obligatoria desde el 6 de octubre de 2028 para negocios de hasta 8 millones de euros.']])}</ul>
        <p class="fs-fu"><a href="${I.AEAT}ayuda/calendario-contribuyente/calendario-contribuyente-2027/novedades-ano.html" target="_blank" rel="noopener">Novedades en la web de Hacienda</a><a href="${I.AEAT}iva/sistemas-informaticos-facturacion-verifactu/nota-informativa-ampliacion-plazo-adaptacion-facturacion.html" target="_blank" rel="noopener">Nota sobre Verifactu</a><a href="${I.AEAT}ayuda/calendario-contribuyente/calendario-contribuyente-2027.html" target="_blank" rel="noopener">Calendario oficial de 2027</a></p></section>
      <section class="fs-cu fs-pr"><div class="fs-cuh"><div><h2>Preguntas para tu gestor</h2><p>Lo que esta página no puede saber. Llévaselas en una sola visita.</p></div><button type="button" class="btn primary" data-fv="copia">${ICON.note}Copiar todas</button></div><ol>${preguntas().map(x => `<li>${esc(x)}</li>`).join('')}</ol></section>
      <section class="fs-cu"><h2>Cómo se presenta</h2><ul class="fs-li">${li([
        ['Por internet, en la web de Hacienda', 'Con Cl@ve, certificado digital o DNI electrónico. O lo hace la gestoría con tu autorización.'],
        ['Pagar por el banco', 'Si lo domicilias, presentas unos días antes y te lo cobran el último día del plazo. Es lo más cómodo.'],
        ['Si no puedes pagar', 'Preséntalo igual a su hora y pide pagar a plazos en el mismo momento. No presentarlo sale más caro.'],
        ['Si sale a tu favor', 'En el IVA, lo que sobra se resta en el trimestre siguiente. En el último del año puedes pedir que te lo devuelvan.']])}</ul></section></div>`;
  }

  /* ---------- Perfil ---------- */
  function perfilHtml() {
    if (!guardado) return `<section class="fs-pe nuevo"><div><h2>Dime cómo estás dado de alta</h2><p>Son unas pocas preguntas y casi todas tienen «No lo sé». Con eso salen solo los modelos que te tocan. Mientras tanto te enseño lo de un autónomo normal.</p></div><button type="button" class="btn primary" data-fv="perfil">Contestar</button></section>`;
    const p = perfil, l = [p.forma === 'autonomo' ? 'Autónomo' : 'Sociedad'];
    if (p.forma === 'autonomo') l.push({ directa: 'Estimación directa', modulos: 'Módulos', nose: 'Renta: por saber' }[p.irpf]);
    l.push({ recargo: 'Nuevos con recargo', general: 'Nuevos con IVA normal', nose: 'Recargo: por saber' }[p.nuevos]);
    if (p.local) l.push('Local alquilado'); if (p.gente) l.push('Empleados o profesionales'); if (p.ue) l.push('Compra en la UE'); if (p.isp) l.push('Revendedor'); if (p.gestoria) l.push('Con gestoría'); if (p.anual) l.push('IVA anual');
    return `<section class="fs-pe"><p>${l.map(x => `<span class="${/por saber/.test(x) ? 'du' : ''}">${esc(x)}</span>`).join('')}</p><button type="button" class="btn sm" data-fv="perfil">${ICON.edit}Cambiar</button></section>`;
  }
  const SINO = { si: ['Sí'], no: ['No'], nose: ['No lo sé'] }, deSN = v => v === 1 ? 'si' : v === 0 ? 'no' : 'nose', aSN = v => v === 'si' ? 1 : v === 'no' ? 0 : null;
  const cabeza = t => `<div class="modal-h"><h2>${t}</h2><button class="icon-btn sm" data-close type="button" aria-label="Cerrar">${ICON.x}</button></div>`;
  function formPerfil() {
    const p = perfil, preg = (n, t, map, v, h = '', c = '') => `<div class="fg ${c}"><span class="lbl">${t}</span>${segHtml(n, map, v, [])}${h ? `<span class="hint">${h}</span>` : ''}</div>`;
    const m = openLayer(`${cabeza('Cómo estás dado de alta')}<form class="modal-b fs-fp" novalidate>
      ${preg('forma', '¿Cómo tienes la tienda?', { autonomo: ['Autónomo'], sociedad: ['Sociedad (S. L.)'] }, p.forma)}
      ${preg('irpf', '¿Cómo pagas la Renta de la tienda?', { directa: ['Por lo que ganas'], modulos: ['Módulos'], nose: ['No lo sé'] }, p.irpf, 'Si presentas el modelo 130 es por lo que ganas (estimación directa). Si es el 131, módulos.', 'solo-a')}
      ${preg('nuevos', 'Cuando compras móviles nuevos o fundas, ¿la factura trae un 5,2 % de recargo?', { recargo: ['Sí, IVA y recargo'], general: ['No, solo IVA'], nose: ['No lo sé'] }, p.nuevos, 'Con recargo, esas ventas no se declaran en el IVA. Un autónomo que vende sobre todo a particulares suele ir así.')}
      ${preg('local', '¿Pagas alquiler del local con retención en el recibo?', SINO, guardado ? deSN(p.local) : 'nose')}
      ${preg('gente', '¿Tienes empleados, o el gestor te hace la factura con retención?', SINO, guardado ? deSN(p.gente) : 'nose')}
      ${preg('ue', '¿Compras piezas o móviles a empresas de otros países de la UE, sin IVA?', SINO, deSN(p.ue), 'Por ejemplo, recambios de Alemania u Holanda con factura al 0 %.')}
      ${preg('isp', '¿Algún mayorista de aquí te vende móviles nuevos sin IVA?', SINO, deSN(p.isp))}
      ${preg('gestoria', '¿Te lleva los papeles una gestoría?', SINO, deSN(p.gestoria))}
      ${preg('anual', '¿Has pedido ya el IVA anual nuevo de 2027?', { no: ['No'], si: ['Sí'] }, p.anual ? 'si' : 'no', 'Se pide en marzo. Si no sabes qué es, deja «No».', 'solo-a')}
      </form><div class="modal-f"><button class="btn" data-close type="button">Cancelar</button><button class="btn primary" type="button" data-save>${ICON.check}Guardar</button></div>`);
    const f = m.querySelector('form'), val = n => f.elements[n].value, ve = () => m.querySelectorAll('.solo-a').forEach(x => { x.hidden = val('forma') !== 'autonomo'; });
    f.addEventListener('change', ve); ve();
    const guarda = async () => {
      closeLayer();
      pon('ajustes', 'fiscal', { ...limpiaPerfil({ forma: val('forma'), irpf: val('irpf'), nuevos: val('nuevos'), local: aSN(val('local')), gente: aSN(val('gente')), ue: aSN(val('ue')), isp: aSN(val('isp')), gestoria: aSN(val('gestoria')), anual: val('anual') === 'si' ? 1 : 0 }), desde: guardado ? desde : todayISO(), actualizado_en: new Date().toISOString() });
      render(); savedToast(await Sync.flush(), 'Guardado');
    };
    m.querySelector('[data-save]').addEventListener('click', guarda); f.addEventListener('submit', e => { e.preventDefault(); guarda(); });
  }

  /* ---------- Factura o gasto ---------- */
  const RET = { 0: ['No lleva'], 15: ['15 %'], 7: ['7 %'], 19: ['19 %'] };
  function formFactura(rec, pre = {}) {
    const r = rec || { clase: 'gasto', categoria: 'piezas', fecha: todayISO(), tipo: 'normal', iva: 21, ...pre }, newId = uuid(), ing = r.clase === 'ingreso';
    const cats = ing ? { accesorios: ['Fundas y accesorios'], otros: ['Otra cosa'] } : Object.fromEntries(Object.entries(CAT).filter(([k]) => k !== 'cuota' || perfil.forma === 'autonomo' || r.categoria === 'cuota').map(([k, c]) => [k, [c.n]]));
    const tipos = ing ? { normal: ['Con IVA'], recargo: ['En recargo, no se declara'] } : Object.fromEntries(Object.entries(TIPO).map(([k, n]) => [k, [n]]));
    const prov = [...new Map(S.fac.filter(f => f.proveedor).map(f => [f.proveedor, f])).keys()], ini = rec ? (cents(rec.base) + cents(rec.cuota) + cents(rec.recargo) - cents(rec.retencion)) / 100 : r.total ?? null;
    const m = openLayer(`${cabeza(rec ? 'Editar' : ing ? 'Otra venta' : 'Apuntar factura o gasto')}<form class="modal-b fs-ff" novalidate><div class="form-alert"></div>
      ${ing ? '<p class="hint" style="margin:0">Para lo que no sale en Reparaciones ni en Móviles. Puedes poner el total de un día o de un mes.</p>' : ''}
      <div class="fg"><span class="lbl">Qué es</span>${segHtml('categoria', cats, cats[r.categoria] ? r.categoria : 'otros', [])}</div>
      <div class="grid2">${textField('fecha', ing ? 'Fecha' : 'Fecha de la factura', r.fecha, { type: 'date' })}${ing ? textField('concepto', 'Qué has vendido', r.concepto, { ph: 'Fundas y cargadores de la semana' }) : textField('proveedor', 'A quién', r.proveedor, { ph: 'Nombre del proveedor', list: 'dl-prov' })}
        ${ing ? '' : textField('nif', 'Su NIF', r.nif, { opt: true, ph: 'B12345678' }) + textField('numero', 'Número de factura', r.numero, { opt: true, ph: 'F-2027/001' })}</div>
      <div class="fg" id="fgTipo"><span class="lbl">${ing ? 'Cómo va el IVA' : 'Qué IVA trae'}</span>${segHtml('tipo', tipos, tipos[r.tipo] ? r.tipo : 'normal', [])}<span class="hint" id="hTipo"></span></div>
      <div class="fg" id="fgIva"><span class="lbl">IVA</span>${segHtml('iva', { 21: ['21 %'], 10: ['10 %'], 4: ['4 %'] }, String(r.iva || 21), [])}</div>
      <div class="fg" id="fgRet"><span class="lbl">Retención de IRPF</span>${segHtml('ret', RET, String(r.ret || 0), [])}<span class="hint">Mira si la factura resta un «IRPF» al final. El alquiler suele llevar el 19 % y el gestor el 15 %.</span></div>
      <div class="grid2">${moneyField('importe', 'Importe', ini)}<div class="fg" id="fgCon"><span class="lbl">Ese importe es</span>${segHtml('con', { si: ['El total'], no: ['La base, sin IVA'] }, 'si', [])}</div></div>
      <div class="preview" id="pv"></div>
      ${ing ? '' : textField('concepto', 'Detalle', r.concepto, { opt: true, ph: '10 pantallas de iPhone 12' })}
      <datalist id="dl-prov">${prov.slice(0, 200).map(v => `<option value="${esc(v)}">`).join('')}</datalist></form>
      <div class="modal-f"><span class="meta">${formMeta(rec)}</span>${rec ? `<button class="btn ghost" type="button" data-del>${ICON.del}Eliminar</button>` : ''}<button class="btn" data-close type="button">Cancelar</button><button class="btn primary" type="button" data-save>${ICON.check}Guardar</button></div>`);
    const f = m.querySelector('form'), val = n => (f.elements[n]?.value ?? '').trim(), marca = (n, v) => { const x = f.querySelector(`[name="${n}"][value="${v}"]`); if (x) x.checked = true; }, el = s => m.querySelector(s);
    const PISTA = { recargo: 'La factura separa el IVA y un 5,2 % de «R. E.».', isp: 'La factura llega sin IVA y pone «inversión del sujeto pasivo».', ue: 'Empresa de otro país de la Unión Europea, factura sin IVA.', sin: 'Tiques sin IVA, tasas, seguros…' };
    const tipo = () => !ing && CAT[val('categoria')]?.sinIva ? 'sin' : val('tipo');
    const parte = () => { const i = parseMoney(val('importe')); return i == null || isNaN(i) ? null : I.reparte({ importe: i, con: val('con') !== 'no' || tipo() === 'sin' || ing && tipo() === 'recargo', tipo: ing && tipo() === 'recargo' ? 'sin' : tipo(), iva: val('iva'), ret: el('#fgRet').hidden ? 0 : val('ret') }); };
    const ve = () => {
      const c = val('categoria'), t = tipo(), k = CAT[c] || CAT.otros;
      el('#fgTipo').hidden = !ing && !!k.sinIva; el('#fgIva').hidden = !(t === 'normal' || t === 'recargo' && !ing); el('#fgRet').hidden = ing || !['alquiler', 'gestoria'].includes(c);
      el('#fgCon').hidden = t === 'sin' || t === 'isp' || t === 'ue' || ing && t === 'recargo';
      if (!ing) { const rc = f.querySelector('[name="tipo"][value="recargo"]'); rc.nextElementSibling.hidden = !k.venta && !rc.checked; el('#hTipo').textContent = PISTA[t] || ''; }
      const p = parte(), n = v => p ? eur(v) : '—', extra = p?.recargo ? ['Recargo', p.recargo] : p?.retencion ? ['Retención', -p.retencion] : null;
      el('#pv').innerHTML = `<div><span>${p?.cuota || extra ? 'Base' : 'Sin IVA'}</span><b>${n(p?.base)}</b></div><div><span>IVA</span><b>${n(p?.cuota)}</b></div>${extra ? `<div><span>${extra[0]}</span><b>${eur(extra[1])}</b></div>` : ''}<div><span>Total</span><b>${n(p?.total)}</b></div>`; el('#pv').classList.toggle('p4', !!extra);
    };
    f.addEventListener('input', ve);
    f.addEventListener('change', e => {
      if (!rec && e.target.name === 'categoria' && !ing) { const c = val('categoria'); marca('tipo', CAT[c].venta && perfil.nuevos === 'recargo' ? 'recargo' : 'normal'); marca('ret', c === 'alquiler' && perfil.local ? 19 : 0); }
      // Un proveedor conocido trae su NIF y cómo iba su última factura.
      if (!rec && e.target.name === 'proveedor') { const u = S.fac.find(x => x.proveedor?.toLowerCase() === val('proveedor').toLowerCase() && x.clase !== 'ingreso'); if (u) { if (!val('nif') && u.nif) f.elements.nif.value = u.nif; marca('categoria', u.categoria); marca('tipo', u.tipo); marca('iva', u.iva || 21); marca('ret', u.ret || 0); } }
      ve();
    });
    if (!rec && !pre.tipo && !ing) { const c = r.categoria; if (CAT[c]?.venta && perfil.nuevos === 'recargo') marca('tipo', 'recargo'); if (c === 'alquiler' && perfil.local) marca('ret', 19); }
    ve();
    m.querySelector('[data-del]')?.addEventListener('click', () => { closeLayer(); borraFactura(rec); });
    const guarda = () => {
      let mal = false; const err = (n, t) => { fgErr(f, n, t); if (t) mal = true; }, p = parte(), i = parseMoney(val('importe')), t = tipo();
      err('fecha', validDate(val('fecha')) ? '' : 'Pon una fecha válida'); err('importe', i == null ? 'Escribe el importe' : isNaN(i) || !i ? 'Importe no válido (ej.: 59,90)' : '');
      if (ing) err('concepto', val('concepto') ? '' : 'Di qué has vendido'); else err('proveedor', val('proveedor') || CAT[val('categoria')].sinIva ? '' : 'Escribe a quién se lo has pagado');
      if (mal) { f.querySelector('.fg.bad .field')?.focus(); return; }
      const e = c => c / 100, conIva = t === 'normal' || t === 'recargo' && !ing;
      const v = { clase: ing ? 'ingreso' : 'gasto', categoria: val('categoria'), fecha: val('fecha'), proveedor: ing ? null : val('proveedor').slice(0, 120) || CAT[val('categoria')].n, nif: ing ? null : val('nif').toUpperCase().slice(0, 20) || null, numero: ing ? null : val('numero').slice(0, 60) || null, concepto: val('concepto').slice(0, 200) || null,
        tipo: t, iva: conIva ? +val('iva') : 0, base: e(p.base), cuota: e(p.cuota), recargo: e(p.recargo), ret: p.retencion ? +val('ret') : 0, retencion: e(p.retencion) };
      submitForm({ kind: 'fac', form: f, rec, newId, values: v, after: () => { F.q = aQ(I.triDe(v.fecha)); if (F.cat && F.cat !== v.categoria) F.cat = ''; render(); }, dupCheck: x => { const d = S.fac.find(o => o.clase === x.clase && o.fecha === x.fecha && cents(o.base) === cents(x.base) && (o.proveedor || '') === (x.proveedor || '') && (o.numero || '') === (x.numero || '')); return d ? `Ya hay una de <b>${esc(d.proveedor || d.concepto)}</b> del ${fmtDate(d.fecha)} por ${eur(totalF(d))}.` : ''; } });
    };
    m.querySelector('[data-save]').addEventListener('click', guarda); f.addEventListener('submit', e => { e.preventDefault(); guarda(); });
    f.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('field')) { e.preventDefault(); guarda(); } });
  }
  async function borraFactura(f) {
    if (!await confirmBox({ title: 'Eliminar', body: `<p style="margin:0">Vas a eliminar la de <b>${esc(f.proveedor || f.concepto)}</b> del ${fmtDate(f.fecha)} por ${eur(totalF(f))}. Se borra para todos los dispositivos.</p>`, ok: 'Eliminar', danger: true })) return;
    pon('facturas', f.id, null); render(); savedToast(await Sync.flush(), 'Eliminada');
  }
  function repite(f) {
    const [y, m, d] = partes(f.fecha), k = y * 12 + m, ym = `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`, fin = new Date(Math.floor(k / 12), k % 12 + 1, 0).getDate();
    const { id, _t, numero, creado_en, actualizado_en, ...x } = f; formFactura(null, { ...x, fecha: `${ym}-${String(Math.min(d, fin)).padStart(2, '0')}`, total: (totalF(f) - cents(f.retencion)) / 100 });
  }

  /* ---------- Marcar como presentado ---------- */
  const buscaPlazo = id => { const y = +id.slice(0, 4); return deVarios(y, y + 1).find(x => x.id === id); };
  function formPresenta(id) {
    const x = buscaPlazo(id); if (!x) return;
    const h = H.hechos[id], M = MODELOS[x.k], sinDinero = !['303', '130', '131', '111', '115', '309', '100', '102', '200', '202'].includes(x.k), c = h ? null : importe(x);
    const res = h?.resultado || (sinDinero ? 'cero' : c < 0 ? 'compensar' : c === 0 ? 'cero' : 'pagar'), map = sinDinero ? { cero: ['Presentado'], notoca: RES.notoca } : RES;
    const m = openLayer(`${cabeza(`${esc(x.num)} · ${esc(M.n)}`)}<form class="modal-b" novalidate><div class="form-alert"></div><p class="hint" style="margin:0">${esc(deQue(x))}. Último día: ${esc(larga(x.fecha))}.</p>
      <div class="fg"><span class="lbl">${sinDinero ? 'Cómo queda' : 'Cómo salió'}</span>${segHtml('resultado', map, map[res] ? res : 'cero', [])}</div>
      <div class="grid2">${textField('fecha', 'Cuándo se presentó', h?.fecha || todayISO(), { type: 'date' })}<div id="fgImp">${moneyField('importe', 'Importe', h?.importe ?? (c > 0 ? c / 100 : c < 0 ? -c / 100 : null))}</div></div>
      ${c != null && !h ? '<p class="hint" style="margin:0">El importe es el que calcula la app. Pon el que salga de verdad en el justificante.</p>' : ''}
      ${textField('justificante', 'Número de justificante', h?.justificante, { opt: true, ph: 'Está arriba en el PDF de Hacienda' })}</form>
      <div class="modal-f">${h ? `<button class="btn ghost" type="button" data-del>Quitar la marca</button>` : ''}<button class="btn" data-close type="button">Cancelar</button><button class="btn primary" type="button" data-save>${ICON.check}Guardar</button></div>`, { cls: 'narrow' });
    const f = m.querySelector('form'), val = n => f.elements[n].value.trim(), ve = () => { m.querySelector('#fgImp').hidden = sinDinero || ['cero', 'notoca'].includes(val('resultado')); };
    f.addEventListener('change', ve); ve();
    m.querySelector('[data-del]')?.addEventListener('click', async () => { closeLayer(); pon('presentaciones', id, null); render(); savedToast(await Sync.flush(), 'Marca quitada'); });
    const guarda = async () => {
      const hay = !m.querySelector('#fgImp').hidden, i = parseMoney(val('importe')), d = val('fecha');
      const e1 = validDate(d) ? '' : 'Pon una fecha válida', e2 = hay && (i == null || isNaN(i)) ? 'Escribe el importe' : ''; fgErr(f, 'fecha', e1); fgErr(f, 'importe', e2); if (e1 || e2) return;
      closeLayer(); await marca(id, { fecha: d, resultado: val('resultado'), importe: hay ? i : 0, justificante: val('justificante').slice(0, 60) || null });
    };
    m.querySelector('[data-save]').addEventListener('click', guarda); f.addEventListener('submit', e => { e.preventDefault(); guarda(); });
  }
  async function marca(id, d) {
    const x = buscaPlazo(id), now = new Date().toISOString(); pon('presentaciones', id, { modelo: x.k, ejercicio: x.ej, periodo: x.per, ...d, creado_en: H.hechos[id]?.creado_en || now, actualizado_en: now });
    render(); savedToast(await Sync.flush(), d.resultado === 'notoca' ? 'Apuntado: no te toca' : 'Marcado como presentado');
  }

  /* ---------- Avisos y archivos ---------- */
  function avisos() {
    const y = +todayISO().slice(0, 4), l = porDia(deVarios(y, y + 1).filter(x => falta(x) && x.tipo !== 'opcion' && x.fecha <= I.suma(todayISO(), 370))), z = s => s.replace(/-/g, ''), t = s => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
    const corte = s => { const o = []; let x = s; while (new TextEncoder().encode(x).length > 73) { let n = 70; while (new TextEncoder().encode(x.slice(0, n)).length > 72) n--; o.push(x.slice(0, n)); x = ' ' + x.slice(n); } return [...o, x].join('\r\n'); };
    const ev = l.map(([f, x]) => { const n = [...new Set(x.map(w => w.num + (w.tipo === 'quiza' ? ' (si toca)' : '')))]; return ['BEGIN:VEVENT', `UID:almantec-hacienda-${f}@almantec`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART;VALUE=DATE:${z(f)}`, `DTEND;VALUE=DATE:${z(I.suma(f, 1))}`, `SUMMARY:${t(`Hacienda, último día: ${lista(n)}`)}`, `DESCRIPTION:${t(x.map(w => `${w.num}: ${MODELOS[w.k].n}`).join('\n') + (x.find(w => w.banco) ? `\nPara cobrarlo en el banco, hasta el ${corta(x.find(w => w.banco).banco)}` : ''))}`,
      ...[7, 1].flatMap(d => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t(`Hacienda en ${pl(d, 'día', 'días')}: ${lista(n)}`)}`, `TRIGGER:-P${d}DT${d === 7 ? '0H' : '0H'}`, 'END:VALARM']), 'END:VEVENT']; });
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Almantec//Hacienda//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Hacienda', ...ev.flat(), 'END:VCALENDAR'].map(corte).join('\r\n') + '\r\n';
  }
  function csv(k) {
    const { ej, t } = deQ(k), r = I.rango(ej, t), en = f => f >= r[0] && f <= r[1], n = c => csvNum(c / 100), l = [], R = Object.fromEntries(S.rep.map(x => [x.id, x]));
    for (const o of derived().ops.filter(o => en(o.fecha))) {
      const c = o.kind === 'mov' ? I.clase(H.origen[o.id], perfil) : 'rep', m = Math.max(0, o.fact - o.costeBase), b = c === 'usado' ? Math.round(m / 1.21) : c === 'rep' || c === 'general' ? Math.round(o.fact / 1.21) : o.fact, iva = c === 'usado' ? m - b : c === 'rep' || c === 'general' ? o.fact - b : 0;
      l.push([o.fecha, 'Ingreso', { rep: 'Reparación', usado: 'Móvil usado (IVA sobre el margen)', general: 'Móvil nuevo', recargo: 'Móvil nuevo en recargo' }[c] || 'Móvil sin clasificar', '', o.kind === 'rep' ? R[o.id]?.cliente : '', '', [o.titulo, o.desc].filter(Boolean).join(': '), n(b), iva ? '21' : '', n(iva), '', '', n(o.fact), n(o.costes)]);
    }
    for (const f of S.fac.filter(f => en(f.fecha))) l.push([f.fecha, f.clase === 'ingreso' ? 'Ingreso' : 'Gasto', nomCat(f), f.numero, f.proveedor, f.nif, [f.concepto, f.tipo !== 'normal' && f.clase !== 'ingreso' ? TIPO[f.tipo] : ''].filter(Boolean).join('. '), csvNum(f.base), f.iva || '', csvNum(f.cuota), f.recargo ? csvNum(f.recargo) : '', f.retencion ? csvNum(f.retencion) : '', n(totalF(f) - cents(f.retencion)), '']);
    l.sort((a, b) => a[0] < b[0] ? -1 : 1).forEach(x => { x[0] = fmtDate(x[0]); });
    saveCsv(`almantec-hacienda-${ej}-${t}T.csv`, ['Fecha', 'Tipo', 'Qué es', 'N.º factura', 'Cliente o proveedor', 'NIF', 'Detalle', 'Base', '% IVA', 'IVA', 'Recargo', 'Retención', 'Total', 'Coste de la pieza o del móvil'], l);
  }

  /* ---------- Acciones y vista ---------- */
  const irA = (v, id) => { F.v = v; F.cat = ''; if (S.tab !== 'fis') { showTab('fis'); } else render(); requestAnimationFrame(() => { const e = id && document.getElementById(id); if (e) { e.scrollIntoView({ block: 'start', behavior: 'smooth' }); e.classList.add('mira'); setTimeout(() => e.classList.remove('mira'), 1800); } else $('#fsN')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }); };
  function accion(e) {
    const b = e.target.closest('[data-fv]'); if (!b) return;
    const d = b.dataset, f = d.id && S.fac.find(x => x.id === d.id);
    ({
      v: () => { F.v = d.v; if (d.v === 'ahora') F.q = null; render(); }, dia: () => { F.y = +d.d.slice(0, 4); irA('calendario', 'd-' + d.d); }, modelo: () => { if (d.q) F.q = d.q; irA('modelos', 'm-' + d.k); },
      q: () => { F.q = mueveQ(q(), +d.n); render(); }, y: () => { F.y = año() + +d.n; render(); }, perfil: formPerfil, presenta: () => formPresenta(d.id), notoca: () => marca(d.id, { fecha: todayISO(), resultado: 'notoca', importe: 0, justificante: null }),
      nueva: () => nueva(), venta: () => formFactura(null, { clase: 'ingreso', categoria: 'accesorios', fecha: fechaDe(), tipo: perfil.nuevos === 'recargo' ? 'recargo' : 'normal' }), edita: () => f && formFactura(f), repite: () => f && repite(f), borra: () => f && borraFactura(f),
      cat: () => { F.cat = F.cat === d.c ? '' : d.c; render(); }, todos: () => { F.todos = !F.todos; render(); }, csv: () => csv(q()), ics: () => { download('avisos-hacienda.ics', avisos(), 'text/calendar;charset=utf-8'); toast('Descargado. Ábrelo en el móvil y añádelo a tu calendario: avisa 7 días y 1 día antes', 'ok', 6500); },
      origen: async () => { const igual = H.origen[d.id] === d.o; pon('movfis', d.id, igual ? null : { origen: d.o, actualizado_en: new Date().toISOString() }); render(); await Sync.flush(); },
      marca: async () => { const m = H.marcas[d.q] || {}; pon('repasos', d.q, { ...m, [d.k]: m[d.k] ? 0 : 1, actualizado_en: new Date().toISOString() }); render(); await Sync.flush(); },
      ir: () => { if (d.a === 'perfil') return formPerfil(); if (d.a === 'nueva' || d.a.startsWith('f:')) { F.q = d.q; return nueva(d.a.slice(2) in CAT ? d.a.slice(2) : 'piezas'); } if (d.a === 'reparaciones') { Object.assign(S.repF, { q: '', mes: '', estado: '', pago: '' }); return showTab('rep'); } F.q = d.q; irA('facturas', 'fsMov'); },
      diario: () => { const p = proximo(), a = I.suma(d.d, -5), hoy = todayISO(); openCalForm(null, { clase: 'otro', fecha: a > hoy ? a : hoy, tarea: `Presentar ${lista([...new Set(p.dia.filter(x => x.tipo === 'si').map(x => x.num))])} en Hacienda. Último día: ${corta(d.d)}` }); },
      copia: () => { const t = 'Preguntas para el gestor:\n' + preguntas().map((x, i) => `${i + 1}. ${x}`).join('\n'); (navigator.clipboard?.writeText(t) || Promise.reject()).then(() => toast('Copiadas. Pégalas en un WhatsApp o en un correo')).catch(() => toast('No se ha podido copiar. Selecciónalas a mano.', 'err')); },
    })[d.fv]?.();
  }
  // Una factura nueva lleva la fecha de hoy, o la del último día del trimestre que se esté mirando si ya pasó.
  const fechaDe = () => { const r = I.rango(deQ(q()).ej, deQ(q()).t), hoy = todayISO(); return hoy < r[0] || hoy > r[1] ? r[1] < hoy ? r[1] : hoy : hoy; };
  const nueva = (categoria = 'piezas') => formFactura(null, { categoria, fecha: fechaDe() });
  const pinta = (el, h) => { if (el._h !== h) { el.innerHTML = h; el._h = h; } };
  const view = {
    title: () => 'Fiscal y Hacienda',
    cover: () => { const { fecha, dia, tarde } = proximo(); if (!fecha) return ''; const n = I.dias(todayISO(), fecha); return coverNum(String(n), n === 1 ? 'día para presentar' : 'días para presentar', tarde.length ? `${pl(tarde.length, 'modelo pasado', 'modelos pasados')} de fecha` : `${lista([...new Set(dia.filter(x => x.tipo === 'si' && !H.hechos[x.id]).map(x => x.num))])}, el ${corta(fecha)}`, n); },
    scene: escena,
    shell: () => `<div id="fsP" class="dvc"></div><nav class="fs-nav" id="fsN" aria-label="Partes de Hacienda">${VISTAS.map(([k, n]) => `<button type="button" data-fv="v" data-v="${k}">${n}</button>`).join('')}</nav><div id="fsV" class="dvc"></div>`,
    bind(root) { root.addEventListener('click', accion); },
    update(root) {
      pinta($('#fsP', root), perfilHtml());
      $$('#fsN button', root).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === F.v));
      if (root.dataset.fsv !== F.v) { root.dataset.fsv = F.v; const n = $('#fsN', root), b = $('[aria-pressed="true"]', n); if (b && n.scrollWidth > n.clientWidth) n.scrollLeft = b.offsetLeft - n.offsetLeft - (n.clientWidth - b.offsetWidth) / 2; }
      pinta($('#fsV', root), { ahora: ahoraHtml, facturas: facturasHtml, calendario: calendarioHtml, modelos: modelosHtml, guia: guiaHtml }[F.v]());
      $('#fsV', root).dataset.v = F.v;
    },
  };
  $('header.top').addEventListener('click', accion);
  /** Lo que se ve en la pestaña: modelos que hay que presentar en 15 días o menos, o que se han pasado. */
  function aviso() { const y = +todayISO().slice(0, 4), l = deVarios(y - 1, y + 1).filter(x => x.tipo === 'si'), t = l.filter(x => est(x) === 'tarde').length, p = l.filter(x => falta(x) && I.dias(todayISO(), x.fecha) <= 15).length; return { n: t + p, tarde: t }; }

  /* ---------- Copias de seguridad ---------- */
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, viva = k => { const v = Sync.docs[k]; return v && !v.x ? v.d : null; };
  const exporta = () => ({ ...Object.fromEntries(COL.map(c => [c, Object.keys(Sync.docs).filter(k => k.startsWith(c + '/') && viva(k)).map(k => ({ id: k.slice(c.length + 1), ...viva(k) }))])), ...(viva(KEY) ? { perfil: viva(KEY) } : {}) });
  // Devuelve [[colección, id, datos]] con lo que se puede restaurar, o null si la copia es de antes de este apartado.
  function revisa(o, errs) {
    if (!o || typeof o !== 'object') return null;
    const l = [], num = v => v == null || typeof v !== 'object' && !isNaN(Number(v)) && Number(v) >= 0, txt = (v, n) => v == null || typeof v === 'string' && v.length <= n;
    for (const c of COL) for (const x of Array.isArray(o[c]) ? o[c] : []) {
      const { id, _t, ...d } = x || {}, i = String(id || '');
      const ok = c === 'facturas' ? UUID.test(i) && validDate(d.fecha) && ['gasto', 'ingreso'].includes(d.clase) && CAT[d.categoria] && TIPO[d.tipo] && [d.base, d.cuota, d.recargo, d.retencion, d.iva, d.ret].every(num) && [d.proveedor, d.nif, d.numero, d.concepto].every(v => txt(v, 300))
        : c === 'presentaciones' ? /^\d{4}-(\dT|\dP|A|O)-\w{2,10}$/.test(i) && MODELOS[i.split('-')[2]] && RES[d.resultado] && validDate(d.fecha) && num(d.importe) && txt(d.justificante, 100)
        : c === 'movfis' ? UUID.test(i) && ORIGEN[d.origen] : /^\d{4}-[1-4]T$/.test(i);
      if (ok) l.push([c, i, d]); else errs.push(c === 'facturas' ? `La factura de «${String(d.proveedor || d.concepto || 'sin nombre').slice(0, 40)}» tiene datos incompletos.` : 'Un dato de Hacienda está incompleto.');
    }
    if (o.perfil && typeof o.perfil === 'object') l.push(['ajustes', 'fiscal', { ...limpiaPerfil(o.perfil), desde: validDate(o.perfil.desde) ? o.perfil.desde : todayISO(), actualizado_en: String(o.perfil.actualizado_en || '').slice(0, 30) }]);
    return l;
  }
  function compara(l) {
    const plano = o => JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]])), hay = new Set(l.map(([c, i]) => c + '/' + i));
    const nueva = l.filter(([c, i, d]) => { const x = viva(c + '/' + i); return !x || plano(x) !== plano(d); });
    const sobra = Object.keys(Sync.docs).filter(k => viva(k) && COL.includes(k.split('/')[0]) && !hay.has(k)).map(k => [k.slice(0, k.indexOf('/')), k.slice(k.indexOf('/') + 1)]), n = (x, c) => x.filter(y => y[0] === c).length;
    return { nueva, sobra, facturas: n(l, 'facturas'), cambian: nueva.length, sobranFacturas: n(sobra, 'facturas') };
  }

  return { view, reune, exporta, revisa, compara, nueva, aviso };
};
})();
