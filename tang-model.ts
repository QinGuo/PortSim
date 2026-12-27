import * as T from "three";
import { createTangShop } from "./tang-shop";
import { createTangProps } from "./tang-props";
import type { TangFilmVariant } from "./tang-variants.ts";

// The street and the close camera instance the same metre-scale meshes.
// Cache only the street model. Closing the film frees its larger GPU buffers.
let streetTemplate: T.Group | undefined;

export function tangModel(lite = false, variant: TangFilmVariant = "nightshift") {
  if (lite && streetTemplate) return streetTemplate.clone(true);
  const model = new T.Group();
  model.name = "AhTangMorning";
  model.add(createTangShop(lite, lite ? "nightshift" : variant), createTangProps(lite));
  model.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.userData.sharedAsset = lite;
      if (lite) {
        o.geometry.userData.sharedAsset = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const mat of mats) {
          mat.userData.sharedAsset = true;
          for (const val of Object.values(mat)) {
            if (val instanceof T.Texture) val.userData.sharedAsset = true;
          }
        }
      }
      o.receiveShadow = true;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      o.castShadow = o.castShadow && (!m.transparent || m.alphaTest > 0);
    }
  });
  if (!lite) return model;
  streetTemplate = model;
  return model.clone(true);
}
