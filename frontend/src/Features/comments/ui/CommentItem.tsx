import * as React from "react";
import {useAuth} from "../../../Entities/session";
import {useState} from "react";
import type { Comment } from "../../../Entities/comment";
import {useDeleteComment, useEditComment} from "../../../Entities/comment";
import {Button} from "../../../Shared/ui/Button/Button.tsx";
import {Avatar} from "../../../Shared/ui/Avatar/Avatar.tsx";
import {getErrorMessage} from "../../../Shared/lib/get-error-message.ts";
import {formatDate} from "../../../Shared/lib/format-date.ts";

interface CommentItemProps{
    comment:Comment
    cardId:number
}

export const CommentItem:React.FC<CommentItemProps> = ({comment,cardId}) => {
    const {user} = useAuth()
    const isMine = user?.id === comment.author.id
    const [isEditing, setIsEditing] = useState(false)
    const [editText, setEditText] = useState(comment.text)
    const editMutation = useEditComment(cardId)
    const deleteMutation = useDeleteComment(cardId)
    const [error, setError] = useState<string | null>(null)
    const isEdited = comment.updated_at !== null && comment.updated_at !== comment.created_at

    function startEdit() {
        setEditText(comment.text)
        setError(null)
        setIsEditing(true)
    }

    async function handleSave() {
        if (editText.trim() === '') return
        try {
            await editMutation.mutateAsync({ commentId: comment.id, data: { text: editText.trim() } })
            setIsEditing(false)
        } catch (e) {
            setError(getErrorMessage(e))
        }
    }

    async function handleDelete() {
        const confirmed = window.confirm('Вы действительно хотите удалить комментарий?')
        if (!confirmed) return
        try {
            await deleteMutation.mutateAsync(comment.id)
        } catch (e) {
            setError(getErrorMessage(e))
        }
    }

    return(
        <article className={`comment${isMine ? ' comment--own' : ''}`}>
            <header className="comment__header">
                <Avatar name={comment.author.first_name} email={comment.author.email} size="sm"/>
                <div className="comment__meta">
                    <span className="comment__author">{comment.author.first_name || comment.author.email}</span>
                    <span className="comment__time">
                        <time className="comment__date">{formatDate(comment.created_at)}</time>
                        {isEdited && <span className="comment__edited">изменено</span>}
                    </span>
                </div>
            </header>

            {isEditing ? (
                <div className="comment__edit">
                    <textarea
                        className="comment__edit-input"
                        value={editText}
                        maxLength={2000}
                        rows={3}
                        autoFocus
                        onChange={(e) => setEditText(e.target.value)}
                        placeholder='Измените комментарий'
                    />
                    <div className="comment__edit-actions">
                        <Button size="sm" variant="secondary" onClick={() => setIsEditing(false)}>Отмена</Button>
                        <Button size="sm" disabled={editMutation.isPending || editText.trim() === ''} onClick={handleSave}>Сохранить</Button>
                    </div>
                </div>
            ) : (
                <p className="comment__text">{comment.text}</p>
            )}

            {isMine && !isEditing && (
                <div className="comment__actions">
                    <button type="button" className="comment__action" onClick={startEdit}>Изменить</button>
                    <button type="button" className="comment__action comment__action--danger" disabled={deleteMutation.isPending} onClick={handleDelete}>Удалить</button>
                </div>
            )}

            {error && <span className="comment__error">{error}</span>}
        </article>
    )
}