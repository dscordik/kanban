import * as React from "react";
import {useComments} from "../../../Entities/comment";
import {Spinner} from "../../../Shared/ui/Spinner/Spinner.tsx";
import {CommentItem} from "./CommentItem.tsx";
import {Button} from "../../../Shared/ui/Button/Button.tsx";
import {CommentForm} from "./CommentForm.tsx";
import {getErrorMessage} from "../../../Shared/lib/get-error-message.ts";

interface CommentListProps{
    cardId:number
}

export const CommentList:React.FC<CommentListProps> = ({cardId}) => {
    const {data, isLoading, isError, error, hasNextPage, fetchNextPage, isFetchingNextPage} = useComments(cardId)
    const items = data?.pages.flatMap((page) => page.items)

    return(
        <div>
            <CommentForm cardId={cardId}/>
            {isLoading ? (
                <Spinner text='Загрузка комментариев'/>
            ) : (
                <div>
                    {items?.length === 0 && !isError ? (
                        <div>Пока нет комментариев</div>
                    ) : (
                        <div>
                            {items?.map((item) => (
                                <div key={item.id}>
                                    <CommentItem comment={item} cardId={cardId}/>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
            {error && <span>{getErrorMessage(error)}</span>}
            {isFetchingNextPage && <Spinner text='Загрузка...'/>}
            {hasNextPage && <Button disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>Загрузить еще</Button>}
        </div>
    )
}