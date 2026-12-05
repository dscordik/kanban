import * as React from "react";
import "./ActivityFeed.css";
import {useBoardActivity} from "../../../Entities/activity";
import {Spinner} from "../../../Shared/ui/Spinner/Spinner.tsx";
import {getErrorMessage} from "../../../Shared/lib/get-error-message.ts";
import {ActivityItem} from "./ActivityItem.tsx";
import {Button} from "../../../Shared/ui/Button/Button.tsx";

interface ActivityFeedProps{
    boardId:number
}

export const ActivityFeed:React.FC<ActivityFeedProps> = ({boardId}) => {
    const {data, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage} = useBoardActivity(boardId)
    const items = data?.pages.flatMap((page) => page.items) ?? []

    return (
        <div className="activity-feed">
            {isLoading && <Spinner text='Загрузка'/>}
            {error && <p className="activity-feed__error">{getErrorMessage(error)}</p>}
            {data && items.length === 0 && <p className="activity-feed__empty">Действий пока нет</p>}
            {items.length > 0 && (
                <ul className="activity-feed__list">
                    {items.map((item) => (
                        <ActivityItem key={item.id} activity={item}/>
                    ))}
                </ul>
            )}
            {hasNextPage && (
                <Button className="activity-feed__more" size="sm" variant="secondary" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
                    {isFetchingNextPage ? 'Загрузка...' : 'Показать ещё'}
                </Button>
            )}
        </div>
    )
}