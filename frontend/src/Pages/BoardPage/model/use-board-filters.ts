import {useSearchParams} from "react-router-dom";
import {useMemo} from "react";
import {
    type BoardFilters,
    EMPTY_FILTERS,
    isFiltersActive,
    parseFilters,
    writeFilters
} from "../../../Entities/board";

export function useBoardFilters() {
    const [searchParams, setSearchParams] = useSearchParams()
    const filters = useMemo(() => parseFilters(searchParams), [searchParams])

    function setFilters(patch:Partial<BoardFilters>){
        setSearchParams(prev => {
            const current = parseFilters(prev)
            return writeFilters(prev, {...current, ...patch})
        }, {replace:true})
    }

    function resetFilters() {
        setFilters(EMPTY_FILTERS)
    }

    const isActive = isFiltersActive(filters)

    return{filters, setFilters, resetFilters, isActive}
}