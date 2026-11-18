/** The phone could not give us a location (permission, GPS off, or too slow). */
export class LocationError extends Error {
  kind: 'denied' | 'disabled' | 'unavailable' | 'timeout';
  detail?: string; // the phone's own reason, shown to help find the cause

  constructor(
    kind: 'denied' | 'disabled' | 'unavailable' | 'timeout',
    message: string,
    detail?: string,
  ) {
    super(message);
    this.name = 'LocationError';
    this.kind = kind;
    this.detail = detail;
  }
}