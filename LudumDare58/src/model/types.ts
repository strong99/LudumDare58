export type GameData = {
    scenes: SceneData[];
    properties: { [key: string]: string | number };
    collection: string[];
    conversations: { [key: string]: ConversationLine[] };
}

export type ConversationLine = {
    id?: string;
    speaker?: string;
    text: string;
    audio?: string;
    jumpTo?: string;
    actions?: TriggerActionData[];
}

export type SceneData = {
    name: string;
    dimension: { x: number; y: number; width: number; height: number; }
    elements: ElementData[];
}

export type ElementData = {
    name?: string;
    position?: Vector2;
    scale?: Vector2;
    rotation?: number;
    children?: ElementData[];
    state?: string;
    states?: { [state: string]: ElementStateData };
    visible?: boolean;
    triggers?: TriggerData[];
}

export type TriggerData = {
    on: TriggerConditionData[],
    then: TriggerActionData[]
}

export type TriggerConditionData = {
    type: 'hover';
} | {
    type: 'blur';
} | {
    type: 'click';
} | {
    type: 'stateStarted';
} | {
    type: 'stateFinished';
} | {
    type: 'event';
    key: string;
} | {
    type: 'isSet';
    key: string;
    value: string;
} | {
    type: 'notSet';
    key: string;
} | {
    type: 'collected';
    value: string;
} | {
    type: 'notCollected';
    value: string;
}

export type TriggerActionData = {
    type: 'exit';
} | {
    type: 'show';
} | {
    type: 'hide';
} | {
    type: 'collect';
    value: string;
} | {
    type: 'conversation';
    value: string;
} | {
    type: 'state';
    value: string;
} | {
    type: 'set';
    key: string;
    value: string;
} | {
    type: 'event';
    key: string;
} | {
    type: 'unset';
    key: string;
} | {
    type: 'scene';
    value: string;
} | {
    type: 'audio';
    value: string;
}

export type ElementStateData = {
    intervalMs?: number;
    images?: ImageData[];
    audio?: string;
}

export type ImageData = {
    source: string;
    origin: Vector2;
}

export type Vector2 = {
    x: number;
    y: number;
}