import * as React from "react";
import type {Activity} from "../../../Entities/activity";
import {formatDate} from "../../../Shared/lib/format-date.ts";
import {formatActivity} from "../../../Shared/lib/format-activity.ts";

interface ActivityItemProps{
    activity:Activity
}

export const ActivityItem: React.FC<ActivityItemProps> = ({ activity }) => {
    return (
        <li className="activity-item">
            <p className="activity-item__data">{formatActivity(activity)}</p>
            <time className="activity-item__date">{formatDate(activity.created_at)}</time>
        </li>
    )
}