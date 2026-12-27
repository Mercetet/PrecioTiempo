// Calculadora común. Respeta el orden de las operaciones: 2 + 3 × 4 = 14.
// Estado: "cuenta" es una lista [número, operador, número, operador...] y "actual", lo que se está escribiendo.
const CALCULADORA_VACIA = { cuenta: [], actual: "", resultado: null, error: "" };
const OPERACIONES = {
  "+": (a, b) => a + b,
  "−": (a, b) => a - b,
  "×": (a, b) => a * b,
  "÷": (a, b) => a / b,
};
const MAX_DIGITOS = 12;

// Evita restos como 0,30000000000000004.
const sinRestos = (n) => parseFloat(n.toPrecision(MAX_DIGITOS));

function resolver(cuenta) {
  const pendientes = [cuenta[0]];
  for (let i = 1; i < cuenta.length; i += 2) {
    const [operador, numero] = [cuenta[i], cuenta[i + 1]];
    if (operador === "×" || operador === "÷") {
      pendientes.push(OPERACIONES[operador](pendientes.pop(), numero));
    } else {
      pendientes.push(operador, numero);
    }
  }
  let total = pendientes[0];
  for (let i = 1; i < pendientes.length; i += 2) {
    total = OPERACIONES[pendientes[i]](total, pendientes[i + 1]);
  }
  return sinRestos(total);
}

// Solo calcula: recibe el estado y la tecla, y devuelve el estado nuevo.
function pulsar(estado, tecla) {
  if (tecla === "C") return CALCULADORA_VACIA;
  if (estado.error) return /[0-9,]/.test(tecla) ? pulsar(CALCULADORA_VACIA, tecla) : estado;

  let { cuenta, actual, resultado } = estado;
  const hayNumero = actual !== "" && actual !== "-";

  if (/^[0-9]$/.test(tecla)) {
    if (resultado !== null) return pulsar(CALCULADORA_VACIA, tecla);
    if (actual.replace(/\D/g, "").length >= MAX_DIGITOS) return estado;
    if (actual === "0" || actual === "-0") actual = actual.slice(0, -1);
    return { ...estado, actual: actual + tecla };
  }

  if (tecla === ",") {
    if (resultado !== null) return pulsar(CALCULADORA_VACIA, tecla);
    if (actual.includes(".")) return estado;
    return { ...estado, actual: (hayNumero ? actual : actual + "0") + "." };
  }

  if (tecla === "⌫") {
    if (resultado !== null) return CALCULADORA_VACIA;
    if (actual) return { ...estado, actual: actual.slice(0, -1) };
    if (!cuenta.length) return estado;
    // Borra el operador y vuelve al número anterior.
    return { ...estado, cuenta: cuenta.slice(0, -2), actual: String(cuenta[cuenta.length - 2]) };
  }

  // Un porcentaje después de + o − es sobre lo anterior: 200 + 10 % = 220.
  if (tecla === "%") {
    if (resultado !== null) return { ...CALCULADORA_VACIA, actual: String(sinRestos(resultado / 100)) };
    if (!hayNumero) return estado;
    const operador = cuenta[cuenta.length - 1];
    const base = operador === "+" || operador === "−" ? resolver(cuenta.slice(0, -1)) : 1;
    return { ...estado, actual: String(sinRestos((base * parseFloat(actual)) / 100)) };
  }

  if (tecla in OPERACIONES) {
    if (resultado !== null) return { ...CALCULADORA_VACIA, cuenta: [resultado, tecla] };
    if (hayNumero) return { ...estado, cuenta: [...cuenta, parseFloat(actual), tecla], actual: "" };
    if (cuenta.length) return { ...estado, cuenta: [...cuenta.slice(0, -1), tecla], actual: "" };
    return tecla === "−" ? { ...estado, actual: "-" } : estado;
  }

  if (tecla === "=") {
    if (resultado !== null || !hayNumero || !cuenta.length) return estado;
    const completa = [...cuenta, parseFloat(actual)];
    const total = resolver(completa);
    if (!Number.isFinite(total)) return { ...CALCULADORA_VACIA, error: "No se puede dividir por 0" };
    return { ...CALCULADORA_VACIA, cuenta: completa, resultado: total };
  }

  return estado;
}

function escribirNumero(texto) {
  if (texto === "" || texto === "-") return texto.replace("-", "−") || "0";
  const numero = Number(texto);
  if (Math.abs(numero) >= 1e15 || (numero !== 0 && Math.abs(numero) < 1e-8)) {
    return numero.toExponential(6).replace(".", ",").replace("-", "−");
  }
  // Se conserva lo que se va escribiendo, como "5," o "5,00".
  const [entero, decimales] = String(texto).includes("e")
    ? numero.toFixed(12).replace(/0+$/, "").split(".")
    : String(texto).split(".");
  const signo = entero.startsWith("-") ? "−" : "";
  const miles = Number(entero.replace("-", "")).toLocaleString("es-AR");
  return signo + miles + (decimales === undefined ? "" : "," + decimales);
}

let calculadora = CALCULADORA_VACIA;

function mostrarCalculadora() {
  const { cuenta, actual, resultado, error } = calculadora;
  const escrita = cuenta.map((x) => (typeof x === "number" ? escribirNumero(String(x)) : x)).join(" ");
  const visible = error || escribirNumero(resultado !== null ? String(resultado) : actual);

  document.getElementById("cuenta").textContent = resultado !== null ? escrita + " =" : escrita;
  const pantalla = document.getElementById("pantalla");
  pantalla.textContent = visible;
  pantalla.classList.toggle("larga", visible.length > 9);
  pantalla.classList.toggle("muy-larga", visible.length > 14);
}

function tocarTecla(tecla) {
  calculadora = pulsar(calculadora, tecla);
  mostrarCalculadora();
}

document.getElementById("teclas").addEventListener("click", (evento) => {
  const boton = evento.target.closest("button");
  if (!boton) return;
  tocarTecla(boton.dataset.tecla);
  // Si se usó el mouse o el dedo, se suelta el foco para que Enter sirva como "=".
  if (evento.detail > 0) boton.blur();
});

const TECLADO = { "*": "×", x: "×", "/": "÷", "-": "−", ".": ",", Enter: "=", Backspace: "⌫", Delete: "C", Escape: "C" };

document.addEventListener("keydown", (evento) => {
  if (document.getElementById("calculadora").hidden) return;
  if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
  // Con el foco en un botón o un enlace, Enter lo activa como siempre.
  if (evento.key === "Enter" && evento.target.closest("button, a")) return;
  const tecla = TECLADO[evento.key] || evento.key;
  if (!/^[0-9,+−×÷%=⌫C]$/.test(tecla)) return;
  evento.preventDefault();
  tocarTecla(tecla);
});

mostrarCalculadora();
