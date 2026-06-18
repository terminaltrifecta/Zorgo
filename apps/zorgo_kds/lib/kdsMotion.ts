// Single source of truth for OrderCard motion. All ticket animation — board entrance, the arm
// grow + steady wiggle, the void announce burst, and the complete shrink/fade — is defined here so
// every card animates identically and timings live in one place.

import type { Transition, TargetAndTransition } from 'motion/react';

/** Shared easing — a soft ease-out used across every card transition. */
export const CARD_EASE = [0.16, 1, 0.3, 1] as const;

/** Scales + durations (seconds unless _MS). */
export const ARMED_SCALE = 1.06;
export const COMPLETE_SCALE = 0.25;
export const ARMED_GROW_S = 0.22;
export const BUMP_COMPLETE_MS = 300;
/** Arm window before auto-disarm (drives the two-tap bump, not a transition). */
export const BUMP_CONFIRM_MS = 4000;

/** Arm: a continuous, low-amplitude rotation buzz while the ticket stays enlarged. */
export const ARM_SHAKE_DEG = 0.2;
export const ARM_SHAKE_DURATION_S = 0.1;

/** The one "card is leaving" animation — shared by a bump-complete and a cleared void so every
 *  disappearance is defined once. */
export const CARD_LEAVE = { opacity: 0, scale: COMPLETE_SCALE } as const;
export const CARD_LEAVE_TRANSITION: Transition = {
	duration: BUMP_COMPLETE_MS / 1000,
	ease: CARD_EASE,
};

/** Void announce: one-shot enlarge + finite self-damping shake burst, then settle. */
export const VOID_ANNOUNCE_MS = 1200;
export const VOID_SHAKE = [0, -1.2, 1.1, -0.9, 0.7, -0.5, 0.3, -0.15, 0];
export const VOID_SHAKE_S = 0.5;

/** Mount/unmount + layout shuffle for a card on the board. A leaving card — whether bumped
 *  complete or a cleared void — shrinks + fades with the same timing as the bump-complete
 *  motion so every disappearance looks identical. */
export const CARD_ENTRANCE = {
	initial: { opacity: 0, y: 8 },
	animate: { opacity: 1, y: 0 },
	exit: { ...CARD_LEAVE, transition: CARD_LEAVE_TRANSITION },
	transition: {
		duration: 0.18,
		ease: CARD_EASE,
		layout: { duration: 0.2, ease: CARD_EASE },
	},
} as const;

/** Which transform state the card's outer wrapper is in. */
export type CardMotionState = 'idle' | 'armed' | 'announcing' | 'completing';

/** Target transform for the card wrapper. `reduceMotion` flattens the rotation buzz.
 *  `nudgeY` shifts the card vertically when armed/announcing (two-row: push top-row cards
 *  down, bottom-row cards up). `nudgeX` shifts it horizontally so a corner card scaling up
 *  stays clear of the board edge. Both keep the scaled-up state fully visible. */
export function cardAnimate(
	state: CardMotionState,
	reduceMotion: boolean,
	nudgeY = 0,
	nudgeX = 0,
): TargetAndTransition {
	switch (state) {
		case 'completing':
			return { ...CARD_LEAVE, rotate: 0, y: 0, x: 0 };
		case 'announcing':
			return { scale: ARMED_SCALE, opacity: 1, rotate: reduceMotion ? 0 : VOID_SHAKE, y: nudgeY, x: nudgeX };
		case 'armed':
			return {
				scale: ARMED_SCALE,
				opacity: 1,
				rotate: reduceMotion ? 0 : [-ARM_SHAKE_DEG, ARM_SHAKE_DEG],
				y: nudgeY,
				x: nudgeX,
			};
		default:
			return { scale: 1, opacity: 1, rotate: 0, y: 0, x: 0 };
	}
}

/** Transition paired with `cardAnimate` for the same state. */
export function cardTransition(state: CardMotionState): Transition {
	switch (state) {
		case 'completing':
			return CARD_LEAVE_TRANSITION;
		case 'announcing':
			return {
				scale: { duration: ARMED_GROW_S, ease: CARD_EASE },
				rotate: { duration: VOID_SHAKE_S, ease: 'easeInOut' },
			};
		case 'armed':
			return {
				scale: { duration: ARMED_GROW_S, ease: CARD_EASE },
				rotate: {
					repeat: Infinity,
					repeatType: 'mirror',
					duration: ARM_SHAKE_DURATION_S,
					ease: 'easeInOut',
				},
			};
		default:
			return { duration: 0.18, ease: CARD_EASE };
	}
}
