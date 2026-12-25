import { describe, expect, it } from 'vitest'
import { sampleContracts, sampleProjects } from '../src/data/sample'
import { canSellIn, emptyContract, findProblems, keyDates, sellingRights, timeline, type Contract } from '../src/lib/contracts'
import { countryName, COUNTRIES, describeTerritory, GROUPS, MAIN_COUNTRIES } from '../src/lib/countries'
import { saveWithFile } from '../src/data/saveWithFile'
import { projectsToCsv, toCsv } from '../src/lib/csv'
import { findFileProblem, safeLink } from '../src/lib/files'
import { emptyProject, findProjectProblems, knownName, listPartners, newNames } from '../src/lib/projects'
import { addMonths, daysBetween, showDistance } from '../src/lib/dates'

const make = (fields: Partial<Contract>): Contract => ({
  ...emptyContract(), id: 'x', counterparty: 'A', countries: ['FR'], ...fields,
})
const TODAY = '2026-12-24'

describe('dates', () => {
  it('keeps month ends inside the month', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2027-11-30', 3)).toBe('2028-02-29')
    expect(addMonths('2026-12-24', -12)).toBe('2025-12-24')
  })
  it('counts days across a clock change', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2)
    expect(showDistance(TODAY, '2026-12-25')).toBe('tomorrow')
  })
})

describe('timeline', () => {
  it('is active through the last day and expired after it', () => {
    expect(timeline(make({ end_date: TODAY }), TODAY).status).toBe('active')
    expect(timeline(make({ end_date: '2026-12-23' }), TODAY).status).toBe('expired')
  })
  it('works out the notice deadline', () => {
    expect(timeline(make({ end_date: '2027-03-31', notice_days: 90 }), TODAY).noticeBy).toBe('2026-12-31')
  })
  it('rolls an automatic renewal forward from the original date', () => {
    const t = timeline(make({ end_date: '2026-08-31', auto_renews: true, renewal_months: 3, notice_days: 30 }), TODAY)
    expect(t).toMatchObject({ status: 'active', end: '2027-02-28', renewals: 2, noticeBy: '2027-01-29', start: '2026-12-01' })
  })
  it('gives the next chance to stop once the notice day has passed', () => {
    const t = timeline(make({ end_date: '2027-01-15', auto_renews: true, renewal_months: 12, notice_days: 60 }), TODAY)
    expect(t.noticeBy).toBe('2026-11-16')
    expect(t.nextNoticeBy).toBe('2027-11-16')
  })
  it('stops renewing once notice was given', () => {
    const c = make({ end_date: '2026-06-30', auto_renews: true, renewal_months: 12, notice_days: 60, ended_on: '2027-06-30' })
    expect(timeline(c, TODAY)).toMatchObject({ status: 'active', end: '2027-06-30', endKind: 'ends', noticeBy: null })
    expect(timeline(c, '2027-07-01').status).toBe('ended')
  })
  it('handles contracts that have not started or never end', () => {
    expect(timeline(make({ start_date: '2027-01-01' }), TODAY)).toMatchObject({ status: 'not_started', end: null })
  })
})

describe('key dates', () => {
  it('sorts by day and leaves out finished contracts', () => {
    const found = keyDates(
      [make({ id: 'a', end_date: '2027-02-01', notice_days: 30 }), make({ id: 'b', end_date: '2027-01-10' }), make({ id: 'c', end_date: '2026-01-01' })],
      TODAY,
      '2027-03-01',
    )
    expect(found.map((k) => [k.contract.id, k.kind, k.day])).toEqual([
      ['a', 'notice', '2027-01-02'],
      ['b', 'expires', '2027-01-10'],
      ['a', 'expires', '2027-02-01'],
    ])
  })
})

describe('countries', () => {
  it('treats the list as exceptions when worldwide', () => {
    expect(canSellIn(make({ countries: ['FR'] }), 'FR')).toBe(true)
    expect(canSellIn(make({ countries: ['FR'] }), 'DE')).toBe(false)
    expect(canSellIn(make({ worldwide: true, countries: ['FR'] }), 'FR')).toBe(false)
    expect(canSellIn(make({ worldwide: true, countries: ['FR'] }), 'DE')).toBe(true)
  })
  it('keeps the strongest right in each country', () => {
    const rights = sellingRights(
      [make({ worldwide: true, countries: ['IR'] }), make({ countries: ['FR', 'DE'] }), make({ countries: ['DE'], exclusivity: 'exclusive' })],
      ['FR', 'DE', 'US', 'IR'],
    )
    expect(Object.fromEntries(rights)).toEqual({ FR: 'named', DE: 'exclusive', US: 'worldwide' })
  })
  it('names whole regions', () => {
    expect(describeTerritory({ worldwide: false, countries: [...GROUPS[0]!.codes, 'CH'] })).toBe('European Union, Switzerland')
    expect(describeTerritory({ worldwide: true, countries: [] })).toBe('Worldwide')
  })
  it('knows every country it uses', () => {
    const codes = new Set(COUNTRIES.map((c) => c.code))
    expect(codes.size).toBe(COUNTRIES.length)
    for (const code of [...MAIN_COUNTRIES, ...GROUPS.flatMap((g) => g.codes), ...sampleContracts(TODAY).flatMap((c) => c.countries)])
      expect(codes.has(code), code).toBe(true)
    for (const { code } of COUNTRIES) expect(countryName(code)).not.toBe(code)
  })
})

describe('saving and exporting', () => {
  it('accepts every sample contract, on any day', () => {
    for (const day of [TODAY, '2028-02-29', '2027-03-31'])
      for (const c of sampleContracts(day)) expect(findProblems(c), c.counterparty).toEqual({})
    for (const p of sampleProjects(TODAY)) expect(findProjectProblems(p)).toEqual({})
  })
  it('catches mistakes', () => {
    const p = findProblems(make({ counterparty: ' ', start_date: '2027-01-01', end_date: '2026-01-01', file_url: 'javascript:alert(1)' }))
    expect(Object.keys(p).sort()).toEqual(['counterparty', 'end_date', 'file_url'])
    expect(findProblems(make({ signatory_email: 'ana@' }))).toHaveProperty('signatory_email')
    expect(findProblems(make({ signatory_email: 'ana@example.com' }))).toEqual({})
    expect(findProblems(make({ auto_renews: true }))).toHaveProperty('renewal_months')
  })
  it('only opens web links', () => {
    expect(safeLink('javascript:alert(1)')).toBeNull()
    expect(safeLink('https://example.com/a.pdf')).toBe('https://example.com/a.pdf')
  })
  it('writes safe spreadsheet cells', () => {
    const csv = toCsv([make({ counterparty: '=1+1', signatory_name: 'Say "hi", ok' })], TODAY)
    expect(csv).toContain(`'=1+1,"Say ""hi"", ok"`)
  })
})

describe('files', () => {
  const MB = 1024 * 1024
  it('allows 10 MB and asks to compress anything over it', () => {
    expect(findFileProblem({ name: 'a.PDF', size: 10 * MB })).toBeNull()
    expect(findFileProblem({ name: 'a.pdf', size: 10 * MB + 1 })).toMatch(/10\.1 MB.*Compress/)
  })
  it('refuses other kinds of file', () => {
    expect(findFileProblem({ name: 'a.html', size: 5 })).toMatch(/PDF/)
    expect(findFileProblem({ name: 'constructor', size: 5 })).toMatch(/PDF/)
    expect(findFileProblem({ name: 'a.constructor', size: 5 })).toMatch(/PDF/)
  })

  const attempt = async (fails: boolean, file: File | null, item = make({ file_path: 'old', file_name: 'old.pdf' })) => {
    const deleted: string[] = []
    const store = { uploadFile: async () => 'new', deleteFile: async (path: string) => void deleted.push(path) }
    const saved = await saveWithFile(store, item, 'old', file, async (x) => {
      if (fails) throw new Error('no')
      return x
    }).catch(() => null)
    return { deleted, path: saved?.file_path, name: saved?.file_name }
  }
  const file = new File(['x'], 'letter.pdf')
  it('deletes the old file only after the new one is saved', async () => {
    expect(await attempt(false, file)).toEqual({ deleted: ['old'], path: 'new', name: 'letter.pdf' })
    expect(await attempt(true, file)).toEqual({ deleted: ['new'], path: undefined, name: undefined })
    expect(await attempt(false, null)).toEqual({ deleted: [], path: 'old', name: 'old.pdf' })
    expect(await attempt(false, null, make({}))).toMatchObject({ deleted: ['old'], path: '' })
  })
})

describe('partners', () => {
  const projects = [{ ...emptyProject('acme  ltd'), id: 'p' }, { ...emptyProject('Zed'), id: 'q' }]
  const partners = listPartners([make({ counterparty: 'Acme Ltd' })], projects)
  it('groups contracts and projects by name, whatever the spacing and capitals', () => {
    expect(partners.map((p) => [p.name, p.contracts.length, p.projects.length])).toEqual([['Acme Ltd', 1, 1], ['Zed', 0, 1]])
    expect(knownName(partners, ' ACME LTD ')).toBe('Acme Ltd')
    expect(knownName(partners, ' New ')).toBe('New')
  })
  it('keeps companies that have nothing yet, and joins them to their contracts', () => {
    const companies = [{ id: '1', name: 'ACME Ltd' }, { id: '2', name: 'Empty Co' }]
    const list = listPartners([make({ counterparty: 'Acme Ltd' })], [], companies)
    expect(list.map((p) => [p.name, p.contracts.length])).toEqual([['ACME Ltd', 1], ['Empty Co', 0]])
    expect(newNames('empty co\n\n New  Co \r\nnew co\nOther', list)).toEqual(['New Co', 'Other'])
  })
  it('needs a partner and a project name', () => {
    expect(Object.keys(findProjectProblems(emptyProject()))).toEqual(['partner', 'name'])
  })
  it('exports projects', () => {
    expect(projectsToCsv([{ ...emptyProject('A'), name: 'Tower', country: 'AE' }])).toContain('A,Tower,Authorization,United Arab Emirates')
  })
})
