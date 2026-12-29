/* Cálculos del negocio. Funciones puras: reciben las filas de la base de datos y devuelven cifras.
   Reglas:
   - Reparación: solo cuenta cuando está finalizada, en el mes de su fecha. Beneficio = facturado − pieza − otros costes.
     Cobrada solo si el pago está «pagado». Las pendientes o en proceso son dinero previsto, no facturado.
   - Móvil: solo cuenta cuando está vendido, en el mes de su fecha de venta.
     Beneficio = venta − compra − costes adicionales. Cobrado solo si tiene fecha de cobro.
     Un móvil sin vender es inventario: su compra no es coste ni su venta beneficio. */
(function (root) {
  'use strict';

  const cents = v => Math.round((Number(v) || 0) * 100);
  const eur = c => c / 100;
  const monthOf = d => (d ? String(d).slice(0, 7) : '');

  // Convierte una fila en operación con importes en céntimos (evita errores de redondeo al sumar).
  function repOp(r) {
    const fact = cents(r.facturado), pieza = cents(r.coste_pieza), otros = cents(r.otros_costes);
    const cobrado = r.estado_pago === 'pagado' ? fact : 0;
    return {
      kind: 'rep', id: r.id, fecha: r.fecha, mes: monthOf(r.fecha),
      titulo: r.modelo, detalle: r.cliente, desc: r.descripcion || '',
      fact, costeBase: pieza, otros, costes: pieza + otros, benef: fact - pieza - otros,
      cobrado, pendiente: fact - cobrado, estado: r.estado, pagado: r.estado_pago === 'pagado',
    };
  }

  function movOp(m) {
    if (m.estado !== 'vendido' || m.precio_venta == null || !m.fecha_venta) return null;
    const fact = cents(m.precio_venta), compra = cents(m.precio_compra), otros = cents(m.costes_adicionales);
    const cobrado = m.fecha_cobro ? fact : 0;
    return {
      kind: 'mov', id: m.id, fecha: m.fecha_venta, mes: monthOf(m.fecha_venta),
      titulo: [m.marca, m.modelo].filter(Boolean).join(' '), detalle: m.imei || '', desc: '',
      fact, costeBase: compra, otros, costes: compra + otros, benef: fact - compra - otros,
      cobrado, pendiente: fact - cobrado, estado: 'vendido', pagado: !!m.fecha_cobro,
    };
  }

  function operations(reps, movs) {
    const ops = reps.filter(r => r.estado === 'finalizada').map(repOp);
    for (const m of movs) { const o = movOp(m); if (o) ops.push(o); }
    return ops;
  }

  function emptyTotals() {
    return {
      repFact: 0, repPieza: 0, repOtros: 0, repBenef: 0, repN: 0, repCobrado: 0, repPend: 0,
      movFact: 0, movCompra: 0, movOtros: 0, movBenef: 0, movN: 0, movCobrado: 0, movPend: 0,
      fact: 0, costes: 0, benef: 0, cobrado: 0, pendiente: 0, n: 0,
    };
  }

  function addOp(t, o) {
    if (o.kind === 'rep') {
      t.repFact += o.fact; t.repPieza += o.costeBase; t.repOtros += o.otros; t.repBenef += o.benef;
      t.repN++; t.repCobrado += o.cobrado; t.repPend += o.pendiente;
    } else {
      t.movFact += o.fact; t.movCompra += o.costeBase; t.movOtros += o.otros; t.movBenef += o.benef;
      t.movN++; t.movCobrado += o.cobrado; t.movPend += o.pendiente;
    }
    t.fact += o.fact; t.costes += o.costes; t.benef += o.benef;
    t.cobrado += o.cobrado; t.pendiente += o.pendiente; t.n++;
    return t;
  }

  // Totales de una lista de operaciones (en céntimos). filter: (op) => boolean.
  function totals(ops, filter) {
    const t = emptyTotals();
    for (const o of ops) if (!filter || filter(o)) addOp(t, o);
    return t;
  }

  // Totales por mes 'AAAA-MM' → totales. Solo meses con operaciones.
  function byMonth(ops) {
    const map = new Map();
    for (const o of ops) {
      if (!o.mes) continue;
      if (!map.has(o.mes)) map.set(o.mes, emptyTotals());
      addOp(map.get(o.mes), o);
    }
    return map;
  }

  function byYear(ops) {
    const map = new Map();
    for (const o of ops) {
      const y = o.mes.slice(0, 4);
      if (!y) continue;
      if (!map.has(y)) map.set(y, emptyTotals());
      addOp(map.get(y), o);
    }
    return map;
  }

  // Lista continua de meses entre dos 'AAAA-MM' (incluidos), para que los gráficos no salten meses vacíos.
  function monthRange(from, to) {
    const out = [];
    if (!from || !to || from > to) return out;
    let [y, m] = from.split('-').map(Number);
    const [ty, tm] = to.split('-').map(Number);
    while (y < ty || (y === ty && m <= tm)) {
      out.push(`${y}-${String(m).padStart(2, '0')}`);
      if (++m > 12) { m = 1; y++; }
    }
    return out;
  }

  function lastMonths(endMonth, n) {
    let [y, m] = endMonth.split('-').map(Number);
    m -= n - 1;
    while (m < 1) { m += 12; y--; }
    return monthRange(`${y}-${String(m).padStart(2, '0')}`, endMonth);
  }

  // Inventario: móviles no vendidos y lo que hay invertido en ellos.
  function inventory(movs) {
    const inv = { disponibles: 0, reservados: 0, invertido: 0, invertidoDisp: 0, invertidoRes: 0 };
    for (const m of movs) {
      if (m.estado === 'vendido') continue;
      const c = cents(m.precio_compra) + cents(m.costes_adicionales);
      inv.invertido += c;
      if (m.estado === 'reservado') { inv.reservados++; inv.invertidoRes += c; }
      else { inv.disponibles++; inv.invertidoDisp += c; }
    }
    return inv;
  }

  // Compras de móviles por mes (dinero que sale para inventario; no es coste del beneficio hasta venderlo).
  function purchasesByMonth(movs) {
    const map = new Map();
    for (const m of movs) {
      const k = monthOf(m.fecha_compra);
      if (!k) continue;
      const e = map.get(k) || { n: 0, importe: 0 };
      e.n++; e.importe += cents(m.precio_compra) + cents(m.costes_adicionales);
      map.set(k, e);
    }
    return map;
  }

  // Reparaciones sin finalizar: lo que se espera facturar y ganar (no entra en ningún total).
  function forecast(reps, filter) {
    const f = { n: 0, fact: 0, costes: 0, benef: 0 };
    for (const r of reps) {
      if (r.estado === 'finalizada' || (filter && !filter(r))) continue;
      const o = repOp(r);
      f.n++; f.fact += o.fact; f.costes += o.costes; f.benef += o.benef;
    }
    return f;
  }

  /* ---------- Meta del mes ----------
     La meta es a dónde hay que llegar para seguir creciendo. Por defecto, igualar el último mes con beneficio.
     meta = { modo: 'anterior' | 'mejor' | 'fija', importe } (euros; solo en «fija»). */
  const daysIn = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m, 0).getDate(); };

  function goalFor(months, mk, meta) {
    const modo = meta && ['mejor', 'fija'].includes(meta.modo) ? meta.modo : 'anterior';
    if (modo === 'fija' && cents(meta.importe) > 0) return { modo, objetivo: cents(meta.importe), ref: null };
    const past = [...months.keys()].filter(k => k < mk && months.get(k).benef > 0).sort();
    if (!past.length) return { modo, objetivo: 0, ref: null };
    const ref = modo === 'mejor' ? past.reduce((a, k) => (months.get(k).benef >= months.get(a).benef ? k : a)) : past[past.length - 1];
    return { modo, objetivo: months.get(ref).benef, ref };
  }

  // Beneficio acumulado día a día de un mes: [día 1, día 2, …], en céntimos.
  function cumByDay(ops, mk) {
    const day = new Array(daysIn(mk)).fill(0);
    for (const o of ops) if (o.mes === mk) day[Math.min(day.length, Math.max(1, +o.fecha.slice(8, 10) || 1)) - 1] += o.benef;
    let acc = 0;
    return day.map(v => (acc += v));
  }

  // Todo lo que enseña la gráfica de progreso del mes en curso. hoy = 'AAAA-MM-DD'.
  function progress(ops, months, hoy, meta) {
    const mk = monthOf(hoy), dias = daysIn(mk), dia = +hoy.slice(8, 10);
    const g = goalFor(months, mk, meta);
    const cum = cumByDay(ops, mk);
    const hecho = cum[dias - 1];
    // Si ya hay algo apuntado con fecha posterior a hoy, la línea llega hasta ahí.
    let corte = dia;
    for (let i = dias; i > dia; i--) if (cum[i - 1] !== cum[i - 2]) { corte = i; break; }
    const prevMes = [...months.keys()].filter(k => k < mk && months.get(k).n > 0).sort().pop() || null;
    const falta = Math.max(0, g.objetivo - hecho);
    const quedan = dias - dia + 1; // contando hoy
    return {
      mes: mk, dias, dia, corte, hecho, ...g, cum, falta, quedan,
      pct: g.objetivo > 0 ? hecho / g.objetivo : 0,
      lograda: g.objetivo > 0 && hecho >= g.objetivo,
      porDia: falta ? Math.ceil(falta / quedan) : 0,
      // Al mismo ritmo que llevas: beneficio medio por día × días del mes.
      ritmo: hecho > 0 && corte < dias ? Math.round(hecho / corte * dias) : null,
      prevMes, prev: prevMes ? cumByDay(ops, prevMes) : null,
    };
  }

  /* ---------- Para ver de un vistazo ---------- */
  const plain = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // Tipo de reparación a partir de lo que se escribe en ella. El orden importa: «cámara trasera» es cámara, no tapa.
  const TIPOS = [
    ['Cámaras', /camara|lente/], ['Tapas y cristal trasero', /tapa|traser|carcasa|chasis/], ['Baterías', /bater/],
    ['Conector de carga', /carga|conector|puerto|usb|lightning/], ['Pantallas', /pantalla|display|lcd|oled|tactil|cristal|vidrio/],
    ['Placa y mojados', /placa|mojad|agua|humedad|soldad/], ['Software y desbloqueos', /software|desbloq|icloud|formate|actualiz|sistema|liberar|cuenta/],
    ['Audio', /auricular|altavoz|micro|sonido|vibra/],
  ];
  function repKind(texto) {
    const t = plain(texto).trim();
    if (!t) return 'Sin detallar';
    return (TIPOS.find(([, re]) => re.test(t)) || ['Otras reparaciones'])[0];
  }
  // Qué deja más beneficio: la venta de móviles y cada tipo de reparación, de más a menos («Sin detallar» al final).
  function ranking(ops) {
    const map = new Map();
    for (const o of ops) {
      const k = o.kind === 'mov' ? 'Venta de móviles' : repKind(o.desc);
      const e = map.get(k) || { nombre: k, kind: o.kind, n: 0, benef: 0 };
      e.n++; e.benef += o.benef; map.set(k, e);
    }
    const last = e => (e.nombre === 'Sin detallar' ? 1 : 0);
    return [...map.values()].sort((a, b) => last(a) - last(b) || b.benef - a.benef);
  }
  // Los hitos crecen 1.000, 2.500, 5.000, 10.000, 25.000… (en céntimos).
  function nextMilestone(total) {
    for (let base = 100000; base < 1e13; base *= 10) for (const m of [1, 2.5, 5, 7.5]) if (base * m > total) return base * m;
    return 0;
  }
  // Beneficio acumulado desde el principio: un punto por cada día con operaciones.
  function growth(ops) {
    const day = new Map();
    for (const o of ops) if (o.fecha) day.set(o.fecha, (day.get(o.fecha) || 0) + o.benef);
    let acc = 0;
    return [...day.keys()].sort().map(fecha => ({ fecha, total: (acc += day.get(fecha)) }));
  }
  // Récords: mejor mes, mejor día, la reparación y la venta que más dejaron, y las medias.
  function records(ops, months) {
    const best = (list, f) => list.reduce((a, x) => (a === null || f(x) > f(a) ? x : a), null);
    const day = new Map();
    for (const o of ops) if (o.fecha) { const e = day.get(o.fecha) || { fecha: o.fecha, benef: 0, n: 0 }; e.benef += o.benef; e.n++; day.set(o.fecha, e); }
    const reps = ops.filter(o => o.kind === 'rep'), movs = ops.filter(o => o.kind === 'mov');
    const mean = l => (l.length ? Math.round(l.reduce((a, o) => a + o.benef, 0) / l.length) : 0);
    const mk = best([...months.keys()].sort(), k => months.get(k).benef);
    return { mes: mk ? { mes: mk, benef: months.get(mk).benef } : null, dia: best([...day.values()], e => e.benef), rep: best(reps, o => o.benef), mov: best(movs, o => o.benef), mediaRep: mean(reps), mediaMov: mean(movs), nRep: reps.length, nMov: movs.length };
  }

  const api = { repKind, ranking, nextMilestone, growth, records, forecast, cents, eur, monthOf, repOp, movOp, operations, totals, byMonth, byYear, monthRange, lastMonths, inventory, purchasesByMonth, emptyTotals, daysIn, goalFor, cumByDay, progress };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Calc = api;
})(typeof window !== 'undefined' ? window : globalThis);
