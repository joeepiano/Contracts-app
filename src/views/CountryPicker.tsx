import { useId } from 'react'
import { COUNTRIES, countryName, GROUPS } from '../lib/countries'

export function CountryPicker(props: {
  worldwide: boolean
  countries: string[]
  problem?: string
  onWorldwide: (value: boolean) => void
  onCountries: (codes: string[]) => void
}) {
  const { worldwide, countries } = props
  const id = useId()
  const addCodes = (codes: string[]) => props.onCountries([...new Set([...countries, ...codes])])

  return (
    <div className="picker">
      <div role="radiogroup" aria-label="Where we may sell" className="choices">
        <label className="check">
          <input type="radio" name={id} checked={!worldwide} onChange={() => props.onWorldwide(false)} />
          <span>Only in listed countries</span>
        </label>
        <label className="check">
          <input type="radio" name={id} checked={worldwide} onChange={() => props.onWorldwide(true)} />
          <span>Worldwide, with any exceptions listed</span>
        </label>
      </div>
      <label className="field">
        <span>{worldwide ? 'Add an exception' : 'Add a country or region'}</span>
        <select
          value=""
          aria-invalid={!!props.problem}
          onChange={(e) => {
            const group = GROUPS.find((g) => g.name === e.target.value)
            if (e.target.value) addCodes(group ? group.codes : [e.target.value])
          }}
        >
          <option value="">Choose…</option>
          <optgroup label="Regions">
            {GROUPS.map((g) => <option key={g.name} value={g.name}>{g.name}</option>)}
          </optgroup>
          <optgroup label="Countries">
            {COUNTRIES.filter((x) => !countries.includes(x.code)).map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
          </optgroup>
        </select>
        {props.problem && <em className="problem">{props.problem}</em>}
      </label>
      {countries.length > 0 && (
        <ul className="chips" aria-label={worldwide ? 'Exceptions' : 'Allowed countries'}>
          {countries.map((code) => (
            <li key={code}>
              <button type="button" aria-label={`Remove ${countryName(code)}`} onClick={() => props.onCountries(countries.filter((x) => x !== code))}>
                {countryName(code)} <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
