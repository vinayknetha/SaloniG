import React, { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Store } from '../types';
import { MapPin, Phone, Clock, Navigation, ChevronRight } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

// Fix for default marker icons in Leaflet with webpack/vite
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Custom marker icon for stores
const storeIcon = new L.Icon({
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

// User location marker (different color)
const userIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

interface DisplayStore extends Store {
  _dist?: number;
  isOpen?: boolean;
}

interface StoreMapProps {
  stores: DisplayStore[];
  userLocation: { lat: number; lng: number } | null;
  onSelectStore: (store: Store) => void;
}

// Format time for display
const formatTime = (time?: string): string => {
  if (!time) return '';
  const [hours, minutes] = time.split(':').map(Number);
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours % 12 || 12;
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
};

// Component to fit map bounds to markers
const FitBounds: React.FC<{ stores: DisplayStore[]; userLocation: { lat: number; lng: number } | null }> = ({ stores, userLocation }) => {
  const map = useMap();

  useEffect(() => {
    const validStores = stores.filter(s => s.latitude && s.longitude);

    if (validStores.length === 0 && !userLocation) return;

    const points: [number, number][] = validStores.map(s => [Number(s.latitude), Number(s.longitude)]);

    if (userLocation) {
      points.push([userLocation.lat, userLocation.lng]);
    }

    if (points.length > 0) {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 12 });
    }
  }, [stores, userLocation, map]);

  return null;
};

export const StoreMap: React.FC<StoreMapProps> = ({ stores, userLocation, onSelectStore }) => {
  // Filter stores with valid coordinates
  const validStores = useMemo(() =>
    stores.filter(s => s.latitude && s.longitude),
    [stores]
  );

  // Calculate center point
  const center = useMemo(() => {
    if (userLocation) {
      return [userLocation.lat, userLocation.lng] as [number, number];
    }
    if (validStores.length > 0) {
      const avgLat = validStores.reduce((sum, s) => sum + Number(s.latitude), 0) / validStores.length;
      const avgLng = validStores.reduce((sum, s) => sum + Number(s.longitude), 0) / validStores.length;
      return [avgLat, avgLng] as [number, number];
    }
    // Default to Kerala, India
    return [10.0, 76.5] as [number, number];
  }, [validStores, userLocation]);

  if (validStores.length === 0) {
    return (
      <div className="h-full flex items-center justify-center bg-slate-900 rounded-2xl">
        <div className="text-center p-8">
          <MapPin className="w-12 h-12 text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-white mb-2">No locations to display</h3>
          <p className="text-slate-400 text-sm">Stores don't have coordinates set yet.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full rounded-2xl overflow-hidden border border-slate-700">
      <MapContainer
        center={center}
        zoom={10}
        className="h-full w-full"
        style={{ background: '#1e293b' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <FitBounds stores={validStores} userLocation={userLocation} />

        {/* User location marker */}
        {userLocation && (
          <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
            <Popup>
              <div className="text-center p-1">
                <p className="font-bold text-slate-800">Your Location</p>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Store markers */}
        {validStores.map((store) => (
          <Marker
            key={store.id}
            position={[Number(store.latitude), Number(store.longitude)]}
            icon={storeIcon}
          >
            <Popup>
              <div className="min-w-[200px] max-w-[280px]">
                {/* Store Name */}
                <h3 className="font-bold text-slate-800 text-base mb-1">{store.name}</h3>

                {/* Address */}
                <p className="text-slate-600 text-sm mb-2 flex items-start gap-1">
                  <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
                  <span>{store.address}</span>
                </p>

                {/* Phone */}
                {store.phone && (
                  <a
                    href={`tel:${store.phone}`}
                    className="text-sm text-indigo-600 hover:text-indigo-800 flex items-center gap-1 mb-2"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    {store.phone}
                  </a>
                )}

                {/* Hours & Status */}
                <div className="flex items-center justify-between mb-3 text-sm">
                  <div className="flex items-center gap-1 text-slate-500">
                    <Clock className="w-3.5 h-3.5" />
                    {store.openingTime && store.closingTime ? (
                      <span>{formatTime(store.openingTime)} - {formatTime(store.closingTime)}</span>
                    ) : (
                      <span>Hours not set</span>
                    )}
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    store.isOpen
                      ? 'bg-green-100 text-green-700'
                      : 'bg-red-100 text-red-700'
                  }`}>
                    {store.isOpen ? 'Open' : 'Closed'}
                  </span>
                </div>

                {/* Distance */}
                {store._dist !== undefined && (
                  <p className="text-sm text-slate-500 mb-3 flex items-center gap-1">
                    <Navigation className="w-3.5 h-3.5" />
                    {store._dist < 1
                      ? `${(store._dist * 1000).toFixed(0)}m away`
                      : `${store._dist.toFixed(1)}km away`}
                  </p>
                )}

                {/* Action Buttons */}
                <div className="flex gap-2">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${store.latitude},${store.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium py-2 px-3 rounded-lg text-sm flex items-center justify-center gap-1"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    Directions
                  </a>
                  <button
                    onClick={() => onSelectStore(store)}
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-2 px-3 rounded-lg text-sm flex items-center justify-center gap-1"
                  >
                    Book Now
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};

export default StoreMap;
