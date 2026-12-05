import {useMutation, useQueryClient} from "@tanstack/react-query";
import type {CommentCreate} from "./types.ts";
import {createComment} from "../api/comment-api.ts";
import {commentKeys} from "./query-keys.ts";
import {activityKeys} from "../../activity/model/query-keys.ts";


export function useCreateComment(cardId:number){
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (data:CommentCreate) => createComment(cardId, data),
        onSuccess: async () => {
            await queryClient.invalidateQueries({queryKey:commentKeys.forCard(cardId)})
            await queryClient.invalidateQueries({queryKey: activityKeys.all})
        }
    })
}