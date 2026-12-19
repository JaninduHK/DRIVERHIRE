// Where a driver's pin goes on the live map. Drivers pick a town or share their
// device location; they never type coordinates.
import { LOCATIONS, findLocation } from '../constants/locations.js';

// Town centres, by slug (constants/locations.js).
const TOWN_COORDINATES = {
  colombo: [6.915, 79.873],
  negombo: [7.209, 79.847],
  katunayake: [7.17, 79.888],
  gampaha: [7.092, 79.995],
  'ja-ela': [7.075, 79.893],
  wattala: [6.99, 79.893],
  piliyandala: [6.802, 79.923],
  moratuwa: [6.785, 79.893],
  kalutara: [6.585, 79.972],
  beruwala: [6.474, 79.993],
  bentota: [6.421, 80.012],
  ambalangoda: [6.237, 80.061],
  hikkaduwa: [6.143, 80.111],
  galle: [6.053, 80.216],
  unawatuna: [6.016, 80.252],
  weligama: [5.977, 80.427],
  mirissa: [5.951, 80.462],
  matara: [5.957, 80.545],
  tangalle: [6.029, 80.79],
  hambantota: [6.131, 81.117],
  tissamaharama: [6.279, 81.288],
  kandy: [7.291, 80.634],
  matale: [7.468, 80.624],
  'nuwara-eliya': [6.95, 80.789],
  hatton: [6.892, 80.596],
  ella: [6.871, 81.048],
  bandarawela: [6.829, 80.998],
  badulla: [6.99, 81.056],
  monaragala: [6.872, 81.349],
  sigiriya: [7.951, 80.746],
  dambulla: [7.86, 80.652],
  habarana: [8.037, 80.752],
  anuradhapura: [8.328, 80.407],
  polonnaruwa: [7.94, 81.01],
  kurunegala: [7.486, 80.363],
  chilaw: [7.576, 79.806],
  kalpitiya: [8.23, 79.768],
  kegalle: [7.252, 80.346],
  ratnapura: [6.693, 80.386],
  trincomalee: [8.58, 81.222],
  batticaloa: [7.722, 81.69],
  ampara: [7.291, 81.675],
  'arugam-bay': [6.845, 81.828],
  jaffna: [9.665, 80.013],
};

const KM_PER_DEGREE = 111.2;
const SPREAD_KM = 0.7;
const MAX_TOWN_DISTANCE_KM = 80;

const distanceKm = (lat1, lng1, lat2, lng2) =>
  Math.hypot(lat2 - lat1, (lng2 - lng1) * Math.cos((lat1 * Math.PI) / 180)) * KM_PER_DEGREE;

/**
 * Pin for a town from the list, or null. Drivers who choose the same town are
 * spread a few hundred metres apart (always the same way for each driver), so
 * their markers don't sit exactly on top of each other.
 */
export const townPin = (town, driverId) => {
  const location = findLocation(town);
  const centre = location && TOWN_COORDINATES[location.slug];
  if (!centre) return null;
  const seed = parseInt(String(driverId).slice(-6), 16) || 0;
  const angle = ((seed % 360) * Math.PI) / 180;
  const km = SPREAD_KM * Math.sqrt((Math.floor(seed / 360) % 100) / 100);
  const degrees = km / KM_PER_DEGREE;
  return {
    label: location.name,
    latitude: centre[0] + degrees * Math.sin(angle),
    longitude: centre[1] + (degrees * Math.cos(angle)) / Math.cos((centre[0] * Math.PI) / 180),
  };
};

/** Name of the listed town nearest to a device location, or null outside Sri Lanka. */
export const nearestTownName = (latitude, longitude) => {
  let best = null;
  let bestKm = MAX_TOWN_DISTANCE_KM;
  for (const location of LOCATIONS) {
    const [lat, lng] = TOWN_COORDINATES[location.slug];
    const km = distanceKm(lat, lng, latitude, longitude);
    if (km < bestKm) {
      best = location.name;
      bestKm = km;
    }
  }
  return best;
};
