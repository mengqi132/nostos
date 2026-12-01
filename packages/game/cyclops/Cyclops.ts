// The NOSTOS cyclops chapter's playable coast-to-cave blockout and third-person controller.
//
// This is a separate chapter hosted by the app at `?cyclops`; the Ponlai management game remains at
// `/`, and the art-review scene remains at `?review`. This first slice deliberately contains only
// walking, camera orbit, route collision, pause, restart and a destination. Giant perception,
// stealth, wine, blinding and the sheep escape are later systems, not implied by this blockout.
import * as THREE from 'three/webgpu';
import { CyclopsInput } from './CyclopsInput.ts';
import { CyclopsUi } from './CyclopsUi.ts';
import { buildCyclopsWorld, CYCLOPS_GOAL, CYCLOPS_SPAWN, type CyclopsWorld, type CyclopsZone, type LandAnchor } from './CyclopsWorld.ts';

export interface CyclopsContext {
	scene: THREE.Scene;
	camera: THREE.PerspectiveCamera;
	canvas: HTMLCanvasElement;
	onLand: LandAnchor;
	landScale: number;
	holdOpaque( box: THREE.Box3 ): void;
	compileDraws( objects: THREE.Object3D[] ): Promise<void>;
}

const PLAYER_RADIUS = 0.34;
const WALK_SPEED = 3;
const FAST_SPEED = 5;
const MAX_STEP = 0.05;

export class Cyclops {

	static async start( context: CyclopsContext ): Promise<Cyclops> {
		const chapter = new Cyclops( context );
		context.scene.add( chapter.world.root );
		chapter.reset();
		await context.compileDraws( chapter.world.objects );
		context.holdOpaque( new THREE.Box3().setFromObject( chapter.world.root ) );
		return chapter;
	}

	readonly world: CyclopsWorld;
	private readonly input: CyclopsInput;
	private readonly ui: CyclopsUi;
	private readonly camera: THREE.PerspectiveCamera;
	private readonly target = new THREE.Vector3();
	private x = CYCLOPS_SPAWN.x;
	private z = CYCLOPS_SPAWN.z;
	private zone: CyclopsZone = 'coast';
	private paused = false;

	private constructor( context: CyclopsContext ) {
		this.camera = context.camera;
		this.camera.near = 0.12;
		this.camera.fov = 58;
		this.camera.updateProjectionMatrix();
		this.world = buildCyclopsWorld( context.onLand, context.landScale );
		this.input = new CyclopsInput( context.canvas, () => this.togglePause(), () => this.reset() );
		this.ui = new CyclopsUi();
	}

	/** One app-frame update. The app passes zero while its test mode pauses the scene. */
	update( rawDt: number ): void {
		const dt = Math.min( MAX_STEP, Math.max( 0, rawDt ) );
		if ( ! this.paused && dt > 0 ) {
			const sin = Math.sin( this.input.yaw ), cos = Math.cos( this.input.yaw );
			let dx = cos * this.input.strafe - sin * this.input.forward;
			let dz = - sin * this.input.strafe - cos * this.input.forward;
			const length = Math.hypot( dx, dz );
			if ( length > 0 ) {
				const step = ( this.input.fast ? FAST_SPEED : WALK_SPEED ) * dt / this.world.unit / Math.max( 1, length );
				dx *= step;
				dz *= step;
				// Separate axes give a natural wall slide without allowing tunnelling through a corner.
				if ( this.canStand( this.x + dx, this.z, PLAYER_RADIUS ) ) this.x += dx;
				if ( this.canStand( this.x, this.z + dz, PLAYER_RADIUS ) ) this.z += dz;
				this.world.player.rotation.y = Math.atan2( - dx, - dz );
				this.updateZone();
			}
		}
		this.syncPlayer();
		this.updateCamera();
		this.ui.update( this.zone, this.paused );
	}

	togglePause(): void {
		this.paused = ! this.paused;
		this.input.clearInput();
		this.ui.update( this.zone, this.paused );
	}

	reset(): void {
		this.x = CYCLOPS_SPAWN.x;
		this.z = CYCLOPS_SPAWN.z;
		this.zone = 'coast';
		this.paused = false;
		this.world.player.rotation.y = 0;
		this.input.reset();
		this.update( 0 );
	}

	/** Read-only state for the capture/probe tools and the browser console. */
	state() {
		return {
			zone: this.zone,
			paused: this.paused,
			local: [ this.x, this.z ],
			position: this.world.player.position.toArray(),
			camera: this.camera.position.toArray(),
			yaw: this.input.yaw,
			pitch: this.input.pitch,
			goal: [ CYCLOPS_GOAL.x, CYCLOPS_GOAL.z ],
		};
	}

	dispose(): void {
		this.input.dispose();
		this.ui.dispose();
		this.world.root.removeFromParent();
	}

	private updateZone(): void {
		if ( this.zone === 'complete' ) return;
		if ( Math.hypot( this.x - CYCLOPS_GOAL.x, this.z - CYCLOPS_GOAL.z ) < 1.05 ) this.zone = 'complete';
		else if ( this.z < - 5.9 ) this.zone = 'interior';
		else if ( this.z < 0.6 ) this.zone = 'entrance';
		else this.zone = 'coast';
	}

	private syncPlayer(): void {
		this.world.player.position.set( this.x * this.world.unit, this.world.floorY, this.z * this.world.unit );
	}

	private updateCamera(): void {
		const sin = Math.sin( this.input.yaw ), cos = Math.cos( this.input.yaw );
		const forwardX = - sin, forwardZ = - cos;
		const inside = THREE.MathUtils.smoothstep( - this.z, 1.5, 5.5 );
		let distance = THREE.MathUtils.lerp( 6.2, 3.8, inside );
		// Sample the camera's horizontal segment so a wall between player and camera cannot be skipped.
		for ( let i = 1; i <= 12; i ++ ) {
			const d = distance * i / 12;
			if ( this.cameraBlocked( this.x - forwardX * d, this.z - forwardZ * d ) ) {
				distance = Math.max( 0.7, distance * ( i - 1 ) / 12 );
				break;
			}
		}
		const origin = this.world.origin, unit = this.world.unit;
		const px = origin.x + this.x * unit, pz = origin.z + this.z * unit;
		this.camera.position.set( px - forwardX * distance * unit, this.world.floorY + THREE.MathUtils.lerp( 3, 2.35, inside ), pz - forwardZ * distance * unit );
		this.target.set( px + forwardX * 2.5, this.world.floorY + 1.15 + Math.sin( this.input.pitch ) * 3.2, pz + forwardZ * 2.5 );
		this.camera.lookAt( this.target );
	}

	private canStand( x: number, z: number, radius: number ): boolean {
		let onRoute = false;
		for ( const r of this.world.walkable ) if ( x >= r.x0 + radius && x <= r.x1 - radius && z >= r.z0 + radius && z <= r.z1 - radius ) {
			onRoute = true;
			break;
		}
		if ( ! onRoute ) return false;
		return ! this.cameraBlocked( x, z, radius );
	}

	private cameraBlocked( x: number, z: number, margin = 0.12 ): boolean {
		for ( const r of this.world.solids ) if ( x > r.x0 - margin && x < r.x1 + margin && z > r.z0 - margin && z < r.z1 + margin ) return true;
		for ( const b of this.world.boulders ) if ( Math.hypot( x - b.x, z - b.z ) < b.radius + margin ) return true;
		return false;
	}

}
