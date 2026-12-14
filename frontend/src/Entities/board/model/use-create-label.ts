import {useMutation, useQueryClient} from "@tanstack/react-query";
import {createLabel} from "../api/board-content";
import {boardContentKey} from "./query-keys";

export function useCreateLabel(boardId:number) {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn:(data:{name:string, color:string}) => createLabel(boardId, data),
        onSuccess:() => queryClient.invalidateQueries({queryKey:boardContentKey(boardId)})
    })
}