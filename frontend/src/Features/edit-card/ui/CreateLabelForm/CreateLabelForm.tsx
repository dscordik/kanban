import * as React from "react";
import {useState} from "react";
import "./CreateLabelForm.css";
import {type Label, useCreateLabel} from "../../../../Entities/board";
import {Input} from "../../../../Shared/ui/Input/Input.tsx";
import {Button} from "../../../../Shared/ui/Button/Button.tsx";
import {getErrorMessage} from "../../../../Shared/lib/get-error-message.ts";

const COLORS = ['#E5484D', '#F5A524', '#30A46C', '#12A594', '#3E63DD', '#8E4EC6', '#E93D82', '#6B7280']

interface CreateLabelFormProps {
    boardId: number
    onCreated: (label: Label) => void
}

export const CreateLabelForm: React.FC<CreateLabelFormProps> = ({boardId, onCreated}) => {
    const createLabel = useCreateLabel(boardId)
    const [isOpen, setIsOpen] = useState(false)
    const [name, setName] = useState('')
    const [color, setColor] = useState(COLORS[0])

    const close = () => {
        setIsOpen(false)
        setName('')
        setColor(COLORS[0])
        createLabel.reset()
    }

    const submit = () => {
        const trimmed = name.trim()
        if (!trimmed) return
        createLabel.mutate({name: trimmed, color}, {
            onSuccess: (label) => {
                onCreated(label)
                close()
            }
        })
    }

    if (!isOpen) {
        return (
            <button type="button" className="create-label__trigger" onClick={() => setIsOpen(true)}>
                + Новая метка
            </button>
        )
    }

    return (
        <div className="create-label">
            <Input
                autoFocus
                compact
                placeholder="Название метки"
                maxLength={50}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault()
                        submit()
                    }
                    if (e.key === 'Escape') close()
                }}
            />
            <div className="create-label__colors" role="radiogroup" aria-label="Цвет метки">
                {COLORS.map((item) => (
                    <button
                        key={item}
                        type="button"
                        role="radio"
                        aria-checked={color === item}
                        aria-label={item}
                        className={`create-label__color${color === item ? ' create-label__color--active' : ''}`}
                        style={{background: item}}
                        onClick={() => setColor(item)}
                    />
                ))}
            </div>
            {createLabel.isError && <div className="create-label__error">{getErrorMessage(createLabel.error)}</div>}
            <div className="create-label__actions">
                <Button size="sm" disabled={createLabel.isPending || !name.trim()} onClick={submit}>
                    {createLabel.isPending ? 'Создание...' : 'Создать'}
                </Button>
                <Button size="sm" variant="secondary" onClick={close}>Отмена</Button>
            </div>
        </div>
    )
}