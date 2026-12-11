import type {MyCardList} from "../model/types.ts";
import {api} from "../../../Shared/api/base.ts";

export const getMyCards = async(limit:number = 200):Promise<MyCardList> => {
    const res = await api.get<MyCardList>('/me/cards', {params:{limit}})
    return res.data
}