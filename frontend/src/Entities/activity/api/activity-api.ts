import type {ActivityList} from "../model/types.ts";
import {api} from "../../../Shared/api/base.ts";

export const getBoardActivities = async(boardId:number, data:{limit?:number, before_id?:number}):Promise<ActivityList> => {
    const res = await api.get<ActivityList>(`/boards/${boardId}/activity`, {params:data})
    return res.data
}

export const getCardActivities = async(cardId:number, data:{limit?:number, before_id?:number}):Promise<ActivityList> => {
    const res = await api.get<ActivityList>(`/cards/${cardId}/activity`, {params:data})
    return res.data
}