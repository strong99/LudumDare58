export type EventCallback<T> = (args: T) => void;

export class EventChannel<T> {
    private readonly _observers: EventCallback<T>[] = [];
    private readonly _observersOnce: EventCallback<T>[] = [];
    public register(observer: EventCallback<T>) {
        this._observers.push(observer);
    }
    public registerOnce(observer: EventCallback<T>) {
        this._observersOnce.push(observer);
    }
    public unregister(observer: EventCallback<T>) {
        const idx = this._observers.indexOf(observer);
        if (idx >= 0) {
            this._observers.splice(idx, 1);
        }
    }
    public push(t: T) {
        const observersOnce = [...this._observersOnce];
        this._observersOnce.length = 0;

        for (const observer of this._observers) {
            observer(t);
        }

        for (const observer of observersOnce) {
            observer(t);
        }
    }
}