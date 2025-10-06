import { createEditorState } from "./editor";
import { setupView } from "./manager";
import view from './menu.ts.html?raw';
import { createPlayState } from "./play";
import { configureButton } from "./utils";
import './menu.ts.css';

export function createMenuState(root: HTMLDivElement): () => void {
    return setupView(
        "menuState",
        view,
        root,
        (_, element, cleanUp) => {
            configureButton(element, 'button[name="play"]', _ => {
                createPlayState(root);
                cleanUp();
            });

            configureButton(element, 'button[name="editor"]', _ => {
                createEditorState(root);
                cleanUp();
            });

            const editorElement = element.querySelector('button[name="editor"]');
            if (editorElement) {
                try {
                    localStorage['test'] = "123";
                }
                catch {
                    editorElement.remove();
                }
            }
        }
    );
}