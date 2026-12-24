import { type BufferGeometry, Float32BufferAttribute, type Group, Mesh, MeshMatcapMaterial, type Texture } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Joins all parts of a group into one mesh that keeps their colours, so the TV draws it in one go. */
export function bake(group: Group, matcap: Texture): MeshMatcapMaterial {
  const parts = group.children.filter((o): o is Mesh<BufferGeometry, MeshMatcapMaterial> => o instanceof Mesh);
  const materials = new Set(parts.map((p) => p.material));
  const shapes = parts.map((part) => {
    part.updateMatrix();
    const shape = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    shape.applyMatrix4(part.matrix);
    const { r, g, b } = part.material.color;
    const count = shape.getAttribute("position").count;
    shape.setAttribute("color", new Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
    part.geometry.dispose();
    return shape;
  });
  const material = new MeshMatcapMaterial({ matcap, vertexColors: true });
  group.remove(...parts);
  group.add(new Mesh(mergeGeometries(shapes), material));
  for (const old of [...materials, ...shapes]) old.dispose();
  return material;
}
