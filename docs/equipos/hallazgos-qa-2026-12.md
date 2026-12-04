# Hallazgos de QA (04/12/2026) sobre Control de Equipos

Observaciones de QA del 04/12/2026 y qué se hizo con cada una. Dos se corrigieron; tres son comportamiento de diseño que se deja como está y aquí queda escrito el porqué.

## Corregidos

| # | Observación | Resultado |
|---|---|---|
| 1 | La categoría del equipo (Inventario) es texto libre y se duplica («Camara», «Cámara») | Selector con las categorías ya existentes + «Otra categoría…»; compara sin mayúsculas ni acentos. Solo frontend. |
| 2 | En Nuevo préstamo no hay forma de volver del paso 2 al 1 | Botón «Atrás» (`data-testid="paso2-atras"`) y `PATCH /api/loans/{id}` para editar el borrador. Ver `contratos/API_EQUIPOS_v1.md` §3. |

## Diseño vigente (no se cambia)

### 8. «Un admin puede autorizar la entrega sin que haya firmas»

`entrega_autorizada` es **ortogonal** al estado y a las firmas (contrato §3): autorizar es la decisión de la aprobadora de que la entrega procede, y las firmas se completan después, cada una por su lado (`firma-pendiente-al-confirmar.md`). Lo que sí se impone es el candado final: sin `firmas_completas` el préstamo **no llega a `completado`**. Decisión del 04/12/2026: se deja así.

### 9. «Un creador registra la devolución sin que el préstamo esté autorizado»

Registrar la devolución es un hecho físico (el equipo regresó) y debe poder anotarse aunque nadie haya autorizado la entrega: si se bloqueara, el equipo regresado quedaría sin registro. La protección está en el otro extremo: un préstamo con `entrega_autorizada: false` **nunca** llega a `completado` (`409 TRANSICION_INVALIDA`, contrato §3). Decisión del 04/12/2026: se deja así.

### 10. «La cuenta qa.aprobadora no pudo firmar»

Es el comportamiento diseñado: `firma_entrega` le pertenece **únicamente** al titular del paquete singleton `TITULAR_FIRMA_EQUIPO`, resuelto por identidad (ni otro `APROBADOR_EQUIPO` ni el superadmin pueden firmar por ella). En producción el titular es Melisa Avendaño Zúñiga; a cualquier otra aprobadora la Ficha le muestra «Solo puede firmar: <nombre>». Si QA necesita probar la firma con su cuenta, un superadmin debe concederle el paquete en `/administracion-sistema` → Asignaciones (eso le **quita** el titular a Melisa), o bien probar en un ambiente que no sea producción. Detalle: `firma-pendiente-al-confirmar.md` §Titular.
