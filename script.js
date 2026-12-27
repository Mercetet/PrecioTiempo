const SEMANAS_POR_MES = 52 / 12;

// Devuelve null si el campo está vacío y NaN si lo escrito no es un número.
function leerNumero(id) {
  const campo = document.getElementById(id);
  if (campo.validity.badInput) return NaN;
  return campo.value === "" ? null : parseFloat(campo.value);
}

// Solo calcula: no toca la página.
// Devuelve { error, campo } o { gastoMensual, dias, horas, minutos }.
// "dias" son jornadas de trabajo. Si dias, horas y minutos son 0, es menos de 1 minuto.
function calcularTiempo({ sueldo, dias, horas, producto, repeticion }) {
  // Sin repeticiones indicadas, el gasto cuenta como una vez al mes.
  const datos = { sueldo, dias, horas, producto, repeticion: repeticion ?? 1 };

  for (const campo in datos) {
    if (!Number.isFinite(datos[campo])) {
      return {
        error: "Ingresá un número.",
        campo,
      };
    }
  }

  for (const campo in datos) {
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
    gastoMensual,
    dias: Math.floor(minutosTotales / minutosPorDia),
    horas: Math.floor(resto / 60),
    minutos: resto % 60,
  };
}

const CAMPOS = ["sueldo", "dias", "horas", "producto", "repeticion"];
const EJEMPLO = { sueldo: 1000000, dias: 5, horas: 8, producto: 5000, repeticion: 20 };

const porId = (id) => document.getElementById(id);
const pesos = (n) => "$" + n.toLocaleString("es-AR", { maximumFractionDigits: 2 });

function mostrarError(campo, mensaje) {
  CAMPOS.forEach((id) => {
    const conError = id === campo;
    porId(id).setAttribute("aria-invalid", conError);
    porId("error-" + id).textContent = conError ? mensaje : "";
  });
  if (campo) porId(campo).focus();
}

function mostrarResultado(datos, resultado, titulo) {
  const { gastoMensual, dias, horas, minutos } = resultado;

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
    <p class="detalle">En un año son ${pesos(gastoMensual * 12)}.</p>`;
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

// "quedan" es la cantidad de monedas sin comer, con decimales: 8,5 son 8 enteras y una por la mitad.
function dibujarMonedas(quedan) {
  return Array.from({ length: 10 }, (_, i) => {
    const resto = quedan - i;
    if (resto >= 1) return dibujoMoneda("");
    if (resto <= 0) return dibujoMoneda(null);
    // El mordisco siempre se nota, aunque sea muy chico, y siempre deja algo de la moneda.
    const x = Math.min(34, Math.max(10, resto * 40 + 3));
    return dibujoMoneda(`M0 0H${x}a7 7 0 0 0 0 13.4a7 7 0 0 0 0 13.4a7 7 0 0 0 0 13.4H0Z`);
  }).join("");
}

// corte: "" para la moneda entera, null si no queda nada, o el contorno de la parte que queda.
function dibujoMoneda(corte) {
  const hueco = `<circle cx="20" cy="20" r="17.5" fill="none" stroke="#7fb59d" stroke-width="1.5" stroke-dasharray="4 4" />`;
  const moneda = `<circle cx="20" cy="20" r="18.5" fill="#ffc51f" /><circle cx="20" cy="20" r="13.5" fill="none" stroke="#c98500" stroke-width="1.5" /><path d="M24.5 15.5c-.8-1.7-2.4-2.5-4.5-2.5-2.600 0-4.500 1.300-4.500 3.400 0 4.700 9.200 2.300 9.200 7.100 0 2.200-2 3.500-4.700 3.500-2.400 0-4.200-1-4.900-2.900M20 10.500v19" fill="none" stroke="#c98500" stroke-width="2.2" stroke-linecap="round" />`;
  const contenido =
    corte === null
      ? hueco
      : corte === ""
        ? moneda
        : `${hueco}<clipPath id="mordida"><path d="${corte}" /></clipPath><g clip-path="url(#mordida)">${moneda}</g>`;
  return `<svg viewBox="0 0 40 40">${contenido}</svg>`;
}

function vaciarResultado() {
  porId("titulo-resultado").textContent = "Completá tus datos para ver el resultado";
  porId("total").innerHTML = "";
}

function calcular() {
  const datos = {};
  CAMPOS.forEach((id) => (datos[id] = leerNumero(id)));

  const resultado = calcularTiempo(datos);
  if (resultado.error) {
    // No debe quedar a la vista un resultado que no corresponde a estos datos.
    vaciarResultado();
    mostrarError(resultado.campo, resultado.error);
    return;
  }

  mostrarError(null);
  mostrarResultado(datos, resultado, "Tu “pequeño” gasto te cuesta");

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

mostrarResultado(EJEMPLO, calcularTiempo(EJEMPLO), "Un ejemplo");
