/** Official calendar of the season. Update this file once a year. */
export const FIXTURE_YEAR = 2027

export interface FixtureTournament {
  name: string
  period: string
  detail: string
  /** One dd/mm per date, in order. All of them are played on Tuesdays */
  dates: string[]
  finals: { label: string; when: string }[]
}

export const FIXTURE: FixtureTournament[] = [
  {
    name: 'Summer Cup',
    period: '29 de diciembre — 23 de febrero',
    detail: '9 fechas + Mesa Final Inclusiva',
    dates: ['29/12', '05/01', '12/01', '19/01', '26/01', '02/02', '09/02', '16/02', '23/02'],
    finals: [{ label: 'Mesa Final Inclusiva', when: 'Martes 02/03' }],
  },
  {
    name: 'Apertura',
    period: '9 de marzo — 20 de julio',
    detail: '20 fechas + Fraca + Final',
    dates: [
      '09/03', '16/03', '23/03', '30/03', '06/04', '13/04', '20/04', '27/04', '04/05', '11/05',
      '18/05', '25/05', '01/06', '08/06', '15/06', '22/06', '29/06', '06/07', '13/07', '20/07',
    ],
    finals: [
      { label: 'Fraca Seven', when: 'Viernes 23/07' },
      { label: 'Final Seven', when: 'Martes 27/07' },
    ],
  },
  {
    name: 'Clausura',
    period: '3 de agosto — 14 de diciembre',
    detail: '20 fechas + Fraca + Final',
    dates: [
      '03/08', '10/08', '17/08', '24/08', '31/08', '07/09', '14/09', '21/09', '28/09', '05/10',
      '12/10', '19/10', '26/10', '02/11', '09/11', '16/11', '23/11', '30/11', '07/12', '14/12',
    ],
    finals: [
      { label: 'Fraca Seven', when: 'Viernes 17/12' },
      { label: 'Final Seven', when: 'Martes 21/12' },
    ],
  },
]

export const CANUELAZO = {
  name: 'Cañuelazo',
  when: 'Sábado 16 de enero',
  detail: 'Asado + Truco + Pileta',
  tournament: 'Tag Team Invitational',
}
