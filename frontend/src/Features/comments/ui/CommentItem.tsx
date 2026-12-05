import * as React from "react";
import {useAuth} from "../../../Entities/session";
import {useState} from "react";
import type { Comment } from "../../../Entities/comment";
import {useDeleteComment, useEditComment} from "../../../Entities/comment";
import {Button} from "../../../Shared/ui/Button/Button.tsx";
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

    async function handleSave() {
        try {
            await editMutation.mutateAsync({ commentId: comment.id, data: { text: editText } })
            setIsEditing(false)
        } catch (e) {
            setError(getErrorMessage(e))
        }
    }

    async function handleDelete() {
        const confirmed = window.confirm('Вы действительно хотите удалить комментарий?')
        if (confirmed) {
            await deleteMutation.mutateAsync(comment.id)
        }
    }

    return(
        <div>
            {isEditing ? (
                <div>
                    <textarea value={editText} onChange={(e) => setEditText(e.target.value)} placeholder='Измените комментарий'></textarea>
                    <Button disabled={editMutation.isPending} onClick={() => handleSave()}>Сохранить</Button>
                    <Button onClick={() => setIsEditing(false)}>Отменить</Button>
                </div>
            ) : (
                <div>
                    <span>{comment.text}</span>
                    <span>{comment.author.first_name || comment.author.email}</span>
                    <span>{formatDate(comment.created_at)}</span>
                    {comment.updated_at && comment.updated_at !== comment.created_at && <span>(отредактировано {formatDate(comment.updated_at)})</span>}
                    {isMine && (
                        <div>
                            <Button onClick={() => setIsEditing(true)}>Редактировать</Button>
                            <Button disabled={deleteMutation.isPending} onClick={() => handleDelete()}>Удалить</Button>
                        </div>
                    )}
                </div>
            )}
            {error && <span>{error}</span>}
        </div>
    )
}