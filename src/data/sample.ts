import { emptyContract, type Contract } from '../lib/contracts'
import { GROUPS } from '../lib/countries'
import { emptyProject, type Project } from '../lib/projects'
import { addDays, addMonths, type Day } from '../lib/dates'

const EU = GROUPS[0]!.codes
const GCC = GROUPS[1]!.codes

/** Made-up contracts, dated around today so that every situation always shows. */
export function sampleContracts(today: Day): Contract[] {
  const day = (offset: number) => addDays(today, offset)
  /** A term of "months" whose last day is "offset" days from today. */
  const term = (offset: number, months: number) => ({
    start_date: addDays(addMonths(day(offset), -months), 1),
    end_date: day(offset),
  })
  const auto = (renewal_months: number, notice_days: number) => ({ auto_renews: true, renewal_months, notice_days })

  const list: Partial<Contract>[] = [
    {
      counterparty: 'Northwind Audio', signatory_name: 'Omar Haddad', signatory_email: 'omar.haddad@example.com', requested_by: 'Maya',
      ...term(98, 24), ...auto(12, 90), exclusivity: 'exclusive', exclusivity_note: 'We are the only distributor in these countries.',
      countries: GCC, payment_terms: 'Net 60 from invoice date',
      minimums: 'USD 200,000 of purchases a year', termination_terms: '90 days written notice before the term ends. 30 days to fix a serious breach.',
    },
    {
      counterparty: 'Alder & Finch', signatory_name: 'Claire Finch', signatory_email: 'claire.finch@example.com', requested_by: 'Tom',
      ...term(21, 12), notice_days: null, exclusivity: 'non_exclusive', countries: ['GB', 'IE'],
      payment_terms: 'Net 30', termination_terms: 'Ends by itself on the expiry date.',
      notes: 'They have asked for a longer payment period in the next contract.',
    },
    {
      counterparty: 'Kestrel Home', signatory_name: 'Jonas Weber', signatory_email: 'jonas.weber@example.com', requested_by: 'Maya',
      ...term(152, 36), ...auto(12, 120), exclusivity: 'exclusive', countries: EU,
      payment_terms: '30% in advance, 70% on delivery',
      minimums: '4,000 units a year. They can appoint others if we miss it two years running.',
      termination_terms: '120 days written notice before renewal.',
    },
    {
      counterparty: 'Sato Seiki', signatory_name: 'Kenji Sato', signatory_email: 'kenji.sato@example.com', requested_by: 'Lin',
      ...term(40, 24), ...auto(24, 60), exclusivity: 'non_exclusive', countries: ['JP', 'KR', 'TW'],
      payment_terms: 'Letter of credit, 90 days',
      termination_terms: '60 days notice before the term ends. No early exit.',
    },
    {
      counterparty: 'Bluebird Retail', signatory_name: 'Priya Nair', signatory_email: 'priya.nair@example.com', requested_by: 'Tom',
      start_date: day(-410), end_date: null, exclusivity: 'non_exclusive', worldwide: true, countries: ['RU', 'BY', 'KP', 'IR', 'SY'],
      payment_terms: 'Paid every 14 days, less 12% commission', termination_terms: 'Either side, 30 days notice at any time.',
    },
    {
      counterparty: 'Pampas Trading', signatory_name: 'Lucía Romero', signatory_email: 'lucia.romero@example.com', requested_by: 'Sofia',
      ...term(67, 18), notice_days: 30, exclusivity: 'partial', exclusivity_note: 'Exclusive in Argentina and Uruguay only.',
      countries: ['AR', 'UY', 'CL', 'PE'], payment_terms: '8% commission, paid quarterly',
    },
    {
      counterparty: 'Halden Medical', signatory_name: 'Ingrid Halden', signatory_email: 'ingrid.halden@example.com', requested_by: 'Lin',
      ...term(301, 24), notice_days: 90, exclusivity: 'exclusive', countries: ['NO', 'SE', 'DK', 'FI', 'IS'],
      payment_terms: 'Net 45', minimums: 'EUR 150,000 in year one, 200,000 in year two',
    },
    {
      counterparty: 'Cedar Valley Foods', signatory_name: 'Rana Khoury', signatory_email: 'rana.khoury@example.com', requested_by: 'Sofia',
      ...term(-120, 12), ...auto(12, 60), exclusivity: 'project', exclusivity_note: 'Given project by project, by letter.', countries: ['LB', 'JO', 'EG'],
      payment_terms: 'Net 30, 5% royalty on net sales',
    },
    {
      counterparty: 'Orchard Lane', signatory_name: 'Emily Lane', signatory_email: 'emily.lane@example.com', requested_by: 'Maya',
      ...term(11, 36), notice_days: null, exclusivity: 'exclusive', countries: ['AU', 'NZ'],
      payment_terms: '7% royalty, paid twice a year', minimums: 'AUD 25,000 minimum royalty a year',
    },
    {
      counterparty: 'Meridian Logistics', signatory_name: 'Pieter de Vries', signatory_email: 'pieter.de.vries@example.com', requested_by: 'Tom',
      ...term(186, 12), ...auto(12, 30), exclusivity: 'not_stated', countries: ['NL', 'BE', 'DE'],
      payment_terms: 'Monthly in advance',
    },
    {
      counterparty: 'Silverline Optics', signatory_name: 'Grace Miller', signatory_email: 'grace.miller@example.com', requested_by: 'Sofia',
      ...term(520, 36), notice_days: 180, exclusivity: 'exclusive', countries: ['US', 'CA', 'MX'],
      payment_terms: 'Net 60, 2% discount within 10 days', minimums: 'USD 600,000 a year',
      termination_terms: 'Change of ownership lets either side end it with 60 days notice.',
    },
    {
      counterparty: 'Tamarind Textiles', signatory_name: 'Arjun Mehta', signatory_email: 'arjun.mehta@example.com', requested_by: 'Lin',
      start_date: day(18), end_date: addDays(addMonths(day(18), 24), -1), ...auto(12, 60), exclusivity: 'non_exclusive',
      countries: ['IN', 'LK', 'BD'], payment_terms: '50% deposit, balance before shipping',
    },
    {
      counterparty: 'Fjord & Co', signatory_name: 'Lars Berg', signatory_email: 'lars.berg@example.com', requested_by: 'Tom',
      ...term(-24, 6), exclusivity: 'non_exclusive', countries: ['NO', 'SE'], payment_terms: 'Net 14',
      notes: 'Expired. Check whether they are still selling our products.',
    },
    {
      counterparty: 'Lumen Kids', signatory_name: 'Wei Ling Tan', signatory_email: 'wei.ling.tan@example.com', requested_by: 'Lin',
      ...term(-210, 24), exclusivity: 'exclusive', countries: ['SG', 'MY', 'TH', 'VN'], payment_terms: 'Net 45',
    },
    {
      counterparty: 'Greyfriars Media', signatory_name: 'Hugh Grey', signatory_email: 'hugh.grey@example.com', requested_by: 'Maya',
      ...term(240, 24), ended_on: day(-75), exclusivity: 'partial', exclusivity_note: 'Exclusive for schools.',
      worldwide: true, payment_terms: 'Fixed yearly fee, paid in January',
      notes: 'Ended early by agreement.',
    },
    {
      counterparty: 'Atlas Fitness', signatory_name: 'Thabo Nkosi', signatory_email: 'thabo.nkosi@example.com', requested_by: 'Sofia',
      ...term(78, 12), ...auto(12, 60), ended_on: day(78), exclusivity: 'exclusive', countries: ['ZA', 'KE', 'NG', 'GH', 'MA'],
      payment_terms: '100% in advance', notes: 'We gave notice, so it will not renew.',
    },
  ]
  return list.map((fields, i) => ({ ...emptyContract(), ...fields, id: `sample${i + 1}` }))
}

/** Made-up project letters. The first partner has letters but no contract. */
export function sampleProjects(today: Day): Project[] {
  const day = (offset: number) => addDays(today, offset)
  const list: Partial<Project>[] = [
    { partner: 'Harbour Lighting', name: 'Marina Tower', kind: 'exclusivity', country: 'AE', valid_until: day(200), notes: 'Covers all lighting in the tower and the podium.' },
    { partner: 'Harbour Lighting', name: 'City Museum extension', kind: 'authorization', country: 'QA', valid_until: day(45) },
    { partner: 'Cedar Valley Foods', name: 'Grand Hotel kitchens', kind: 'exclusivity', country: 'JO', valid_until: day(320) },
    { partner: 'Cedar Valley Foods', name: 'Airport lounge', kind: 'authorization', country: 'LB', valid_until: day(-30), notes: 'Ask for a new letter if the project restarts.' },
    { partner: 'Northwind Audio', name: 'Opera house refit', kind: 'authorization', country: 'EG' },
  ]
  return list.map((fields, i) => ({ ...emptyProject(), ...fields, id: `project${i + 1}` }))
}
