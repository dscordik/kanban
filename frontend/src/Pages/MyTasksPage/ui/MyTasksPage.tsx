import * as React from "react";
import {useMyCards} from "../../../Entities/my-card";
import {Spinner} from "../../../Shared/ui/Spinner/Spinner.tsx";
import {getErrorMessage} from "../../../Shared/lib/get-error-message.ts";
import {groupMyCards} from "../../../Entities/my-card";
import {formatDueDate, getTodayString} from "../../../Shared/lib/due-date.ts";
import {Link} from "react-router-dom";
import {getBoardPath} from "../../../Shared/config/routes.ts";

export const MyTasksPage:React.FC = () => {
    const {data, isLoading, isError, error} = useMyCards()
    const today = getTodayString()
    if (isLoading && !data) {
        return <Spinner text='Загрузка задач'/>
    }
    if (isError) {
        return <div className="my-tasks__error">{getErrorMessage(error)}</div>    }
    if (!data) {
        return null
    }
    const grouped = groupMyCards(data.items, today)
    const isEmpty =
        grouped.overdue.length === 0 &&
        grouped.week.length === 0 &&
        grouped.later.length === 0 &&
        grouped.noDate.length == 0
    const sections = [
        {key:'overdue', title:'Просрочено', cards:grouped.overdue},
        {key:'week', title:'На этой неделе', cards:grouped.week},
        {key:'later', title:'Позже', cards:grouped.later},
        {key:'noDate', title:'Без срока', cards:grouped.noDate},
    ]
    if (isEmpty) {
        return <div className="my-tasks__empty">На вас пока ничего не назначено</div>;
    }

    const visibleSections = sections.filter((section) => section.cards.length > 0)

    const renderSections = visibleSections.map((section) => {
        const isOverdue = section.key === 'overdue'

        return (
            <section key={section.key} className="my-tasks__section">
                <div className="my-tasks__section-header">
                    <h2 className="my-tasks__section-title">{section.title}</h2>
                    <span className="my-tasks__count">({section.cards.length})</span>
                </div>
                <div className="my-tasks__list">
                    {section.cards.map((card) => (
                        <div key={card.id} className={`my-card${isOverdue ? ' my-card--overdue' : ''}`}>
                            <Link to={`${getBoardPath(card.board.id)}?card=${card.id}`} className="my-card__link">
                                <span className="my-card__title">{card.title}</span>
                                <span className="my-card__place">
                                    {card.board.title} › {card.column.title}
                                </span>
                                {card.due_date && (
                                    <time className={`my-card__due${isOverdue ? ' my-card__due--overdue' : ''}`}>
                                        {formatDueDate(card.due_date)}
                                    </time>
                                )}
                            </Link>
                        </div>
                    ))}
                </div>
            </section>
        );
    })

    return (
        <div className="my-tasks">
            <h1 className="my-tasks__title">Мои задачи</h1>
            {renderSections}
        </div>
    )
}