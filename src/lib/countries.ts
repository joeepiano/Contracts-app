import type { Contract } from './contracts'

const CODES =
  'AD AE AF AG AI AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW'.split(
    ' ',
  )

const names = new Intl.DisplayNames(['en'], { type: 'region' })
export const countryName = (code: string) => names.of(code) ?? code

export const COUNTRIES = CODES.map((code) => ({ code, name: countryName(code) })).sort((a, b) =>
  a.name.localeCompare(b.name),
)

/** The countries we work in most, in the order the team wants them. */
export const MAIN_COUNTRIES = 'AE BH KW QA OM SA EG MY IN AU JO IQ SY LB'.split(' ')

export const GROUPS: { name: string; codes: string[] }[] = [
  {
    name: 'European Union',
    codes: 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE'.split(' '),
  },
  { name: 'Gulf (GCC)', codes: 'AE BH KW OM QA SA'.split(' ') },
  { name: 'Southeast Asia', codes: 'BN ID KH LA MM MY PH SG TH TL VN'.split(' ') },
  { name: 'North America', codes: 'CA MX US'.split(' ') },
]

/** Names whole regions where every member is listed, so "27 countries" can read "European Union". */
function condensed(codes: string[]): string[] {
  let rest = [...codes]
  const found: string[] = []
  for (const group of GROUPS) {
    if (group.codes.every((code) => rest.includes(code))) {
      found.push(group.name)
      rest = rest.filter((code) => !group.codes.includes(code))
    }
  }
  return [...found, ...rest.map(countryName).sort((a, b) => a.localeCompare(b))]
}

export function describeTerritory(c: Pick<Contract, 'worldwide' | 'countries'>, limit = Infinity): string {
  const list = condensed(c.countries)
  const shown = list.length > limit ? `${list.slice(0, limit).join(', ')} +${list.length - limit}` : list.join(', ')
  if (!c.worldwide) return shown || 'None listed'
  return list.length ? `Worldwide except ${shown}` : 'Worldwide'
}
