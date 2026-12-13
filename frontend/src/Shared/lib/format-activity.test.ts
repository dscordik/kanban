import {describe, expect, it} from 'vitest'
import {formatActivity} from './format-activity.ts'
import type {Activity} from '../../Entities/activity'

const make = (type: string, data: Record<string, unknown> = {}, actor: Activity['actor'] = {id: 1, first_name: 'Анна', email: 'a@a.a'}): Activity => ({
    id: 1, type, card_id: null, actor, data, created_at: '2026-12-09T10:00:00',
})

describe('formatActivity', () => {
    it('card.created', () => {
        expect(formatActivity(make('card.created', {card_title: 'Т', column_title: 'К'})))
            .toBe('Анна создал(а) карточку «Т» в колонке «К»')
    })
    it('card.moved', () => {
        expect(formatActivity(make('card.moved', {card_title: 'Т', from_column: 'А', to_column: 'Б'})))
            .toBe('Анна переместил(а) «Т» из «А» в «Б»')
    })
    it('card.deleted', () => {
        expect(formatActivity(make('card.deleted', {card_title: 'Т'}))).toBe('Анна удалил(а) карточку «Т»')
    })
    it('card.updated: название', () => {
        const text = formatActivity(make('card.updated', {card_title: 'Новое', changes: {title: {from: 'Старое', to: 'Новое'}}}))
        expect(text).toBe('Анна изменил(а) название «Старое» на «Новое» (карточка «Новое»)')
    })
    it('card.updated: несколько изменений сразу', () => {
        const text = formatActivity(make('card.updated', {
            card_title: 'Т',
            changes: {description: true, due_date: {from: null, to: '2026-12-10'}, labels: {added: ['Баг'], removed: []}},
        }))
        expect(text).toContain('изменил(а) описание')
        expect(text).toContain('поставил(а) срок 2026-12-10')
        expect(text).toContain('добавил(а) метки: Баг')
        expect(text.split('; ')).toHaveLength(3)
    })
    it('card.updated: снятие исполнителя и срока', () => {
        const text = formatActivity(make('card.updated', {
            card_title: 'Т',
            changes: {assignee: {from: 'Игорь', to: null}, due_date: {from: '2026-12-10', to: null}},
        }))
        expect(text).toContain('снял(а) исполнителя Игорь')
        expect(text).toContain('убрал(а) срок')
    })
    it('card.updated без changes не падает', () => {
        expect(formatActivity(make('card.updated', {card_title: 'Т'}))).toContain('изменил(а) карточку')
    })
    it('column.*', () => {
        expect(formatActivity(make('column.created', {column_title: 'К'}))).toBe('Анна создал(а) колонку «К»')
        expect(formatActivity(make('column.renamed', {from: 'А', to: 'Б'}))).toBe('Анна переименовал(а) колонку «А» в «Б»')
        expect(formatActivity(make('column.deleted', {column_title: 'К'}))).toBe('Анна удалил(а) колонку «К»')
    })
    it('comment.*', () => {
        expect(formatActivity(make('comment.added', {card_title: 'Т', excerpt: 'привет'})))
            .toBe('Анна прокомментировал(а) «Т»: «привет»')
        expect(formatActivity(make('comment.edited', {card_title: 'Т'}))).toBe('Анна изменил(а) комментарий к «Т»')
        expect(formatActivity(make('comment.deleted', {card_title: 'Т'}))).toBe('Анна удалил(а) комментарий к «Т»')
    })
    it('member.*', () => {
        expect(formatActivity(make('member.added', {user_name: 'Игорь', role: 'editor'})))
            .toBe('Анна добавил(а) участника Игорь (редактор)')
        expect(formatActivity(make('member.role_changed', {user_name: 'Игорь', from_role: 'viewer', to_role: 'owner'})))
            .toBe('Анна изменил(а) роль Игорь: наблюдатель → владелец')
        expect(formatActivity(make('member.removed', {user_name: 'Игорь'}))).toBe('Анна убрал(а) участника Игорь')
        expect(formatActivity(make('member.left'))).toBe('Анна вышел(ла) с доски')
    })
    it('неизвестный тип не падает', () => {
        expect(formatActivity(make('something.new'))).toBe('Анна выполнил(а) действие')
    })
    it('без имени берётся email, без автора «Бывший участник»', () => {
        expect(formatActivity(make('member.left', {}, {id: 1, first_name: null, email: 'x@x.x'}))).toContain('x@x.x')
        expect(formatActivity(make('member.left', {}, null))).toContain('Бывший участник')
    })
})
