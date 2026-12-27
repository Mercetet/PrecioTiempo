// Pestaña "Cuánto pagar": cuánto pagarle a alguien que trabajó por horas.
const EJEMPLO_PAGO = {
  precio: 1000,
  horarios: [
    { llegada: "17:00", ida: "20:00" },
    { llegada: "08:00", ida: "22:00" },
  ],
};

const aMinutos = (hora) => {
  const [horas, minutos] = hora.split(":").map(Number);
  return horas * 60 + minutos;
};

// Devuelve { estado, minutos }. Si la ida es más temprano que la llegada, terminó al día siguiente.
function medirHorario({ llegada, ida }) {
  if (!llegada && !ida) return { estado: "vacio", minutos: 0 };
  if (!llegada) return { estado: "falta-llegada", minutos: 0 };
  if (!ida) return { estado: "falta-ida", minutos: 0 };
  const minutos = aMinutos(ida) - aMinutos(llegada);
  if (minutos === 0) return { estado: "iguales", minutos: 0 };
  return minutos > 0
    ? { estado: "listo", minutos }
    : { estado: "dia-siguiente", minutos: minutos + 24 * 60 };
}

// Redondeado a centavos.
const calcularMonto = (precio, minutos) => Math.round(((precio * minutos) / 60) * 100) / 100;

// Solo calcula: no toca la página.
function calcularPago(precio, horarios) {
  const minutos = horarios.reduce((suma, horario) => suma + medirHorario(horario).minutos, 0);
  return { minutos, pago: calcularMonto(precio, minutos) };
}

function escribirDuracion(minutos) {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  const partes = [];
  if (horas) partes.push(`${horas} ${horas === 1 ? "hora" : "horas"}`);
  if (resto) partes.push(`${resto} ${resto === 1 ? "minuto" : "minutos"}`);
  return partes.join(" y ");
}

const listaHorarios = () => [...porId("horarios").children];

function leerHorarios() {
  return listaHorarios().map((fila) => ({
    llegada: fila.querySelector(".llegada").value,
    ida: fila.querySelector(".ida").value,
  }));
}

function agregarHorario({ llegada = "", ida = "" } = {}) {
  const fila = porId("molde-horario").content.firstElementChild.cloneNode(true);
  fila.querySelector(".llegada").value = llegada;
  fila.querySelector(".ida").value = ida;
  porId("horarios").append(fila);
  actualizarPago();
  return fila;
}

function describirHorario({ estado, minutos }, precio) {
  const cuanto = escribirDuracion(minutos) + (precio > 0 ? `: ${pesos(calcularMonto(precio, minutos))}` : "");
  return {
    vacio: "",
    "falta-llegada": "Falta la hora de llegada.",
    "falta-ida": "Falta la hora de ida.",
    iguales: "La llegada y la ida son iguales.",
    listo: cuanto,
    "dia-siguiente": `${cuanto}. Se fue al día siguiente.`,
  }[estado];
}

function mostrarPago(titulo, precio, { minutos, pago }, aviso = "") {
  porId("titulo-pago").textContent = titulo;
  porId("total-pago").innerHTML = `
    <p class="cifras"><span><strong style="--largo: ${pesos(pago).length}">${pesos(pago)}</strong></span></p>
    <p class="detalle">Son ${escribirDuracion(minutos)} de trabajo, a ${pesos(precio)} la hora.</p>
    ${aviso && `<p class="aviso-pago">${aviso}</p>`}`;
}

function actualizarPago() {
  const precio = leerNumero("cobra");
  const horarios = leerHorarios();
  const medidos = horarios.map(medirHorario);

  listaHorarios().forEach((fila, i) => {
    const { estado } = medidos[i];
    const nombre = `Horario ${i + 1}`;
    fila.setAttribute("aria-label", nombre);
    fila.querySelector("h3").textContent = nombre;
    fila.querySelector(".quitar").hidden = horarios.length === 1;
    fila.querySelector(".quitar").setAttribute("aria-label", `Quitar ${nombre.toLowerCase()}`);
    const nota = fila.querySelector(".nota");
    nota.textContent = describirHorario(medidos[i], precio);
    nota.classList.toggle("error", estado === "iguales");
  });

  const precioMal = precio !== null && !(precio > 0);
  porId("cobra").setAttribute("aria-invalid", precioMal);
  porId("error-cobra").textContent = precioMal ? "Ingresá un número mayor que cero." : "";

  if (precio === null && medidos.every(({ estado }) => estado === "vacio")) {
    const { precio: ejemplo, horarios: turnos } = EJEMPLO_PAGO;
    mostrarPago("Un ejemplo: tenés que pagarle", ejemplo, calcularPago(ejemplo, turnos));
    return;
  }

  const total = calcularPago(precio, horarios);
  if (!(precio > 0) || total.minutos === 0) {
    porId("titulo-pago").textContent =
      precio > 0
        ? "Poné a qué hora llegó y a qué hora se fue"
        : "Poné cuánto cobra por hora para ver cuánto pagarle";
    porId("total-pago").innerHTML = "";
    return;
  }

  const sinSumar = medidos.flatMap(({ estado }, i) =>
    ["falta-llegada", "falta-ida", "iguales"].includes(estado) ? [i + 1] : []
  );
  const aviso =
    sinSumar.length === 0
      ? ""
      : sinSumar.length === 1
        ? `El horario ${sinSumar[0]} no está sumado: revisalo.`
        : `Los horarios ${sinSumar.slice(0, -1).join(", ")} y ${sinSumar[sinSumar.length - 1]} no están sumados: revisalos.`;
  mostrarPago("Tenés que pagarle", precio, total, aviso);
}

porId("formulario-pago").addEventListener("input", actualizarPago);
porId("formulario-pago").addEventListener("submit", (evento) => evento.preventDefault());

porId("agregar").addEventListener("click", () => {
  agregarHorario().querySelector(".llegada").focus();
});

porId("horarios").addEventListener("click", (evento) => {
  const boton = evento.target.closest(".quitar");
  if (!boton) return;
  boton.closest("li").remove();
  actualizarPago();
  porId("agregar").focus();
});

agregarHorario();
