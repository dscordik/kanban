import type {Activity} from "../../Entities/activity";

export function formatActivity(activity:Activity):string {
    const actor = activity.actor?.first_name || activity.actor?.email || 'Кто-то'
    const data = activity.data || {}

    switch (activity.type) {
        case 'card.created':
            return `${actor} создал карточку «${data.title}» в колонке «${data.column_title}»`
        case 'card.updated':  // ← ИСПРАВЛЕНО
            return `${actor} изменил карточку «${data.title}»`
        case 'card.moved':
            return `${actor} переместил карточку «${data.title}» из «${data.from_column}» в «${data.to_column}»`
        case 'card.deleted':
            return `${actor} удалил карточку «${data.title}»`
        case 'column.created':
            return `${actor} создал колонку «${data.title}»`
        case 'column.renamed':
            return `${actor} переименовал колонку «${data.old_title}» в «${data.new_title}»`
        case 'column.deleted':
            return `${actor} удалил колонку «${data.title}»`
        case 'column.moved':
            return `${actor} переместил колонку «${data.title}»`
        case 'comment.added':
            return `${actor} оставил комментарий к карточке «${data.card_title}»`
        case 'comment.edited':
            return `${actor} отредактировал комментарий к карточке «${data.card_title}»`
        case 'comment.deleted':
            return `${actor} удалил комментарий к карточке «${data.card_title}»`
        case 'member.added':
            return `${actor} добавил участника ${data.email} с ролью «${data.role}»`
        case 'member.role_changed':
            return `${actor} изменил роль участника ${data.email} на «${data.role}»`
        case 'member.removed':
            return `${actor} удалил участника ${data.email} с доски`
        case 'member.left':
            return `${actor} покинул доску`
        case 'label.changed':
            return `${actor} изменил тег «${data.label_name}»`
        case 'board.deleted':
            return 'Доска была удалена'
        default:
            return 'Выполнено действие'
    }
}