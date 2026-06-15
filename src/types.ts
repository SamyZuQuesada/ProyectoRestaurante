export type Cliente = {
  id: number
  nombre: string
  apellido: string
  telefono: number
  cedula: number
}

export type Zona = {
  id: number
  nombre: string
  disponibilidad: boolean
}

export type Mesa = {
  id: number
  numero: number
  capacidad: number
  zonaId: number
}

export type Estado = {
  id: number
  nombre: string
}

export type Turno = {
  id: number
  nombre: string
  horaInicio: string
  horaFin: string
  activo: boolean
}

export type Reserva = {
  id: number
  fecha: string
  horaInicio: string
  horaFin: string
  capacidad: number
  clienteId: number
  mesaId: number
  estadoId: number
  estado?: string
}

export type Bloqueo = {
  id: number
  mesaId: number
  fecha: string
  horaInicio: string
  horaFin: string
  motivo: string
}

export type ListaEspera = {
  id: number
  clienteId: number
  fecha: string
  horaInicio: string
  horaFin: string
  cantidad: number
}

export type Disponibilidad = {
  disponible: boolean
  mensaje: string
}
