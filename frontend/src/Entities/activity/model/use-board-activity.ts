import {useInfiniteQuery} from "@tanstack/react-query";
import {activityKeys} from "./query-keys.ts";
import {getBoardActivities} from "../api/activity-api.ts";

export function useBoardActivity(boardId:number) {

    return useInfiniteQuery({
        queryKey:activityKeys.forBoard(boardId),
        queryFn:({pageParam} ) => getBoardActivities(boardId, {limit:30, before_id:pageParam}),
        initialPageParam:undefined as number | undefined,
        getNextPageParam: (lastPage) => {
            if (lastPage.has_more) {
                return lastPage.items[lastPage.items.length - 1]?.id
            }
            return undefined
        }
    })
}