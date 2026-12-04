"""Pydantic schemas for request/response validation."""

from datetime import date
from typing import List, Literal, Optional

from pydantic import BaseModel, EmailStr, Field

from .tz import FechaHoraUTC


class CreatorCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    # Configuración de ciclo OPCIONAL: un creador nuevo puede entrar sin monto
    # ni periodicidad definidos (ej. persona recién ingresada) y configurarse
    # después vía PUT con los mismos campos.
    cycle_budget_amount: Optional[float] = Field(None, gt=0, description="Monto del ciclo (semanal/mensual). Opcional")
    cycle_period: Optional[str] = Field(None, description="'semanal' o 'mensual'. Opcional")
    initial_budget: float = Field(0.0, ge=0, description="Histórico acumulado, opcional")
    # Datos para crear el usuario vinculado (rol "creador")
    # El full_name del usuario se toma del name del creador automáticamente
    username: str = Field(..., min_length=3, max_length=50)
    email: EmailStr = Field(..., max_length=255)


class CreatorUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    initial_budget: Optional[float] = Field(None, ge=0)
    is_active: Optional[bool] = None
    cycle_budget_amount: Optional[float] = Field(None, gt=0)
    cycle_period: Optional[str] = None
    # Si viene junto con `cycle_budget_amount`, además de quedar configurado
    # para ciclos futuros (comportamiento default, sin cambios) sobreescribe
    # el monto del ciclo YA vigente de inmediato. Ver crud.update_creator y
    # doc/presupuestos-y-validacion.md §2.1.
    aplicar_ahora: bool = False


class CreatorResponse(BaseModel):
    id: int
    name: str
    initial_budget: float
    spent_budget: float
    remaining_budget: float
    is_active: bool
    created_at: FechaHoraUTC
    cycle_period: Optional[str] = None
    cycle_amount: Optional[float] = None
    cycle_spent: Optional[float] = None
    # Solo presente al crear (POST): contraseña temporal del usuario vinculado
    temporary_password: Optional[str] = None
    cycle_remaining: Optional[float] = None
    cycle_start_date: Optional[date] = None
    cycle_end_date: Optional[date] = None
    # `user_id`/`email` salen del `User` vinculado (uno por creador, ver indice
    # parcial unico en `models.py`), no de `creators` — Control de Equipos los
    # necesita para el selector de beneficiario (`responsable_user_id` de un
    # prestamo apunta a `users.id`, nunca a `creators.id`).
    user_id: Optional[int] = None
    email: Optional[str] = None

    model_config = {"from_attributes": True}


class CreatorKpiResponse(BaseModel):
    total_budget: float
    total_spent: float
    total_remaining: float
    active_creators: int


class BudgetCycleResponse(BaseModel):
    id: int
    creator_id: int
    period_type: str
    amount: float
    spent: float
    remaining: float
    start_date: date
    end_date: date
    created_at: FechaHoraUTC

    model_config = {"from_attributes": True}


class BrandBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)


class BrandCreate(BrandBase):
    priority: str = Field("media", description="'alta' | 'media' | 'baja'")


class BrandUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    is_active: Optional[bool] = None
    priority: Optional[str] = None


class BrandResponse(BrandBase):
    id: int
    is_active: bool
    priority: str

    model_config = {"from_attributes": True}


class TicketMediaResponse(BaseModel):
    id: int
    file_name: str
    mime_type: str
    upload_date: FechaHoraUTC

    model_config = {"from_attributes": True}


class TicketResponse(BaseModel):
    id: int
    creator_id: int
    brand_id: int
    budget_cycle_id: Optional[int] = None
    amount: float
    status: str
    rejection_reason: Optional[str] = None
    reviewed_by_user_id: Optional[int] = None
    reviewed_at: Optional[FechaHoraUTC] = None
    file_name: str
    file_path: str
    mime_type: str
    upload_date: FechaHoraUTC
    notes: Optional[str] = None
    media: List[TicketMediaResponse] = []
    creator_name: Optional[str] = None
    brand_name: Optional[str] = None
    brand_priority: Optional[str] = None
    cycle_amount: Optional[float] = None
    cycle_spent: Optional[float] = None
    is_deleted: bool = False
    deleted_at: Optional[FechaHoraUTC] = None

    model_config = {"from_attributes": True}


class TicketRejectRequest(BaseModel):
    reason: str = Field(..., min_length=1, max_length=1000)


class BrandSpendItem(BaseModel):
    brand_name: str
    total_spent: float
    priority: str = "media"


class MessageResponse(BaseModel):
    message: str


# ── Gastos generales (R12) ──────────────────────────────────────────────────


class GeneralExpenseCreate(BaseModel):
    amount: float = Field(..., gt=0)
    description: str = Field(..., min_length=1, max_length=500)
    brand_id: int = Field(..., gt=0)


class GeneralExpenseResponse(BaseModel):
    id: int
    brand_id: int
    amount: float
    description: str
    file_name: str
    file_path: str
    mime_type: str
    upload_date: FechaHoraUTC
    created_by_user_id: Optional[int] = None
    is_deleted: bool
    deleted_at: Optional[FechaHoraUTC] = None
    brand_name: Optional[str] = None
    brand_priority: Optional[str] = None

    model_config = {"from_attributes": True}


class GeneralExpenseMonthlyItem(BaseModel):
    month: str  # "2026-07"
    total: float
    count: int


class GeneralExpensesExportResponse(BaseModel):
    months: List[str]
    items: List[GeneralExpenseResponse]
    total: float


# ── Dashboard ──────────────────────────────────────────────────────────────────


class MonthlySpendItem(BaseModel):
    month: str  # "2026-07"
    total: float
    count: int
    # Tickets `pendiente` de ese mes (creadores ya los subieron, admin/superadmin
    # aún no los revisa). Informativo — NUNCA se suma a `total` ni afecta ciclos.
    pending_total: float = 0.0
    pending_count: int = 0


class MonthlyEstimateItem(BaseModel):
    year: int
    month: int  # 1-12
    # "caja_grande" (generales + por rubro) o "caja_chica" (tickets de
    # creadores) — dos metas independientes por mes, nunca combinadas.
    categoria: Literal["caja_grande", "caja_chica"]
    # None = todavía no se ha definido una meta para ese mes/categoría.
    amount: Optional[float] = None
    spent: float
    # False una vez que el mes arranca (o ya pasó) — la meta queda congelada.
    is_editable: bool
    # True si `amount` es una propuesta automática (promedio de los 3 meses
    # anteriores) que nadie ha confirmado guardando un PUT todavía — ya es una
    # meta real y funcional (impulsa % y color), solo indica que un admin aún
    # no fijó un valor definitivo propio. Nunca True si ya existe una meta
    # explícita en la tabla.
    is_suggested: bool = False


class PeriodComparisonItem(BaseModel):
    total_spent: float  # tickets aprobados — misma fuente que DashboardSummary.total_spent
    general_expenses_total: float
    operational_expenses_total: float
    ticket_count: int


class PeriodComparisonResponse(BaseModel):
    # True solo si el rango pedido es exactamente un mes o un año de
    # calendario (ver crud.detectar_periodo_unico) — "Últimos 3M"/"Todo"/un
    # rango arbitrario siempre dan False, sin `anterior`.
    is_single_period: bool
    tipo: Optional[Literal["mes", "anio"]] = None
    label_comparacion: Optional[str] = None  # "el mes pasado" | "el año pasado"
    actual: PeriodComparisonItem
    anterior: Optional[PeriodComparisonItem] = None


class MonthlyEstimateUpdate(BaseModel):
    amount: float = Field(..., gt=0)


class TicketsPerDayItem(BaseModel):
    day: str  # "2026-08-31"
    count: int


class CreatorUsageItem(BaseModel):
    creator_id: int
    name: str
    spent: float
    initial_budget: float
    percentage: float  # 0-100
    # Igual que en MonthlySpendItem: informativo, nunca cuenta contra el ciclo.
    pending: float = 0.0
    pending_count: int = 0


class DashboardSummary(BaseModel):
    total_spent: float
    ticket_count: int
    avg_ticket: float
    active_brands: int
    pending_total: float = 0.0
    pending_count: int = 0


class TopExpenseItem(BaseModel):
    """Un gasto individual (general u operativo) — top por monto, sin sumatorias.

    `fecha` se normaliza a date: `upload_date.date()` para generales y
    `fecha_gasto` para operativos, para que la card y el PDF no ramifiquen.
    `etiqueta` es el nombre de marca (generales) o de rubro (operativos)."""

    tipo: Literal["general", "operativo"]
    id: int
    descripcion: str
    monto: float
    fecha: date
    etiqueta: str


# ── Autenticación ────────────────────────────────────────────────────────────


class LoginRequest(BaseModel):
    identificador: str = Field(..., min_length=1, description="Nombre de usuario o correo")
    password: str = Field(..., min_length=1)


class UnlockChallengeRequest(BaseModel):
    identificador: str = Field(..., min_length=1)


class UnlockChallengeResponse(BaseModel):
    challenge_id: str
    target_percent: float
    expira_en_segundos: float


class TrailPoint(BaseModel):
    x: float
    t: float


class UnlockVerifyRequest(BaseModel):
    challenge_id: str = Field(..., min_length=1)
    identificador: str = Field(..., min_length=1)
    posicion_percent: float
    trail: list[TrailPoint] = []


class UnlockVerifyResponse(BaseModel):
    ok: bool
    mensaje: str


class UserResponse(BaseModel):
    id: int
    username: str
    email: EmailStr
    full_name: str
    role: str
    creator_id: Optional[int] = None
    is_active: bool
    must_change_password: bool
    last_login: Optional[FechaHoraUTC] = None
    created_at: FechaHoraUTC
    # Para el panel de "cuentas bloqueadas" (superadmin): 0/None en el caso
    # normal, asi que no hace falta un schema aparte solo para exponerlos.
    failed_login_attempts: int = 0
    locked_until: Optional[FechaHoraUTC] = None
    # Permisos efectivos {modulo: [acciones]}. Solo GET /api/auth/me los llena;
    # el resto de endpoints que devuelven UserResponse (login, refresh, gestión
    # de usuarios) los dejan en {} a propósito, para no resolver RBAC en rutas
    # que no lo necesitan. Lista y no set porque JSON no tiene sets.
    permisos: dict[str, list[str]] = {}
    # Paquetes aditivos concedidos tal cual (sin rol base, sin piso) — distinto
    # de `permisos`, que ya es la unión. La UI lo usa para excepciones puntuales
    # (ej. mostrar la cola de Validación) sin que un rol base que ya liste el
    # mismo permiso en el catálogo cuele por la unión general. Solo /me lo llena.
    paquetes_aditivos: list[str] = []
    # ¿Tiene una firma predeterminada guardada en su perfil? Solo /me lo llena
    # (la UI decide con esto si ofrece "firmar con mi firma guardada").
    tiene_firma_guardada: bool = False
    # Solo PUT /api/users/{id} los llena, cuando el cambio de rol tocó el perfil
    # de creador enlazado: "creado" | "reactivado" | "vinculado" | "desactivado".
    creador_accion: Optional[str] = None
    creador_nombre: Optional[str] = None

    model_config = {"from_attributes": True}


class UserListResponse(BaseModel):
    items: list[UserResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class LoginResponse(BaseModel):
    user: UserResponse


class UpdateProfileRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=1, max_length=150)
    email: Optional[EmailStr] = None


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=10)


# ── Gestión de usuarios (Administración) ────────────────────────────────────


class UserCreateRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: EmailStr
    full_name: str = Field(..., min_length=1, max_length=150)
    role: str
    password: Optional[str] = Field(None, min_length=10)
    creator_id: Optional[int] = None


class UserUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(None, min_length=1, max_length=150)
    email: Optional[EmailStr] = None
    role: Optional[str] = None
    creator_id: Optional[int] = None


class SetUserActiveRequest(BaseModel):
    is_active: bool


class ResetPasswordResponse(BaseModel):
    temporary_password: str
