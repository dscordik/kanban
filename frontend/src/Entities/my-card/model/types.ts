export interface MyCardBoard{
    id:number
    title:string
}

export interface MyCardColumn{
    id:number
    title:string
}

export interface MyCard{
    id:number
    title:string
    due_date:string | null
    board:MyCardBoard
    column:MyCardColumn
}

export interface MyCardList{
    items:MyCard[]
}