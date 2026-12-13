import type {Label, BoardFilters, DueFilter} from "../../../../Entities/board";
import type {Member} from "../../../../Entities/board-member";
import * as React from "react";
import {Input} from "../../../../Shared/ui/Input/Input.tsx";
import {useEffect, useState} from "react";
import {Select} from "../../../../Shared/ui/Select/Select.tsx";
import {Button} from "../../../../Shared/ui/Button/Button.tsx";
import './BoardFilters.css';

interface BoardFiltersProps {
    filters: BoardFilters
    members: Member[]
    labels: Label[]
    onChange: (patch: Partial<BoardFilters>) => void
    onReset: () => void
    isActive: boolean
}

export const BoardFiltersComponent: React.FC<BoardFiltersProps> = ({filters, members, labels, onChange, onReset, isActive}) => {
    const [searchText, setSearchText] = useState(filters.q)
    const [prevQ, setPrevQ] = useState(filters.q)

    if (filters.q !== prevQ) {
        setPrevQ(filters.q)
        setSearchText(filters.q)
    }

    useEffect(() => {
        const timer = setTimeout(() => {
            if (searchText !== filters.q) {
                onChange({q: searchText})
            }
        }, 250)
        return () => clearTimeout(timer)
    }, [searchText, filters.q, onChange]);

    return (
        <div className="board-filters">
            <div className="board-filters__field board-filters__search">
                <Input
                    placeholder='Поиск по карточкам'
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                />
            </div>

            <div className="board-filters__field">
                <Select
                    value={filters.assignee ?? ''}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                        onChange({assignee: e.target.value || null})
                    }
                >
                    <option value="">Все</option>
                    <option value="me">Я</option>
                    <option value="none">Не назначено</option>
                    {members.map((item) => (
                        <option key={item.user_id} value={String(item.user_id)}>
                            {item.first_name || item.email}
                        </option>
                    ))}
                </Select>
            </div>

            <div className="board-filters__field">
                <Select
                    value={filters.label !== null ? String(filters.label) : ''}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                        onChange({label: e.target.value ? Number(e.target.value) : null})
                    }
                >
                    <option value="">Все метки</option>
                    {labels.map((item) => (
                        <option key={item.id} value={String(item.id)}>
                            {item.name}
                        </option>
                    ))}
                </Select>
            </div>

            <div className="board-filters__field">
                <Select
                    value={filters.due ?? ''}
                    onChange={({target:{value}}) =>
                        onChange({due: (value as DueFilter) || null})
                    }
                >
                    <option value="">Любой</option>
                    <option value="overdue">Просрочено</option>
                    <option value="week">На этой неделе</option>
                    <option value="none">Без срока</option>
                </Select>
            </div>

            {isActive && (
                <div className="board-filters__field board-filters__reset">
                    <Button variant='secondary' size="sm" onClick={onReset}>Сбросить</Button>
                </div>
            )}
        </div>
    )
}