import type {MyCard, MyCardBoard, MyCardColumn} from "../model/types.ts";

interface groupByCardsProps{
    cards:MyCard[]
    column:MyCardColumn
}

interface boardGroupProps{
    board:MyCardBoard
    columns:groupByCardsProps[]
}

interface boardBaget{
    board:MyCardBoard
    columns:Map<number, groupByCardsProps>
}

export function groupByCards(cards:MyCard[]):boardGroupProps[] {
    const boards = new Map<number, boardBaget>()
    for (const card of cards) {
        let boardsGroup = boards.get(card.board.id)
        if (!boardsGroup) {
            boardsGroup = {board: card.board, columns:new Map()}
            boards.set(card.board.id, boardsGroup)
        }
        let columnGroup = boardsGroup.columns.get(card.column.id)
        if (!columnGroup) {
            columnGroup = {column:card.column, cards:[]}
            boardsGroup.columns.set(card.column.id, columnGroup)
        }
        columnGroup.cards.push(card)
    }

    return []
}