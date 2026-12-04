// node --test src/shell/inicio/logica.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  accionesDeInicio,
  ordenarPendientes,
  pendientesDeEquipos,
  pendientesDeTickets,
  primerNombre,
  requiereAtencion,
  saludoDe,
  tarjetasDeEquipos,
  tarjetasDePresupuestos,
} from "./logica.js";

const SOLICITANTE = ["equipos_inventario:ver", "equipos_prestamos:solicitar", "equipos_prestamos:ver_propios"];
const APROBADOR = [
  ...SOLICITANTE,
  "equipos_prestamos:ver_global",
  "equipos_aprobacion:autorizar_entrega",
  "equipos_aprobacion:confirmar_devolucion",
  "equipos_aprobacion:cerrar_incidencia",
];
const con = (permisos) => (modulo, accion) => permisos.includes(`${modulo}:${accion}`);

const admin = { id: 1, role: "admin" };
const creador = { id: 7, role: "creador" };
const basico = { id: 8, role: "marketing_basico" };
const usuario = { id: 9, role: "usuario" };

let serie = 0;
const prestamo = (extra) => ({
  id: ++serie,
  folio: `CE-${serie}`,
  motivo: "Grabación",
  estado: "prestado",
  atrasado: false,
  dias_atraso: 0,
  entrega_autorizada: true,
  firma_entrega_pendiente: false,
  firma_responsable_pendiente: false,
  responsable: { user_id: 7, nombre: "Persona" },
  equipos: [],
  ...extra,
});

test("saludo según la hora y primer nombre", () => {
  assert.equal(saludoDe(5), "Buenos días");
  assert.equal(saludoDe(12), "Buenas tardes");
  assert.equal(saludoDe(19), "Buenas noches");
  assert.equal(saludoDe(2), "Buenas noches");
  assert.equal(primerNombre("  Ana María López "), "Ana");
  assert.equal(primerNombre(undefined), "");
});

test("tickets por validar solo a quien valida y solo si hay", () => {
  assert.equal(pendientesDeTickets({ user: admin, ticketsPendientes: 3 })[0].to, "/validacion");
  assert.deepEqual(pendientesDeTickets({ user: admin, ticketsPendientes: 0 }), []);
  assert.deepEqual(pendientesDeTickets({ user: admin, ticketsPendientes: null }), []);
  assert.deepEqual(pendientesDeTickets({ user: creador, ticketsPendientes: 3 }), []);
  const delegado = { ...basico, paquetes_aditivos: ["APROBADOR_PRESUPUESTOS"] };
  assert.equal(pendientesDeTickets({ user: delegado, ticketsPendientes: 1 })[0].titulo, "Ticket por validar");
});

test("un solo préstamo lleva a su ficha; varios, a la lista que su menú muestra", () => {
  const uno = prestamo({ atrasado: true, dias_atraso: 2 });
  const [solo] = pendientesDeEquipos({ user: creador, puede: con(SOLICITANTE), loans: [uno] });
  assert.equal(solo.to, `/equipos/prestamo/${uno.folio}`);
  assert.equal(solo.titulo, "Tienes un préstamo atrasado");
  assert.equal(solo.tono, "urgente");

  const dos = [uno, prestamo({ atrasado: true, dias_atraso: 1 })];
  assert.equal(pendientesDeEquipos({ user: creador, puede: con(SOLICITANTE), loans: dos })[0].to, "/equipos/historial");
  assert.equal(pendientesDeEquipos({ user: basico, puede: con(SOLICITANTE), loans: dos })[0].to, "/equipos/activos");
});

test("las colas de aprobación solo aparecen con su permiso y no cuentan borradores ni cancelados", () => {
  const loans = [
    prestamo({ entrega_autorizada: false }),
    prestamo({ entrega_autorizada: false, estado: "borrador" }),
    prestamo({ entrega_autorizada: false, estado: "cancelado" }),
    prestamo({ estado: "pendiente_confirmacion" }),
    prestamo({ estado: "incompleto" }),
  ];
  const aprobador = pendientesDeEquipos({ user: admin, puede: con(APROBADOR), loans });
  assert.deepEqual(
    aprobador.map((p) => [p.id, p.cantidad, p.to]),
    [
      ["entregas-por-autorizar", 1, "/equipos/aprobaciones"],
      ["devoluciones-por-confirmar", 1, "/equipos/aprobaciones"],
      ["incidencias", 1, "/equipos/aprobaciones"],
    ]
  );
  assert.deepEqual(pendientesDeEquipos({ user: creador, puede: con(SOLICITANTE), loans }), []);
});

test("la firma propia solo cuenta si soy la persona beneficiaria", () => {
  const mia = prestamo({ firma_responsable_pendiente: true });
  const ajena = prestamo({ firma_responsable_pendiente: true, responsable: { user_id: 99 } });
  const sinCuenta = prestamo({ firma_responsable_pendiente: true, responsable: { user_id: null } });
  const items = pendientesDeEquipos({ user: creador, puede: con(SOLICITANTE), loans: [mia, ajena, sinCuenta] });
  assert.deepEqual(items.map((p) => [p.id, p.cantidad]), [["mi-firma", 1]]);
});

test("la firma de entrega solo se le pide a la persona titular", () => {
  const loans = [prestamo({ firma_entrega_pendiente: true })];
  assert.deepEqual(pendientesDeEquipos({ user: admin, puede: con(APROBADOR), loans }), []);
  const [item] = pendientesDeEquipos({ user: admin, puede: con(APROBADOR), loans, esTitular: true });
  assert.equal(item.id, "firma-titular");
});

test("borradores propios solo si puede solicitar", () => {
  const [item] = pendientesDeEquipos({ user: creador, puede: con(SOLICITANTE), borradores: 1 });
  assert.equal(item.to, "/equipos/nuevo");
  assert.deepEqual(pendientesDeEquipos({ user: usuario, puede: con([]), borradores: 1 }), []);
});

test("lo urgente va primero", () => {
  const orden = ordenarPendientes([{ id: "a", tono: "aviso" }, { id: "b", tono: "urgente" }, { id: "c", tono: "neutro" }]);
  assert.deepEqual(orden.map((p) => p.id), ["b", "a", "c"]);
});

test("requiere atención: un renglón por préstamo abierto, atrasados primero", () => {
  const filas = requiereAtencion([
    prestamo({ entrega_autorizada: false }),
    prestamo({ atrasado: true, dias_atraso: 1 }),
    prestamo({ atrasado: true, dias_atraso: 9, estado: "incompleto" }),
    prestamo({}),
    prestamo({ estado: "borrador", entrega_autorizada: false }),
    prestamo({ estado: "completado", entrega_autorizada: false }),
  ]);
  assert.deepEqual(
    filas.map((f) => f.motivoAtencion),
    ["Atrasado 9 días", "Atrasado 1 día", "Entrega sin autorizar"]
  );
});

test("acciones principales según el rol", () => {
  const ids = (user, permisos) => accionesDeInicio({ user, puede: con(permisos) }).map((a) => a.id);
  assert.deepEqual(ids(admin, APROBADOR), ["gasto", "ticket", "prestamo"]);
  assert.deepEqual(ids({ role: "marketing_presupuestos" }, []), ["gasto", "ticket"]);
  assert.deepEqual(ids(creador, SOLICITANTE), ["ticket", "prestamo"]);
  assert.deepEqual(ids({ role: "marketing_equipos" }, APROBADOR), ["prestamo"]);
  assert.deepEqual(ids(usuario, []), []);
});

test("tarjetas de Presupuestos: ninguna lleva a una pantalla sin acceso", () => {
  const rutas = (user) => tarjetasDePresupuestos(user).map((t) => t.to);
  assert.deepEqual(rutas(admin), ["/dashboard", "/gastos-generales", "/transacciones", "/validacion", "/creadores"]);
  assert.deepEqual(rutas(creador), ["/transacciones"]);
  assert.deepEqual(rutas(basico), ["/transacciones"]);
  assert.deepEqual(rutas(usuario), []);
  assert.deepEqual(rutas({ role: "usuario", paquetes_aditivos: ["APROBADOR_PRESUPUESTOS"] }), [
    "/transacciones",
    "/validacion",
  ]);
  assert.ok(!rutas({ role: "superadmin" }).includes("/administracion-sistema"));
});

test("tarjetas de Equipos: las mismas puertas que el menú", () => {
  const rutas = (user, permisos) => tarjetasDeEquipos(user, con(permisos)).map((t) => t.to);
  assert.deepEqual(rutas(creador, SOLICITANTE), ["/equipos/inventario", "/equipos/historial"]);
  assert.deepEqual(rutas(admin, APROBADOR), [
    "/equipos/dashboard",
    "/equipos/inventario",
    "/equipos/activos",
    "/equipos/aprobaciones",
    "/equipos/historial",
  ]);
  for (const t of tarjetasDeEquipos(admin, con(APROBADOR))) assert.ok(t.title && t.description && t.icon);
});
