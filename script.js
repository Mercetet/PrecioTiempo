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
        error: "Por favor, ingresa valores numéricos válidos en todos los campos.",
        campo,
      };
    }
  }

  for (const campo in datos) {
    if (datos[campo] <= 0) {
      return {
        error: "Por favor, ingresa valores mayores que cero en todos los campos.",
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

function calcular() {
  const total = document.getElementById("total");
  // Si los datos nuevos no son válidos, no debe quedar a la vista el resultado anterior.
  total.innerText = "";

  const resultado = calcularTiempo({
    sueldo: leerNumero("sueldo"),
    dias: leerNumero("dias"),
    horas: leerNumero("horas"),
    producto: leerNumero("producto"),
    repeticion: leerNumero("repeticion"),
  });

  if (resultado.error) {
    alert(resultado.error);
    return;
  }

  const gasto = resultado.gastoMensual.toLocaleString("es-AR", {
    maximumFractionDigits: 2,
  });

  total.innerText = `Tu "pequeño" gasto cuesta $${gasto} al mes. Equivale a ${formatearTiempo(
    resultado
  )} de tu trabajo.`;
}
