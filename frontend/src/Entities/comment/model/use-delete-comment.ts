import {useMutation, useQueryClient} from "@tanstack/react-query";
import {deleteComment} from "../api/comment-api.ts";
import {commentKeys} from "./query-keys.ts";


export function useDeleteComment(cardId:number) {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn:(commentId:number) => deleteComment(commentId),
        onSuccess:() => queryClient.invalidateQueries({queryKey:commentKeys.forCard(cardId)})
    })
}