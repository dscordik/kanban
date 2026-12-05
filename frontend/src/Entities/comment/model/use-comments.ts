import {useInfiniteQuery} from "@tanstack/react-query";
import {commentKeys} from "./query-keys.ts";
import {getComments} from "../api/comment-api.ts";

export function useComments(cardId:number) {

    return useInfiniteQuery({
        queryKey:commentKeys.forCard(cardId),
        queryFn:({pageParam}) => getComments(cardId, {limit:30, before_id:pageParam}),
        initialPageParam:undefined as number | undefined,
        getNextPageParam:(lastPage) => {
            if (lastPage.has_more) {
                return lastPage.items[lastPage.items.length - 1]?.id
            }
            return undefined
        }
    })
}