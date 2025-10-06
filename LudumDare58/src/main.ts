import { createMenuState } from "./states/menu";
import './main.ts.css';

const root = document.getElementById("app");
if (root instanceof HTMLDivElement == false) {
    throw new Error("Main");
}

createMenuState(root);

function play() {
    const music = document.getElementById('music') as HTMLAudioElement;
    if (music) {
        music.volume = 0.4;
        music.play();
    }
    document.removeEventListener('click', play);
}
document.addEventListener('click', play);