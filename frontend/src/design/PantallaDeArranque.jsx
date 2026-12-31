import isotipo from "@/assets/logos/isotipo-go-naranja.png";

/**
 * La misma pantalla que pinta `index.html` antes de que cargue la aplicación
 * (sus estilos viven ahí), para que no parpadee mientras se revisa la sesión.
 */
export default function PantallaDeArranque() {
  return (
    <div className="go-arranque" role="status">
      <img src={isotipo} alt="Grupo Ortiz" />
      <span>GOCreate</span>
      <i aria-hidden="true" />
    </div>
  );
}
