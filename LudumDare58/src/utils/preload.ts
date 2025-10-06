import { Assets } from "pixi.js";
import type { DataElement, DataGame } from "../model/dataElement";

export async function preload(data: DataGame) {
    const texturesToLoad: string[] = [];
    data.scenes.forEach(scene => {
        const toCheck: DataElement[] = [...scene.children];
        while (toCheck.length > 0) {
            const current = toCheck.shift();
            if (!current) {
                continue;
            }
            toCheck.push(...current.children);

            if (current.states) {
                for (const stateId in current.states) {
                    const state = current.states[stateId];
                    if (state.images) {
                        texturesToLoad.push(...state.images.map(i => i.source));
                    }
                }
            }
        }
    });

    await Assets.load(texturesToLoad);
}