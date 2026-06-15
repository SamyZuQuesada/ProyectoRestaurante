import axios, { AxiosError } from 'axios'
import type {
  Bloqueo,
  Cliente,
  Disponibilidad,
  Estado,
  ListaEspera,
  Mesa,
  Reserva,
  Turno,
  Zona,
} from './types'

export const http = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
})

export function apiErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError
    const data = axiosError.response?.data
    if (typeof data === 'string') return data
    if (data && typeof data === 'object' && 'message' in data) {
      return String((data as { message: unknown }).message)
    }
    if (axiosError.message) return axiosError.message
  }
  if (error instanceof Error) return error.message
  return 'Ocurrio un error inesperado.'
}

export function withSeconds(value: string) {
  if (!value) return value
  return value.length === 5 ? `${value}:00` : value
}

export function shortTime(value: string) {
  return value?.slice(0, 5) ?? ''
}

export const api = {
  clientes: {
    list: () => http.get<Cliente[]>('/Clientes').then((res) => res.data),
    create: (payload: Omit<Cliente, 'id'>) =>
      http.post<Cliente>('/Clientes', payload).then((res) => res.data),
    update: (id: number, payload: Omit<Cliente, 'id'>) =>
      http.put<Cliente>(`/Clientes/${id}`, payload).then((res) => res.data),
    remove: (id: number) => http.delete(`/Clientes/${id}`).then((res) => res.data),
  },
  zonas: {
    list: () => http.get<Zona[]>('/Zonas').then((res) => res.data),
    create: (payload: Omit<Zona, 'id'>) =>
      http.post<Zona>('/Zonas', payload).then((res) => res.data),
    update: (id: number, payload: Omit<Zona, 'id'>) =>
      http.put<Zona>(`/Zonas/${id}`, payload).then((res) => res.data),
    remove: (id: number) => http.delete(`/Zonas/${id}`).then((res) => res.data),
  },
  mesas: {
    list: () => http.get<Mesa[]>('/Mesas').then((res) => res.data),
    create: (payload: Omit<Mesa, 'id'>) =>
      http.post<Mesa>('/Mesas', payload).then((res) => res.data),
    update: (id: number, payload: Omit<Mesa, 'id'>) =>
      http.put<Mesa>(`/Mesas/${id}`, payload).then((res) => res.data),
    remove: (id: number) => http.delete(`/Mesas/${id}`).then((res) => res.data),
    byCapacidad: (capacidad: number) =>
      http.get<Mesa[]>(`/Mesas/capacidad/${capacidad}`).then((res) => res.data),
    byNumero: (numero: number) =>
      http.get<Mesa>(`/Mesas/numero/${numero}`).then((res) => res.data),
    disponibilidad: (id: number, fecha: string, horaInicio: string, horaFin: string) =>
      http
        .get<Disponibilidad>(`/Mesas/${id}/disponibilidad/${fecha}/${withSeconds(horaInicio)}/${withSeconds(horaFin)}`)
        .then((res) => res.data),
    disponibles: (fecha: string, horaInicio: string, horaFin: string) =>
      http
        .get<Mesa[]>(`/Mesas/disponibles/${fecha}/${withSeconds(horaInicio)}/${withSeconds(horaFin)}`)
        .then((res) => res.data),
  },
  estados: {
    list: () => http.get<Estado[]>('/Estados').then((res) => res.data),
    create: (payload: Omit<Estado, 'id'>) =>
      http.post<Estado>('/Estados', payload).then((res) => res.data),
    update: (id: number, payload: Omit<Estado, 'id'>) =>
      http.put<Estado>(`/Estados/${id}`, payload).then((res) => res.data),
    remove: (id: number) => http.delete(`/Estados/${id}`).then((res) => res.data),
  },
  turnos: {
    list: () => http.get<Turno[]>('/Turnos').then((res) => res.data),
    create: (payload: Omit<Turno, 'id'>) =>
      http.post<Turno>('/Turnos', payload).then((res) => res.data),
    update: (id: number, payload: Omit<Turno, 'id'>) =>
      http.put<Turno>(`/Turnos/${id}`, payload).then((res) => res.data),
    remove: (id: number) => http.delete(`/Turnos/${id}`).then((res) => res.data),
    validar: (horaInicio: string, horaFin: string) =>
      http.get<boolean>(`/Turnos/validar/${withSeconds(horaInicio)}/${withSeconds(horaFin)}`).then((res) => res.data),
  },
  reservas: {
    list: () => http.get<Reserva[]>('/Reservas').then((res) => res.data),
    create: (payload: Omit<Reserva, 'id' | 'estado'>) =>
      http.post<Reserva>('/Reservas', payload).then((res) => res.data),
    update: (id: number, payload: Omit<Reserva, 'id' | 'estado'>) =>
      http.put<Reserva>(`/Reservas/${id}`, payload).then((res) => res.data),
    remove: (id: number) => http.delete(`/Reservas/${id}`).then((res) => res.data),
    byCliente: (clienteId: number) =>
      http.get<Reserva[]>(`/Reservas/cliente/${clienteId}`).then((res) => res.data),
    byFecha: (fecha: string) =>
      http.get<Reserva[]>(`/Reservas/fecha/${fecha}`).then((res) => res.data),
    cambiarEstado: (id: number, estadoId: number) =>
      http.put<Reserva>(`/Reservas/${id}/estado/${estadoId}`).then((res) => res.data),
  },
  bloqueos: {
    list: () => http.get<Bloqueo[]>('/Bloqueos').then((res) => res.data),
    create: (payload: Omit<Bloqueo, 'id'>) =>
      http.post<string>('/Bloqueos/bloquear', payload).then((res) => res.data),
    update: (id: number, payload: Omit<Bloqueo, 'id'>) =>
      http.put<Bloqueo>(`/Bloqueos/${id}`, payload).then((res) => res.data),
    remove: (id: number) => http.delete(`/Bloqueos/mesa/${id}`).then((res) => res.data),
  },
  listaEspera: {
    list: () => http.get<ListaEspera[]>('/ListaEspera').then((res) => res.data),
    create: (payload: Omit<ListaEspera, 'id'>) =>
      http.post<ListaEspera>('/ListaEspera', payload).then((res) => res.data),
    update: (id: number, payload: Omit<ListaEspera, 'id'>) =>
      http.put<ListaEspera>(`/ListaEspera/${id}`, payload).then((res) => res.data),
    promover: (listaEsperaId: number, mesaId: number) =>
      http.post<string>(`/ListaEspera/${listaEsperaId}/promover/${mesaId}`).then((res) => res.data),
  },
}
