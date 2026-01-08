import fileSystem from 'node:fs';
import nodePath from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

if (globalThis.FileReader === undefined) {
   class FileReaderShim {
      result = undefined;
      onloadend = undefined;
      onerror = undefined;

      async readAsArrayBuffer(blob) {
         try {
            this.result = await blob.arrayBuffer();
            if (typeof this.onloadend === 'function') this.onloadend();
         } catch (error) {
            if (typeof this.onerror === 'function') this.onerror(error);
         }
      }
   }

   globalThis.FileReader = FileReaderShim;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = nodePath.dirname(__filename);
const outputDirectory = nodePath.resolve(__dirname, '../public/models');

const exporter = new GLTFExporter();

function ensureDirectory(directory) {
   fileSystem.mkdirSync(directory, { recursive: true });
}

function exportGlb(name, object) {
   return new Promise((resolve, reject) => {
      exporter.parse(
         object,
         (result) => {
            if (!(result instanceof ArrayBuffer)) {
               reject(new Error('Expected ArrayBuffer from GLTFExporter'));
               return;
            }
            const filePath = nodePath.join(outputDirectory, `${name}.glb`);
            fileSystem.writeFileSync(filePath, Buffer.from(result));
            resolve(filePath);
         },
         (error) => {
            reject(error ?? new Error('GLTF export failed'));
         },
         { binary: true }
      );
   });
}

function centerObject(object) {
   const box = new THREE.Box3().setFromObject(object);
   const center = new THREE.Vector3();
   box.getCenter(center);
   object.position.sub(center);
}

function buildCoin() {
   const group = new THREE.Group();
   const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F4C95D'),
      metalness: 0.85,
      roughness: 0.25,
   });
   const coin = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.18, 64, 1), material);
   const rim = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.05, 16, 64), material);
   rim.rotation.x = Math.PI / 2;
   rim.position.y = 0.02;
   const emblem = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.5, 0.06, 4, 0.08), material);
   emblem.position.y = 0.1;
   group.add(coin, rim, emblem);
   centerObject(group);
   return group;
}

function buildGoldBar() {
   const group = new THREE.Group();
   const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D7A83B'),
      metalness: 0.9,
      roughness: 0.2,
   });
   const bar = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.5, 0.8, 5, 0.12), material);
   bar.rotation.x = Math.PI * 0.02;
   group.add(bar);
   centerObject(group);
   return group;
}

function buildHouse() {
   const group = new THREE.Group();
   const baseMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F1EEE9'),
      metalness: 0.05,
      roughness: 0.8,
   });
   const roofMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#C45C4C'),
      metalness: 0.1,
      roughness: 0.7,
   });
   const base = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.9, 1.2, 4, 0.08), baseMaterial);
   const roof = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.7, 4), roofMaterial);
   roof.position.y = 0.8;
   roof.rotation.y = Math.PI * 0.25;
   const door = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.45, 0.08, 3, 0.05), roofMaterial);
   door.position.set(0, -0.1, 0.6);
   group.add(base, roof, door);
   centerObject(group);
   return group;
}

function buildPhone() {
   const group = new THREE.Group();
   const bodyMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#111827'),
      metalness: 0.4,
      roughness: 0.45,
   });
   const screenMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0EA5E9'),
      metalness: 0.2,
      roughness: 0.3,
      emissive: new THREE.Color('#0A1F3B'),
      emissiveIntensity: 0.6,
   });
   const body = new THREE.Mesh(new RoundedBoxGeometry(0.9, 1.6, 0.08, 6, 0.12), bodyMaterial);
   const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.35), screenMaterial);
   screen.position.z = 0.05;
   const camera = new THREE.Mesh(new THREE.CircleGeometry(0.05, 20), screenMaterial);
   camera.position.set(0, 0.6, 0.055);
   group.add(body, screen, camera);
   centerObject(group);
   return group;
}

async function main() {
   ensureDirectory(outputDirectory);
   const models = [
      { name: 'coin', build: buildCoin },
      { name: 'gold-bar', build: buildGoldBar },
      { name: 'house', build: buildHouse },
      { name: 'phone', build: buildPhone },
   ];

   for (const model of models) {
      const object = model.build();
      await exportGlb(model.name, object);
   }

   console.log(`Generated ${models.length} models in ${outputDirectory}`);
}

try {
   await main();
} catch (error) {
   console.error(error);
   throw error;
}
