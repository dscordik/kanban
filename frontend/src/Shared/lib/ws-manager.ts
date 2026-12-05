import {useEffect, useState} from "react";
import {getToken} from "./token-storage.ts";
import { activityKeys } from "../../Entities/activity/model/query-keys.ts";
import { commentKeys } from "../../Entities/comment/model/query-keys.ts";
import { queryClient } from "./query-client.ts";
import {boardContentKey} from "../../Entities/board";
import {boardMembersKeys} from "../../Entities/board-member";

export type WebsocketStatus = 'connecting' | 'connected' | 'disconnected'

export function useBoardWebsocket(boardId?:number | null) {
    const [status, setStatus] = useState<WebsocketStatus>('disconnected')

    const minDelay = 1000
    const maxDelay = 15000

    useEffect(() => {
        if (!boardId) {
            return
        }
        let timer:ReturnType<typeof setTimeout> | undefined
        let delay = minDelay
        let socket:WebSocket | null = null
        let stopped = false
        try {
            const token = getToken()
            if (!token) {
                return
            }
            const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'
            setStatus('connecting')
            const wsUrl = baseUrl.replace('http', 'ws') + `/ws/boards/${boardId}?token=${token}`
            const connect = () => {
                socket = new WebSocket(wsUrl)
                socket.onopen = () => {
                    delay = minDelay
                    setStatus('connected')
                }
                socket.onmessage = (e) => {
                    const data = JSON.parse(e.data)
                    switch (data.type) {
                        case 'card.created':
                        case 'card.updated':
                        case 'card.moved':
                        case 'card.deleted':
                            queryClient.invalidateQueries({ queryKey: boardContentKey(boardId!) })
                            break
                        case 'member.added':
                        case 'member.removed':
                        case 'member.left':
                        case 'member.role_updated':
                            queryClient.invalidateQueries({ queryKey: boardMembersKeys.list(boardId!) })
                            break
                        case 'comment.added':
                        case 'comment.edited':
                        case 'comment.deleted':
                            if (data.card_id) {
                                queryClient.invalidateQueries({ queryKey: commentKeys.forCard(data.card_id) })
                            }
                            break
                        default:
                            queryClient.invalidateQueries({ queryKey: activityKeys.forBoard(boardId!) })
                            if (data.card_id) {
                                queryClient.invalidateQueries({ queryKey: activityKeys.forCard(data.card_id) })
                            }
                            break
                    }
                }
                socket.onclose = (e) => {
                    if (stopped) {
                        return
                    }
                    setStatus('disconnected')
                    if (e.code === 1008) {
                        return;
                    }
                    delay = Math.min(delay * 2, maxDelay)
                    timer = setTimeout(() => {connect()}, delay)
                }
            }

            timer = setTimeout(connect, 0)
            return () => {
                stopped = true
                clearTimeout(timer)
                if (socket) {
                    socket.close()
                }
            }
        } catch (error) {
            console.error("WebSocket setup error:", error)
        }
    }, [boardId]);

    return {status: (boardId ? status : 'disconnected') as WebsocketStatus}
}