import { emptyContract, type Contract } from '../lib/contracts'
import { GROUPS } from '../lib/countries'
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
      counterparty: 'Northwind Audio', title: 'Distribution agreement', kind: 'Distribution', owner: 'Maya',
      ...term(98, 24), ...auto(12, 90), exclusivity: 'exclusive', exclusivity_note: 'We are the only distributor in these countries.',
      countries: GCC, payment_terms: 'Net 60 from invoice date', value: 480000, currency: 'USD',
      minimums: 'USD 200,000 of purchases a year', termination_terms: '90 days written notice before the term ends. 30 days to fix a serious breach.',
    },
    {
      counterparty: 'Alder & Finch', title: 'Reseller agreement', kind: 'Reseller', owner: 'Tom',
      ...term(21, 12), notice_days: null, exclusivity: 'non_exclusive', countries: ['GB', 'IE'],
      payment_terms: 'Net 30', value: 95000, currency: 'GBP', termination_terms: 'Ends by itself on the expiry date.',
      notes: 'They have asked for a longer payment period in the next contract.',
    },
    {
      counterparty: 'Kestrel Home', title: 'EU distribution', kind: 'Distribution', owner: 'Maya',
      ...term(152, 36), ...auto(12, 120), exclusivity: 'exclusive', countries: EU,
      payment_terms: '30% in advance, 70% on delivery', value: 1200000, currency: 'EUR',
      minimums: '4,000 units a year. They can appoint others if we miss it two years running.',
      termination_terms: '120 days written notice before renewal.',
    },
    {
      counterparty: 'Sato Seiki', title: 'Supply agreement', kind: 'Supply', owner: 'Lin',
      ...term(40, 24), ...auto(24, 60), exclusivity: 'non_exclusive', countries: ['JP', 'KR', 'TW'],
      payment_terms: 'Letter of credit, 90 days', value: 38000000, currency: 'JPY',
      termination_terms: '60 days notice before the term ends. No early exit.',
    },
    {
      counterparty: 'Bluebird Retail', title: 'Marketplace terms', kind: 'Sales channel', owner: 'Tom',
      start_date: day(-410), end_date: null, exclusivity: 'non_exclusive', worldwide: true, countries: ['RU', 'BY', 'KP', 'IR', 'SY'],
      payment_terms: 'Paid every 14 days, less 12% commission', termination_terms: 'Either side, 30 days notice at any time.',
    },
    {
      counterparty: 'Pampas Trading', title: 'Latin America agency', kind: 'Agency', owner: 'Sofia',
      ...term(67, 18), notice_days: 30, exclusivity: 'partial', exclusivity_note: 'Exclusive in Argentina and Uruguay only.',
      countries: ['AR', 'UY', 'CL', 'PE'], payment_terms: '8% commission, paid quarterly', value: 60000, currency: 'USD',
    },
    {
      counterparty: 'Halden Medical', title: 'Nordic distribution', kind: 'Distribution', owner: 'Lin',
      ...term(301, 24), notice_days: 90, exclusivity: 'exclusive', countries: ['NO', 'SE', 'DK', 'FI', 'IS'],
      payment_terms: 'Net 45', value: 350000, currency: 'EUR', minimums: 'EUR 150,000 in year one, 200,000 in year two',
    },
    {
      counterparty: 'Cedar Valley Foods', title: 'Licence and supply', kind: 'Licence', owner: 'Sofia',
      ...term(-120, 12), ...auto(12, 60), exclusivity: 'non_exclusive', countries: ['LB', 'JO', 'EG'],
      payment_terms: 'Net 30, 5% royalty on net sales', value: 140000, currency: 'USD',
    },
    {
      counterparty: 'Orchard Lane', title: 'Brand licence', kind: 'Licence', owner: 'Maya',
      ...term(11, 36), notice_days: null, exclusivity: 'exclusive', countries: ['AU', 'NZ'],
      payment_terms: '7% royalty, paid twice a year', value: 210000, currency: 'AUD', minimums: 'AUD 25,000 minimum royalty a year',
    },
    {
      counterparty: 'Meridian Logistics', title: 'Warehousing services', kind: 'Services', owner: 'Tom',
      ...term(186, 12), ...auto(12, 30), exclusivity: 'not_stated', countries: ['NL', 'BE', 'DE'],
      payment_terms: 'Monthly in advance', value: 84000, currency: 'EUR',
    },
    {
      counterparty: 'Silverline Optics', title: 'North America distribution', kind: 'Distribution', owner: 'Sofia',
      ...term(520, 36), notice_days: 180, exclusivity: 'exclusive', countries: ['US', 'CA', 'MX'],
      payment_terms: 'Net 60, 2% discount within 10 days', value: 2100000, currency: 'USD', minimums: 'USD 600,000 a year',
      termination_terms: 'Change of ownership lets either side end it with 60 days notice.',
    },
    {
      counterparty: 'Tamarind Textiles', title: 'Supply agreement', kind: 'Supply', owner: 'Lin',
      start_date: day(18), end_date: addDays(addMonths(day(18), 24), -1), ...auto(12, 60), exclusivity: 'non_exclusive',
      countries: ['IN', 'LK', 'BD'], payment_terms: '50% deposit, balance before shipping', value: 175000, currency: 'USD',
    },
    {
      counterparty: 'Fjord & Co', title: 'Pilot reseller agreement', kind: 'Reseller', owner: 'Tom',
      ...term(-24, 6), exclusivity: 'non_exclusive', countries: ['NO', 'SE'], payment_terms: 'Net 14', value: 18000, currency: 'EUR',
      notes: 'Expired. Check whether they are still selling our products.',
    },
    {
      counterparty: 'Lumen Kids', title: 'Southeast Asia distribution', kind: 'Distribution', owner: 'Lin',
      ...term(-210, 24), exclusivity: 'exclusive', countries: ['SG', 'MY', 'TH', 'VN'], payment_terms: 'Net 45', value: 260000, currency: 'SGD',
    },
    {
      counterparty: 'Greyfriars Media', title: 'Content licence', kind: 'Licence', owner: 'Maya',
      ...term(240, 24), ended_on: day(-75), exclusivity: 'partial', exclusivity_note: 'Exclusive for schools.',
      worldwide: true, payment_terms: 'Fixed yearly fee, paid in January', value: 45000, currency: 'GBP',
      notes: 'Ended early by agreement.',
    },
    {
      counterparty: 'Atlas Fitness', title: 'Africa distribution', kind: 'Distribution', owner: 'Sofia',
      ...term(78, 12), ...auto(12, 60), ended_on: day(78), exclusivity: 'exclusive', countries: ['ZA', 'KE', 'NG', 'GH', 'MA'],
      payment_terms: '100% in advance', value: 130000, currency: 'USD', notes: 'We gave notice, so it will not renew.',
    },
  ]
  return list.map((fields, i) => ({ ...emptyContract(), ...fields, id: `sample${i + 1}` }))
}
