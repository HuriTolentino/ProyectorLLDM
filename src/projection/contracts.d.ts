/** Datos compartidos entre la cabina y el servidor local. */
export type NavigationAction = 'NEXT_SLIDE' | 'PREV_SLIDE' | 'NEXT_SECTION' | 'PREV_SECTION';
export type ControlAction = NavigationAction | 'SELECT_HIDDEN' | 'GO_TO_SLIDE' | 'GOTO_SLIDE' | 'GO_TO_CHORUS' | 'SET_IDLE' | 'SET_ACTIVE' | 'END_LIVE' |
  'CLEAR_PROJECTION' | 'UNDO' | 'HOLD_TIMER' | 'EXTEND_TIMER' | 'HIDE_OVERLAY' | 'BROADCAST_OVERLAY';
export interface OutputStatus {
  tv: number[];
  overlay: number[];
  revision: number;
  now: number;
  limited: boolean;
  mobile: number;
}
export interface ProjectionFrame {
  phase: 'active' | 'idle';
  contentType: string | null;
  activeItem: { title?: string } | null;
  slides: unknown[];
  currentSlideIndex: number;
  isLooping: boolean;
}
export interface LiveState extends ProjectionFrame {
  expiresAt?: number | null;
  canUndo?: boolean;
  hiddenByOperator?: boolean;
  revision: number;
  displayPayload: {reference?: string; title?: string};
}
export interface OrderItem {
  type: 'hymn' | 'choir' | 'theme' | 'bible' | 'presentation' | 'carteleria' | 'idle';
  title: string;
  id: string | number;
}
export interface ServiceOrder {
  name: string;
  items: OrderItem[];
}
