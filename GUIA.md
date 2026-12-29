# Guía de puesta en marcha · Control del negocio Almantec

La app es una página web (GitHub Pages) que guarda todos los datos en **un solo archivo cifrado** dentro de tu propio repositorio de GitHub. No hay ningún otro servidor ni servicio.

- El archivo se llama `datos.json` y vive en la rama `datos` del repositorio `whitzfn-netizen/CONTROLALMANTEC`.
- Se cifra en el navegador con la **clave de acceso del negocio** (AES-GCM 256). En GitHub solo se ve texto ilegible, aunque el repositorio sea público.
- El token de GitHub que permite guardar también va dentro de ese archivo cifrado. Nunca aparece en el código.
- Cada dispositivo comprueba cambios cada 15 segundos. Si dos personas guardan a la vez, la app junta los dos cambios sin perder ninguno.
- Sin internet se puede seguir trabajando: los cambios se quedan en el dispositivo y se suben solos al volver la conexión.

## 1. Repositorio y web

- Repositorio: `whitzfn-netizen/CONTROLALMANTEC` (público; el código no tiene nada secreto).
- Publicación: **Settings → Pages** → *Source: Deploy from a branch* → rama `main`, carpeta `/ (root)`.
- Si la publicación falla: **Settings → Actions → General → Workflow permissions → Read and write permissions**.

La web: **https://whitzfn-netizen.github.io/CONTROLALMANTEC/**

## 2. Crear el token de GitHub (una vez)

1. GitHub → tu foto → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. **Token name:** `control-almantec`.
3. **Resource owner:** `whitzfn-netizen` (tu cuenta).
4. **Expiration:** la más larga que permita (o *No expiration*).
5. **Repository access:** *Only select repositories* → solo `CONTROLALMANTEC`.
6. **Permissions → Repository permissions → Contents: Read and write**. Nada más.
7. **Generate token** y copia el texto que empieza por `github_pat_…`. No lo envíes por chat ni lo guardes en notas compartidas: se pega directamente en la web.

## 3. Activar los datos compartidos (primer dispositivo)

1. Abre la web. Verás **«Activar los datos compartidos»**.
2. **1. Token de GitHub:** pega el token.
3. **2. Clave de acceso del negocio:** inventa una clave de al menos 10 caracteres y repítela. Es la que usaréis todos para entrar. Apúntala en un sitio seguro: **si se pierde, los datos no se pueden recuperar** (salvo con una copia de seguridad descargada).
4. La app crea la rama `datos` y el archivo cifrado.

## 4. Entrar desde otros dispositivos

Abre la misma dirección en el móvil, la tablet o el ordenador y escribe **solo la clave de acceso del negocio**. No hace falta el token.

## 5. Importar la hoja de Google

En el primer dispositivo: menú **Datos → Restaurar una copia…** → elige el archivo `hoja-google-sep-oct-2026.json` → **Añadir y actualizar**. Son 40 reparaciones y 5 móviles de septiembre y octubre de 2026. La hoja no tenía día ni modelo, así que van con fecha día 1 del mes y modelo «Sin especificar»; puedes editarlos después. Las filas naranjas (posibles reparaciones futuras) entran como *pendientes*: cuentan como dinero previsto, no como facturado.

Ese archivo tiene nombres de clientes: no lo subas al repositorio.

## 6. Copias de seguridad

- **Datos → Descargar copia completa** guarda un archivo JSON con todo. Conviene hacerlo cada semana o antes de cambios grandes.
- **Datos → Restaurar una copia…** permite *Añadir y actualizar* (junta con lo actual, no borra nada) o *Dejar exactamente como la copia* (antes descarga automáticamente una copia de lo que había).
- **Datos → Exportar a Excel (CSV)** abre en Excel (separador `;`, decimales con coma).

## 7. Quitar el acceso a alguien

**Datos → Estado, clave y desconectar → Cambiar la clave de acceso.** Todos los dispositivos que tenían la clave anterior dejan de ver los datos y piden la nueva. Si además crees que el token se ha filtrado, bórralo en GitHub y crea otro: la app mostrará **«Renueva el acceso a GitHub»** para pegarlo.

## 8. Cuando caduque el token

La app avisa con **«Renueva el acceso a GitHub»**. Crea un token nuevo con los mismos pasos del apartado 2 y pégalo. Los datos no se tocan.

## Progreso del mes y meta

El **Dashboard** abre con la gráfica del mes: la línea verde gruesa es el beneficio que llevas día a día, la gris fina es el mes anterior, la amarilla discontinua es la **meta** y la de puntos verdes es dónde acabarías si sigues al mismo ritmo. Debajo pone lo que falta, cuánto hay que ganar cada día hasta fin de mes y lo que hay a medias. Toca un día de la gráfica para ver sus cifras. Las barras de abajo son lo ganado cada día; la más viva es tu mejor día del mes.

La barra grande es el **camino a la meta**: lo verde es lo que llevas, lo rayado hasta dónde llegas a este ritmo, la marca amarilla la meta y la blanca tu mejor mes, si es distinto.

Con **Cambiar** eliges la meta: igualar el mes anterior (cambia sola cada mes), igualar tu mejor mes o una cantidad fija. Se guarda cifrada con el resto de datos, la ven todos los dispositivos y entra en la copia de seguridad.

## Qué enseña cada portada

- **Dashboard:** además del progreso, **En qué se va cada euro** (de cada 100 € que facturas, cuánto son piezas, compra de móviles, otros costes y beneficio) y **Lo que más dinero te deja** (qué arreglos y ventas dejan más beneficio). Con «Este mes / Todo» cambias las dos y la de ingresos. El tipo de arreglo sale de lo que escribes en «Reparación realizada»; si lo dejas vacío, va a «Sin detallar».
- **Diario:** las horas de hoy con lo anotado en su sitio. Toca una anotación para abrirla.
- **Reparaciones:** las cuatro paradas, de pendiente a cobrada este mes. Toca una y la lista de abajo enseña solo esas.
- **Móviles:** lo que tienes para vender, con lo que te ha costado y los días que lleva. Toca uno para abrirlo.
- **Resumen mensual:** los doce meses del año. Toca uno para verlo en detalle.
- **Total general:** cómo ha crecido el beneficio desde el principio, el próximo hito y tus récords.
- **Diversificación:** qué idea merece más la pena, según la nota del experto. Dentro de cada idea, su nota, el dinero y lo que toca ahora.
- **Hacienda:** los próximos doce meses con cada fecha en la que hay que presentar algo. Toca una para ver qué es.

## Diario

La pestaña **Diario** abre el **calendario del mes** con todos los días a la vez. Cada día se colorea solo: **verde** si está todo hecho, **naranja** si queda algo pendiente o ya pasó la hora sin marcarlo, y **rojo** si el día terminó con algo sin hacer. Toca un día para ver lo anotado al lado (o debajo en el móvil) y toca una anotación para cambiarla. Con **Día a día** lo ves como lista: hoy y los días siguientes. **Anotar** sirve para apuntar una reparación, un móvil que entregar u otra cosa, con cliente y hora; el círculo lo marca como hecho. Desde una reparación anotada, **Pasar a reparaciones** abre la reparación ya rellenada. Todo se guarda cifrado y entra en la copia de seguridad.

## Diversificación: ideas de negocio con un equipo de IA

Cada idea tiene su **esquema** y su **equipo**: un agente de IA experto en ese negocio y cinco agentes a su cargo, uno por rama.

1. **Nueva idea:** nombre y dos frases. Cuanto más cuentes (dinero, tiempo, lo que ya tienes), mejor trabajan.
2. **Poner al equipo a trabajar:** el experto da a cada agente una tarea propia de esa idea. Los cinco investigan a la vez: mercado y clientes, números, legal y trámites, clientes y redes, y puesta en marcha. Toca un agente para leer su informe, ver de dónde lo saca, cambiarle la tarea o pedirle que mire algo más.
3. **La decisión:** el experto lo junta todo y pone nota de 0 a 10, dinero para empezar, lo que puede dejar al mes, qué puede salir mal y los pasos.
4. **El esquema:** los pasos del equipo llegan como propuestas, con borde discontinuo. **Añadir** los mete en el esquema y **Quitar** los descarta. Escribe los tuyos en cualquier rama, márcalos al hacerlos y pásalos al Diario. **Por fases** los ordena: validar, preparar, lanzar y crecer.
5. **Pregúntale al experto:** conoce la idea, el esquema y los cinco informes.

Hay dos formas de que trabajen:

- **Gratis, con tu Claude:** la app te da un encargo para copiar, lo pegas en tu Claude y traes la respuesta.
- **Solos, desde la app:** hace falta una clave de la API de Claude, que se paga por uso. Se pone en **Datos → Agentes de IA y su gasto**, donde están los pasos. Se guarda cifrada con el resto de datos, no sale en las copias de seguridad y puede usarla quien tenga la clave del negocio. Ahí eliges la calidad, ves lo gastado en el mes y pones un tope de aviso.

Si se corta a mitad, **Continuar** sigue donde se quedó. Mientras trabajan hay que dejar la página abierta. Los informes los escribe una IA y puede equivocarse: comprueba en sus fuentes lo importante antes de gastar dinero o firmar nada. Con la clave, lo que escribes en la idea se manda a Anthropic, la empresa de Claude; nunca se mandan tus reparaciones, móviles, clientes ni cuentas.

## Hacienda: qué hay que meter y cuándo presentarlo

Empieza por **Cómo estás dado de alta**. Son unas pocas preguntas y casi todas tienen «No lo sé». Con eso salen solo los modelos que te tocan.

- **Lo que toca:** la próxima fecha, lo que hay que presentar ese día, lo que falta por meter del trimestre y cuánto conviene apartar.
- **Facturas y gastos:** todo lo que paga la tienda. **Repetir** apunta la misma con la fecha del mes siguiente. Abajo, a quién le compraste cada móvil: de eso depende el IVA. **Todo el trimestre para la gestoría** descarga un archivo que se abre en Excel.
- **Posibles rellenos:** gastos de la tienda que se suelen olvidar. **Apuntar** abre la factura ya preparada y **No me toca** lo quita de la lista. Arriba ves cuánto menos pagas gracias a las facturas apuntadas. Solo valen los que has pagado de verdad y con factura a tu nombre.
- **Cobros:** lo que ya te han pagado cada mes, con el **efectivo** por un lado y la **transferencia, el Bizum** y la tarjeta por otro.
- **Calendario:** el año entero. **Avisos para el móvil** descarga las fechas para tu calendario, con aviso 7 días y 1 día antes.
- **Qué meter en cada modelo:** qué necesita cada uno, con tus cifras ya puestas y el enlace a la web de Hacienda.
- **Guía y dudas:** los papeles que hay que tener, lo que cambia en 2027 y las preguntas para tu gestor.

Al pulsar **Cobrado** en una reparación o en un móvil, la app pregunta cómo te han pagado: con un toque queda apuntado y marcado. Si te pagaron de dos maneras, pon cuánto fue en efectivo. También se puede decir en el formulario. Lo que ya estaba cobrado sale en Cobros como **Sin decir cómo**: dilo uno a uno, o usa **Poner todos de una vez**. Desde 1.000 € una tienda no puede cobrar en efectivo, ni una parte: si pones uno así, la app avisa.

Cuando presentes un modelo, pulsa **Marcar presentado** y pon lo que salió en el justificante. Si uno no va contigo, **No me toca**.

Las cifras son una **estimación**: cuentan con que los precios que pones llevan el IVA dentro y con lo que hay apuntado. La cifra buena es la de tu gestoría. Las fechas de 2027 son las del calendario oficial de Hacienda. Las de los años siguientes son previstas hasta que lo publique, y las reglas pueden cambiar.

## Límites que conviene saber

- Quien tenga la clave del negocio puede ver y cambiar todo. No hay usuarios separados.
- Los cambios de otro dispositivo tardan hasta unos 15 segundos en aparecer (o al pulsar **Datos → Comprobar cambios ahora**).
- GitHub guarda el historial del archivo cifrado; sin la clave no se puede leer ninguna versión.
- Pensado para un negocio pequeño: miles de registros van bien; cientos de miles no.
