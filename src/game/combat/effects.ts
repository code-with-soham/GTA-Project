import * as T from "three";
export class ImpactEffect {
  private line: T.Line;
  private spark: T.Mesh<T.IcosahedronGeometry, T.MeshBasicMaterial>;
  private time = 0;
  constructor(scene: T.Scene) {
    const geometry = new T.BufferGeometry().setAttribute(
      "position",
      new T.Float32BufferAttribute(new Float32Array(6), 3),
    );
    this.line = new T.Line(
      geometry,
      new T.LineBasicMaterial({ color: 0xffcf81 }),
    );
    this.spark = new T.Mesh(
      new T.IcosahedronGeometry(1, 0),
      new T.MeshBasicMaterial({ color: 0xffca8c, wireframe: true }),
    );
    this.line.frustumCulled = false;
    this.line.visible = this.spark.visible = false;
    scene.add(this.line, this.spark);
  }
  show(start: T.Vector3, end: T.Vector3, radius: number) {
    const vertices = this.line.geometry.getAttribute("position");
    vertices.setXYZ(0, start.x, start.y, start.z);
    vertices.setXYZ(1, end.x, end.y, end.z);
    vertices.needsUpdate = true;
    this.spark.position.copy(end);
    this.spark.scale.setScalar(radius || 0.17);
    this.line.visible = this.spark.visible = true;
    this.time = 0.12;
  }
  update(dt: number) {
    if (this.time > 0 && (this.time -= dt) <= 0) this.clear();
  }
  clear() {
    this.line.visible = this.spark.visible = false;
    this.time = 0;
  }
  dispose() {
    this.line.removeFromParent();
    this.spark.removeFromParent();
    this.line.geometry.dispose();
    (this.line.material as T.Material).dispose();
    this.spark.geometry.dispose();
    this.spark.material.dispose();
  }
}
