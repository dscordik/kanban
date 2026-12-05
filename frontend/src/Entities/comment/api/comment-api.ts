import type {CommentCreate, CommentList, CommentUpdate, Comment} from "../model/types.ts";
import {api} from "../../../Shared/api/base.ts";

export const getComments = async(cardId:number, data:{limit?:number, before_id?:number}):Promise<CommentList> => {
    const res = await api.get<CommentList>(`/cards/${cardId}/comments`, {params:data})
    return res.data
}

export const createComment = async(cardId:number, data:CommentCreate):Promise<Comment> => {
    const res = await api.post<Comment>(`/cards/${cardId}/comments`, data)
    return res.data
}

export const editComment = async(commentId:number, data:CommentUpdate):Promise<Comment> => {
    const res = await api.patch(`/comments/${commentId}`, data)
    return res.data
}

export const deleteComment = async(commentId:number):Promise<void> => {
    await api.delete<void>(`/comments/${commentId}`)
}