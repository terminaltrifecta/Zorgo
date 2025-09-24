import { router } from 'expo-router';
import { AppState, DeviceEventEmitter, PanResponder } from 'react-native';
import type { InactivityWarningModal } from '../types/kiosk';

// Default settings
const DEFAULT_TIMEOUT_DURATION = 60; // 60 seconds
const DEFAULT_WARNING_DURATION = 10; // 10 seconds

// Event names for React Native event system
const INACTIVITY_EVENTS = {
  SHOW_WARNING: 'inactivity_show_warning',
  HIDE_WARNING: 'inactivity_hide_warning',
  UPDATE_COUNTDOWN: 'inactivity_update_countdown',
  TIMEOUT_OCCURRED: 'inactivity_timeout_occurred',
};

export class InactivityManager {
  private static instance: InactivityManager;
  private timeoutDuration: number = DEFAULT_TIMEOUT_DURATION;
  private warningDuration: number = DEFAULT_WARNING_DURATION;
  private currentTimer: NodeJS.Timeout | null = null;
  private warningTimer: NodeJS.Timeout | null = null;
  private warningCountdownTimer: NodeJS.Timeout | null = null;
  private isWarningVisible: boolean = false;
  private warningCountdown: number = 0;
  private isActive: boolean = false;
  private appStateSubscription: any = null;
  private globalInteractionListener: any = null;

  private constructor() {
    this.setupAppStateListener();
    this.setupGlobalInteractionListener();
  }

  public static getInstance(): InactivityManager {
    if (!InactivityManager.instance) {
      InactivityManager.instance = new InactivityManager();
    }
    return InactivityManager.instance;
  }

  /**
   * Initialize the inactivity manager
   */
  public initialize(): void {
    console.log('[InactivityManager] Initializing...');
    this.isActive = true;
    this.startTimer();
    console.log('[InactivityManager] Initialization complete');
  }

  /**
   * Start the inactivity timer
   */
  public startTimer(): void {
    if (!this.isActive) return;

    this.clearAllTimers();

    console.log(`[InactivityManager] Starting timer for ${this.timeoutDuration} seconds`);

    this.currentTimer = setTimeout(() => {
      console.log('[InactivityManager] Inactivity timer expired, showing warning');
      this.showInactivityWarning();
    }, this.timeoutDuration * 1000);
  }

  /**
   * Reset the inactivity timer (called on user interaction)
   */
  public resetTimer(): void {
    if (!this.isActive) return;

    // Hide warning if it's currently visible
    if (this.isWarningVisible) {
      this.hideInactivityWarning();
    }

    // Restart the main timer
    this.startTimer();

    console.log('[InactivityManager] Timer reset due to user activity');
  }

  /**
   * Set the timeout duration
   */
  public setTimeoutDuration(seconds: number): void {
    if (seconds < 10) {
      console.warn('[InactivityManager] Timeout duration too short, minimum is 10 seconds');
      return;
    }

    console.log(`[InactivityManager] Setting timeout duration to ${seconds} seconds`);
    this.timeoutDuration = seconds;

    // If timer is currently running, restart with new duration
    if (this.currentTimer && this.isActive) {
      this.startTimer();
    }
  }

  /**
   * Set the warning duration
   */
  public setWarningDuration(seconds: number): void {
    if (seconds < 5) {
      console.warn('[InactivityManager] Warning duration too short, minimum is 5 seconds');
      return;
    }

    console.log(`[InactivityManager] Setting warning duration to ${seconds} seconds`);
    this.warningDuration = seconds;
  }

  /**
   * Show the inactivity warning modal
   */
  private showInactivityWarning(): void {
    if (this.isWarningVisible) return;

    console.log('[InactivityManager] Showing inactivity warning modal');
    this.isWarningVisible = true;
    this.warningCountdown = this.warningDuration;

    // Emit event to show warning modal
    DeviceEventEmitter.emit(INACTIVITY_EVENTS.SHOW_WARNING, {
      show: true,
      countdown: this.warningCountdown,
      onGoBack: () => this.handleUserGoesBack(),
      onStayHere: () => this.handleUserStaysOnPage(),
    });

    // Start warning countdown
    this.startWarningCountdown();

    // Set timer for automatic timeout
    this.warningTimer = setTimeout(() => {
      console.log('[InactivityManager] Warning timeout reached, redirecting to phone input');
      this.handleInactivityTimeout();
    }, this.warningDuration * 1000);
  }

  /**
   * Hide the inactivity warning modal
   */
  private hideInactivityWarning(): void {
    if (!this.isWarningVisible) return;

    console.log('[InactivityManager] Hiding inactivity warning modal');
    this.isWarningVisible = false;

    // Clear warning timers
    if (this.warningTimer) {
      clearTimeout(this.warningTimer);
      this.warningTimer = null;
    }

    if (this.warningCountdownTimer) {
      clearTimeout(this.warningCountdownTimer);
      this.warningCountdownTimer = null;
    }

    // Emit event to hide warning modal
    DeviceEventEmitter.emit(INACTIVITY_EVENTS.HIDE_WARNING);
  }

  /**
   * Start the warning countdown display
   */
  private startWarningCountdown(): void {
    this.warningCountdownTimer = setInterval(() => {
      this.warningCountdown--;

      // Emit countdown update
      DeviceEventEmitter.emit(INACTIVITY_EVENTS.UPDATE_COUNTDOWN, {
        countdown: this.warningCountdown,
      });

      if (this.warningCountdown <= 0) {
        if (this.warningCountdownTimer) {
          clearInterval(this.warningCountdownTimer);
          this.warningCountdownTimer = null;
        }
      }
    }, 1000);
  }

  /**
   * Handle user choosing to stay on current page
   */
  private handleUserStaysOnPage(): void {
    console.log('[InactivityManager] User chose to stay on page');
    this.hideInactivityWarning();
    this.startTimer(); // Restart the full timer
  }

  /**
   * Handle user choosing to go back to phone input
   */
  private handleUserGoesBack(): void {
    console.log('[InactivityManager] User chose to go back to phone input');
    this.handleInactivityTimeout();
  }

  /**
   * Handle inactivity timeout - navigate to phone input page
   */
  private handleInactivityTimeout(): void {
    console.log('[InactivityManager] Handling inactivity timeout');

    this.hideInactivityWarning();
    this.stop(); // Stop all timers

    // Emit timeout event for any listeners
    DeviceEventEmitter.emit(INACTIVITY_EVENTS.TIMEOUT_OCCURRED);

    // Navigate to phone input page
    this.navigateToPhoneInput();
  }

  /**
   * Navigate to the phone input page
   */
  private navigateToPhoneInput(): void {
    try {
      console.log('[InactivityManager] Navigating to phone input page');

      // Clear any existing navigation state and go to phone input
      // This assumes the phone input is at the root route '/'
      router.replace('/');

      console.log('[InactivityManager] Navigation to phone input complete');
    } catch (error) {
      console.error('[InactivityManager] Failed to navigate to phone input:', error);

      // Fallback navigation attempt
      try {
        router.push('/');
      } catch (fallbackError) {
        console.error('[InactivityManager] Fallback navigation also failed:', fallbackError);
      }
    }
  }

  /**
   * Stop the inactivity manager
   */
  public stop(): void {
    console.log('[InactivityManager] Stopping inactivity manager');
    this.isActive = false;
    this.clearAllTimers();
    this.hideInactivityWarning();
  }

  /**
   * Resume the inactivity manager
   */
  public resume(): void {
    console.log('[InactivityManager] Resuming inactivity manager');
    this.isActive = true;
    this.startTimer();
  }

  /**
   * Pause the inactivity manager (temporarily)
   */
  public pause(): void {
    console.log('[InactivityManager] Pausing inactivity manager');
    this.clearAllTimers();
    this.hideInactivityWarning();
  }

  /**
   * Clear all active timers
   */
  private clearAllTimers(): void {
    if (this.currentTimer) {
      clearTimeout(this.currentTimer);
      this.currentTimer = null;
    }

    if (this.warningTimer) {
      clearTimeout(this.warningTimer);
      this.warningTimer = null;
    }

    if (this.warningCountdownTimer) {
      clearTimeout(this.warningCountdownTimer);
      this.warningCountdownTimer = null;
    }
  }

  /**
   * Setup app state listener to handle app backgrounding
   */
  private setupAppStateListener(): void {
    this.appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'background' || nextAppState === 'inactive') {
        console.log('[InactivityManager] App went to background, pausing timer');
        this.pause();
      } else if (nextAppState === 'active') {
        console.log('[InactivityManager] App became active, resuming timer');
        this.resume();
      }
    });
  }

  /**
   * Setup global interaction listener to detect user activity
   */
  private setupGlobalInteractionListener(): void {
    // Listen for a global user interaction event that should be emitted by components
    this.globalInteractionListener = DeviceEventEmitter.addListener(
      'USER_INTERACTION',
      this.handleUserInteraction.bind(this)
    );

    // Also listen for any React Native touch events if possible
    // Note: This is a basic implementation - you might need a more sophisticated
    // approach depending on your app's structure
    console.log('[InactivityManager] Global interaction listener setup complete');
    console.log('[InactivityManager] Components should emit "USER_INTERACTION" events on user touches');
  }

  /**
   * Handle user interaction detected
   */
  private handleUserInteraction(): void {
    if (this.isActive) {
      console.log('[InactivityManager] User interaction detected, resetting timer');
      this.resetTimer();
    }
  }

  /**
   * Emit user interaction event (can be called by components)
   */
  public static emitUserInteraction(): void {
    DeviceEventEmitter.emit('USER_INTERACTION');
  }

  /**
   * Get current timeout duration
   */
  public getTimeoutDuration(): number {
    return this.timeoutDuration;
  }

  /**
   * Get current warning duration
   */
  public getWarningDuration(): number {
    return this.warningDuration;
  }

  /**
   * Check if warning is currently visible
   */
  public isWarningActive(): boolean {
    return this.isWarningVisible;
  }

  /**
   * Check if inactivity manager is active
   */
  public isManagerActive(): boolean {
    return this.isActive;
  }

  /**
   * Get current warning countdown value
   */
  public getWarningCountdown(): number {
    return this.warningCountdown;
  }

  /**
   * Add event listener for inactivity events
   */
  public addEventListener(eventType: keyof typeof INACTIVITY_EVENTS, callback: (data?: any) => void): void {
    DeviceEventEmitter.addListener(INACTIVITY_EVENTS[eventType], callback);
  }

  /**
   * Remove event listener for inactivity events
   */
  public removeEventListener(eventType: keyof typeof INACTIVITY_EVENTS, callback: (data?: any) => void): void {
    DeviceEventEmitter.removeListener(INACTIVITY_EVENTS[eventType], callback);
  }

  /**
   * Cleanup all resources
   */
  public destroy(): void {
    console.log('[InactivityManager] Destroying inactivity manager');

    this.stop();

    // Remove app state listener
    if (this.appStateSubscription) {
      this.appStateSubscription.remove();
      this.appStateSubscription = null;
    }

    // Remove global interaction listener
    if (this.globalInteractionListener) {
      this.globalInteractionListener.remove();
      this.globalInteractionListener = null;
    }

    // Remove all event listeners
    DeviceEventEmitter.removeAllListeners(INACTIVITY_EVENTS.SHOW_WARNING);
    DeviceEventEmitter.removeAllListeners(INACTIVITY_EVENTS.HIDE_WARNING);
    DeviceEventEmitter.removeAllListeners(INACTIVITY_EVENTS.UPDATE_COUNTDOWN);
    DeviceEventEmitter.removeAllListeners(INACTIVITY_EVENTS.TIMEOUT_OCCURRED);
    DeviceEventEmitter.removeAllListeners('USER_INTERACTION');

    console.log('[InactivityManager] Cleanup complete');
  }

  /**
   * Force timeout (for testing or emergency situations)
   */
  public forceTimeout(): void {
    console.log('[InactivityManager] Force timeout triggered');
    this.handleInactivityTimeout();
  }

  /**
   * Get event constants for external use
   */
  public static getEventConstants() {
    return INACTIVITY_EVENTS;
  }
}