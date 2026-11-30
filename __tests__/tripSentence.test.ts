import { parseTripSentence } from '../lib/tripSentence'

// 15 octobre 2026 : les dates sans année sont lues par rapport à ce jour.
const TODAY = new Date(Date.UTC(2026, 9, 15))
const parse = (t: string) => parseTripSentence(t, TODAY)

describe('lecture d\'une phrase de voyage', () => {
  it('comprend « de X à Y » avec une date en toutes lettres', () => {
    expect(parse('Je pars de Lyon à Nador le 15 août')).toEqual({ from: 'Lyon', to: 'Nador', date: '2027-08-15' })
  })

  it('prend l\'année en cours si le jour n\'est pas encore passé, sinon la suivante', () => {
    expect(parse('de Paris à Tanger le 20 décembre')?.date).toBe('2026-12-20')
    expect(parse('de Paris à Tanger le 2 mars')?.date).toBe('2027-03-02')
  })

  it('lit une date chiffrée, avec ou sans année', () => {
    expect(parse('Paris → Tanger 05/12/2026')).toEqual({ from: 'Paris', to: 'Tanger', date: '2026-12-05' })
    expect(parse('Paris → Tanger le 5/12')?.date).toBe('2026-12-05')
    expect(parse('Paris - Tanger 2026-11-30')?.date).toBe('2026-11-30')
  })

  it('comprend les flèches, « vers » et l\'anglais / l\'espagnol', () => {
    expect(parse('Bruxelles → Nador')).toEqual({ from: 'Bruxelles', to: 'Nador' })
    expect(parse('Milan vers Beni Mellal')).toEqual({ from: 'Milan', to: 'Beni Mellal' })
    expect(parse('I want to drive from Madrid to Tangier on 3 July')).toEqual({ from: 'Madrid', to: 'Tangier', date: '2027-07-03' })
    expect(parse('desde Sevilla hasta Tánger')).toEqual({ from: 'Sevilla', to: 'Tánger' })
  })

  it('garde entiers les noms avec article : « Le Havre », « La Rochelle »', () => {
    expect(parse('de Le Havre à Tanger')).toEqual({ from: 'Le Havre', to: 'Tanger' })
    expect(parse('La Rochelle vers Nador')).toEqual({ from: 'La Rochelle', to: 'Nador' })
  })

  it('lit l\'exemple affiché dans le champ (flèche + virgule + date)', () => {
    expect(parse('Lyon → Nador, 15 août')).toEqual({ from: 'Lyon', to: 'Nador', date: '2027-08-15' })
  })

  it('coupe les compléments après la destination', () => {
    expect(parse('de Lyon à Nador avec ma famille')?.to).toBe('Nador')
    expect(parse('de Lyon à Nador en voiture pour 4 personnes')?.to).toBe('Nador')
    expect(parse('de Lyon à Nador en août')).toEqual({ from: 'Lyon', to: 'Nador' })
  })

  it('n\'invente jamais une date : mois sans jour ou jour impossible = pas de date', () => {
    expect(parse('de Lyon à Nador fin juillet')).toEqual({ from: 'Lyon', to: 'Nador' })
    expect(parse('de Lyon à Nador le 31 février')).toEqual({ from: 'Lyon', to: 'Nador' })
  })

  it('rend null quand ce n\'est pas un trajet (Hadak prendra le relais)', () => {
    expect(parse('')).toBeNull()
    expect(parse('Quel temps fait-il à Tanger ?')).toBeNull()
    expect(parse('bonjour')).toBeNull()
    expect(parse('de Lyon à Lyon')).toBeNull()
    expect(parse('x'.repeat(300))).toBeNull()
  })
})
