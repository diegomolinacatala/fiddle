// El permiso automático y el toque pueden llegar juntos. Cada apertura tiene
// su propia identidad porque Android puede devolver la cámara después de salir.
export function crearCamaraCaja({ pedir, preparar, limpiar, fallo }) {
  let actual = null;
  let reanudar = false;

  function parar() {
    reanudar = false;
    const anterior = actual;
    actual = null;
    anterior?.stream?.getTracks().forEach((pista) => pista.stop());
    limpiar();
  }

  async function abrir() {
    if (actual) return;
    reanudar = false;
    const intento = {};
    actual = intento;
    const vigente = () => actual === intento;
    function cancelar(error) {
      if (!vigente()) return;
      parar();
      fallo(error);
    }
    try {
      const stream = await pedir();
      if (!vigente()) {
        stream.getTracks().forEach((pista) => pista.stop());
        return;
      }
      intento.stream = stream;
      const pista = stream.getVideoTracks()[0];
      if (!pista || pista.readyState === "ended") return cancelar();
      pista.onended = () => cancelar();
      await preparar(stream, vigente);
    } catch (error) {
      cancelar(error);
    }
  }

  function suspender() {
    if (!actual) return;
    parar();
    reanudar = true;
  }

  function volver() {
    if (reanudar) return abrir();
  }

  return { abrir, parar, suspender, volver };
}
