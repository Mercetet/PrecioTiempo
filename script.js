const SEMANAS_POR_MES = 52 / 12;

// Devuelve null si el campo está vacío y NaN si lo escrito no es un número.
function leerNumero(id) {
  const campo = document.getElementById(id);
  if (campo.validity.badInput) return NaN;
  return campo.value === "" ? null : parseFloat(campo.value);
}

// Solo calcula: no toca la página.
// Devuelve { error, campo } o { precioHora, gastoMensual, dias, horas, minutos }.
// Con producto en 0 no hay gasto: sirve para saber solo cuánto se gana por hora.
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

const CAMPOS = ["sueldo", "dias", "horas", "producto", "repeticion"];
let seccion = "gastos-hormiga";
const EJEMPLO = { sueldo: 1000000, dias: 5, horas: 8, producto: 5000, repeticion: 30 };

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

function mostrarError(campo, mensaje) {
  CAMPOS.forEach((id) => {
    const conError = id === campo;
    porId(id).setAttribute("aria-invalid", conError);
    porId("error-" + id).textContent = conError ? mensaje : "";
  });
  if (campo) porId(campo).focus();
}

function mostrarPorHora({ sueldo, dias, horas }, { precioHora }, titulo) {
  const numero = (n) => n.toLocaleString("es-AR");
  porId("titulo-resultado").textContent = titulo;
  porId("total").innerHTML = `
    <p class="cifras por-hora"><span><strong>${pesosRedondos(precioHora)}</strong></span></p>
    <p class="detalle">Cobrando ${pesos(sueldo)} al mes y trabajando ${numero(dias)} ${dias === 1 ? "día" : "días"} por semana, ${numero(horas)} ${horas === 1 ? "hora" : "horas"} por día.</p>`;
}

function mostrarResultado(datos, resultado, titulo) {
  const { precioHora, gastoMensual, dias, horas, minutos } = resultado;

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
    ${dibujarSueldo(datos.sueldo, gastoMensual)}
    <p class="detalle">En un año son ${pesos(gastoMensual * 12)}.</p>
    <p class="detalle">Ganás ${pesosRedondos(precioHora)} por hora.</p>`;
}

// El sueldo del mes son siempre 10 monedas, y la hormiga se come la parte que se lleva el gasto.
function dibujarSueldo(sueldo, gasto) {
  const porcentaje = (gasto / sueldo) * 100;
  let titulo, explicacion, montos;

  if (gasto >= sueldo) {
    const justo = gasto === sueldo;
    titulo = justo ? "Se come todo tu sueldo" : "Cuesta más que todo tu sueldo";
    explicacion = justo ? "la hormiga se las comería todas." : "la hormiga se las comería todas y pediría más.";
    montos = [["Cobrás", sueldo], ["Gastás", gasto]];
  } else {
    const parte =
      porcentaje < 1 ? "menos del 1" : porcentaje > 99 ? "más del 99" : "el " + Math.round(porcentaje);
    titulo = `Se come ${parte} % de tu sueldo`;
    explicacion = "la hormiga se comería la parte que falta.";
    montos = [["Te quedan", sueldo - gasto], ["Se van", gasto]];
  }

  return `
    <p class="mordisco">${titulo}</p>
    <p class="explicacion">Si tu sueldo fueran 10 monedas, ${explicacion}</p>
    <div class="monedas" aria-hidden="true">${dibujarMonedas(10 - porcentaje / 10)}</div>
    <p class="montos">${montos
      .map(([texto, monto]) => `<span>${texto} <b>${pesos(monto)}</b></span>`)
      .join(" ")}</p>`;
}

const HUECO = `<circle cx="20" cy="20" r="17.5" fill="none" stroke="#7fb59d" stroke-width="1.5" stroke-dasharray="4 4" />`;
const MONEDA = `<circle cx="20" cy="20" r="18.5" fill="#ffc51f" /><circle cx="20" cy="20" r="13.5" fill="none" stroke="#c98500" stroke-width="1.5" /><path d="M24.5 15.5c-.8-1.7-2.4-2.5-4.5-2.5-2.6 0-4.5 1.3-4.5 3.4 0 4.7 9.2 2.3 9.2 7.1 0 2.2-2 3.5-4.7 3.5-2.4 0-4.2-1-4.9-2.9M20 10.5v19" fill="none" stroke="#c98500" stroke-width="2.2" stroke-linecap="round" />`;

// "quedan" es la cantidad de monedas sin comer, con decimales: 8,5 son 8 enteras y una por la mitad.
function dibujarMonedas(quedan) {
  return Array.from({ length: 10 }, (_, i) => {
    const resto = quedan - i;
    const dibujo = resto >= 1 ? MONEDA : resto <= 0 ? HUECO : monedaMordida(1 - resto);
    return `<svg viewBox="0 0 40 40">${dibujo}</svg>`;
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

function vaciarResultado() {
  porId("titulo-resultado").textContent = "Completá tus datos para ver el resultado";
  porId("total").innerHTML = "";
}

function mostrar(datos, resultado, esEjemplo) {
  if (datos.producto === 0) {
    mostrarPorHora(datos, resultado, esEjemplo ? "Un ejemplo: por hora ganás" : "Por cada hora de trabajo ganás");
  } else {
    mostrarResultado(datos, resultado, esEjemplo ? "Un ejemplo" : "Tu “pequeño” gasto te cuesta");
  }
}

function leerDatos() {
  const datos = {};
  CAMPOS.forEach((id) => (datos[id] = leerNumero(id)));
  // En "Precio por hora" no hay ningún gasto.
  if (seccion === "precio-por-hora") datos.producto = 0;
  return datos;
}

function calcular() {
  const datos = leerDatos();
  const resultado = calcularTiempo(datos);
  if (resultado.error) {
    // No debe quedar a la vista un resultado que no corresponde a estos datos.
    vaciarResultado();
    mostrarError(resultado.campo, resultado.error);
    return;
  }

  mostrarError(null);
  mostrar(datos, resultado, false);

  // En el celular el resultado queda abajo del formulario: lo traemos a la vista.
  const panel = porId("resultado");
  if (panel.getBoundingClientRect().bottom > window.innerHeight) {
    const sinAnimacion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    panel.scrollIntoView({ behavior: sinAnimacion ? "auto" : "smooth", block: "start" });
  }
}

function marcarAtajo() {
  document.querySelectorAll("[data-veces]").forEach((boton) => {
    boton.setAttribute("aria-pressed", boton.dataset.veces === porId("repeticion").value);
  });
}

porId("formulario").addEventListener("submit", (evento) => {
  evento.preventDefault();
  calcular();
});

document.querySelectorAll("[data-veces]").forEach((boton) => {
  boton.addEventListener("click", () => {
    porId("repeticion").value = boton.dataset.veces;
    marcarAtajo();
  });
});
porId("repeticion").addEventListener("input", marcarAtajo);
marcarAtajo();

const SECCIONES = {
  "gastos-hormiga": {
    titulo: "¡Chau gastos hormiga!",
    bajada: "Calculá cuánto tiempo de trabajo te cuesta ese “pequeño” gasto.",
  },
  "precio-por-hora": {
    titulo: "Precio por hora",
    bajada: "Calculá cuánto ganás por cada hora de trabajo.",
  },
  "pago-por-horas": {
    titulo: "¿Cuánto le pago?",
    bajada: "Calculá cuánto pagarle a alguien que trabajó por horas.",
  },
};

// La sección va en la dirección de la página (#precio-por-hora), así se puede compartir y volver atrás.
function abrirSeccion() {
  const pedida = location.hash.slice(1);
  seccion = Object.hasOwn(SECCIONES, pedida) ? pedida : "gastos-hormiga";

  porId("titulo").textContent = SECCIONES[seccion].titulo;
  porId("bajada").textContent = SECCIONES[seccion].bajada;
  document.querySelectorAll("nav a").forEach((enlace) => {
    if (enlace.hash === "#" + seccion) enlace.setAttribute("aria-current", "page");
    else enlace.removeAttribute("aria-current");
  });

  const esPago = seccion === "pago-por-horas";
  porId("principal").hidden = esPago;
  porId("pago").hidden = !esPago;
  porId("aproximado").hidden = esPago;
  porId("gasto").hidden = seccion === "precio-por-hora";
  if (esPago) return;

  // Si ya hay datos cargados, sirven para las dos secciones; si no, se muestra el ejemplo.
  mostrarError(null);
  const datos = leerDatos();
  const resultado = calcularTiempo(datos);
  if (!resultado.error) {
    mostrar(datos, resultado, false);
  } else {
    const ejemplo = { ...EJEMPLO, producto: datos.producto === 0 ? 0 : EJEMPLO.producto };
    mostrar(ejemplo, calcularTiempo(ejemplo), true);
  }
}

addEventListener("hashchange", abrirSeccion);
abrirSeccion();
