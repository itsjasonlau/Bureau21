/** Clears the models that are shared by the whole garden. */
import { disposeFarGreens } from "./far-dome";
import { disposeGreenery } from "./greenery";
import { disposeLandmarks } from "./landmarks";
import { disposePlants } from "./plants";

export function disposeModels(): void {
  disposePlants();
  disposeGreenery();
  disposeFarGreens();
  disposeLandmarks();
}
