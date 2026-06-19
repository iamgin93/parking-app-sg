const WALKING_SPEED_M_PER_MIN = 80;
const PATH_MULTIPLIER = 1.4;

export function calculateWalkingDistance(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): number {
  const R = 6371000;
  const dLat = (to.lat - from.lat) * Math.PI / 180;
  const dLng = (to.lng - from.lng) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(from.lat * Math.PI / 180) * Math.cos(to.lat * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightLineMeters = R * c;
  return Math.round(straightLineMeters * PATH_MULTIPLIER);
}

export function estimateWalkingTime(walkingDistanceMeters: number): number {
  if (walkingDistanceMeters <= 0) return 0;
  return Math.ceil(walkingDistanceMeters / WALKING_SPEED_M_PER_MIN);
}
