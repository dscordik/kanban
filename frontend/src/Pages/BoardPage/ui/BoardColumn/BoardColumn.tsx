import * as React from "react";
import {useEffect, useRef, useState} from "react";
import "./BoardColumn.css";
import {
    useCreateCard,
    useDeleteColumn,
    useRenameColumn,
    type ColumnWithCards,
    type Card
} from "../../../../Entities/board";
import type { Member } from "../../../../Entities/board-member";
import {Input} from "../../../../Shared/ui/Input/Input.tsx";
import {Button} from "../../../../Shared/ui/Button/Button.tsx";
import {getErrorMessage} from "../../../../Shared/lib/get-error-message.ts";
import { CardItem } from "../CardItem/CardItem.tsx";
import {Modal} from "../../../../Shared/ui/Modal/Modal.tsx";
import {SortableContext, useSortable, verticalListSortingStrategy} from "@dnd-kit/sortable";
import {getCardDndId,getColumnDndId, getDropzoneDndId} from "../../../../Entities/board/lib/dnd-utils.ts";
import {useDroppable} from "@dnd-kit/core";
import {CSS} from "@dnd-kit/utilities";

interface BoardColumnProps {
    column: ColumnWithCards
    boardId: number
    canEdit: boolean
    members: Member[]
    isDropTarget: boolean
    onOpenCard: (cardId: number) => void
    wasJustDragged: () => boolean
    visibleCards:Card[]
    totalCount:number
}

export const BoardColumn: React.FC<BoardColumnProps> = ({column, boardId, canEdit, members, isDropTarget, onOpenCard, wasJustDragged, visibleCards, totalCount}) => {
    const renameColumn = useRenameColumn(boardId)
    const createCard = useCreateCard(boardId)
    const deleteColumn = useDeleteColumn(boardId)

    const menuRef = useRef<HTMLDivElement>(null)
    const [isMenuOpen, setIsMenuOpen] = useState(false)
    const [isRenaming, setIsRenaming] = useState(false)
    const [renameTitle, setRenameTitle] = useState(column.title)
    const [isAddingCard, setIsAddingCard] = useState(false)
    const [newCardTitle, setNewCardTitle] = useState('')
    const [isDeleteOpen, setIsDeleteOpen] = useState(false)

    useEffect(() => {
        if (!isMenuOpen) return
        const handleMouseDown = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setIsMenuOpen(false)
            }
        }
        document.addEventListener('mousedown', handleMouseDown)
        return () => document.removeEventListener('mousedown', handleMouseDown)
    }, [isMenuOpen])

    const startRename = () => {
        setRenameTitle(column.title)
        renameColumn.reset()
        setIsMenuOpen(false)
        setIsRenaming(true)
    }

    const cancelRename = () => {
        setIsRenaming(false)
        renameColumn.reset()
    }

    const submitRename = () => {
        const title = renameTitle.trim()
        if (!title) return
        if (title === column.title) {
            cancelRename()
            return
        }
        renameColumn.mutate({columnId: column.id, title}, {onSuccess: () => setIsRenaming(false)})
    }

    const submitCard = () => {
        const title = newCardTitle.trim()
        if (!title) return
        createCard.mutate({columnId: column.id, title}, {onSuccess: () => setNewCardTitle('')})
    }

    const cancelCard = () => {
        setNewCardTitle('')
        setIsAddingCard(false)
        createCard.reset()
    }

    const openDelete = () => {
        setIsMenuOpen(false)
        setIsDeleteOpen(true)
    }

    const closeDelete = () => {
        setIsDeleteOpen(false)
        deleteColumn.reset()
    }

    const {setNodeRef: setDroppableRef} = useDroppable({
        id: getDropzoneDndId(column.id),
        data: {type: 'dropzone', columnId: column.id},
        disabled: !canEdit
    })

    const {setNodeRef: setSortableRef, attributes, listeners, transition, transform, isDragging} = useSortable({
        id: getColumnDndId(column.id),
        data: {type: 'column'},
        disabled: !canEdit
    })
    const style = {
        transform: CSS.Translate.toString(transform),
        transition
    }

    const isHandle = canEdit && !isRenaming

    return (
        <section ref={setSortableRef} style={style} className={`board-column${isDragging ? ' board-column--dragging' : ''}`}>
            <div{...(isHandle ? {...attributes, ...listeners} : {})} className={`board-column__header${isHandle ? ' board-column__header--draggable' : ''}`}>
                {isRenaming ? (
                    <div className="board-column__rename">
                        <Input
                            compact
                            autoFocus
                            maxLength={100}
                            value={renameTitle}
                            onChange={(e) => setRenameTitle(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') submitRename()
                                if (e.key === 'Escape') cancelRename()
                            }}
                        />
                        <Button size="sm" disabled={renameColumn.isPending || !renameTitle.trim()} onClick={submitRename}>
                            ОК
                        </Button>
                    </div>
                ) : (
                    <>
                        <h3 className="board-column__title">{column.title}</h3>
                        <span className="board-column__count">{visibleCards.length !== totalCount ? `${visibleCards.length} из ${totalCount}` : totalCount}</span>
                        {canEdit && (
                            <div className="board-column__menu" ref={menuRef} onPointerDown={(e) => e.stopPropagation()}>
                                <button type="button" className="board-column__menu-btn" aria-label="Меню колонки" aria-expanded={isMenuOpen} onClick={() => setIsMenuOpen((open) => !open)}>⋯</button>
                                {isMenuOpen && (
                                    <div className="board-column__dropdown" role="menu">
                                        <button type="button" role="menuitem" className="board-column__dropdown-item" onClick={startRename}>Переименовать</button>
                                        <button type="button" role="menuitem" className="board-column__dropdown-item board-column__dropdown-item--danger" onClick={openDelete}>
                                            Удалить колонку
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}
            </div>

            {renameColumn.isError && (
                <div className="board-column__error">{getErrorMessage(renameColumn.error)}</div>
            )}

            <div ref={setDroppableRef} className={`board-column__cards${isDropTarget ? ' board-column__cards--over' : ''}`}>
                {visibleCards.length === 0 && <p className="board-column__empty">{totalCount > 0 ? 'Нет подходящих карточек' : 'Нет карточек'}</p>}
                <SortableContext items={visibleCards.map((item) => getCardDndId(item.id))} strategy={verticalListSortingStrategy}>
                    {visibleCards.map((card) => (
                        <CardItem key={card.id} card={card} members={members} disabled={!canEdit} wasJustDragged={wasJustDragged} onClick={() => onOpenCard(card.id)}/>
                    ))}
                </SortableContext>
            </div>

            {canEdit && (
                <div className="board-column__footer">
                    {isAddingCard ? (
                        <div className="board-column__add-form">
                            <Input autoFocus placeholder="Название карточки" maxLength={200} value={newCardTitle} onChange={(e) => setNewCardTitle(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') submitCard()
                                    if (e.key === 'Escape') cancelCard()
                                }}
                            />
                            {createCard.isError && (<div className="board-column__error">{getErrorMessage(createCard.error)}</div>)}
                            <div className="board-column__add-actions">
                                <Button size="sm" disabled={createCard.isPending || !newCardTitle.trim()} onClick={submitCard}>Добавить</Button>
                                <Button size="sm" variant="secondary" onClick={cancelCard}>Закрыть</Button>
                            </div>
                        </div>
                    ) : (
                        <button type="button" className="board-column__add-trigger" onClick={() => setIsAddingCard(true)}>+ Добавить карточку</button>
                    )}
                </div>
            )}

            {canEdit && (
                <Modal isOpen={isDeleteOpen} title="Удаление колонки" onClose={closeDelete}>
                    <p className="board-column__confirm-text">Удалить колонку {column.title}? Это действие нельзя отменить</p>
                    {deleteColumn.isError && (<div className="board-column__error">{getErrorMessage(deleteColumn.error)}</div>)}
                    <div className="board-column__confirm-actions">
                        <Button variant="secondary" onClick={closeDelete} disabled={deleteColumn.isPending}>Отмена</Button>
                        <Button variant="danger" disabled={deleteColumn.isPending} onClick={() => deleteColumn.mutate(column.id, {onSuccess: closeDelete})}>
                            {deleteColumn.isPending ? 'Удаление...' : 'Удалить'}
                        </Button>
                    </div>
                </Modal>
            )}
        </section>
    )
}