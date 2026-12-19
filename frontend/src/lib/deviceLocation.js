const DENIED = 'Location access is blocked. Allow it in your browser settings, or choose your town from the list.';
const FAILED = 'We could not read your location. Try again, or choose your town from the list.';

/** One reading of the device's position: { latitude, longitude }. */
export const getDeviceLocation = () =>
  new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation || !window.isSecureContext) {
      reject(new Error(FAILED));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      (error) => reject(new Error(error?.code === 1 ? DENIED : FAILED)),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 }
    );
  });
