import type {MyCard} from "../model/types.ts";
import {getEndOfWeek} from "../../board";

export interface MyCardsGrouped{
    overdue:MyCard[]
    week:MyCard[]
    later:MyCard[]
    noDate:MyCard[]
}

export function groupMyCards(cards: MyCard[], today: string): MyCardsGrouped {
    const endOfWeek = getEndOfWeek(today)
    const overdue:MyCard[] = []
    const week:MyCard[] = []
    const later:MyCard[] = []
    const noDate:MyCard[] = []
    for (const  card of cards) {
        if (card.due_date === null) {
            noDate.push(card)
        } else if (card.due_date < today) {
            overdue.push(card)
        } else if (card.due_date <= endOfWeek) {
            week.push(card)
        } else {
            later.push(card)
        }
    }
    return {overdue, week, later, noDate}
}