import type {AuthorOut} from "../../board-member/model/types.ts";

export interface Comment{
    id:number
    card_id:number
    author:AuthorOut
    text:string
    created_at:string
    updated_at:string | null
}

export interface CommentList{
    items:Comment[]
    has_more:boolean
}

export interface CommentCreate{
    text:string
}

export interface CommentUpdate{
    text:string
}