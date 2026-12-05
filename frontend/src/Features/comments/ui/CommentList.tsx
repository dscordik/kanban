import * as React from "react";
import "./Comments.css";
import {useComments} from "../../../Entities/comment";
import {Spinner} from "../../../Shared/ui/Spinner/Spinner.tsx";
import {CommentItem} from "./CommentItem.tsx";
import {Button} from "../../../Shared/ui/Button/Button.tsx";
import {CommentForm} from "./CommentForm.tsx";
import {getErrorMessage} from "../../../Shared/lib/get-error-message.ts";

interface CommentListProps{
    cardId:number
    canWrite:boolean
}

export const CommentList:React.FC<CommentListProps> = ({cardId, canWrite}) => {
    const {data, isLoading, isError, error, hasNextPage, fetchNextPage, isFetchingNextPage} = useComments(cardId)
    const items = data?.pages.flatMap((page) => page.items) ?? []

    return(
        <div className="comments">
            {canWrite ? (
                <CommentForm cardId={cardId}/>
            ) : (
                <p className="comments__readonly">Наблюдатели не могут комментировать</p>
            )}
            {isLoading && <Spinner text='Загрузка комментариев'/>}
            {isError && <p className="comments__error">{getErrorMessage(error)}</p>}
            {!isLoading && !isError && items.length === 0 && (
                <p className="comments__empty">Пока нет комментариев</p>
            )}
            {items.length > 0 && (
                <ul className="comments__list">
                    {items.map((item) => (
                        <li key={item.id} className="comments__item">
                            <CommentItem comment={item} cardId={cardId}/>
                        </li>
                    ))}
                </ul>
            )}
            {hasNextPage && (
                <Button className="comments__more" size="sm" variant="secondary" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
                    {isFetchingNextPage ? 'Загрузка...' : 'Показать ещё'}
                </Button>
            )}
        </div>
    )
}