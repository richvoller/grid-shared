import { GridPoint } from '@/types';

// Earth radius in meters
const R = 6378137;

/**
 * Calculates a destination coordinate given a start coordinate, distance, and bearing
 */
function getDestinationPoint(lat: number, lng: number, distanceMeters: number, bearingDegrees: number): { lat: number; lng: number } {
  const brng = bearingDegrees * Math.PI / 180;
  const lat1 = lat * Math.PI / 180;
  const lng1 = lng * Math.PI / 180;

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(distanceMeters / R) +
    Math.cos(lat1) * Math.sin(distanceMeters / R) * Math.cos(brng)
  );

  const lng2 = lng1 + Math.atan2(
    Math.sin(brng) * Math.sin(distanceMeters / R) * Math.cos(lat1),
    Math.cos(distanceMeters / R) - Math.sin(lat1) * Math.sin(lat2)
  );

  return {
    lat: lat2 * 180 / Math.PI,
    lng: lng2 * 180 / Math.PI
  };
}

/**
 * Generates a grid of points around a center coordinate
 */
export function generateGridPoints(centerLat: number, centerLng: number, gridSize: number, pointSpacingMeters: number): GridPoint[] {
  const points: GridPoint[] = [];
  
  // Ensure gridSize is odd so we have a true center
  const size = gridSize % 2 === 0 ? gridSize + 1 : gridSize;
  const halfSize = Math.floor(size / 2);
  
  // The distance between adjacent points
  const stepDistance = pointSpacingMeters;

  for (let row = -halfSize; row <= halfSize; row++) {
    for (let col = -halfSize; col <= halfSize; col++) {
      // Calculate position relative to center
      
      // First move North/South
      let currentLat = centerLat;
      let currentLng = centerLng;
      
      if (row !== 0) {
        const bearing = row < 0 ? 0 : 180; // 0 is North, 180 is South
        const dist = Math.abs(row) * stepDistance;
        const pos = getDestinationPoint(currentLat, currentLng, dist, bearing);
        currentLat = pos.lat;
        currentLng = pos.lng;
      }
      
      // Then move East/West
      if (col !== 0) {
        const bearing = col > 0 ? 90 : 270; // 90 is East, 270 is West
        const dist = Math.abs(col) * stepDistance;
        const pos = getDestinationPoint(currentLat, currentLng, dist, bearing);
        currentLat = pos.lat;
        currentLng = pos.lng;
      }
      
      points.push({
        lat: currentLat,
        lng: currentLng,
        active: true, // All points active by default
        label: `Row ${row + halfSize + 1}, Col ${col + halfSize + 1}`
      });
    }
  }

  return points;
}
