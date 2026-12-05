import {useInfiniteQuery} from "@tanstack/react-query";
import {activityKeys} from "./query-keys.ts";
import {getCardActivities} from "../api/activity-api.ts";


export function useCardActivity(cardId:number) {

    return useInfiniteQuery({
        queryKey:activityKeys.forCard(cardId),
        queryFn:({pageParam}) => getCardActivities(cardId, {limit:30, before_id:pageParam}),
        initialPageParam:undefined as number | undefined,
        getNextPageParam:(lastPage) => {
            if (lastPage.has_more) {
                return lastPage.items[lastPage.items.length - 1]?.id
            }
            return undefined
        }
    })
}