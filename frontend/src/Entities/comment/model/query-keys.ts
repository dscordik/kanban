export const commentKeys = {
    all: ['comments'] as const,
    forCard:(cardId:number) => ['comments', cardId] as const
}