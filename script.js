const SEMANAS_POR_MES = 52 / 12;

// Devuelve null si el campo está vacío y NaN si lo escrito no es un número.
function leerCampo(campo) {
  if (campo.validity.badInput) return NaN;
  return campo.value === "" ? null : parseFloat(campo.value);
}

const leerNumero = (id) => leerCampo(document.getElementById(id));

// Solo calcula: no toca la página.
// Devuelve { error, campo } o { precioHora, gastoMensual, dias, horas, minutos }.
// Con producto en 0 no hay gasto: lo usa "Cuánto gano" para saber solo cuánto se gana por hora.
// "dias" son jornadas de trabajo. Si dias, horas y minutos son 0, es menos de 1 minuto.
function calcularTiempo({ sueldo, dias, horas, producto, repeticion }) {
  // Sin repeticiones indicadas, el gasto cuenta como una vez al mes.
  // Si el producto vale 0, las repeticiones no cambian nada y no hace falta revisarlas.
  const datos = { sueldo, dias, horas, producto, repeticion: producto === 0 ? 1 : repeticion ?? 1 };

  for (const campo in datos) {
    if (!Number.isFinite(datos[campo])) {
      return {
        error: "Ingresá un número.",
        campo,
      };
    }
  }

  for (const campo in datos) {
    if (campo === "producto" && datos.producto === 0) continue;
    if (datos[campo] <= 0) {
      return {
        error: "Ingresá un número mayor que cero.",
        campo,
      };
    }
  }

  if (dias > 7) {
    return {
      error: "Los días trabajados por semana no pueden ser más de 7.",
      campo: "dias",
    };
  }

  if (horas > 24) {
    return {
      error: "Las horas trabajadas por día no pueden ser más de 24.",
      campo: "horas",
    };
  }

  const precioHora = sueldo / (horas * dias * SEMANAS_POR_MES);
  const gastoMensual = producto * datos.repeticion;

  // Se redondea una sola vez, en minutos, para que nunca aparezca "60 minutos".
  const minutosTotales = Math.round((gastoMensual / precioHora) * 60);
  const minutosPorDia = Math.max(1, Math.round(horas * 60));
  const resto = minutosTotales % minutosPorDia;

  return {
    precioHora,
    gastoMensual,
    dias: Math.floor(minutosTotales / minutosPorDia),
    horas: Math.floor(resto / 60),
    minutos: resto % 60,
  };
}

// Solo calcula: junta varios gastos, cada uno como { nombre, producto, repeticion }.
// Devuelve { error, campo, gasto } o { trabajo, total, detalle }, con lo que cuesta cada uno en "detalle".
// Sin gastos, el total sirve para saber cuánto se gana por hora.
function calcularGastos(trabajo, gastos) {
  const detalle = [];
  for (const [i, gasto] of gastos.entries()) {
    const resultado = calcularTiempo({ ...trabajo, producto: gasto.producto, repeticion: gasto.repeticion });
    if (resultado.error) return { ...resultado, gasto: i };
    if (gasto.producto === 0) {
      return { error: "Ingresá un número mayor que cero.", campo: "producto", gasto: i };
    }
    detalle.push({ nombre: gasto.nombre, ...resultado });
  }
  // Redondeado a centavos, para que las semanas no dejen restos.
  const suma = Math.round(detalle.reduce((total, { gastoMensual }) => total + gastoMensual, 0) * 100) / 100;
  const total = calcularTiempo({ ...trabajo, producto: suma, repeticion: 1 });
  return total.error ? total : { trabajo, detalle, total };
}

const TRABAJO = ["sueldo", "dias", "horas"];
let seccion = "gastos-hormiga";
const EJEMPLO = {
  trabajo: { sueldo: 1000000, dias: 5, horas: 8 },
  gastos: [{ nombre: "Café", producto: 5000, repeticion: 30 }],
};

const porId = (id) => document.getElementById(id);
// Los centavos van siempre con dos cifras: $1.016,67 o $444,50, pero $17.000.
const pesos = (n) =>
  "$" +
  n.toLocaleString("es-AR", {
    minimumFractionDigits: Number.isInteger(Math.round(n * 100) / 100) ? 0 : 2,
    maximumFractionDigits: 2,
  });

// Los centavos solo importan si el monto es chico.
const pesosRedondos = (n) => pesos(n >= 100 ? Math.round(n) : n);

// Los nombres de los gastos los escribe cada persona: van como texto, nunca como HTML.
const escapar = (texto) =>
  texto.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const filasDeGastos = () => [...porId("gastos").children];

function limpiarErrores() {
  document.querySelectorAll("#formulario input").forEach((campo) => campo.setAttribute("aria-invalid", false));
  document.querySelectorAll("#formulario .error").forEach((error) => (error.textContent = ""));
}

// "fila" es el gasto que tiene el error; no hace falta si el error está en los datos del trabajo.
function mostrarError(campo, mensaje, fila) {
  limpiarErrores();
  const esDelTrabajo = TRABAJO.includes(campo);
  const entrada = esDelTrabajo ? porId(campo) : fila.querySelector("." + campo);
  entrada.setAttribute("aria-invalid", true);
  (esDelTrabajo ? porId("error-" + campo) : fila.querySelector(".error-" + campo)).textContent = mensaje;
  entrada.focus();
}

function formatearTiempo({ dias, horas, minutos }) {
  const partes = [
    [dias, "día", "días"],
    [horas, "hora", "horas"],
    [minutos, "minuto", "minutos"],
  ]
    .filter(([n]) => n > 0)
    .map(([n, uno, varios]) => `${n.toLocaleString("es-AR")} ${n === 1 ? uno : varios}`);
  if (!partes.length) return "menos de 1 minuto";
  return partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}`;
}

function mostrarPorHora({ sueldo, dias, horas }, { precioHora }, titulo) {
  const numero = (n) => n.toLocaleString("es-AR");
  porId("titulo-resultado").textContent = titulo;
  porId("total").innerHTML = `
    <p class="cifras"><span><strong style="--largo: ${pesosRedondos(precioHora).length}">${pesosRedondos(precioHora)}</strong></span></p>
    <p class="detalle">Cobrando ${pesos(sueldo)} al mes y trabajando ${numero(dias)} ${dias === 1 ? "día" : "días"} por semana, ${numero(horas)} ${horas === 1 ? "hora" : "horas"} por día.</p>`;
}

function mostrarResultado({ trabajo, total, detalle }, titulo) {
  const { gastoMensual, dias, horas, minutos } = total;

  // Los tiempos en cero no se muestran, salvo que no haya nada más para mostrar.
  const partes = [
    [dias, "día", "días"],
    [horas, "hora", "horas"],
    [minutos, "minuto", "minutos"],
  ].filter(([n]) => n > 0);
  if (!partes.length) partes.push(["<1", "minuto", "minuto"]);

  porId("titulo-resultado").textContent = titulo;
  porId("total").innerHTML = `
    <p class="cifras">${partes
      .map(([n, uno, varios]) => `<span><strong>${n.toLocaleString("es-AR")}</strong> ${n === 1 ? uno : varios}</span>`)
      .join(" ")}</p>
    <p class="detalle">de tu trabajo, todos los meses.</p>
    ${dibujarDias(trabajo, total, detalle.length > 1)}
    ${mostrarSueldo(trabajo.sueldo, gastoMensual, detalle.length > 1)}
    ${detalle.length > 1 ? listarGastos(detalle) : ""}
    <p class="detalle">En un año son ${pesosRedondos(gastoMensual * 12)}.</p>`;
}

function listarGastos(detalle) {
  return `
    <ul class="detalle-gastos">${detalle
      .map(
        (gasto) =>
          `<li><b>${escapar(gasto.nombre)}</b> <b>${pesosRedondos(gasto.gastoMensual)}</b> <span>${formatearTiempo(gasto)}</span></li>`
      )
      .join("")}</ul>`;
}

// Cada moneda es un día de trabajo del mes, y la hormiga se come los que se van en los gastos.
function dibujarDias(trabajo, { gastoMensual, dias, horas, minutos }, sonVarios) {
  const delMes = Math.max(1, Math.round(trabajo.dias * SEMANAS_POR_MES));
  const jornada = Math.max(1, Math.round(trabajo.horas * 60));
  const parte = (horas * 60 + minutos) / jornada;
  const seVaTodo = gastoMensual >= trabajo.sueldo || dias >= delMes;
  // Si el gasto no llega a un minuto, igual se ve un mordisquito.
  const comidos = seVaTodo ? delMes : dias + (dias === 0 ? Math.max(parte, 0.01) : parte);

  const enGasto = sonVarios ? "en estos gastos" : "en este gasto";
  const cuantos = `${parte > 0 ? "más de " : ""}${dias} ${dias === 1 ? "se va" : "se van"}`;
  let frase;
  if (gastoMensual > trabajo.sueldo) {
    frase = `Todos tus días de trabajo del mes se van ${enGasto}, y no alcanzan.`;
  } else if (seVaTodo) {
    frase = `Todos tus días de trabajo del mes se van ${enGasto}.`;
  } else if (delMes === 1) {
    frase = `De tu día de trabajo del mes, una parte se va ${enGasto}.`;
  } else {
    frase = `De tus ${delMes} días de trabajo del mes, ${dias === 0 ? "una parte de 1 se va" : cuantos} ${enGasto}.`;
  }

  return `
    <p class="mordisco">${frase}</p>
    <div class="monedas" aria-hidden="true">${dibujarMonedas(delMes, delMes - comidos)}</div>`;
}

function mostrarSueldo(sueldo, gasto, sonVarios) {
  const porcentaje = (gasto / sueldo) * 100;
  const seCome = sonVarios ? "Se comen" : "Se come";
  let titulo, montos;

  if (gasto >= sueldo) {
    titulo =
      gasto === sueldo ? `${seCome} todo tu sueldo` : `${sonVarios ? "Cuestan" : "Cuesta"} más que todo tu sueldo`;
    montos = [["Cobrás", sueldo], ["Gastás", gasto]];
  } else {
    const parte =
      porcentaje < 1 ? "menos del 1" : porcentaje > 99 ? "más del 99" : "el " + Math.round(porcentaje);
    titulo = `${seCome} ${parte} % de tu sueldo`;
    montos = [["Te quedan", sueldo - gasto], ["Se van", gasto]];
  }

  return `
    <p class="mordisco">${titulo}</p>
    <p class="montos">${montos
      .map(([texto, monto]) => `<span>${texto} <b>${pesosRedondos(monto)}</b></span>`)
      .join(" ")}</p>`;
}

const HUECO = `<circle cx="20" cy="20" r="17.5" fill="none" stroke="#4f7a66" stroke-width="1.5" stroke-dasharray="4 4" />`;
const MONEDA = `<circle cx="20" cy="20" r="18.5" fill="#ffc51f" stroke="#013a25" stroke-width="1.5" /><circle cx="20" cy="20" r="13.5" fill="none" stroke="#8a4a12" stroke-width="1.5" /><path d="M24.5 15.5c-.8-1.7-2.4-2.5-4.5-2.5-2.6 0-4.5 1.3-4.5 3.4 0 4.7 9.2 2.3 9.2 7.1 0 2.2-2 3.5-4.7 3.5-2.4 0-4.2-1-4.9-2.9M20 10.5v19" fill="none" stroke="#8a4a12" stroke-width="2.2" stroke-linecap="round" />`;

const MONEDAS_POR_FILA = 6;

// "quedan" es la cantidad de monedas sin comer, con decimales: 8,5 son 8 enteras y una por la mitad.
// Primero van las comidas, después la mordida y al final las que quedan.
// Las filas se reparten parejas: 22 monedas son 6, 6, 5 y 5, y no 6, 6, 6 y 4.
function dibujarMonedas(cantidad, quedan) {
  const monedas = Array.from({ length: cantidad }, (_, i) => {
    const resto = quedan - (cantidad - 1 - i);
    const dibujo = resto >= 1 ? MONEDA : resto <= 0 ? HUECO : monedaMordida(1 - resto);
    return `<svg viewBox="0 0 40 40">${dibujo}</svg>`;
  });

  const filas = Math.ceil(cantidad / MONEDAS_POR_FILA);
  return Array.from({ length: filas }, (_, i) => {
    const enEstaFila = Math.ceil(monedas.length / (filas - i));
    return `<div>${monedas.splice(0, enEstaFila).join("")}</div>`;
  }).join("");
}

// El mordisco entra desde arriba a la derecha y es más grande cuanto más se comió (de 0 a 1).
// Siempre se nota, aunque sea muy chico, y siempre deja algo de la moneda.
function monedaMordida(comido) {
  const radio = 11 + 13 * comido;
  const profundidad = 5 + 22 * comido;
  const distancia = 18.5 + radio - profundidad;
  const cx = 20 + distancia * Math.SQRT1_2;
  const cy = 20 - distancia * Math.SQRT1_2;

  // Las marcas de los dientes: círculos chicos sobre el borde del mordisco.
  const dientes = [45, 75, 105, 135, 165, 195, 225]
    .map((grados) => {
      const a = (grados * Math.PI) / 180;
      return `<circle cx="${cx + radio * Math.cos(a)}" cy="${cy + radio * Math.sin(a)}" r="4.5" />`;
    })
    .join("");
  const mordisco = `<circle cx="${cx}" cy="${cy}" r="${radio}" />${dientes}`;
  const mascara = (id, borde) =>
    `<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40"><rect width="40" height="40" fill="#fff" /><g stroke="#000" stroke-width="${borde}">${mordisco}</g></mask>`;

  // Debajo de la cara amarilla asoma el borde naranja, como en el ícono de CoinBite.
  return `${mascara("corte", 0)}${mascara("corte-cara", 4)}${HUECO}
    <circle cx="20" cy="20" r="18.5" fill="#e07b1a" mask="url(#corte)" />
    <g mask="url(#corte-cara)">${MONEDA}</g>`;
}

// El botón dice si el resultado que se ve corresponde a los datos cargados.
function rotularBoton(texto) {
  const boton = document.querySelector(".calcular");
  boton.textContent = texto;
  boton.classList.toggle("calculado", texto === "Calculado");
}

// Un cambio solo importa si ya había un resultado calculado.
function avisarCambio() {
  if (document.querySelector(".calcular.calculado")) rotularBoton("Calcular de nuevo");
}

function vaciarResultado() {
  rotularBoton("Calcular");
  porId("titulo-resultado").textContent = "Completá tus datos para ver el resultado";
  porId("total").innerHTML = "";
}

function mostrar(resultado, esEjemplo) {
  const { trabajo, total, detalle } = resultado;
  rotularBoton(esEjemplo ? "Calcular" : "Calculado");
  if (!detalle.length) {
    mostrarPorHora(trabajo, total, esEjemplo ? "Un ejemplo: por hora ganás" : "Por cada hora de trabajo ganás");
  } else {
    const titulo = detalle.length > 1 ? "Tus “pequeños” gastos te cuestan" : "Tu “pequeño” gasto te cuesta";
    mostrarResultado(resultado, esEjemplo ? "Un ejemplo" : titulo);
  }
}

// Pasa las veces por semana a veces por mes. Vacío es una vez: por mes o por semana, según lo elegido.
function vecesPorMes(veces, cada) {
  return cada === "semana" ? (veces ?? 1) * SEMANAS_POR_MES : veces;
}

// Las filas sin tocar no cuentan, salvo que no haya ninguna otra.
function leerGastos() {
  const gastos = filasDeGastos().map((fila, i) => ({
    fila,
    nombre: fila.querySelector(".nombre").value.trim() || `Gasto ${i + 1}`,
    producto: leerCampo(fila.querySelector(".producto")),
    repeticion: vecesPorMes(leerCampo(fila.querySelector(".repeticion")), fila.dataset.cada),
    vacio: [...fila.querySelectorAll("input")].every((campo) => campo.value === "" && !campo.validity.badInput),
  }));
  const cargados = gastos.filter(({ vacio }) => !vacio);
  return cargados.length ? cargados : gastos.slice(0, 1);
}

function resolverFormulario() {
  const trabajo = Object.fromEntries(TRABAJO.map((id) => [id, leerNumero(id)]));
  // En "Cuánto gano" no hay ningún gasto.
  const gastos = seccion === "cuanto-gano" ? [] : leerGastos();
  const resultado = calcularGastos(trabajo, gastos);
  return resultado.error ? { ...resultado, fila: gastos[resultado.gasto]?.fila } : resultado;
}

function calcular() {
  const resultado = resolverFormulario();
  if (resultado.error) {
    // No debe quedar a la vista un resultado que no corresponde a estos datos.
    vaciarResultado();
    mostrarError(resultado.campo, resultado.error, resultado.fila);
    return;
  }

  limpiarErrores();
  mostrar(resultado, false);

  // En el celular el resultado queda abajo del formulario: lo traemos a la vista.
  const panel = porId("resultado");
  if (panel.getBoundingClientRect().bottom > window.innerHeight) {
    const sinAnimacion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    panel.scrollIntoView({ behavior: sinAnimacion ? "auto" : "smooth", block: "start" });
  }
}

// Si los datos alcanzan, muestra su resultado; si no, el ejemplo.
function refrescar() {
  limpiarErrores();
  const resultado = resolverFormulario();
  if (!resultado.error) return mostrar(resultado, false);
  const gastos = seccion === "cuanto-gano" ? [] : EJEMPLO.gastos;
  mostrar(calcularGastos(EJEMPLO.trabajo, gastos), true);
}

// Marca el botón elegido (por semana o al mes) y el atajo que coincide, si hay uno.
// Los atajos son siempre por semana: "Cada día" son 7 veces.
function marcarFrecuencia(fila) {
  fila.querySelectorAll("button[data-cada]").forEach((boton) => {
    boton.setAttribute("aria-pressed", boton.dataset.cada === fila.dataset.cada);
  });
  fila.querySelectorAll("[data-veces]").forEach((boton) => {
    const elegido =
      fila.dataset.cada === "semana" && boton.dataset.veces === fila.querySelector(".repeticion").value;
    boton.setAttribute("aria-pressed", elegido);
  });
}

function numerarGastos() {
  const filas = filasDeGastos();
  filas.forEach((fila, i) => {
    fila.setAttribute("aria-label", `Gasto ${i + 1}`);
    fila.querySelector("h3").textContent = `Gasto ${i + 1}`;
    fila.querySelector(".quitar").hidden = filas.length === 1;
    fila.querySelector(".quitar").setAttribute("aria-label", `Quitar gasto ${i + 1}`);
  });
}

function agregarGasto() {
  const fila = porId("molde-gasto").content.firstElementChild.cloneNode(true);
  porId("gastos").append(fila);
  marcarFrecuencia(fila);
  numerarGastos();
  return fila;
}

porId("formulario").addEventListener("submit", (evento) => {
  evento.preventDefault();
  calcular();
});

porId("formulario").addEventListener("input", avisarCambio);

porId("agregar-gasto").addEventListener("click", () => {
  agregarGasto().querySelector(".nombre").focus();
  avisarCambio();
});

porId("gastos").addEventListener("click", (evento) => {
  const boton = evento.target.closest("button");
  if (!boton) return;
  const fila = boton.closest("li");
  if (boton.dataset.veces) {
    if (boton.getAttribute("aria-pressed") === "true") return;
    fila.querySelector(".repeticion").value = boton.dataset.veces;
    fila.dataset.cada = "semana";
    marcarFrecuencia(fila);
  } else if (boton.dataset.cada) {
    if (boton.dataset.cada === fila.dataset.cada) return;
    fila.dataset.cada = boton.dataset.cada;
    marcarFrecuencia(fila);
  } else {
    fila.remove();
    numerarGastos();
    porId("agregar-gasto").focus();
  }
  avisarCambio();
});

porId("gastos").addEventListener("input", (evento) => marcarFrecuencia(evento.target.closest("li")));

agregarGasto();

const SECCIONES = {
  "gastos-hormiga": {
    titulo: "¡Chau gastos hormiga!",
    bajada: "Mirá cuánto trabajo te cuestan los gastos chicos que repetís.",
  },
  "cuanto-gano": {
    titulo: "Cuánto gano",
    bajada: "Mirá cuánto ganás por hora según tu sueldo.",
  },
  "cuanto-pagar": {
    titulo: "Cuánto pagar",
    bajada: "Calculá cuánto pagarle a alguien por las horas que trabajó.",
  },
};

// La sección va en la dirección de la página (#cuanto-gano), así se puede compartir y volver atrás.
function abrirSeccion() {
  const pedida = location.hash.slice(1);
  seccion = Object.hasOwn(SECCIONES, pedida) ? pedida : "gastos-hormiga";

  porId("titulo").textContent = SECCIONES[seccion].titulo;
  porId("bajada").textContent = SECCIONES[seccion].bajada;
  document.querySelectorAll("nav a").forEach((enlace) => {
    if (enlace.hash === "#" + seccion) enlace.setAttribute("aria-current", "page");
    else enlace.removeAttribute("aria-current");
  });

  const esPago = seccion === "cuanto-pagar";
  porId("principal").hidden = esPago;
  porId("pago").hidden = !esPago;
  porId("aproximado").hidden = esPago;
  porId("gasto").hidden = seccion === "cuanto-gano";
  if (esPago) return;

  // Si ya hay datos cargados, sirven para las dos secciones; si no, se muestra el ejemplo.
  refrescar();
}

addEventListener("hashchange", abrirSeccion);
abrirSeccion();
