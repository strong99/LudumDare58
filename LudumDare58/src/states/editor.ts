import type { ElementData, ElementStateData, GameData, ImageData, TriggerActionData, TriggerConditionData, TriggerData, Vector2 } from "../model/types";
import { setupView } from "./manager";
import { createMenuState } from "./menu";
import view from "./editor.ts.html?raw";
import { Application, Sprite, Container, Assets, Graphics, Texture } from "pixi.js";
import gameData from "../data.json";
import "./editor.ts.css";
import { DataElement, DataGame, DataParent, DataScene } from "../model/dataElement";
import { EventChannel, type EventCallback } from "../model/eventChannel";
import { preload } from "../utils/preload";

const gameDataKey = 'gameData';

function getData(): GameData {
    if (gameDataKey in localStorage) {
        const loadedGameData = JSON.parse(localStorage[gameDataKey]);
        if (loadedGameData) {
            return loadedGameData as GameData;
        }
    }
    return gameData as GameData;
}

type SceneChange = (scene: DataScene) => void;

function addSceneListItem(container: HTMLDivElement, parent: HTMLElement, gameData: DataGame, scene: DataScene, onSceneChange: SceneChange) {
    const templateSelector = parent.getAttribute("template");
    if (!templateSelector) {
        throw new Error("Template not found for scene list item");
    }

    const template = container.querySelector(templateSelector);
    if (!template || template instanceof HTMLTemplateElement === false) {
        throw new Error(`Template using template selector not found: ${templateSelector}`);
    }

    const listItemElement = template.content.children[0].cloneNode(true) as DocumentFragment;

    const selectElement = listItemElement.querySelector<HTMLElement>('[name="select"]');
    if (!selectElement) {
        console.log(listItemElement);
        throw new Error(`Select element not found in template ${templateSelector}`);
    }
    selectElement.addEventListener('click', _ => {
        onSceneChange(scene);
    });

    selectElement.innerHTML = scene.name;

    const deleteElement = listItemElement.querySelector<HTMLButtonElement>('[name="delete"]');
    if (!deleteElement) {
        throw new Error(`Delete button not found in template ${templateSelector}`);
    }
    deleteElement.addEventListener('click', _ => {
        const deleteScene = container.querySelector<HTMLDialogElement>('dialog#deleteScene');
        if (!deleteScene) {
            throw new Error();
        }
        function onConfirm(_: Event) {
            if (deleteScene!.returnValue === 'submit') {
                gameData.removeScene(scene);
            }
            deleteScene!.removeEventListener('close', onConfirm);
        };
        deleteScene.addEventListener('close', onConfirm);
        deleteScene.showModal();
    });

    function onSceneRemoved(args: { child: DataScene }) {
        if (args.child === scene) {
            parent.removeChild(listItemElement);
            gameData.onSceneRemoved.unregister(onSceneRemoved);
        }
    }
    gameData.onSceneRemoved.register(onSceneRemoved);

    parent.append(listItemElement);
}

function addSceneTreeItem(container: HTMLDivElement, parent: HTMLElement, element: DataElement, elementChanged: EventChannel<DataElement>, sceneChangeCleanUpEvents: (() => void)[]) {
    const templateSelector = parent.getAttribute("template");
    if (!templateSelector) {
        throw new Error("Template not found for scene list item");
    }

    const template = container.querySelector(templateSelector);
    if (!template || template instanceof HTMLTemplateElement === false) {
        throw new Error(`Template using template selector not found: ${templateSelector}`);
    }

    const treeItemElement = template.content.children[0].cloneNode(true) as DocumentFragment;

    const nameElement = treeItemElement.querySelector<HTMLInputElement>('[name="name"]');
    if (!nameElement) {
        console.log(treeItemElement);
        throw new Error(`Name element not found in template ${templateSelector}`);
    }

    const selectElement = treeItemElement.querySelector<HTMLElement>('[name="select"]');
    if (!selectElement) {
        console.log(treeItemElement);
        throw new Error(`Select element not found in template ${templateSelector}`);
    }
    selectElement.addEventListener('click', _ => {
        elementChanged.push(element);
    });

    nameElement.value = element.name ?? '';
    nameElement.addEventListener('change', _ => element.name = nameElement.value)

    const deleteElement = treeItemElement.querySelector<HTMLButtonElement>('[name="delete"]');
    if (!deleteElement) {
        throw new Error(`Delete button not found in template ${templateSelector}`);
    }
    deleteElement.addEventListener('click', _ => {
        const deleteScene = container.querySelector<HTMLDialogElement>('dialog#deleteScene');
        if (!deleteScene) {
            throw new Error();
        }
        function onConfirm(_: Event) {
            if (deleteScene!.returnValue === 'submit') {
                element.remove();
            }
            deleteScene!.removeEventListener('close', onConfirm);
        };
        deleteScene.addEventListener('close', onConfirm);
        deleteScene.showModal();
    });
    function cleanUp() {
        parent.removeChild(treeItemElement);
        element.onRemoved.unregister(onRemoved);
        element.onMoved.unregister(onMoved);
        element.onPropertyChanged.unregister(onProperty);
    }
    function onMoved(args: { child: DataElement, index: number }) {
        parent.removeChild(treeItemElement);

        const beforeChild = parent.children[args.index];
        if (beforeChild) {
            beforeChild.before(treeItemElement);
        }
        else {
            parent.appendChild(treeItemElement);
        }
    }
    function onProperty(args: { element: DataParent, property: string }) {
        if (args.property === 'name') {
            nameElement!.value = element.name ?? '';
        }
    }
    function onRemoved(args: { child: DataElement }) {
        if (args.child === element) {
            cleanUp();
        }
    }
    element.onRemoved.register(onRemoved);
    element.onMoved.register(onMoved);
    element.onPropertyChanged.register(onProperty);

    sceneChangeCleanUpEvents.push(cleanUp);

    parent.append(treeItemElement);
}

export function createEditorState(root: HTMLDivElement): () => void {
    return setupView(
        "editorState",
        view,
        root,
        async (_, element, cleanUp) => {
            const canvasContainer = element.querySelector<HTMLElement>('#canvas')!;
            const app = new Application();
            await app.init({
                background: '#11bb00',
                resizeTo: canvasContainer
            });
            canvasContainer.appendChild(app.canvas);
            setTimeout(() => app.resize(), 1000);

            const sceneList = element.querySelector<HTMLElement>('#scenes');
            if (sceneList instanceof HTMLElement === false) {
                throw new Error('scene list of wrong type or not found');
            }

            const sceneTree = element.querySelector<HTMLElement>('#sceneTree');
            if (sceneTree instanceof HTMLElement === false) {
                throw new Error('scene tree of wrong type or not found');
            }

            element.querySelector('button[name="goToMenu"]')?.addEventListener('click', _ => {
                createMenuState(root);
                cleanUp();
            });

            element.querySelector('button[name="save"]')?.addEventListener('click', _ => {
                localStorage[gameDataKey] = JSON.stringify(data.serialize());
            });

            element.querySelector('button[name="reset"]')?.addEventListener('click', _ => {
                const dialog = element.querySelector<HTMLDialogElement>('#resetGame');
                if (!dialog) {
                    throw new DOMException("Dialog for resetting to game defaults not found");
                }
                dialog.showModal();
            });

            element.querySelector('button[name="clip"]')?.addEventListener('click', _ => {
                navigator.clipboard.writeText(JSON.stringify(data.serialize()));
            });

            element.querySelector('button[name="image"]')?.addEventListener('click', _ => {
                const dialog = element.querySelector<HTMLDialogElement>('#addImage');
                if (!dialog) {
                    throw new DOMException("Dialog for adding images not found");
                }
                dialog.showModal();
            });

            element.querySelector('button[name="layer"]')?.addEventListener('click', _ => {
                const newElement: ElementData = {
                    position: { x: 500, y: 500 }
                };
                selectedScene.addChild(newElement);
            });

            element.querySelector('button[name="createScene"]')?.addEventListener('click', _ => {
                const dialog = element.querySelector<HTMLDialogElement>('#addScene');
                if (!dialog) {
                    throw new DOMException("Dialog for adding scenes not found");
                }
                dialog.showModal();
            });

            element.querySelector('dialog#addImage')?.addEventListener('close', args => {
                if (args.currentTarget instanceof HTMLDialogElement === false) {
                    return;
                }
                const imagePathElement = args.currentTarget.querySelector<HTMLInputElement>('[name="imagePath"]');
                if (!imagePathElement?.value) {
                    return;
                }

                selectedScene.addChild({
                    position: { x: 500, y: 500 },
                    states: {
                        'default': {
                            images: [
                                {
                                    source: imagePathElement.value,
                                    origin: { x: 0.5, y: 0.5 }
                                }
                            ]
                        }
                    }
                });
            });

            element.querySelector('dialog#addScene')?.addEventListener('close', args => {
                if (args.currentTarget instanceof HTMLDialogElement === false) {
                    return;
                }
                if (args.currentTarget.returnValue !== 'submit') {
                    return;
                }
                const nameElement = args.currentTarget.querySelector<HTMLInputElement>('[name="name"]');
                if (!nameElement?.value) {
                    return;
                }

                data.addScene({
                    name: nameElement.value,
                    dimension: { x: 0, y: 0, width: 1280, height: 720 },
                    elements: []
                });
            });

            element.querySelector('dialog#resetGame')?.addEventListener('close', args => {
                if (args.currentTarget instanceof HTMLDialogElement === false) {
                    return;
                }
                if (args.currentTarget.returnValue !== 'submit') {
                    return;
                }
                delete localStorage[gameDataKey];
                createEditorState(root);
                cleanUp();
            });
            element.addEventListener('mousedown', args => {
                if (args.button === 1) {
                    StartCanvasDrag({ x: args.pageX, y: args.pageY });
                }
            });

            const data = new DataGame(getData());

            await preload(data);

            const elementChanged = new EventChannel<DataElement>();

            const sceneChanged = new EventChannel<DataScene>();
            const sceneChangeCleanUpEvents: (() => void)[] = [];

            let activeTool: null | (() => void) = null;
            let selectedScene: DataScene = data.scenes[0];
            function setTool(tool: (() => void) | null) {
                if (activeTool) {
                    activeTool();
                }
                activeTool = tool;
            }
            function swapElementBack(_: Container, element: DataElement): Boolean {
                return selectedScene.moveChild(element, -1);
            }
            function swapElementFront(_: Container, element: DataElement): Boolean {
                return selectedScene.moveChild(element, 1);
            }
            function StartEdit(mouseCoordinates: Vector2, graphic: Container, element: DataElement) {
                elementChanged.push(element);
                const dragCleanUp = StartDrag(mouseCoordinates, graphic, element);
                function reOrderKey(args: KeyboardEvent) {
                    if (args.key === '[') {
                        if (swapElementBack(graphic, element)) {
                            args.preventDefault();
                            args.stopImmediatePropagation();
                        }
                    }
                    else if (args.key === ']') {
                        if (swapElementFront(graphic, element)) {
                            args.preventDefault();
                            args.stopImmediatePropagation();
                        }

                        args.preventDefault();
                        args.stopImmediatePropagation();
                    }
                    else if (args.key === 'Delete') {
                        selectedScene.removeChild(element);
                        args.preventDefault();
                        args.stopImmediatePropagation();
                        cleanUp();
                    }
                }
                function cleanUp() {
                    dragCleanUp();
                    window.removeEventListener('keydown', reOrderKey);
                }
                window.addEventListener('keydown', reOrderKey);
                return cleanUp;
            }
            function StartDrag(mouseCoordinates: Vector2, graphic: Container, element: DataElement) {
                const originalPosition: Vector2 = { ...element.position };
                function pointerMove(args: MouseEvent) {
                    const newMouseCoordinates: Vector2 = { x: args.pageX, y: args.pageY };
                    element.position = {
                        x: element.position.x + newMouseCoordinates.x - mouseCoordinates.x,
                        y: element.position.y + newMouseCoordinates.y - mouseCoordinates.y
                    };
                    mouseCoordinates = newMouseCoordinates;
                }
                function cancelKey(args: KeyboardEvent) {
                    console.log(args.key);
                    if (args.key == 'Escape') {
                        reset();
                        args.preventDefault();
                        args.stopImmediatePropagation();
                    }
                }

                const body = document.body;
                function cleanUp() {
                    window.removeEventListener('keydown', cancelKey);
                    body.removeEventListener('pointermove', pointerMove);
                    body.removeEventListener('pointerup', cleanUp);
                    body.removeEventListener('pointerleave', cleanUp);
                    body.removeEventListener('pointercancel', cleanUp);
                };
                function reset() {
                    graphic.position.x = element.position.x = originalPosition.x;
                    graphic.position.y = element.position.y = originalPosition.y;
                    cleanUp();
                }

                window.addEventListener('keydown', cancelKey);
                body.addEventListener('pointermove', pointerMove);
                body.addEventListener('pointerup', cleanUp);
                body.addEventListener('pointerleave', cleanUp);
                body.addEventListener('pointercancel', cleanUp);

                return cleanUp;
            }
            function StartCanvasDrag(mouseCoordinates: Vector2) {
                function cleanUp() {
                    element.removeEventListener('mousemove', onMouseMove);
                    element.removeEventListener('mouseleave', onMoveReset);
                    element.removeEventListener('mouseup', onMoveReset);
                };

                function onMoveReset(args: MouseEvent) {
                    if (args.button !== 1) {
                        return;
                    }

                    cleanUp();
                }
                function onMouseMove(args: MouseEvent) {
                    const newMouseCoordinates = { x: args.pageX, y: args.pageY };
                    const diffX = newMouseCoordinates.x - mouseCoordinates.x;
                    const diffY = newMouseCoordinates.y - mouseCoordinates.y;
                    mouseCoordinates = newMouseCoordinates;

                    app.stage.position.x += diffX;
                    app.stage.position.y += diffY;
                };
                element.addEventListener('mousemove', onMouseMove);
                element.addEventListener('mouseleave', onMoveReset);
                element.addEventListener('mouseup', onMoveReset);

                return cleanUp;
            }
            function sceneChange(scene: DataScene) {
                selectedScene = scene;

                sceneChangeCleanUpEvents.map(x => x());
                sceneChangeCleanUpEvents.length = 0;

                initScene(selectedScene);
                sceneChanged?.push(selectedScene);
            }
            function initElement(_: Container, parent: Container, __: DataScene, element: DataElement) {
                let newGraphic: Container;
                if (!element.states) {
                    const container = new Container();
                    newGraphic = container;
                }
                else {
                    const stateKey = element.state ?? Object.keys(element.states)[0];
                    const state = element.states[stateKey];
                    if (!state || !state.images || state.images.length === 0) {
                        return;
                    }
                    const keyframe = state.images[0];
                    const texturePath = keyframe.source;

                    const sprite = new Sprite();
                    Assets.load(texturePath).then(texture => sprite.texture = texture);
                    sprite.interactive = true;
                    sprite.interactiveChildren = true;
                    sprite.scale.set(element.scale.x, element.scale.y);
                    sprite.anchor.set(keyframe.origin.x, keyframe.origin.y);
                    sprite.rotation = element.rotation;
                    sprite.onpointerdown = args => {
                        if (args.button === 0) {
                            setTool(StartEdit({ x: args.pageX, y: args.pageY }, sprite, element));
                        }
                    }
                    newGraphic = sprite;
                }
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
                        if (element.states && element.state && element.state in element.states) {
                            const state = element.states[element.state]!;
                            state.images ??= [];
                            const keyframe = state.images[0];
                            newGraphic.anchor.set(
                                keyframe.origin.x,
                                keyframe.origin.y
                            );
                            newGraphic.texture = Texture.from(keyframe.source);
                        }
                    }
                };
                sceneChangeCleanUpEvents.push(() => {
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

                const container = new Container();
                container.name = 'root';
                app.stage.addChild(container);

                const border = new Graphics();
                border.rect(scene.dimension.x, scene.dimension.y, scene.dimension.width, scene.dimension.height);
                border.stroke();
                border.name = 'border';
                app.stage.addChild(border);

                const border2 = new Graphics();
                border2.rect(scene.dimension.x + 1, scene.dimension.y + 1, scene.dimension.width, scene.dimension.height);
                border2.stroke(0x000000);
                border2.name = 'border';
                app.stage.addChild(border2);

                const onChildAdded: EventCallback<{ parent: DataParent; child: DataElement }> = args => {
                    if (args.parent != scene) {
                        return;
                    }
                    addSceneTreeItem(element, sceneTree!, args.child, elementChanged, sceneChangeCleanUpEvents);
                    initElement(container, container, scene, args.child);
                };
                scene.onChildAdded.register(onChildAdded);

                sceneChangeCleanUpEvents.push(() => {
                    scene.onChildAdded.unregister(onChildAdded);
                });

                for (const child of scene.children) {
                    addSceneTreeItem(element, sceneTree!, child, elementChanged, sceneChangeCleanUpEvents);
                    initElement(container, container, scene, child);
                }
            }

            const editPanel = element.querySelector('div#edit')!;
            elementChanged.register(args => {
                initElementEditor(args);
            });
            function initElementEditor(element?: DataElement|null) {
                editPanel.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('input, select, textara').forEach((c) => {
                    c.disabled = !element;
                });
                if (!element) {
                    return;
                }

                const nameElement = editPanel.querySelector<HTMLInputElement>('[data-property="name"] input')!;
                const positionXElement = editPanel.querySelector<HTMLInputElement>('[data-property="position"] input[name="x"]')!;
                const positionYElement = editPanel.querySelector<HTMLInputElement>('[data-property="position"] input[name="y"]')!;
                const scaleXElement = editPanel.querySelector<HTMLInputElement>('[data-property="scale"] input[name="x"]')!;
                const scaleYElement = editPanel.querySelector<HTMLInputElement>('[data-property="scale"] input[name="y"]')!;
                const rotationElement = editPanel.querySelector<HTMLInputElement>('[data-property="rotation"] input')!;
                const stateElement = editPanel.querySelector<HTMLInputElement>('[data-property="state"] input')!;
                const visibleElement = editPanel.querySelector<HTMLInputElement>('[data-property="visible"] input')!;

                nameElement.value = element.name?.toString() ?? '';
                positionXElement.value = (element.position ? element.position.x : 0).toString();
                positionYElement.value = (element.position ? element.position.y : 0).toString();
                scaleXElement.value = (element.scale ? element.scale.x : 0).toString();
                scaleYElement.value = (element.scale ? element.scale.y : 0).toString();
                rotationElement.value = ((element.rotation ?? 0) / Math.PI * 180).toString();
                stateElement.value = element.state ?? '';
                visibleElement.checked = element.visible;

                function propertyChanged(args: { element: DataParent; property: string }) {
                    if (args.property === 'name') {
                        nameElement.value = element!.name ?? '';
                    }
                    else if (args.property === 'position') {
                        positionXElement.value = (element!.position ? element!.position.x : 0).toString();
                        positionYElement.value = (element!.position ? element!.position.y : 0).toString();
                    }
                }
                element.onPropertyChanged.register(propertyChanged);

                function updateName() {
                    element!.name = nameElement.value;
                }
                function updatePosition() {
                    element!.position = {
                        x: parseFloat(positionXElement.value),
                        y: parseFloat(positionYElement.value)
                    };
                }
                function updateScale() {
                    element!.scale = {
                        x: parseFloat(scaleXElement.value),
                        y: parseFloat(scaleYElement.value)
                    };
                }
                function updateRotation() {
                    element!.rotation = parseFloat(rotationElement.value) * Math.PI / 180;
                }
                function updateState() {
                    element!.state = stateElement.value
                }
                function updateVisible() {
                    element!.visible = visibleElement.checked;
                }

                nameElement.addEventListener('change', updateName);
                positionXElement.addEventListener('change', updatePosition);
                positionYElement.addEventListener('change', updatePosition);
                scaleXElement.addEventListener('change', updateScale);
                scaleYElement.addEventListener('change', updateScale);
                rotationElement.addEventListener('change', updateRotation);
                stateElement.addEventListener('change', updateState);
                visibleElement.addEventListener('click', updateVisible);

                elementChanged.registerOnce(_ => {
                    element.onPropertyChanged.unregister(propertyChanged);
                    nameElement.removeEventListener('change', updateName);
                    positionXElement.removeEventListener('change', updatePosition);
                    positionYElement.removeEventListener('change', updatePosition);
                    scaleXElement.removeEventListener('change', updateScale);
                    scaleYElement.removeEventListener('change', updateScale);
                    rotationElement.removeEventListener('change', updateRotation);
                    stateElement.removeEventListener('change', updateState);
                    visibleElement.removeEventListener('click', updateVisible);
                });
                initStateEditor(element);
                initTriggerEditor(element);
            }
            function initStateEditor(element: DataElement) {
                const statesHtmlUlElement = editPanel.querySelector<HTMLUListElement>('#states')!;
                while (statesHtmlUlElement.lastElementChild) {
                    statesHtmlUlElement.removeChild(statesHtmlUlElement.lastElementChild);
                }

                for (const stateKey in element.states) {
                    const state = element.states[stateKey];
                    initStateItem(statesHtmlUlElement, stateKey, state, newKey => {
                        if (element.states) {
                            element.renameState(newKey, stateKey);
                        }
                    }, () => {
                        element.deleteState(stateKey);
                    });
                }
                function addState() {
                    const newStateKey = 'newKey';
                    const newState = {
                        audio: '',
                        intervalMs: 2500,
                        images: []
                    };
                    element.addState(newStateKey, newState);
                    initStateItem(statesHtmlUlElement, newStateKey, newState, newKey => {
                        if (element.states) {
                            element.renameState(newKey, newStateKey);
                        }
                    }, () => {
                        element.deleteState(newStateKey);
                    });
                }
                const addStateButton = editPanel.querySelector<HTMLUListElement>('button[name="addState"]')!;
                addStateButton.addEventListener('click', addState);
                elementChanged.registerOnce(() => {
                    addStateButton.removeEventListener('click', addState);
                });
            }
            function initStateItem(container: HTMLUListElement, stateKey: string, state: ElementStateData, stateKeyChanged: (newKey: string) => void, deleteCallback: ()=>void) {
                const templateKey = container.getAttribute("data-template")!;
                const template = element.querySelector<HTMLTemplateElement>(templateKey)!;

                for (var child of template.content.childNodes) {
                    if (child instanceof Text && !child.textContent.trim().replace('\n', '')) {
                        child.remove();
                    }
                }

                const newInstance = template?.content.cloneNode(true) as DocumentFragment;
                const children = [...newInstance.children];
                for (const child of children) {
                    function updateKey(args: Event) {
                        if (args.currentTarget instanceof HTMLInputElement === false) {
                            return;
                        }
                        stateKeyChanged(args.currentTarget.value);
                    }
                    function updateInterval(args: Event) {
                        if (args.currentTarget instanceof HTMLInputElement === false) {
                            return;
                        }
                        state.intervalMs = parseFloat(args.currentTarget.value);
                    }
                    function updateAudio(args: Event) {
                        if (args.currentTarget instanceof HTMLInputElement === false) {
                            return;
                        }
                        state.audio = args.currentTarget.value ?? '';
                    }

                    const nameElement = child.querySelector<HTMLInputElement>('[name="name"]');
                    if (nameElement) {
                        nameElement.value = stateKey;
                        nameElement.addEventListener('change', updateKey);
                    }

                    const intervalElement = child.querySelector<HTMLInputElement>('[name="intervalMs"]');
                    if (intervalElement) {
                        intervalElement.value = state.intervalMs?.toString() ?? '';
                        intervalElement.addEventListener('change', updateInterval);
                    }

                    const audioElement = child.querySelector<HTMLInputElement>('[name="audio"]');
                    if (audioElement) {
                        audioElement.value = stateKey;
                        audioElement.addEventListener('change', updateAudio);
                    }

                    const imageElement = child.querySelector<HTMLUListElement>('ul.images')!;
                    const imageTemplateKey = imageElement.getAttribute('data-template')!;
                    const imageTemplate = element.querySelector<HTMLTemplateElement>(imageTemplateKey)!;
                    state.images ??= [];
                    for (const imageData of state.images) {
                        initStateImage(imageElement, imageTemplate, imageData, () => {
                            const idx = state.images?.indexOf(imageData) ?? -1;
                            if (state.images && idx >= 0) {
                                state.images.splice(idx);
                            }
                        });
                    }

                    function deleteItem() {
                        for (const child of children) {
                            child.remove();
                        }
                        deleteCallback();
                    }
                    const deleteElement = child.querySelector<HTMLButtonElement>('[name="delete"]');
                    deleteElement?.addEventListener('click', deleteItem);

                    function addImageToState() {
                        const imageData = {
                            source: '',
                            origin: { x: 0.5, y: 0.5 }
                        };
                        state.images?.push(imageData);
                        initStateImage(imageElement, imageTemplate, imageData, () => {
                            const idx = state.images?.indexOf(imageData) ?? -1;
                            if (state.images && idx >= 0) {
                                state.images.splice(idx);
                            }
                        });
                    }

                    const addImageElement = child.querySelector<HTMLUListElement>('button[name="addImage"]')!;
                    addImageElement.addEventListener('click', addImageToState);

                    elementChanged.registerOnce(() => {
                        nameElement?.removeEventListener('change', updateKey);
                        intervalElement?.removeEventListener('change', updateInterval);
                        audioElement?.removeEventListener('change', updateAudio);
                        addImageElement?.removeEventListener('click', addImageToState);
                    });
                }

                container.appendChild(newInstance);
            }
            function initStateImage(imageElement: HTMLElement, imageTemplate: HTMLTemplateElement, imageData: ImageData, deleteCallback: ()=>void) {
                const newInstance = imageTemplate.content.cloneNode(true) as DocumentFragment;

                const children = [...newInstance.children];
                for (const newInstanceChild of newInstance.children) {
                    const deleteElement = newInstanceChild.querySelector<HTMLButtonElement>('[name="delete"]')!;
                    const sourceElement = newInstanceChild.querySelector<HTMLInputElement>('[name="source"]')!;
                    const originElementX = newInstanceChild.querySelector<HTMLInputElement>('[data-property="origin"] input[name="x"]')!;
                    const originElementY = newInstanceChild.querySelector<HTMLInputElement>('[data-property="origin"] input[name="y"]')!;

                    function deleteItem() {
                        for (const i of children) {
                            imageElement.removeChild(i);
                        }
                        deleteCallback();
                    }
                    deleteElement.addEventListener('click', deleteItem);

                    sourceElement.value = imageData.source;
                    originElementX.value = imageData.origin.x.toString();
                    originElementY.value = imageData.origin.y.toString();

                    function updateImage() {
                        imageData.source = sourceElement.value;
                    }
                    function updateOrigin() {
                        imageData.origin = {
                            x: parseFloat(originElementX.value),
                            y: parseFloat(originElementY.value)
                        };
                    }

                    sourceElement.addEventListener('change', updateImage);
                    originElementX.addEventListener('change', updateOrigin);
                    originElementY.addEventListener('change', updateOrigin);

                    elementChanged.registerOnce(() => {
                        sourceElement.removeEventListener('change', updateImage);
                        originElementX.removeEventListener('change', updateOrigin);
                        originElementY.removeEventListener('change', updateOrigin);
                        deleteElement.removeEventListener('click', deleteItem);
                    });
                }

                imageElement.appendChild(newInstance);
            }
            function initTriggerEditor(element: DataElement) {
                const triggersHtmlUlElement = editPanel.querySelector<HTMLUListElement>('#triggers')!;
                while (triggersHtmlUlElement.lastElementChild) {
                    triggersHtmlUlElement.removeChild(triggersHtmlUlElement.lastElementChild);
                }

                for (const trigger of element.triggers) {
                    initTriggerItem(triggersHtmlUlElement, trigger, () => {
                        element.deleteTrigger(trigger);
                    });
                }
                function addTrigger() {
                    const newTrigger: TriggerData = {
                        on: [{
                            type: 'hover'
                        }],
                        then: [{
                            type: 'state',
                            value: 'active'
                        }]
                    };
                    element.addTrigger(newTrigger);
                    initTriggerItem(triggersHtmlUlElement, newTrigger, () => {
                        element.deleteTrigger(newTrigger);
                    });
                }
                const addTriggerButton = editPanel.querySelector<HTMLUListElement>('button[name="addTrigger"]')!;
                addTriggerButton.addEventListener('click', addTrigger);
                elementChanged.registerOnce(() => {
                    addTriggerButton.removeEventListener('click', addTrigger);
                });
            }
            function initTriggerItem(container: HTMLUListElement, trigger: TriggerData, deleteCallback: () => void) {
                const templateKey = container.getAttribute("data-template")!;
                const template = element.querySelector<HTMLTemplateElement>(templateKey)!;

                for (var child of template.content.childNodes) {
                    if (child instanceof Text && !child.textContent.trim().replace('\n', '')) {
                        child.remove();
                    }
                }

                const newInstance = template?.content.cloneNode(true) as DocumentFragment;
                const children = [...newInstance.children];
                for (const child of children) {
                    const deleteElement = child.querySelector<HTMLSelectElement>('[name="delete"]');
                    function _deleteCallback() {
                        for (const c of children) {
                            c.remove();
                        }
                        _deleteCallback();
                        deleteCallback();
                        cleanUp();
                    }
                    deleteElement?.addEventListener('click', _deleteCallback);

                    ///////////////////////////////////////////////////////////////////////
                    const onElement = child.querySelector<HTMLUListElement>('.conditions')!;
                    for (const condition of trigger.on) {
                        initTriggerConditionItem(onElement, condition, () => {
                            const idx = trigger.on.indexOf(condition);
                            trigger.on.splice(idx, 1);
                        });
                    }
                    function addCondition() {
                        const newCondition: TriggerConditionData = {
                            type: 'click'
                        };
                        trigger.on.push(newCondition);
                        initTriggerConditionItem(onElement, newCondition, () => {
                            const idx = trigger.on.indexOf(newCondition);
                            trigger.then.splice(idx, 1);
                        });
                    }
                    const addConditionButton = child.querySelector<HTMLUListElement>('button[name="addCondition"]')!;
                    addConditionButton.addEventListener('click', addCondition);

                    ///////////////////////////////////////////////////////////////////////
                    const thenElement = child.querySelector<HTMLUListElement>('.actions')!;
                    for (const action of trigger.then) {
                        initTriggerActionItem(thenElement, action, () => {
                            const idx = trigger.then.indexOf(action);
                            trigger.then.splice(idx, 1);
                        });
                    }
                    function addAction() {
                        const newAction: TriggerActionData = {
                            type: 'state',
                            value: 'default'
                        };
                        trigger.then.push(newAction);
                        initTriggerActionItem(thenElement, newAction, () => {
                            const idx = trigger.then.indexOf(newAction);
                            trigger.then.splice(idx, 1);
                        });
                    }
                    const addActionButton = child.querySelector<HTMLUListElement>('button[name="addAction"]')!;
                    addActionButton.addEventListener('click', addAction);

                    function cleanUp() {
                        addConditionButton.removeEventListener('click', addCondition);
                        addActionButton.removeEventListener('click', addAction);
                        deleteElement?.addEventListener('click', _deleteCallback);
                    }
                    elementChanged.registerOnce(cleanUp);
                }

                container.appendChild(newInstance);
            }
            function initTriggerConditionItem(container: HTMLUListElement, condition: TriggerConditionData, deleteCallback: () => void) {
                const templateKey = container.getAttribute("data-template")!;
                const template = element.querySelector<HTMLTemplateElement>(templateKey)!;

                for (var child of template.content.childNodes) {
                    if (child instanceof Text && !child.textContent.trim().replace('\n', '')) {
                        child.remove();
                    }
                }

                const newInstance = template?.content.cloneNode(true) as DocumentFragment;
                const children = [...newInstance.children];
                for (const child of children) {
                    const deleteElement = child.querySelector<HTMLSelectElement>('[name="delete"]');
                    deleteElement?.addEventListener('click', _ => {
                        for (const c of children) {
                            c.remove();
                        }
                        deleteCallback();
                    });

                    const keyUses = ['event', 'isSet', 'notSet'];
                    const valueUses = ['collected', 'notCollected', 'isSet'];
                    function updateKey(args: Event) {
                        if (args.currentTarget instanceof HTMLInputElement === false) {
                            throw new Error();
                        }
                        (condition as any).key = args.currentTarget.value;
                    }
                    const keyElement = child.querySelector<HTMLInputElement>('[name="key"]');
                    keyElement?.addEventListener('change', updateKey);
                    keyElement!.parentElement!.style.display = keyUses.includes(condition.type) ? '' : 'none';
                    keyElement!.value = (condition as any).key ?? '';

                    function updateValue(args: Event) {
                        if (args.currentTarget instanceof HTMLInputElement === false) {
                            throw new Error();
                        }
                        (condition as any).value = args.currentTarget.value;
                    }
                    const valueElement = child.querySelector<HTMLInputElement>('[name="value"]');
                    valueElement?.addEventListener('change', updateValue);
                    valueElement!.parentElement!.style.display = valueUses.includes(condition.type) ? '' : 'none';
                    valueElement!.value = (condition as any).value ?? '';

                    function updateType(args: Event) {
                        if (args.currentTarget instanceof HTMLSelectElement === false) {
                            throw new Error();
                        }
                        condition.type = args.currentTarget.value as any;

                        if (!keyUses.includes(condition.type)) {
                            delete (condition as any).key;
                        }

                        if (!valueUses.includes(condition.type)) {
                            delete (condition as any).value;
                        }

                        keyElement!.parentElement!.style.display = keyUses.includes(condition.type) ? '' : 'none';
                        valueElement!.parentElement!.style.display = valueUses.includes(condition.type) ? '' : 'none';
                    }
                    const typeElement = child.querySelector<HTMLSelectElement>('[name="type"]');
                    typeElement?.addEventListener('change', updateType);
                    typeElement!.value = condition.type;

                    function cleanUp() {
                        typeElement?.removeEventListener('change', updateType);
                        keyElement?.removeEventListener('change', updateKey);
                        valueElement?.removeEventListener('change', updateValue);
                    }
                    elementChanged.registerOnce(cleanUp);
                }

                container.appendChild(newInstance);
            }
            function initTriggerActionItem(container: HTMLUListElement, action: TriggerActionData, deleteCallback: () => void) {
                const templateKey = container.getAttribute("data-template")!;
                const template = element.querySelector<HTMLTemplateElement>(templateKey)!;

                for (var child of template.content.childNodes) {
                    if (child instanceof Text && !child.textContent.trim().replace('\n', '')) {
                        child.remove();
                    }
                }

                const newInstance = template?.content.cloneNode(true) as DocumentFragment;
                const children = [...newInstance.children];
                for (const child of children) {
                    const deleteElement = child.querySelector<HTMLSelectElement>('[name="delete"]');
                    deleteElement?.addEventListener('click', _ => {
                        for (const c of children) {
                            c.remove();
                        }
                        deleteCallback();
                    });

                    const keyUses = ['set', 'unset'];
                    const valueUses = ['collect', 'conversation', 'state', 'set', 'event', 'scene'];
                    function updateKey(args: Event) {
                        if (args.currentTarget instanceof HTMLInputElement === false) {
                            throw new Error();
                        }
                        (action as any).key = args.currentTarget.value;
                    }
                    const keyElement = child.querySelector<HTMLInputElement>('[name="key"]');
                    keyElement?.addEventListener('change', updateKey);
                    keyElement!.parentElement!.style.display = keyUses.includes(action.type) ? '' : 'none';
                    keyElement!.value = (action as any).key ?? '';

                    function updateValue(args: Event) {
                        if (args.currentTarget instanceof HTMLInputElement === false) {
                            throw new Error();
                        }
                        (action as any).value = args.currentTarget.value;
                    }
                    const valueElement = child.querySelector<HTMLInputElement>('[name="value"]');
                    valueElement?.addEventListener('change', updateValue);
                    valueElement!.parentElement!.style.display = valueUses.includes(action.type) ? '' : 'none';
                    valueElement!.value = (action as any).value ?? '';

                    function updateType(args: Event) {
                        if (args.currentTarget instanceof HTMLSelectElement === false) {
                            throw new Error();
                        }
                        action.type = args.currentTarget.value as any;

                        if (!keyUses.includes(action.type)) {
                            delete (action as any).key;
                        }

                        if (!valueUses.includes(action.type)) {
                            delete (action as any).value;
                        }

                        keyElement!.parentElement!.style.display = keyUses.includes(action.type) ? '' : 'none';
                        valueElement!.parentElement!.style.display = valueUses.includes(action.type) ? '' : 'none';
                    }
                    const typeElement = child.querySelector<HTMLSelectElement>('[name="type"]');
                    typeElement?.addEventListener('change', updateType);
                    typeElement!.value = action.type;

                    function cleanUp() {
                        typeElement?.removeEventListener('change', updateType);
                        keyElement?.removeEventListener('change', updateKey);
                        valueElement?.removeEventListener('change', updateValue);
                    }
                    elementChanged.registerOnce(cleanUp);
                }

                container.appendChild(newInstance);
            }

            initElementEditor();

            for (const scene of data.scenes) {
                addSceneListItem(element, sceneList!, data, scene, sceneChange);
            }
            data.onSceneAdded.register(args => {
                addSceneListItem(element, sceneList, data, args.child, initScene);
            });

            if (selectedScene) {
                initScene(selectedScene);
            }
        },
        () => console.log("removed editor state")
    );
}