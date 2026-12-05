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
        try {
            if (text.trim() === '') {
                return
            }
            await mutateAsync({text:text.trim()})
            setText('')
        } catch (e) {
            setError(getErrorMessage(e))
        }
    }

    return(
        <form onSubmit={handleSubmit}>
            <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder='Напишите комментарий'></textarea>
            <Button disabled={text.trim() === '' || isPending === true}>Отправить</Button>
            {error && <span>{error}</span>}
        </form>
    )
}