import {describe, expect, it} from 'vitest'
import {groupMyCards} from './group-my-cards.ts'
import type {MyCard} from '../model/types.ts'

const TODAY = '2026-12-09' // конец недели 2026-12-13

const card = (id: number, due: string | null): MyCard => ({
    id, title: `c${id}`, due_date: due,
    board: {id: 1, title: 'B'}, column: {id: 1, title: 'C'},
})

describe('groupMyCards', () => {
    it('раскладывает по четырём группам', () => {
        const result = groupMyCards(
            [card(1, '2026-12-01'), card(2, '2026-12-09'), card(3, '2026-12-13'), card(4, '2026-12-14'), card(5, null)],
            TODAY,
        )
        expect(result.overdue.map((c) => c.id)).toEqual([1])
        expect(result.week.map((c) => c.id)).toEqual([2, 3])
        expect(result.later.map((c) => c.id)).toEqual([4])
        expect(result.noDate.map((c) => c.id)).toEqual([5])
    })
    it('пустой список даёт пустые группы', () => {
        expect(groupMyCards([], TODAY)).toEqual({overdue: [], week: [], later: [], noDate: []})
    })
    it('порядок внутри группы сохраняется', () => {
        const result = groupMyCards([card(9, '2026-12-01'), card(3, '2026-12-02')], TODAY)
        expect(result.overdue.map((c) => c.id)).toEqual([9, 3])
    })
})
