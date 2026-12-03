import { useCallback, useEffect, useState } from "react";
import { esCodigo } from "@/api";
import { fetchLoans, fetchTitularFirmaEquipo } from "@/modules/equipos/api";
import { usePermisos } from "@/modules/equipos/permisos/usePermisos";

const VACIO = { loans: [], borradores: 0, esTitular: false };

/**
 * Datos de Equipos para las portadas: los préstamos (ya acotados por el
 * servidor a lo que la persona puede ver), sus borradores y si es la titular de
 * la firma de entrega. Sin permiso de préstamos no pide nada.
 */
export function usePendientesEquipos() {
  const { puede } = usePermisos();
  const activo = puede("equipos_prestamos", "ver_propios") || puede("equipos_prestamos", "ver_global");
  const [estado, setEstado] = useState({ ...VACIO, cargando: activo, error: null });

  const cargar = useCallback(async () => {
    if (!activo) return;
    setEstado((previo) => ({ ...previo, cargando: true, error: null }));
    try {
      const [lista, borradores, titular] = await Promise.all([
        fetchLoans({ limit: 200 }),
        // Los dos siguientes son complementos: si fallan, el resto se muestra.
        fetchLoans({ estado: "borrador", mios: true, limit: 1 }).catch(() => ({ total: 0 })),
        fetchTitularFirmaEquipo().catch(() => null),
      ]);
      setEstado({
        loans: lista.items,
        borradores: borradores.total || 0,
        esTitular: Boolean(titular?.soy_titular),
        cargando: false,
        error: null,
      });
    } catch (e) {
      // 503 PERMISOS_NO_DISPONIBLES nunca se pinta como «sin acceso».
      const error = esCodigo(e, "PERMISOS_NO_DISPONIBLES")
        ? "No se pudieron resolver los permisos. Es temporal."
        : `No se pudieron revisar los préstamos: ${e.message}`;
      setEstado({ ...VACIO, cargando: false, error });
    }
  }, [activo]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return { ...estado, activo, recargar: cargar };
}
