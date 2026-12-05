import {useEffect, useState} from "react";
import type {QueryKey} from "@tanstack/react-query";
import {getToken} from "./token-storage.ts";
import {queryClient} from "./query-client.ts";
import {activityKeys} from "../../Entities/activity/model/query-keys.ts";
import {commentKeys} from "../../Entities/comment/model/query-keys.ts";
import {boardContentKey, boardKeys} from "../../Entities/board";

export type WebsocketStatus = 'connecting' | 'connected' | 'disconnected'

interface BoardEvent {
    type: string
    actor_id: number | null
    card_id: number | null
    data: Record<string, unknown>
}

const MIN_DELAY = 1000
const MAX_DELAY = 15000
const PING_INTERVAL = 25000

let dragging = false
const pending = new Map<string, QueryKey>()

const invalidate = (keys: QueryKey[]) => {
    keys.forEach((queryKey) => {
        if (dragging) {
            pending.set(JSON.stringify(queryKey), queryKey)
        } else {
            queryClient.invalidateQueries({queryKey})
        }
    })
}

export const setBoardDragging = (value: boolean) => {
    dragging = value
    if (!value) {
        const keys = [...pending.values()]
        pending.clear()
        keys.forEach((queryKey) => queryClient.invalidateQueries({queryKey}))
    }
}

export function getInvalidations(event: BoardEvent, boardId: number, myUserId?: number | null) {
    const group = event.type.split('.')[0]
    const mine = myUserId != null && event.actor_id === myUserId
    const targetUserId = event.data?.user_id
    const kicked =
        (event.type === 'member.removed' && targetUserId === myUserId) ||
        (event.type === 'board.deleted' && !mine)

    const keys: QueryKey[] = []
    if (['card', 'column', 'member', 'comment'].includes(group)) {
        keys.push(activityKeys.forBoard(boardId))
        if (event.card_id) keys.push(activityKeys.forCard(event.card_id))
    }
    if (mine) return {keys, kicked}
    if (group === 'card' || group === 'column' || event.type === 'label.changed') {
        keys.push(boardContentKey(boardId))
    }
    if (group === 'comment' && event.card_id) {
        keys.push(commentKeys.forCard(event.card_id))
    }
    if (group === 'member') {
        keys.push(boardKeys.all)
        if (event.type === 'member.role_changed' && targetUserId === myUserId) {
            keys.push(boardContentKey(boardId))
        }
    }
    return {keys, kicked}
}

export function useBoardWebsocket(boardId?: number | null, myUserId?: number | null) {
    const [status, setStatus] = useState<WebsocketStatus>('disconnected')
    const [kickedBoardId, setKickedBoardId] = useState<number | null>(null)

    useEffect(() => {
        if (!boardId) return
        const token = getToken()
        if (!token) return

        const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'
        const url = baseUrl.replace(/^http/, 'ws') + `/ws/boards/${boardId}?token=${token}`

        let socket: WebSocket | null = null
        let reconnectTimer: ReturnType<typeof setTimeout> | undefined
        let pingTimer: ReturnType<typeof setInterval> | undefined
        let delay = MIN_DELAY
        let stopped = false
        let wasConnected = false

        const connect = () => {
            if (stopped) return
            setStatus('connecting')
            socket = new WebSocket(url)

            socket.onopen = () => {
                delay = MIN_DELAY
                setStatus('connected')
                pingTimer = setInterval(() => {
                    if (socket?.readyState === WebSocket.OPEN) socket.send('ping')
                }, PING_INTERVAL)
                if (wasConnected) {
                    queryClient.invalidateQueries({queryKey: boardContentKey(boardId)})
                    queryClient.invalidateQueries({queryKey: boardKeys.all})
                    queryClient.invalidateQueries({queryKey: activityKeys.all})
                    queryClient.invalidateQueries({queryKey: commentKeys.all})
                }
                wasConnected = true
            }

            socket.onmessage = (e) => {
                let event: BoardEvent
                try {
                    event = JSON.parse(e.data)
                } catch {
                    return
                }
                if (!event?.type || event.type === 'pong') return
                const {keys, kicked} = getInvalidations(event, boardId, myUserId)
                if (kicked) setKickedBoardId(boardId)
                invalidate(keys)
            }

            socket.onclose = (e) => {
                clearInterval(pingTimer)
                if (stopped) return
                setStatus('disconnected')
                if (e.code === 1008) return // нет доступа: не переподключаемся
                reconnectTimer = setTimeout(connect, delay)
                delay = Math.min(delay * 2, MAX_DELAY)
            }
        }

        reconnectTimer = setTimeout(connect, 0)
        return () => {
            stopped = true
            clearTimeout(reconnectTimer)
            clearInterval(pingTimer)
            socket?.close()
        }
    }, [boardId, myUserId])

    return {
        status: (boardId ? status : 'disconnected') as WebsocketStatus,
        kicked: boardId != null && kickedBoardId === boardId
    }
}