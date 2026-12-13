import {describe, expect, it} from 'vitest'
import {
    EMPTY_FILTERS, getEndOfWeek, isFiltersActive, matchCard, parseFilters, writeFilters,
    type BoardFilters,
} from './filters.ts'
import type {Card} from '../model/types.ts'

const TODAY = '2026-12-09' // среда, конец недели 2026-12-13

const makeCard = (patch: Partial<Card> = {}): Card => ({
    id: 1, column_id: 1, title: 'Починить Вход', description: 'Safari не сохраняет токен', position: 1000,
    assignee_id: null, due_date: null, labels: [], created_by: 1, created_at: '', updated_at: '',
    ...patch,
})
const f = (patch: Partial<BoardFilters>): BoardFilters => ({...EMPTY_FILTERS, ...patch})

describe('parseFilters', () => {
    it('читает корректные значения', () => {
        const params = new URLSearchParams('assignee=me&label=3&due=week&q=abc')
        expect(parseFilters(params)).toEqual({assignee: 'me', label: 3, due: 'week', q: 'abc'})
    })
    it('assignee: none и число допустимы', () => {
        expect(parseFilters(new URLSearchParams('assignee=none')).assignee).toBe('none')
        expect(parseFilters(new URLSearchParams('assignee=12')).assignee).toBe('12')
    })
    it('мусор превращается в пустые значения', () => {
        const params = new URLSearchParams('assignee=abc&label=x&due=tomorrow')
        expect(parseFilters(params)).toEqual(EMPTY_FILTERS)
    })
    it('пустой адрес даёт пустые фильтры', () => {
        expect(parseFilters(new URLSearchParams())).toEqual(EMPTY_FILTERS)
    })
})

describe('writeFilters', () => {
    it('сохраняет посторонние параметры (card)', () => {
        const next = writeFilters(new URLSearchParams('card=5'), f({assignee: 'me'}))
        expect(next.get('card')).toBe('5')
        expect(next.get('assignee')).toBe('me')
    })
    it('удаляет пустые фильтры', () => {
        const next = writeFilters(new URLSearchParams('assignee=me&q=x&due=week&label=2'), EMPTY_FILTERS)
        expect(next.toString()).toBe('')
    })
    it('не мутирует исходные params', () => {
        const params = new URLSearchParams('card=5')
        writeFilters(params, f({label: 1}))
        expect(params.toString()).toBe('card=5')
    })
})

describe('isFiltersActive', () => {
    it('пустые фильтры неактивны', () => expect(isFiltersActive(EMPTY_FILTERS)).toBe(false))
    it('пробелы в q не считаются', () => expect(isFiltersActive(f({q: '   '}))).toBe(false))
    it('любой заданный фильтр активен', () => expect(isFiltersActive(f({due: 'none'}))).toBe(true))
})

describe('getEndOfWeek', () => {
    it('среда -> воскресенье той же недели', () => expect(getEndOfWeek('2026-12-09')).toBe('2026-12-13'))
    it('понедельник -> воскресенье той же недели', () => expect(getEndOfWeek('2026-12-07')).toBe('2026-12-13'))
    it('воскресенье -> он же', () => expect(getEndOfWeek('2026-12-13')).toBe('2026-12-13'))
    it('на стыке месяцев и года', () => expect(getEndOfWeek('2026-12-30')).toBe('2027-01-03'))
})

describe('matchCard', () => {
    it('пустые фильтры пропускают всё', () => {
        expect(matchCard(makeCard(), EMPTY_FILTERS, 1, TODAY)).toBe(true)
    })

    it('assignee=me', () => {
        expect(matchCard(makeCard({assignee_id: 7}), f({assignee: 'me'}), 7, TODAY)).toBe(true)
        expect(matchCard(makeCard({assignee_id: 8}), f({assignee: 'me'}), 7, TODAY)).toBe(false)
    })
    it('assignee=none', () => {
        expect(matchCard(makeCard({assignee_id: null}), f({assignee: 'none'}), 7, TODAY)).toBe(true)
        expect(matchCard(makeCard({assignee_id: 7}), f({assignee: 'none'}), 7, TODAY)).toBe(false)
    })
    it('assignee=число', () => {
        expect(matchCard(makeCard({assignee_id: 5}), f({assignee: '5'}), 7, TODAY)).toBe(true)
        expect(matchCard(makeCard({assignee_id: 6}), f({assignee: '5'}), 7, TODAY)).toBe(false)
    })

    it('метка', () => {
        const withLabel = makeCard({labels: [{id: 2, board_id: 1, name: 'Баг', color: '#f00'}]})
        expect(matchCard(withLabel, f({label: 2}), 1, TODAY)).toBe(true)
        expect(matchCard(withLabel, f({label: 3}), 1, TODAY)).toBe(false)
        expect(matchCard(makeCard(), f({label: 2}), 1, TODAY)).toBe(false)
    })

    it('due=overdue: только строго раньше сегодня', () => {
        expect(matchCard(makeCard({due_date: '2026-12-08'}), f({due: 'overdue'}), 1, TODAY)).toBe(true)
        expect(matchCard(makeCard({due_date: TODAY}), f({due: 'overdue'}), 1, TODAY)).toBe(false)
        expect(matchCard(makeCard({due_date: null}), f({due: 'overdue'}), 1, TODAY)).toBe(false)
    })
    it('due=week: от сегодня до воскресенья, просроченные не входят', () => {
        const week = f({due: 'week'})
        expect(matchCard(makeCard({due_date: TODAY}), week, 1, TODAY)).toBe(true)
        expect(matchCard(makeCard({due_date: '2026-12-13'}), week, 1, TODAY)).toBe(true)
        expect(matchCard(makeCard({due_date: '2026-12-14'}), week, 1, TODAY)).toBe(false)
        expect(matchCard(makeCard({due_date: '2026-12-08'}), week, 1, TODAY)).toBe(false)
        expect(matchCard(makeCard({due_date: null}), week, 1, TODAY)).toBe(false)
    })
    it('due=none', () => {
        expect(matchCard(makeCard({due_date: null}), f({due: 'none'}), 1, TODAY)).toBe(true)
        expect(matchCard(makeCard({due_date: TODAY}), f({due: 'none'}), 1, TODAY)).toBe(false)
    })

    it('текст: без учёта регистра, в названии и в описании', () => {
        expect(matchCard(makeCard(), f({q: 'вход'}), 1, TODAY)).toBe(true)
        expect(matchCard(makeCard(), f({q: 'SAFARI'}), 1, TODAY)).toBe(true)
        expect(matchCard(makeCard(), f({q: 'нет такого'}), 1, TODAY)).toBe(false)
        expect(matchCard(makeCard({description: null}), f({q: 'safari'}), 1, TODAY)).toBe(false)
    })

    it('условия складываются через «и»', () => {
        const card = makeCard({assignee_id: 7, due_date: '2026-12-08'})
        expect(matchCard(card, f({assignee: 'me', due: 'overdue'}), 7, TODAY)).toBe(true)
        expect(matchCard(card, f({assignee: 'me', due: 'week'}), 7, TODAY)).toBe(false)
    })
})
