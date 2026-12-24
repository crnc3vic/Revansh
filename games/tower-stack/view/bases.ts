import { type BufferGeometry, Group, Mesh, MeshStandardMaterial, TorusGeometry } from "three";
import type { Body } from "../sim/physics.ts";
import { RULES } from "../sim/rules.ts";
import { DECK, type SiteId } from "../sim/sites.ts";
import { BRASS, block, CREAM, disc, INK, merge, tint } from "./shapes.ts";

const WOOD = "#9a5f3c";
const WOOD_DARK = "#74432b";
const IRON = "#3c3a49";
const DEEP = 3;

interface Part {
  /** Moves and tilts with the base. */
  deck: Mesh;
  /** Moves with the base, but never tilts. */
  frame: Mesh;
  wheels: { mesh: Mesh; x: number }[];
}

/** What the tower stands on. Built again for each round. */
export class Bases {
  readonly group = new Group();
  private readonly paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05 });
  private parts: Part[] = [];

  build(site: SiteId, bases: readonly Body[]): void {
    this.clear();
    this.parts = bases.map((base) => {
      const half = Math.max(...base.corners.map(([x]) => x));
      const part: Part = { deck: this.mesh(deck(half, site)), frame: this.mesh(frame(half, site)), wheels: [] };
      if (site !== "scales") {
        const r = site === "shunter" ? 0.72 : 0.58;
        const spots = half > 3 ? [-half + 1.1, half - 1.1] : [-half + 0.8, half - 0.8];
        for (const x of spots) part.wheels.push({ mesh: this.mesh(wheel(r)), x });
      }
      this.group.add(part.deck, part.frame, ...part.wheels.map((w) => w.mesh));
      return part;
    });
  }

  update(bases: readonly Readonly<Body>[], ahead: number): void {
    this.parts.forEach(({ deck, frame, wheels }, i) => {
      const base = bases[i];
      if (!base) return;
      const x = base.x + base.vx * ahead;
      deck.position.set(x, base.y, 0);
      deck.rotation.z = base.angle + base.spin * ahead;
      frame.position.set(x, 0, 0);
      for (const w of wheels) {
        const r = 0.6;
        w.mesh.position.set(x + w.x, RULES.floor + r + 0.02, DEEP / 2 - 0.1);
        w.mesh.rotation.z = -x / r;
      }
    });
  }

  clear(): void {
    this.group.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    this.group.clear();
    this.parts = [];
  }

  private mesh(geometry: BufferGeometry): Mesh {
    const mesh = new Mesh(geometry, this.paint);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

function deck(half: number, site: SiteId): BufferGeometry {
  const planks = Math.max(4, Math.round(half * 1.6));
  const w = (half * 2) / planks;
  const parts = [block(half * 2, DECK * 0.6, DEEP, WOOD_DARK, 0, -DECK * 0.2, 0)];
  for (let i = 0; i < planks; i++)
    parts.push(
      block(w - 0.06, DECK * 0.4, DEEP + 0.04, i % 2 ? WOOD : "#a86c46", -half + w * (i + 0.5), DECK * 0.3, 0),
    );
  const edge = site === "scales" ? BRASS : site === "shunter" ? "#c9533a" : CREAM;
  parts.push(block(half * 2, 0.14, 0.08, edge, 0, -0.14, DEEP / 2 + 0.04));
  for (const side of [-1, 1]) parts.push(block(0.12, DECK, DEEP + 0.1, IRON, side * (half - 0.05), 0, 0));
  return merge(parts);
}

function frame(half: number, site: SiteId): BufferGeometry {
  const low = RULES.floor;
  if (site === "scales") {
    // A post with a dial. The needle is the deck itself.
    const parts = [
      block(half * 1.1, 0.35, DEEP, IRON, 0, low + 0.18, 0),
      block(1.5, 1.7, 1.4, "#2f5a56", 0, low + 1, 0),
      disc(0.86, 0.2, BRASS, 0, low + 1.12, 1.2),
      disc(0.74, 0.22, CREAM, 0, low + 1.12, 1.22),
      block(0.08, 0.5, 0.1, "#c9533a", 0, low + 1.3, 1.34),
    ];
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.36;
      parts.push(disc(0.05, 0.1, INK, Math.sin(a) * 0.6, low + 1.12 + Math.cos(a) * 0.6, 1.32, 8));
    }
    return merge(parts);
  }
  const parts = [block(half * 1.7, 0.3, DEEP * 0.7, IRON, 0, -DECK - 0.25, 0)];
  if (site === "shunter") {
    for (const side of [-1, 1]) {
      parts.push(block(0.7, 0.22, 0.3, IRON, side * (half + 0.25), -0.5, 0.9));
      parts.push(
        tint(disc(0.32, 0.14, "#c9533a", 0, 0, 0, 16).rotateY(Math.PI / 2), "#c9533a", side * (half + 0.62), -0.5, 0.9),
      );
    }
    parts.push(block(half * 1.3, 0.4, 0.2, "#c9533a", 0, -DECK - 0.3, DEEP * 0.42));
  } else {
    // The bow that a porter pulls.
    parts.push(block(0.12, 2.2, 0.12, BRASS, -half - 0.3, 0.6, -1), block(0.12, 2.2, 0.12, BRASS, -half - 0.3, 0.6, 1));
    parts.push(block(0.16, 0.16, 2.2, BRASS, -half - 0.3, 1.7, 0));
  }
  return merge(parts);
}

function wheel(r: number): BufferGeometry {
  const parts = [tint(new TorusGeometry(r - 0.09, 0.1, 8, 24), INK), disc(0.16, 0.24, BRASS, 0, 0, 0, 12)];
  for (let i = 0; i < 3; i++)
    parts.push(tint(block((r - 0.1) * 2, 0.09, 0.08, "#b9502f").rotateZ((i / 3) * Math.PI), "#b9502f"));
  return merge(parts);
}
