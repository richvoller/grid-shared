'use client';

import { GoogleMap, OverlayViewF, OverlayView } from '@react-google-maps/api';
import { GridPoint } from '@/types';

// Utility to get color based on rank
const getRankColor = (rank?: number | string | null) => {
  if (!rank) return '#94a3b8'; // default slate color for unranked/inactive
  
  // Handle string ranks
  if (typeof rank === 'string') {
    if (rank === '?') return '#64748b'; // slate-500 for "no scan data"
    return '#ef4444'; // red for "N+" (not found in results)
  }

  if (rank <= 3) return '#22c55e'; // green (1-3)
  if (rank <= 9) return '#eab308'; // yellow (4-9)
  if (rank <= 15) return '#f97316'; // orange (10-15)
  return '#ef4444'; // red (16+)
};

interface MapProps {
  center: { lat: number; lng: number };
  zoom?: number;
  points?: GridPoint[];
  onPointClick?: (point: GridPoint, index: number) => void;
  interactive?: boolean;
  selectedIndex?: number;
}

const containerStyle = {
  width: '100%',
  height: '100%'
};

// Dark, muted map style inspired by modern dark themes
const mapStyles = [
  { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#242f3e" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
  {
    featureType: "administrative.locality",
    elementType: "labels.text.fill",
    stylers: [{ color: "#d59563" }],
  },
  {
    featureType: "poi",
    elementType: "labels",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#38414e" }],
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#212a37" }],
  },
  {
    featureType: "road",
    elementType: "labels.text.fill",
    stylers: [{ color: "#9ca5b3" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#746855" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry.stroke",
    stylers: [{ color: "#1f2835" }],
  },
  {
    featureType: "road.highway",
    elementType: "labels.text.fill",
    stylers: [{ color: "#f3d19c" }],
  },
  {
    featureType: "transit",
    elementType: "geometry",
    stylers: [{ color: "#2f3948" }],
  },
  {
    featureType: "transit.station",
    elementType: "labels.text.fill",
    stylers: [{ color: "#d59563" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#17263c" }],
  },
  {
    featureType: "water",
    elementType: "labels.text.fill",
    stylers: [{ color: "#515c6d" }],
  },
  {
    featureType: "water",
    elementType: "labels.text.stroke",
    stylers: [{ color: "#17263c" }],
  },
];

export default function GridMap({ 
  center, 
  zoom = 13, 
  points = [], 
  onPointClick,
  interactive = true,
  selectedIndex 
}: MapProps) {
  // Relying on parent component to load the Google Maps API
  // to avoid "Loader must not be called again with different options" error.

  const getPixelPositionOffset = (width: number, height: number) => ({
    x: -(width / 2),
    y: -(height / 2),
  });

  return (
    <div className="w-full h-full rounded-md border shadow-sm z-0 relative overflow-hidden">
      <GoogleMap
        mapContainerStyle={containerStyle}
        center={center}
        zoom={zoom}
        options={{
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          gestureHandling: "none", // This prevents panning, zooming, dragging
          keyboardShortcuts: false,
          styles: mapStyles
        }}
      >
        {points.map((point, index) => {
          // Check if this is the exact center point
          // The generateGridPoints function loops row by row, from -halfSize to +halfSize
          // The center point is exactly in the middle of the array
          const isCenter = index === Math.floor(points.length / 2);
          
          let color = '#94a3b8'; // inactive
          if (point.active) {
            if (isCenter) {
              color = '#f97316'; // distinct orange for the business location
            } else if (point.rank) {
              color = getRankColor(point.rank);
            } else {
              color = '#3b82f6'; // default blue
            }
          }
          
          const displayRank = point.active ? (point.rank ? point.rank.toString() : '?') : '';
          // Dynamic sizing: bigger markers for longer text
          const textLen = displayRank.length;
          const size = !point.active ? 24 : isCenter ? 28 : textLen > 3 ? 34 : textLen > 1 ? 32 : 28;
          const fontSize = textLen > 3 ? '9px' : textLen > 2 ? '10px' : '12px';

          // Create a soft glowing effect based on the rank color
          const boxShadow = point.active && point.rank 
            ? `0 0 20px 4px ${color}80, 0 2px 4px rgba(0,0,0,0.5)` // 80 is 50% opacity in hex
            : '0 2px 4px rgba(0,0,0,0.5)';

          return (
            <OverlayViewF
              key={`point-${index}`}
              position={{ lat: point.lat, lng: point.lng }}
              mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET}
              getPixelPositionOffset={(w, h) => getPixelPositionOffset(w, h)}
            >
              <div 
                onClick={() => interactive && onPointClick && onPointClick(point, index)}
                title={point.label}
                className="transition-transform hover:scale-110 cursor-pointer"
                style={{
                  backgroundColor: color,
                  color: 'white',
                  width: `${size}px`,
                  height: `${size}px`,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 'bold',
                  fontSize: point.active ? fontSize : '0px',
                  border: index === selectedIndex
                    ? '2px solid #38bdf8'
                    : point.active && point.rank ? '1px solid rgba(255,255,255,0.8)' : '2px solid white',
                  boxShadow: index === selectedIndex
                    ? `0 0 20px 6px rgba(56,189,248,0.6), 0 2px 4px rgba(0,0,0,0.5)`
                    : boxShadow,
                  opacity: point.active ? 1 : 0.6
                }}
              >
                {displayRank}
              </div>
            </OverlayViewF>
          );
        })}
      </GoogleMap>
    </div>
  );
}
