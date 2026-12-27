import {
  getNightDate,
  getSeasonName,
  getSeasonYear,
  type SeasonType,
} from '@lagranja/core'
import { supabase } from '../lib/supabase'

interface Season {
  id: string
  type: SeasonType
  year: number
  name: string
  status: 'upcoming' | 'active' | 'finished'
}

interface EventNight {
  id: string
  seasonId: string
  number: number
  date: string
  status: 'scheduled' | 'live' | 'finished'
}

async function findOrCreateSeason(type: SeasonType, year: number): Promise<Season> {
  // Use maybeSingle() so "not found" returns null error instead of PGRST116
  const find = () =>
    supabase.from('seasons').select('*').eq('type', type).eq('year', year).maybeSingle()

  let { data, error } = await find()
  if (!data && !error) {
    // Dos celulares pueden crearla a la vez: el segundo usa la del primero
    const created = await supabase
      .from('seasons')
      .upsert(
        { type, year, name: getSeasonName(type, year), status: 'active' },
        { onConflict: 'type,year', ignoreDuplicates: true }
      )
    if (created.error) throw new Error(`Error creando season: ${created.error.message}`)
    ;({ data, error } = await find())
  }
  if (error) throw new Error(`Error buscando season: ${error.message}`)
  if (!data) throw new Error('Season no fue creada')

  return { id: data.id, type: data.type, year: data.year, name: data.name, status: data.status }
}

async function findOrCreateEventNight(
  seasonId: string,
  eventNumber: number,
  nightDate: string
): Promise<EventNight> {
  const find = () =>
    supabase
      .from('event_nights')
      .select('*')
      .eq('season_id', seasonId)
      .eq('number', eventNumber)
      .maybeSingle()

  let { data, error } = await find()
  if (!data && !error) {
    const created = await supabase
      .from('event_nights')
      .upsert(
        { season_id: seasonId, number: eventNumber, date: nightDate, status: 'live' },
        { onConflict: 'season_id,number', ignoreDuplicates: true }
      )
    if (created.error) throw new Error(`Error creando fecha: ${created.error.message}`)
    ;({ data, error } = await find())
  }
  if (error) throw new Error(`Error buscando fecha: ${error.message}`)
  if (!data) throw new Error('Fecha no fue creada')

  return {
    id: data.id,
    seasonId: data.season_id,
    number: data.number,
    date: data.date,
    status: data.status,
  }
}

/**
 * Busca o crea Season y EventNight. Lanza error en vez de retornar null
 * para que los llamadores puedan surfacear el problema al usuario.
 */
async function resolveEvent(
  seasonType: SeasonType,
  eventNumber: number
): Promise<{ season: Season; event: EventNight }> {
  const nightDate = getNightDate(new Date())
  const year = getSeasonYear(seasonType, nightDate)
  const season = await findOrCreateSeason(seasonType, year)
  const event = await findOrCreateEventNight(season.id, eventNumber, nightDate)
  return { season, event }
}

export function useSeasons() {
  return { resolveEvent }
}
