import * as Location from 'expo-location';
import { LocationError } from './errors';

export interface Position {
  latitude: number;
  longitude: number;
  accuracy: number | null; // metres, as reported by the phone
}

const ATTEMPT_MS = 12000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new LocationError('timeout', 'Reading your location took too long.')),
      ms,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

async function readOnce(accuracy: Location.Accuracy): Promise<Position> {
  const reading = await withTimeout(Location.getCurrentPositionAsync({ accuracy }), ATTEMPT_MS);
  return {
    latitude: reading.coords.latitude,
    longitude: reading.coords.longitude,
    accuracy: reading.coords.accuracy,
  };
}

function describe(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.length > 160 ? `${text.slice(0, 160)}…` : text;
}

/**
 * Asks for permission if needed, then takes ONE fresh GPS reading. It tries high
 * accuracy first and, if the phone refuses, one balanced attempt. It never falls
 * back to an old "last known" position, because that would not prove presence.
 * Nothing is stored.
 */
export async function getCurrentPosition(): Promise<Position> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    throw new LocationError('denied', 'Location permission was denied.');
  }

  let lastError: unknown = null;
  for (const accuracy of [Location.Accuracy.High, Location.Accuracy.Balanced]) {
    try {
      return await readOnce(accuracy);
    } catch (error) {
      lastError = error;
    }
  }

  if (lastError instanceof LocationError) throw lastError; // the final attempt timed out

  const servicesOn = await Location.hasServicesEnabledAsync().catch(() => true);
  if (!servicesOn) {
    throw new LocationError('disabled', 'Location services are turned off.');
  }
  throw new LocationError('unavailable', 'Could not read your location.', describe(lastError));
}