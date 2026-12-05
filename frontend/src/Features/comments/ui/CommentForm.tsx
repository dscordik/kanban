import * as React from "react";
import {useState} from "react";
import {useCreateComment} from "../../../Entities/comment";
import {getErrorMessage} from "../../../Shared/lib/get-error-message.ts";
import {Button} from "../../../Shared/ui/Button/Button.tsx";

interface CommentFormProps{
    cardId:number
}

export const CommentForm:React.FC<CommentFormProps> = ({cardId}) => {
    const [text,setText] = useState('')
    const {mutateAsync, isPending} = useCreateComment(cardId)
    const [error, setError] = useState<string | null>(null)

    async function handleSubmit(e:React.FormEvent) {
        e.preventDefault()
        if (text.trim() === '') {
            return
        }
        setError(null)
        try {
            await mutateAsync({text:text.trim()})
            setText('')
        } catch (err) {
            setError(getErrorMessage(err))
        }
    }

    return(
        <form className="comment-form" onSubmit={handleSubmit}>
            <textarea
                className="comment-form__input"
                value={text}
                maxLength={2000}
                rows={3}
                onChange={(e) => setText(e.target.value)}
                placeholder='Напишите комментарий'
            />
            <div className="comment-form__footer">
                {error && <span className="comment-form__error">{error}</span>}
                <Button size="sm" type="submit" disabled={text.trim() === '' || isPending}>
                    {isPending ? 'Отправка...' : 'Отправить'}
                </Button>
            </div>
        </form>
    )
}