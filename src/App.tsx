import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Link,
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
  useLocation,
} from '@tanstack/react-router'
import type { ColumnDef } from '@tanstack/react-table'
import {
  Armchair,
  CalendarDays,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  ListChecks,
  Loader2,
  LockKeyhole,
  MapPinned,
  Pencil,
  Plus,
  RefreshCcw,
  Save,
  Search,
  Settings2,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useForm, type FieldValues } from 'react-hook-form'
import { z } from 'zod'
import { api, apiErrorMessage, shortTime, withSeconds } from './api'
import { DataTable } from './components/DataTable'
import type { Bloqueo, Cliente, Estado, ListaEspera, Mesa, Reserva, Turno, Zona } from './types'

const requiredStates = ['Activa', 'Cancelada']

type Option = {
  label: string
  value: string | number
}

type FormField = {
  name: string
  label: string
  type: 'text' | 'number' | 'date' | 'time' | 'checkbox' | 'select' | 'textarea'
  options?: Option[]
  placeholder?: string
  min?: number
}

type EntityPageProps<T extends { id: number }> = {
  title: string
  description: string
  queryKey: readonly unknown[]
  data: T[]
  isLoading: boolean
  error: unknown
  columns: ColumnDef<T>[]
  fields: FormField[]
  schema: z.ZodObject<z.ZodRawShape>
  emptyForm: Record<string, unknown>
  toForm: (item: T) => Record<string, unknown>
  normalize: (values: Record<string, unknown>) => Record<string, unknown>
  createItem: (payload: Record<string, unknown>) => Promise<unknown>
  updateItem: (id: number, payload: Record<string, unknown>) => Promise<unknown>
  deleteItem?: (id: number) => Promise<unknown>
  extraHeader?: React.ReactNode
}

const clienteSchema = z.object({
  nombre: z.string().min(2, 'El nombre es requerido.'),
  apellido: z.string().min(2, 'El apellido es requerido.'),
  telefono: z.coerce.number().int().positive('Telefono requerido.'),
  cedula: z.coerce.number().int().positive('Cedula requerida.'),
})

const zonaSchema = z.object({
  nombre: z.string().min(2, 'El nombre es requerido.'),
  disponibilidad: z.boolean(),
})

const mesaSchema = z.object({
  numero: z.coerce.number().int().positive('Numero requerido.'),
  capacidad: z.coerce.number().int().positive('Capacidad requerida.'),
  zonaId: z.coerce.number().int().positive('Zona requerida.'),
})

const estadoSchema = z.object({
  nombre: z.string().min(2, 'El nombre es requerido.'),
})

const turnoSchema = z.object({
  nombre: z.string().min(2, 'El nombre es requerido.'),
  horaInicio: z.string().min(1, 'Hora inicio requerida.'),
  horaFin: z.string().min(1, 'Hora fin requerida.'),
  activo: z.boolean(),
})

const reservaSchema = z.object({
  fecha: z.string().min(1, 'Fecha requerida.'),
  horaInicio: z.string().min(1, 'Hora inicio requerida.'),
  horaFin: z.string().min(1, 'Hora fin requerida.'),
  capacidad: z.coerce.number().int().positive('Cantidad requerida.'),
  clienteId: z.coerce.number().int().positive('Cliente requerido.'),
  mesaId: z.coerce.number().int().positive('Mesa requerida.'),
  estadoId: z.coerce.number().int().positive('Estado requerido.'),
})

const bloqueoSchema = z.object({
  mesaId: z.coerce.number().int().positive('Mesa requerida.'),
  fecha: z.string().min(1, 'Fecha requerida.'),
  horaInicio: z.string().min(1, 'Hora inicio requerida.'),
  horaFin: z.string().min(1, 'Hora fin requerida.'),
  motivo: z.string().min(3, 'Motivo requerido.'),
})

const listaEsperaSchema = z.object({
  clienteId: z.coerce.number().int().positive('Cliente requerido.'),
  fecha: z.string().min(1, 'Fecha requerida.'),
  horaInicio: z.string().min(1, 'Hora inicio requerida.'),
  horaFin: z.string().min(1, 'Hora fin requerida.'),
  cantidad: z.coerce.number().int().positive('Cantidad requerida.'),
})

function App() {
  return <RouterProvider router={router} />
}

function Shell() {
  const location = useLocation()
  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/clientes', label: 'Clientes', icon: Users },
    { to: '/reservas', label: 'Reservas', icon: CalendarDays },
    { to: '/mesas', label: 'Mesas', icon: Armchair },
    { to: '/zonas', label: 'Zonas', icon: MapPinned },
    { to: '/turnos', label: 'Turnos', icon: Clock },
    { to: '/estados', label: 'Estados', icon: Settings2 },
    { to: '/bloqueos', label: 'Bloqueos', icon: LockKeyhole },
    { to: '/lista-espera', label: 'Lista espera', icon: ListChecks },
  ]

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">R</div>
          <div>
            <strong>Restaurante</strong>
            <span>Reservas y mesas</span>
          </div>
        </div>
        <nav>
          {navItems.map((item) => {
            const Icon = item.icon
            const active = item.to === '/' ? location.pathname === '/' : location.pathname.startsWith(item.to)
            return (
              <Link key={item.to} to={item.to} className={active ? 'nav-link active' : 'nav-link'}>
                <Icon size={18} />
                {item.label}
              </Link>
            )
          })}
        </nav>
      </aside>
      <main className="content">
        <MissingStatesBanner />
        <Outlet />
      </main>
    </div>
  )
}

function MissingStatesBanner() {
  const queryClient = useQueryClient()
  const { data: estados = [] } = useQuery({ queryKey: ['estados'], queryFn: api.estados.list })
  const createEstado = useMutation({
    mutationFn: (nombre: string) => api.estados.create({ nombre }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['estados'] }),
  })

  const existing = new Set(estados.map((estado) => estado.nombre.toLowerCase()))
  const missing = requiredStates.filter((estado) => !existing.has(estado.toLowerCase()))

  if (missing.length === 0) return null

  return (
    <div className="notice">
      <div>
        <strong>Configuracion pendiente</strong>
        <p>Para crear reservas, el backend necesita los estados {missing.join(' y ')}.</p>
      </div>
      <div className="notice-actions">
        {missing.map((estado) => (
          <button key={estado} type="button" className="btn primary" onClick={() => createEstado.mutate(estado)}>
            <Plus size={16} />
            Crear {estado}
          </button>
        ))}
      </div>
    </div>
  )
}

function DashboardPage() {
  const clientes = useQuery({ queryKey: ['clientes'], queryFn: api.clientes.list })
  const reservas = useQuery({ queryKey: ['reservas'], queryFn: api.reservas.list })
  const mesas = useQuery({ queryKey: ['mesas'], queryFn: api.mesas.list })
  const zonas = useQuery({ queryKey: ['zonas'], queryFn: api.zonas.list })
  const lista = useQuery({ queryKey: ['lista-espera'], queryFn: api.listaEspera.list })
  const bloqueos = useQuery({ queryKey: ['bloqueos'], queryFn: api.bloqueos.list })

  const today = new Date().toISOString().slice(0, 10)
  const reservasHoy = (reservas.data ?? []).filter((reserva) => reserva.fecha === today)
  const mesasOcupadas = new Set(reservasHoy.map((reserva) => reserva.mesaId)).size

  return (
    <section>
      <PageHeader
        title="Panel operativo"
        description="Vista rapida de reservas, mesas, clientes y bloqueos del restaurante."
      />
      <div className="metric-grid">
        <Metric title="Clientes" value={clientes.data?.length ?? 0} icon={<Users size={20} />} />
        <Metric title="Reservas hoy" value={reservasHoy.length} icon={<CalendarDays size={20} />} />
        <Metric title="Mesas ocupadas" value={`${mesasOcupadas}/${mesas.data?.length ?? 0}`} icon={<Armchair size={20} />} />
        <Metric title="Lista espera" value={lista.data?.length ?? 0} icon={<ListChecks size={20} />} />
        <Metric title="Bloqueos" value={bloqueos.data?.length ?? 0} icon={<LockKeyhole size={20} />} />
      </div>
      <RestaurantMap
        zonas={zonas.data ?? []}
        mesas={mesas.data ?? []}
        reservas={reservasHoy}
        bloqueos={(bloqueos.data ?? []).filter((bloqueo) => bloqueo.fecha === today)}
        clientes={clientes.data ?? []}
      />
      <div className="dashboard-grid">
        <Panel title="Reservas recientes">
          <CompactList
            items={(reservas.data ?? []).slice(-6).reverse()}
            render={(reserva) => (
              <>
                <strong>Reserva #{reserva.id}</strong>
                <span>
                  {reserva.fecha} {shortTime(reserva.horaInicio)} - mesa {reserva.mesaId}
                </span>
              </>
            )}
          />
        </Panel>
        <Panel title="Pendientes de lista de espera">
          <CompactList
            items={(lista.data ?? []).slice(0, 6)}
            render={(item) => (
              <>
                <strong>Cliente #{item.clienteId}</strong>
                <span>
                  {item.fecha} {shortTime(item.horaInicio)} - {item.cantidad} personas
                </span>
              </>
            )}
          />
        </Panel>
      </div>
    </section>
  )
}

function RestaurantMap({
  zonas,
  mesas,
  reservas,
  bloqueos,
  clientes,
}: {
  zonas: Zona[]
  mesas: Mesa[]
  reservas: Reserva[]
  bloqueos: Bloqueo[]
  clientes: Cliente[]
}) {
  const [selectedMesaId, setSelectedMesaId] = useState<number | null>(null)
  const selectedMesa = mesas.find((mesa) => mesa.id === selectedMesaId)
  const selectedReserva = reservas.find((reserva) => reserva.mesaId === selectedMesaId)
  const selectedBloqueo = bloqueos.find((bloqueo) => bloqueo.mesaId === selectedMesaId)
  const selectedCliente = selectedReserva
    ? clientes.find((cliente) => cliente.id === selectedReserva.clienteId)
    : undefined

  return (
    <section className="restaurant-map">
      <header className="map-header">
        <div>
          <span className="eyebrow">Vista del restaurante</span>
          <h2>Plano de mesas y reservaciones</h2>
          <p>Selecciona una mesa para consultar sus detalles.</p>
        </div>
        <div className="map-legend">
          <span><i className="legend-dot free" /> Libre</span>
          <span><i className="legend-dot reserved" /> Reservada</span>
          <span><i className="legend-dot blocked" /> Bloqueada</span>
        </div>
      </header>
      <div className="floor-shell">
        <div className="restaurant-floor">
          <div className="floor-feature reception">
            <span>Recepcion</span>
          </div>
          <div className="floor-feature entrance">
            <span>Entrada</span>
          </div>
          <div className="floor-feature bar">
            <span>Barra</span>
          </div>
          <div className="floor-axis horizontal" />
          <div className="floor-axis vertical" />
          <div className="floor-center">
            <span>Pasillo</span>
          </div>
          {zonas.slice(0, 4).map((zona, zoneIndex) => {
          const zoneTables = mesas.filter((mesa) => mesa.zonaId === zona.id)
          return (
            <section className={`map-zone zone-${zoneIndex + 1}`} key={zona.id}>
              <div className="zone-title">
                <MapPinned size={17} />
                <strong>{zona.nombre}</strong>
                <span>{zoneTables.length} mesas</span>
              </div>
              <div className="zone-floor">
                {zoneTables.length === 0 ? <p className="muted">Sin mesas asignadas.</p> : null}
                {zoneTables.map((mesa, tableIndex) => {
                  const reserva = reservas.find((item) => item.mesaId === mesa.id)
                  const bloqueo = bloqueos.find((item) => item.mesaId === mesa.id)
                  const cliente = reserva ? clientes.find((item) => item.id === reserva.clienteId) : undefined
                  const status = bloqueo ? 'blocked' : reserva ? 'reserved' : 'free'
                  return (
                    <button
                      className={`restaurant-table ${status} position-${tableIndex % 6} ${selectedMesaId === mesa.id ? 'selected' : ''}`}
                      key={mesa.id}
                      onClick={() => setSelectedMesaId(mesa.id)}
                      title={`Mesa ${mesa.numero}: ${status === 'free' ? 'libre' : status === 'reserved' ? 'reservada' : 'bloqueada'}`}
                      type="button"
                    >
                      <span className={`table-visual ${mesa.capacidad > 4 ? 'large' : ''}`}>
                        <i className="chair chair-top" />
                        <i className="chair chair-right" />
                        <i className="chair chair-bottom" />
                        <i className="chair chair-left" />
                        <strong>{mesa.numero}</strong>
                      </span>
                      <span className="map-table-label">
                        <strong>Mesa {mesa.numero}</strong>
                        <small>
                          {bloqueo
                            ? 'Bloqueada'
                            : reserva
                              ? cliente ? fullName(cliente) : `Cliente #${reserva.clienteId}`
                              : `${mesa.capacidad} personas`}
                        </small>
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}
        </div>
        <aside className="floor-detail">
          {selectedMesa ? (
            <>
              <div className="detail-heading">
                <span className={`detail-status ${selectedBloqueo ? 'blocked' : selectedReserva ? 'reserved' : 'free'}`} />
                <div>
                  <span className="eyebrow">Mesa seleccionada</span>
                  <h3>Mesa {selectedMesa.numero}</h3>
                </div>
              </div>
              <dl>
                <div><dt>Zona</dt><dd>{lookupName(zonas, selectedMesa.zonaId)}</dd></div>
                <div><dt>Capacidad</dt><dd>{selectedMesa.capacidad} personas</dd></div>
                <div>
                  <dt>Estado</dt>
                  <dd>{selectedBloqueo ? 'Bloqueada' : selectedReserva ? 'Reservada' : 'Disponible'}</dd>
                </div>
                {selectedReserva ? (
                  <>
                    <div><dt>Cliente</dt><dd>{selectedCliente ? fullName(selectedCliente) : `#${selectedReserva.clienteId}`}</dd></div>
                    <div><dt>Horario</dt><dd>{shortTime(selectedReserva.horaInicio)} - {shortTime(selectedReserva.horaFin)}</dd></div>
                  </>
                ) : null}
                {selectedBloqueo ? <div><dt>Motivo</dt><dd>{selectedBloqueo.motivo}</dd></div> : null}
              </dl>
            </>
          ) : (
            <div className="detail-empty">
              <Armchair size={30} />
              <strong>Selecciona una mesa</strong>
              <span>Aqui veras la reserva, el cliente, horario y capacidad.</span>
            </div>
          )}
        </aside>
      </div>
    </section>
  )
}

function ClientesPage() {
  const query = useQuery({ queryKey: ['clientes'], queryFn: api.clientes.list })
  return (
    <EntityPage<Cliente>
      title="Clientes"
      description="Registro de clientes para reservas e historial."
      queryKey={['clientes']}
      data={query.data ?? []}
      isLoading={query.isLoading}
      error={query.error}
      schema={clienteSchema}
      emptyForm={{ nombre: '', apellido: '', telefono: '', cedula: '' }}
      toForm={(cliente) => cliente}
      normalize={(values) => values}
      createItem={(payload) => api.clientes.create(payload as Omit<Cliente, 'id'>)}
      updateItem={(id, payload) => api.clientes.update(id, payload as Omit<Cliente, 'id'>)}
      deleteItem={api.clientes.remove}
      fields={[
        { name: 'nombre', label: 'Nombre', type: 'text' },
        { name: 'apellido', label: 'Apellido', type: 'text' },
        { name: 'telefono', label: 'Telefono', type: 'number' },
        { name: 'cedula', label: 'Cedula', type: 'number' },
      ]}
      columns={[
        col('id', 'ID'),
        col('nombre', 'Nombre'),
        col('apellido', 'Apellido'),
        col('telefono', 'Telefono'),
        col('cedula', 'Cedula'),
      ]}
    />
  )
}

function ZonasPage() {
  const query = useQuery({ queryKey: ['zonas'], queryFn: api.zonas.list })
  return (
    <EntityPage<Zona>
      title="Zonas"
      description="Areas del restaurante y su disponibilidad operativa."
      queryKey={['zonas']}
      data={query.data ?? []}
      isLoading={query.isLoading}
      error={query.error}
      schema={zonaSchema}
      emptyForm={{ nombre: '', disponibilidad: true }}
      toForm={(zona) => zona}
      normalize={(values) => values}
      createItem={(payload) => api.zonas.create(payload as Omit<Zona, 'id'>)}
      updateItem={(id, payload) => api.zonas.update(id, payload as Omit<Zona, 'id'>)}
      deleteItem={api.zonas.remove}
      fields={[
        { name: 'nombre', label: 'Nombre', type: 'text' },
        { name: 'disponibilidad', label: 'Zona activa', type: 'checkbox' },
      ]}
      columns={[
        col('id', 'ID'),
        col('nombre', 'Nombre'),
        {
          accessorKey: 'disponibilidad',
          header: 'Estado',
          cell: ({ row }) => <StatusBadge ok={row.original.disponibilidad} yes="Activa" no="Inactiva" />,
        },
      ]}
    />
  )
}

function MesasPage() {
  const query = useQuery({ queryKey: ['mesas'], queryFn: api.mesas.list })
  const zonas = useQuery({ queryKey: ['zonas'], queryFn: api.zonas.list })
  const [mesaId, setMesaId] = useState('')
  const [fecha, setFecha] = useState('')
  const [horaInicio, setHoraInicio] = useState('')
  const [horaFin, setHoraFin] = useState('')
  const [capacidad, setCapacidad] = useState('')
  const [numero, setNumero] = useState('')

  const disponibilidad = useMutation({
    mutationFn: () => api.mesas.disponibilidad(Number(mesaId), fecha, horaInicio, horaFin),
  })
  const disponibles = useMutation({
    mutationFn: () => api.mesas.disponibles(fecha, horaInicio, horaFin),
  })
  const byCapacidad = useMutation({ mutationFn: () => api.mesas.byCapacidad(Number(capacidad)) })
  const byNumero = useMutation({ mutationFn: () => api.mesas.byNumero(Number(numero)) })

  const zonaOptions = (zonas.data ?? []).map((zona) => ({ label: zona.nombre, value: zona.id }))
  const mesaOptions = (query.data ?? []).map((mesa) => ({ label: `Mesa ${mesa.numero}`, value: mesa.id }))

  return (
    <EntityPage<Mesa>
      title="Mesas"
      description="Administracion de mesas, capacidad y consultas de disponibilidad."
      queryKey={['mesas']}
      data={query.data ?? []}
      isLoading={query.isLoading}
      error={query.error}
      schema={mesaSchema}
      emptyForm={{ numero: '', capacidad: '', zonaId: '' }}
      toForm={(mesa) => mesa}
      normalize={(values) => values}
      createItem={(payload) => api.mesas.create(payload as Omit<Mesa, 'id'>)}
      updateItem={(id, payload) => api.mesas.update(id, payload as Omit<Mesa, 'id'>)}
      deleteItem={api.mesas.remove}
      fields={[
        { name: 'numero', label: 'Numero de mesa', type: 'number' },
        { name: 'capacidad', label: 'Capacidad', type: 'number' },
        { name: 'zonaId', label: 'Zona', type: 'select', options: zonaOptions },
      ]}
      columns={[
        col('id', 'ID'),
        col('numero', 'Mesa'),
        col('capacidad', 'Capacidad'),
        {
          accessorKey: 'zonaId',
          header: 'Zona',
          cell: ({ row }) => lookupName(zonas.data, row.original.zonaId),
        },
      ]}
      extraHeader={
        <div className="tool-grid">
          <ToolPanel title="Disponibilidad de una mesa">
            <select value={mesaId} onChange={(event) => setMesaId(event.target.value)}>
              <option value="">Mesa</option>
              {mesaOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <input type="date" value={fecha} onChange={(event) => setFecha(event.target.value)} />
            <input type="time" value={horaInicio} onChange={(event) => setHoraInicio(event.target.value)} />
            <input type="time" value={horaFin} onChange={(event) => setHoraFin(event.target.value)} />
            <button className="btn secondary" type="button" onClick={() => disponibilidad.mutate()}>
              <Search size={16} /> Validar
            </button>
            <ResultMessage mutation={disponibilidad} />
          </ToolPanel>
          <ToolPanel title="Mesas disponibles">
            <input type="date" value={fecha} onChange={(event) => setFecha(event.target.value)} />
            <input type="time" value={horaInicio} onChange={(event) => setHoraInicio(event.target.value)} />
            <input type="time" value={horaFin} onChange={(event) => setHoraFin(event.target.value)} />
            <button className="btn secondary" type="button" onClick={() => disponibles.mutate()}>
              <Search size={16} /> Buscar
            </button>
            <ResultList items={disponibles.data?.map((mesa) => `Mesa ${mesa.numero} (${mesa.capacidad})`)} error={disponibles.error} />
          </ToolPanel>
          <ToolPanel title="Buscar mesa">
            <input placeholder="Numero" type="number" value={numero} onChange={(event) => setNumero(event.target.value)} />
            <button className="btn secondary" type="button" onClick={() => byNumero.mutate()}>
              <Search size={16} /> Por numero
            </button>
            <input placeholder="Capacidad minima" type="number" value={capacidad} onChange={(event) => setCapacidad(event.target.value)} />
            <button className="btn secondary" type="button" onClick={() => byCapacidad.mutate()}>
              <Search size={16} /> Por capacidad
            </button>
            <ResultList
              items={[
                ...(byNumero.data ? [`Mesa ${byNumero.data.numero} (${byNumero.data.capacidad})`] : []),
                ...((byCapacidad.data ?? []).map((mesa) => `Mesa ${mesa.numero} (${mesa.capacidad})`)),
              ]}
              error={byNumero.error ?? byCapacidad.error}
            />
          </ToolPanel>
        </div>
      }
    />
  )
}

function EstadosPage() {
  const query = useQuery({ queryKey: ['estados'], queryFn: api.estados.list })
  return (
    <EntityPage<Estado>
      title="Estados"
      description="Catalogo usado por reservas. Se requieren Activa y Cancelada."
      queryKey={['estados']}
      data={query.data ?? []}
      isLoading={query.isLoading}
      error={query.error}
      schema={estadoSchema}
      emptyForm={{ nombre: '' }}
      toForm={(estado) => estado}
      normalize={(values) => values}
      createItem={(payload) => api.estados.create(payload as Omit<Estado, 'id'>)}
      updateItem={(id, payload) => api.estados.update(id, payload as Omit<Estado, 'id'>)}
      deleteItem={api.estados.remove}
      fields={[{ name: 'nombre', label: 'Nombre', type: 'text' }]}
      columns={[col('id', 'ID'), col('nombre', 'Nombre')]}
    />
  )
}

function TurnosPage() {
  const query = useQuery({ queryKey: ['turnos'], queryFn: api.turnos.list })
  const [horaInicio, setHoraInicio] = useState('')
  const [horaFin, setHoraFin] = useState('')
  const validar = useMutation({ mutationFn: () => api.turnos.validar(horaInicio, horaFin) })

  return (
    <EntityPage<Turno>
      title="Turnos"
      description="Horarios activos en los que el backend permite crear reservas."
      queryKey={['turnos']}
      data={query.data ?? []}
      isLoading={query.isLoading}
      error={query.error}
      schema={turnoSchema}
      emptyForm={{ nombre: '', horaInicio: '', horaFin: '', activo: true }}
      toForm={(turno) => ({ ...turno, horaInicio: shortTime(turno.horaInicio), horaFin: shortTime(turno.horaFin) })}
      normalize={(values) => ({ ...values, horaInicio: withSeconds(String(values.horaInicio)), horaFin: withSeconds(String(values.horaFin)) })}
      createItem={(payload) => api.turnos.create(payload as Omit<Turno, 'id'>)}
      updateItem={(id, payload) => api.turnos.update(id, payload as Omit<Turno, 'id'>)}
      deleteItem={api.turnos.remove}
      fields={[
        { name: 'nombre', label: 'Nombre', type: 'text' },
        { name: 'horaInicio', label: 'Hora inicio', type: 'time' },
        { name: 'horaFin', label: 'Hora fin', type: 'time' },
        { name: 'activo', label: 'Activo', type: 'checkbox' },
      ]}
      columns={[
        col('id', 'ID'),
        col('nombre', 'Nombre'),
        { accessorKey: 'horaInicio', header: 'Inicio', cell: ({ row }) => shortTime(row.original.horaInicio) },
        { accessorKey: 'horaFin', header: 'Fin', cell: ({ row }) => shortTime(row.original.horaFin) },
        { accessorKey: 'activo', header: 'Estado', cell: ({ row }) => <StatusBadge ok={row.original.activo} yes="Activo" no="Inactivo" /> },
      ]}
      extraHeader={
        <ToolPanel title="Validar horario">
          <input type="time" value={horaInicio} onChange={(event) => setHoraInicio(event.target.value)} />
          <input type="time" value={horaFin} onChange={(event) => setHoraFin(event.target.value)} />
          <button className="btn secondary" type="button" onClick={() => validar.mutate()}>
            <CheckCircle2 size={16} /> Validar
          </button>
          {validar.data !== undefined ? (
            <p className={validar.data ? 'ok-text' : 'error-text'}>
              {validar.data ? 'Horario valido para reservas.' : 'Horario fuera de turnos activos.'}
            </p>
          ) : null}
          <ResultError error={validar.error} />
        </ToolPanel>
      }
    />
  )
}

function ReservasPage() {
  const query = useQuery({ queryKey: ['reservas'], queryFn: api.reservas.list })
  const clientes = useQuery({ queryKey: ['clientes'], queryFn: api.clientes.list })
  const mesas = useQuery({ queryKey: ['mesas'], queryFn: api.mesas.list })
  const estados = useQuery({ queryKey: ['estados'], queryFn: api.estados.list })
  const queryClient = useQueryClient()
  const [fechaFiltro, setFechaFiltro] = useState('')
  const [clienteFiltro, setClienteFiltro] = useState('')
  const [estadoCambio, setEstadoCambio] = useState<Record<number, number>>({})

  const cambiarEstado = useMutation({
    mutationFn: ({ id, estadoId }: { id: number; estadoId: number }) => api.reservas.cambiarEstado(id, estadoId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['reservas'] }),
  })

  const clienteOptions = (clientes.data ?? []).map((cliente) => ({ label: fullName(cliente), value: cliente.id }))
  const mesaOptions = (mesas.data ?? []).map((mesa) => ({ label: `Mesa ${mesa.numero} (${mesa.capacidad})`, value: mesa.id }))
  const estadoOptions = (estados.data ?? []).map((estado) => ({ label: estado.nombre, value: estado.id }))
  const estadoActiva = estados.data?.find((estado) => estado.nombre.toLowerCase() === 'activa')?.id

  const filtered = (query.data ?? []).filter((reserva) => {
    const matchFecha = fechaFiltro ? reserva.fecha === fechaFiltro : true
    const matchCliente = clienteFiltro ? reserva.clienteId === Number(clienteFiltro) : true
    return matchFecha && matchCliente
  })

  return (
    <EntityPage<Reserva>
      title="Reservas"
      description="Creacion y seguimiento de reservas conectadas a clientes, mesas y estados."
      queryKey={['reservas']}
      data={filtered}
      isLoading={query.isLoading}
      error={query.error}
      schema={reservaSchema}
      emptyForm={{ fecha: '', horaInicio: '', horaFin: '', capacidad: '', clienteId: '', mesaId: '', estadoId: estadoActiva ?? '' }}
      toForm={(reserva) => ({
        ...reserva,
        horaInicio: shortTime(reserva.horaInicio),
        horaFin: shortTime(reserva.horaFin),
      })}
      normalize={(values) => ({
        ...values,
        horaInicio: withSeconds(String(values.horaInicio)),
        horaFin: withSeconds(String(values.horaFin)),
      })}
      createItem={(payload) => api.reservas.create(payload as Omit<Reserva, 'id' | 'estado'>)}
      updateItem={(id, payload) => api.reservas.update(id, payload as Omit<Reserva, 'id' | 'estado'>)}
      deleteItem={api.reservas.remove}
      fields={[
        { name: 'fecha', label: 'Fecha', type: 'date' },
        { name: 'horaInicio', label: 'Hora inicio', type: 'time' },
        { name: 'horaFin', label: 'Hora fin', type: 'time' },
        { name: 'capacidad', label: 'Personas', type: 'number' },
        { name: 'clienteId', label: 'Cliente', type: 'select', options: clienteOptions },
        { name: 'mesaId', label: 'Mesa', type: 'select', options: mesaOptions },
        { name: 'estadoId', label: 'Estado', type: 'select', options: estadoOptions },
      ]}
      columns={[
        col('id', 'ID'),
        col('fecha', 'Fecha'),
        { accessorKey: 'horaInicio', header: 'Inicio', cell: ({ row }) => shortTime(row.original.horaInicio) },
        { accessorKey: 'horaFin', header: 'Fin', cell: ({ row }) => shortTime(row.original.horaFin) },
        { accessorKey: 'clienteId', header: 'Cliente', cell: ({ row }) => lookupClient(clientes.data, row.original.clienteId) },
        { accessorKey: 'mesaId', header: 'Mesa', cell: ({ row }) => lookupMesa(mesas.data, row.original.mesaId) },
        { accessorKey: 'estado', header: 'Estado', cell: ({ row }) => row.original.estado ?? lookupName(estados.data, row.original.estadoId) },
        {
          id: 'cambiarEstado',
          header: 'Cambiar estado',
          cell: ({ row }) => (
            <div className="inline-actions">
              <select
                value={estadoCambio[row.original.id] ?? row.original.estadoId}
                onChange={(event) => setEstadoCambio((current) => ({ ...current, [row.original.id]: Number(event.target.value) }))}
              >
                {estadoOptions.map((estado) => (
                  <option key={estado.value} value={estado.value}>
                    {estado.label}
                  </option>
                ))}
              </select>
              <button
                className="icon-button"
                title="Guardar estado"
                type="button"
                onClick={() => cambiarEstado.mutate({ id: row.original.id, estadoId: estadoCambio[row.original.id] ?? row.original.estadoId })}
              >
                <Save size={15} />
              </button>
            </div>
          ),
        },
      ]}
      extraHeader={
        <div className="filters">
          <label>
            Fecha
            <input type="date" value={fechaFiltro} onChange={(event) => setFechaFiltro(event.target.value)} />
          </label>
          <label>
            Cliente
            <select value={clienteFiltro} onChange={(event) => setClienteFiltro(event.target.value)}>
              <option value="">Todos</option>
              {clienteOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button className="btn ghost" type="button" onClick={() => { setFechaFiltro(''); setClienteFiltro('') }}>
            <RefreshCcw size={16} /> Limpiar
          </button>
        </div>
      }
    />
  )
}

function BloqueosPage() {
  const query = useQuery({ queryKey: ['bloqueos'], queryFn: api.bloqueos.list })
  const mesas = useQuery({ queryKey: ['mesas'], queryFn: api.mesas.list })
  const mesaOptions = (mesas.data ?? []).map((mesa) => ({ label: `Mesa ${mesa.numero}`, value: mesa.id }))

  return (
    <EntityPage<Bloqueo>
      title="Bloqueos"
      description="Bloquea horarios de mesa por mantenimiento, eventos u otros motivos."
      queryKey={['bloqueos']}
      data={query.data ?? []}
      isLoading={query.isLoading}
      error={query.error}
      schema={bloqueoSchema}
      emptyForm={{ mesaId: '', fecha: '', horaInicio: '', horaFin: '', motivo: '' }}
      toForm={(bloqueo) => ({ ...bloqueo, horaInicio: shortTime(bloqueo.horaInicio), horaFin: shortTime(bloqueo.horaFin) })}
      normalize={(values) => ({ ...values, horaInicio: withSeconds(String(values.horaInicio)), horaFin: withSeconds(String(values.horaFin)) })}
      createItem={(payload) => api.bloqueos.create(payload as Omit<Bloqueo, 'id'>)}
      updateItem={(id, payload) => api.bloqueos.update(id, payload as Omit<Bloqueo, 'id'>)}
      deleteItem={api.bloqueos.remove}
      fields={[
        { name: 'mesaId', label: 'Mesa', type: 'select', options: mesaOptions },
        { name: 'fecha', label: 'Fecha', type: 'date' },
        { name: 'horaInicio', label: 'Hora inicio', type: 'time' },
        { name: 'horaFin', label: 'Hora fin', type: 'time' },
        { name: 'motivo', label: 'Motivo', type: 'textarea' },
      ]}
      columns={[
        col('id', 'ID'),
        { accessorKey: 'mesaId', header: 'Mesa', cell: ({ row }) => lookupMesa(mesas.data, row.original.mesaId) },
        col('fecha', 'Fecha'),
        { accessorKey: 'horaInicio', header: 'Inicio', cell: ({ row }) => shortTime(row.original.horaInicio) },
        { accessorKey: 'horaFin', header: 'Fin', cell: ({ row }) => shortTime(row.original.horaFin) },
        col('motivo', 'Motivo'),
      ]}
    />
  )
}

function ListaEsperaPage() {
  const query = useQuery({ queryKey: ['lista-espera'], queryFn: api.listaEspera.list })
  const clientes = useQuery({ queryKey: ['clientes'], queryFn: api.clientes.list })
  const mesas = useQuery({ queryKey: ['mesas'], queryFn: api.mesas.list })
  const queryClient = useQueryClient()
  const [promover, setPromover] = useState<ListaEspera | null>(null)
  const [mesaPromover, setMesaPromover] = useState('')

  const promoverMutation = useMutation({
    mutationFn: () => api.listaEspera.promover(promover?.id ?? 0, Number(mesaPromover)),
    onSuccess: () => {
      setPromover(null)
      setMesaPromover('')
      queryClient.invalidateQueries({ queryKey: ['lista-espera'] })
      queryClient.invalidateQueries({ queryKey: ['reservas'] })
    },
  })

  const clienteOptions = (clientes.data ?? []).map((cliente) => ({ label: fullName(cliente), value: cliente.id }))
  const mesaOptions = (mesas.data ?? []).map((mesa) => ({ label: `Mesa ${mesa.numero} (${mesa.capacidad})`, value: mesa.id }))

  return (
    <>
      <EntityPage<ListaEspera>
        title="Lista de espera"
        description="Solicitudes pendientes y promocion directa a reserva."
        queryKey={['lista-espera']}
        data={query.data ?? []}
        isLoading={query.isLoading}
        error={query.error}
        schema={listaEsperaSchema}
        emptyForm={{ clienteId: '', fecha: '', horaInicio: '', horaFin: '', cantidad: '' }}
        toForm={(item) => ({ ...item, horaInicio: shortTime(item.horaInicio), horaFin: shortTime(item.horaFin) })}
        normalize={(values) => ({ ...values, horaInicio: withSeconds(String(values.horaInicio)), horaFin: withSeconds(String(values.horaFin)) })}
        createItem={(payload) => api.listaEspera.create(payload as Omit<ListaEspera, 'id'>)}
        updateItem={(id, payload) => api.listaEspera.update(id, payload as Omit<ListaEspera, 'id'>)}
        fields={[
          { name: 'clienteId', label: 'Cliente', type: 'select', options: clienteOptions },
          { name: 'fecha', label: 'Fecha', type: 'date' },
          { name: 'horaInicio', label: 'Hora inicio', type: 'time' },
          { name: 'horaFin', label: 'Hora fin', type: 'time' },
          { name: 'cantidad', label: 'Personas', type: 'number' },
        ]}
        columns={[
          col('id', 'ID'),
          { accessorKey: 'clienteId', header: 'Cliente', cell: ({ row }) => lookupClient(clientes.data, row.original.clienteId) },
          col('fecha', 'Fecha'),
          { accessorKey: 'horaInicio', header: 'Inicio', cell: ({ row }) => shortTime(row.original.horaInicio) },
          { accessorKey: 'horaFin', header: 'Fin', cell: ({ row }) => shortTime(row.original.horaFin) },
          col('cantidad', 'Personas'),
          {
            id: 'promover',
            header: 'Promover',
            cell: ({ row }) => (
              <button className="btn compact" type="button" onClick={() => setPromover(row.original)}>
                <CheckCircle2 size={15} /> Reserva
              </button>
            ),
          },
        ]}
      />
      <Modal open={Boolean(promover)} title="Promover a reserva" onClose={() => setPromover(null)}>
        <div className="form-stack">
          <p className="muted">
            Selecciona una mesa disponible para crear la reserva del cliente #{promover?.clienteId}.
          </p>
          <select value={mesaPromover} onChange={(event) => setMesaPromover(event.target.value)}>
            <option value="">Mesa</option>
            {mesaOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ResultError error={promoverMutation.error} />
          <div className="modal-actions">
            <button className="btn ghost" type="button" onClick={() => setPromover(null)}>
              Cancelar
            </button>
            <button className="btn primary" type="button" onClick={() => promoverMutation.mutate()}>
              <Save size={16} /> Promover
            </button>
          </div>
        </div>
      </Modal>
    </>
  )
}

function EntityPage<T extends { id: number }>(props: EntityPageProps<T>) {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<T | null>(null)
  const [message, setMessage] = useState('')

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => props.createItem(payload),
    onSuccess: () => {
      setModalOpen(false)
      setEditing(null)
      setMessage('Registro guardado correctamente.')
      queryClient.invalidateQueries({ queryKey: props.queryKey })
    },
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Record<string, unknown> }) => props.updateItem(id, payload),
    onSuccess: () => {
      setModalOpen(false)
      setEditing(null)
      setMessage('Registro actualizado correctamente.')
      queryClient.invalidateQueries({ queryKey: props.queryKey })
    },
  })
  const deleteMutation = useMutation({
    mutationFn: (id: number) => props.deleteItem?.(id) ?? Promise.resolve(),
    onSuccess: () => {
      setMessage('Registro eliminado correctamente.')
      queryClient.invalidateQueries({ queryKey: props.queryKey })
    },
  })

  const columns = useMemo<ColumnDef<T>[]>(() => {
    const actionColumn: ColumnDef<T> = {
      id: 'acciones',
      header: 'Acciones',
      cell: ({ row }) => (
        <div className="row-actions">
          <button className="icon-button" title="Editar" type="button" onClick={() => { setEditing(row.original); setModalOpen(true) }}>
            <Pencil size={15} />
          </button>
          {props.deleteItem ? (
            <button className="icon-button danger" title="Eliminar" type="button" onClick={() => deleteMutation.mutate(row.original.id)}>
              <Trash2 size={15} />
            </button>
          ) : null}
        </div>
      ),
    }
    return [...props.columns, actionColumn]
  }, [props.columns, props.deleteItem, deleteMutation])

  const currentError = createMutation.error ?? updateMutation.error ?? deleteMutation.error

  return (
    <section>
      <PageHeader
        title={props.title}
        description={props.description}
        action={
          <button className="btn primary" type="button" onClick={() => { setEditing(null); setModalOpen(true) }}>
            <Plus size={16} /> Nuevo
          </button>
        }
      />
      {props.extraHeader}
      {message ? <p className="success-message">{message}</p> : null}
      <ResultError error={props.error ?? currentError} />
      {props.isLoading ? (
        <LoadingState />
      ) : (
        <DataTable columns={columns} data={props.data} searchPlaceholder={`Buscar en ${props.title.toLowerCase()}`} />
      )}
      <Modal open={modalOpen} title={editing ? `Editar ${props.title}` : `Nuevo ${props.title}`} onClose={() => setModalOpen(false)}>
        <RecordForm
          fields={props.fields}
          schema={props.schema}
          values={editing ? props.toForm(editing) : props.emptyForm}
          error={currentError}
          isSaving={createMutation.isPending || updateMutation.isPending}
          onSubmit={(values) => {
            const payload = props.normalize(values)
            if (editing) updateMutation.mutate({ id: editing.id, payload })
            else createMutation.mutate(payload)
          }}
        />
      </Modal>
    </section>
  )
}

function RecordForm({
  fields,
  schema,
  values,
  error,
  isSaving,
  onSubmit,
}: {
  fields: FormField[]
  schema: z.ZodObject<z.ZodRawShape>
  values: Record<string, unknown>
  error: unknown
  isSaving: boolean
  onSubmit: (values: Record<string, unknown>) => void
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FieldValues>({
    resolver: zodResolver(schema),
    defaultValues: values,
  })

  useEffect(() => {
    reset(values)
  }, [reset, values])

  return (
    <form className="form-stack" onSubmit={handleSubmit((formValues) => onSubmit(formValues))}>
      {fields.map((field) => (
        <label key={field.name} className={field.type === 'checkbox' ? 'check-field' : undefined}>
          <span>{field.label}</span>
          {field.type === 'select' ? (
            <select {...register(field.name)}>
              <option value="">Seleccionar</option>
              {(field.options ?? []).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : field.type === 'textarea' ? (
            <textarea rows={3} placeholder={field.placeholder} {...register(field.name)} />
          ) : field.type === 'checkbox' ? (
            <input type="checkbox" {...register(field.name)} />
          ) : (
            <input type={field.type} min={field.min} placeholder={field.placeholder} {...register(field.name)} />
          )}
          {errors[field.name]?.message ? <small className="field-error">{String(errors[field.name]?.message)}</small> : null}
        </label>
      ))}
      <ResultError error={error} />
      <div className="modal-actions">
        <button className="btn primary" type="submit" disabled={isSaving}>
          {isSaving ? <Loader2 size={16} className="spin" /> : <Save size={16} />}
          Guardar
        </button>
      </div>
    </form>
  )
}

function Modal({ open, title, children, onClose }: { open: boolean; title: string; children: React.ReactNode; onClose: () => void }) {
  if (!open) return null
  return (
    <div className="modal-backdrop" role="presentation">
      <section className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal-header">
          <h2>{title}</h2>
          <button className="icon-button" type="button" title="Cerrar" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        {children}
      </section>
    </div>
  )
}

function PageHeader({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </header>
  )
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

function ToolPanel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="tool-panel">
      <h2>{title}</h2>
      <div className="tool-controls">{children}</div>
    </section>
  )
}

function Metric({ title, value, icon }: { title: string; value: string | number; icon: React.ReactNode }) {
  return (
    <div className="metric">
      <div>{icon}</div>
      <span>{title}</span>
      <strong>{value}</strong>
    </div>
  )
}

function CompactList<T>({ items, render }: { items: T[]; render: (item: T) => React.ReactNode }) {
  if (items.length === 0) return <p className="muted">Sin registros.</p>
  return (
    <ul className="compact-list">
      {items.map((item, index) => (
        <li key={index}>{render(item)}</li>
      ))}
    </ul>
  )
}

function LoadingState() {
  return (
    <div className="loading">
      <Loader2 className="spin" size={20} />
      Cargando datos del backend...
    </div>
  )
}

function StatusBadge({ ok, yes, no }: { ok: boolean; yes: string; no: string }) {
  return <span className={ok ? 'badge ok' : 'badge off'}>{ok ? yes : no}</span>
}

function ResultMessage({ mutation }: { mutation: { data?: { disponible?: boolean; mensaje?: string }; error: unknown } }) {
  if (mutation.error) return <p className="error-text">{apiErrorMessage(mutation.error)}</p>
  if (!mutation.data) return null
  return <p className={mutation.data.disponible ? 'ok-text' : 'error-text'}>{mutation.data.mensaje}</p>
}

function ResultList({ items, error }: { items?: string[]; error: unknown }) {
  if (error) return <p className="error-text">{apiErrorMessage(error)}</p>
  if (!items || items.length === 0) return null
  return (
    <ul className="mini-list">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}

function ResultError({ error }: { error: unknown }) {
  if (!error) return null
  return <p className="error-message">{apiErrorMessage(error)}</p>
}

function col<T>(accessorKey: keyof T & string, header: string): ColumnDef<T> {
  return { accessorKey, header }
}

function fullName(cliente: Cliente) {
  return `${cliente.nombre} ${cliente.apellido}`
}

function lookupName(items: { id: number; nombre: string }[] | undefined, id: number) {
  return items?.find((item) => item.id === id)?.nombre ?? `#${id}`
}

function lookupClient(items: Cliente[] | undefined, id: number) {
  const cliente = items?.find((item) => item.id === id)
  return cliente ? fullName(cliente) : `#${id}`
}

function lookupMesa(items: Mesa[] | undefined, id: number) {
  const mesa = items?.find((item) => item.id === id)
  return mesa ? `Mesa ${mesa.numero}` : `#${id}`
}

const rootRoute = createRootRoute({ component: Shell })
const dashboardRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: DashboardPage })
const clientesRoute = createRoute({ getParentRoute: () => rootRoute, path: '/clientes', component: ClientesPage })
const reservasRoute = createRoute({ getParentRoute: () => rootRoute, path: '/reservas', component: ReservasPage })
const mesasRoute = createRoute({ getParentRoute: () => rootRoute, path: '/mesas', component: MesasPage })
const zonasRoute = createRoute({ getParentRoute: () => rootRoute, path: '/zonas', component: ZonasPage })
const turnosRoute = createRoute({ getParentRoute: () => rootRoute, path: '/turnos', component: TurnosPage })
const estadosRoute = createRoute({ getParentRoute: () => rootRoute, path: '/estados', component: EstadosPage })
const bloqueosRoute = createRoute({ getParentRoute: () => rootRoute, path: '/bloqueos', component: BloqueosPage })
const listaEsperaRoute = createRoute({ getParentRoute: () => rootRoute, path: '/lista-espera', component: ListaEsperaPage })

const routeTree = rootRoute.addChildren([
  dashboardRoute,
  clientesRoute,
  reservasRoute,
  mesasRoute,
  zonasRoute,
  turnosRoute,
  estadosRoute,
  bloqueosRoute,
  listaEsperaRoute,
])

const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

export default App
