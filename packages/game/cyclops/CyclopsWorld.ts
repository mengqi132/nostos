// The NOSTOS cyclops chapter's blockout: one merged static mesh and a capsule traveller.
//
// The route is expressed in the island's reference frame and moved with `onLand`, so another land
// keeps the same coast-to-cave composition. Horizontal dimensions follow the land's scale; the
// traveller, floor heights and doorway heights stay in metres. The simple rectangles and circles
// returned here are the controller's collision world: no renderer or physics dependency is needed.
// Every visible surface uses the game's existing rough, vertex-coloured prop material. These are
// neutral blockout albedos (stone 0.09-0.18, path 0.22, ochre 0.42, wool 0.55), not final lookdev.
import * as THREE from 'three/webgpu';
import { CharacterShadow } from '../../island/index.ts';
import { islandSurfaceHeight } from '../../island/land.ts';
import { at, BOX, LOG, PropBuilder, propMaterial, type RGB } from '../view/Props.ts';

export type CyclopsZone = 'coast' | 'entrance' | 'interior' | 'complete';
export interface Rect { x0: number; x1: number; z0: number; z1: number }
export interface Circle { x: number; z: number; radius: number }
export type LandAnchor = ( x: number, y: number, z: number ) => THREE.Vector3;

const ROCK: RGB = [ 0.16, 0.17, 0.18 ];
const DARK_ROCK: RGB = [ 0.09, 0.105, 0.12 ];
const PATH: RGB = [ 0.22, 0.215, 0.19 ];
const OCHRE: RGB = [ 0.42, 0.27, 0.07 ];
const WOOD: RGB = [ 0.18, 0.12, 0.065 ];
const WOOL: RGB = [ 0.55, 0.53, 0.47 ];
const TRAVELLER: RGB = [ 0.12, 0.22, 0.24 ];
const BOULDER = new THREE.DodecahedronGeometry( 1, 0 );
const GOAL_RING = new THREE.TorusGeometry( 1.05, 0.055, 4, 24 );
const BODY = new THREE.CapsuleGeometry( 0.34, 0.95, 4, 8 );
const NOSE = new THREE.ConeGeometry( 0.12, 0.32, 6 );

export const CYCLOPS_SPAWN = Object.freeze( { x: 0, z: 6.4 } );
export const CYCLOPS_GOAL = Object.freeze( { x: -2.2, z: -9.2 } );

export interface CyclopsWorld {
	root: THREE.Group;
	objects: THREE.Object3D[];
	origin: THREE.Vector3;
	unit: number;
	floorY: number;
	player: THREE.Group;
	walkable: readonly Rect[];
	solids: readonly Rect[];
	boulders: readonly Circle[];
}

/** Builds the coast causeway, open doorway, corridor, chamber, boulder and sheep pen. */
export function buildCyclopsWorld( onLand: LandAnchor, unit: number ): CyclopsWorld {

	const origin = onLand( 1 / 3, 0, 0 );
	// A level blockout floor just above the highest original turf keeps the route free of grass and
	// terrain intersections without changing or hiding the original island.
	let floorY = - Infinity;
	for ( let z = - 12; z <= 8; z ++ ) for ( let x = - 5; x <= 5; x ++ ) {
		floorY = Math.max( floorY, islandSurfaceHeight( origin.x + x * unit, origin.z + z * unit ) );
	}
	floorY += 0.18;

	const parts = new PropBuilder();
	const box = ( colour: RGB, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0 ) => {
		parts.add( BOX, colour, at( x, y, z, sx, sy, sz, 0, ry, 0 ) );
	};
	const post = ( x: number, z: number, height = 0.8 ) => {
		parts.add( LOG, WOOD, at( x, floorY, z, 0.07, height, 0.07 ) );
	};

	// Coast and the continuous chamber floor. Their overlap at the threshold leaves no seam to cross.
	box( PATH, 0, floorY - 0.25, 3, 5.4, 0.5, 10 );
	box( DARK_ROCK, 0, floorY - 0.3, - 7, 10, 0.6, 12 );
	for ( const z of [ 5, 2.5, 0 ] ) box( OCHRE, 0, floorY + 0.025, z, 0.13, 0.05, 0.7 );
	for ( const z of [ 6, 3, 0 ] ) for ( const x of [ - 2.25, 2.25 ] ) post( x, z, 0.65 );

	// The two facade piers and high lintel leave a 3.4 m wide, 3.5 m high opening.
	for ( const side of [ - 1, 1 ] ) {
		box( ROCK, side * 3.25, floorY + 2.4, - 1.45, 3.1, 4.8, 0.9 );
		box( OCHRE, side * 1.76, floorY + 1.75, - 0.96, 0.12, 3.5, 0.12 );
	}
	box( ROCK, 0, floorY + 4.15, - 1.45, 3.4, 1.3, 0.9 );
	box( OCHRE, 0, floorY + 3.55, - 0.96, 3.6, 0.12, 0.12 );

	// Corridor, then the wider chamber. The roof is deliberately plain: this pass tests navigation,
	// not the cave's final silhouette or lighting.
	for ( const side of [ - 1, 1 ] ) {
		box( ROCK, side * 2.3, floorY + 2.35, - 4, 1.2, 4.7, 5 );
		box( ROCK, side * 4.7, floorY + 2.35, - 9, 0.8, 4.7, 6 );
	}
	box( ROCK, 0, floorY + 2.35, - 12.2, 10.2, 4.7, 0.8 );
	box( DARK_ROCK, 0, floorY + 4.85, - 6.9, 10.4, 0.7, 11.4 );

	// A boulder forces a small route choice in the chamber.
	parts.add( BOULDER, ROCK, at( 1.55, floorY + 1.05, - 7.9, 1.2, 1.35, 1.1, 0.12, 0.3, 0.08 ) );

	// The pen's front stays open. Two blockout sheep establish the destination's scale and purpose.
	for ( const x of [ - 3.7, - 0.7 ] ) for ( const z of [ - 11.25, - 9.9 ] ) post( x, z, 1.05 );
	for ( const z of [ - 11.25, - 9.9 ] ) {
		if ( z === - 9.9 ) continue;
		box( WOOD, - 2.2, floorY + 0.65, z, 3.1, 0.12, 0.12 );
	}
	for ( const x of [ - 3.7, - 0.7 ] ) box( WOOD, x, floorY + 0.65, - 10.58, 0.12, 0.12, 1.45 );
	for ( const [ x, z ] of [ [ - 2.9, - 10.65 ], [ - 1.55, - 10.55 ] ] ) {
		box( WOOL, x, floorY + 0.5, z, 0.8, 0.62, 1.05 );
		box( DARK_ROCK, x, floorY + 0.58, z + 0.62, 0.38, 0.38, 0.38 );
	}
	parts.add( GOAL_RING, OCHRE, at( CYCLOPS_GOAL.x, floorY + 0.05, CYCLOPS_GOAL.z, 1, 1, 1, - Math.PI / 2 ) );

	const material = propMaterial( 'cyclops blockout' );
	const staticMesh = new THREE.Mesh( parts.geometry( 'cyclops-greybox' ), material );
	staticMesh.name = 'cyclops-greybox';
	staticMesh.scale.set( unit, 1, unit );
	staticMesh.receiveShadow = true;

	const figure = new PropBuilder();
	figure.add( BODY, TRAVELLER, at( 0, 0.845, 0 ) );
	figure.add( NOSE, OCHRE, at( 0, 1.1, - 0.43, 1, 1, 1, - Math.PI / 2 ) );
	const avatar = new THREE.Mesh( figure.geometry( 'cyclops-traveller' ), material );
	avatar.name = 'cyclops-traveller';
	avatar.receiveShadow = true;
	avatar.layers.enable( CharacterShadow.LAYER );
	const player = new THREE.Group();
	player.name = 'cyclops-player';
	player.add( avatar );

	const root = new THREE.Group();
	root.name = 'nostos-cyclops-chapter';
	root.position.copy( origin );
	root.add( staticMesh, player );

	const walkable: Rect[] = [
		{ x0: - 2.55, x1: 2.55, z0: - 1.8, z1: 7.4 },
		{ x0: - 1.65, x1: 1.65, z0: - 6.4, z1: - 1 },
		{ x0: - 4.2, x1: 4.2, z0: - 11.4, z1: - 5.5 },
	];
	const solids: Rect[] = [
		{ x0: - 4.8, x1: - 1.7, z0: - 1.9, z1: - 1 },
		{ x0: 1.7, x1: 4.8, z0: - 1.9, z1: - 1 },
		{ x0: - 2.9, x1: - 1.7, z0: - 6.5, z1: - 1.5 },
		{ x0: 1.7, x1: 2.9, z0: - 6.5, z1: - 1.5 },
		{ x0: - 5.1, x1: - 4.3, z0: - 12, z1: - 6 },
		{ x0: 4.3, x1: 5.1, z0: - 12, z1: - 6 },
		{ x0: - 5.1, x1: 5.1, z0: - 12.6, z1: - 11.8 },
	];
	return { root, objects: [ staticMesh, player ], origin, unit, floorY, player, walkable, solids, boulders: [ { x: 1.55, z: - 7.9, radius: 1.15 } ] };

}
