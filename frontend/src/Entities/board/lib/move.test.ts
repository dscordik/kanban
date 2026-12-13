import {describe, expect, it} from 'vitest'
import {getNeighbors, moveCardInContent, moveColumnInContent} from './move.ts'
import type {BoardContent, Card} from '../model/types.ts'

const card = (id: number, columnId: number): Card => ({
    id, column_id: columnId, title: `c${id}`, description: null, position: id * 1000,
    assignee_id: null, due_date: null, labels: [], created_by: 1, created_at: '', updated_at: '',
})

const makeContent = (): BoardContent => ({
    labels: [],
    columns: [
        {id: 1, board_id: 1, title: 'A', position: 1000, cards: [card(1, 1), card(2, 1), card(3, 1)]},
        {id: 2, board_id: 1, title: 'B', position: 2000, cards: [card(4, 2)]},
        {id: 3, board_id: 1, title: 'C', position: 3000, cards: []},
    ],
})

const ids = (content: BoardContent, columnId: number) =>
    content.columns.find((c) => c.id === columnId)!.cards.map((c) => c.id)

describe('getNeighbors', () => {
    it('в начало: нет предыдущего', () => {
        expect(getNeighbors([10, 20, 30], 0)).toEqual({afterId: null, beforeId: 20})
    })
    it('в конец: нет следующего', () => {
        expect(getNeighbors([10, 20, 30], 2)).toEqual({afterId: 20, beforeId: null})
    })
    it('в середину: оба соседа', () => {
        expect(getNeighbors([10, 20, 30], 1)).toEqual({afterId: 10, beforeId: 30})
    })
    it('единственный элемент: соседей нет', () => {
        expect(getNeighbors([10], 0)).toEqual({afterId: null, beforeId: null})
    })
})

describe('moveCardInContent', () => {
    it('внутри колонки', () => {
        expect(ids(moveCardInContent(makeContent(), 1, 1, 2), 1)).toEqual([2, 3, 1])
    })
    it('в другую колонку на нужное место', () => {
        const result = moveCardInContent(makeContent(), 2, 2, 0)
        expect(ids(result, 1)).toEqual([1, 3])
        expect(ids(result, 2)).toEqual([2, 4])
    })
    it('в пустую колонку', () => {
        const result = moveCardInContent(makeContent(), 1, 3, 0)
        expect(ids(result, 3)).toEqual([1])
        expect(ids(result, 1)).toEqual([2, 3])
    })
    it('неизвестная карточка: ничего не меняется', () => {
        const content = makeContent()
        expect(moveCardInContent(content, 999, 2, 0)).toBe(content)
    })
    it('исходные данные не мутируются', () => {
        const content = makeContent()
        const before = structuredClone(content)
        moveCardInContent(content, 1, 2, 1)
        expect(content).toEqual(before)
    })
})

describe('moveColumnInContent', () => {
    const order = (content: BoardContent) => content.columns.map((c) => c.id)

    it('в начало', () => {
        expect(order(moveColumnInContent(makeContent(), 3, 0))).toEqual([3, 1, 2])
    })
    it('в конец', () => {
        expect(order(moveColumnInContent(makeContent(), 1, 2))).toEqual([2, 3, 1])
    })
    it('неизвестная колонка: ничего не меняется', () => {
        const content = makeContent()
        expect(moveColumnInContent(content, 999, 0)).toBe(content)
    })
    it('исходные данные не мутируются', () => {
        const content = makeContent()
        const before = structuredClone(content)
        moveColumnInContent(content, 1, 2)
        expect(content).toEqual(before)
    })
})
