export type buttonClickedHandler = (element: HTMLButtonElement) => (boolean | void);

export function configureButton(parent: HTMLElement, query: string, onClick: buttonClickedHandler) {
    const button = parent.querySelector(query);

    button?.addEventListener('click', e => onClick(e.target as HTMLButtonElement));
}