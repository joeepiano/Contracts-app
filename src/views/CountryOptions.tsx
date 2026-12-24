import type { ReactNode } from 'react'
import { COUNTRIES, countryName, MAIN_COUNTRIES } from '../lib/countries'

/** The choices in every country menu: our main countries first, then any extra groups, then all the others. */
export function CountryOptions({ without = [], children }: { without?: string[]; children?: ReactNode }) {
  const option = (code: string) => !without.includes(code) && <option key={code} value={code}>{countryName(code)}</option>
  return (
    <>
      <optgroup label="Main countries">{MAIN_COUNTRIES.map(option)}</optgroup>
      {children}
      <optgroup label="Other countries">
        {COUNTRIES.filter((c) => !MAIN_COUNTRIES.includes(c.code)).map((c) => option(c.code))}
      </optgroup>
    </>
  )
}
