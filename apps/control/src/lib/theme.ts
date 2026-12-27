import type { TournamentFormat } from '@lagranja/types'

/** Felt color per tournament, so nobody runs a Fraca thinking it is a Tuesday date */
export const FELT: Record<TournamentFormat, string> = {
  regular: '#14573b',
  summer: '#8c2327',
  summer_final: '#6d1a35',
  subzero: '#175f7c',
  fraca: '#4d3185',
  final: '#6b4c0e',
}

export const HONGO = `${import.meta.env.BASE_URL}hongo.png`
