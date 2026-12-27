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

// La barra entera es el sueldo del mes; la parte mordida es lo que se lleva el gasto.
function dibujarSueldo(sueldo, gasto) {
  const porcentaje = (gasto / sueldo) * 100;
  const redondeado = Math.round(porcentaje).toLocaleString("es-AR");

  if (gasto >= sueldo) {
    return `
    <p class="mordisco">${gasto === sueldo ? "Se come todo tu sueldo" : "Cuesta más que todo tu sueldo"}</p>
    <div class="barra" aria-hidden="true"></div>
    <p class="montos"><span>Cobrás <b>${pesos(sueldo)}</b></span> <span>Gastás <b>${pesos(gasto)}</b></span></p>`;
  }

  // Siempre se ve un poco de cada parte, aunque una sea muy chica.
  const queda = Math.min(96, Math.max(4, 100 - porcentaje));
  const parte = porcentaje < 1 ? "menos del 1" : porcentaje > 99 ? "más del 99" : "el " + redondeado;
  return `
    <p class="mordisco">Se come ${parte} % de tu sueldo</p>
    <div class="barra" aria-hidden="true"><div style="width:${queda}%"></div></div>
    <p class="montos"><span>Te quedan <b>${pesos(sueldo - gasto)}</b></span> <span>Se van <b>${pesos(gasto)}</b></span></p>`;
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
