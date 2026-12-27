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

function formatearTiempo({ dias, horas, minutos }) {
  const partes = [];
  if (dias > 0) partes.push(`${dias} ${dias === 1 ? "día" : "días"}`);
  if (horas > 0) partes.push(`${horas} ${horas === 1 ? "hora" : "horas"}`);
  if (minutos > 0) {
    partes.push(`${minutos} ${minutos === 1 ? "minuto" : "minutos"}`);
  }

  if (partes.length === 0) return "menos de 1 minuto";
  if (partes.length === 1) return partes[0];
  return `${partes.slice(0, -1).join(", ")} y ${partes[partes.length - 1]}`;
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

  const porcentaje = (gastoMensual / datos.sueldo) * 100;
  const textoPorcentaje =
    porcentaje < 1 ? "menos del 1" : "el " + Math.round(porcentaje).toLocaleString("es-AR");

  porId("titulo-resultado").textContent = titulo;
  porId("total").innerHTML = `
    <p class="cifras">${partes
      .map(([n, uno, varios]) => `<span><strong>${n.toLocaleString("es-AR")}</strong> ${n === 1 ? uno : varios}</span>`)
      .join(" ")}</p>
    <p class="detalle">de tu trabajo, todos los meses.</p>
    <p class="detalle">Gastás ${pesos(gastoMensual)} por mes, ${textoPorcentaje} % de tu sueldo.</p>
    <p class="detalle">En un año son ${pesos(gastoMensual * 12)}.</p>`;

  mostrarMonedas(datos, resultado);
}

// Con días enteros, cada grupo de monedas es una semana. Con decimales (2,5 días) van todas juntas.
function textoSemanas(diasPorSemana, delMes) {
  if (!Number.isInteger(diasPorSemana)) return "";
  const grupo = `Cada grupo es una semana de ${diasPorSemana} ${diasPorSemana === 1 ? "día" : "días"}`;
  return delMes % diasPorSemana === 0
    ? grupo + "."
    : grupo + "; el último queda incompleto porque el mes tiene un poco más de 4 semanas.";
}

// Cada moneda es un día de trabajo del mes. La hormiga se come los que se van en el gasto.
function mostrarMonedas(datos, resultado) {
  const { dias, horas, minutos } = resultado;
  const delMes = Math.max(1, Math.round(datos.dias * SEMANAS_POR_MES));
  const comidas = Math.min(dias, delMes);
  const mordida = comidas < delMes && horas + minutos > 0 ? 1 : 0;

  const monedas = Array.from({ length: delMes }, (_, i) => {
    const tipo = i < comidas ? "comida" : i < comidas + mordida ? "mordida" : "entera";
    return `<svg style="--i:${i}" viewBox="0 0 40 40"><use href="#moneda-${tipo}" /></svg>`;
  });

  const porSemana = Number.isInteger(datos.dias);
  const porGrupo = porSemana ? datos.dias : delMes;
  const grupos = [];
  for (let i = 0; i < delMes; i += porGrupo) {
    const grupo = monedas.slice(i, i + porGrupo);
    grupos.push(`<div class="grupo" style="--monedas:${grupo.length}">${grupo.join("")}</div>`);
  }

  // Las semanas cortas van una al lado de la otra; las largas, una por fila.
  porId("monedas").classList.toggle("una-por-fila", porSemana && datos.dias >= 4);
  porId("monedas").classList.toggle("sin-semanas", !porSemana);
  porId("monedas").style.setProperty("--dias", porGrupo);
  porId("monedas").innerHTML = grupos.join("");

  porId("monedas").setAttribute(
    "aria-label",
    `De ${delMes} días de trabajo al mes, este gasto se lleva ${formatearTiempo(resultado)}.`
  );
  porId("leyenda").textContent = [
    "Cada moneda es un día de trabajo del mes.",
    comidas === delMes
      ? "Este gasto se los come todos."
      : comidas > 0
        ? "Las punteadas se las comió este gasto."
        : "La mordida es lo que se come este gasto.",
    textoSemanas(datos.dias, delMes),
  ]
    .filter(Boolean)
    .join(" ");
}

function vaciarResultado() {
  porId("titulo-resultado").textContent = "Completá tus datos para ver el resultado";
  ["total", "monedas", "leyenda"].forEach((id) => (porId(id).innerHTML = ""));
  porId("monedas").removeAttribute("aria-label");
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
  porId("monedas").classList.add("nuevas");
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
