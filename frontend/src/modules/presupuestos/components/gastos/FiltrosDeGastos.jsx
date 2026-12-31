import { useState } from "react";
import { PRESETS } from "../DateRangeFilter";
import { usaEstado, usaPrioridad } from "../../utils/gastos";

const A_MEDIDA = "Personalizado";
const CAMPO = "sm:!py-2";

const mismoDia = (a, b) => (a?.getTime() ?? null) === (b?.getTime() ?? null);
const delRango = (preset, { start, end }) => {
  const r = preset.getRange();
  return mismoDia(r.start, start) && mismoDia(r.end, end);
};
// `toISOString` en un medio día local nunca cambia de fecha.
const aTexto = (d) => (d ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).toISOString().slice(0, 10) : "");
const aFecha = (v) => (v ? new Date(`${v}T00:00:00`) : null);

/**
 * Los filtros de «Gastos» en una sola línea. Las fechas van en un desplegable de periodos; los
 * campos «Desde» y «Hasta» solo salen con «Personalizado».
 */
export default function FiltrosDeGastos({
  pestana,
  completo,
  brands,
  rubros,
  rango,
  onRango,
  filtros,
  poner,
  hayFiltros,
  onLimpiar,
}) {
  // Se recuerda lo elegido: en enero «Este mes» y «Este año» dan el mismo rango.
  const [elegido, setElegido] = useState(null);
  const recordado = PRESETS.find((p) => p.label === elegido);
  const periodo =
    elegido === A_MEDIDA
      ? A_MEDIDA
      : recordado && delRango(recordado, rango)
        ? recordado.label
        : PRESETS.find((p) => delRango(p, rango))?.label ?? A_MEDIDA;

  const elegirPeriodo = (e) => {
    const valor = e.target.value;
    setElegido(valor);
    const preset = PRESETS.find((p) => p.label === valor);
    if (preset) onRango(preset.getRange());
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="min-w-0 flex-[1_1_100%] sm:flex-[0_0_165px]">
        <select id="gastos-periodo" aria-label="Periodo" value={periodo} onChange={elegirPeriodo} className={`go-select ${CAMPO}`}>
          {PRESETS.map((p) => (
            <option key={p.label} value={p.label}>{p.label === "Todo" ? "Todas las fechas" : p.label}</option>
          ))}
          <option value={A_MEDIDA}>{A_MEDIDA}</option>
        </select>
      </div>

      {periodo === A_MEDIDA &&
        [
          ["gastos-desde", "Desde", rango.start, (d) => onRango({ start: d, end: rango.end })],
          ["gastos-hasta", "Hasta", rango.end, (d) => onRango({ start: rango.start, end: d })],
        ].map(([id, nombre, valor, cambiar]) => (
          <label key={id} className="flex min-w-0 flex-[1_1_100%] items-center gap-1.5 font-body text-xs sm:flex-[0_0_auto]">
            {nombre}
            <input
              id={id}
              type="date"
              value={aTexto(valor)}
              onChange={(e) => cambiar(aFecha(e.target.value))}
              className={`go-input ${CAMPO} sm:!w-[142px]`}
            />
          </label>
        ))}

      <div className="min-w-0 flex-[2_1_150px]">
        <input
          id="gastos-buscar"
          type="search"
          aria-label="Buscar"
          value={filtros.texto}
          onChange={poner("texto")}
          placeholder="Buscar..."
          className={`go-input ${CAMPO}`}
        />
      </div>

      <div className="min-w-0 flex-[1_1_170px]">
        <select
          id="gastos-etiqueta"
          aria-label={completo ? "Marca o rubro" : "Marca"}
          value={filtros.etiqueta}
          onChange={poner("etiqueta")}
          className={`go-select ${CAMPO}`}
        >
          <option value="">{completo ? "Marcas y rubros" : "Todas las marcas"}</option>
          <optgroup label="Marcas">
            {brands.map((b) => (
              <option key={b.id} value={`marca:${b.name}`}>{b.name}</option>
            ))}
          </optgroup>
          {completo && (
            <optgroup label="Rubros (operativos)">
              {rubros.map((r) => (
                <option key={r.id} value={`rubro:${r.nombre}`}>{r.nombre}</option>
              ))}
            </optgroup>
          )}
        </select>
      </div>

      {usaPrioridad(pestana) && (
        <div className="min-w-0 flex-[1_1_130px]">
          <select id="gastos-prioridad" aria-label="Prioridad" value={filtros.prioridad} onChange={poner("prioridad")} className={`go-select ${CAMPO}`}>
            <option value="">Prioridad</option>
            <option value="alta">Alta</option>
            <option value="media">Media</option>
            <option value="baja">Baja</option>
          </select>
        </div>
      )}

      {usaEstado(pestana) && (
        <div className="min-w-0 flex-[1_1_130px]">
          <select id="gastos-estado" aria-label="Estado" value={filtros.estado} onChange={poner("estado")} className={`go-select ${CAMPO}`}>
            <option value="">Todo estado</option>
            {pestana === "todo" && <option value="cuenta">Solo lo que suma</option>}
            <option value="aprobado">Aprobados</option>
            <option value="pendiente">Pendientes</option>
            <option value="rechazado">Rechazados</option>
          </select>
        </div>
      )}

      {hayFiltros && (
        <button
          type="button"
          onClick={() => {
            setElegido(null);
            onLimpiar();
          }}
          className="btn-go-ghost px-3 py-1.5 text-xs"
        >
          Limpiar filtros
        </button>
      )}
    </div>
  );
}
