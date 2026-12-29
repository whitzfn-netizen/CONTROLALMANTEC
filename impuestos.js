/* Impuestos de la tienda: fechas, modelos y cuentas orientativas. Funciones puras: ni pantallas ni datos.
   Las fechas de 2027 están comprobadas con el calendario del contribuyente de la Agencia Tributaria. Las de otros años
   salen de la misma regla (si el último día cae en sábado, domingo o festivo nacional, pasa al siguiente día hábil) y se
   marcan como previstas hasta que Hacienda publique el calendario.
   Las cuentas son una ESTIMACIÓN para saber cuánto apartar; no sustituyen a la gestoría. Dan por hecho que los importes
   apuntados en Reparaciones y Móviles son lo que se cobra o se paga de verdad, con el IVA dentro. Todo en céntimos. */
(function (root) {
  'use strict';

  const AÑO_OFICIAL = 2027;            // último año con calendario oficial comprobado
  const AEAT = 'https://sede.agenciatributaria.gob.es/Sede/';
  const cents = v => Math.round((Number(v) || 0) * 100);
  const p2 = n => String(n).padStart(2, '0');
  const iso = (y, m, d) => `${y}-${p2(m)}-${p2(d)}`;
  const deISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const aISO = d => iso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  const suma = (s, n) => { const d = deISO(s); d.setUTCDate(d.getUTCDate() + n); return aISO(d); };
  const dias = (a, b) => Math.round((deISO(b) - deISO(a)) / 864e5);   // de a hasta b

  /* ---------- Fechas ---------- */
  function pascua(y) {                 // domingo de Pascua (algoritmo de Butcher)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return iso(y, Math.floor((h + l - 7 * m + 114) / 31), (h + l - 7 * m + 114) % 31 + 1);
  }
  const FIJOS = ['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'];
  const inhabil = s => [0, 6].includes(deISO(s).getUTCDay()) || FIJOS.includes(s.slice(5)) || s === suma(pascua(+s.slice(0, 4)), -2);
  const habil = s => { while (inhabil(s)) s = suma(s, 1); return s; };
  const finMes = (y, m) => aISO(new Date(Date.UTC(y, m, 0)));

  const T = [1, 2, 3, 4];
  const rango = (ej, t) => t ? [iso(ej, t * 3 - 2, 1), finMes(ej, t * 3)] : [iso(ej, 1, 1), iso(ej, 12, 31)];
  const triDe = s => ({ ej: +s.slice(0, 4), t: Math.ceil(+s.slice(5, 7) / 3) });
  const nombrePeriodo = (ej, per) => /T$/.test(per) ? `${per[0]}.${'13'.includes(per[0]) ? 'er' : 'º'} trimestre de ${ej}` : `año ${ej}`;

  /* ---------- Modelos ----------
     mete = lo que hay que tener apuntado para rellenarlo. cod = página del trámite en la Sede de la Agencia Tributaria. */
  const tramite = c => `${AEAT}procedimientoini/${c}.shtml`;
  const MODELOS = {
    303: { n: 'IVA del trimestre', cod: 'G414', que: 'El IVA que has cobrado a tus clientes menos el IVA que has pagado en tus facturas. Hacienda se queda con la diferencia.',
      mete: ['Todas las reparaciones terminadas del trimestre', 'Los móviles vendidos, diciendo a quién se los compraste', 'Las facturas de piezas, herramientas, luz, internet, gestoría y lo demás, con su IVA', 'Lo que hayas vendido y no salga en la app: fundas, cargadores, accesorios'] },
    130: { n: 'Adelanto de tu Renta', cod: 'G601', que: 'Un anticipo de la Renta del año que viene. Se calcula sobre lo que llevas ganado desde el 1 de enero, no solo en el trimestre.',
      mete: ['Todo lo que has ingresado desde el 1 de enero, sin el IVA', 'Todos los gastos del año con factura, y la cuota de autónomos', 'Lo que ya pagaste en los modelos 130 anteriores del mismo año'] },
    131: { n: 'Adelanto de tu Renta en módulos', cod: 'G602', que: 'El anticipo de la Renta de quien está en módulos. No depende de lo que vendas, sino de los módulos: personal, luz contratada y metros del local.',
      mete: ['Personas que trabajan en la tienda, contándote a ti', 'Potencia eléctrica contratada y metros del local', 'Los cambios que haya habido desde enero'] },
    111: { n: 'Retenciones de empleados y profesionales', cod: 'GH01', que: 'Lo que has descontado en las nóminas, o en la factura de un profesional como el gestor, y tienes que ingresar tú en su nombre.',
      mete: ['Las nóminas del trimestre', 'Las facturas de profesionales que traigan retención de IRPF, normalmente el 15 %'] },
    115: { n: 'Retención del alquiler', cod: 'GH02', que: 'El 19 % que le descuentas al dueño del local en cada recibo y que ingresas tú en su nombre.',
      mete: ['Los tres recibos o facturas del alquiler, con su base y su retención'] },
    349: { n: 'Compras en otros países de la Unión Europea', cod: 'GI28', que: 'La lista de lo que has comprado sin IVA a empresas de otros países de la Unión Europea. No se paga nada con ella.',
      mete: ['Las facturas de esas empresas, con su número de IVA (empieza por las letras del país)'] },
    309: { n: 'IVA y recargo de compras sin IVA', cod: 'G404', que: 'Si estás en recargo de equivalencia y compras móviles nuevos sin IVA, aquí pagas ese IVA y el recargo del 5,2 %.',
      mete: ['Las facturas de móviles o accesorios que te hayan llegado sin IVA'] },
    390: { n: 'Resumen anual del IVA', cod: 'G412', que: 'El repaso de los cuatro modelos 303 del año. No se paga nada, pero tiene que cuadrar con ellos.',
      mete: ['Los cuatro modelos 303 que presentaste', 'El total vendido en el año, separado por reparaciones, móviles usados y móviles nuevos'] },
    180: { n: 'Resumen anual del alquiler', cod: 'GI00', que: 'El repaso de los cuatro modelos 115 del año, con los datos del dueño del local.',
      mete: ['El NIF del dueño', 'La referencia catastral y la dirección del local', 'Lo pagado y lo retenido en todo el año'] },
    190: { n: 'Resumen anual de retenciones', cod: 'GI10', que: 'El repaso de los cuatro modelos 111 del año, persona por persona.',
      mete: ['El NIF de cada empleado y profesional', 'Lo pagado y lo retenido a cada uno en el año'] },
    347: { n: 'Operaciones de más de 3.005,06 €', cod: 'GI27', que: 'La lista de proveedores y clientes con los que has pasado de 3.005,06 € en el año, IVA incluido. No se paga nada con ella.',
      mete: ['El NIF de cada uno', 'El total del año, separado por trimestres'] },
    100: { n: 'Declaración de la Renta', cod: 'G229', que: 'La cuenta final del año. Se resta lo que ya adelantaste con los modelos 130 o 131.',
      mete: ['Ingresos y gastos del año entero, por tipo', 'Los modelos 130 o 131 presentados', 'Tus datos personales: familia, vivienda, otros ingresos'] },
    102: { n: 'Segundo pago de la Renta', cod: 'G229', que: 'El 40 % que queda, si al presentar la Renta elegiste pagarla en dos veces.',
      mete: ['Nada nuevo. Si lo domiciliaste, se cobra solo: ten dinero en la cuenta'] },
    200: { n: 'Impuesto de Sociedades', cod: 'GE04', que: 'La cuenta final del año de la empresa.', mete: ['Las cuentas anuales cerradas', 'Los modelos 202 pagados'] },
    202: { n: 'Adelanto de Sociedades', cod: 'GE00', que: 'Un anticipo del Impuesto de Sociedades. En las empresas pequeñas, normalmente el 18 % de lo que salió a pagar en la última declaración.', mete: ['El último modelo 200 presentado'] },
    232: { n: 'Operaciones con socios', cod: null, que: 'La lista de operaciones entre la empresa y sus socios cuando pasan de ciertos importes.', mete: ['Lo que la empresa ha pagado o cobrado a sus socios, fuera de las nóminas'] },
    '036iva': { n: 'Pedir el IVA una vez al año', cod: 'G322', m: '036', que: 'Novedad de 2027. Si en 2026 no pasaste de 85.000 €, puedes hacer una sola declaración de IVA al año y pagar tres recibos fijos en abril, julio y octubre.', mete: ['El total facturado en 2026', 'La cuenta del banco donde quieres los recibos'] },
    '036rev': { n: 'Declararte revendedor de móviles', cod: 'G322', m: '036', que: 'Para que los mayoristas te vendan los móviles nuevos sin IVA tienes que decirle a Hacienda que eres revendedor, y darles el certificado.', mete: ['La casilla 513 del modelo 036'] },
    '036mod': { n: 'Cambiar de régimen para el año siguiente', cod: 'G322', m: '036', que: 'Último día para entrar o salir de módulos, pasar al IVA anual o cambiar cómo se calculan los adelantos del año que viene.', mete: ['Hablarlo antes con tu gestor: suele obligar durante varios años'] },
    libros: { n: 'Legalizar los libros', cod: null, m: 'Registro', que: 'Los libros de la empresa se presentan por internet en el Registro Mercantil.', mete: ['Libro diario, inventario, cuentas anuales y libro de actas'] },
    cuentas: { n: 'Aprobar las cuentas', cod: null, m: 'Socios', que: 'La junta de socios aprueba las cuentas del año anterior.', mete: ['El acta de la junta'] },
    deposito: { n: 'Depositar las cuentas', cod: null, m: 'Registro', que: 'Las cuentas aprobadas se depositan en el Registro Mercantil.', mete: ['Las cuentas anuales y el certificado de la junta'] },
  };
  const numero = k => MODELOS[k].m || String(k);

  const PERFIL = { forma: 'autonomo', irpf: 'nose', nuevos: 'nose', local: null, gente: null, ue: null, isp: null, gestoria: null, anual: 0 };
  const enModulos = p => p.forma === 'autonomo' && p.irpf === 'modulos';
  const ivaAnual = (p, ej) => p.forma === 'autonomo' && !enModulos(p) && !!p.anual && ej >= 2027;

  /** Todo lo que hay que presentar con fecha dentro del año y.
      tipo: si = toca · quiza = solo si se da el caso · opcion = nadie obliga, pero ese día se acaba el plazo.
      pistas = lo que se sabe por las facturas apuntadas: {r111, r115, ue, r309: Set('2026-4T'), t347: Set('2026')}. */
  function plazos(p, y, pistas = {}) {
    const l = [], hay = (s, k) => !!pistas[s]?.has(k), auto = p.forma === 'autonomo', previsto = y > AÑO_OFICIAL;
    // El plazo para domiciliar se alarga los mismos días que el de presentar.
    const pon = (k, ej, per, abre, ultimo, banco, tipo = 'si', porque = '') => { const fecha = habil(ultimo); l.push({ id: `${ej}-${per}-${k}`, k: String(k), num: numero(k), ej, per, abre, fecha, banco: banco ? suma(banco, dias(ultimo, fecha)) : null, tipo, porque, previsto }); };
    for (const t of T) {
      const ej = t === 4 ? y - 1 : y, mes = t === 4 ? 1 : t * 3 + 1, per = t + 'T', q = `${ej}-${per}`, abre = iso(y, mes, 1), d20 = iso(y, mes, 20), d15 = iso(y, mes, 15), ene = t === 4;
      const fin = ene ? iso(y, 1, 30) : d20, dom = ene ? iso(y, 1, 25) : d15;
      if (p.gente !== 0 || hay('r111', q)) pon(111, ej, per, abre, d20, d15, p.gente || hay('r111', q) ? 'si' : 'quiza', hay('r111', q) ? 'Has apuntado una factura con retención' : p.gente ? '' : 'Solo si tienes empleados o pagas a un profesional con retención');
      if (p.local !== 0 || hay('r115', q)) pon(115, ej, per, abre, d20, d15, p.local || hay('r115', q) ? 'si' : 'quiza', hay('r115', q) ? 'Has apuntado un alquiler con retención' : p.local ? '' : 'Solo si pagas el alquiler del local con retención');
      if (!ivaAnual(p, ej)) pon(303, ej, per, abre, fin, dom);
      else if (ene) pon(303, ej, 'A', abre, fin, dom, 'si', 'El IVA de todo el año en una sola declaración');
      else l.push({ id: `${ej}-${per}-303c`, k: '303', num: 'IVA', ej, per, abre, fecha: habil(d20), banco: null, tipo: 'cargo', porque: 'Recibo del IVA anual: se cobra solo en tu cuenta', previsto });
      if (auto) pon(enModulos(p) ? 131 : 130, ej, per, abre, fin, dom);
      if (p.ue || hay('ue', q)) pon(349, ej, per, abre, fin, null, hay('ue', q) ? 'si' : 'quiza', hay('ue', q) ? 'Has apuntado compras en la Unión Europea' : 'Solo si has comprado en la Unión Europea este trimestre');
      if (p.nuevos === 'recargo' && (p.ue || p.isp) || hay('r309', q)) pon(309, ej, per, abre, fin, dom, hay('r309', q) ? 'si' : 'quiza', hay('r309', q) ? 'Has apuntado móviles comprados sin IVA' : 'Solo si has comprado móviles nuevos sin IVA este trimestre');
    }
    const a = y - 1, e1 = iso(y, 1, 1);
    pon(390, a, 'A', e1, iso(y, 1, 30), null, enModulos(p) ? 'quiza' : 'si', enModulos(p) ? 'No hace falta si todo tu IVA va por módulos' : '');
    if (p.local !== 0) pon(180, a, 'A', e1, iso(y, 1, 31), null, p.local ? 'si' : 'quiza', p.local ? '' : 'Solo si presentas el 115');
    if (p.gente !== 0) pon(190, a, 'A', e1, iso(y, 1, 31), null, p.gente ? 'si' : 'quiza', p.gente ? '' : 'Solo si presentas el 111');
    const t347 = hay('t347', String(a));
    pon(347, a, 'A', iso(y, 2, 1), finMes(y, 2), null, t347 ? 'si' : 'quiza', t347 ? 'Ya has pasado de 3.005,06 € con algún proveedor' : 'Solo si has pasado de 3.005,06 € con alguien en el año');
    if (auto) {
      pon(100, a, 'A', y === 2027 ? iso(y, 4, 6) : iso(y, 4, 1), iso(y, 6, 30), iso(y, 6, 25));
      pon(102, a, 'A', iso(y, 10, 1), iso(y, 11, 5), null, 'quiza', 'Solo si elegiste pagar la Renta en dos veces');
      if (y === 2027 && !enModulos(p) && !p.anual) l.push({ id: '2027-O-036iva', k: '036iva', num: '036', ej: y, per: 'O', abre: iso(y, 3, 1), fecha: iso(y, 3, 31), banco: null, tipo: 'opcion', porque: 'Solo si te interesa. Pregúntale a tu gestor', previsto });
      l.push({ id: `${y}-O-036mod`, k: '036mod', num: '036', ej: y, per: 'O', abre: iso(y, 12, 1), fecha: iso(y, 12, 31), banco: null, tipo: 'opcion', porque: `Solo si quieres cambiar algo para ${y + 1}`, previsto });
    } else {
      pon(202, y, '1P', iso(y, 4, 1), iso(y, 4, 20), iso(y, 4, 15), 'quiza', 'Solo si la última declaración de Sociedades salió a pagar');
      pon('libros', a, 'A', e1, iso(y, 4, 30), null); pon('cuentas', a, 'A', e1, iso(y, 6, 30), null); pon('deposito', a, 'A', iso(y, 7, 1), iso(y, 7, 30), null);
      pon(200, a, 'A', iso(y, 7, 1), iso(y, 7, 25), iso(y, 7, 20));
      pon(202, y, '2P', iso(y, 10, 1), iso(y, 10, 20), iso(y, 10, 15), 'quiza', 'Solo si la última declaración de Sociedades salió a pagar');
      pon(232, a, 'A', iso(y, 11, 1), iso(y, 11, 30), null, 'quiza', 'Solo si hay operaciones grandes con los socios');
      pon(202, y, '3P', iso(y, 12, 1), iso(y, 12, 20), iso(y, 12, 15), 'quiza', 'Solo si la última declaración de Sociedades salió a pagar');
    }
    if (p.isp) l.push({ id: `${y}-O-036rev`, k: '036rev', num: '036', ej: y, per: 'O', abre: iso(y, 11, 1), fecha: habil(iso(y, 11, 30)), banco: null, tipo: 'opcion', porque: `Para comprar sin IVA en ${y + 1}, si aún no lo has dicho`, previsto });
    const peso = { 303: 0, 130: 1, 131: 1, 390: 2, 111: 3, 115: 4 };
    return l.sort((x, z) => x.fecha < z.fecha ? -1 : x.fecha > z.fecha ? 1 : (peso[x.k] ?? 9) - (peso[z.k] ?? 9));
  }
  /** hecho · notoca · antes (previo a usar el apartado) · tarde · pasado · urge (quedan 10 días o menos) · abierto · futuro */
  function estado(pl, hechos, hoy, desde) {
    const h = hechos[pl.id];
    if (h) return h.resultado === 'notoca' ? 'notoca' : 'hecho';
    if (pl.fecha < desde) return 'antes';
    if (pl.fecha < hoy) return pl.tipo === 'si' ? 'tarde' : 'pasado';
    if (pl.abre > hoy) return 'futuro';
    return dias(hoy, pl.fecha) <= 10 ? 'urge' : 'abierto';
  }
  const pendiente = e => e === 'urge' || e === 'abierto' || e === 'futuro' || e === 'tarde';

  /* ---------- Facturas ----------
     ambito: iva = el coste ya sale de Reparaciones o Móviles y la factura solo cuenta para el IVA · los demás cuentan para las dos cosas.
     comun = gasto de toda la tienda: si parte de lo que vendes va por recargo, su IVA solo se resta en parte (prorrata). */
  const CAT = {
    piezas: { n: 'Piezas para reparar', soloIva: 1 }, moviles: { n: 'Móviles para vender', soloIva: 1, venta: 1 }, accesorios: { n: 'Fundas y accesorios', venta: 1 },
    herramientas: { n: 'Herramientas' }, alquiler: { n: 'Alquiler', comun: 1 }, suministros: { n: 'Luz, agua, internet y teléfono', comun: 1 },
    cuota: { n: 'Cuota de autónomos', sinIva: 1 }, gestoria: { n: 'Gestoría y profesionales', comun: 1 }, sueldos: { n: 'Nóminas y Seguridad Social', sinIva: 1 },
    seguros: { n: 'Seguros', sinIva: 1 }, banco: { n: 'Banco y datáfono', sinIva: 1 }, publicidad: { n: 'Publicidad y web', comun: 1 }, otros: { n: 'Otros gastos', comun: 1 },
  };
  const TIPO = { normal: 'Con IVA', recargo: 'Con IVA y recargo', isp: 'Sin IVA, inversión del sujeto pasivo', ue: 'Sin IVA, de otro país de la UE', sin: 'No lleva IVA' };
  /* ---------- Posibles rellenos ----------
     Gastos normales de una tienda como esta que se suelen olvidar. Solo valen si se han pagado de verdad y hay factura a nombre
     del titular. Comprobado con el Manual de Renta 2025 y las páginas de IVA de la Agencia Tributaria (30-12-2026).
     cuenta = [parte del IVA que se resta, parte que baja la Renta]; si no está, cuenta entero. auto = solo si es autónomo. */
  const RELLENOS = [
    { k: 'embalaje', g: 1, n: 'Bolsas, cajas y embalajes', c: 'otros', d: 'Bolsas de la tienda, sobres con burbujas, cinta, etiquetas y papel de tiques.' },
    { k: 'taller', g: 1, n: 'Consumibles del taller', c: 'herramientas', d: 'Alcohol, adhesivos, estaño, flux, guantes, paños y puntas de destornillador.' },
    { k: 'herramienta', g: 1, n: 'Herramientas y microscopio', c: 'herramientas', d: 'Lo nuevo de hasta 300 € se resta de una vez. Si es más caro, tu gestor lo reparte en varios años.' },
    { k: 'equipos', g: 1, n: 'Ordenador, impresora y cámaras', c: 'otros', d: 'También la caja, el lector y la pantalla de la tienda. Con la misma regla de los 300 €.' },
    { k: 'muebles', g: 1, n: 'Vitrinas, muebles y luces', c: 'otros', d: 'Mostrador, estanterías, rótulo, focos. Con la misma regla de los 300 €.' },
    { k: 'arreglos', g: 1, n: 'Arreglos del local', c: 'otros', d: 'Pintura, electricista, cerrajero, persiana. Una reforma grande se reparte en varios años.' },
    { k: 'comisiones', g: 1, n: 'Comisiones del banco y del datáfono', c: 'banco', d: 'Te las cobran solas cada mes. Descarga el extracto: ahí están todas.' },
    { k: 'intereses', g: 1, n: 'Intereses de un préstamo de la tienda', c: 'banco', d: 'Solo los intereses. Lo que devuelves del préstamo no cuenta.' },
    { k: 'programas', g: 1, n: 'Web, dominio y programas', c: 'publicidad', d: 'Dominio, almacenamiento, programa de facturas y suscripciones que uses para la tienda.' },
    { k: 'anuncios', g: 1, n: 'Anuncios en Instagram, TikTok o Google', c: 'publicidad', t: 'ue', d: 'La factura suele venir de Irlanda y sin IVA. Si es así, díselo a tu gestor: hay que estar en el registro europeo.' },
    { k: 'impresion', g: 1, n: 'Tarjetas, carteles y vinilos', c: 'publicidad', d: 'Imprenta, folletos, el vinilo del escaparate y el diseño.' },
    { k: 'regalos', g: 1, n: 'Fundas y protectores que regalas', c: 'accesorios', d: 'Por lo que te costaron a ti. Si ya apuntaste esa factura de compra, no la pongas otra vez.' },
    { k: 'envios', g: 1, n: 'Envíos y mensajería', c: 'otros', d: 'Paquetes a clientes, devoluciones a proveedores y portes de las piezas.' },
    { k: 'limpieza', g: 1, n: 'Limpieza, alarma y extintores', c: 'otros', d: 'Productos o empresa de limpieza, cuota de la alarma y revisión de los extintores.' },
    { k: 'seguro', g: 1, n: 'Seguro de la tienda', c: 'seguros', d: 'El del local, el de responsabilidad y el de robo. No llevan IVA que restar.' },
    { k: 'tasas', g: 1, n: 'Basura, IBI y otras tasas del local', c: 'otros', t: 'sin', d: 'Cuando las pagas tú. Vale el recibo del ayuntamiento.' },
    { k: 'cursos', g: 1, n: 'Cursos y libros de reparación', c: 'otros', d: 'Formación de microsoldadura, talleres, manuales y revistas del oficio.' },
    { k: 'ropa', g: 1, n: 'Ropa de trabajo con el logo', c: 'otros', d: 'Camisetas, batas o polos de la tienda. La ropa normal no cuenta, aunque la uses allí.' },
    { k: 'viajes', g: 1, n: 'Viajes a ferias y a proveedores', c: 'otros', iva: 10, d: 'Tren, hotel o taxi de ese día. Guarda algo que lo demuestre: la entrada, un correo, la compra.' },
    { k: 'telefono', g: 2, n: 'Línea de móvil', c: 'suministros', d: 'Solo si esa línea es nada más para la tienda. Si también es la tuya personal, no la admiten.' },
    { k: 'comidas', g: 2, auto: 1, n: 'Comidas en días de trabajo', c: 'otros', iva: 10, d: 'Hasta 26,67 € al día, en un bar o restaurante, por trabajo y pagadas con tarjeta o Bizum. En efectivo no valen.' },
    { k: 'salud', g: 2, auto: 1, n: 'Tu seguro médico', c: 'seguros', d: 'Hasta 500 € al año por persona: tú, tu pareja y los hijos menores de 25 que vivan contigo.' },
    { k: 'coche', g: 2, n: 'Gasolina y taller del coche', c: 'otros', cuenta: [.5, 0], corto: 'cuenta la mitad del IVA', d: 'Se resta la mitad del IVA. En la Renta, nada, salvo que el coche sea solo de la tienda. Aquí se cuenta así.' },
    { k: 'atenciones', g: 2, n: 'Detalles con clientes y proveedores', c: 'otros', cuenta: [0, 1], corto: 'su IVA no se resta', d: 'Una cesta, un café con un proveedor. Hasta el 1 % de lo que vendes al año, y sin restar el IVA.' },
  ];
  const NO_CUELA = [
    ['Facturas de cosas que no has comprado', 'Ni de un amigo, ni «para rellenar». Hacienda las cruza con quien las hizo, y la multa sale mucho más cara que lo que te ahorras.'],
    ['Tiques sin tu NIF', 'Con un tique de caja no se resta el IVA. Pide la factura allí mismo, o por correo después.'],
    ['Multas y recargos', 'Ni las de tráfico ni las de Hacienda por presentar tarde.'],
    ['La compra, la ropa de calle o el gimnasio', 'Son gastos tuyos, no de la tienda, aunque los pagues con la cuenta del negocio.'],
    ['La luz y el internet de tu casa', 'Teniendo tienda, casi nunca. Solo una parte pequeña si has declarado que también trabajas en casa.'],
    ['El IVA y la Renta que pagas', 'Los propios impuestos no se restan.'],
  ];
  const ENTERO = [1, 1], cuentaDe = f => f.relleno && RELLENOS.find(x => x.k === f.relleno)?.cuenta || ENTERO;
  const REC = { 21: 5.2, 10: 1.4, 4: .5 };
  /** Reparte un importe en base, IVA, recargo y retención. con = el importe es el total de la factura; si no, es la base. */
  function reparte({ importe, con, tipo, iva, ret }) {
    const i = cents(importe), v = tipo === 'normal' || tipo === 'recargo' ? +iva || 0 : 0, r = tipo === 'recargo' ? REC[v] || 0 : 0, x = +ret || 0;
    const base = con ? Math.round(i / (1 + (v + r - x) / 100)) : i, recargo = Math.round(base * r / 100), retencion = Math.round(base * x / 100);
    const cuota = con ? (v ? i - base - recargo + retencion : 0) : Math.round(base * v / 100);
    return { base, cuota, recargo, retencion, total: base + cuota + recargo - retencion };
  }

  /* ---------- Cuentas ---------- */
  const dentro = (f, [a, b]) => f >= a && f <= b;
  const sinIVA = c => Math.round(c / 1.21);
  // Qué pasa con el IVA de cada móvil vendido: usado = IVA solo del margen · recargo = no se declara · general = 21 % de todo · null = falta decirlo.
  function clase(mv, p) { return mv === 'particular' || mv === 'rebu' ? 'usado' : mv === 'proveedor' ? (p.nuevos === 'recargo' ? 'recargo' : p.nuevos === 'general' ? 'general' : null) : null; }

  /** Ingresos, gastos e IVA de un periodo [desde, hasta]. origen = {id del móvil: particular | rebu | proveedor}. */
  function cuentas(ops, facturas, origen, p, r) {
    const z = () => ({ n: 0, total: 0, base: 0, cuota: 0 }), o = { rep: z(), usado: { ...z(), compra: 0 }, general: z(), recargo: z(), duda: { ...z(), ids: [] }, otros: z(), otrosRec: z(), isp: z(), ue: z(), r309: z(), alquiler: z(), profes: z(), ing: 0, gas: 0 };
    const mas = (a, total, base, cuota) => { a.n++; a.total += total; a.base += base; a.cuota += cuota; };
    for (const x of ops) if (dentro(x.fecha, r)) {
      if (x.kind === 'rep') { const b = sinIVA(x.fact); mas(o.rep, x.fact, b, x.fact - b); o.ing += b; o.gas += sinIVA(x.costes); continue; }
      const c = clase(origen[x.id], p), otros = sinIVA(x.otros);
      if (c === 'usado') { const m = Math.max(0, x.fact - x.costeBase), b = sinIVA(m); mas(o.usado, x.fact, b, m - b); o.usado.compra += x.costeBase; o.ing += x.fact - (m - b); o.gas += x.costeBase + otros; }
      else if (c === 'general') { const b = sinIVA(x.fact); mas(o.general, x.fact, b, x.fact - b); o.ing += b; o.gas += sinIVA(x.costeBase) + otros; }
      else { mas(c ? o.recargo : o.duda, x.fact, x.fact, 0); if (!c) o.duda.ids.push(x.id); o.ing += x.fact; o.gas += x.costeBase + otros; }
    }
    const fs = facturas.filter(f => dentro(f.fecha, r)), val = f => ({ b: cents(f.base), c: cents(f.cuota), rq: cents(f.recargo), re: cents(f.retencion) });
    for (const f of fs) if (f.clase === 'ingreso') { const v = val(f); if (f.tipo === 'recargo') { mas(o.otrosRec, v.b, v.b, 0); o.ing += v.b; } else { mas(o.otros, v.b + v.c, v.b, v.c); o.ing += v.b; } }
    // Prorrata: parte de lo vendido que sí lleva IVA declarado. Solo hace falta si algo va por recargo.
    const con = o.rep.base + o.usado.base + o.general.base + o.otros.base, sin = o.recargo.total + o.otrosRec.total;
    o.prorrata = sin ? (con ? Math.min(100, Math.ceil(con / (con + sin) * 100)) : 0) : 100;
    o.dedBase = 0; o.ded = 0; o.gastos = {};
    for (const f of fs) if (f.clase !== 'ingreso') {
      const v = val(f), k = CAT[f.categoria] || CAT.otros, rec = k.venta && p.nuevos === 'recargo', [pIva, pRen] = cuentaDe(f);
      if (v.re) mas(f.categoria === 'alquiler' ? o.alquiler : o.profes, v.b, v.b, v.re);
      let ded = 0;
      if (f.tipo === 'isp' || f.tipo === 'ue') {
        const q = Math.round(v.b * .21);
        if (rec) { mas(o.r309, v.b, v.b, q + Math.round(v.b * .052)); if (!k.soloIva) o.gas += q + Math.round(v.b * .052); }
        else { mas(o[f.tipo], v.b, v.b, q); const d = Math.round((k.comun ? q * o.prorrata / 100 : q) * pIva); o[f.tipo].ded = (o[f.tipo].ded || 0) + d; if (!k.soloIva) o.gas += Math.round((q - d) * pRen); }
      } else if (f.tipo === 'normal' && !rec) { ded = Math.round((k.comun ? v.c * o.prorrata / 100 : v.c) * pIva); o.ded += ded; if (ded) o.dedBase += v.b; }
      if (!k.soloIva) o.gas += Math.round((v.b + v.c + v.rq - ded) * pRen);
      const g = o.gastos[f.categoria in CAT ? f.categoria : 'otros'] ??= { n: 0, total: 0 }; g.n++; g.total += v.b + v.c + v.rq;
    }
    o.nFac = fs.length;
    o.b21 = o.rep.base + o.usado.base + o.general.base + o.otros.base; o.c21 = o.rep.cuota + o.usado.cuota + o.general.cuota + o.otros.cuota;
    o.devengado = o.c21 + o.isp.cuota + o.ue.cuota;
    o.deducible = o.ded + (o.isp.ded || 0) + (o.ue.ded || 0);
    return o;
  }

  /* ---------- Cobros ----------
     Cómo ha pagado cada cliente. Se guarda aparte: {como} o, si pagó de dos maneras, {como: 'partes', efectivo, resto}. */
  const COMO = { efectivo: 'Efectivo', bizum: 'Bizum', transferencia: 'Transferencia', tarjeta: 'Tarjeta' }, BANCO = ['bizum', 'transferencia', 'tarjeta'];
  const TOPE_EFECTIVO = 100000;        // desde 1.000 € una operación con una tienda no se puede pagar en efectivo, ni una parte (Ley 7/2012, art. 7)
  const comoVale = c => !!c && (Object.hasOwn(COMO, c.como) || c.como === 'partes' && BANCO.includes(c.resto) && cents(c.efectivo) > 0);
  function parteCobro(total, c) {
    const o = { efectivo: 0, bizum: 0, transferencia: 0, tarjeta: 0, sin: 0 };
    if (!comoVale(c)) o.sin = total;
    else if (c.como === 'partes') { o.efectivo = Math.min(total, cents(c.efectivo)); o[c.resto] = total - o.efectivo; }
    else o[c.como] = total;
    return o;
  }
  const nombreCobro = c => !comoVale(c) ? '' : c.como === 'partes' ? `Efectivo y ${c.resto === 'bizum' ? 'Bizum' : COMO[c.resto].toLowerCase()}` : COMO[c.como];
  /** Todo lo que ya se ha cobrado, lo último primero. como = {id: cómo se pagó}. Cuenta el día del cobro, no el de la venta. */
  function cobros({ reps, movs, facturas, como }) {
    const l = [], mas = (kind, x, fecha, total, nombre, desc) => { if (total > 0 && fecha) l.push({ id: x.id, kind, fecha, total, nombre, desc, c: comoVale(como[x.id]) ? como[x.id] : null, p: parteCobro(total, como[x.id]) }); };
    for (const r of reps) if (r.estado_pago === 'pagado') mas('rep', r, r.fecha_pago || r.fecha, cents(r.facturado), r.cliente, [r.modelo, r.descripcion].filter(Boolean).join(': ') + (r.estado !== 'finalizada' ? ' (por adelantado)' : ''));
    for (const m of movs) if (m.estado === 'vendido' && m.fecha_cobro) mas('mov', m, m.fecha_cobro, cents(m.precio_venta), `${m.marca} ${m.modelo}`, 'Venta de móvil');
    for (const f of facturas) if (f.clase === 'ingreso') mas('fac', f, f.fecha, cents(f.base) + cents(f.cuota), f.concepto || 'Otra venta', 'Otra venta');
    return l.sort((a, b) => a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : a.nombre < b.nombre ? -1 : 1);
  }
  /** Sumas de una lista de cobros. banco = bizum + transferencia + tarjeta. n = cuántos hay en cada sitio (los de dos maneras cuentan en los dos). */
  function sumaCobros(l) {
    const o = { total: 0, efectivo: 0, bizum: 0, transferencia: 0, tarjeta: 0, banco: 0, sin: 0, n: { efectivo: 0, bizum: 0, transferencia: 0, tarjeta: 0, banco: 0, sin: 0 } };
    for (const x of l) { o.total += x.total; for (const k in x.p) if (x.p[k]) { o[k] += x.p[k]; o.n[k]++; if (BANCO.includes(k)) { o.banco += x.p[k]; o.n.banco++; } } }
    return o;
  }

  const DIFICIL = ej => ej === 2026 ? { pc: 10, tope: 300000 } : { pc: 5, tope: 200000 };
  const PC130 = ej => ej >= 2027 ? 19 : 20;
  const importeDe = h => h ? cents(h.importe) : 0;

  /** Lo que saldría en los modelos del trimestre. hechos = {id: presentación}. */
  function trimestre({ ops, facturas, origen, perfil: p, hechos, ej, t }) {
    const c = cuentas(ops, facturas, origen, p, rango(ej, t)), per = t + 'T', out = { ej, t, per, c, modulos: enModulos(p) };
    if (!out.modulos) {
      const ant = t > 1 ? `${ej}-${t - 1}T-303` : `${ej - 1}-4T-303`, h = hechos[ant], comp = h?.resultado === 'compensar' ? importeDe(h) : 0, res = c.devengado - c.deducible;
      const usa = Math.min(comp, Math.max(0, res));
      out.iva = { regimen: res, compensar: comp, usa, resultado: res - usa };
    }
    if (p.forma === 'autonomo' && !out.modulos) {
      // El 130 va acumulado desde enero. Si la app se empezó a usar con el año empezado, se calcula solo el trimestre: es más fiel.
      const primera = [...ops.map(o => o.fecha), ...facturas.map(f => f.fecha)].filter(f => f >= iso(ej, 1, 1)).sort()[0], corto = t > 1 && primera > iso(ej, 1, 31) ? primera : null;
      const a = corto ? c : cuentas(ops, facturas, origen, p, [iso(ej, 1, 1), rango(ej, t)[1]]), previo = a.ing - a.gas, dj = DIFICIL(ej);
      const dificil = Math.min(dj.tope, Math.max(0, Math.round(previo * dj.pc / 100))), neto = previo - dificil, cuota = Math.max(0, Math.round(neto * PC130(ej) / 100));
      const antes = corto ? 0 : T.filter(x => x < t).reduce((s, x) => { const h = hechos[`${ej}-${x}T-130`]; return s + (h?.resultado === 'pagar' ? importeDe(h) : 0); }, 0);
      out.irpf = { ing: a.ing, gas: a.gas, dificil, gastos: a.gas + dificil, neto, pc: PC130(ej), cuota, antes, resultado: Math.max(0, cuota - antes), corto };
    }
    out.r115 = c.alquiler; out.r111 = c.profes; out.r309 = c.r309;
    out.aparta = Math.max(0, out.iva?.resultado || 0) + (out.irpf?.resultado || 0) + c.alquiler.cuota + c.profes.cuota + c.r309.cuota;
    return out;
  }

  const sinTildes = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  /** Proveedores con los que se ha pasado de 3.005,06 € en el año, IVA incluido. Lo que lleva retención o viene de la UE va en otros modelos. */
  function terceros(facturas, ej) {
    const m = new Map();
    for (const f of facturas) if (f.clase !== 'ingreso' && +f.fecha.slice(0, 4) === ej && !cents(f.retencion) && f.tipo !== 'ue' && !['cuota', 'sueldos'].includes(f.categoria)) {
      const k = sinTildes(f.nif).replace(/[^a-z0-9]/g, '') || sinTildes(f.proveedor); if (!k) continue;
      const x = m.get(k) || { nombre: f.proveedor, nif: f.nif || '', total: 0, tri: [0, 0, 0, 0] }, v = cents(f.base) + cents(f.cuota) + cents(f.recargo);
      x.total += v; x.tri[triDe(f.fecha).t - 1] += v; x.nif ||= f.nif || ''; m.set(k, x);
    }
    return [...m.values()].sort((a, b) => b.total - a.total).map(x => ({ ...x, pasa: x.total > 300506 }));
  }
  /** Lo que dicen las facturas sobre qué modelos tocan. */
  function pistas(facturas, p) {
    const s = { r111: new Set(), r115: new Set(), ue: new Set(), r309: new Set(), t347: new Set() }, años = new Set();
    for (const f of facturas) if (f.clase !== 'ingreso') {
      const { ej, t } = triDe(f.fecha), q = `${ej}-${t}T`; años.add(ej);
      if (cents(f.retencion)) s[f.categoria === 'alquiler' ? 'r115' : 'r111'].add(q);
      if (f.tipo === 'ue') s.ue.add(q);
      if ((f.tipo === 'ue' || f.tipo === 'isp') && p.nuevos === 'recargo' && CAT[f.categoria]?.venta) s.r309.add(q);
    }
    for (const ej of años) if (terceros(facturas, ej).some(x => x.pasa)) s.t347.add(String(ej));
    return s;
  }

  /** Qué falta por meter en un trimestre. Cada punto: {k, ok, t (título), d (detalle), a (acción)}. */
  function repaso({ reps, movs, ops, facturas, origen, perfil: p, marcas, ej, t, hoy, eur }) {
    const r = rango(ej, t), l = [], fin = r[1] < hoy ? r[1] : hoy, meses = r[0] > hoy ? 0 : +fin.slice(5, 7) - +r[0].slice(5, 7) + 1, q = facturas.filter(f => f.clase !== 'ingreso' && dentro(f.fecha, r));
    const pon = (k, ok, tt, d, a = null) => l.push({ k, ok: !!ok, t: tt, d, a }), pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
    const total = cat => q.filter(f => f.categoria === cat).reduce((s, f) => s + cents(f.base) + cents(f.cuota) + cents(f.recargo), 0), mesesDe = cat => new Set(q.filter(f => f.categoria === cat).map(f => f.fecha.slice(0, 7))).size;
    const abiertas = reps.filter(x => x.estado !== 'finalizada' && dentro(x.fecha, r)).length, hechas = ops.filter(x => x.kind === 'rep' && dentro(x.fecha, r));
    pon('rep', !abiertas, 'Reparaciones terminadas', abiertas ? `${pl(abiertas, 'reparación sigue', 'reparaciones siguen')} sin finalizar. Si ya está cobrada, márcala: hasta entonces no cuenta` : `${pl(hechas.length, 'reparación', 'reparaciones')} del trimestre`, abiertas ? 'reparaciones' : null);
    const vend = ops.filter(x => x.kind === 'mov' && dentro(x.fecha, r)), sin = vend.filter(x => !origen[x.id]).length;
    if (vend.length) pon('mov', !sin, 'Móviles vendidos, clasificados', sin ? `Falta decir a quién le compraste ${sin === 1 ? '1 móvil' : sin + ' móviles'}. De eso depende el IVA` : `${pl(vend.length, 'móvil', 'móviles')} con su origen`, sin ? 'moviles' : null);
    const gastado = hechas.reduce((s, x) => s + x.costeBase, 0), fp = total('piezas');
    if (gastado || fp) pon('piezas', fp >= gastado * .9, 'Facturas de las piezas', `Has gastado ${eur(gastado)} en piezas y tienes facturas por ${eur(fp)}`, fp >= gastado * .9 ? null : 'f:piezas');
    const prov = movs.filter(m => ['proveedor', 'rebu'].includes(origen[m.id]) && dentro(m.fecha_compra || '', r)).reduce((s, m) => s + cents(m.precio_compra), 0), fm = total('moviles');
    if (prov || fm) pon('moviles', fm >= prov * .9, 'Facturas de los móviles comprados', `Has comprado ${eur(prov)} a proveedores y tienes facturas por ${eur(fm)}`, fm >= prov * .9 ? null : 'f:moviles');
    const fijo = (cat, tt, min = meses) => { const n = mesesDe(cat); pon(cat, n >= min, tt, n ? min < meses ? 'Apuntada' : `${Math.min(n, meses)} de ${meses} ${meses === 1 ? 'mes' : 'meses'}` : 'Ninguna apuntada todavía', n >= min ? null : 'f:' + cat); };
    if (meses) {
      if (p.local) fijo('alquiler', 'Alquiler del local');
      fijo('suministros', 'Luz, internet y teléfono');
      if (p.forma === 'autonomo') fijo('cuota', 'Cuota de autónomos');
      if (p.gestoria) fijo('gestoria', 'Factura de la gestoría', 1);
      if (p.gente) fijo('sueldos', 'Nóminas y Seguridad Social');
    }
    pon('m:banco', marcas.banco, 'He mirado el banco', 'Repasa los cargos del trimestre: todo lo que sea de la tienda necesita su factura', 'marca');
    pon('m:papeles', marcas.papeles, 'Tengo guardadas las facturas', 'En papel o en PDF. Un tique sin tu NIF no sirve para restar el IVA', 'marca');
    if (vend.some(x => origen[x.id] === 'particular')) pon('m:contratos', marcas.contratos, 'Contratos de compra firmados', 'Uno por cada móvil comprado a un particular, con su DNI y el IMEI', 'marca');
    return l;
  }

  root.Impuestos = { AÑO_OFICIAL, AEAT, MODELOS, PERFIL, CAT, TIPO, RELLENOS, NO_CUELA, cuentaDe, PC130, COMO, BANCO, TOPE_EFECTIVO, comoVale, parteCobro, nombreCobro, cobros, sumaCobros, plazos, estado, pendiente, reparte, cuentas, trimestre, terceros, pistas, repaso, clase, enModulos, ivaAnual, rango, triDe, nombrePeriodo, numero, tramite, habil, suma, dias, cents };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Impuestos;
})(typeof window !== 'undefined' ? window : globalThis);
