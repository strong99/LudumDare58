import { Rectangle } from "pixi.js";
import { EventChannel } from "./eventChannel";
import type { ConversationLine, ElementData, ElementStateData, GameData, SceneData, TriggerData, Vector2 } from "./types";

export class DataGame {
    private readonly _scenes: DataScene[] = [];
    public get scenes() { return this._scenes; }

    private _properties: { [key: string]: string | number };
    public get properties(): Readonly<{ [key: string]: string | number }> { return this._properties; }

    private _collection: string[];
    public get collection(): ReadonlyArray<string> { return this._collection; }

    private _conversations: { [key: string]: ConversationLine[] };
    public get conversations(): Readonly<{ [key: string]: ConversationLine[] }> { return this._conversations; }

    public collect(value: string): boolean {
        if (!this._collection.includes(value)) {
            this._collection.push(value);
            this.onCollectionAdded.push(value);
            return true;
        }
        return false;
    }

    public release(value: string): Boolean {
        const idx = this._collection.indexOf(value);
        if (idx >= 0) {
            this._collection.splice(idx, 1);
            this.onCollectionRemoved.push(value);
            return true;
        }
        return false;
    }

    public set(key: string, value: string | number) {
        this._properties[key] = value;
        this.onPropertyUpdated.push({ key, value });
    }

    public unset(key: string) {
        if (key in this._properties) {
            const value = this._properties[key];
            delete this._properties[key];
            this.onPropertyRemoved.push({ key, value });
        }
    }

    public readonly onSceneAdded = new EventChannel<{ parent: DataGame; child: DataScene }>();
    public readonly onSceneRemoved = new EventChannel<{ parent: DataGame; child: DataScene }>();

    public readonly onCollectionAdded = new EventChannel<string>();
    public readonly onCollectionRemoved = new EventChannel<string>();

    public readonly onPropertyUpdated = new EventChannel<{ key: string; value: string|number}>();
    public readonly onPropertyRemoved = new EventChannel<{ key: string; value: string|number}>();

    public constructor(data: GameData) {
        data.scenes.map(s => this._scenes.push(new DataScene(this, s)));

        this._properties = data.properties ?? {};
        this._collection = data.collection ?? [];
        this._conversations = data.conversations ?? {};
    }

    public addScene(scene: DataScene | SceneData) {
        if (scene instanceof DataScene == false) {
            scene = new DataScene(this, scene);
        }
        this._scenes.push(scene);
        this.onSceneAdded.push({ parent: this, child: scene });
    }

    public removeScene(scene: DataScene) {
        const idx = this._scenes.indexOf(scene);
        if (idx < 0) {
            return;
        }
        this._scenes.splice(idx, 1);
        this.onSceneRemoved.push({ parent: this, child: scene });
    }

    public serialize(): GameData {
        return {
            scenes: this._scenes.map(s => s.serialize()),
            properties: this._properties,
            collection: this._collection,
            conversations: this._conversations
        }
    }
}


export abstract class DataParent {
    public get children(): ReadonlyArray<DataElement> { return this._children; }
    private _children: DataElement[] = [];

    public readonly onChildAdded = new EventChannel<{ parent: DataParent; child: DataElement }>();
    public readonly onChildRemoved = new EventChannel<{ parent: DataParent; child: DataElement }>();
    public readonly onChildMoved = new EventChannel<{ parent: DataParent; child: DataElement; index: number }>();
    public readonly onChildSwapped = new EventChannel<{ parent: DataParent; child1: DataElement; child2: DataElement; index1: number; index2: number }>();

    public addChild(child: DataElement | ElementData): void {
        if (child instanceof DataElement === false) {
            child = new DataElement(this, child);
        }
        else {
            if (child.parent === this && this._children.includes(child)) {
                return;
            }
            else if (child.parent) {
                child.parent.removeChild(child);
            }
        }

        this._children.push(child);
        child.parent = this;

        this.onChildAdded.push({ parent: this, child });
    }

    public moveChild(child: DataElement, offset: number): boolean {
        if (child.parent !== this) {
            throw new Error("Child parent is not this element");
        }
        const childIdx = this._children.indexOf(child);
        if (childIdx < 0) {
            throw new Error("Child is not in the parent child list");
        }
        const newIndex = childIdx + offset;
        if (newIndex < 0 || newIndex >= this._children.length) {
            return false;
        }

        this._children.splice(childIdx, 1);
        this._children.splice(newIndex, 0, child);

        child.onMoved.push({ parent: this, child: child, index: newIndex });
        this.onChildMoved.push({ parent: this, child: child, index: newIndex });

        return true;
    }
    public swapChild(child1: DataElement, child2: DataElement): void {
        if (child1.parent !== this) {
            throw new Error("Child parent is not this element");
        }
        if (child2.parent !== this) {
            throw new Error("Child parent is not this element");
        }

        const child1idx = this._children.indexOf(child1);
        if (child1idx < 0) {
            throw new Error("Child is not in the parent child list");
        }
        const child2idx = this._children.indexOf(child2);
        if (child2idx < 0) {
            throw new Error("Child is not in the parent child list");
        }

        this._children[child1idx] = child2;
        this._children[child2idx] = child1;

        this.onChildSwapped.push({ parent: this, child1, child2, index1: child2idx, index2: child1idx });
        child1.onMoved.push({ parent: this, child: child1, index: child2idx });
        child2.onMoved.push({ parent: this, child: child2, index: child1idx });
        this.onChildMoved.push({ parent: this, child: child1, index: child2idx });
        this.onChildMoved.push({ parent: this, child: child2, index: child1idx });
    }

    public removeChild(child: DataElement): void {
        if (child.parent === this) {
            const idx = child.parent._children.indexOf(child);
            if (idx >= 0) {
                child.parent._children.splice(idx, 1);
            }
            child.parent = null;
            child.onRemoved.push({ parent: this, child });
            this.onChildRemoved.push({ parent: this, child });
        }
    }

    public abstract serialize(): ElementData | SceneData;
}

export class DataScene extends DataParent {
    private _name: string;
    public get name() { return this._name; }
    public set name(value) { this._name = value; this.propertyChanged('name'); }

    public get dimension() { return this._dimension; }
    public set dimension(value) {
        if (value === this._dimension) {
            return;
        }

        this._dimension = value;

        this.propertyChanged('dimension');
    }
    private _dimension: Rectangle;

    public readonly onRemoved = new EventChannel<{ element: DataScene }>();
    public readonly onPropertyChanged = new EventChannel<{ element: DataScene; property: string }>();

    private propertyChanged(name: string) {
        this.onPropertyChanged.push({ element: this, property: name });
    }

    private _game: DataGame;
    public get game() { return this._game; }

    public constructor(game: DataGame, data: SceneData) {
        super();
        this._game = game;
        this._name = data.name;
        this._dimension = data.dimension ? new Rectangle(data.dimension.x, data.dimension.y, data.dimension.width, data.dimension.height) : new Rectangle(0, 0, 1280, 720);

        data.elements ??= [];
        for (const child of data.elements) {
            this.addChild(new DataElement(this, child));
        }
    }

    public serialize(): SceneData {
        return {
            name: this.name,
            elements: this.children.map(e => e.serialize()),
            dimension: {
                x: this._dimension.x,
                y: this._dimension.y,
                width: this._dimension.width,
                height: this._dimension.height,
            }
        };
    }
}

export class DataElement extends DataParent {
    private _name: string | undefined;
    public get name() { return this._name; }
    public set name(value) { this._name = value; this.propertyChanged('name'); }

    private _position: Vector2;
    public get position() { return this._position; }
    public set position(value) { this._position = { ...value }; this.propertyChanged('position'); }

    private _scale: Vector2;
    public get scale() { return this._scale; }
    public set scale(value) { this._scale = { ...value }; this.propertyChanged('scale'); }

    private _rotation: number;
    public get rotation() { return this._rotation; }
    public set rotation(value) { this._rotation = value; this.propertyChanged('rotation'); }

    public get parent() { return this._parent; }
    public set parent(value) {
        if (value === this._parent) {
            return;
        }

        const oldParent = this._parent;
        const newParent = this._parent = value;

        oldParent?.removeChild(this);
        newParent?.addChild(this);

        this.propertyChanged('parent');
    }
    private _parent: DataParent | null = null;

    private _visible: boolean;
    public get visible() { return this._visible; }
    public set visible(value) { this._visible = value; this.propertyChanged('visible'); }

    private _state: string | undefined;
    public get state() { return this._state; }
    public set state(value) {
        this._state = value;
        this.propertyChanged('state');
    }

    private _triggers: TriggerData[];
    public get triggers() { return this._triggers; }

    private _states: { [key: string]: ElementStateData } | undefined;
    public get states(): Readonly<{ [key: string]: ElementStateData } | undefined> { return this._states; }

    public readonly onRemoved = new EventChannel<{ parent: DataParent; child: DataElement }>();
    public readonly onPropertyChanged = new EventChannel<{ element: DataParent; property: string }>();
    public readonly onMoved = new EventChannel<{ parent: DataParent; child: DataElement; index: number }>();

    private propertyChanged(name: string) {
        this.onPropertyChanged.push({ element: this, property: name });
    }

    public constructor(parent: DataParent, data: ElementData) {
        super();

        this._parent = parent;
        this._name = data.name;
        this._position = data.position ? { ...data.position } : { x: 0, y: 0 };
        this._scale = data.scale ? { ...data.scale } : { x: 1, y: 1 };
        this._rotation = data.rotation ?? 0;

        this._visible = data.visible ?? true;
        this._state = data.state;
        this._states = data.states;

        this._triggers = data.triggers ??= [];

        if (data.children) {
            for (const child of data.children) {
                this.addChild(new DataElement(this, child));
            }
        }
    }

    public renameState(newKey: string, oldKey: string): void {
        if (!this._states || oldKey in this._states === false) {
            throw new Error('unable to rename a state that does not exist');
        }
        this._states[newKey] = this._states[oldKey];
        delete this._states[oldKey];
    }

    public addState(newKey: string, state: ElementStateData): void {
        this._states ??= {};
        this._states[newKey] = state;
    }

    public deleteState(oldKey: string): void {
        this._states ??= {};
        delete this._states[oldKey];
    }

    public addTrigger(trigger: TriggerData): void {
        this._triggers ??= [];
        this._triggers.push(trigger);
    }

    public deleteTrigger(trigger: TriggerData): void {
        this._triggers ??= [];
        const idx = this._triggers.indexOf(trigger);
        this._triggers.splice(idx, 1);
    }

    public serialize(): ElementData {
        return {
            name: this._name,
            position: this._position,
            scale: this._scale,
            rotation: this._rotation,
            children: this.children.map(c => c.serialize()),
            states: this._states,
            state: this._state,
            visible: this._visible,
            triggers: this._triggers
        };
    }

    public remove(): void {
        if (!this.parent) {
            return;
        }

        const parent = this.parent;
        this.parent?.removeChild(this);
        this.onRemoved.push({ parent: parent, child: this });
    }
}