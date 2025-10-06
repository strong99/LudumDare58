type State = {
    name: string;
    element: HTMLDivElement;
    cleanUp: () => void;
};

let observing: Array<{ element: HTMLDivElement, observer: MutationObserver }> = [];
let states: Array<State> = [];

const observer = new MutationObserver((e) => {
    for (const i of e) {
        for (const c of i.removedNodes) {
            const state = states.find(s => s.element == c);
            if (state) {
                state.cleanUp();
                states.splice(states.indexOf(state), 1);
                break;
            }
        }
    }
});

export function setupView(
    name: string,
    innerHtml: string,
    parentContainer: HTMLDivElement,
    onInit?: (name: string, element: HTMLDivElement, cleanUp: () => void) => void,
    onRemove?: () => void
) {
    const body = document.createElement("div");
    body.setAttribute("data-state", name);
    body.innerHTML = innerHtml;

    parentContainer.append(body);

    if (!observing.some(x => x.element == parentContainer)) {
        observer.observe(parentContainer, { childList: true });
    }

    const cleanUp = function () {
        body.remove();

        if (onRemove) {
            onRemove();
        }
    };

    states.push({
        name,
        element: body,
        cleanUp
    });

    if (onInit) {
        onInit(name, body, cleanUp);
    }

    return cleanUp;
}