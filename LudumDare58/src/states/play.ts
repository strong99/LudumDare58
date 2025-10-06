import { Application, Assets, Container, Sprite } from "pixi.js";
import gameData from "../data.json";
import { DataElement, DataGame, DataParent, DataScene } from "../model/dataElement";
import { EventChannel, type EventCallback } from "../model/eventChannel";
import type { GameData, TriggerActionData, TriggerConditionData } from "../model/types";
import { preload } from "../utils/preload";
import { setupView } from "./manager";
import { createMenuState } from "./menu";
import "./play.ts.css";
import view from './play.ts.html?raw';

const gameDataKey = 'gameData';

function getData(): GameData {
    try {
        if (gameDataKey in localStorage) {
            const loadedGameData = JSON.parse(localStorage[gameDataKey]);
            if (loadedGameData) {
                return loadedGameData as GameData;
            }
        }
    }
    catch (e) {
        console.warn('local storage is not active');
    }
    return gameData as GameData;
}

export function createPlayState(root: HTMLDivElement): () => void {
    const app = new Application();

    let moveX = 0;
    let moveY = 0;
    const keyPressed: string[] = [];
    function keyStart(args: KeyboardEvent) {
        if (keyPressed.includes(args.key)) {
            return;
        }
        keyPressed.push(args.key);

        if (args.key === 'ArrowLeft') {
            moveX--;
        }
        else if (args.key === 'ArrowRight') {
            moveX++;
        }
        else if (args.key === 'ArrowUp') {
            moveY--;
        }
        else if (args.key === 'ArrowDown') {
            moveY++;
        }
    }
    function keyStop(args: KeyboardEvent) {
        const idx = keyPressed.indexOf(args.key);
        if (idx < 0) {
            return;
        }
        keyPressed.splice(idx, 1);

        if (args.key === 'ArrowLeft') {
            moveX++;
        }
        else if (args.key === 'ArrowRight') {
            moveX--;
        }
        else if (args.key === 'ArrowUp') {
            moveY++;
        }
        else if (args.key === 'ArrowDown') {
            moveY--;
        }
    }

    return setupView(
        "playState",
        view,
        root,
        async (_, element, cleanUp) => {
            const canvasContainer = element.querySelector<HTMLElement>('#canvas')!;
            await app.init({
                background: '#000000',
                resizeTo: canvasContainer
            });
            canvasContainer.appendChild(app.canvas);
            setTimeout(() => app.resize(), 1000);

            const scrollSpeed = 4;
            const scrollMargin = 64;

            function goToMap() {
                const scene = data.scenes.find(x => x.name === 'map')!;
                sceneChanged.push(scene);
            }
            const button = element.querySelector<HTMLButtonElement>('button.map')!;
            button.addEventListener('click', goToMap);

            let borderLeft = false;
            let borderRight = false;
            let borderUp = false;
            let borderDown = false;
            const touchPointers: { [id: number]: { x: number; y: number } } = {};
            canvasContainer.addEventListener('pointermove', args => {
                if (args.pointerType === 'touch') {
                    if (args.pointerId in touchPointers === false) {
                        return;
                    }

                    const prev = touchPointers[args.pointerId];
                    moveX += prev.x < scrollMargin ? 1 : 0;
                    moveX -= prev.x > canvasContainer.clientWidth - scrollMargin ? 1 : 0;
                    moveY += prev.y < scrollMargin ? 1 : 0;
                    moveY -= prev.y > canvasContainer.clientHeight - scrollMargin ? 1 : 0;

                    touchPointers[args.pointerId] = { x: args.offsetX, y: args.offsetY };

                    moveX -= args.offsetX < scrollMargin ? 1 : 0;
                    moveX += args.offsetX > canvasContainer.clientWidth - scrollMargin ? 1 : 0;
                    moveY -= args.offsetY < scrollMargin ? 1 : 0;
                    moveY += args.offsetY > canvasContainer.clientHeight - scrollMargin ? 1 : 0;

                    args.preventDefault();
                    args.stopPropagation();
                    args.stopImmediatePropagation();
                }
                else if (args.pointerType === 'mouse') {
                    borderLeft = args.offsetX < scrollMargin;
                    borderRight = args.offsetX > canvasContainer.clientWidth - scrollMargin;
                    borderUp = args.offsetY < scrollMargin;
                    borderDown = args.offsetY > canvasContainer.clientHeight - scrollMargin;

                    args.preventDefault();
                }
            });
            canvasContainer.addEventListener('pointerleave', args => {
                if (args.pointerType === 'touch') {
                    if (args.pointerId in touchPointers === false) {
                        return;
                    }
                    const prev = touchPointers[args.pointerId];
                    moveX += prev.x < scrollMargin ? 1 : 0;
                    moveX -= prev.x > canvasContainer.clientWidth - scrollMargin ? 1 : 0;
                    moveY += prev.y < scrollMargin ? 1 : 0;
                    moveY -= prev.y > canvasContainer.clientHeight - scrollMargin ? 1 : 0;

                    delete touchPointers[args.pointerId];
                    args.preventDefault();
                    args.stopPropagation();
                    args.stopImmediatePropagation();
                }
                else if (args.pointerType === 'mouse') {
                    borderLeft = false;
                    borderRight = false;
                    borderUp = false;
                    borderDown = false;

                    args.preventDefault();
                }
            });
            canvasContainer.addEventListener('pointerdown', args => {
                if (args.pointerId in touchPointers) {
                    return;
                }

                moveX -= args.offsetX < scrollMargin ? 1 : 0;
                moveX += args.offsetX > canvasContainer.clientWidth - scrollMargin ? 1 : 0;
                moveY -= args.offsetY < scrollMargin ? 1 : 0;
                moveY += args.offsetY > canvasContainer.clientHeight - scrollMargin ? 1 : 0;

                touchPointers[args.pointerId] = { x: args.offsetX, y: args.offsetY };
                args.preventDefault();
                args.stopPropagation();
                args.stopImmediatePropagation();
            });
            canvasContainer.addEventListener('pointerup', args => {
                if (args.pointerId in touchPointers === false) {
                    return;
                }
                const prev = touchPointers[args.pointerId];
                moveX += prev.x < scrollMargin ? 1 : 0;
                moveX -= prev.x > canvasContainer.clientWidth - scrollMargin ? 1 : 0;
                moveY += prev.y < scrollMargin ? 1 : 0;
                moveY -= prev.y > canvasContainer.clientHeight - scrollMargin ? 1 : 0;

                delete touchPointers[args.pointerId];
                args.preventDefault();
                args.stopPropagation();
                args.stopImmediatePropagation();
            });

            function clamp(v: number, min: number, max: number) {
                return Math.min(max, Math.max(min, v));
            }

            app.ticker.add(() => {
                const mX = moveX + (borderLeft ? -1 : 0) + (borderRight ? 1 : 0);
                const mY = moveY + (borderUp ? -1 : 0) + (borderDown ? 1 : 0);
                app.stage.position.set(
                    clamp(app.stage.position.x - mX * scrollSpeed, -selectedScene.dimension.width + app.canvas.width, app.canvas.width > selectedScene.dimension.width ? (app.canvas.width - selectedScene.dimension.width) / 2 : 0),
                    clamp(app.stage.position.y - mY * scrollSpeed, -selectedScene.dimension.height + app.canvas.height, app.canvas.height > selectedScene.dimension.height ? (app.canvas.height - selectedScene.dimension.height) / 2 : 0)
                );
            });

            const data = new DataGame(getData());
            let selectedScene: DataScene = data.scenes[0];

            await preload(data);

            element.querySelector('.loading')?.classList.add('hide');

            const sceneChanged = new EventChannel<DataScene>();
            const eventChannel = new EventChannel<string>();
            let event: string | null = null;
            eventChannel.register(evt => event = evt);

            window.addEventListener('keydown', keyStart);
            window.addEventListener('keyup', keyStop);

            function executeAll(element: DataElement, actions: TriggerActionData[]) {
                for (const action of actions) {
                    execute(element, action);
                }
            }
            function execute(element: DataElement, action: TriggerActionData) {
                if (action.type === 'scene') {
                    const key = action.value;
                    const scene = data.scenes.find(s => s.name === key);
                    if (scene) {
                        sceneChanged.push(scene);
                    }
                }
                else if (action.type === 'state') {
                    element.state = action.value;
                }
                else if (action.type === 'conversation') {
                    initConversation(element, action.value);
                }
                else if (action.type === 'exit') {
                    createMenuState(root);
                    cleanUp();
                }
                else if (action.type === 'collect') {
                    data.collect(action.value);

                    const audio = new Audio();
                    audio.src = "success.ogg";
                    audio.autoplay = true;
                    audio.play();
                }
                else if (action.type === 'show') {
                    element.visible = true;
                }
                else if (action.type === 'hide') {
                    element.visible = false;
                }
                else if (action.type === 'set') {
                    data.set(action.key, action.value);
                }
                else if (action.type === 'unset') {
                    data.unset(action.key);
                }
                else {
                    console.warn('not yet supported action', action);
                }
            }

            function solved(_: DataElement, condition: TriggerConditionData) {
                if (condition.type === 'isSet') {
                    return data.properties[condition.key] === condition.value;
                }
                else if (condition.type === 'notSet') {
                    return condition.key in data.properties === false;
                }
                else if (condition.type === 'collected') {
                    return data.collection.includes(condition.value);
                }
                else if (condition.type === 'notCollected') {
                    return !data.collection.includes(condition.value);
                }
                else if (condition.type === 'event') {
                    return event === condition.key;
                }
            }
            function initElement(_: Container, parent: Container, __: DataScene, element: DataElement) {
                let newGraphic: Container;
                function updateState() {
                    const states = element.states;
                    const sprite = newGraphic;
                    if (!states || sprite instanceof Sprite === false) {
                        return;
                    }
                    const stateKey = element.state ?? Object.keys(states)[0];
                    const state = states[stateKey];
                    if (!state || !state.images || state.images.length === 0) {
                        return;
                    }
                    const keyframe = state.images[0];
                    const texturePath = keyframe.source;

                    Assets.load(texturePath).then(texture => sprite.texture = texture);
                    sprite.anchor.set(keyframe.origin.x, keyframe.origin.y);
                }

                function trySolve() {
                    for (const trigger of element.triggers) {
                        if (trigger.on.every(t => solved(element, t))) {
                            executeAll(element, trigger.then);
                        }
                    }
                }
                trySolve();

                if (element.triggers.some(t => t.on.some(x => x.type === 'event'))) {
                    eventChannel.register(trySolve);
                    sceneChanged.registerOnce(() => {
                        eventChannel.unregister(trySolve);
                    });
                }

                if (element.triggers.some(t => t.on.some(x => x.type === 'collected'))) {
                    data.onCollectionAdded.register(trySolve);
                    sceneChanged.registerOnce(() => {
                        data.onCollectionAdded.unregister(trySolve);
                    });
                }

                if (element.triggers.some(t => t.on.some(x => x.type === 'isSet'))) {
                    data.onPropertyUpdated.register(trySolve);
                    sceneChanged.registerOnce(() => {
                        data.onCollectionAdded.unregister(trySolve);
                    });
                }

                if (!element.states) {
                    const container = new Container();
                    newGraphic = container;
                }
                else {
                    const interactables = ["click","hover","blur"];
                    const sprite = new Sprite();
                    sprite.interactive = element.triggers.some(t => t.on.some(c => interactables.includes(c.type)));
                    sprite.interactiveChildren = true;
                    sprite.scale.set(element.scale.x, element.scale.y);
                    sprite.rotation = element.rotation;

                    newGraphic = sprite;
                    updateState();

                    const clickTriggers = element.triggers.filter(t => t.on.some(c => c.type === 'click'));
                    sprite.onpointerdown = _ => {
                        for (const trigger of clickTriggers) {
                            if (trigger.on.every(t => t.type === 'click' || solved(element, t))) {
                                executeAll(element, trigger.then);
                            }
                        }
                    }

                    const hoverTriggers = element.triggers.filter(t => t.on.some(c=>c.type === 'hover'));
                    sprite.onpointerover = _ => {
                        for (const trigger of hoverTriggers) {
                            if (trigger.on.every(t => t.type === 'hover' || solved(element, t))) {
                                executeAll(element, trigger.then);
                            }
                        }
                    }

                    const blurTriggers = element.triggers.filter(t => t.on.some(c=>c.type === 'blur'));
                    sprite.onpointerleave = _ => {
                        for (const trigger of blurTriggers) {
                            if (trigger.on.every(t => t.type === 'blur' || solved(element, t))) {
                                executeAll(element, trigger.then);
                            }
                        }
                    }

                    newGraphic = sprite;
                }
                newGraphic.visible = element.visible;
                newGraphic.position.set(element.position.x, element.position.y);
                parent.addChild(newGraphic);

                const onRemoved: EventCallback<{ parent: DataParent; child: DataElement }> = _ => {
                    parent.removeChild(newGraphic);
                    element.onMoved.unregister(onMoved);
                    element.onRemoved.unregister(onRemoved);
                };

                const onMoved: EventCallback<{ parent: DataParent; child: DataElement }> = _ => {
                    const newIdx = element.parent?.children.indexOf(element);
                    newGraphic.parent?.addChildAt(newGraphic, newIdx ?? 0);
                };

                const onProperty: EventCallback<{ element: DataParent; property: string }> = args => {
                    if (args.property === 'position') {
                        newGraphic.position.set(
                            element.position.x,
                            element.position.y
                        );
                    }
                    else if (args.property === 'scale') {
                        console.log(element.scale);
                        newGraphic.scale.set(
                            element.scale.x,
                            element.scale.y
                        );
                    }
                    else if (args.property === 'rotation') {
                        newGraphic.rotation = element.rotation
                    }
                    else if (args.property === 'state' && newGraphic instanceof Sprite) {
                        updateState();
                    }
                    else if (args.property === 'visible' && newGraphic instanceof Sprite) {
                        newGraphic.visible = element.visible;
                    }
                };
                sceneChanged.registerOnce(() => {
                    element.onMoved.unregister(onMoved);
                    element.onRemoved.unregister(onRemoved);
                    element.onPropertyChanged.unregister(onProperty);
                });
                element.onRemoved.register(onRemoved);
                element.onMoved.register(onMoved);
                element.onPropertyChanged.register(onProperty);
            }
            function initScene(scene: DataScene) {
                while (app.stage.children.length > 0) {
                    app.stage.removeChildAt(0);
                }

                app.stage.position.set(
                    -(scene.dimension.width - app.canvas.width) / 2,
                    -(scene.dimension.height - app.canvas.height) / 2
                );

                if (scene.dimension.width > app.canvas.width
                    || scene.dimension.height > app.canvas.height
                ) {
                    element.classList.add('scrollable');
                }
                else {
                    element.classList.remove('scrollable');
                }

                const container = new Container();
                container.name = 'root';
                app.stage.addChild(container);

                const onChildAdded: EventCallback<{ parent: DataParent; child: DataElement }> = args => {
                    if (args.parent != scene) {
                        return;
                    }
                    initElement(container, container, scene, args.child);
                };
                scene.onChildAdded.register(onChildAdded);

                sceneChanged.registerOnce(() => {
                    scene.onChildAdded.unregister(onChildAdded);
                });

                for (const child of scene.children) {
                    initElement(container, container, scene, child);
                }
            }

            const conversationElement = element.querySelector<HTMLDialogElement>('dialog#conversation')!;

            let activeConversation: ((close: boolean) => void) | null = null;
            function initConversation(element: DataElement, conversationId: string) {
                if (activeConversation) {
                    activeConversation(false);
                }

                const conversation = data.conversations[conversationId];
                if (!conversation) {
                    conversationElement.close();
                    return;
                }

                let idx = 0;
                function nextLine(_: Event) {
                    ++idx;
                    showLine();
                }
                function showLine() {
                    const line = conversation[idx];
                    if (!line) {
                        onClose();
                        return;
                    }
                    const spker = conversationElement.querySelector<HTMLSpanElement>('span.speaker')!;
                    spker.textContent = line.speaker ?? '';

                    const txt = conversationElement.querySelector<HTMLSpanElement>('span.text')!;
                    txt.textContent = line.text ?? '';

                    if (line.actions) {
                        executeAll(element, line.actions);
                    }
                }
                showLine();

                const nextButton = conversationElement.querySelector<HTMLButtonElement>('[name="next"]')!;
                nextButton.addEventListener('click', nextLine);
                conversationElement.showModal();

                function onClose() {
                    _onClose(true);
                }
                function _onClose(close?: boolean) {
                    nextButton.removeEventListener('click', nextLine);
                    conversationElement.removeEventListener('close', onClose);
                    if (close !== false) {
                        conversationElement.close();
                    }
                    activeConversation = null;
                }
                activeConversation = _onClose;
                conversationElement.addEventListener('close', onClose);
            }

            element.querySelector('button[name="goToMenu"]')?.addEventListener('click', _ => {
                createMenuState(root);
                cleanUp();
            });
            sceneChanged.register(scene => {
                selectedScene = scene;
                initScene(scene);
            });

            initScene(selectedScene);
        },
        () => {
            window.removeEventListener('keydown', keyStart);
            window.removeEventListener('keyup', keyStop);
        }
    );
}