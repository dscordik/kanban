import type {AuthorOut} from "../../board-member/model/types.ts";

export interface Activity{
    id:number
    type:string
    card_id:number | null
    actor:AuthorOut | null
    data:Record<string, unknown>
    created_at:string
}

export interface ActivityList{
    items:Activity[]
    has_more:boolean
}