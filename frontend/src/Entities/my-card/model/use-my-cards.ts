import {useQuery} from "@tanstack/react-query";
import {myCardKeys} from "./query-keys.ts";
import {getMyCards} from "../api/my-card-api.ts";

export function useMyCards() {
    return useQuery({
        queryKey: myCardKeys.all,
        queryFn:() => getMyCards()
    })
}