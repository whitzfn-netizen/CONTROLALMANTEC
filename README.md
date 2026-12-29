# Control del negocio · Almantec

Panel privado para llevar las reparaciones y la compraventa de móviles de Almantec: facturado, cobrado, costes, beneficio, inventario, resumen mensual y total general.

- Web: https://whitzfn-netizen.github.io/CONTROLALMANTEC/
- Datos: un archivo cifrado (`datos.json`) en la rama `datos` de este repositorio. Sin la clave del negocio no se puede leer.
- Sin servidores: `index.html`, `tema.css` (diseño), `app.js`, `calc.js`, `config.js` y `fuentes/` (letra Archivo, licencia libre OFL).
- Diversificación: `ideas.js` (ideas, esquema y pantallas) y `agentes.js` (encargos y llamadas a Claude). `claude-sdk.js` es el SDK oficial de Anthropic para JavaScript 1.25.0 empaquetado en un archivo; solo se carga cuando se usa la API. Licencias en `licencias/`.
- Al publicar un cambio hay que subir el número `?v=` de los archivos en `index.html`, para que ningún navegador mezcle versiones.

Puesta en marcha, token, importación y copias de seguridad: ver [GUIA.md](GUIA.md).

## Reglas de cálculo

- Una reparación solo suma a facturado y beneficio cuando está **finalizada**. Antes es dinero previsto.
- Cobrado = reparaciones finalizadas y pagadas + móviles vendidos y cobrados.
- Un móvil cuenta en el mes de su **venta**. Si no está vendido es inventario (dinero invertido), no beneficio.
- Beneficio = facturado − coste de pieza − otros costes (reparaciones); precio de venta − precio de compra − costes adicionales (móviles).
- Todo se calcula en céntimos para evitar errores de redondeo.
- **Meta del mes:** por defecto, igualar el beneficio del último mes con ganancias. También puede ser igualar el mejor mes o una cantidad fija. «A este ritmo» = beneficio de este mes ÷ días que han pasado × días del mes.
