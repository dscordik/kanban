import * as React from "react";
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
    const items = data?.pages.flatMap((page) => page.items)

    return (
        <div>
            {isLoading && <Spinner text='Загрузка'/>}
            {error && <span>{getErrorMessage(error)}</span>}
            {data && (
                <div>
                    {items?.length === 0 ? (
                        <span>Активностей пока нету</span>
                    ) : (
                        <div>
                            {items?.map((item) => (
                                <ActivityItem key={item.id} activity={item}/>
                            ))}
                        </div>
                    )}
                    {isFetchingNextPage ? (
                        <div>
                            <Spinner text='Загрузка'/>
                            <Button disabled>Загрузить еще</Button>
                        </div>

                    ) : (
                        <div>
                            {hasNextPage && <Button onClick={() => fetchNextPage()}>Загрузить еще</Button>}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}