// The cyclops chapter's keyboard and drag input, independent of the island's orbit camera.
//
// W/S move along the camera's horizontal forward, A/D strafe, Shift walks faster, and dragging
// either primary button turns the view. Escape or Space pauses and R restarts. Pointer capture
// keeps a drag on the canvas; blur, visibility changes and pause clear every held key.
import { isCameraInputTarget } from '../../island/index.ts';

const MOVE_KEYS = new Set( [ 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight' ] );
const PITCH_LIMIT = 0.65;

export class CyclopsInput {

	yaw = 0;
	pitch = 0.08;
	private readonly keys = new Set<string>();
	private pointerId: number | null = null;
	private pointerX = 0;
	private pointerY = 0;
	private readonly page: Document;
	private readonly view: Window;

	constructor( private readonly element: HTMLCanvasElement, private readonly onPause: () => void, private readonly onReset: () => void ) {
		this.page = element.ownerDocument;
		this.view = this.page.defaultView as Window;
		this.view.addEventListener( 'keydown', this.onKeyDown );
		this.view.addEventListener( 'keyup', this.onKeyUp );
		this.view.addEventListener( 'blur', this.clearInput );
		this.page.addEventListener( 'visibilitychange', this.onVisibilityChange );
		element.addEventListener( 'pointerdown', this.onPointerDown );
		element.addEventListener( 'pointermove', this.onPointerMove );
		element.addEventListener( 'pointerup', this.onPointerEnd );
		element.addEventListener( 'pointercancel', this.onPointerEnd );
		element.addEventListener( 'lostpointercapture', this.onPointerEnd );
		element.addEventListener( 'contextmenu', this.onContextMenu );
		element.style.cursor = 'grab';
	}

	get strafe(): number { return Number( this.keys.has( 'KeyD' ) ) - Number( this.keys.has( 'KeyA' ) ); }
	get forward(): number { return Number( this.keys.has( 'KeyW' ) ) - Number( this.keys.has( 'KeyS' ) ); }
	get fast(): boolean { return this.keys.has( 'ShiftLeft' ) || this.keys.has( 'ShiftRight' ); }

	reset(): void {
		this.clearInput();
		this.yaw = 0;
		this.pitch = 0.08;
	}

	clearInput = (): void => {
		this.keys.clear();
		this.endDrag();
	};

	dispose(): void {
		this.clearInput();
		this.view.removeEventListener( 'keydown', this.onKeyDown );
		this.view.removeEventListener( 'keyup', this.onKeyUp );
		this.view.removeEventListener( 'blur', this.clearInput );
		this.page.removeEventListener( 'visibilitychange', this.onVisibilityChange );
		this.element.removeEventListener( 'pointerdown', this.onPointerDown );
		this.element.removeEventListener( 'pointermove', this.onPointerMove );
		this.element.removeEventListener( 'pointerup', this.onPointerEnd );
		this.element.removeEventListener( 'pointercancel', this.onPointerEnd );
		this.element.removeEventListener( 'lostpointercapture', this.onPointerEnd );
		this.element.removeEventListener( 'contextmenu', this.onContextMenu );
	}

	private onKeyDown = ( event: KeyboardEvent ): void => {
		if ( event.ctrlKey || event.metaKey || event.altKey || isCameraInputTarget( event.target ) || isCameraInputTarget( this.page.activeElement ) ) {
			this.clearInput();
			return;
		}
		if ( MOVE_KEYS.has( event.code ) ) {
			event.preventDefault();
			this.keys.add( event.code );
			return;
		}
		if ( event.repeat || ![ 'Escape', 'Space', 'KeyR' ].includes( event.code ) ) return;
		event.preventDefault();
		if ( event.code === 'KeyR' ) this.onReset();
		else this.onPause();
	};

	private onKeyUp = ( event: KeyboardEvent ): void => { this.keys.delete( event.code ); };
	private onVisibilityChange = (): void => { if ( this.page.hidden ) this.clearInput(); };

	private onPointerDown = ( event: PointerEvent ): void => {
		if ( this.pointerId !== null || ( event.button !== 0 && event.button !== 2 ) || event.ctrlKey || event.metaKey || event.altKey ) return;
		event.preventDefault();
		if ( this.page.activeElement instanceof HTMLElement && isCameraInputTarget( this.page.activeElement ) ) this.page.activeElement.blur();
		this.pointerId = event.pointerId;
		this.pointerX = event.clientX;
		this.pointerY = event.clientY;
		this.element.setPointerCapture( event.pointerId );
		this.element.style.cursor = 'grabbing';
	};

	private onPointerMove = ( event: PointerEvent ): void => {
		if ( event.pointerId !== this.pointerId ) return;
		event.preventDefault();
		const sensitivity = 0.0035;
		this.yaw -= ( event.clientX - this.pointerX ) * sensitivity;
		this.pitch = Math.max( - PITCH_LIMIT, Math.min( PITCH_LIMIT, this.pitch - ( event.clientY - this.pointerY ) * sensitivity ) );
		this.pointerX = event.clientX;
		this.pointerY = event.clientY;
	};

	private onPointerEnd = ( event: PointerEvent ): void => { if ( event.pointerId === this.pointerId ) this.endDrag(); };
	private onContextMenu = ( event: MouseEvent ): void => event.preventDefault();

	private endDrag(): void {
		const id = this.pointerId;
		this.pointerId = null;
		if ( id !== null && this.element.hasPointerCapture( id ) ) this.element.releasePointerCapture( id );
		this.element.style.cursor = 'grab';
	}

}
