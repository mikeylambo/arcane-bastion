import "./ui/styles.css";
import { App } from "./game/App";
import { installDev } from "./dev/devHooks";

const app = new App();
installDev(app);
void app.boot(document.getElementById("game-canvas") as HTMLCanvasElement, document.getElementById("ui")!);
