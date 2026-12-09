import type {Card} from "../index.ts";

export type DueFilter = 'overdue' | 'week' | 'none'
export interface BoardFilters{
    assignee: string | null
    label:number | null
    due:DueFilter | null
    q:string
}
export const EMPTY_FILTERS:BoardFilters = {assignee:null, label:null, due:null, q:''}

export function parseFilters(params:URLSearchParams):BoardFilters {
    const rawAssignee = params.get('assignee')
    const rawLabel = params.get('label')
    const rawDue = params.get('due')
    const rawQ = params.get('q')

    let assignee:string | null = null
    if (rawAssignee === 'me' || rawAssignee === 'none') {
        assignee = rawAssignee
    } else if (rawAssignee !== null && rawAssignee !== '' && Number.isInteger(Number(rawAssignee))) {
        assignee = rawAssignee
    }

    let label:number | null = null
    if (rawLabel !== null && rawLabel !== '' && Number.isInteger(Number(rawLabel))) {
        label = Number(rawLabel)
    }

    let due:DueFilter | null = null
    if (rawDue !== null && ['overdue','week','none'].includes(rawDue)) {
        due = rawDue as DueFilter
    }

    const q:string = rawQ ?? ''

    return {assignee, label, due, q}
}

export function writeFilters(params:URLSearchParams, filters:BoardFilters):URLSearchParams {
    const next = new URLSearchParams(params)

    if (filters.assignee !== null){
        next.set('assignee',filters.assignee)
    } else {
        next.delete('assignee')
    }

    if (filters.label !== null) {
        next.set('label', String(filters.label))
    } else {
        next.delete('label')
    }

    if (filters.due !== null) {
        next.set('due', filters.due)
    } else {
        next.delete('due')
    }

    if (filters.q !== '') {
        next.set('q', filters.q)
    } else {
        next.delete('q')
    }

    return next
}

export function isFiltersActive(filters:BoardFilters):boolean {
    if (filters.assignee !== null || filters.label !== null || filters.due !== null || filters.q.trim() !== '') {
        return true
    } else {
        return false
    }
}

export function getEndOfWeek(today:string):string {
    const parts = today.split('-')
    const year = parseInt(parts[0])
    const month = parseInt(parts[1])
    const day = parseInt(parts[2])

    const date = new Date(year, month - 1, day)

    const dayOfWeek = date.getDay()

    const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek

    date.setDate(date.getDate() + daysUntilSunday)

    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')

    return `${y}-${m}-${d}`
}

export function matchCard(card:Card, filters:BoardFilters, myUserId:number, today:string):boolean{
    if (filters.assignee === 'me') {
        if (card.assignee_id !== myUserId) {
            return false
        }
    }
    if (filters.assignee === 'none') {
        if (card.assignee_id !== null) {
            return false
        }
    }
    if (filters.assignee !== null && filters.assignee !== 'me' && filters.assignee !== 'none') {
        if (card.assignee_id !== Number(filters.assignee)) {
            return false
        }
    }
    if (filters.label !== null) {
        const s = card.labels.some((item) => item.id === filters.label)
        if (!s) {
            return false
        }
    }
    if (filters.due === 'overdue'){
        if (card.due_date === null || card.due_date >= today) {
            return false
        }
    }
    if (filters.due === 'week') {
        if (card.due_date === null || card.due_date < today || card.due_date > getEndOfWeek(today)) {
            return false
        }
    }
    if (filters.due === 'none') {
        if (card.due_date !== null) {
            return false
        }
    }
    if (filters.q.trim() !== '') {
        const searchText = filters.q.toLowerCase()
        const title = card.title.toLowerCase()
        const description = (card.description ?? '').toLowerCase()
        if (!title.includes(searchText) && !description.includes(searchText)) {
            return false
        }
    }
    return true
}