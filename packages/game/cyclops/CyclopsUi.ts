// The cyclops chapter's minimal DOM HUD. Words come from the game's typed i18n catalogues.
import { el, flag, text } from '../ui/dom.ts';
import { locale, t } from '../ui/i18n/i18n.ts';
import type { CyclopsZone } from './CyclopsWorld.ts';
import './CyclopsUi.css';

const OBJECTIVES = {
	coast: 'cyclops.objective.coast',
	entrance: 'cyclops.objective.entrance',
	interior: 'cyclops.objective.interior',
	complete: 'cyclops.objective.complete',
} as const;
const ZONES = {
	coast: 'cyclops.zone.coast',
	entrance: 'cyclops.zone.entrance',
	interior: 'cyclops.zone.interior',
	complete: 'cyclops.zone.complete',
} as const;

export class CyclopsUi {

	private readonly root: HTMLElement;
	private readonly zone: HTMLElement;
	private readonly objective: HTMLElement;
	private readonly overlay: HTMLElement;
	private readonly overlayTitle: HTMLElement;
	private readonly overlayHint: HTMLElement;

	constructor() {
		const root = this.root = el( 'section', 'nostos-chapter', document.body );
		root.lang = locale;
		root.setAttribute( 'aria-label', t( 'cyclops.title' ) );
		const heading = el( 'header', 'nc-heading', root );
		el( 'div', 'nc-eyebrow', heading, t( 'cyclops.eyebrow' ) );
		el( 'div', 'nc-title', heading, t( 'cyclops.title' ) );
		const objective = el( 'div', 'nc-objective', root );
		this.zone = el( 'div', 'nc-zone', objective );
		this.objective = el( 'div', 'nc-task', objective );
		this.objective.setAttribute( 'role', 'status' );
		this.objective.setAttribute( 'aria-live', 'polite' );
		el( 'footer', 'nc-controls', root, t( 'cyclops.controls' ) );
		const overlay = this.overlay = el( 'div', 'nc-overlay', root );
		this.overlayTitle = el( 'div', 'nc-overlay-title', overlay );
		this.overlayHint = el( 'div', 'nc-overlay-hint', overlay );
	}

	update( zone: CyclopsZone, paused: boolean ): void {
		text( this.zone, t( ZONES[ zone ] ) );
		text( this.objective, t( OBJECTIVES[ zone ] ) );
		const complete = zone === 'complete';
		flag( this.overlay, 'shown', paused || complete );
		text( this.overlayTitle, paused ? t( 'cyclops.pause.title' ) : t( 'cyclops.completeTitle' ) );
		text( this.overlayHint, paused ? t( 'cyclops.pause.hint' ) : t( 'cyclops.restart' ) );
	}

	dispose(): void { this.root.remove(); }

}
