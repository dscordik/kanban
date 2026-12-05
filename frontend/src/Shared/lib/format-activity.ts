import type {Activity} from "../../Entities/activity";

const ROLES: Record<string, string> = {owner: 'владелец', editor: 'редактор', viewer: 'наблюдатель'}
const role = (value: unknown) => ROLES[String(value)] ?? String(value)

interface Changes {
    title?: { from: string; to: string }
    description?: boolean
    assignee?: { from: string | null; to: string | null }
    due_date?: { from: string | null; to: string | null }
    labels?: { added: string[]; removed: string[] }
}

function describeChanges(changes: Changes | undefined): string {
    if (!changes) return 'изменил(а) карточку'
    const parts: string[] = []
    if (changes.title) parts.push(`изменил(а) название «${changes.title.from}» на «${changes.title.to}»`)
    if (changes.description) parts.push('изменил(а) описание')
    if (changes.assignee) {parts.push(changes.assignee.to ? `назначил(а) исполнителя ${changes.assignee.to}` : `снял(а) исполнителя ${changes.assignee.from}`)}
    if (changes.due_date) {
        parts.push(changes.due_date.to ? `поставил(а) срок ${changes.due_date.to}` : 'убрал(а) срок')
    }
    if (changes.labels?.added.length) parts.push(`добавил(а) метки: ${changes.labels.added.join(', ')}`)
    if (changes.labels?.removed.length) parts.push(`убрал(а) метки: ${changes.labels.removed.join(', ')}`)
    return parts.join('; ') || 'изменил(а) карточку'
}

export function formatActivity(activity: Activity): string {
    const actor = activity.actor?.first_name || activity.actor?.email || 'Бывший участник'
    const d = activity.data || {}

    switch (activity.type) {
        case 'card.created':
            return `${actor} создал(а) карточку «${d.card_title}» в колонке «${d.column_title}»`
        case 'card.updated':
            return `${actor} ${describeChanges(d.changes as Changes | undefined)} (карточка «${d.card_title}»)`
        case 'card.moved':
            return `${actor} переместил(а) «${d.card_title}» из «${d.from_column}» в «${d.to_column}»`
        case 'card.deleted':
            return `${actor} удалил(а) карточку «${d.card_title}»`
        case 'column.created':
            return `${actor} создал(а) колонку «${d.column_title}»`
        case 'column.renamed':
            return `${actor} переименовал(а) колонку «${d.from}» в «${d.to}»`
        case 'column.deleted':
            return `${actor} удалил(а) колонку «${d.column_title}»`
        case 'comment.added':
            return `${actor} прокомментировал(а) «${d.card_title}»: «${d.excerpt}»`
        case 'comment.edited':
            return `${actor} изменил(а) комментарий к «${d.card_title}»`
        case 'comment.deleted':
            return `${actor} удалил(а) комментарий к «${d.card_title}»`
        case 'member.added':
            return `${actor} добавил(а) участника ${d.user_name} (${role(d.role)})`
        case 'member.role_changed':
            return `${actor} изменил(а) роль ${d.user_name}: ${role(d.from_role)} → ${role(d.to_role)}`
        case 'member.removed':
            return `${actor} убрал(а) участника ${d.user_name}`
        case 'member.left':
            return `${actor} вышел(ла) с доски`
        default:
            return `${actor} выполнил(а) действие`
    }
}