import { ConeGeometry, CylinderGeometry, Group, Mesh, MeshMatcapMaterial, type Texture } from "three";

/** An artist's brush, dipped in this colour. */
export function buildBrush(color: string, gold: Texture, clay: Texture): Group {
  const brush = new Group();
  const wood = new Mesh(
    new CylinderGeometry(0.06, 0.035, 1.5, 10),
    new MeshMatcapMaterial({ matcap: clay, color: "#3d6a78" }),
  );
  wood.position.y = 1.15;
  const ring = new Mesh(new CylinderGeometry(0.07, 0.07, 0.22, 10), new MeshMatcapMaterial({ matcap: gold }));
  ring.position.y = 0.36;
  const hair = new Mesh(new ConeGeometry(0.075, 0.3, 10), new MeshMatcapMaterial({ matcap: clay, color }));
  hair.rotation.x = Math.PI;
  hair.position.y = 0.14;
  brush.add(wood, ring, hair);
  brush.rotation.set(0.5, 0, -0.62);
  return brush;
}
