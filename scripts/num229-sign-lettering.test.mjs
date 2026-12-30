import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import * as THREE from "three";

const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
function evaluate(code, scope) {
  const js = ts.transpileModule(code.replace(/\bexport /g, ""), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext },
  }).outputText;
  return new Function(...Object.keys(scope), js)(...Object.values(scope));
}

test("Ash's Hall sign reads left to right on both faces, including the spawn side", () => {
  const s = src("src/game/world3d/ashHallGuide.tsx");
  const file = ts.createSourceFile("sign.tsx", s, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const faces = [];
  function visit(node) {
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(file) === "mesh") {
      const children = node.children.filter((c) => ts.isJsxElement(c) || ts.isJsxSelfClosingElement(c));
        const tag = (c) => (ts.isJsxElement(c) ? c.openingElement : c).tagName.getText(file);
      if (children.some((c) => tag(c) === "planeGeometry")) {
        const obj = new THREE.Object3D();
        obj.userData.explicitScale = false;
        for (const attr of node.openingElement.attributes.properties) {
          const name = attr.name?.getText(file);
          if (["position", "rotation", "scale"].includes(name)) {
            const values = evaluate("return " + attr.initializer.expression.getText(file) + ";", { Math });
            if (name === "rotation") obj.rotation.set(...values);
            else obj[name].set(...values);
          }
        }
        const mat = children.find((c) => tag(c) === "meshLambertMaterial");
        assert.ok(mat);
        assert.ok(!/side=/.test(mat.getText(file)), "lettering should use the default front-facing material");
        obj.updateMatrixWorld(true);
        faces.push(obj);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  assert.equal(faces.length, 2);
  const sign = { x: -23.4, z: -149.42 };
  const spawn = { x: -25.8, z: -151.02 };
  const yaw = evaluate(
    s.slice(s.indexOf("export function arrowYaw"), s.indexOf("function signTexture")) +
      "return arrowYaw(-23.4, -149.42, 164, -343.2);",
    { Math },
  );
  const board = new THREE.Group();
  board.rotation.y = yaw;
  for (const face of faces) board.add(face);
  board.updateMatrixWorld(true);

  for (const side of [1, -1]) {
    const face = faces.find((f) => Math.sign(f.position.z) === side);
    assert.ok(face);
    const normal = new THREE.Vector3(0, 0, 1).transformDirection(face.matrixWorld);
    const right = new THREE.Vector3(1, 0, 0).transformDirection(face.matrixWorld);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(face.matrixWorld);
    const viewerRight = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), normal).normalize();
    const expectedNormal = new THREE.Vector3(0, 0, side).transformDirection(board.matrixWorld);
    assert.ok(normal.dot(expectedNormal) > 0.999);
    assert.ok(right.dot(viewerRight) > 0.999, "text must run toward the viewer's right");
    assert.ok(up.y > 0.999, "text must be upright");
    assert.ok(face.matrixWorld.determinant() > 0, "lettering must not be mirrored");
    if (side === -1) {
      assert.ok(normal.x * (spawn.x - sign.x) + normal.z * (spawn.z - sign.z) > 0);
    }
  }
});

test("Field exit arrow signs read correctly on the front and back in both directions", () => {
  const s = src("src/game/world3d/hubSigns.tsx");
  const make = evaluate(
    s.slice(s.indexOf("const PLANK_LEN"), s.indexOf("export function HubSigns")) + "return arrowPlankGeo;",
    { ...THREE },
  );
  for (const flip of [false, true]) {
    const geo = make(flip);
    const p = geo.getAttribute("position"), uv = geo.getAttribute("uv");
    for (const side of [1, -1]) {
      const ids = side === 1 ? [0, 1, 2, 3, 4] : [5, 6, 7, 8, 9];
      const dx = p.getX(ids[1]) - p.getX(ids[0]);
      const du = uv.getX(ids[1]) - uv.getX(ids[0]);
      assert.ok(dx * du * side > 0, "lettering must read left to right");
      assert.ok(uv.getY(ids[4]) > uv.getY(ids[0]), "lettering must be upright");
      for (const id of ids) {
        assert.ok(uv.getX(id) >= -1e-6 && uv.getX(id) <= 1 + 1e-6);
        assert.ok(side === 1 ? uv.getY(id) >= 0.5 - 1e-6 : uv.getY(id) <= 0.5 + 1e-6);
      }
      // The centre of the rectangular body corresponds to the redrawn text centre on that side.
      const bodyCentreU = (uv.getX(ids[0]) + uv.getX(ids[1])) / 2;
      const viewFlip = side === 1 ? flip : !flip;
      const leftCentre = (512 - Math.round((0.42 / 1.35) * 512)) / 2 / 512;
      assert.ok(Math.abs(bodyCentreU - (viewFlip ? 1 - leftCentre : leftCentre)) < 0.002);
    }
    geo.dispose();
  }
});
