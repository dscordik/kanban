import {useMutation, useQueryClient} from "@tanstack/react-query";
import type {CommentUpdate} from "./types.ts";
import {editComment} from "../api/comment-api.ts";
import {commentKeys} from "./query-keys.ts";
import {activityKeys} from "../../activity/model/query-keys.ts";


export function useEditComment(cardId:number) {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn:(comment:{commentId:number, data:CommentUpdate}) => editComment(comment.commentId, comment.data),
        onSuccess: async () => {
            await queryClient.invalidateQueries({queryKey:commentKeys.forCard(cardId)})
            await queryClient.invalidateQueries({queryKey:activityKeys.all})
        }
    })
}