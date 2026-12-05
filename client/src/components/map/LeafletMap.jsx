import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Compass, Maximize2, Minimize2 } from 'lucide-react';

// Fix Leaflet default icon paths in bundled environments
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png'
});

export const LeafletMap = ({ locations = [], center = [16.0544, 108.2022], zoom = 6, isFullscreen = false, onClose }) => {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const [isExpanded, setIsExpanded] = useState(false);

  // Đóng bản đồ toàn màn hình bằng phím Esc
  useEffect(() => {
    if (!isExpanded) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsExpanded(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExpanded]);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Initialize Leaflet Map (zoom control mặc định bị tắt — dùng nút +/- tùy chỉnh bên dưới)
    const map = L.map(mapContainerRef.current, {
      center,
      zoom,
      zoomControl: false,
      scrollWheelZoom: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 18
    }).addTo(map);

    // Custom Emerald Marker Icon
    const customIcon = L.divIcon({
      className: 'custom-leaflet-marker',
      html: `
        <div style="
          background: linear-gradient(135deg, #059669, #0d9488);
          color: white;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 10px rgba(5, 150, 105, 0.4);
          border: 2px solid white;
          font-weight: bold;
          font-size: 14px;
        ">
          📍
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 32],
      popupAnchor: [0, -32]
    });

    // Add markers for locations
    if (locations && locations.length > 0) {
      locations.forEach((loc) => {
        if (loc.coordinates && loc.coordinates.lat && loc.coordinates.lng) {
          const popupContent = `
            <div style="font-family: sans-serif; padding: 4px; min-width: 140px;">
              <h4 style="margin: 0; font-size: 13px; font-weight: 700; color: #0f172a;">${loc.location || loc.name}</h4>
              ${loc.postCount ? `<p style="margin: 4px 0 0 0; font-size: 11px; color: #059669; font-weight: 600;">${loc.postCount} bài viết chia sẻ</p>` : ''}
              ${loc.avgCost ? `<p style="margin: 2px 0 0 0; font-size: 11px; color: #64748b;">Chi phí TB: ~${new Intl.NumberFormat('vi-VN').format(loc.avgCost)} đ</p>` : ''}
            </div>
          `;

          L.marker([loc.coordinates.lat, loc.coordinates.lng], { icon: customIcon })
            .addTo(map)
            .bindPopup(popupContent);
        }
      });
    }

    mapInstanceRef.current = map;

    // Cleanup Leaflet Map when unmounting (prevent memory leaks)
    return () => {
      map.remove();
    };
  }, [locations, center, zoom]);

  return (
    <div className={`relative rounded-2xl overflow-hidden border border-slate-200 shadow-sm ${isFullscreen ? 'w-full h-full' : 'w-full h-[450px]'}`}>
      <div ref={mapContainerRef} className="w-full h-full z-0" />
      <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-xs px-3 py-1.5 rounded-xl shadow-xs border border-slate-200 z-10 flex items-center gap-1.5 text-xs font-bold text-slate-800">
        <Compass className="w-4 h-4 text-emerald-600" />
        Bản đồ Nhật ký Du lịch Việt Nam
      </div>

      {/* Nút zoom + / - ngay dưới nhãn tiêu đề */}
      <div className="absolute top-12 left-3 z-10 flex flex-col rounded-xl overflow-hidden border border-slate-200 shadow-xs">
        <button
          type="button"
          aria-label="Phóng to khung nhìn"
          onClick={() => mapInstanceRef.current?.zoomIn()}
          className="w-8 h-8 flex items-center justify-center bg-white/90 backdrop-blur-xs text-lg font-bold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition leading-none"
        >
          +
        </button>
        <div className="h-px bg-slate-200" />
        <button
          type="button"
          aria-label="Thu nhỏ khung nhìn"
          onClick={() => mapInstanceRef.current?.zoomOut()}
          className="w-8 h-8 flex items-center justify-center bg-white/90 backdrop-blur-xs text-lg font-bold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition leading-none"
        >
          −
        </button>
      </div>

      <button
        type="button"
        onClick={() => (isFullscreen ? onClose?.() : setIsExpanded(true))}
        aria-label={isFullscreen ? 'Thu nhỏ bản đồ' : 'Phóng to bản đồ'}
        className="absolute top-3 right-3 z-10 flex items-center gap-1.5 bg-white/90 backdrop-blur-xs px-3 py-1.5 rounded-xl shadow-xs border border-slate-200 text-xs font-bold text-slate-800 hover:bg-white transition"
      >
        {isFullscreen ? <Minimize2 className="w-4 h-4 text-emerald-600" /> : <Maximize2 className="w-4 h-4 text-emerald-600" />}
        {isFullscreen ? 'Thu nhỏ' : 'Phóng to'}
      </button>

      {isExpanded && (
        <div
          className="fixed inset-0 z-[999] bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-8"
          onClick={() => setIsExpanded(false)}
        >
          <div
            className="relative w-full h-full max-w-6xl rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <LeafletMap
              key="leaflet-map-fullscreen"
              locations={locations}
              center={center}
              zoom={zoom}
              isFullscreen
              onClose={() => setIsExpanded(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default LeafletMap;
