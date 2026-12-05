export const activityKeys = {
    all:['activities'] as const,
    forBoard: (boardId:number) => ['activities', 'board', boardId] as const,
    forCard:(cardId:number)  => ['activities', 'card', cardId] as const
}